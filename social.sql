-- Fase 1: ranking semanal. Corre depois do admin3.sql
alter table public.profiles add column if not exists ranking boolean not null default false,
  add column if not exists avatar text, add column if not exists total_xp int;
create table if not exists public.weekly_xp(user_id uuid references auth.users(id) on delete cascade, week_start date, xp int not null default 0, gained int not null default 0, day date, primary key(user_id,week_start));
alter table public.weekly_xp enable row level security;

create or replace function public.report_xp(total int, emoji text) returns void language plpgsql security definer set search_path='' as $$
declare agora timestamp := now() at time zone 'Africa/Maputo'; semana date; antes int; delta int; hoje int;
begin
  if not public.can_use() then return; end if;
  semana := date_trunc('week',agora)::date;
  select total_xp into antes from public.profiles where user_id=auth.uid() for update;
  update public.profiles set total_xp=greatest(total,0), avatar=left(emoji,8) where user_id=auth.uid();
  delta := coalesce(total-antes,0);
  insert into public.weekly_xp(user_id,week_start,day) values(auth.uid(),semana,agora::date) on conflict do nothing;
  select case when day=agora::date then gained else 0 end into hoje from public.weekly_xp where user_id=auth.uid() and week_start=semana;
  delta := least(delta, 2000-hoje); -- limite diário contra abusos
  update public.weekly_xp set xp=greatest(0,xp+delta), gained=greatest(0,hoje+delta), day=agora::date where user_id=auth.uid() and week_start=semana;
end $$;

create or replace function public.set_ranking(entrar boolean) returns void language sql security definer set search_path='' as
$$ update public.profiles set ranking=entrar where user_id=auth.uid() $$;

create or replace function public.get_ranking() returns json language plpgsql security definer set search_path='' as $$
declare semana date := date_trunc('week',now() at time zone 'Africa/Maputo')::date;
begin
  if not public.can_use() then raise exception 'sem acesso'; end if;
  return json_build_object(
    'joined',(select ranking from public.profiles where user_id=auth.uid()),
    'week',(select coalesce(json_agg(t),'[]') from (select p.username name,p.avatar,p.level,w.xp from public.weekly_xp w join public.profiles p using(user_id) where w.week_start=semana and w.xp>0 and p.ranking and not p.blocked order by w.xp desc limit 50) t),
    'all',(select coalesce(json_agg(t),'[]') from (select username name,avatar,level,total_xp xp from public.profiles where ranking and not blocked and total_xp>0 order by total_xp desc limit 50) t),
    'winners',(select coalesce(json_agg(t),'[]') from (select * from (select distinct on (w.week_start) w.week_start week,p.username name,w.xp from public.weekly_xp w join public.profiles p using(user_id) where w.week_start<semana and w.xp>0 and p.ranking and not p.blocked order by w.week_start desc,w.xp desc) x limit 8) t));
end $$;

revoke execute on function public.report_xp(int,text), public.set_ranking(boolean), public.get_ranking() from public, anon;
grant execute on function public.report_xp(int,text), public.set_ranking(boolean), public.get_ranking() to authenticated;
