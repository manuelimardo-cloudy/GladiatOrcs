-- Balance dashboard: paste into Supabase > SQL Editor and run once (re-runnable). Then, in a new query:
--   select * from stats.pvp();        -- arena, one row per class
--   select * from stats.pve();        -- co-op waves, one row per class
--   select * from stats.abilities('pvp');     -- or 'pve': what each skill and the basic attack contribute
--   select * from stats.patches();    -- every balance version seen, newest first (which one is "current")
-- Optional arguments: include_tests => true (rows sent from localhost with ?tm=1), include_bots => true,
-- version => which balance numbers to look at. Default 'current': only the newest balance (the `bal` fingerprint first
--   seen most recently), so a nerf never mixes with matches played before it. Also accepts a game version ('0.0.3',
--   the `build` column: every balance played on that version), a `bal` fingerprint ('b76f2f2') or 'all' (everything mixed).
-- since => now() - interval '7 days'.
-- Example: select * from stats.pvp(version => '0.0.3', include_tests => true);

create schema if not exists stats;

-- The newest balance version: the `bal` whose first match is the most recent. Old clients still sending an older
-- fingerprint don't make it flip back, because that fingerprint was first seen earlier.
drop function if exists stats.current_bal(boolean);
create function stats.current_bal(include_tests boolean default false)
returns text language sql stable as $$
  select bal from public.match_results where bal is not null and (include_tests or not test)
  group by bal order by min(created_at) desc limit 1
$$;

-- Whether a row's balance matches the `version` argument of the functions below ('current', 'all', a build or a bal).
drop function if exists stats.in_version(text, text, text, text);
create function stats.in_version(row_bal text, row_build text, version text, cur text)
returns boolean language sql immutable as $$
  select version is null or version = 'all' or (version = 'current' and row_bal = cur) or row_bal = version or row_build = version
$$;

-- Every balance version seen: game version, fingerprint, when it was first and last played, and how much data it has.
drop function if exists stats.patches(boolean);
create function stats.patches(include_tests boolean default false)
returns table (is_current boolean, build text, bal text, first_seen timestamptz, last_seen timestamptz, pvp_rows bigint, coop_rows bigint, players bigint)
language sql stable as $$
  select bal = stats.current_bal(include_tests), string_agg(distinct coalesce(build, '?'), ', '), bal, min(created_at), max(created_at),
    count(*) filter (where mode in ('ffa','teams')), count(*) filter (where mode = 'coop'), count(distinct client_id)
  from public.match_results where (include_tests or not test) and not is_bot
  group by bal order by min(created_at) desc
$$;

-- Arena. "wr_vs_expected" is the win rate minus the fair share (1/players in free-for-all, 50% in teams).
-- The verdict only speaks when the 95% interval of the win rate is entirely above or below that fair share.
drop function if exists stats.pvp(boolean, boolean, text, timestamptz);
create function stats.pvp(include_tests boolean default false, include_bots boolean default false, version text default 'current', since timestamptz default null)
returns table (class_name text, matches bigint, pick_pct numeric, wins bigint, losses bigint, win_pct numeric, expected_pct numeric,
  wr_vs_expected numeric, range_95 text, verdict text, dps numeric, heal_ps numeric, shield_ps numeric, taken_ps numeric,
  dmg_per_match numeric, heal_per_match numeric, kills_per_match numeric, deaths_per_match numeric, kd numeric, alive_pct numeric, rounds_won_avg numeric)
