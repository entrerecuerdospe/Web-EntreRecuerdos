create table admins(id uuid primary key references auth.users on delete cascade);
create table settings(id boolean primary key default true check(id), config jsonb not null);
insert into settings(config) values ('{"brand":"Entre Recuerdos","logo":"/brand/logo-entre-recuerdos.webp","minutes":30,"fee":0,"open":false,"bank":false,"yape":false,"delivery":false}');
create table items(
 id uuid primary key default gen_random_uuid(), kind text not null check(kind in ('box','product')),
 name text not null check(length(trim(name)) between 1 and 150), description text default '', image text default '',
 category text default '', variant text default '', dimensions text default '', eta text default '',
 price int not null check(price>=0), stock int not null check(stock>=reserved), reserved int not null default 0 check(reserved>=0),
 sold int not null default 0 check(sold>=0), space int not null default 1 check(space>0 or kind='box'),
 min int not null default 0 check(min>=0), max int not null default 1 check(kind='product' or max>=min and max>0),
 boxes uuid[] not null default '{}', active boolean not null default false, archived boolean not null default false
);
create table discounts(id uuid primary key default gen_random_uuid(), item_id uuid not null references items on delete cascade,
 percent int not null default 0 check(percent between 0 and 100), amount int not null default 0 check(amount>=0),
 minimum int not null default 1 check(minimum>=1), starts timestamptz, ends timestamptz, active boolean not null default false,
 check((percent=0)<>(amount=0)),check(starts<=ends));
create index on discounts(item_id);
create sequence tickets;
create table orders(
 id uuid primary key default gen_random_uuid(),code text unique not null, guest text not null,secret text not null,
 created_at timestamptz default now(),expires_at timestamptz not null,name text not null,phone text not null,address text,notes text,
 method text not null check(method in ('yape','bank')), total int not null check(total>0),fee int not null check(fee>=0),
 discount int not null check(discount>=0),lines jsonb not null,details jsonb not null,eta text,
 payment text not null default 'pending' check(payment in ('pending','review','confirmed','rejected')),
 status text not null default 'received' check(status in ('received','waiting','preparing','ready','completed','cancelled')),
 reason text default '',internal text default '',archived boolean not null default false);
create index on orders(expires_at) where payment in ('pending','rejected') and status <> 'cancelled';
create table reservations(code text references orders(code), item_id uuid references items,qty int not null check(qty>0), primary key(code,item_id));
create index on reservations(item_id);
create table proofs(id uuid primary key default gen_random_uuid(),code text not null references orders(code),reference text not null,hash text not null,path text unique not null,created_at timestamptz default now());
create index on proofs(code);
create index on proofs(hash);
create table reviews(id uuid primary key default gen_random_uuid(),code text unique references orders(code),rating int not null check(rating between 1 and 5),comment text not null check(length(trim(comment)) between 1 and 800),published boolean default false);
create table messages(id uuid primary key default gen_random_uuid(),guest text not null,body text not null check(length(trim(body)) between 1 and 1500),staff boolean not null,created_at timestamptz default now(),code text references orders(code),closed boolean default false,seen boolean default false);
create index on messages(guest,created_at);
create table audit(id bigint generated always as identity primary key,actor uuid,action text not null,data jsonb,created_at timestamptz default now());
create table limits(k text primary key,n int default 1,t timestamptz default now());
do $$declare tab text;
begin
 foreach tab in array array['admins','settings','items','discounts','orders','reservations','proofs','reviews','messages','audit','limits'] loop
 execute format('alter table public.%I enable row level security',tab);
 execute format('revoke all on public.%I from anon,authenticated,public',tab);
 execute format('grant all on public.%I to service_role',tab);
 execute format('create policy server_only on public.%I for all to service_role using(true) with check(true)',tab);
 end loop;
end$$;
grant usage on sequence tickets to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('proofs','proofs',false,5242880,array['image/webp']),('catalog','catalog',true,5242880,array['image/webp']);

create function throttle(bucket text) returns int language sql set search_path=public,pg_temp as $$
 delete from limits where t < now()-interval '5 minutes';
 insert into limits(k) values(bucket) on conflict(k) do update set n=limits.n+1 returning n
$$;

create function inventory_event(ticket text, event text) returns void language plpgsql set search_path=public,pg_temp as $$
begin
 update items i set reserved=reserved-r.qty,stock=stock-case when event='sold' then r.qty else 0 end,
 sold=sold+case when event='sold' then r.qty else 0 end
 from reservations r where i.id=r.item_id and r.code=ticket;
 insert into audit(action,data) values(event,jsonb_build_object('code',ticket));
end$$;

create function commerce(a text,p jsonb,g text,u uuid) returns jsonb language plpgsql set search_path=public,pg_temp as $$
declare
 s jsonb; result jsonb; d jsonb:=p->'data'; b items; i items; o orders; r record; entry jsonb;
 used int:=0; subtotal int:=0; deduction int:=0; disc int; fee_value int; q int; lines_value jsonb:='[]';
 target text:=p->>'code'; pay text:=p->>'payment'; state text:=p->>'status'; conversation text:=g;
 admin boolean:=exists(select 1 from admins where id=u);
