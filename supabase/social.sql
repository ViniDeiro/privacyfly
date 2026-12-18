-- Execute uma vez após schema.sql
begin;
create table public.stories (
 id uuid primary key default gen_random_uuid(),
 profile_id uuid not null references public.profiles on delete cascade,
 url text not null,
 created_at timestamptz not null default now()
);
alter table public.stories enable row level security;
revoke all on public.stories from public, anon, authenticated;
grant select on public.stories to anon, authenticated;
grant insert(profile_id,url),delete on public.stories to authenticated;
create policy visible_story on public.stories for select using (
 created_at > now()-interval '24 hours' and exists (
 select from public.public_profiles p where p.id=profile_id and
 (p.photo=stories.url or exists(select from jsonb_array_elements(p.media) m where m->>'url'=stories.url))));
create policy publish_story on public.stories for insert to authenticated with check (
 public.privacyfly_role()='professional' and exists (
 select from public.public_profiles p where p.id=profile_id and p.user_id=auth.uid() and
 (p.photo=stories.url or exists(select from jsonb_array_elements(p.media) m where m->>'url'=stories.url))));
create policy remove_story on public.stories for delete to authenticated using (
 exists(select from public.profiles p where p.id=profile_id and p.user_id=auth.uid()));
create index on public.stories(created_at);

create table public.messages (
 id bigint generated always as identity primary key,
 sender uuid not null references public.accounts on delete cascade,
 recipient uuid not null references public.accounts on delete cascade,
 body text not null check(length(btrim(body)) between 1 and 2000),
 created_at timestamptz not null default now(),
 check(sender<>recipient)
);
create index on public.messages(sender,recipient,id desc);
create index on public.messages(recipient,sender,id desc);
alter table public.messages enable row level security;
revoke all on public.messages from public, anon, authenticated;

create function public.send_message(peer uuid, content text) returns void
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if not exists(
 select from public.accounts c join public.public_profiles p on true
 where c.active and c.role='client' and
 ((c.id=me and p.user_id=peer) or
 (p.user_id=me and c.id=peer and exists(
 select from public.messages where sender=peer and recipient=me))))
 then raise exception 'Conversa indisponível'; end if;
 insert into public.messages(sender,recipient,body) values(me,peer,btrim(content));
end $$;

create function public.chat_inbox() returns table(peer uuid, display_name text, body text, created_at timestamptz)
language sql stable security definer set search_path='' as $$
 with latest as (
 select distinct on (other_id) other_id,m.body,m.created_at,m.id
 from public.messages m cross join lateral (
 select case when m.sender=auth.uid() then m.recipient else m.sender end other_id) x
 where (m.sender=auth.uid() or m.recipient=auth.uid())
 and public.privacyfly_role() in ('client','professional')
 order by other_id,m.id desc)
 select l.other_id,coalesce(p.name,a.name),l.body,l.created_at
 from latest l join public.accounts a on a.id=l.other_id and a.active
 left join public.public_profiles p on p.user_id=a.id
 where a.role='client' or p.id is not null order by l.id desc
$$;

create function public.chat_history(peer uuid, older bigint default null)
returns table(id bigint,sender uuid,body text,created_at timestamptz)
language sql stable security definer set search_path='' as $$
 select m.id,m.sender,m.body,m.created_at from public.messages m
 where public.privacyfly_role() in ('client','professional')
 and ((m.sender=auth.uid() and m.recipient=peer) or (m.sender=peer and m.recipient=auth.uid()))
 and (older is null or m.id<older) order by m.id desc limit 50
$$;
revoke all on function public.send_message(uuid,text),public.chat_history(uuid,bigint),public.chat_inbox() from public,anon;
grant execute on function public.send_message(uuid,text),public.chat_history(uuid,bigint),public.chat_inbox() to authenticated;
commit;
