// Hold-to-cast ("charge") skills: classes register with defCharge(kind, {...}); the engine handles state (P.chg), time,
// slowdown, CC, auto-release, input, animation, net flag and the aim preview.
//   w, slot     weapon index and skill slot that start it
//   time()      seconds to full charge          vel()    optional move-speed multiplier while charging
//   start()     optional, runs when the charge begins; may return extra state fields merged into P.chg
//   tick(c,step)  optional, runs every frame with the time that was added     hold   seconds the character keeps facing the aim (default .3)
//   release(k,c)  the skill itself, k = charge 0..1, c = the (already cleared) charge state
//   free        skill slots that may still be cast meanwhile (true = all, default none)     attack   basic attacks allowed meanwhile
//   repress     pressing the same key again releases it     dashCancel  dashing cuts it     cdOnRelease  the cooldown starts on release
//   endless     no auto-release at full charge: it holds until the key is let go; releasing early calls cancel(c) instead of release
//   color       ring/ember colour; also turns on the "fully charged" ring + sound and the charging pose/embers (omit for none)
//   view        optional aim preview: {own, key(pl), make(pl,foe)->[meshes], update(meshes,pl,k)}; own = only the local player sees it
const CHARGE = {};
function defCharge(kind, d) {
  d.kind = kind;
  CHARGE[kind] = d;
}
const chargeKindOf = (w, i) => Object.keys(CHARGE).find((k) => CHARGE[k].w == w && CHARGE[k].slot == i);
const chargeDefOf = (pl) =>
  pl.chg
    ? CHARGE[pl.chg.kind]
    : pl.chgOn
      ? Object.values(CHARGE).find((d) => d.w == pl.w && (pl.chgSlot == null || d.slot == pl.chgSlot))
      : null;
// Charge progress 0..1 (host reads the state, guests the synced value).
const chargeK = (pl) => (pl.chg ? Math.min(1, pl.chg.t / pl.chg.mx) : pl.chgK || 0);
// Whether the charging pose and embers show (a charge with a colour).
const chargePose = (pl) => !!(pl.chg && CHARGE[pl.chg.kind].color);
const chargeCancel = (pl) => {
  pl.chg = null;
};
// True if the running charge blocks skill i (or basic attacks).
const chargeBlocks = (i) => {
  const c = P.chg;
  if (!c) {
    return false;
  }
  const f = CHARGE[c.kind].free;
  return !(f === true || (f && f.includes(i)));
};
const chargeLocksAttack = () => !!P.chg && !CHARGE[P.chg.kind].attack;
// extra = more state fields (merged after those from start()).
function chargeStart(kind, extra) {
  const d = CHARGE[kind],
    x = d.start && d.start();
  aimCur();
  P.chg = { kind, slot: d.slot, t: 0, mx: d.time() * TS, vel: d.vel ? d.vel() : 1, btn: 0, ...x, ...extra };
}
function chargeRelease() {
  const c = P.chg;
  if (!c) {
    return;
  }
  const k = chargeK(P);
  const chargeDef = CHARGE[c.kind];
  P.chg = null;
  if (chargeDef.endless && k < 1) {
    if (chargeDef.cancel) {
      chargeDef.cancel(c);
    }
    return;
  }
  chargeDef.release(k, c);
}
function chargeTick(dt) {
  const c = P.chg,
    d = CHARGE[c.kind],
    step = Math.min(dt, c.mx - c.t);
  c.t += step;
  aimCur(d.hold);
  if (d.tick) {
    d.tick(c, step);
  }
  if (chargeK(P) >= 1 && d.endless) {
    c.full = true;
    return;
  }
  if (chargeK(P) >= 1) {
    if (d.color) {
      ring(P.p.x, P.p.z, 1.5, d.color);
      SFX.charged();
    }
    chargeRelease();
  }
}
// Aim previews, drawn locally for whoever charges (see defCharge.view).
const CHARGE_VIEW = new Map();
function chargeViewKill(v) {
  for (const m of v.ms) {
    kill(m);
  }
}
function chargeAimUpdate() {
  const seen = new Set();
  if (LP && !SPEC) {
    for (const pl of PL) {
      const d = chargeDefOf(pl);
      if (!d || !d.view || pl.down || pl.gone || (d.view.own && pl !== LP)) {
        continue;
      }
      seen.add(pl);
      const key = d.view.key ? d.view.key(pl) : 0;
      let v = CHARGE_VIEW.get(pl);
      if (v && (v.d !== d || v.key !== key)) {
        chargeViewKill(v);
        v = null;
      }
      if (!v) {
        CHARGE_VIEW.set(pl, (v = { d, key, ms: d.view.make(pl, !!(ARENA.on && pl !== LP && pl.team !== LP.team)) }));
      }
      d.view.update(v.ms, pl, chargeK(pl));
    }
  }
  for (const [pl, v] of CHARGE_VIEW) {
    if (!seen.has(pl)) {
      chargeViewKill(v);
      CHARGE_VIEW.delete(pl);
    }
  }
}
