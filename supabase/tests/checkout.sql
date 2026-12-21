-- Isolated test DB only. All rows rolled back. Sequences can still advance.
begin;
do $$
declare
 actor uuid:=gen_random_uuid(); box_id uuid:=gen_random_uuid(); sku uuid:=gen_random_uuid();
 payload jsonb; receipt jsonb; ticket jsonb; refused boolean; bad jsonb;
begin
 insert into auth.users(id) values(actor);
 insert into admins(id) values(actor);
 perform commerce('save',jsonb_build_object('table','items','data',jsonb_build_object('id',box_id,'kind','box','name','Fixture','price',100,'stock',2,'active',true,'min',1,'max',2)),'',actor);
 perform commerce('save',jsonb_build_object('table','items','data',jsonb_build_object('id',sku,'kind','product','name','Fixture','price',50,'stock',3,'active',true,'boxes',jsonb_build_array(box_id))),'',actor);
 insert into discounts(item_id,percent,active) values(sku,10,true);
 update settings set config='{"open":true,"yape":true,"minutes":10,"fee":20}';
 payload:=jsonb_build_object('box',box_id,'products',jsonb_build_array(jsonb_build_object('id',sku,'qty',2)),'name','Fixture','secret','fixture','phone','000000000','method','yape','total',210);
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
 refused:=false;
 begin perform commerce('create',payload,'owner',null); exception when raise_exception then refused:=true; end;
 assert refused;
 refused:=false;
 begin perform commerce('dashboard','{}','owner',null); exception when raise_exception then refused:=true; end;
 assert refused;
 refused:=false;
 begin perform commerce('proof',ticket||'{"reference":"12","hash":"fixture","path":"fixture"}','owner',null); exception when raise_exception then refused:=true; end;
 assert refused;
 perform commerce('proof',ticket||'{"reference":"012","hash":"fixture","path":"fixture1"}','owner',null);
 perform commerce('update',ticket||'{"payment":"rejected","reason":"fixture"}','',actor);
 perform commerce('proof',ticket||'{"reference":"012","hash":"fixture","path":"fixture2"}','owner',null);
 perform commerce('update',ticket||'{"payment":"confirmed"}','',actor);
 perform commerce('update',ticket||'{"payment":"confirmed"}','',actor);
 assert (select stock=1 and reserved=0 and sold=2 from items where id=sku);
 perform commerce('update',ticket||'{"status":"preparing"}','',actor);
 perform commerce('update',ticket||'{"status":"ready"}','',actor);
 perform commerce('update',ticket||'{"status":"completed"}','',actor);
 perform commerce('review',ticket||'{"rating":5,"comment":"fixture"}','owner',null);
 perform commerce('send',ticket||'{"body":"fixture"}','owner',null);
 perform commerce('reply','{"body":"fixture","guest":"owner"}','',actor);
 assert jsonb_array_length(commerce('messages','{}','owner',null))=2;
 assert jsonb_array_length(commerce('messages','{}','other',null))=0;
 perform commerce('dashboard','{}','',actor);
 receipt:=commerce('create',jsonb_set(payload||'{"total":165}','{products,0,qty}','1'),'owner',null);
 update orders set expires_at=now()-interval '1 minute' where code=receipt->>'code';
 perform commerce('catalog','{}','',null);
 assert (select reserved=0 from items where id=sku);
end$$;
rollback;