language sql stable as $$
with r as (
  select *, n_humans + n_bots as n from public.match_results
  where mode in ('ffa','teams') and (include_tests or not test) and (include_bots or not is_bot)
    and stats.in_version(bal, build, version, (select stats.current_bal(include_tests))) and (since is null or created_at >= since)
), g as (
  select cls, max(cls_name) as class_name, count(*) as matches,
    count(*) filter (where won) as v, count(*) filter (where won = false) as d,
    avg(case when mode = 'ffa' then 1.0 / greatest(n, 2) else 0.5 end) filter (where won is not null) as expected,
    sum(dmg)::numeric / nullif(sum(alive_s), 0) as dps, sum(heal)::numeric / nullif(sum(alive_s), 0) as hps,
    sum(shield)::numeric / nullif(sum(alive_s), 0) as sps, sum(taken)::numeric / nullif(sum(alive_s), 0) as tps,
    avg(dmg) as dmg, avg(heal) as heal, avg(kills) as k, avg(deaths) as m,
    sum(kills)::numeric / nullif(sum(deaths), 0) as kd, 100.0 * sum(alive_s) / nullif(sum(dur_s), 0) as alive, avg(rounds_won) as rg
  from r group by cls
), w as (
  select g.*, v + d as nd, v::numeric / nullif(v + d, 0) as p from g
), ci as (
  select w.*,
    (p + 1.9208/nd - 1.96*sqrt((p*(1-p) + 0.9604/nd)/nd)) / (1 + 3.8416/nd) as lo,
    (p + 1.9208/nd + 1.96*sqrt((p*(1-p) + 0.9604/nd)/nd)) / (1 + 3.8416/nd) as hi
  from w
)
select class_name, matches, round(100.0 * matches / sum(matches) over (), 1), v, d,
  round(100 * p, 1), round(100 * expected, 1), round(100 * (p - expected), 1),
  case when nd > 0 then round(100 * lo) || '–' || round(100 * hi) || '%' end,
  case when nd < 20 then '⏳ pocos datos (' || nd || '/20)'
       when lo > expected then '🔻 NERF: gana más de lo esperado'
       when hi < expected then '🔺 BUFF: gana menos de lo esperado'
       else '✅ ok' end,
  round(dps, 1), round(hps, 1), round(sps, 1), round(tps, 1), round(dmg), round(heal), round(k, 2), round(m, 2), round(kd, 2), round(alive), round(rg, 2)
from ci order by p - expected desc nulls last, matches desc
$$;

-- Co-op. Each class is compared with the average of all classes: wave reached is the main signal, DPS and deaths explain why.
drop function if exists stats.pve(boolean, boolean, text, timestamptz);
create function stats.pve(include_tests boolean default false, include_bots boolean default false, version text default 'current', since timestamptz default null)
returns table (class_name text, matches bigint, pick_pct numeric, wave_avg numeric, wave_max int, completed_pct numeric, vs_avg_wave numeric,
  verdict text, dps numeric, vs_avg_dps numeric, heal_ps numeric, shield_ps numeric, taken_ps numeric, deaths_per_match numeric,
  deaths_per_min numeric, kills_per_match numeric, revives_per_match numeric, solo_pct numeric, duration_min numeric)
language sql stable as $$
with r as (
  select * from public.match_results
  where mode = 'coop' and result <> 'left' and (include_tests or not test) and (include_bots or not is_bot)
    and stats.in_version(bal, build, version, (select stats.current_bal(include_tests))) and (since is null or created_at >= since)
), g as (
  select cls, max(cls_name) as class_name, count(*) as matches, avg(wave) as wv, max(wave) as wv_max,
    100.0 * count(*) filter (where result = 'win') / count(*) as comp,
    sum(dmg)::numeric / nullif(sum(alive_s), 0) as dps, sum(heal)::numeric / nullif(sum(alive_s), 0) as hps,
    sum(shield)::numeric / nullif(sum(alive_s), 0) as sps, sum(taken)::numeric / nullif(sum(alive_s), 0) as tps,
    avg(deaths) as m, sum(deaths)::numeric * 60 / nullif(sum(alive_s), 0) as mmin, avg(kills) as k,
    avg(coalesce((data->>'revives')::int, 0)) as rev, 100.0 * count(*) filter (where n_humans + n_bots = 1) / count(*) as solo,
    avg(dur_s) / 60.0 as duration
  from r group by cls
), a as (
  select g.*, avg(wv) over () as wv_avg, avg(dps) over () as dps_avg from g
)
select class_name, matches, round(100.0 * matches / sum(matches) over (), 1), round(wv, 1), wv_max, round(comp, 1),
  round(100 * (wv / nullif(wv_avg, 0) - 1)),
  case when matches < 15 then '⏳ pocos datos (' || matches || '/15)'
       when wv > wv_avg * 1.2 then '🔻 NERF?: llega mucho más lejos que la media'
       when wv < wv_avg * 0.8 then '🔺 BUFF?: se queda corta frente a la media'
       else '✅ ok' end,
  round(dps, 1), round(100 * (dps / nullif(dps_avg, 0) - 1)), round(hps, 1), round(sps, 1), round(tps, 1),
  round(m, 2), round(mmin, 2), round(k, 1), round(rev, 2), round(solo), round(duration, 1)
