-- Only for a disposable database. Exercise the same RPC as the application.
begin;
insert into auth.users(id,email_confirmed_at)
select ('00000000-0000-4000-8000-00000000000'||n)::uuid,now() from generate_series(1,5) n;
insert into admins(id,role) values ('00000000-0000-4000-8000-000000000001','owner');

insert into auth.users(id) values ('00000000-0000-4000-8000-000000000006');
set local role service_role;
do $$
declare
 boss uuid:='00000000-0000-4000-8000-000000000001';
 manager uuid:='00000000-0000-4000-8000-000000000002';
 verifier uuid:='00000000-0000-4000-8000-000000000003';
 shipper uuid:='00000000-0000-4000-8000-000000000004';
 outsider uuid:='00000000-0000-4000-8000-000000000005';
 item uuid; proof uuid; first_proof uuid; receipt jsonb; ticket jsonb; payload jsonb; file_info jsonb;
 person text; role_name text; movement jsonb:='{"payment":"confirmed","movement":"MOV00001"}';
begin
 assert not (select public from storage.buckets where id='proofs');
 assert not has_function_privilege('authenticated','public.commerce(text,jsonb,text,uuid)','execute');
 assert not has_function_privilege('anon','public.commerce(text,jsonb,text,uuid)','execute');
 assert not has_table_privilege('authenticated','public.proofs','select');
 assert not has_table_privilege('anon','public.orders','select');
 assert not has_table_privilege('service_role','public.order_events','update');
 assert not has_table_privilege('service_role','public.audit','delete');
 begin perform commerce('role','{"data":{"id":"00000000-0000-4000-8000-000000000006","role":"owner"}}','',boss);
   assert false; exception when raise_exception then assert sqlerrm='unverified account'; end;
 foreach role_name in array array['catalog','payments','orders'] loop
   perform commerce('role',jsonb_build_object('data',jsonb_build_object('role',role_name,'id',
     case role_name when 'catalog' then manager when 'payments' then verifier else shipper end)),'',boss);
 end loop;
 begin perform commerce('role',jsonb_build_object('data',jsonb_build_object('id',outsider,'role','owner')),'',outsider);
   assert false; exception when raise_exception then assert sqlerrm='denied'; end;
 begin perform commerce('role',jsonb_build_object('data',jsonb_build_object('id',manager,'role','owner')),'',manager);
   assert false; exception when raise_exception then assert sqlerrm='denied'; end;
 perform commerce('save','{"table":"settings","data":{"open":true,"yape":true,"minutes":20,"number":"000000000",
   "holder":"Fixture","qr":"https://example.invalid/fixture","fee":0,"delivery":true}}','',boss);
 assert not ((commerce('catalog','{}','alice',null)->'settings') ?| array['number','holder','qr']);
 item:=(commerce('save','{"table":"items","data":{"kind":"product","active":true,"price":125,"stock":2,"name":"Fixture"}}','',manager)->>'id')::uuid;
 foreach person in array array['alice','bob'] loop
   payload:=jsonb_build_object('name','Fixture','address','Fixture','phone','000000000','cart',
     jsonb_build_array(jsonb_build_object('id',item,'qty',1)),'total',125,'method','yape','secret',gen_random_uuid(),'idempotency',gen_random_uuid());
   receipt:=commerce('create',payload,person,null);
   ticket:=jsonb_build_object('code',receipt->>'code');
   assert jsonb_array_length(commerce('history','{}',person,null))=1;
   assert commerce('track',ticket||jsonb_build_object('secret',payload->>'secret'),'new-browser',null)->>'code'=receipt->>'code';
   file_info:=jsonb_build_object('reference','011','hash',repeat('a',64),'path',gen_random_uuid()::text||'.webp');
   begin perform commerce('track',ticket,'other',null); assert false; exception when no_data_found then null; end;
   begin perform commerce('proof',ticket||file_info,'other',null); assert false; exception when no_data_found then null; end;
   perform commerce('proof',ticket||file_info,person,null);
   select id into strict proof from proofs where code=ticket->>'code';
   ticket:=ticket||jsonb_build_object('proof_id',proof);
   assert commerce('signed',jsonb_build_object('id',proof),'',verifier)->>'path'=file_info->>'path';
   begin perform commerce('signed',jsonb_build_object('id',proof),'alice',null); assert false;
     exception when raise_exception then assert sqlerrm='denied'; end;
   begin perform commerce('signed',jsonb_build_object('id',proof),'',manager); assert false;
     exception when raise_exception then assert sqlerrm='denied'; end;
   assert commerce('dashboard','{}','',manager)->'proofs'='[]'::jsonb;
   assert not (commerce('dashboard','{}','',verifier)#>'{proofs,0}' ? 'path');
   begin perform commerce('update',ticket||movement,person,null); assert false;
     exception when raise_exception then assert sqlerrm='denied'; end;
   begin perform commerce('update',ticket||movement,'',shipper); assert false;
     exception when raise_exception then assert sqlerrm='denied'; end;
   begin perform commerce('update',ticket||'{"status":"cancelled"}','',shipper); assert false;
     exception when raise_exception then assert sqlerrm='transition'; end;
   if person='alice' then
     first_proof:=proof;
     perform commerce('update',ticket||'{"payment":"correction","reason":"Fixture"}','',verifier);
     update orders set expires_at=now()-interval '1 hour' where code=ticket->>'code';
     assert commerce('track',ticket,person,null)->>'payment'='correction';
     perform commerce('proof',ticket||file_info||jsonb_build_object('path',gen_random_uuid()::text||'.webp'),person,null);
     begin perform commerce('update',ticket||movement,'',verifier); assert false;
       exception when raise_exception then assert sqlerrm='stale proof'; end;
     select id into strict proof from proofs where code=ticket->>'code' and id<>first_proof;
     ticket:=ticket||jsonb_build_object('proof_id',proof);
     perform commerce('update',ticket||movement,'',verifier);
     perform commerce('update',ticket||'{"status":"preparing"}','',shipper);
     begin perform commerce('update',ticket||'{"status":"ready"}','',shipper); assert false;
       exception when raise_exception then assert sqlerrm='transition'; end;
     perform commerce('update',ticket||'{"preparation":"selecting"}','',shipper);
     perform commerce('update',ticket||'{"preparation":"packed"}','',shipper);
     perform commerce('update',ticket||'{"status":"ready"}','',shipper);
     perform commerce('update',ticket||'{"delivery_state":"transit"}','',shipper);
     perform commerce('update',ticket||'{"status":"completed"}','',shipper);
     assert commerce('track',ticket,person,null)->>'delivery_state'='delivered';
     assert exists(select from order_events where actor=verifier and payment='confirmed');
     assert not (commerce('track',ticket,person,null)#>'{events,0}' ? 'actor');
     perform commerce('update',ticket||'{"payment":"refund_pending","reason":"Fixture"}','',boss);
     perform commerce('update',ticket||'{"payment":"refunded"}','',boss);
   else
     begin perform commerce('update',ticket||movement,'',verifier); assert false;
       exception when unique_violation then null; end;
     assert commerce('track',ticket,person,null)->>'payment'='review';
     assert (select stock=1 and reserved=1 and sold=1 from items where id=item);
   end if;
 end loop;
 perform commerce('role',jsonb_build_object('data',jsonb_build_object('id',verifier,'role',null)),'',boss);
 begin perform commerce('dashboard','{}','',verifier); assert false;
   exception when raise_exception then assert sqlerrm='denied'; end;
end$$;
rollback;
