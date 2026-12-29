-- Rede social. Corre depois do final.sql
alter table public.profiles add column if not exists discoverable boolean not null default true;
alter table public.guilds add column if not exists open boolean not null default false, add column if not exists icon text not null default '🛡️';

create or replace function public.entrada_aberta() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.role='pending' and (select open from public.guilds where id=new.guild_id) then new.role := 'member'; end if;
  return new;
end $$;
drop trigger if exists aberta on public.guild_members;
create trigger aberta before insert on public.guild_members for each row execute function public.entrada_aberta();

create or replace function public.discover(busca text default '', mudar boolean default false) returns json language plpgsql security definer set search_path='' as $$
declare eu uuid := auth.uid();
begin
  if not public.can_use() then raise exception 'sem acesso'; end if;
  if mudar then update public.profiles set discoverable=not discoverable where user_id=eu; end if;
  return json_build_object('me',(select discoverable from public.profiles where user_id=eu),
    'people',(select coalesce(json_agg(t),'[]') from (select p.user_id id,p.username name,p.avatar,p.level,
      case when f.accepted then 'friend' when f.requester=eu then 'sent' when f.receiver=eu then 'received' else 'none' end status
      from public.profiles p left join public.friendships f on (f.requester=eu and f.receiver=p.user_id) or (f.receiver=eu and f.requester=p.user_id)
      where p.user_id<>eu and not p.blocked and p.username is not null and (p.discoverable or f.requester is not null) and strpos(lower(p.username),lower(trim(busca)))>0
      order by (f.receiver=eu and not f.accepted) desc nulls last, p.last_seen desc nulls last limit 50) t));
end $$;
revoke execute on function public.discover(text,boolean) from public, anon;
grant execute on function public.discover(text,boolean) to authenticated;

-- Conteúdo inicial (só se ainda não existir). Podes apagar na app.
insert into public.guilds(name,about,owner,open,icon)
select v.n,v.a,a.user_id,true,v.i from (select user_id from public.admins limit 1) a,
 (values('Estudantes','Estudar um pouco todos os dias.','📚'),('Programadores','Partilha o que estás a construir.','💻'),('Leitores','Livros, páginas e ideias.','📖'),('Saúde e Movimento','Exercício, água e descanso.','💪'),('Empreendedores','Ideias que viram projectos.','🚀')) v(n,a,i)
on conflict(name) do nothing;
insert into public.guild_members(guild_id,user_id,role) select id,owner,'owner' from public.guilds on conflict do nothing;
insert into public.challenges(creator,title,about,starts,ends,official)
select a.user_id,v.t,v.s,current_date,current_date+v.d,true from (select user_id from public.admins limit 1) a,
 (values('7 dias de estudo','Estuda pelo menos 25 minutos por dia.',6),('Leitura diária','Lê 20 minutos por dia.',13),('30 dias de programação','Escreve código todos os dias.',29)) v(t,s,d)
where not exists(select 1 from public.challenges c where c.title=v.t and c.official);