from a order by wv desc nulls last, matches desc
$$;

-- One row per class and source (basic attack, each skill, passive, items). modo: 'pvp' or 'pve'.
-- "sin_usar_pct": share of matches where the skill was never used; a high value means players skip it.
drop function if exists stats.habilidades(text, boolean, boolean, text, timestamptz);  -- old Spanish name
drop function if exists stats.abilities(text, boolean, boolean, text, timestamptz);
create function stats.abilities(match_mode text default 'pvp', include_tests boolean default false, include_bots boolean default false, version text default 'current', since timestamptz default null)
returns table (class_name text, ability text, uses_per_match numeric, unused_pct numeric, dmg_per_use numeric, heal_per_use numeric,
  shield_per_use numeric, pct_of_class_dmg numeric, dps_share numeric, heal_ps_share numeric)
language sql stable as $$
with r as (
  select * from public.match_results
  where (case when match_mode = 'pve' then mode = 'coop' else mode in ('ffa','teams') end)
    and (include_tests or not test) and (include_bots or not is_bot)
    and stats.in_version(bal, build, version, (select stats.current_bal(include_tests))) and (since is null or created_at >= since)
), s as (
  select r.cls, r.cls_name, k.src, k.ord,
    coalesce((r.data->'dmg'->>k.src)::numeric, 0) as dmg, coalesce((r.data->'heal'->>k.src)::numeric, 0) as heal,
    coalesce((r.data->'shd'->>k.src)::numeric, 0) as shd,
    case when k.src = 'b' then coalesce((r.data->>'atk')::int, 0)
         when k.src in ('s0','s1','s2') then coalesce((r.data->'casts'->>(substr(k.src, 2)::int))::int, 0) end as uses,
    r.dmg as total, r.alive_s
  from r cross join (values ('b',0),('s0',1),('s1',2),('s2',3),('p',4),('x',5)) k(src, ord)
)
select max(s.cls_name),
  coalesce(n.name, case s.src when 'b' then 'Ataque básico' when 'p' then 'Pasiva' else 'Objetos/otros' end),
  round(avg(s.uses), 1), round(100.0 * count(*) filter (where s.uses = 0) / count(*)),
  round(sum(s.dmg) / nullif(sum(s.uses), 0), 1), round(sum(s.heal) / nullif(sum(s.uses), 0), 1), round(sum(s.shd) / nullif(sum(s.uses), 0), 1),
  round(100.0 * sum(s.dmg) / nullif(sum(s.total), 0), 1), round(sum(s.dmg) / nullif(sum(s.alive_s), 0), 2), round(sum(s.heal) / nullif(sum(s.alive_s), 0), 2)
from s left join public.skill_names n on n.cls = s.cls and n.src = s.src
group by s.cls, s.src, s.ord, n.name
having s.src in ('b','s0','s1','s2') or sum(s.dmg) + sum(s.heal) + sum(s.shd) > 0
order by s.cls, s.ord
$$;

revoke all on all functions in schema stats from public, anon, authenticated;
revoke usage on schema stats from anon, authenticated;
