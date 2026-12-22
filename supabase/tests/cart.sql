-- In-memory only. Receipts and actors are test fixtures.
begin;
do $$
declare
  actor uuid:=gen_random_uuid();
  parent uuid;
  child uuid;
  box_id uuid;
  product_id uuid;
  payload jsonb;
  receipt jsonb;
  box_line jsonb;
  individual jsonb;
  bad jsonb;
  refused boolean;
begin
  insert into auth.users(id,email_confirmed_at) values(actor,now());
  insert into admins(id,role) values(actor,'owner');
  parent:=(save_catalog('{"table":"categories","data":{"name":"Fixture","active":true}}',actor)->>'id')::uuid;
  child:=(save_catalog(jsonb_build_object('table','categories','data',
    jsonb_build_object('name','Fixture child','parent_id',parent,'active',true)),actor)->>'id')::uuid;
  box_id:=(save_catalog('{"table":"items","data":{"kind":"box","name":"Fixture","price":100,"stock":4,
    "max":6,"max_items":2,"min":1,"personalization":true,"active":true}}',actor)->>'id')::uuid;
  product_id:=(save_catalog(jsonb_build_object('table','items','data',
    jsonb_build_object('kind','product','name','Fixture','price',50,'stock',3,'active',true,
      'boxes',jsonb_build_array(box_id),'space',2,'variant','Fixture','sku','SKU-TEST','category_id',child)),actor)->>'id')::uuid;
  assert exists(select from jsonb_array_elements(list_catalog(false)->'items') x
    where x->>'id'=product_id::text and x->>'category'='Fixture child');
  insert into discounts(item_id,percent,minimum,active) values(product_id,10,3,true);
  update settings set config='{"open":true,"yape":true,"number":"000000000","holder":"Fixture","qr":"https://example.invalid/qr","minutes":10,"fee":20}';
  individual:=jsonb_build_object('id',product_id,'qty',1);
  box_line:=jsonb_build_object('box',box_id,'message','Fixture','products',jsonb_build_array(individual||'{"qty":2}'));
  payload:=jsonb_build_object('idempotency',gen_random_uuid(),'secret','fixture','name','Fixture','phone','000000000',
    'method','yape','total',255,'cart',jsonb_build_array(individual,box_line));
  foreach bad in array array[
    payload||'{"total":1}',
    payload||'{"method":"bank"}',
    jsonb_set(payload,'{cart,0,qty}','-1'),
    jsonb_set(payload||'{"total":300}','{cart,0,qty}','2'),
    jsonb_set(payload||'{"total":255}','{cart}',jsonb_build_array(jsonb_set(box_line,'{products,0,qty}','3'))),
    jsonb_set(payload||'{"total":220}','{cart}',jsonb_build_array(jsonb_set(box_line,'{products,0,id}',to_jsonb(box_id::text))))
  ] loop
    refused:=false;
    begin perform checkout(bad,'guest'); exception when raise_exception then refused:=true; end;
    assert refused;
  end loop;
  update items set boxable=false where id=product_id;
  begin perform checkout(payload,'guest'); assert false; exception when raise_exception then assert sqlerrm='fit'; end;
  update items set boxable=true where id=product_id;
  update items set max=3 where id=box_id;
  begin perform checkout(payload,'guest'); assert false; exception when raise_exception then assert sqlerrm='capacity'; end;
  update items set max=6 where id=box_id;
  perform save_catalog(jsonb_build_object('table','categories','data',
    jsonb_build_object('id',parent,'name','Fixture','active',true,'archived',true)),actor);
  assert jsonb_array_length(list_catalog(false)->'categories')=0;
  begin perform checkout(payload,'guest'); assert false; exception when no_data_found then null; end;
  update categories set archived=false where id=parent;
  receipt:=checkout(payload,'guest');
  assert receipt=checkout(payload,'guest');
  assert receipt->>'total'='255' and receipt->>'discount'='15' and receipt#>>'{lines,1,message}'='Fixture';
  assert not(receipt ?| array['guest','internal','secret','request_id','request_fingerprint']);
  assert (select reserved=3 from items where id=product_id);
  assert (select count(*)=2 from reservations where code=receipt->>'code');
  begin perform checkout(payload||'{"total":1}','guest'); assert false;
    exception when raise_exception then assert sqlerrm='idempotency'; end;
  begin perform checkout(payload,'other'); assert false;
    exception when raise_exception then assert sqlerrm='stock'; end;
  assert (select count(*)=1 from orders);
  assert not has_function_privilege('anon','public.checkout(jsonb,text)','execute');
  assert not has_function_privilege('authenticated','public.save_catalog(jsonb,uuid)','execute');
  assert not has_function_privilege('authenticated','public.checkout(jsonb,text)','execute');
  assert not has_function_privilege('anon','public.save_catalog(jsonb,uuid)','execute');
  assert not has_table_privilege('authenticated','public.categories','update');
end$$;
rollback;
