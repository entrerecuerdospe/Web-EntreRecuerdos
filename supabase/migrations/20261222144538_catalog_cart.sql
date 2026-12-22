-- Categories stay data-driven. One item row is one separately priced, stocked variant.
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check(length(trim(name)) between 1 and 100),
  parent_id uuid references public.categories(id) check(parent_id <> id),
  image text not null default '' check(length(image)<=2048 and (image='' or image ~ '^https://[^[:space:]]+$')),
  icon text not null default '' check(icon ~ '^[a-zA-Z0-9-]{0,60}$'),
  active boolean not null default false,
  archived boolean not null default false,
  sort_order int not null default 0 check(sort_order >= 0),
  unique nulls not distinct(parent_id,name)
);
alter table public.categories enable row level security;
revoke all on public.categories from public,anon,authenticated,service_role;
grant select,insert,update on public.categories to service_role;
create policy catalog_service on public.categories for all to service_role using (true) with check (true);

alter table public.items
  add column category_id uuid references public.categories,
  add column sku text check(length(trim(sku)) between 1 and 80),
  add column images text[] not null default '{}' check(cardinality(images)<=12),
  add column featured boolean not null default false,
  add column boxable boolean not null default true,
  add column max_items int check(max_items>0),
  add column personalization boolean not null default false;
create index items_category_idx on public.items(category_id);
create unique index items_sku_idx on public.items(lower(sku)) where sku is not null;

-- Keep legacy names readable and normalize existing categories where possible.
insert into public.categories(name,active)
  select distinct trim(category),true from public.items where length(trim(category)) between 1 and 100;
update public.items i set category_id=c.id from public.categories c where c.name=trim(i.category);

alter table public.orders add column request_id uuid, add column request_fingerprint text;
create unique index orders_request_idx on public.orders(guest,request_id) where request_id is not null;

create function public.category_visible(cid uuid) returns boolean
language sql stable set search_path=pg_catalog,public,pg_temp as $$
  select cid is null or exists(
    select from categories c left join categories parent on parent.id=c.parent_id
    where c.id=cid and c.active and not c.archived
      and (c.parent_id is null or (parent.active and not parent.archived and parent.parent_id is null))
  )
$$;

create function public.list_catalog(admin_mode boolean) returns jsonb
language sql stable set search_path=pg_catalog,public,pg_temp as $$
  with visible as (
    select i.*,coalesce(c.name,i.category) as category_name
    from items i left join categories c on c.id=i.category_id
    where admin_mode or (i.active and not i.archived and i.stock>i.reserved and category_visible(i.category_id))
  )
  select jsonb_build_object(
    'categories',coalesce((select jsonb_agg(c order by c.sort_order,c.name) from categories c
      where admin_mode or category_visible(c.id)),'[]'),
    'items',coalesce((select jsonb_agg((to_jsonb(v)-'category_name') ||
      jsonb_build_object('category',v.category_name) order by v.featured desc,v.name,v.id) from visible v),'[]'),
    'discounts',coalesce((select jsonb_agg(x) from discounts x join visible v on v.id=x.item_id
      where admin_mode or (x.active and (x.starts is null or x.starts<=now()) and (x.ends is null or x.ends>now()))),'[]'),
    'reviews',coalesce((select jsonb_agg(to_jsonb(v)-'code') from reviews v where admin_mode or v.published),'[]')
  )
$$;

-- Called by commerce after authorizing the catalog role. Share the checkout lock.
create function public.save_catalog(p jsonb,u uuid) returns jsonb
language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare
  d jsonb:=p->'data';
  cid uuid;
  row_id uuid:=coalesce((d->>'id')::uuid,gen_random_uuid());
  i items;
  before_item items;
