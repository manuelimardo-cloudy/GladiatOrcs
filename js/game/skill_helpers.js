// Helpers shared by every class skill: ability damage, AP scaling and aiming.
// Skill damage: the level's "damage" plus Ability Power x ap; independent of attack damage.
const abilityDmg = (damage, ap) => damage + (P.ap || 0) * ap;
// Share k of AP added to heals, shields and percentages.
const apAdd = (k, pl = P) => (pl.ap || 0) * k;
function faceCur() {
  if (cursorAim()) {
    P.g.rotation.y = Math.atan2(CUR.x - P.p.x, CUR.z - P.p.z);
  }
}
function aimCur(hold = 0.3) {
  faceCur();
  P.aimT = Math.max(P.aimT || 0, hold);
}
// Lands on the cursor when it is closer than max, otherwise at max (for lobbed projectiles).
function aimClamp(max, min = 0) {
  const p = P.p;
  let dx = CUR.x - p.x,
    dz = CUR.z - p.z,
    d = Math.hypot(dx, dz);
  if (!cursorAim() || d < 0.01) {
    dx = Math.sin(P.g.rotation.y);
    dz = Math.cos(P.g.rotation.y);
    d = max;
  }
  const l = Math.hypot(dx, dz) || 1,
    len = Math.max(min, Math.min(d, max));
  return { x: p.x + (dx / l) * len, z: p.z + (dz / l) * len };
}
// Like aimPoint but always at full range: the cursor only picks the direction (for thrown projectiles).
function aimFar(max) {
  const p = P.p;
  let dx = CUR.x - p.x,
    dz = CUR.z - p.z;
  if (!cursorAim() || Math.hypot(dx, dz) < 0.01) {
    dx = Math.sin(P.g.rotation.y);
    dz = Math.cos(P.g.rotation.y);
  }
  const l = Math.hypot(dx, dz) || 1;
  return { x: p.x + (dx / l) * max, z: p.z + (dz / l) * max };
}
function aimPoint(def, max) {
  const p = P.p;
  let dx = CUR.x - p.x,
    dz = CUR.z - p.z;
  if (!cursorAim()) {
    dx = Math.sin(P.g.rotation.y) * def;
    dz = Math.cos(P.g.rotation.y) * def;
  }
  const l = Math.hypot(dx, dz) || 1,
    k = l > max ? max / l : 1;
  return { x: p.x + dx * k, z: p.z + dz * k };
}
