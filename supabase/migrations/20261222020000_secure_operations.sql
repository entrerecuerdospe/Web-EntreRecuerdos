-- Extends the existing order ledger. Run after catalog_cart, in a single transaction.
alter table public.admins add column role text check(role in ('owner','catalog','orders','payments','support'));
do $$
begin
  if (select count(*) from public.admins)>1 then
    raise exception 'Assign the existing administrators explicitly before upgrading';
  end if;
  update public.admins set role='owner';
end $$;
alter table public.admins alter column role set not null;

-- Auth users are outside the API schema. This trigger never returns identity data.
create function public.require_verified_admin() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if not exists(select 1 from auth.users where id=new.id and email_confirmed_at is not null)
    then raise exception 'unverified account'; end if;
  return new;
end$$;
revoke execute on function public.require_verified_admin() from public,anon,authenticated,service_role;
create trigger verified_admin before insert or update on public.admins
for each row execute function public.require_verified_admin();

create or replace function public.accept_invitation() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.invited_at is not null and new.email_confirmed_at is not null then
   perform pg_advisory_xact_lock(203146108);
   if not exists(select from public.admins) then
     delete from public.first_admin where email=lower(new.email);
     if found then
       insert into public.admins(id,role) values(new.id,'owner');
       insert into public.audit(actor,action,data) values(new.id,'first_admin','{}');
     end if;
   end if;
 end if;
 return new;
end$$;

alter table public.orders
  drop constraint orders_payment_check,
  add constraint orders_payment_check check(payment in
    ('pending','review','correction','rejected','confirmed','cancelled','refund_pending','refunded')),
  add column preparation text not null default 'pending'
    check(preparation in ('pending','selecting','assembling','personalizing','packed')),
  add column delivery_state text not null default 'pending'
    check(delivery_state in ('pending','ready','transit','delivered'));
update public.orders set preparation='packed',
  delivery_state=case when status='completed' then 'delivered' else 'ready' end where status in ('ready','completed');
create index orders_guest_time on public.orders(guest,created_at desc);

-- Only reconciled receiver movements are unique. The short Yape code can recur.
create table public.settlements(
  movement text primary key check(movement ~ '^[A-Z0-9]{6,80}$'),
  code text not null unique references public.orders(code),
  proof_id uuid not null unique references public.proofs(id),
  amount integer not null check(amount>0),
  actor uuid not null,
  created_at timestamptz not null default now()
);
create table public.order_events(
  id bigint generated always as identity primary key,
  code text not null references public.orders(code),
  actor uuid, created_at timestamptz not null default clock_timestamp(),
  status text not null, payment text not null, preparation text not null, delivery_state text not null
);
create index order_events_ticket on public.order_events(code,id);
alter table public.settlements enable row level security;
alter table public.order_events enable row level security;
revoke all on public.settlements, public.order_events from public,anon,authenticated,service_role;
grant select,insert on public.settlements, public.order_events to service_role;
grant usage on sequence public.order_events_id_seq,public.audit_id_seq to service_role;
revoke update,delete,truncate on public.audit from service_role;
revoke update,delete,truncate on public.settlements,public.order_events from service_role;
create function public.record_progress() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
  if tg_op='INSERT' or (old.status,old.payment,old.preparation,old.delivery_state)
        is distinct from (new.status,new.payment,new.preparation,new.delivery_state) then
    insert into order_events(code,actor,status,payment,preparation,delivery_state)
    values(new.code,nullif(current_setting('er.actor',true),'')::uuid,new.status,new.payment,new.preparation,new.delivery_state);
  end if;
  return new;
end$$;
revoke execute on function public.record_progress() from public,anon,authenticated;
create trigger record_progress after insert or update on public.orders for each row execute function public.record_progress();

create function public.change_order(o public.orders,p jsonb,u uuid,staff text)
returns void language plpgsql set search_path=public,pg_temp as $$
declare
  pay text:=p->>'payment'; state text:=p->>'status';
  prep text:=p->>'preparation'; shipping text:=p->>'delivery_state';
  reason text:=trim(p->>'reason'); proof uuid; movement text:=upper(trim(p->>'movement'));
  has_box boolean:=exists(select from jsonb_array_elements(o.lines) l where l->>'kind'='box');
  custom boolean:=exists(select from jsonb_array_elements(o.lines) l where nullif(l->>'message','') is not null);
