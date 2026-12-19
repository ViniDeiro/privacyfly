-- After discovery.sql. Days run Sunday to Saturday, in local minutes.
alter table public.directory_state
 add column work_hours integer[],
 add column work_zone text not null default 'America/Sao_Paulo';
create function public.set_work_hours(target uuid, hours integer[], zone text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if public.privacyfly_role() is distinct from 'professional' or not exists
 (select from public.profiles where id=target and user_id=auth.uid() and status<>'blocked')
 then raise exception 'Perfil indisponível'; end if;
 if hours is null or array_ndims(hours) is distinct from 1 or cardinality(hours)<>14 or array_lower(hours,1)<>1
 or zone is null or zone not in ('America/Sao_Paulo','America/Manaus','America/Rio_Branco','America/Noronha')
 then raise exception 'Agenda inválida'; end if;
 for i in 0..6 loop
  if not coalesce((hours[2*i+1]=-1 and hours[2*i+2]=-1) or
   (hours[2*i+1] between 0 and 1439 and hours[2*i+2] between 0 and 1440 and hours[2*i+1]<>hours[2*i+2]),false)
  then raise exception 'Horário inválido'; end if;
 end loop;
 insert into public.directory_state(profile_id,work_hours,work_zone) values(target,hours,zone)
 on conflict(profile_id) do update set work_hours=excluded.work_hours, work_zone=excluded.work_zone;
end $$;
revoke all on function public.set_work_hours(uuid,integer[],text) from public,anon;
grant execute on function public.set_work_hours(uuid,integer[],text) to authenticated;
create or replace view public.my_card_return with (security_barrier=true) as
 select p.id,s.returns_at,s.work_hours,s.work_zone from public.profiles p left join public.directory_state s on p.id=s.profile_id
 where p.user_id=auth.uid() and public.privacyfly_role()='professional';

create or replace view public.public_profiles with (security_barrier=true) as
 select p.id,p.user_id,p.name,p.category,p.city,p.bio,p.status,p.featured,p.photo,p.media,p.views,p.created_at,
 p.services,p.district,coalesce(s.last_seen>now()-interval '2 minutes',false) as online,
 case when exists(select from jsonb_array_elements(p.media) m where m->>'type'='video' and m->>'url'=s.reviewed_video) then s.reviewed_video end as reviewed_video,
 p.card_title,p.card_age,p.card_prices,p.card_photos,p.card_place,p.card_city,s.returns_at,
 (select count(*) from public.profile_reviews r join public.accounts c on c.id=r.client_id where r.profile_id=p.id and r.approved and c.active) as review_count,p.segment,s.work_hours,s.work_zone
 from public.profiles p join public.accounts a on a.id=p.user_id
 left join public.directory_state s on s.profile_id=p.id where p.status='approved' and a.active;
notify pgrst,'reload schema';
