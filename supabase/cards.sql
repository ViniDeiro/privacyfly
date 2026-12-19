-- After directory.sql. Card edits follow the existing profile approval process.
alter table public.profiles
 add column card_title text not null default '' check(length(card_title)<=80),
 add column card_age integer check(card_age between 18 and 120),
 add column card_prices jsonb not null default '[]' check(jsonb_typeof(card_prices)='array' and jsonb_array_length(card_prices)<=10),
 add column card_photos text[] not null default '{}' check(cardinality(card_photos)<=30),
 add column card_place text not null default '' check(card_place in ('','with','without')),
 add column card_city text not null default '' check(card_city in ('','new','back'));
alter table public.directory_state add column returns_at timestamptz;

create function public.set_card_return(target uuid, moment timestamptz default null)
returns void language plpgsql security definer set search_path='' as $$
begin
 if public.privacyfly_role() is distinct from 'professional' or not exists
 (select from public.profiles where id=target and user_id=auth.uid() and status<>'blocked')
 then raise exception 'Perfil indisponível'; end if;
 if moment is not null and (moment<=now() or not isfinite(moment)) then
  raise exception 'Escolha um horário futuro'; end if;
 insert into public.directory_state(profile_id,returns_at) values(target,moment)
 on conflict(profile_id) do update set returns_at=excluded.returns_at;
end $$;
revoke all on function public.set_card_return(uuid,timestamptz) from public,anon;
grant execute on function public.set_card_return(uuid,timestamptz) to authenticated;

create or replace view public.public_profiles with (security_barrier=true) as
 select p.id,p.user_id,p.name,p.category,p.city,p.bio,p.status,p.featured,p.photo,p.media,p.views,p.created_at,
 p.services,p.district,coalesce(s.last_seen>now()-interval '2 minutes',false) as online,
 case when exists(select from jsonb_array_elements(p.media) m where m->>'type'='video' and m->>'url'=s.reviewed_video) then s.reviewed_video end as reviewed_video,
 p.card_title,p.card_age,p.card_prices,p.card_photos,p.card_place,p.card_city,s.returns_at,
 (select count(*) from public.profile_reviews r join public.accounts c on c.id=r.client_id where r.profile_id=p.id and r.approved and c.active) as review_count
 from public.profiles p join public.accounts a on a.id=p.user_id
 left join public.directory_state s on s.profile_id=p.id where p.status='approved' and a.active;
create index on public.profile_reviews(profile_id) where approved;
create view public.my_card_return with (security_barrier=true) as
 select p.id,s.returns_at from public.profiles p left join public.directory_state s on p.id=s.profile_id
 where p.user_id=auth.uid() and public.privacyfly_role()='professional';
grant select on public.my_card_return to authenticated;
notify pgrst,'reload schema';
