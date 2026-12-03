-- Balance telemetry for Gladiatorcs. Paste it whole into Supabase > SQL Editor and run it once (it can be re-run safely).
-- The game (js/core/telemetry.js) inserts one row per player when a match ends. The anon key can only insert:
-- nobody can read, change or delete rows through the API. You read the data here, in the SQL Editor (see the views at the end).

create table if not exists public.match_results (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  match_id    text not null,          -- same for every player of one match
  client_id   text,                   -- anonymous id of the browser that sent it (the host)
  build       text,                   -- game version (version.json, `yarn version:bump`)
  bal         text,                   -- fingerprint of the balance tables: changes on its own with any balance number
  test        boolean not null default false,  -- sent from localhost with ?tm=1
  mode        text not null,          -- coop | ffa | teams
  map         int,
  online      boolean,
  n_humans    int,
  n_bots      int,
  cls         int not null,           -- class index (0 axe … 11 necromancer)
  cls_name    text,
  is_bot      boolean not null default false,
  is_host     boolean,
  team        int,
  lvl         int,
  result      text,                   -- win | lose | quit | left
  won         boolean,                -- null when the match was abandoned
  wave        int,                    -- co-op: wave reached
  rounds      int,                    -- arena: rounds played
  rounds_won  int,
  dur_s       int,                    -- match play time in seconds
  alive_s     int,                    -- seconds this player was standing (for DPS)
  dmg         int,                    -- damage dealt (effective, no overkill)
  heal        int,                    -- healing done (to self and allies)
  shield      int,                    -- shields granted
  taken       int,                    -- health lost
  kills       int,
  deaths      int,
  data        jsonb,                  -- dmg/heal/shd by source (b basic, s0-s2 skills, p passive, x items), casts, atk, up, items, abs, heal_in, revives
  constraint mr_mode   check (mode in ('coop','ffa','teams')),
  constraint mr_result check (result in ('win','lose','quit','left')),
  constraint mr_cls    check (cls between 0 and 63),
  constraint mr_nums   check (dur_s between 0 and 14400 and alive_s between 0 and 14400
                              and dmg between 0 and 10000000 and heal between 0 and 10000000 and shield between 0 and 10000000
                              and taken between 0 and 10000000 and kills between 0 and 100000 and deaths between 0 and 10000),
  constraint mr_size   check (pg_column_size(data) < 8000 and length(match_id) <= 64)
);
create index if not exists match_results_created on public.match_results (created_at);
create index if not exists match_results_cls on public.match_results (mode, cls);

alter table public.match_results enable row level security;
grant insert on public.match_results to anon, authenticated;
drop policy if exists "anon insert" on public.match_results;
create policy "anon insert" on public.match_results for insert to anon, authenticated with check (true);
-- No select/update/delete policy: the API can't read or change anything.

-- PvP fight log (js/core/fight_log.js): one row per decided arena round, with what every human did in each situation.
-- It feeds the PvP bots' learning. `log` is gzip + base64 of {v, hz, cols, rows}; sim/fight_logs.mjs downloads and decodes it.
create table if not exists public.fight_rounds (
  id           bigint generated always as identity primary key,
  created_at   timestamptz not null default now(),
  match_id     text not null,          -- same as match_results.match_id
  round        int not null,
  client_id    text,
  build        text,
  bal          text,
  test         boolean not null default false,
  mode         text not null,          -- ffa | teams
  map          int,
  online       boolean,
  n_humans     int,
  n_bots       int,
  winner_team  int,                    -- -1 = draw
  dur_s        int,
  n_samples    int,
  roster       jsonb,                  -- per player index: cls, team, bot, lvl, up (skill levels this round)
  log          text not null,
  constraint fr_mode check (mode in ('ffa','teams')),
  constraint fr_nums check (round between 0 and 100 and dur_s between 0 and 3600 and n_samples between 0 and 100000),
  constraint fr_size check (length(log) < 600000 and pg_column_size(roster) < 4000 and length(match_id) <= 64)
);
create index if not exists fight_rounds_created on public.fight_rounds (created_at);

alter table public.fight_rounds enable row level security;
grant insert on public.fight_rounds to anon, authenticated;
drop policy if exists "anon insert" on public.fight_rounds;
create policy "anon insert" on public.fight_rounds for insert to anon, authenticated with check (true);
-- No select/update/delete policy: the API can't read or change anything.

