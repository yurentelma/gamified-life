-- Desafios e eventos. Corre depois do perfil.sql
create table if not exists public.challenges(id bigint generated always as identity primary key, creator uuid not null references auth.users(id) on delete cascade, title text not null, about text, starts date not null, ends date not null, official boolean not null default false);
create table if not exists public.challenge_members(challenge_id bigint references public.challenges(id) on delete cascade, user_id uuid references auth.users(id) on delete cascade, progress int not null default 0, last_day date, primary key(challenge_id,user_id));
alter table public.challenges enable row level security;
alter table public.challenge_members enable row level security;

create or replace function public.challenge_list() returns json language plpgsql security definer set search_path='' as $$
declare hoje date := (now() at time zone 'Africa/Maputo')::date;
begin
  if not public.can_use() then raise exception 'sem acesso'; end if;
  return (select coalesce(json_agg(t),'[]') from (select c.id,c.title,c.about,c.starts,c.ends,c.official,c.ends-c.starts+1 days,
    c.ends<hoje ended, m.user_id is not null joined, m.progress, m.last_day=hoje done, c.creator=auth.uid() or public.is_admin() pode_apagar,
    (select coalesce(json_agg(json_build_object('name',p.username,'n',x.progress) order by x.progress desc),'[]') from public.challenge_members x join public.profiles p using(user_id) where x.challenge_id=c.id and not p.blocked) members
    from public.challenges c left join public.challenge_members m on m.challenge_id=c.id and m.user_id=auth.uid()
    where c.official or m.user_id is not null or public.ve(c.creator) order by c.ends<hoje, c.official desc, c.id desc limit 30) t);
end $$;

create or replace function public.challenge_action(acao text, cid bigint default null, titulo text default '', sobre text default '', dias int default 7) returns void language plpgsql security definer set search_path='' as $$
declare hoje date := (now() at time zone 'Africa/Maputo')::date; novo bigint;
begin
  if not public.can_use() then raise exception 'sem acesso'; end if;
  if acao='new' then
    if length(trim(titulo))<3 or (select count(*) from public.challenges where creator=auth.uid() and ends>=hoje)>=5 then raise exception 'nao permitido'; end if;
    insert into public.challenges(creator,title,about,starts,ends,official) values(auth.uid(),left(trim(titulo),60),left(sobre,200),hoje,hoje+greatest(1,least(dias,90))-1,public.is_admin()) returning id into novo;
    insert into public.challenge_members(challenge_id,user_id) values(novo,auth.uid());
  elsif acao='join' then
    insert into public.challenge_members(challenge_id,user_id) select id,auth.uid() from public.challenges where id=cid and ends>=hoje and (official or public.ve(creator)) on conflict do nothing;
  elsif acao='done' then
    update public.challenge_members set progress=progress+1, last_day=hoje where challenge_id=cid and user_id=auth.uid() and last_day is distinct from hoje
      and exists(select 1 from public.challenges where id=cid and hoje between starts and ends);
  elsif acao='leave' then delete from public.challenge_members where challenge_id=cid and user_id=auth.uid();
  elsif acao='delete' then delete from public.challenges where id=cid and (creator=auth.uid() or public.is_admin());
  end if;
end $$;

revoke execute on function public.challenge_list(), public.challenge_action(text,bigint,text,text,int) from public, anon;
grant execute on function public.challenge_list(), public.challenge_action(text,bigint,text,text,int) to authenticated;
