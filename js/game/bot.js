// AI ally: the solo practice ally and the bots the host adds to a co-op room from the dev menu.
// Skill me.sk (0..1): the host picks a level per bot (BOT_SKL); in co-op it adapts every wave to how the humans do.
// Beginner: slow, loose aim. Intermediate (sk>.4): strafes, dashes away from hits. Advanced (sk>.7): leads shots, closes gaps,
// focuses weak targets, punishes a spent dash, uses what it learned of this opponent (BM, in localStorage).
const BOT_SK0 = 0.15,
  BOT_SKL = [0.15, 0.5, 0.85],
  BOT_LV = [
    [0.3, tl('bot.beginner')],
    [0.7, tl('bot.intermediate')],
    [9, tl('bot.advanced')],
  ];
const botLvl = (pl) => BOT_LV.find((l) => (pl.sk ?? BOT_SK0) < l[0])[1];
const BX = () => window.BX || {};
const botL = (a, b, k) => a + (b - a) * k;
// Steeper than sk: beginner ~0, intermediate ~.5, advanced ~.94 (reaction, aim, dodging, skill use scale with it).
const botQ = (sk) => Math.min(1, Math.max(0, (sk - 0.1) / 0.8));
// Skill use per weapon, [skill 1..3]: a = enemies around self, t = at the target, h = self when hurt,
// b = self as soon as a fight starts (buffs, summons), '' = never (charged/toggles).
// A new bot gets one of the first 5 weapons at random; the host can switch it to any.
const BOT_USE = [
  ['a', 'a', 'a'],
  ['t', 'h', 't'],
  ['t', 't', 'a'],
  ['t', 'h', 'a'],
  ['a', 't', ''],
  ['a', 'b', 'b'],
  ['t', 'a', ''],
  ['h', 't', 'b'],
  ['a', 't', 't'],
  ['t', 't', 't'],
  ['t', 't', 'h'],
  ['b', 'b', 't'],
  ['t', 'b', 't'],
  ['t', 't', 'a'],
  ['t', 't', 't'],
  ['t', 'b', 't'],
  ['', '', ''],
  ['', '', ''],
];
// Weapons that fight from range: skilled bots back away when the enemy gets close.
const botRanged = (w) => {
  const x = WPN[w];
  return !!(x.bow || x.fire || x.alc || x.ice || x.necro || x.illu || x.lock || x.bard || x.priest);
};
// Learned PvP profile of the bot's class (bot_profiles.js). Arena only; missing fields keep the hand-written rule.
// BX.noprof turns it off (simulator comparison).
const BOT_COMBO_S = 1; // seconds a learned combo stays open (same window as sim/bot_learn.mjs)
const botProf = (me) => (ARENA.on && !BX().noprof && typeof BOT_PROF != 'undefined' && BOT_PROF[me.w]) || null;

// Opponent model: per human (by name), how often they dash right after the bot attacks and at what range they fight.
const BOT_SAVE = !/[?&]sim=1\b/.test(location.search);
let BM = null,
  bmT = 0;
function botM(o) {
  if (!BM) {
    try {
      BM = BOT_SAVE ? JSON.parse(localStorage.gcsBM || '{}') : {};
    } catch (e) {
      BM = {};
    }
  }
  const k = o.name || 'slot' + o.slot;
  return BM[k] || (BM[k] = { sn: 0, dg: 0, rs: 0, rn: 0 });
}
function botMSave() {
  if (!BOT_SAVE || !BM || T - bmT < 5) {
    return;
  }
  bmT = T;
  try {
    localStorage.gcsBM = JSON.stringify(BM);
  } catch (e) {}
}
// Per frame: tracks the human opponent's velocity (to lead shots), dashes after my attacks, and kept range.
function botWatch(me, o, td, dt) {
  const M = botM(o);
  if (me.opX != null && dt > 0) {
    const k = Math.min(1, dt * 8),
      v = me.ov || (me.ov = { x: 0, z: 0 });
    v.x += ((o.p.x - me.opX) / dt - v.x) * k;
    v.z += ((o.p.z - me.opZ) / dt - v.z) * k;
  }
  me.opX = o.p.x;
  me.opZ = o.p.z;
  if (me.atk > (me.myA || 0) + 0.05) {
    me.wA = 0.5;
    me.wD = 0;
    M.sn++;
  }
  me.myA = me.atk;
  if (me.wA > 0) {
    me.wA -= dt;
    if (o.dash > 0 && !me.wD) {
      me.wD = 1;
      M.dg++;
    }
  }
  if (td < 14) {
    M.rs += td;
    M.rn++;
  }
  if (M.sn > 80) {
    M.sn /= 2;
    M.dg /= 2;
  }
  if (M.rn > 600) {
    M.rn /= 2;
    M.rs /= 2;
  }
  botMSave();
}