-- Skill names, for readable reports.
create table if not exists public.skill_names (cls int, src text, name text, primary key (cls, src));
alter table public.skill_names enable row level security;
insert into public.skill_names (cls, src, name) values
(0,'s0','Torbellino'),(0,'s1','Trance de guerra'),(0,'s2','Grito'),
(1,'s0','Tótem de fuego'),(1,'s1','Tótem sanador'),(1,'s2','Tótem de garra de piedra'),
(2,'s0','Lluvia de flechas'),(2,'s1','Flecha penetrante'),(2,'s2','Flechas envenenadas'),
(3,'s0','Raíces enredadoras'),(3,'s1','Rejuvenecer'),(3,'s2','Stoneskin'),
(4,'s0','Sed de sangre'),(4,'s1','Rasgar'),(4,'s2','Golpe punzante'),
(5,'s0','Golpe de escudo'),(5,'s1','Círculo defensivo'),(5,'s2','Posición defensiva'),
(6,'s0','Esfera de fuego'),(6,'s1','Nova de fuego'),(6,'s2','Pies en llamas'),
(7,'s0','Poción de curación'),(7,'s1','Poción de stuneo'),(7,'s2','Poción de guerra'),
(8,'s0','Pisotón eléctrico'),(8,'s1','Golpe de mazo'),(8,'s2','Ruptura'),
(9,'s0','Lounge attack'),(9,'s1','Estocada múltiple'),(9,'s2','Embestida lancera'),
(10,'s0','Cono de hielo'),(10,'s1','Ventisca'),(10,'s2','Cubo de hielo'),
(11,'s0','Escudo de hueso'),(11,'s1','Invocar esqueletos'),(11,'s2','Gancho espectral'),
(12,'s0','Cuchilla maligna'),(12,'s1','Stealth'),(12,'s2','Stab & slash'),
(13,'s0','Alma gemela'),(13,'s1','Estrella fugaz'),(13,'s2','Nova de magia'),
(15,'s0','Clon de corte'),(15,'s1','Cortes de viento'),(15,'s2','Salto de viento')
on conflict (cls, src) do update set name = excluded.name;

-- Views live in their own schema, which the API doesn't expose: only you see them, from the SQL Editor.
-- They leave out test rows and bots. Filter by bal (or build) to look at one balance version.
create schema if not exists stats;

-- One row per class and mode: popularity, win rate, DPS, healing, deaths.
-- wr_vs_expected: win rate minus the fair share (1/players in free-for-all, 50% in teams). Positive = stronger than expected.
-- wr_low/wr_high: 95% Wilson interval of the win rate; while it is wide, there aren't enough matches to conclude anything.
drop view if exists stats.classes;
create view stats.classes as
with r as (
  select *, (n_humans + n_bots) as n_players from public.match_results where not test and not is_bot
), g as (
  select bal, mode, cls, max(cls_name) as class_name, count(*) as matches,
    count(won) as decided, count(*) filter (where won) as wins,
    avg(case when mode = 'ffa' then 1.0 / greatest(n_players, 2) when mode = 'teams' then 0.5 end) filter (where won is not null) as wr_expected,
    sum(dmg)::numeric / nullif(sum(alive_s), 0) as dps,
    sum(heal)::numeric / nullif(sum(alive_s), 0) as hps,
    sum(shield)::numeric / nullif(sum(alive_s), 0) as shield_ps,
    sum(taken)::numeric / nullif(sum(alive_s), 0) as taken_ps,
    avg(dmg) as dmg_per_match, avg(heal) as heal_per_match,
    avg(kills) as kills_avg, avg(deaths) as deaths_avg,
    sum(deaths)::numeric * 60 / nullif(sum(alive_s), 0) as deaths_per_min,
    sum(kills)::numeric / nullif(sum(deaths), 0) as kd,
    avg(wave) as wave_avg
  from r group by bal, mode, cls
)
select bal, mode, cls, class_name, matches,
  round(100.0 * matches / sum(matches) over (partition by bal, mode), 1) as pick_pct,
  round(100.0 * wins / nullif(decided, 0), 1) as wr_pct,
  round(100.0 * (wins::numeric / nullif(decided, 0) - wr_expected), 1) as wr_vs_expected,
  round(100 * ((p + z*z/(2*n) - z*sqrt((p*(1-p) + z*z/(4*n))/n)) / (1 + z*z/n)), 1) as wr_low,
  round(100 * ((p + z*z/(2*n) + z*sqrt((p*(1-p) + z*z/(4*n))/n)) / (1 + z*z/n)), 1) as wr_high,
  round(dps, 1) as dps, round(hps, 1) as hps, round(shield_ps, 1) as shield_ps, round(taken_ps, 1) as taken_ps,
  round(dmg_per_match) as dmg_per_match, round(heal_per_match) as heal_per_match,
  round(kills_avg, 2) as kills_avg, round(deaths_avg, 2) as deaths_avg, round(deaths_per_min, 2) as deaths_per_min, round(kd, 2) as kd,
  round(wave_avg, 1) as wave_avg
