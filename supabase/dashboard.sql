-- Balance dashboard: paste into Supabase > SQL Editor and run once (re-runnable). Then, in a new query:
--   select * from stats.pvp();        -- arena, one row per class
--   select * from stats.pve();        -- co-op waves, one row per class
--   select * from stats.habilidades('pvp');   -- or 'pve': what each skill and the basic attack contribute
-- Optional arguments: incluir_pruebas => true (rows sent from localhost with ?tm=1), incluir_bots => true,
-- version => '509cfaa9' (the `bal` column: only matches played with those exact balance numbers), desde => now() - interval '7 days'.
-- Example: select * from stats.pvp(incluir_pruebas => true);

create schema if not exists stats;

-- Arena. "wr_vs_esperado" is the win rate minus the fair share (1/players in free-for-all, 50% in teams).
-- The verdict only speaks when the 95% interval of the win rate is entirely above or below that fair share.
drop function if exists stats.pvp(boolean, boolean, text, timestamptz);
create function stats.pvp(incluir_pruebas boolean default false, incluir_bots boolean default false, version text default null, desde timestamptz default null)
returns table (clase text, partidas bigint, pick_pct numeric, victorias bigint, derrotas bigint, win_pct numeric, esperado_pct numeric,
  wr_vs_esperado numeric, rango_95 text, veredicto text, dps numeric, cura_ps numeric, escudo_ps numeric, recibido_ps numeric,
  dmg_partida numeric, cura_partida numeric, bajas_partida numeric, muertes_partida numeric, kd numeric, vivo_pct numeric, rondas_ganadas numeric)
language sql stable as $$
with r as (
  select *, n_humans + n_bots as n from public.match_results
  where mode in ('ffa','teams') and (incluir_pruebas or not test) and (incluir_bots or not is_bot)
    and (version is null or bal = version) and (desde is null or created_at >= desde)
), g as (
  select cls, max(cls_name) as clase, count(*) as partidas,
    count(*) filter (where won) as v, count(*) filter (where won = false) as d,
    avg(case when mode = 'ffa' then 1.0 / greatest(n, 2) else 0.5 end) filter (where won is not null) as esp,
    sum(dmg)::numeric / nullif(sum(alive_s), 0) as dps, sum(heal)::numeric / nullif(sum(alive_s), 0) as hps,
    sum(shield)::numeric / nullif(sum(alive_s), 0) as sps, sum(taken)::numeric / nullif(sum(alive_s), 0) as tps,
    avg(dmg) as dmg, avg(heal) as heal, avg(kills) as k, avg(deaths) as m,
    sum(kills)::numeric / nullif(sum(deaths), 0) as kd, 100.0 * sum(alive_s) / nullif(sum(dur_s), 0) as vivo, avg(rounds_won) as rg
  from r group by cls
), w as (
  select g.*, v + d as nd, v::numeric / nullif(v + d, 0) as p from g
), ci as (
  select w.*,
    (p + 1.9208/nd - 1.96*sqrt((p*(1-p) + 0.9604/nd)/nd)) / (1 + 3.8416/nd) as lo,
    (p + 1.9208/nd + 1.96*sqrt((p*(1-p) + 0.9604/nd)/nd)) / (1 + 3.8416/nd) as hi
  from w
)
select clase, partidas, round(100.0 * partidas / sum(partidas) over (), 1), v, d,
  round(100 * p, 1), round(100 * esp, 1), round(100 * (p - esp), 1),
  case when nd > 0 then round(100 * lo) || '–' || round(100 * hi) || '%' end,
  case when nd < 20 then '⏳ pocos datos (' || nd || '/20)'
       when lo > esp then '🔻 NERF: gana más de lo esperado'
       when hi < esp then '🔺 BUFF: gana menos de lo esperado'
       else '✅ ok' end,
  round(dps, 1), round(hps, 1), round(sps, 1), round(tps, 1), round(dmg), round(heal), round(k, 2), round(m, 2), round(kd, 2), round(vivo), round(rg, 2)
from ci order by p - esp desc nulls last, partidas desc
$$;

-- Co-op. Each class is compared with the average of all classes: wave reached is the main signal, DPS and deaths explain why.
drop function if exists stats.pve(boolean, boolean, text, timestamptz);
create function stats.pve(incluir_pruebas boolean default false, incluir_bots boolean default false, version text default null, desde timestamptz default null)
returns table (clase text, partidas bigint, pick_pct numeric, oleada_media numeric, oleada_max int, completadas_pct numeric, vs_media_oleada numeric,
  veredicto text, dps numeric, vs_media_dps numeric, cura_ps numeric, escudo_ps numeric, recibido_ps numeric, muertes_partida numeric,
  muertes_min numeric, bajas_partida numeric, revives_partida numeric, solo_pct numeric, duracion_min numeric)
