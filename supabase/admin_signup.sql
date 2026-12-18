create table public.admin_invites (
 digest bytea primary key,
 expires_at timestamptz not null default now() + interval '7 days'
);
alter table public.admin_invites enable row level security;
revoke all on public.admin_invites from public, anon, authenticated;

create or replace function public.create_account() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 requested text := new.raw_user_meta_data->>'role';
 account_role text := 'client';
begin
 if requested='admin' then
   delete from public.admin_invites
   where digest=sha256(convert_to(trim(new.raw_user_meta_data->>'invite'),'UTF8'))
     and expires_at>now();
   if not found then raise exception 'Convite administrativo inválido ou expirado'; end if;
   account_role:='admin';
 elsif requested='professional' then
   account_role:='professional';
 end if;
 insert into public.accounts(id,name,email,role)
 values(new.id,left(coalesce(nullif(new.raw_user_meta_data->>'name',''),split_part(new.email,'@',1)),100),new.email,account_role);
 return new;
end $$;