from g, lateral (select wins::numeric / nullif(decided, 0) as p, nullif(decided, 0)::numeric as n, 1.96::numeric as z) w;

-- One row per class, mode and damage/heal source: how much each skill (and the basic attack) contributes.
drop view if exists stats.skills;
create view stats.skills as
with r as (
  select * from public.match_results where not test and not is_bot
), s as (
  select r.bal, r.mode, r.cls, r.cls_name, k.src,
    coalesce((r.data->'dmg'->>k.src)::numeric, 0) as dmg,
    coalesce((r.data->'heal'->>k.src)::numeric, 0) as heal,
    coalesce((r.data->'shd'->>k.src)::numeric, 0) as shd,
    case when k.src = 'b' then coalesce((r.data->>'atk')::int, 0)
         when k.src in ('s0','s1','s2') then coalesce((r.data->'casts'->>(substr(k.src, 2)::int))::int, 0) end as uses,
    r.dmg as dmg_total, r.alive_s
  from r cross join (values ('b'),('s0'),('s1'),('s2'),('p'),('x')) k(src)
)
select s.bal, s.mode, s.cls, max(s.cls_name) as class_name, s.src,
  coalesce(n.name, case s.src when 'b' then 'Ataque básico' when 'p' then 'Pasiva' when 'x' then 'Objetos/otros' end) as ability,
  count(*) as matches,
  round(avg(s.uses), 1) as uses_per_match,
  round(100.0 * count(*) filter (where s.uses > 0) / count(*), 1) as pct_matches_using,
  round(sum(s.dmg) / nullif(sum(s.uses), 0), 1) as dmg_per_use,
  round(sum(s.heal) / nullif(sum(s.uses), 0), 1) as heal_per_use,
  round(sum(s.shd) / nullif(sum(s.uses), 0), 1) as shield_per_use,
  round(100.0 * sum(s.dmg) / nullif(sum(s.dmg_total), 0), 1) as pct_del_dmg,
  round(sum(s.dmg) / nullif(sum(s.alive_s), 0), 2) as dps_share,
  round(sum(s.heal) / nullif(sum(s.alive_s), 0), 2) as hps_share
from s left join public.skill_names n on n.cls = s.cls and n.src = s.src
group by s.bal, s.mode, s.cls, s.src, n.name
having sum(s.dmg) > 0 or sum(s.heal) > 0 or sum(s.shd) > 0 or sum(s.uses) > 0;

-- Head to head in 1v1 arena duels: win rate of each class against each other class.
drop view if exists stats.duels;
create view stats.duels as
with d as (
  select a.bal, a.cls as cls, a.cls_name as class_name, b.cls as rival_cls, b.cls_name as rival, a.won
  from public.match_results a join public.match_results b on a.match_id = b.match_id and a.id <> b.id
  where a.mode in ('ffa','teams') and a.n_humans + a.n_bots = 2 and not a.test and not a.is_bot and a.won is not null
)
select bal, cls, class_name, rival_cls, rival, count(*) as matches, round(100.0 * count(*) filter (where won) / count(*), 1) as wr_pct
from d group by bal, cls, class_name, rival_cls, rival;

revoke all on all tables in schema stats from anon, authenticated;
revoke usage on schema stats from anon, authenticated;
