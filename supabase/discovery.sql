-- Apply after cards.sql. Existing profiles remain unclassified until edited.
alter table public.profiles add column segment text check(segment in ('women','men','trans'));
create table public.featured_cities (
 city text primary key check(length(city) between 5 and 100 and city ~ ' - [A-Z]{2}$')
);
alter table public.featured_cities enable row level security;
revoke all on public.featured_cities from public,anon,authenticated;
grant select on public.featured_cities to anon,authenticated;
grant insert,delete on public.featured_cities to authenticated;
create policy city_directory on public.featured_cities for select using(true);
create policy manage_city_directory on public.featured_cities for all to authenticated
 using(public.privacyfly_role()='admin') with check(public.privacyfly_role()='admin');
insert into public.featured_cities(city) values ('Rio das Ostras - RJ'),('Rio de Janeiro - RJ'),('Rio das Pedras - SP'),('São Paulo - SP');
create or replace view public.public_profiles with (security_barrier=true) as
 select p.id,p.user_id,p.name,p.category,p.city,p.bio,p.status,p.featured,p.photo,p.media,p.views,p.created_at,
 p.services,p.district,coalesce(s.last_seen>now()-interval '2 minutes',false) as online,
 case when exists(select from jsonb_array_elements(p.media) m where m->>'type'='video' and m->>'url'=s.reviewed_video) then s.reviewed_video end as reviewed_video,
 p.card_title,p.card_age,p.card_prices,p.card_photos,p.card_place,p.card_city,s.returns_at,
 (select count(*) from public.profile_reviews r join public.accounts c on c.id=r.client_id where r.profile_id=p.id and r.approved and c.active) as review_count,p.segment
 from public.profiles p join public.accounts a on a.id=p.user_id
 left join public.directory_state s on s.profile_id=p.id where p.status='approved' and a.active;
notify pgrst,'reload schema';