begin
 if a not in ('catalog','create','track','proof','messages','send','review','seen') and not admin then raise exception 'denied'; end if;
 if a in ('catalog','create','track','proof','dashboard','update','save','remove','review') then
 perform pg_advisory_xact_lock(203146108);
 for r in update orders set status='cancelled',reason='Reserva vencida' where payment in ('pending','rejected') and status<>'cancelled' and expires_at<=now() returning code loop
 perform inventory_event(r.code,'expired');
 end loop;
 end if;
 select config into s from settings;
 if a in ('dashboard','catalog') then
 result:=jsonb_build_object('settings',s,
 'items',coalesce((select jsonb_agg(i2 order by i2.name) from items i2 where a='dashboard' or active and not archived and stock>reserved),'[]'),
 'discounts',coalesce((select jsonb_agg(x) from discounts x where a='dashboard' or active and (starts is null or starts<=now()) and (ends is null or ends>=now())),'[]'),
 'reviews',coalesce((select jsonb_agg(to_jsonb(v)-'code') from reviews v where a='dashboard' or published),'[]'));
 if a='catalog' then return result; end if;
 return result||jsonb_build_object(
 'orders',coalesce((select jsonb_agg(to_jsonb(x)-'secret'-'guest' order by x.created_at desc) from orders x),'[]'),
 'audit',coalesce((select jsonb_agg(x order by x.created_at desc) from audit x),'[]'),
 'messages',coalesce((select jsonb_agg(x order by x.created_at) from messages x),'[]'),
 'proofs',coalesce((select jsonb_agg(x order by x.created_at desc) from proofs x),'[]'));
 elsif a='create' then
 if s->'open' is distinct from 'true'::jsonb or p->>'method' not in ('yape','bank') or s->(p->>'method') is distinct from 'true'::jsonb
 or coalesce(p->>'phone','') !~ '^\+?[0-9]{7,15}$' or length(trim(coalesce(p->>'name',''))) not between 1 and 120
 or s->'delivery'='true' and length(trim(coalesce(p->>'address','')))=0 then raise exception 'invalid'; end if;
 select * into strict b from items where id=(p->>'box')::uuid and kind='box';
 target:='ER-'||to_char(nextval('tickets'),'FM000000');
 if target like '%#%' then target:='ER-'||currval('tickets'); end if;
 fee_value:=coalesce((s->>'fee')::int,0);
 for entry in select value from jsonb_array_elements(jsonb_build_array(jsonb_build_object('id',b.id,'qty',1))||coalesce(p->'products','[]')) loop
 select * into strict i from items where id=(entry->>'id')::uuid and active and not archived;
 q:=(entry->>'qty')::int;
 if q is null or q<=0 or q>i.stock-i.reserved or (subtotal>=0 and jsonb_array_length(lines_value)>0 and i.kind<>'product') then raise exception 'stock'; end if;
 if i.kind='product' then
 if cardinality(i.boxes)>0 and not b.id=any(i.boxes) then raise exception 'fit'; end if;
 used:=used+i.space*q;
 end if;
 select least(i.price,coalesce(max(amount+round(i.price::numeric*percent/100)::int),0)) into disc from discounts
 where active and item_id=i.id and minimum<=q and (starts is null or starts<=now()) and (ends is null or ends>=now());
 subtotal:=subtotal+i.price*q; deduction:=deduction+disc*q;
 lines_value:=lines_value||jsonb_build_object('id',i.id,'name',concat_ws(' · ',i.name,nullif(i.variant,'')),'kind',i.kind,'qty',q,'price',i.price,'discount',disc);
 end loop;
 if used not between b.min and b.max or (p->>'total')::int is distinct from subtotal-deduction+fee_value then raise exception 'price'; end if;
 insert into orders(code,guest,secret,expires_at,name,phone,address,notes,method,total,fee,discount,lines,details,eta)
 values(target,g,p->>'secret',now()+make_interval(mins=>(s->>'minutes')::int),p->>'name',p->>'phone',p->>'address',p->>'notes',p->>'method',subtotal-deduction+fee_value,fee_value,deduction,lines_value,s,b.eta) returning * into o;
 insert into reservations select target,(x->>'id')::uuid,(x->>'qty')::int from jsonb_array_elements(lines_value) x;
 update items t set reserved=t.reserved+h.qty from reservations h where t.id=h.item_id and h.code=target;
 insert into audit(action,data) values('reserved',jsonb_build_object('code',target));
 return to_jsonb(o)-'secret'-'guest'-'internal';
 elsif a in ('track','proof','review','update') then
 select * into strict o from orders where code=target and (a='update' or guest=g or secret=p->>'secret') for update;
 if a='track' then return to_jsonb(o)-'secret'-'guest'-'internal'; end if;
 if a='proof' and o.payment in ('pending','rejected') and o.status<>'cancelled' then
 if o.method='yape' and (p->>'reference') !~ '^[0-9]{3}$' or length(trim(p->>'reference')) not between 1 and 100 then raise exception 'reference'; end if;
 insert into proofs(code,reference,hash,path) values(target,p->>'reference',p->>'hash',p->>'path');
 update orders set payment='review',reason='' where code=target;
 insert into audit(action,data) values('review',jsonb_build_object('code',target));
 elsif a='review' and o.status='completed' then
 insert into reviews(code,rating,comment) values(target,(p->>'rating')::int,p->>'comment');
 elsif a='update' then
 if pay is not null and pay<>o.payment then
 if o.payment<>'review' or o.status='cancelled' or pay not in ('confirmed','rejected') then raise exception 'transition'; end if;
 if pay='confirmed' then perform inventory_event(target,'sold');
 elsif coalesce(trim(p->>'reason'),'')='' then raise exception 'reason'; end if;
 update orders set payment=pay,reason=coalesce(p->>'reason',''),expires_at=now()+make_interval(mins=>(s->>'minutes')::int) where code=target;
 end if;
 if state is not null and state<>o.status then
 if state='cancelled' and o.status not in ('cancelled','completed') and coalesce(pay,o.payment)<>'confirmed' then perform inventory_event(target,'cancelled');
 elsif not ((state='waiting' and o.status='received') or (o.payment='confirmed' and
 ((state='preparing' and o.status in ('received','waiting')) or (state='ready' and o.status='preparing') or (state='completed' and o.status='ready')))) then raise exception 'transition'; end if;
 update orders set status=state where code=target;
 end if;
 update orders set internal=coalesce(p->>'internal',internal),address=coalesce(p->>'address',address),phone=coalesce(p->>'phone',phone),archived=coalesce((p->>'archived')::boolean,archived) where code=target;
 else raise exception 'transition'; end if;
 elsif a='save' then
 case p->>'table'
 when 'settings' then
 if coalesce((d->>'minutes')::int,0) not between 1 and 43200 or (d->>'fee')::int<0 then raise exception 'settings'; end if;
 update settings set config=d;
 when 'items' then
 select * into i from jsonb_populate_record(null::items,'{"space":1,"min":0,"max":1,"active":false,"archived":false,"boxes":[]}'::jsonb||d);
 insert into items(id,kind,name,description,image,category,variant,dimensions,eta,price,stock,space,min,max,boxes,active,archived)
 values(coalesce(i.id,gen_random_uuid()),i.kind,i.name,coalesce(i.description,''),coalesce(i.image,''),coalesce(i.category,''),coalesce(i.variant,''),coalesce(i.dimensions,''),coalesce(i.eta,''),i.price,i.stock,i.space,i.min,i.max,i.boxes,i.active,i.archived)
 on conflict(id) do update set name=i.name,description=i.description,image=i.image,category=i.category,variant=i.variant,dimensions=i.dimensions,eta=i.eta,price=i.price,stock=i.stock,space=i.space,min=i.min,max=i.max,boxes=i.boxes,active=i.active,archived=i.archived
 where items.sold=coalesce(i.sold,items.sold) and items.kind=i.kind;
 if not found then raise exception 'stock'; end if;
 when 'discounts' then
 insert into discounts select * from jsonb_populate_record(null::discounts,d||jsonb_build_object('id',coalesce(d->>'id',gen_random_uuid()::text)))
 on conflict(id) do update set item_id=excluded.item_id,percent=excluded.percent,amount=excluded.amount,minimum=excluded.minimum,starts=excluded.starts,ends=excluded.ends,active=excluded.active;
 when 'reviews' then update reviews set published=(d->>'published')::boolean where id=(d->>'id')::uuid;
 else raise exception 'table'; end case;
 elsif a='remove' then delete from items where id=(p->>'id')::uuid and reserved=0 and sold=0;
 if not found then raise exception 'stock'; end if;
 elsif a='messages' then return coalesce((select jsonb_agg(m order by m.created_at) from messages m where guest=g),'[]');
 elsif a in ('reply','send','close','seen') then
 if admin and a<>'send' then conversation:=coalesce(p->>'guest',g); end if;
 if a='seen' then update messages set seen=true where guest=conversation and staff=(conversation=g);
 elsif a='close' then update messages set closed=(p->>'closed')::boolean where guest=conversation;
 else
 if target is not null and not exists(select from orders where code=target and guest=conversation) then raise exception 'ticket'; end if;
 update messages set closed=false where guest=conversation and closed;
 insert into messages(guest,body,staff,code) values(conversation,p->>'body',a='reply',target);
 end if;
 else raise exception 'action'; end if;
 if admin and a in ('save','remove','update','reply','close') then
 insert into audit(actor,action,data) values(u,a,p-array['body','phone','address','internal','secret','token','password','access_token']);
 end if;
 return '{"ok":true}';
end$$;

revoke all on function commerce(text,jsonb,text,uuid),inventory_event(text,text),throttle(text) from public,anon,authenticated;
grant execute on function commerce(text,jsonb,text,uuid),inventory_event(text,text),throttle(text) to service_role;
