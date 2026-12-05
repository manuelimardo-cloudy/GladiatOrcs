// Helpers shared by every class skill: ability damage, AP scaling and aiming.
// Stat a damage source scales with, attack damage (AD) or Ability Power (AP), as set in the class damage style.
// source is the tag ('s0'..'s2', 'p'); it defaults to the source of whatever is hitting now.
function skillScaleStat(source = TSRC, pl = P) {
  if (damageScalingOf(pl.w, source) === 'AD') {
    return pl.dmg || 0;
  }
  return pl.ap || 0;
}
// Skill damage: the level's "damage" plus the scaling stat (AD or AP, see skillScaleStat) x ratio.
const abilityDmg = (damage, ratio, source = TSRC) => damage + skillScaleStat(source) * ratio;
// Share ratio of the skill's scaling stat added to a non-damage-table value (poison, extra strikes).
const scaleAdd = (ratio, source = TSRC, pl = P) => skillScaleStat(source, pl) * ratio;
// Class stat levels pl has gained: XP levels plus the arena's starting bonus levels.
function classLevelGains(pl) {
  return pl.lvl - 1 + (ARENA.on ? ARENA_LV : 0);
}
// Base basic damage of a caster: its class AD column at its level, without items or temporary AD buffs.
function basicBaseDamage(pl = P) {
  const classBase = CLASS_BASE[pl.w];
  return classBase.dmg + classBase.dmgLv * classLevelGains(pl);
}
// AP ratio of an attack-based source when it scales with AP: the caster's basicAp, else the apRatio of its damage style.
function attackApRatio(w, source = 'b') {
  return classBasicApRatio(w) || damageEntry(w, source).apRatio || 0;
}
// Attack power of pl before multipliers, for the basic attack and the skills built on it: its AD when the source scales
// with AD; with AP, the class base damage plus AP x attackApRatio.
function basicPower(pl = P, source = 'b') {
  if (damageScalingOf(pl.w, source) === 'AD') {
    return pl.dmg || 0;
  }
  return basicBaseDamage(pl) + (pl.ap || 0) * attackApRatio(pl.w, source);
}
// Points a heal or shield of source gets from its scaling stat (AD or AP, see supportScaling) x ratio.
function supportAdd(ratio, source = TSRC, pl = P) {
  if (supportScalingOf(pl.w, source) === 'AD') {
    return (pl.dmg || 0) * ratio;
  }
  return (pl.ap || 0) * ratio;
}
// Share k of AP added to percentages and mana.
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
