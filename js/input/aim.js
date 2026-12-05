// LoL-style skill targeting (mouse only): pressing a ground or line skill shows where it will land,
// left click casts it at the cursor, right click / Esc / pressing it again cancels.
// Aimed skills cast on release of the held key/button; the preview follows the cursor.
// Previews are local meshes (only the caster sees them). Self and ally skills cast instantly.
let AIM = null;
// Preview spec: ground circle (def/max = default/max distance, r = radius, optional inner circle of radius `core` in color
// `coreC`) or a line of length `line` from the player.
// follow: seconds after the cast the skill keeps firing at the cursor (each shot re-aims); touch pins the aim that long
// and lets the button re-aim it (touch.js).
// Aim spec of a skill for the local player, from the class aim() hook (null when not aimed).
function aimSpec(skillIndex) {
  const aimHook = classApi(LP.w).aim;
  if (!aimHook) {
    return null;
  }
  const spec = withP(LP, () => aimHook(skillIndex) || null);
  if (spec) {
    spec.hold = 1;
  }
  return spec;
}
// Basic attacks landing on the aimed point (min..max from the player, like ground circles); touch aims them like a
// skill (touch.js). Classes opt in with defClass basicAim().
function basicAimSpec(player) {
  const basicAim = classApi(player.w).basicAim;
  return basicAim ? basicAim() : null;
}
// Cone preview: a sector of unit radius facing +z, scaled to the skill's reach.
const CONEG = {};
function coneMesh(arc, c) {
  const g = CONEG[arc] || (CONEG[arc] = new THREE.CircleGeometry(1, 24, -PI / 2 - (arc * PI) / 360, (arc * PI) / 180)),
    o = new THREE.Group(),
    m = flat(g, fx(c, 0.3));
  o.add(m);
  o.position.y = 0.1;
  S.add(o);
  return o;
}
// Whether the local player can be aiming skill skillIndex right now.
const aimOk = (skillIndex) =>
  LP &&
  !SPEC &&
  !LP.down &&
  (!LP.chan || !!classApi(LP.w).castInChannel?.(skillIndex)) &&
  !(LP.cube > 0) &&
  !paused &&
  cursorAim() &&
  (state == 'play' || state == 'rest' || state == 'shop');
// True when targeting took the press; false lets the skill cast now (which also shows "No mana", cooldown...).
function aimKey(i, src) {
  if (!aimOk(i)) {
    return false;
  }
  const s = aimSpec(i);
  if (!s || s.charge) {
    return false;
  }
  if (AIM && AIM.i == i) {
    return true;
  }
  if (!s.free && (LP.cd[i] > 0 || !LP.up[i] || cannotPaySkill(LP, i))) {
    return false;
  }
  aimOff();
  AIM = { i, s, src };
  $('s' + i).classList.add('aim');
  return true;
}
function aimCast() {
  const i = AIM.i;
  aimOff();
  command(LP, 'skill', { i, btn: 0 });
}
function aimOff() {
  if (!AIM) {
    return;
  }
  for (const m of [AIM.m, AIM.rg, AIM.core]) {
    if (m) {
      kill(m);
    }
  }
  $('s' + AIM.i).classList.remove('aim');
  AIM = null;
}
function aimUpdate() {
  chargeAimUpdate();
  if (!AIM) {
    return;
  }
  const i = AIM.i;
  if (!aimOk(i) || (LP.cd[i] > 0 && !AIM.re)) {
    aimOff();
    return;
  }
  const s = AIM.s,
    p = LP.p,
    dx = CUR.x - p.x,
    dz = CUR.z - p.z,
    l = Math.hypot(dx, dz) || 1;
  if (s.line) {
    if (!AIM.m) {
      AIM.m = lInd(p, 0, 1, 1, s.c, 0.25);
    }
    const g = AIM.m;
    g.position.set(p.x, 0.1, p.z);
    g.rotation.y = Math.atan2(dx, dz);
    g.scale.z = s.line + (s.dash ? Math.min(s.dash, l) : 0);
    g.scale.x = s.wide || 1;
    return;
  }
  if (s.cone) {
    if (!AIM.m) {
      AIM.m = coneMesh(s.cone, s.c);
    }
    const f = s.fwd || 0;
    AIM.m.position.set(p.x + (dx / l) * f, 0.1, p.z + (dz / l) * f);
    AIM.m.rotation.y = Math.atan2(dx, dz);
    AIM.m.scale.setScalar(s.r);
    return;
  }
  if (s.ally) {
    if (!AIM.m) {
      AIM.m = marker(0, 0, 1, 0.12, s.c, 0.9, 0.25);
    }
    const tg = withP(LP, s.tg || allyAim);
    AIM.m.visible = !!tg;
    if (tg) {
      AIM.m.position.set(tg.p.x, 0.1, tg.p.z);
      AIM.m.scale.setScalar(s.r || 1.4);
    }
    return;
  }
  if (!AIM.m) {
    AIM.rg = marker(0, 0, 1, 0.03, 0xffffff, 0.4, 0.03);
    AIM.m = marker(0, 0, 1, 0.1, s.c, 0.9, 0.25);
    if (s.core) {
      AIM.core = marker(0, 0, s.core, 0.06, s.coreC || s.c, 0.9, 0.2);
    }
  }
  const k = l > s.max ? s.max / l : 1,
    tg = s.snap ? withP(LP, s.snap) : null;
  AIM.rg.position.set(p.x, 0.09, p.z);
  AIM.rg.scale.setScalar(s.max);
  AIM.m.position.set(tg ? tg.p.x : p.x + dx * k, 0.1, tg ? tg.p.z : p.z + dz * k);
  AIM.m.scale.setScalar(s.r);
  if (AIM.core) {
    AIM.core.position.set(AIM.m.position.x, 0.105, AIM.m.position.z);
  }
}
