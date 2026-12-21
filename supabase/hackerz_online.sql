-- HACKERZ: leaderboards and duel lobby, for the tiny-mana-jams project.
-- Adds hackerz_ tables and functions only. Tables are closed; the game can only call the functions granted at the end.
create table public.hackerz_players(
  id uuid primary key, secret_hash bytea not null, name text not null,
  xp int not null default 0, jobs int not null default 0, wins int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.hackerz_daily(
  day date not null, player uuid not null references public.hackerz_players(id) on delete cascade,
  score int not null, secs int not null, created_at timestamptz not null default now(), primary key(day, player));
create table public.hackerz_rooms(
  code text primary key, host uuid not null references public.hackerz_players(id) on delete cascade,
  side text not null check (side in ('red','blue')), open boolean not null, created_at timestamptz not null default now());
create index hackerz_daily_rank on public.hackerz_daily(day, score desc, secs);
create index hackerz_daily_player on public.hackerz_daily(player);
create index hackerz_players_xp on public.hackerz_players(xp desc);
create index hackerz_rooms_host on public.hackerz_rooms(host);
alter table public.hackerz_players enable row level security;
alter table public.hackerz_daily enable row level security;
alter table public.hackerz_rooms enable row level security;
revoke all on public.hackerz_players, public.hackerz_daily, public.hackerz_rooms from anon, authenticated;

-- Creates or updates a player. The secret stays in the player's browser; only its hash is kept.
create function public.hackerz_sync(p_id uuid, p_secret text, p_name text, p_xp int, p_jobs int, p_wins int) returns void
language plpgsql security definer set search_path = '' as $$
declare h bytea := sha256(convert_to(p_secret, 'UTF8')); n text := lower(p_name);
begin
  if p_id is null or length(coalesce(p_secret, '')) not between 16 and 80 then raise exception 'bad player'; end if;
  if n is null or n !~ '^[a-z][a-z0-9_-]{0,13}$' or n ~ '(fuck|shit|cunt|nigg|fagg|rape|nazi|hitler)' then n := 'operator'; end if;
  insert into public.hackerz_players as p(id, secret_hash, name, xp, jobs, wins)
    values (p_id, h, n, least(greatest(coalesce(p_xp, 0), 0), 1000000), least(greatest(coalesce(p_jobs, 0), 0), 100000), least(greatest(coalesce(p_wins, 0), 0), 100000))
  on conflict (id) do update set name = excluded.name, xp = greatest(p.xp, excluded.xp), jobs = greatest(p.jobs, excluded.jobs), wins = greatest(p.wins, excluded.wins), updated_at = now()
    where p.secret_hash = excluded.secret_hash;
  if not found then raise exception 'wrong secret'; end if;
end $$;

create function public.hackerz_check(p_id uuid, p_secret text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.hackerz_players where id = p_id and secret_hash = sha256(convert_to(coalesce(p_secret, ''), 'UTF8'))) then raise exception 'unknown player'; end if;
end $$;

-- The first result of the day counts, so replaying does not help.
create function public.hackerz_submit_daily(p_id uuid, p_secret text, p_day date, p_score int, p_secs int) returns int
language plpgsql security definer set search_path = '' as $$
declare t date := (now() at time zone 'utc')::date;
begin
  perform public.hackerz_check(p_id, p_secret);
  if p_day is null or p_day not in (t, t - 1) then raise exception 'not today'; end if;
  insert into public.hackerz_daily(day, player, score, secs) values (p_day, p_id, least(greatest(coalesce(p_score, 0), 0), 1500), least(greatest(coalesce(p_secs, 0), 20), 86400)) on conflict do nothing;
  return (select r from (select player, rank() over (order by score desc, secs) r from public.hackerz_daily where day = p_day) q where player = p_id);
end $$;

create function public.hackerz_board(p_kind text, p_day date default null) returns table(place bigint, name text, a int, b int)
language sql stable security definer set search_path = '' as $$
  select * from (select rank() over (order by d.score desc, d.secs), p.name, d.score, d.secs from public.hackerz_daily d join public.hackerz_players p on p.id = d.player
    where p_kind = 'daily' and d.day = coalesce(p_day, (now() at time zone 'utc')::date) order by 1 limit 50) x
  union all
  select * from (select rank() over (order by case when p_kind = 'duel' then p.wins else p.xp end desc), p.name, case when p_kind = 'duel' then p.wins else p.xp end, p.jobs from public.hackerz_players p
    where (p_kind = 'career' and p.xp > 0) or (p_kind = 'duel' and p.wins > 0) order by 1 limit 50) y
$$;

create function public.hackerz_room_open(p_id uuid, p_secret text, p_side text, p_open boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare c text; a text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  perform public.hackerz_check(p_id, p_secret);
  if p_side is null or p_side not in ('red','blue') then raise exception 'bad side'; end if;
  delete from public.hackerz_rooms where host = p_id or created_at < now() - interval '15 minutes';
  for i in 1..20 loop
    c := (select string_agg(substr(a, 1 + floor(random() * length(a))::int, 1), '') from generate_series(1, 5));
    insert into public.hackerz_rooms(code, host, side, open) values (c, p_id, p_side, coalesce(p_open, false)) on conflict do nothing;
    if found then return c; end if;
  end loop;
  raise exception 'try again';
end $$;

create function public.hackerz_room_list() returns table(code text, name text, side text, age int)
language sql stable security definer set search_path = '' as $$
  select r.code, p.name, r.side, extract(epoch from now() - r.created_at)::int from public.hackerz_rooms r join public.hackerz_players p on p.id = r.host
  where r.open and r.created_at > now() - interval '10 minutes' order by r.created_at desc limit 20
$$;

-- Joining removes the room, so only one opponent can take it.
create function public.hackerz_room_take(p_id uuid, p_secret text, p_code text) returns table(name text, side text)
language plpgsql security definer set search_path = '' as $$
begin
  perform public.hackerz_check(p_id, p_secret);
  return query with d as (delete from public.hackerz_rooms r where r.code = upper(p_code) and r.created_at > now() - interval '15 minutes' returning r.host, r.side)
    select p.name, d.side from d join public.hackerz_players p on p.id = d.host;
end $$;

revoke execute on function public.hackerz_check(uuid,text), public.hackerz_sync(uuid,text,text,int,int,int), public.hackerz_submit_daily(uuid,text,date,int,int), public.hackerz_board(text,date), public.hackerz_room_open(uuid,text,text,boolean), public.hackerz_room_list(), public.hackerz_room_take(uuid,text,text) from public, anon, authenticated;
grant execute on function public.hackerz_sync(uuid,text,text,int,int,int), public.hackerz_submit_daily(uuid,text,date,int,int), public.hackerz_board(text,date), public.hackerz_room_open(uuid,text,text,boolean), public.hackerz_room_list(), public.hackerz_room_take(uuid,text,text) to anon, authenticated;