function botGo(me, g, goal, dt) {
  const p = me.p,
    dx = g.x - p.x,
    dz = g.z - p.z,
    d = Math.hypot(dx, dz) || 0.01;
  let ux = dx / d,
    uz = dz / d;
  if (!me.side) {
    me.side = 1;
  }
  me.nvT = (me.nvT || 0) - dt;
  if (d > 2 && !navLOS(p.x, p.z, g.x, g.z, navNeed(p, PCR))) {
    const gc = cellOf(g.x, g.z);
    if (!me.FD) {
      me.FD = new Int32Array(GN2);
    }
    if (gc >= 0 && (me.nvT <= 0 || me.nvK !== goal)) {
      field(me.FD, [gc]);
      me.nvT = 0.3;
      me.nvK = goal;
    }
    const f = pathDir(me.FD, p, PCR);
    if (f) {
      ux = f.x;
      uz = f.z;
    }
  }
  let a = avoid(me, p, PCR, ux, uz, me.side, d, goal);
  const swingMult = me.sw > 0 ? attackMoveMult(me.w) : 1;
  a = stuckDir(me, p, dt, a.x, a.z, CHARACTER.speed * swingMult);
  const u = steerP(p, PCR, me.side, a.x, a.z);
  me.inp.mv.set(u.x, 0, u.z);
}

// Nearest standing human to follow; falls back to any other player.
const botLead = (me) =>
  nearest(
    PL.filter((p) => !p.bot && !p.gone && !p.down),
    me.p,
    (p) => p.p
  ) ||
  nearest(
    PL.filter((p) => p !== me && !p.gone),
    me.p,
    (p) => p.p
  ) ||
  me;
const nearN = (x, z, r) =>
  E.filter((e) => !e.dead && !e.t.crate && Math.hypot(e.g.position.x - x, e.g.position.z - z) < r).length;

// Once per wave: compares last wave's damage with the humans' average and adjusts skill.
// Out-damaging humans lowers it; lagging or humans going down raises it; plus slow learning.
function botAdapt(me) {
  const hum = PL.filter((p) => !p.bot && !p.gone),
    was = botLvl(me);
  if (me.bBase && hum.length) {
    const hd = hum.reduce((s, p) => s + (p.dd || 0) - (me.bBase.get(p) || 0), 0) / hum.length,
      md = (me.dd || 0) - me.bMy,
      downs = hum.reduce((s, p) => s + (p.downs || 0), 0) - me.bDowns,
      r = md / Math.max(1, hd);
    let k = 0.03;
    if (r < 0.6) {
      k += 0.06;
    } else if (r > 1.3) {
      k -= 0.1;
    }
    k += 0.04 * Math.min(3, downs);
    me.sk = Math.max(0.1, Math.min(1, me.sk + k));
    if (botLvl(me) != was) {
      pop(me.p, '🤖 ' + botLvl(me), '#9cd0ff');
    }
  }
  me.bBase = new Map(hum.map((p) => [p, p.dd || 0]));
  me.bMy = me.dd || 0;
  me.bDowns = hum.reduce((s, p) => s + (p.downs || 0), 0);
}

// Shop: beginners buy at random, skilled bots favour the priciest affordable item.
function botShop(me) {
  const all = SHOP_CATS.flatMap((c) => c.items).filter((it) => !it.rep);
  for (let n = 0; n < INV_MAX; n++) {
    const L = inv(me);
    if (L.length >= INV_MAX) {
      break;
    }
    const ok = all.filter((it) => it.p <= me.gold && !L.includes(it.id));
    if (!ok.length) {
      break;
    }
    ok.sort((a, b) => b.p - a.p);
    buyItem(Math.random() < me.sk ? ok[0] : ok[(Math.random() * ok.length) | 0]);
  }
}

