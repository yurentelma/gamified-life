-- Fase 7. Corre depois do desafios.sql
create table if not exists public.notifications(id bigint generated always as identity primary key, user_id uuid not null references auth.users(id) on delete cascade, body text not null, seen boolean not null default false, created_at timestamptz default now());
create table if not exists public.wall(id bigint generated always as identity primary key, user_id uuid not null references auth.users(id) on delete cascade, body text not null, reports uuid[] not null default '{}', created_at timestamptz default now());
create table if not exists public.companions(requester uuid references auth.users(id) on delete cascade, receiver uuid references auth.users(id) on delete cascade, accepted boolean not null default false, primary key(requester,receiver), check(requester<>receiver));
alter table public.notifications enable row level security;
alter table public.wall enable row level security;
alter table public.companions enable row level security;
alter table public.profiles add column if not exists notify boolean not null default true;

create or replace function public.avisar(dest uuid, msg text) returns void language sql security definer set search_path='' as
$$ insert into public.notifications(user_id,body) select user_id,coalesce((select username from public.profiles where user_id=auth.uid()),'Alguém')||' '||msg from public.profiles where user_id=dest and notify and user_id is distinct from auth.uid() $$;

create or replace function public.aviso_social() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='friendships' then
    if tg_op='INSERT' then perform public.avisar(new.receiver,'enviou-te um pedido de amizade');
    elsif new.accepted then perform public.avisar(new.requester,'aceitou o teu pedido de amizade'); end if;
  elsif tg_table_name='reactions' then perform public.avisar((select user_id from public.activities where id=new.activity_id),'reagiu à tua publicação');
  elsif tg_op='INSERT' then
    if new.role='pending' then perform public.avisar((select owner from public.guilds where id=new.guild_id),'pediu para entrar na tua guilda'); end if;
  elsif old.role='pending' then perform public.avisar(new.user_id,'aceitou-te numa guilda');
  end if;
  return new;
end $$;
drop trigger if exists aviso on public.friendships;
create trigger aviso after insert or update on public.friendships for each row execute function public.aviso_social();
drop trigger if exists aviso on public.reactions;
create trigger aviso after insert on public.reactions for each row execute function public.aviso_social();
drop trigger if exists aviso on public.guild_members;
create trigger aviso after insert or update on public.guild_members for each row execute function public.aviso_social();

create or replace function public.community() returns json language plpgsql security definer set search_path='' as $$
declare eu uuid := auth.uid();
begin
  if not public.can_use() then raise exception 'sem acesso'; end if;
  return json_build_object(
    'notify',(select notify from public.profiles where user_id=eu),
    'titles',(select json_agg(json_build_object('name',t.nome,'how',t.como,'ok',t.tem)) from (values
      ('Aprendiz Disciplinado','7 dias de acesso',(select days>=7 from public.profiles where user_id=eu)),
      ('Mestre da Consistência','30 dias de acesso',(select days>=30 from public.profiles where user_id=eu)),
      ('Construtor de Hábitos','completar um desafio de 7 dias ou mais',exists(select 1 from public.challenge_members m join public.challenges c on c.id=m.challenge_id where m.user_id=eu and c.ends-c.starts>=6 and m.progress>c.ends-c.starts))
    ) t(nome,como,tem)),
    'notes',(select coalesce(json_agg(t),'[]') from (select body,seen from public.notifications where user_id=eu order by id desc limit 15) t),
    'friends',(select coalesce(json_agg(t),'[]') from (select p.user_id id,p.username name from public.friendships f join public.profiles p on p.user_id=case when f.requester=eu then f.receiver else f.requester end where f.accepted and eu in (f.requester,f.receiver)) t),
    'companion',(select json_build_object('id',p.user_id,'name',p.username,'accepted',c.accepted,'incoming',c.receiver=eu) from public.companions c join public.profiles p on p.user_id=case when c.requester=eu then c.receiver else c.requester end where eu in (c.requester,c.receiver) order by c.accepted desc limit 1),
    'wall',(select coalesce(json_agg(t),'[]') from (select w.id,w.body,p.username name,w.user_id=eu or public.is_admin() pode_apagar,
      case when public.is_admin() then cardinality(w.reports) end reports from public.wall w join public.profiles p using(user_id) where not p.blocked order by w.id desc limit 30) t));
end $$;

create or replace function public.community_action(acao text, alvo uuid default null, pid bigint default null, texto text default '') returns void language plpgsql security definer set search_path='' as $$
declare eu uuid := auth.uid();
begin
  if not public.can_use() then raise exception 'sem acesso'; end if;
  if acao='post' then
    if length(trim(texto))<3 or (select count(*) from public.wall where user_id=eu and created_at>now()-interval '1 day')>=3 then raise exception 'limite'; end if;
    insert into public.wall(user_id,body) values(eu,left(trim(texto),280));
  elsif acao='delete' then delete from public.wall where id=pid and (user_id=eu or public.is_admin());
  elsif acao='report' then update public.wall set reports=array_append(reports,eu) where id=pid and not eu=any(reports);
  elsif acao='seen' then update public.notifications set seen=true where user_id=eu;
  elsif acao='notify' then update public.profiles set notify=not notify where user_id=eu;
  elsif acao='invite' then
    if not public.ve(alvo) or exists(select 1 from public.companions where eu in (requester,receiver) or alvo in (requester,receiver)) then raise exception 'indisponivel'; end if;
    insert into public.companions(requester,receiver) values(eu,alvo); perform public.avisar(alvo,'quer ser teu companheiro');
  elsif acao='accept' then update public.companions set accepted=true where requester=alvo and receiver=eu;
  elsif acao='end' then delete from public.companions where eu in (requester,receiver);
  elsif acao='cheer' and exists(select 1 from public.companions where accepted and ((requester=eu and receiver=alvo) or (receiver=eu and requester=alvo))) then
    if (select count(*) from public.notifications where user_id=alvo and body like '%incentivo%' and created_at>now()-interval '1 day')<5 then perform public.avisar(alvo,'enviou-te um incentivo: tu consegues! 💪'); end if;
  end if;
end $$;

revoke execute on function public.avisar(uuid,text), public.aviso_social(), public.community(), public.community_action(text,uuid,bigint,text) from public, anon, authenticated;
grant execute on function public.community(), public.community_action(text,uuid,bigint,text) to authenticated;
