// Compact character stats grid (icon + value, tooltip on hover). It previews an item's effect while hovering
// it in the shop (k=1, buying) or in the inventory at the market (k=-1, selling): "22 (+8)".
let statPv = null;
function setStatPv(it, k = 1) {
  statPv = it ? { it, k } : null;
  renderStats();
}
function pvMods() {
  if (!statPv) {
    return null;
  }
  const it = statPv.it;
  return it.m || (typeof it.pm == 'function' ? it.pm() : it.pm) || null;
}
function statSnap(pl) {
  return {
    dmg: pl.dmg,
    ap: pl.ap || 0,
    armor: pl.armor || 0,
    mr: pl.mr || 0,
    crit: pl.crit || 0,
    msB: pl.msB || 0,
    as: pl.as || 0,
    hpR: pl.hpR || 0,
    mpR: pl.mpR || 0,
    mpBase: pl.mpBase || 0,
    hpTotal: regenSum(hpRegenParts(pl)),
    mpTotal: regenSum(mpRegenParts(pl)),
    berserk: pl.berserk > 0,
    war: pl.warT > 0,
    pot: potMsOf(pl),
    emb: pl.emb > 0,
    lz: spearMs(pl),
    tf: totemMs(pl),
    rup: pl.rupT > 0,
    mace: maceMs(pl),
    brk: breakMs(pl),
    bardAs: bardBoost(pl),
    bardMs: bardSpd(pl),
    brMpK: pl.brMpK || 0,
    prMs: priestSpd(pl),
    prMp: pl.prMp || 0,
  };
}
// Snapshot s with the stats of m added (k=1) or removed (k=-1).
function statMods(s, m, k = 1) {
  const result = { ...s };
  if (!m) {
    return result;
  }
  for (const key of ['dmg', 'ap', 'armor', 'mr', 'crit', 'msB', 'as', 'hpR', 'mpR']) {
    if (m[key]) {
      result[key] += k * m[key];
    }
  }
  result.hpTotal += k * (m.hpR || 0);
  result.mpTotal += k * (m.mpR || 0) * (1 + s.brMpK + s.prMp);
  return result;
}
const numFmt = (x, p) => x.toFixed(p).replace('.', I18N.dec);
// Delta badge: green when the change is good for the player, red when bad.
function deltaTag(d, p = 0, unit = '', lowerBetter = false) {
  if (!d) {
    return '';
  }
  const good = d > 0 !== lowerBetter;
  return ' <em class="' + (good ? 'dp' : 'dn') + '">(' + (d > 0 ? '+' : '-') + numFmt(Math.abs(d), p) + unit + ')</em>';
}
// Armor / magic resist description with the current reduction per point and its cap (both editable in balance).
function resistDesc(key) {
  const asPercent = (fraction) => String(+(100 * fraction).toFixed(2)).replace('.', I18N.dec);
  return tl(key, [asPercent(RESISTANCE.perPoint), asPercent(RESISTANCE.cap)]);
}
// Row: [icon, name, tooltip description, value(stats, weapon), decimals, unit, lower is better (optional)]
// Name of the mana regeneration of player pl: energy for classes with an energy bar.
function manaRegenName(pl) {
  return tl(classUsesEnergy(pl.w) ? 'stats.energy_regen' : 'stats.mana_regen');
}
const STAT_ROWS = [
  [
    '⚔️', // icon
    tl('stats.attack_damage'), // name
    tl('stats.attack_damage_desc'), // tooltip description
    (s) => s.dmg * (s.war ? 1 + ALC.war.dmg : 1), // value(stats, weapon)
    0, // decimals
    '', // unit
  ],
  ['🛡️', tl('stats.armor'), () => resistDesc('stats.armor_desc'), (s) => s.armor, 0, ''],
  ['❤️', tl('stats.health_regen'), tl('stats.health_regen_desc'), (s) => s.hpTotal, 1, ''],
  ['✨', tl('stats.ability_power'), tl('stats.ability_power_desc'), (s) => s.ap, 0, ''],
  ['🔮', tl('stats.magic_resist'), () => resistDesc('stats.magic_resist_desc'), (s) => s.mr, 0, ''],
  [
    '💧', // icon
    () => manaRegenName(viewPl()), // name
    () => tl(classUsesEnergy(viewPl().w) ? 'stats.energy_regen_desc' : 'stats.mana_regen_desc'), // tooltip description
    (s) => s.mpTotal, // value(stats, weapon)
    1, // decimals
    '', // unit
  ],
  [
    '🗡️', // icon
    tl('stats.attack_speed'), // name
    tl('stats.attack_speed_desc'), // tooltip description
    (s, w) => // value(stats, weapon)
      ((TS * (1 + s.as) * (1 + (WPN[w].as || 0))) / (WPN[w].cd * classStatAttackMult(w, s) * (s.berserk ? 0.7 : 1))) *
      (s.war ? 1 + ALC.war.as : 1) *
      s.bardAs,
    2, // decimals
    '', // unit
  ],
  [
    '🎯', // icon
    tl('stats.crit'), // name
    tl('stats.crit_desc', [String(CHARACTER.critMult).replace('.', I18N.dec)]), // tooltip description
    (s) => s.crit * 100, // value(stats, weapon)
    0, // decimals
    '%', // unit
  ],
  [
    '👢', // icon
    tl('stats.move_speed'), // name
    tl('stats.move_speed_desc'), // tooltip description
    (s, w) => // value(stats, weapon)
      ((1 + s.msB) *
        (s.emb ? 1 + SPEAR.charge.ms : 1) *
        (1 + s.lz) *
        (1 + s.tf) *
        (s.rup ? 1 + HAMMER.rupture.ms : 1) *
        (1 + s.mace) *
        (1 + s.brk) *
        (1 + s.pot) *
        s.bardMs *
        s.prMs *
        (1 + (WPN[w].ms || 0)) -
        1) *
      100,
    0, // decimals
    '%', // unit
  ],
];
// One entry per window: container id, its rows, whether the name shows next to the value, fixed header.
const STAT_BOXES = [{ id: 'stats', rows: STAT_ROWS, names: false, head: '<div class="inv-h">' + tl('ui.stats') + '</div>' }];
function renderStats() {
  if (!LP) {
    return;
  }
  const who = viewPl(),
    cur = statSnap(who),
    m = pvMods(),
    nx = m ? statMods(cur, m, statPv.k) : null;
  for (const bx of STAT_BOXES) {
    const box = $(bx.id);
    if (!box) {
      continue;
    }
    let h = bx.head;
    bx.vals = bx.rows.map(([ic, n, , f, p, u, lb], i) => {
      const r = (x) => +x.toFixed(p),
        a = r(f(cur, who.w)),
        b = nx ? r(f(nx, who.w)) : a,
        d = +(b - a).toFixed(p);
      h +=
        '<div class="st-c' +
        (d ? ' ch' : '') +
        '" data-i="' +
        i +
        '"><b>' +
        ic +
        '</b>' +
        (bx.names ? '<i>' + (typeof n == 'function' ? n() : n) + '</i>' : '') +
        '<span>' +
        numFmt(a, p) +
        u +
        deltaTag(d, p, u, lb) +
        '</span></div>';
      return [a, b, d];
    });
    box.classList.toggle('pv', !!m);
    if (box._h !== h) {
      box.innerHTML = h;
      box._h = h;
    }
  }
}
for (const bx of STAT_BOXES) {
  const box = $(bx.id);
  box.addEventListener('pointerover', (e) => {
    if (e.pointerType != 'mouse') {
      return;
    }
    const c = e.target.closest('.st-c');
    if (!c) {
      return;
    }
    const i = +c.dataset.i,
      [ic, n, d, , p, u, lb] = bx.rows[i],
      [a, b, dd] = (bx.vals || [])[i] || [];
    showTipAt(
      c,
      '<b>' +
        ic +
        ' ' +
        (typeof n == 'function' ? n() : n) +
        '</b><br>' +
        (typeof d == 'function' ? d() : d) +
        '<br>' +
        tl('stats.current') +
        ' <b>' +
        numFmt(a, p) +
        u +
        '</b>' +
        (dd ? ' → <b>' + numFmt(b, p) + u + '</b>' + deltaTag(dd, p, u, lb) : '')
    );
  });
  box.addEventListener('pointerleave', hideTip);
}
// HUD bars preview: returns the delta of each bar value for the hovered item (or null).
function barPv(pl) {
  const m = pvMods();
  if (!m) {
    return null;
  }
  const k = statPv.k,
    max = pl.max + k * (m.max || 0),
    mmp = pl.mmp + k * (m.mmp || 0),
    hp = Math.min(max, pl.hp + (k > 0 ? (m.max || 0) + (m.hp || 0) : 0)),
    mp = Math.min(mmp, pl.mp + (k > 0 ? (m.mmp || 0) + (m.mp || 0) : 0));
  const cur = statSnap(pl),
    nx = statMods(cur, m, k),
    d1 = (x) => +x.toFixed(1);
  return {
    hp: Math.ceil(hp) - Math.ceil(pl.hp),
    max: max - pl.max,
    mp: Math.floor(mp) - Math.floor(pl.mp),
    mmp: mmp - pl.mmp,
    sh: k > 0 ? m.sh || 0 : 0,
    sm: pl.sm + k * (m.sm || 0),
    hpR: d1(nx.hpTotal - cur.hpTotal),
    mpR: d1(nx.mpTotal - cur.mpTotal),
  };
}
// Regen label at the empty end of the HP and mana bars: hover shows where it comes from.
for (const [id, nameOf, parts] of [
  ['hpr', () => tl('stats.health_regen'), hpRegenParts],
  ['mpr', manaRegenName, mpRegenParts],
]) {
  const el = $(id);
  el.addEventListener('pointerover', (e) => {
    if (e.pointerType != 'mouse' || !LP) {
      return;
    }
    const L = parts(viewPl());
    showTipAt(
      el,
      '<b>' +
        nameOf(viewPl()) +
        '</b><br>' +
        tl('stats.per_second') +
        ' <b>' +
        numFmt(regenSum(L), 1) +
        '</b>' +
        L.filter((r) => r[1] > 0)
          .map((r) => '<br>' + r[0] + ': +' + numFmt(r[1], 1))
          .join('')
    );
  });
  el.addEventListener('pointerleave', hideTip);
}

// Inventory height = left column (attributes + stats) height: resize its slots to match.
function syncInvH() {
  const inv = $('inv'),
    ch = $('char'),
    sl = $('inv-slots');
  if (!inv || !ch || !sl || getComputedStyle(ch).display == 'none' || innerWidth <= 1140) {
    return;
  }
  const cs = getComputedStyle(sl),
    cur = parseFloat(cs.getPropertyValue('--isl')) || sl.firstElementChild?.offsetWidth || 30,
    d = ch.offsetHeight - inv.offsetHeight;
  if (Math.abs(d) > 0.5) {
    sl.style.setProperty('--isl', Math.max(20, cur + d / 2) + 'px');
  }
}
addEventListener('resize', () => {
  $('inv-slots').style.removeProperty('--isl');
  syncInvH();
});
setInterval(syncInvH, 500);
