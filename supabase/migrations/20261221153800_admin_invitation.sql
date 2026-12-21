create table public.first_admin(email text primary key);
alter table public.first_admin enable row level security;
revoke all on public.first_admin from public,anon,authenticated,service_role;

create function public.accept_invitation() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.invited_at is not null and new.email_confirmed_at is not null and not exists(select 1 from public.admins) then
   delete from public.first_admin where email=lower(new.email);
   if found then
    insert into public.admins(id) values(new.id);
    insert into public.audit(actor,action,data) values(new.id,'first_admin','{}');
   end if;
 end if;
 return new;
end$$;
revoke all on function public.accept_invitation() from public,anon,authenticated;
create trigger er_accept after update of email_confirmed_at on auth.users
for each row when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
execute function public.accept_invitation();