begin
  if not exists(select from admins where id=u) then raise exception 'denied'; end if;
  perform pg_advisory_xact_lock(203146108);
  case p->>'table'
  when 'categories' then
    cid:=nullif(d->>'parent_id','')::uuid;
    if cid is not null and (cid=row_id or not exists(select from categories where id=cid and parent_id is null)
      or exists(select from categories where parent_id=row_id)) then raise exception 'parent'; end if;
    insert into categories(id,name,parent_id,sort_order,image,icon,active,archived)
    values(row_id,trim(d->>'name'),cid,coalesce((d->>'sort_order')::int,0),coalesce(d->>'image',''),
      coalesce(d->>'icon',''),coalesce((d->>'active')::boolean,false),coalesce((d->>'archived')::boolean,false))
    on conflict(id) do update set name=excluded.name,parent_id=excluded.parent_id,sort_order=excluded.sort_order,
      image=excluded.image,icon=excluded.icon,active=excluded.active,archived=excluded.archived;
  when 'items' then
    select * into before_item from items where id=row_id for update;
    select * into i from jsonb_populate_record(null::items,
      '{"space":1,"min":0,"max":1,"active":false,"archived":false,"boxes":[],"images":[],"boxable":true,"featured":false,"personalization":false}'::jsonb || d);
    if exists(select from unnest(i.boxes) b where not exists(select from items where id=b and kind='box'))
      or exists(select from unnest(i.images) url where url is null or length(url)>2048 or url !~ '^https://[^[:space:]]+$')
      or length(i.image)>2048 or (coalesce(i.image,'')<>'' and i.image !~ '^https://[^[:space:]]+$')
      or length(i.description)>4000 or length(i.variant)>150 or length(i.dimensions)>150 or length(i.eta)>200
      or length(i.category)>100 then raise exception 'item'; end if;
    if i.category_id is not null then select name into strict i.category from categories where id=i.category_id; end if;
    insert into items(id,kind,name,description,image,category,variant,dimensions,eta,price,stock,space,min,max,boxes,
      active,archived,category_id,sku,images,featured,boxable,max_items,personalization)
    values(row_id,i.kind,trim(i.name),coalesce(i.description,''),coalesce(i.image,''),coalesce(i.category,''),
      coalesce(i.variant,''),coalesce(i.dimensions,''),coalesce(i.eta,''),i.price,i.stock,i.space,i.min,i.max,i.boxes,
      i.active,i.archived,i.category_id,nullif(trim(i.sku),''),i.images,i.featured,i.boxable,i.max_items,i.personalization)
    on conflict(id) do update set name=excluded.name,description=excluded.description,image=excluded.image,
      category=excluded.category,variant=excluded.variant,dimensions=excluded.dimensions,eta=excluded.eta,
      price=i.price,stock=i.stock,space=i.space,min=i.min,max=i.max,boxes=i.boxes,active=i.active,archived=i.archived,
      category_id=i.category_id,sku=excluded.sku,images=i.images,featured=i.featured,boxable=i.boxable,
      max_items=i.max_items,personalization=i.personalization
    where items.sold=i.sold and items.kind=i.kind;
    if not found then raise exception 'stock'; end if;
  else raise exception 'table';
  end case;
  insert into audit(actor,action,data) values(u,'save_catalog',jsonb_strip_nulls(jsonb_build_object(
    'table',p->>'table','id',row_id,'previous_stock',before_item.stock,'stock',i.stock,
    'previous_price',before_item.price,'price',i.price,'archived',d->'archived')));
  return jsonb_build_object('ok',true,'id',row_id);
end$$;

-- Quote from database values only. All lines with the same SKU share the discount tier and stock pool.
create function public.checkout(p jsonb,g text) returns jsonb
language plpgsql set search_path=pg_catalog,public,pg_temp as $$
declare
  req uuid:=(p->>'idempotency')::uuid;
  fingerprint text:=encode(sha256(convert_to((p-'secret')::text,'UTF8')),'hex');
  cart jsonb:=p->'cart';
  s jsonb;
  part jsonb;
  contents jsonb;
  entry jsonb;
  msg text;
  b items;
  i items;
  o orders;
  grp int:=0;
  q int;
  used bigint;
  units int;
  position_in_group int;
  lines_value jsonb:='[]';
  subtotal bigint;
  deduction bigint;
  fee_value int;
  target text;
  eta_value text;
