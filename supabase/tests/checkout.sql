-- Isolated test DB only. All rows rolled back. Sequences can still advance.
begin;
do $$
declare
 actor uuid:=gen_random_uuid(); box_id uuid:=gen_random_uuid(); sku_id uuid:=gen_random_uuid();
 payload jsonb; receipt jsonb; ticket jsonb; refused boolean; bad jsonb;
begin
 insert into auth.users(id,email_confirmed_at) values(actor,now());
 insert into admins(id,role) values(actor,'owner');
 perform commerce('save',jsonb_build_object('table','items','data',jsonb_build_object('id',box_id,'kind','box','name','Fixture','price',100,'stock',2,'active',true,'min',1,'max',2)),'',actor);
 perform commerce('save',jsonb_build_object('table','items','data',jsonb_build_object('id',sku_id,'kind','product','name','Fixture','price',50,'stock',3,'active',true,'boxes',jsonb_build_array(box_id))),'',actor);
 insert into discounts(item_id,percent,active) values(sku_id,10,true);
 update settings set config='{"open":true,"yape":true,"minutes":10,"qr":"/brand/fixture.webp","holder":"Fixture","number":"000000000","fee":20}';
 payload:=jsonb_build_object('idempotency',gen_random_uuid(),'box',box_id,'products',jsonb_build_array(jsonb_build_object('id',sku_id,'qty',2)),'name','Fixture','secret','fixture','phone','000000000','method','yape','total',210);
 foreach bad in array array[payload||'{"total":1}',jsonb_set(payload||'{"total":255}','{products,0,qty}','3'),payload||'{"products":[],"total":120}'] loop
 refused:=false;
 begin perform commerce('create',bad,'owner',null); exception when raise_exception then refused:=true; end;
 assert refused;
 end loop;
 receipt:=commerce('create',payload,'owner',null);
 assert receipt->>'total'='210' and receipt->>'discount'='10' and not(receipt?'secret');
 ticket:=jsonb_build_object('code',receipt->>'code');
 assert commerce('track',ticket,'owner',null)->>'payment'='pending';
 refused:=false;
 begin perform commerce('track',ticket,'other',null); exception when no_data_found then refused:=true; end;
 assert refused;
 assert commerce('create',payload,'owner',null)->>'code'=receipt->>'code';
 assert (select reserved=2 from items where id=sku_id);
 refused:=false;
 begin perform commerce('dashboard','{}','owner',null); exception when raise_exception then refused:=true; end;
 assert refused;
 refused:=false;
 begin perform commerce('proof',ticket||'{"reference":"12","hash":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","path":"fixture"}','owner',null); exception when raise_exception then refused:=true; end;
 assert refused;
 perform commerce('proof',ticket||'{"reference":"012","hash":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","path":"00000000-0000-0000-0000-000000000001.webp"}','owner',null);
 ticket:=ticket||jsonb_build_object('proof_id',(select id from proofs where code=ticket->>'code' order by created_at desc limit 1));
 perform commerce('update',ticket||'{"payment":"rejected","reason":"fixture"}','',actor);
 perform commerce('proof',ticket||'{"reference":"012","hash":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","path":"00000000-0000-0000-0000-000000000002.webp"}','owner',null);
 ticket:=ticket||jsonb_build_object('proof_id',(select id from proofs where code=ticket->>'code' order by created_at desc limit 1));
 perform commerce('update',ticket||'{"payment":"confirmed","movement":"FIXTURE01"}','',actor);
 assert (select stock=1 and reserved=0 and sold=2 from items where id=sku_id);
 perform commerce('update',ticket||'{"status":"preparing"}','',actor);
 perform commerce('update',ticket||'{"preparation":"selecting"}','',actor);
 perform commerce('update',ticket||'{"preparation":"assembling"}','',actor);
 perform commerce('update',ticket||'{"preparation":"packed"}','',actor);
 perform commerce('update',ticket||'{"status":"ready"}','',actor);
 perform commerce('update',ticket||'{"status":"completed"}','',actor);
 perform commerce('review',ticket||'{"rating":5,"comment":"fixture"}','owner',null);
 perform commerce('send',ticket||'{"body":"fixture"}','owner',null);
 perform commerce('reply','{"body":"fixture","guest":"owner"}','',actor);
 assert jsonb_array_length(commerce('messages','{}','owner',null))=2;
 assert jsonb_array_length(commerce('messages','{}','other',null))=0;
 perform commerce('dashboard','{}','',actor);
 receipt:=commerce('create',jsonb_set(payload||jsonb_build_object('total',165,'idempotency',gen_random_uuid()),'{products,0,qty}','1'),'owner',null);
 update orders set expires_at=now()-interval '1 minute' where code=receipt->>'code';
 perform commerce('catalog','{}','',null);
 assert (select reserved=0 from items where id=sku_id);
end$$;
rollback;
