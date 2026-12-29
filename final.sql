-- Final. Corre depois do comunidade.sql
alter table public.challenges add column if not exists guild_id bigint references public.guilds(id) on delete cascade;
alter table public.profiles add column if not exists muted text[] not null default '{}';
create table if not exists public.guild_history(guild_id bigint references public.guilds(id) on delete cascade, body text not null, created_at timestamptz default now(), primary key(guild_id,body));
alter table public.guild_history enable row level security;

create or replace function public.filtrar_aviso() returns trigger language plpgsql security definer set search_path='' as $$
declare tipo text := case when new.body like '%amizade%' then 'amigos' when new.body like '%reagiu%' then 'reacoes' when new.body like '%guilda%' then 'guildas' else 'companheiro' end;
begin
  if exists(select 1 from public.profiles where user_id=new.user_id and tipo=any(muted)) then return null; end if;
  return new;
end $$;
drop trigger if exists filtrar on public.notifications;
create trigger filtrar before insert on public.notifications for each row execute function public.filtrar_aviso();

create or replace function public.prefs(mudar text default null) returns json language plpgsql security definer set search_path='' as $$
begin
  if not public.can_use() then raise exception 'sem acesso'; end if;
  if mudar is not null then update public.profiles set muted=case when mudar=any(muted) then array_remove(muted,mudar) else array_append(muted,mudar) end where user_id=auth.uid(); end if;
  return (select to_json(muted) from public.profiles where user_id=auth.uid());
end $$;

create or replace function public.guild_extra(gid bigint, titulo text default null, dias int default 7) returns json language plpgsql security definer set search_path='' as $$
declare r text := (select role from public.guild_members where guild_id=gid and user_id=auth.uid()); hoje date := (now() at time zone 'Africa/Maputo')::date; novo bigint;
begin
  if not public.can_use() or (coalesce(r,'pending')='pending' and not public.is_admin()) then raise exception 'so para membros'; end if;
  if titulo is not null then
    if coalesce(r,'') not in ('owner','admin') or length(trim(titulo))<3 or (select count(*) from public.challenges where guild_id=gid and ends>=hoje)>=5 then raise exception 'nao permitido'; end if;
    insert into public.challenges(creator,title,starts,ends,guild_id) values(auth.uid(),left(trim(titulo),60),hoje,hoje+greatest(1,least(dias,90))-1,gid) returning id into novo;
    insert into public.challenge_members(challenge_id,user_id) values(novo,auth.uid());
    insert into public.guild_history values(gid,'Desafio criado: '||left(trim(titulo),60)||' ('||hoje||')') on conflict do nothing;
    insert into public.notifications(user_id,body) select user_id,'Novo desafio na tua guilda: '||left(trim(titulo),60) from public.guild_members where guild_id=gid and role<>'pending' and user_id<>auth.uid();
  end if;
  insert into public.guild_history(guild_id,body) select g.id,'Objectivo de '||g.goal||' XP alcançado na semana de '||date_trunc('week',hoje)::date from public.guilds g
    where g.id=gid and g.goal<=(select coalesce(sum(w.xp),0) from public.weekly_xp w join public.guild_members m using(user_id) where m.guild_id=gid and m.role<>'pending' and w.week_start=date_trunc('week',hoje)::date) on conflict do nothing;
  return (select coalesce(json_agg(body order by created_at desc),'[]') from public.guild_history where guild_id=gid);
end $$;

create or replace function public.challenge_list() returns json language plpgsql security definer set search_path='' as $$
declare hoje date := (now() at time zone 'Africa/Maputo')::date;
begin
  if not public.can_use() then raise exception 'sem acesso'; end if;
  return (select coalesce(json_agg(t),'[]') from (select c.id,c.title,c.about,c.starts,c.ends,c.official,g.name guild,c.ends-c.starts+1 as days,
    c.ends<hoje ended, m.user_id is not null joined, m.progress, m.last_day=hoje done, c.creator=auth.uid() or public.is_admin() pode_apagar,
    (select coalesce(json_agg(json_build_object('name',p.username,'n',x.progress) order by x.progress desc),'[]') from public.challenge_members x join public.profiles p using(user_id) where x.challenge_id=c.id and not p.blocked) members
    from public.challenges c left join public.guilds g on g.id=c.guild_id left join public.challenge_members m on m.challenge_id=c.id and m.user_id=auth.uid()
    where (c.guild_id is null and (c.official or m.user_id is not null or public.ve(c.creator)))
      or exists(select 1 from public.guild_members gm where gm.guild_id=c.guild_id and gm.user_id=auth.uid() and gm.role<>'pending')
    order by c.ends<hoje, c.official desc, c.id desc limit 30) t);
end $$;

create or replace function public.entrar_desafio() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if exists(select 1 from public.challenges c where c.id=new.challenge_id and c.guild_id is not null and not exists(select 1 from public.guild_members m where m.guild_id=c.guild_id and m.user_id=new.user_id and m.role<>'pending'))
    then raise exception 'so para membros da guilda'; end if;
  return new;
end $$;
drop trigger if exists membros on public.challenge_members;
create trigger membros before insert on public.challenge_members for each row execute function public.entrar_desafio();

revoke execute on function public.prefs(text), public.guild_extra(bigint,text,int) from public, anon;
grant execute on function public.prefs(text), public.guild_extra(bigint,text,int) to authenticated;