begin
  if req is null or coalesce(g,'')='' or coalesce(p->>'secret','')='' then raise exception 'idempotency'; end if;
  perform pg_advisory_xact_lock(203146108);
  select * into o from orders where guest=g and request_id=req;
  if found then
    if o.request_fingerprint is distinct from fingerprint or o.secret is distinct from (p->>'secret') then
      raise exception 'idempotency';
    end if;
  else
    select config into strict s from settings;
    if s->'open' is distinct from 'true'::jsonb or s->'yape' is distinct from 'true'::jsonb
      or p->>'method' is distinct from 'yape' or coalesce(s->>'number','') !~ '^[0-9]{9}$'
      or trim(coalesce(s->>'holder',''))='' or coalesce(s->>'qr','') !~ '^(https://[^[:space:]]+|/brand/[a-zA-Z0-9_.-]+)$'
      or coalesce((s->>'minutes')::int,0) not between 1 and 43200
      or coalesce(p->>'phone','') !~ '^\+?[0-9]{7,15}$' or length(trim(coalesce(p->>'name',''))) not between 1 and 120
      or (s->'delivery'='true' and length(trim(coalesce(p->>'address','')))=0)
      or length(p->>'address')>500 or length(p->>'notes')>500 then raise exception 'invalid'; end if;
    if cart is null and p?'box' then
      cart:=jsonb_build_array(jsonb_build_object('box',p->'box','products',p->'products','message',p->'message'));
    end if;
    if jsonb_typeof(cart) is distinct from 'array' or jsonb_array_length(cart) not between 1 and 100 then
      raise exception 'cart';
    end if;
    for part in select value from jsonb_array_elements(cart) loop
      grp:=grp+1;
      used:=0;
      units:=0;
      position_in_group:=0;
      msg:=nullif(trim(part->>'message'),'');
      if part?'box' then
        if part?'qty' or part?'id' or jsonb_typeof(part->'products') is distinct from 'array' then
          raise exception 'box';
        end if;
        select * into strict b from items where id=(part->>'box')::uuid and kind='box'
          and active and not archived and category_visible(category_id) for update;
        if msg is not null and (not b.personalization or length(msg)>500 or jsonb_typeof(part->'message')<>'string') then
          raise exception 'personalization';
        end if;
        contents:=jsonb_build_array(jsonb_build_object('id',b.id,'qty',1))||(part->'products');
        eta_value:=coalesce(eta_value,b.eta);
      else
        if part?'products' or msg is not null then raise exception 'product'; end if;
        contents:=jsonb_build_array(part);
      end if;
      if jsonb_array_length(lines_value)+jsonb_array_length(contents)>100 then raise exception 'cart'; end if;
      for entry in select value from jsonb_array_elements(contents) loop
        position_in_group:=position_in_group+1;
        select * into strict i from items where id=(entry->>'id')::uuid and active and not archived
          and category_visible(category_id) for update;
        q:=(entry->>'qty')::int;
        if jsonb_typeof(entry->'qty') is distinct from 'number' or q not between 1 and 9999 then raise exception 'qty'; end if;
        if i.kind='box' then
          if not (part?'box') or i.id<>b.id or position_in_group<>1 then raise exception 'box'; end if;
        elsif part?'box' then
          if not i.boxable or (cardinality(i.boxes)>0 and not b.id=any(i.boxes)) then raise exception 'fit'; end if;
          used:=used+i.space::bigint*q;
          units:=units+q;
        end if;
        lines_value:=lines_value||jsonb_strip_nulls(jsonb_build_object('id',i.id,'sku',i.sku,
          'name',concat_ws(' · ',i.name,nullif(i.variant,'')),'kind',i.kind,'qty',q,'price',i.price,
          'group_index',case when part?'box' then grp end,'message',case when i.kind='box' then msg end,
          'dimensions',nullif(i.dimensions,''),'image',nullif(i.image,'')));
      end loop;
      if part?'box' and (used not between b.min and b.max or units>b.max_items) then raise exception 'capacity'; end if;
    end loop;

    with entries as (
      select line,idx,(line->>'id')::uuid as item_id,(line->>'qty')::int as qty from jsonb_array_elements(lines_value) with ordinality x(line,idx)
    ), tiers as (
      select e.item_id,sum(e.qty) as quantity from entries e group by e.item_id
    ), prices as (
      select e.*,t.price,least(t.price,coalesce((
        select max(d.amount+round(t.price::numeric*d.percent/100)::int)
        from discounts d where d.item_id=t.id and d.active and d.minimum<=tiers.quantity
          and (d.starts is null or d.starts<=now()) and (d.ends is null or d.ends>now())
      ),0)) as discount
      from entries e join tiers using(item_id) join items t on t.id=e.item_id
    )
    select jsonb_agg(line||jsonb_build_object('discount',discount) order by idx),
      sum(qty::bigint*price),sum(qty::bigint*discount)
      into lines_value,subtotal,deduction from prices;
    fee_value:=coalesce((s->>'fee')::int,0);
    if fee_value<0 or (p->>'total')::int is distinct from subtotal-deduction+fee_value then raise exception 'price'; end if;
    target:='ER-'||to_char(nextval('tickets'),'FM000000');
    if target like '%#%' then target:='ER-'||currval('tickets'); end if;
    insert into orders(code,guest,secret,expires_at,name,phone,address,notes,method,total,fee,discount,lines,details,eta,
      request_id,request_fingerprint)
    values(target,g,p->>'secret',now()+make_interval(mins=>(s->>'minutes')::int),p->>'name',p->>'phone',
      case when s->'delivery'='true' then p->>'address' end,p->>'notes','yape',subtotal-deduction+fee_value,
      fee_value,deduction,lines_value,s-array['bank_name','bank_holder','account','cci'],eta_value,req,fingerprint)
    returning * into o;
    insert into reservations(code,item_id,qty)
      select target,(x->>'id')::uuid,sum((x->>'qty')::int) from jsonb_array_elements(lines_value) x group by 2;
    if exists(select from reservations r join items t on r.item_id=t.id where r.code=target and r.qty>t.stock-t.reserved)
      then raise exception 'stock'; end if;
    update items t set reserved=t.reserved+r.qty from reservations r where t.id=r.item_id and r.code=target;
    insert into audit(action,data) values('reserved',jsonb_build_object('code',target));
  end if;
  return to_jsonb(o)-array['secret','guest','internal','request_id','request_fingerprint'];
end$$;

revoke all on function public.category_visible(uuid),public.list_catalog(boolean),public.save_catalog(jsonb,uuid),
  public.checkout(jsonb,text) from public,anon,authenticated;
grant execute on function public.category_visible(uuid),public.list_catalog(boolean),public.save_catalog(jsonb,uuid),
  public.checkout(jsonb,text) to service_role;