// Advanced bots prefer a target that is close and hurt.
function botPick(me) {
  let b = null,
    bs = 1e9;
  for (const e of E) {
    const q = posE(e);
    if (!q) {
      continue;
    }
    const sc = dist(q, me.p) - (e.pvp ? (1 - e.hp / e.max) * 6 : 0);
    if (sc < bs) {
      bs = sc;
      b = e;
    }
  }
  return b;
}

function botSkills(me, tg, td) {
  const sk = me.sk;
  if (Math.random() > botL(0.15, 1, botQ(sk))) {
    return;
  }
  const classBot = classApi(me.w).bot;
  if (classBot) {
    classBot(me, tg, td);
    return;
  }
  const pf = botProf(me),
    ep = tg && tg.g.position,
    op = tg && tg.pvp ? tg.pl : null,
    occ = !!(op && (tg._st > 0 || tg._rt > 0 || tg._fear > 0)),
    spent = !!(op && (op.st < 1 || op.dc > 0));
  // Learned combo: right after a skill, try first the one winning humans chain into.
  const cb = me.cmb && T < me.cmb.t ? me.cmb.j : -1;
  for (const i of cb >= 0 ? [cb, ...[0, 1, 2].filter((j) => j != cb)] : [0, 1, 2]) {
    const k = BOT_USE[me.w][i];
    if (!k || !me.up[i] || me.cd[i] > 0) {
      continue;
    }
    const ls = pf && pf.sk && pf.sk[i],
      chain = i === cb;
    // Class-specific holds.
    if (classBotSkipsSkill(me, i, tg)) {
      continue;
    }
    // Learned: hold until the opponent is stunned/rooted/feared or has no dash, as often as winning humans do.
    if (
      ls &&
      !chain &&
      ((ls.cc != null && !occ && Math.random() > ls.cc) || (ls.spent != null && !spent && Math.random() > ls.spent))
    ) {
      continue;
    }
    const self = k == 'b' || k == 'h',
      go = chain
        ? self || (tg && td < (ls ? ls.dmax : 12))
        : k == 'b'
          ? tg && td < (ls ? ls.dmax : botRanged(me.w) ? 12 : 6)
          : k == 'h'
            ? me.hp < me.max * (ls ? ls.hp : botL(0.3, 0.55, sk))
            : k == 'a'
              ? ls
                ? tg && td < ls.dmax
                : nearN(me.p.x, me.p.z, 4) >= (ARENA.on ? 1 : Math.round(botL(4, 2, sk)))
              : tg &&
                td < (ls ? ls.dmax : WPN[me.w].bow ? 14 : 8) &&
                nearN(ep.x, ep.z, 4) >= (ARENA.on ? 1 : Math.round(botL(3, 1, sk)));
    if (!go) {
      continue;
    }
    // Aim: self-casts at the bot; learned lead for thrown skills (opponent velocity x lead seconds).
    const c = CUR.clone(),
      n0 = tmOf(me).casts[i];
    if (self) {
      CUR.copy(me.p);
    } else if (k == 't' && ls && ls.lead != null && me.ov && op) {
      const a = me.aim || V();
      CUR.set(ep.x + a.x + me.ov.x * ls.lead * TS, 0, ep.z + a.z + me.ov.z * ls.lead * TS);
    }
    skill(i);
    CUR.copy(c);
    if (tmOf(me).casts[i] > n0) {
      me.cmb = ls && ls.next && Math.random() < ls.next.p ? { j: ls.next.j, t: T + BOT_COMBO_S * TS } : null;
    }
    return;
  }
}
// Learned arena skill-point build: share of points per skill at the closest profiled level, or null.
function botBuild(pl) {
  if (!pl.bot) {
    return null;
  }
  const b = botProf(pl) && botProf(pl).build;
  if (!b) {
    return null;
  }
  const L = Object.keys(b).map(Number);
  if (!L.length) {
    return null;
  }
  const l = L.reduce((x, y) => (Math.abs(y - pl.lvl) < Math.abs(x - pl.lvl) ? y : x)),
    t = b[l],
    s = t[0] + t[1] + t[2];
  return s > 0 ? t.map((v) => v / s) : null;
}

