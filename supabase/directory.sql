alter table public.profiles add column services text not null default '' check(length(services)<=1000),
 add column district text not null default '' check(length(district)<=70);
create table public.directory_state (
 profile_id uuid primary key references public.profiles on delete cascade,
 last_seen timestamptz,
 reviewed_video text
);
alter table public.directory_state enable row level security;
revoke all on public.directory_state from public,anon,authenticated;
create function public.directory_action(target uuid, video text default null) returns void
language plpgsql security definer set search_path='' as $$
begin
 if video is null and public.privacyfly_role()='professional' and exists(select from public.public_profiles where id=target and user_id=auth.uid()) then
  insert into public.directory_state(profile_id,last_seen) values(target,now())
  on conflict(profile_id) do update set last_seen=now();
 elsif video is not null and public.privacyfly_role()='admin' and
 (video='' or exists(select from public.profiles p, jsonb_array_elements(p.media) m where p.id=target and m->>'url'=video and m->>'type'='video')) then
  insert into public.directory_state(profile_id,reviewed_video) values(target,nullif(video,''))
  on conflict(profile_id) do update set reviewed_video=excluded.reviewed_video;
 else raise exception 'Operação indisponível'; end if;
end $$;
revoke all on function public.directory_action(uuid,text) from public,anon;
grant execute on function public.directory_action(uuid,text) to authenticated;
create or replace view public.public_profiles with (security_barrier=true) as
 select p.id,p.user_id,p.name,p.category,p.city,p.bio,p.status,p.featured,p.photo,p.media,p.views,p.created_at,
 p.services,p.district,coalesce(s.last_seen>now()-interval '2 minutes',false) as online,
 case when exists(select from jsonb_array_elements(p.media) m where m->>'type'='video' and m->>'url'=s.reviewed_video) then s.reviewed_video end as reviewed_video
 from public.profiles p join public.accounts a on a.id=p.user_id
 left join public.directory_state s on s.profile_id=p.id where p.status='approved' and a.active;

create table public.profile_reviews (
 id uuid primary key default gen_random_uuid(),
 profile_id uuid not null references public.profiles on delete cascade,
 client_id uuid not null default auth.uid() references public.accounts on delete cascade,
 rating smallint not null check(rating between 1 and 5),
 comment text not null check(length(trim(comment)) between 2 and 500),
 created_at timestamptz not null default now(),
 approved boolean not null default false,
 unique(profile_id,client_id)
);
alter table public.profile_reviews enable row level security;
revoke all on public.profile_reviews from public,anon,authenticated;
grant insert(profile_id,rating,comment),select,update(approved),delete on public.profile_reviews to authenticated;
create policy review_owner on public.profile_reviews for select to authenticated using(client_id=auth.uid() or public.privacyfly_role()='admin');
create policy moderate_review on public.profile_reviews for update to authenticated using(public.privacyfly_role()='admin');
create policy remove_review on public.profile_reviews for delete to authenticated using(client_id=auth.uid() or public.privacyfly_role()='admin');
create function public.can_review(target uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.privacyfly_role()='client' and exists(
 select from public.public_profiles p where p.id=target and
 exists(select from public.messages where sender=auth.uid() and recipient=p.user_id) and
 exists(select from public.messages where sender=p.user_id and recipient=auth.uid()))
$$;
revoke all on function public.can_review(uuid) from public,anon;
grant execute on function public.can_review(uuid) to authenticated;
create policy write_review on public.profile_reviews for insert to authenticated with check(client_id=auth.uid() and public.can_review(profile_id));
create view public.published_reviews with (security_barrier=true) as
 select r.profile_id,r.rating,r.comment,r.created_at from public.profile_reviews r
 join public.public_profiles p on p.id=r.profile_id join public.accounts a on a.id=r.client_id where r.approved and a.active;
grant select on public.published_reviews to anon,authenticated;
notify pgrst,'reload schema';
