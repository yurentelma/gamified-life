-- Perfil novo. Corre depois do rede.sql
alter table public.profiles add column if not exists streak int not null default 1, add column if not exists best int not null default 1;

create or replace function public.contar_dia() returns trigger language plpgsql set search_path='' as $$
declare hoje date := (now() at time zone 'Africa/Maputo')::date;
begin
  if new.last_seen is distinct from old.last_seen and old.last_day is distinct from hoje then
    if old.last_day is not null then new.days := old.days+1; end if;
    new.streak := case when old.last_day=hoje-1 then old.streak+1 else 1 end;
    new.best := greatest(old.best,new.streak); new.last_day := hoje;
  end if; return new;
end $$;

create or replace function public.profile_card(alvo uuid) returns json language plpgsql security definer set search_path='' as $$
declare eu boolean := alvo=auth.uid() or public.is_admin();
begin
  if not public.can_use() then raise exception 'sem acesso'; end if;
  return (select json_build_object('id',p.user_id,'name',p.username,'avatar',p.avatar,'photo',p.photo,'bio',p.bio,'level',p.level,
    'xp',case when eu or p.show_xp then p.total_xp end,
    'weeks',case when eu or p.show_xp then (select json_agg(coalesce(w.xp,0) order by s) from generate_series(0,5) i cross join lateral (select date_trunc('week',now() at time zone 'Africa/Maputo')::date-(5-i)*7 s) d left join public.weekly_xp w on w.user_id=p.user_id and w.week_start=d.s) end,
    'days',case when eu or p.show_days then p.days end,
    'streak',case when eu or p.show_days then case when p.last_day>=(now() at time zone 'Africa/Maputo')::date-1 then p.streak else 0 end end,
    'best',case when eu or p.show_days then p.best end,
    'friends',(select count(*) from public.friendships f where f.accepted and p.user_id in (f.requester,f.receiver)),
    'guilds',(select coalesce(json_agg(g.name),'[]') from public.guild_members m join public.guilds g on g.id=m.guild_id where m.user_id=p.user_id and m.role<>'pending'),
    'posts',case when public.ve(p.user_id) then (select coalesce(json_agg(t.title),'[]') from (select title from public.activities where user_id=p.user_id order by id desc limit 5) t) else '[]'::json end)
    from public.profiles p where p.user_id=alvo and (eu or (not p.blocked and (p.visible or public.ve(p.user_id)))));
end $$;

create or replace function public.feed() returns json language plpgsql security definer set search_path='' as $$
begin
  if not public.can_use() then raise exception 'sem acesso'; end if;
  return (select coalesce(json_agg(t),'[]') from (select a.id,a.user_id uid,a.title,a.created_at,p.username name,p.avatar,
    (select count(*) from public.reactions r where r.activity_id=a.id) likes, a.user_id=auth.uid() or public.is_admin() pode_apagar
    from public.activities a join public.profiles p using(user_id) where public.ve(a.user_id) and not p.blocked order by a.id desc limit 40) t);
end $$;
revoke execute on function public.profile_card(uuid) from public, anon;
grant execute on function public.profile_card(uuid) to authenticated;
