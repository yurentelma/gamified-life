-- Fases 2 e 3: amigos e feed. Corre depois do social.sql
create table if not exists public.friendships(requester uuid references auth.users(id) on delete cascade, receiver uuid references auth.users(id) on delete cascade, accepted boolean not null default false, primary key(requester,receiver), check(requester<>receiver));
create unique index if not exists friendships_par on public.friendships(least(requester,receiver),greatest(requester,receiver));
create table if not exists public.activities(id bigint generated always as identity primary key, user_id uuid references auth.users(id) on delete cascade, title text not null, created_at timestamptz default now());
create table if not exists public.reactions(activity_id bigint references public.activities(id) on delete cascade, user_id uuid references auth.users(id) on delete cascade, primary key(activity_id,user_id));
alter table public.friendships enable row level security;
alter table public.activities enable row level security;
alter table public.reactions enable row level security;

create or replace function public.ve(dono uuid) returns boolean language sql security definer set search_path='' as
$$ select dono=auth.uid() or public.is_admin() or exists(select 1 from public.friendships where accepted and ((requester=dono and receiver=auth.uid()) or (receiver=dono and requester=auth.uid()))) $$;

create or replace function public.friends(busca text default '') returns json language plpgsql security definer set search_path='' as $$
begin
  if not public.can_use() then raise exception 'sem acesso'; end if;
  return json_build_object(
    'list',(select coalesce(json_agg(t),'[]') from (select p.user_id id,p.username name,p.avatar,p.level,f.accepted,f.receiver=auth.uid() incoming from public.friendships f join public.profiles p on p.user_id=case when f.requester=auth.uid() then f.receiver else f.requester end where auth.uid() in (f.requester,f.receiver) and not p.blocked order by f.accepted,p.username) t),
    'found',(select coalesce(json_agg(t),'[]') from (select user_id id,username name,avatar,level from public.profiles where length(trim(busca))>=3 and strpos(lower(username),lower(trim(busca)))>0 and user_id<>auth.uid() and not blocked limit 20) t));
end $$;

create or replace function public.friend_action(alvo uuid, acao text) returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.can_use() then raise exception 'sem acesso'; end if;
  if acao='add' then insert into public.friendships(requester,receiver) values(auth.uid(),alvo) on conflict do nothing;
  elsif acao='accept' then update public.friendships set accepted=true where requester=alvo and receiver=auth.uid();
  elsif acao='remove' then delete from public.friendships where (requester=alvo and receiver=auth.uid()) or (receiver=alvo and requester=auth.uid());
  end if;
end $$;

create or replace function public.post_action(acao text, pid bigint default null, texto text default '') returns void language plpgsql security definer set search_path='' as $$
begin
  if not public.can_use() then raise exception 'sem acesso'; end if;
  if acao='new' then
    if (select count(*) from public.activities where user_id=auth.uid() and created_at>now()-interval '1 day')>=10 then raise exception 'limite diario'; end if;
    insert into public.activities(user_id,title) values(auth.uid(),left(trim(texto),140));
  elsif acao='delete' then delete from public.activities where id=pid and (user_id=auth.uid() or public.is_admin());
  elsif acao='like' and exists(select 1 from public.activities where id=pid and public.ve(user_id)) then
    delete from public.reactions where activity_id=pid and user_id=auth.uid();
    if not found then insert into public.reactions values(pid,auth.uid()); end if;
  end if;
end $$;

create or replace function public.feed() returns json language plpgsql security definer set search_path='' as $$
begin
  if not public.can_use() then raise exception 'sem acesso'; end if;
  return (select coalesce(json_agg(t),'[]') from (select a.id,a.title,a.created_at,p.username name,p.avatar,
    (select count(*) from public.reactions r where r.activity_id=a.id) likes,
    a.user_id=auth.uid() or public.is_admin() pode_apagar
    from public.activities a join public.profiles p using(user_id) where public.ve(a.user_id) and not p.blocked order by a.id desc limit 40) t);
end $$;

revoke execute on function public.ve(uuid), public.friends(text), public.friend_action(uuid,text), public.post_action(text,bigint,text), public.feed() from public, anon;
grant execute on function public.friends(text), public.friend_action(uuid,text), public.post_action(text,bigint,text), public.feed() to authenticated;