begin
  if num_nonnulls(pay,state,prep,shipping)>1 or u is null or staff is null then raise exception 'transition'; end if;
  if pay is not null then
    if staff not in ('owner','payments') or o.status='cancelled' then raise exception 'denied'; end if;
    if o.payment='review' and pay in ('confirmed','correction','rejected') then
      select id into strict proof from proofs where code=o.code order by created_at desc,id desc limit 1;
      if proof is distinct from (p->>'proof_id')::uuid then raise exception 'stale proof'; end if;
      if pay='confirmed' then
        insert into settlements(movement,code,proof_id,amount,actor) values(movement,o.code,proof,o.total,u);
        perform inventory_event(o.code,'sold');
        o.reason:='';
      else
        if coalesce(length(reason),0) not between 1 and 500 then raise exception 'reason'; end if;
        o.reason:=reason;
        if pay='rejected' then
          o.expires_at:=now()+make_interval(mins=>(o.details->>'minutes')::int);
        end if;
      end if;
    elsif o.payment='confirmed' and pay='refund_pending' and staff='owner' then
      if coalesce(length(reason),0) not between 1 and 500 then raise exception 'reason'; end if;
      o.reason:=reason;
    elsif o.payment='refund_pending' and pay='refunded' and staff='owner' then
      if o.status<>'completed' then o.status:='cancelled'; end if;
    else raise exception 'transition'; end if;
    o.payment:=pay;
  else
    if staff not in ('owner','orders') then raise exception 'denied'; end if;
    if state='cancelled' and o.status in ('received','waiting') and o.payment in ('pending','rejected') then
      perform inventory_event(o.code,'cancelled');
      o.status:='cancelled'; o.payment:='cancelled';
    elsif state='waiting' and o.status='received' and o.payment in ('pending','review','correction','rejected') then
      o.status:='waiting';
    elsif num_nonnulls(state,prep,shipping)>0 then
      if o.payment<>'confirmed' then raise exception 'transition'; end if;
      if state='preparing' and o.status in ('received','waiting') then
        o.status:=state;
      elsif prep is not null and o.status='preparing' and (
        (o.preparation='pending' and prep='selecting') or
        (o.preparation='selecting' and prep='assembling' and has_box) or
        (o.preparation='assembling' and prep='personalizing' and custom) or
        (prep='packed' and ((o.preparation='selecting' and not has_box) or
          (o.preparation='assembling' and not custom) or o.preparation='personalizing'))
      ) then o.preparation:=prep;
      elsif state='ready' and o.status='preparing' and o.preparation='packed' then
        o.status:='ready'; o.delivery_state:='ready';
      elsif shipping='transit' and o.status='ready' and o.delivery_state='ready' and o.details->'delivery'='true' then
        o.delivery_state:='transit';
      elsif state='completed' and o.status='ready' and o.delivery_state=(
        case when o.details->'delivery'='true' then 'transit' else 'ready' end) then
        o.status:='completed'; o.delivery_state:='delivered';
      else raise exception 'transition'; end if;
    end if;
    if (p?'phone' and coalesce(p->>'phone','') !~ '^\+?[0-9]{7,15}$') or length(p->>'address')>500 or length(p->>'internal')>2000
      then raise exception 'fields'; end if;
    o.phone:=coalesce(p->>'phone',o.phone);
    o.address:=coalesce(p->>'address',o.address);
    o.internal:=coalesce(p->>'internal',o.internal);
    o.archived:=coalesce((p->>'archived')::boolean,o.archived);
  end if;
  update orders set status=o.status,payment=o.payment,reason=o.reason,expires_at=o.expires_at,
    preparation=o.preparation,delivery_state=o.delivery_state,phone=o.phone,address=o.address,
    internal=o.internal,archived=o.archived where code=o.code;
end$$;
revoke execute on function public.change_order(public.orders,jsonb,uuid,text) from public,anon,authenticated;
grant execute on function public.change_order(public.orders,jsonb,uuid,text) to service_role;

create or replace function public.commerce(a text,p jsonb,g text,u uuid) returns jsonb
language plpgsql set search_path=public,pg_temp as $$
declare
  s jsonb; d jsonb:=p->'data'; result jsonb:='{"ok":true}'; o orders; r record;
  target text:=p->>'code'; conversation text:=g; staff text;
  owner_mode boolean; can_pay boolean; can_ship boolean; can_stock boolean; can_chat boolean;