language sql stable as $$
with r as (
  select * from public.match_results
  where mode = 'coop' and result <> 'left' and (incluir_pruebas or not test) and (incluir_bots or not is_bot)
    and (version is null or bal = version) and (desde is null or created_at >= desde)
), g as (
  select cls, max(cls_name) as clase, count(*) as partidas, avg(wave) as ola, max(wave) as olmax,
    100.0 * count(*) filter (where result = 'win') / count(*) as comp,
    sum(dmg)::numeric / nullif(sum(alive_s), 0) as dps, sum(heal)::numeric / nullif(sum(alive_s), 0) as hps,
    sum(shield)::numeric / nullif(sum(alive_s), 0) as sps, sum(taken)::numeric / nullif(sum(alive_s), 0) as tps,
    avg(deaths) as m, sum(deaths)::numeric * 60 / nullif(sum(alive_s), 0) as mmin, avg(kills) as k,
    avg(coalesce((data->>'revives')::int, 0)) as rev, 100.0 * count(*) filter (where n_humans + n_bots = 1) / count(*) as solo,
    avg(dur_s) / 60.0 as dur
  from r group by cls
), a as (
  select g.*, avg(ola) over () as ola_avg, avg(dps) over () as dps_avg from g
)
select clase, partidas, round(100.0 * partidas / sum(partidas) over (), 1), round(ola, 1), olmax, round(comp, 1),
  round(100 * (ola / nullif(ola_avg, 0) - 1)),
  case when partidas < 15 then '⏳ pocos datos (' || partidas || '/15)'
       when ola > ola_avg * 1.2 then '🔻 NERF?: llega mucho más lejos que la media'
       when ola < ola_avg * 0.8 then '🔺 BUFF?: se queda corta frente a la media'
       else '✅ ok' end,
  round(dps, 1), round(100 * (dps / nullif(dps_avg, 0) - 1)), round(hps, 1), round(sps, 1), round(tps, 1),
  round(m, 2), round(mmin, 2), round(k, 1), round(rev, 2), round(solo), round(dur, 1)
from a order by ola desc nulls last, partidas desc
$$;

-- One row per class and source (basic attack, each skill, passive, items). modo: 'pvp' or 'pve'.
-- "sin_usar_pct": share of matches where the skill was never used; a high value means players skip it.
drop function if exists stats.habilidades(text, boolean, boolean, text, timestamptz);
create function stats.habilidades(modo text default 'pvp', incluir_pruebas boolean default false, incluir_bots boolean default false, version text default null, desde timestamptz default null)
returns table (clase text, habilidad text, usos_partida numeric, sin_usar_pct numeric, dmg_por_uso numeric, cura_por_uso numeric,
  escudo_por_uso numeric, pct_del_dmg_de_la_clase numeric, dps_aporte numeric, cura_ps_aporte numeric)
language sql stable as $$
with r as (
  select * from public.match_results
  where (case when modo = 'pve' then mode = 'coop' else mode in ('ffa','teams') end)
    and (incluir_pruebas or not test) and (incluir_bots or not is_bot)
    and (version is null or bal = version) and (desde is null or created_at >= desde)
), s as (
  select r.cls, r.cls_name, k.src, k.ord,
    coalesce((r.data->'dmg'->>k.src)::numeric, 0) as dmg, coalesce((r.data->'heal'->>k.src)::numeric, 0) as heal,
    coalesce((r.data->'shd'->>k.src)::numeric, 0) as shd,
    case when k.src = 'b' then coalesce((r.data->>'atk')::int, 0)
         when k.src in ('s0','s1','s2') then coalesce((r.data->'casts'->>(substr(k.src, 2)::int))::int, 0) end as usos,
    r.dmg as total, r.alive_s
  from r cross join (values ('b',0),('s0',1),('s1',2),('s2',3),('p',4),('x',5)) k(src, ord)
)
select max(s.cls_name),
  coalesce(n.name, case s.src when 'b' then 'Ataque básico' when 'p' then 'Pasiva' else 'Objetos/otros' end),
  round(avg(s.usos), 1), round(100.0 * count(*) filter (where s.usos = 0) / count(*)),
  round(sum(s.dmg) / nullif(sum(s.usos), 0), 1), round(sum(s.heal) / nullif(sum(s.usos), 0), 1), round(sum(s.shd) / nullif(sum(s.usos), 0), 1),
  round(100.0 * sum(s.dmg) / nullif(sum(s.total), 0), 1), round(sum(s.dmg) / nullif(sum(s.alive_s), 0), 2), round(sum(s.heal) / nullif(sum(s.alive_s), 0), 2)
from s left join public.skill_names n on n.cls = s.cls and n.src = s.src
group by s.cls, s.src, s.ord, n.name
having s.src in ('b','s0','s1','s2') or sum(s.dmg) + sum(s.heal) + sum(s.shd) > 0
order by s.cls, s.ord
$$;

revoke all on all functions in schema stats from public, anon, authenticated;
revoke usage on schema stats from anon, authenticated;
