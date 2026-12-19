-- Apply once after directory.sql and social.sql, in one transaction.
alter table public.accounts add column muted_until timestamptz, add column removed_at timestamptz;
revoke update(active) on public.accounts from authenticated;
alter table public.messages add column hidden_at timestamptz;

create table public.moderation_log (
 id bigint generated always as identity primary key,
 actor uuid not null, subject uuid not null, action text not null,
 reason text not null, message_id bigint, peer_id uuid, created_at timestamptz not null default now()
);
create table public.user_notices (
 id bigint generated always as identity primary key, recipient uuid not null references public.accounts on delete cascade,
 body text not null, created_at timestamptz not null default now(), seen boolean not null default false
);
create index on public.user_notices(recipient,seen);
alter table public.moderation_log enable row level security;
alter table public.user_notices enable row level security;
revoke all on public.moderation_log,public.user_notices from public,anon,authenticated;
grant select on public.moderation_log to authenticated;
grant select,update(seen) on public.user_notices to authenticated;
create policy admin_log on public.moderation_log for select to authenticated using(public.privacyfly_role()='admin');
create policy read_notices on public.user_notices for select to authenticated using(recipient=auth.uid() and public.privacyfly_role() is not null);
create policy acknowledge_notice on public.user_notices for update to authenticated using(recipient=auth.uid() and public.privacyfly_role() is not null) with check(seen);

create function public.moderate(target uuid, operation text, note text, minutes integer default null, msg bigint default null)
returns void language plpgsql security definer set search_path='' as $$
declare account public.accounts; notice text;
begin
 if public.privacyfly_role() is distinct from 'admin' then raise exception 'Acesso restrito'; end if;
 if note is null or length(trim(note)) not between 3 and 500 then raise exception 'Informe o motivo'; end if;
 select * into account from public.accounts where id=target and role<>'admin' and removed_at is null for update;
 if not found then raise exception 'Conta indisponível'; end if;
 case operation
 when 'warn' then notice:='Aviso da equipe: '||note;
 when 'mute' then
  if minutes is null or minutes not in (15,60,1440,10080) then raise exception 'Duração inválida'; end if;
  update public.accounts set muted_until=now()+make_interval(mins=>minutes) where id=target;
  notice:='Envio de mensagens suspenso por '||minutes||' minutos. '||note;
 when 'unmute' then
  update public.accounts set muted_until=null where id=target;
  notice:='Envio de mensagens liberado.';
 when 'block' then update public.accounts set active=false where id=target;
 when 'unblock' then update public.accounts set active=true where id=target;
 when 'remove' then
  update public.accounts set active=false,removed_at=now(),name='Conta excluída',email=target::text||'@removed.invalid' where id=target;
  delete from public.profiles where user_id=target;
  delete from public.favorites where user_id=target;
  delete from public.profile_reviews where client_id=target;
  delete from public.lesson_progress where user_id=target;
  delete from public.user_notices where recipient=target;
 when 'hide' then
  update public.messages set hidden_at=now() where id=msg and sender=target and hidden_at is null;
  if not found then raise exception 'Mensagem indisponível'; end if;
  notice:='Uma mensagem sua foi retirada pela equipe. '||note;
 else raise exception 'Ação inválida';
 end case;
 if notice is not null then insert into public.user_notices(recipient,body) values(target,notice); end if;
 insert into public.moderation_log(actor,subject,action,reason,message_id) values(auth.uid(),target,operation,note,msg);
end $$;

create function public.admin_threads(before_id bigint default null)
returns table(first_id uuid,second_id uuid,latest bigint,last_time timestamptz,total bigint)
language plpgsql stable security definer set search_path='' as $$
begin
 if public.privacyfly_role() is distinct from 'admin' then raise exception 'Acesso restrito'; end if;
 return query select least(sender,recipient),greatest(sender,recipient),max(id),max(created_at),count(*)
 from public.messages group by 1,2 having before_id is null or max(id)<before_id order by max(id) desc limit 50;
end $$;

create function public.inspect_chat(person uuid,peer uuid,note text,before_id bigint default null)
returns table(id bigint,sender uuid,body text,created_at timestamptz,hidden_at timestamptz)
language plpgsql security definer set search_path='' as $$
begin
 if public.privacyfly_role() is distinct from 'admin' then raise exception 'Acesso restrito'; end if;
 if note is null or length(trim(note)) not between 3 and 500 then raise exception 'Informe o motivo da consulta'; end if;
 insert into public.moderation_log(actor,subject,action,reason,peer_id) values(auth.uid(),person,'inspect',note,peer);
 return query select m.id,m.sender,m.body,m.created_at,m.hidden_at from public.messages m
 where ((m.sender=person and m.recipient=peer) or (m.sender=peer and m.recipient=person))
 and (before_id is null or m.id<before_id) order by m.id desc limit 50;
end $$;
revoke all on function public.moderate(uuid,text,text,integer,bigint),public.admin_threads(bigint),public.inspect_chat(uuid,uuid,text,bigint) from public,anon;
grant execute on function public.moderate(uuid,text,text,integer,bigint),public.admin_threads(bigint),public.inspect_chat(uuid,uuid,text,bigint) to authenticated;

create function public.log_status_change() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.status<>old.status and public.privacyfly_role()='admin' then
 insert into public.moderation_log(actor,subject,action,reason) values(auth.uid(),new.user_id,'profile',new.status);
 end if;
 return new;
end $$;
create trigger audit_status after update on public.profiles for each row execute function public.log_status_change();

create or replace function public.send_message(peer uuid, content text) returns void
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if exists(select 1 from public.accounts where id=me and muted_until>now()) then
  raise exception 'Envio temporariamente suspenso pela equipe.';
 end if;
 if not exists(
 select from public.accounts c join public.public_profiles p on true
 where c.active and c.role='client' and
 ((c.id=me and p.user_id=peer) or
 (p.user_id=me and c.id=peer and exists(
 select from public.messages where sender=peer and recipient=me))))
 then raise exception 'Conversa indisponível'; end if;
 insert into public.messages(sender,recipient,body) values(me,peer,btrim(content));
end $$;

create or replace function public.chat_inbox() returns table(peer uuid, display_name text, body text, created_at timestamptz)
language sql stable security definer set search_path='' as $$
 with latest as (
 select distinct on (other_id) other_id,case when m.hidden_at is null then m.body else 'Mensagem removida pela equipe' end as body,m.created_at,m.id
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

create or replace function public.chat_history(peer uuid, older bigint default null)
returns table(id bigint,sender uuid,body text,created_at timestamptz)
language sql stable security definer set search_path='' as $$
 select m.id,m.sender,case when m.hidden_at is null then m.body else 'Mensagem removida pela equipe' end,m.created_at from public.messages m
 where public.privacyfly_role() in ('client','professional')
 and ((m.sender=auth.uid() and m.recipient=peer) or (m.sender=peer and m.recipient=auth.uid()))
 and (older is null or m.id<older) order by m.id desc limit 50
$$;
notify pgrst,'reload schema';