begin
  if a is null or jsonb_typeof(p) is distinct from 'object' then raise exception 'request'; end if;
  if a in ('catalog','create','track','proof','dashboard','update','save','remove','review','role','history') then
    perform pg_advisory_xact_lock(203146108);
  end if;
  select role into staff from admins where id=u for share;
  if staff is null and a not in ('catalog','create','track','proof','messages','send','review','seen','history')
    then raise exception 'denied'; end if;
  owner_mode:=coalesce(staff='owner',false);
  can_pay:=owner_mode or coalesce(staff='payments',false);
  can_ship:=owner_mode or coalesce(staff='orders',false);
  can_stock:=owner_mode or coalesce(staff='catalog',false);
  can_chat:=owner_mode or coalesce(staff='support',false);
  perform set_config('er.actor','',true);
  if a in ('catalog','create','track','proof','dashboard','update','save','remove','review','history') then
    for r in update orders set status='cancelled',payment='cancelled',reason='Reserva vencida'
      where payment in ('pending','rejected') and status<>'cancelled' and expires_at<=now() returning code loop
      perform inventory_event(r.code,'expired');
    end loop;
  end if;
  perform set_config('er.actor',coalesce(u::text,''),true);
  select config into strict s from settings;
  if a='catalog' then
    return list_catalog(false)||jsonb_build_object('settings',s-array['account','cci','bank_holder','bank_name','qr','number','holder']);
  elsif a='dashboard' then
    result:=case when can_stock then list_catalog(true) else '{"categories":[],"items":[],"reviews":[],"discounts":[]}'::jsonb end;
    return result||jsonb_build_object(
      'role',staff,'settings',case when owner_mode then s else '{}' end,
      'sessions',coalesce((select jsonb_agg(codes) from (select jsonb_agg(code order by created_at desc) codes from orders where owner_mode group by guest) guests),'[]'),
      'admins',coalesce((select jsonb_agg(m) from admins m where owner_mode),'[]'),
      'orders',coalesce((select jsonb_agg(
        (to_jsonb(x)-array['guest','secret','request_id','request_fingerprint','details']) ||
        jsonb_build_object('delivery',coalesce(x.details->'delivery','false')) ||
        case when can_ship then '{}'::jsonb else '{"phone":"","address":"","internal":"","notes":"","lines":[]}' end
        order by x.created_at desc) from orders x where can_pay or can_ship),'[]'),
      'proofs',coalesce((select jsonb_agg(to_jsonb(f)-'path' order by f.created_at desc,f.id desc) from proofs f where can_pay),'[]'),
      'messages',coalesce((select jsonb_agg(m order by m.created_at) from messages m where can_chat),'[]'),
      'audit',coalesce((select jsonb_agg(t order by t.created_at desc) from
        (select actor,action,created_at,data-'data' as data from audit where owner_mode order by id desc limit 500) t),'[]'));
  elsif a='history' then
    return coalesce((select jsonb_agg(t order by t.created_at desc) from
      (select code,created_at,total,payment,status from orders where guest=g order by created_at desc limit 100) t),'[]');
  elsif a='create' then
    if p->>'method' is distinct from 'yape' or nullif(g,'') is null then raise exception 'request'; end if;
    return checkout(p,g);
  elsif a='authorize_upload' and can_stock then return result;
  elsif a='signed' and can_pay then
    select jsonb_build_object('path',path) into strict result from proofs where id=(p->>'id')::uuid;
    insert into audit(actor,action,data) values(u,'signed',jsonb_build_object('id',p->>'id'));
    return result;
  elsif a='role' and owner_mode then
    if (d->>'id')::uuid=u or not (d?'role') then raise exception 'role'; end if;
    if d->>'role' is null then
      delete from admins where id=(d->>'id')::uuid;
      if not found then raise exception 'unknown'; end if;
    else
      insert into admins(id,role) values((d->>'id')::uuid,d->>'role')
        on conflict(id) do update set role=excluded.role;
    end if;
  elsif a in ('track','proof','review','update') then
    select * into strict o from orders where code=target and
      (a='update' or guest=g or secret=p->>'secret') for update;
    if a='track' then
      return (to_jsonb(o)-array['guest','secret','internal','request_id','request_fingerprint']) ||
        jsonb_build_object('events',coalesce((select jsonb_agg(to_jsonb(e)-array['actor','id','code'] order by id)
          from order_events e where e.code=target),'[]'));
    elsif a='proof' and o.payment in ('pending','rejected','correction') and o.status<>'cancelled' then
      if (o.method='yape' and coalesce(p->>'reference','') !~ '^[0-9]{3}$')
        or length(trim(p->>'reference')) not between 1 and 100
        or coalesce(p->>'path','') !~ '^[0-9a-f-]{36}[.]webp$'
        or coalesce(p->>'hash','') !~ '^[a-f0-9]{64}$'
        or (select count(*) from proofs where code=target)>=10 then raise exception 'proof'; end if;
      insert into proofs(code,reference,hash,path,created_at) values(target,p->>'reference',p->>'hash',p->>'path',clock_timestamp());
      update orders set payment='review',reason='' where code=target;
    elsif a='review' and o.status='completed' and o.payment='confirmed' then
      insert into reviews(code,rating,comment) values(target,(p->>'rating')::int,p->>'comment');
    elsif a='update' then perform change_order(o,p,u,staff);
    else raise exception 'transition'; end if;
  elsif a='save' and can_stock then
    case p->>'table'
    when 'settings' then
      if not owner_mode or coalesce((d->>'minutes')::int,0) not between 1 and 43200
        or coalesce((d->>'fee')::int,-1)<0 or d->'bank'='true'
        or (d->'open'='true' and d->'yape' is distinct from 'true'::jsonb)
        or (d->'yape'='true' and (coalesce(d->>'number','') !~ '^[0-9]{9}$'
          or nullif(trim(d->>'holder'),'') is null or nullif(trim(d->>'qr'),'') is null))
        then raise exception 'settings'; end if;
      update settings set config=(d-array['account','cci','bank_holder','bank_name'])||'{"bank":false}'::jsonb;
    when 'items','categories' then result:=save_catalog(p,u);
    when 'discounts' then
      insert into discounts select * from jsonb_populate_record(null::discounts,d||jsonb_build_object('id',coalesce(d->>'id',gen_random_uuid()::text)))
        on conflict(id) do update set item_id=excluded.item_id,percent=excluded.percent,amount=excluded.amount,
        minimum=excluded.minimum,starts=excluded.starts,ends=excluded.ends,active=excluded.active;
    when 'reviews' then update reviews set published=(d->>'published')::boolean where id=(d->>'id')::uuid;
    else raise exception 'table'; end case;
  elsif a='remove' and can_stock then
    update items set archived=true,active=false where id=(p->>'id')::uuid;
    if not found then raise exception 'item'; end if;
  elsif a='messages' then
    return coalesce((select jsonb_agg(to_jsonb(m)-'guest' order by m.created_at) from messages m where guest=g),'[]');
  elsif a in ('reply','send','close','seen') then
    if a in ('reply','close') or (a='seen' and p?'guest') then
      if not can_chat then raise exception 'denied'; end if;
      conversation:=p->>'guest';
    end if;
    if a='seen' then update messages set seen=true where guest=conversation and staff=(conversation=g);
    elsif a='close' then update messages set closed=(p->>'closed')::boolean where guest=conversation;
    else
      if target is not null and not exists(select from orders where code=target and guest=conversation) then raise exception 'ticket'; end if;
      update messages set closed=false where guest=conversation and closed;
      insert into messages(guest,body,staff,code) values(conversation,p->>'body',a='reply',target);
    end if;
  else raise exception 'denied'; end if;
  if a in ('save','remove','update','reply','close','role','proof') then
    insert into audit(actor,action,data) values(u,a,jsonb_strip_nulls(jsonb_build_object(
      'code',target,'table',p->>'table','id',coalesce(result->>'id',p->>'id',d->>'id'),
      'role',d->>'role','price',d->'price','stock',d->'stock','status',p->>'status','payment',p->>'payment',
      'preparation',p->>'preparation','delivery_state',p->>'delivery_state')));
  end if;
  return result;
end$$;
revoke execute on function public.commerce(text,jsonb,text,uuid) from public,anon,authenticated;
grant execute on function public.commerce(text,jsonb,text,uuid) to service_role;