// Target hidden (stealth, ice cube): don't stand still. Close to mid range of where it was, then circle (ranged bots keep distance).
function botReposition(me, dt) {
  const o = nearest(PL, me.p, (pl) => (pl === me || pl.team === me.team || pl.down || pl.gone ? null : pl.p));
  if (!o) {
    return;
  }
  const op = o.p,
    dx = op.x - me.p.x,
    dz = op.z - me.p.z,
    d = Math.hypot(dx, dz) || 0.01,
    pf = botProf(me),
    want = (pf && pf.keep) || (botRanged(me.w) ? 9 : 3.5);
  me.sfT = (me.sfT || 0) - dt;
  if (me.sfT <= 0) {
    me.sfT = rnd(1, 2.5);
    me.side = -me.side || 1;
  }
  if (d > want + 2) {
    botGo(me, op, o, dt);
  } else if (d < want - 2 && botRanged(me.w)) {
    let bx = -dx / d,
      bz = -dz / d;
    const r = Math.hypot(me.p.x, me.p.z);
    // Backing into a wall: slide along it toward the middle.
    if (r > ARENA.R - 5) {
      const k = Math.min(1, (r - (ARENA.R - 5)) / 3);
      bx = bx * (1 - k) - (me.p.x / r) * k;
      bz = bz * (1 - k) - (me.p.z / r) * k;
    }
    me.inp.mv.set(bx, 0, bz);
  } else {
    me.inp.mv.set((-dz / d) * me.side * 0.7, 0, (dx / d) * me.side * 0.7);
  }
}
function botThink(dt) {
  const me = P;
  me.inp.mv.set(0, 0, 0);
  if (me.sk == null) {
    me.sk = BOT_SK0;
  }
  const sk = me.sk;
  if (state == 'play' && me.bw !== wave) {
    botAdapt(me);
    me.bw = wave;
  }
  if (state == 'shop') {
    if (!me.bShop) {
      me.bShop = 1;
      botShop(me);
    }
  } else {
    me.bShop = 0;
  }
  const lead = ARENA.on ? me : botLead(me),
    lp = lead.p,
    ld = Math.hypot(lp.x - me.p.x, lp.z - me.p.z);
  // Revive a downed ally: skilled bots cross the arena for it, beginners only if close.
  const dn =
    !ARENA.on &&
    state != 'shop' &&
    nearest(
      PL.filter((p) => p !== me && p.down && !p.gone),
      me.p,
      (p) => p.p
    );
  if (dn) {
    const d = dist(dn.p, me.p);
    if (sk > 0.3 || d < 8) {
      if (d > 1.5) {
        botGo(me, dn.p, dn, dt);
      }
      return;
    }
  }
  // Decisions run at a reaction interval; beginners react slowly, hesitate and aim loosely.
  me.rT = (me.rT || 0) - dt;
  const dec = me.rT <= 0;
  if (dec) {
    const q = botQ(sk);
    me.rT = botL(0.8, 0.04, q) * rnd(0.7, 1.3);
    me.bt = sk > 0.7 && ARENA.on ? botPick(me) : nearest(E, me.p, posE);
    me.hes = Math.random() > botL(0.55, 1, q);
    const a = (1 - q) * 1.8;
    me.aim = V(rnd(-a, a), 0, rnd(-a, a));
  }
  const tg = me.bt && !me.bt.dead && posE(me.bt) ? me.bt : null,
    td = tg ? dist(tg.g.position, me.p) : 1e9;
  if (!tg && ARENA.on && state == 'play') {
    botReposition(me, dt);
    return;
  }
  if (state == 'shop' || !tg || (!ARENA.on && (td > botL(9, 18, sk) || ld > 16))) {
    if (ld > 2.8) {
      botGo(me, lp, lead, dt);
    }
    return;
  }
  const ep = tg.g.position,
    aim = me.aim || V(),
    op = tg.pvp ? tg.pl : null;
  let lx = 0,
    lz = 0;
  if (op) {
    botWatch(me, op, td, dt);
    if (sk > 0.5 && !BX().nolead && me.ov) {
      const pf = botProf(me),
        k =
          ((pf && pf.lead != null && botRanged(me.w) ? pf.lead * TS : Math.min(0.5, td / 20)) *
            Math.max(0, botQ(sk) - 0.4)) /
          0.6;
      lx = me.ov.x * k;
      lz = me.ov.z * k;
    }
  }
  CUR.set(ep.x + aim.x + lx, 0, ep.z + aim.z + lz);
  me.cur.copy(CUR);
  const reach = WPN[me.w].rng + tg.cr - 0.3,
    M = op && botM(op),
    pf = botProf(me),
    dx = ep.x - me.p.x,
    dz = ep.z - me.p.z,
    dd = Math.hypot(dx, dz) || 0.01;
  // Intermediate+: dash sideways when the opponent starts a close-range swing.
  if (op && sk > 0.4 && !BX().nodg) {
    let rising = op.atk > (me.opA || 0) + 0.05;
    me.opA = op.atk;
    // A skill going on cooldown was just cast: dodge those too.
    const oc = me.opC || (me.opC = [0, 0, 0]);
    for (let i = 0; i < 3; i++) {
      if (op.cd[i] > oc[i] + 0.05 && td < 12) {
        rising = true;
      }
      oc[i] = op.cd[i];
    }
    if (
      rising &&
      td < Math.max(WPN[op.w].rng + 2.5, botRanged(op.w) ? 12 : 0) &&
      me.st >= 1 &&
      Math.random() < Math.pow(botQ(sk), 1.1)
    ) {
      me.side = -me.side || 1;
      // Learned: dodge sideways or straight away as often as winning humans of this class.
      if (pf && pf.dodge && Math.random() > pf.dodge.side) {
        me.inp.mv.set(-dx / dd, 0, -dz / dd);
      } else {
        me.inp.mv.set((-dz / dd) * me.side, 0, (dx / dd) * me.side);
      }
      dash();
      return;
    }
  }
  // Advanced: a human who just spent their dash is exposed; a heavy dodger isn't attacked while they can still dash.
  const spent = op && (op.dc > 0 || op.st < 1);
  if (dec && op && sk > 0.7 && !BX().nopun && !spent && M.sn > 8 && M.dg / M.sn > 0.4 && Math.random() < 0.6) {
    me.hes = true;
  }
  if (dec) {
    botSkills(me, tg, td);
  }
  if (!dec && spent && op && sk > 0.7 && td < 10 && Math.random() < 0.04) {
    botSkills(me, tg, td);
  }
  // Skilled bots fall back to the group when low, dashing out of melee; ranged keep distance.
  if (!ARENA.on && me.hp < me.max * 0.25 && sk > 0.55 && ld > 2.5) {
    botGo(me, lp, lead, dt);
    if (sk > 0.7 && td < 3) {
      dash();
    }
    return;
  }
  if (botRanged(me.w) && sk > 0.4 && td < ((pf && pf.kite) || 4) && !BX().nokite) {
    const dx = me.p.x - ep.x,
      dz = me.p.z - ep.z,
      d = Math.hypot(dx, dz) || 0.01;
    me.inp.mv.set(dx / d, 0, dz / d);
  } else if (td > reach) {
    // Advanced: dash in to close a gap (keeping one charge to dodge).
    if (
      op &&
      sk > 0.7 &&
      !BX().nogap &&
      td > (pf && pf.gap ? pf.gap.min : reach + 3.5) &&
      td < (pf && pf.gap ? pf.gap.max : 12) &&
      me.st >= 2 &&
      !botRanged(me.w) &&
      T > (me.gcT || 0)
    ) {
      me.gcT = T + 3;
      me.inp.mv.set(dx / dd, 0, dz / dd);
      dash();
      return;
    }
    botGo(me, ep, tg, dt);
  } else if (op && sk > 0.4 && !BX().nost) {
    // In melee range: circle the opponent, switching direction now and then.
    me.sfT = (me.sfT || 0) - dt;
    if (me.sfT <= 0) {
      me.sfT = rnd(1, 2.5);
      me.side = -me.side || 1;
    }
    const k = botL(0.25, (pf && pf.strafe) || 0.7, (sk - 0.4) / 0.6);
    me.inp.mv.set((-dz / dd) * me.side * k, 0, (dx / dd) * me.side * k);
  }
  if (td <= reach && !me.hes) {
    me.g.rotation.y = Math.atan2(CUR.x - me.p.x, CUR.z - me.p.z);
    attack();
  }
}
