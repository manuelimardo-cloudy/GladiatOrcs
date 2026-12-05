// Dual daggers (weapon 12): backstab passive, malign blade, stealth and stab & slash.
// Times in seconds (x TS when used); ability damage = abilityDmg(damage, ap) at the skill's level.
const DKN = []; // thrown blades in flight (host/solo only)
const DSKULL = new Map(); // skulls over marked targets (everyone)
const DCROSS = new Map(); // crosses on rivals that can be blinked to (everyone)
// True while the malign blade ticks, so damage modifiers (outMult) don't change its "% of max health".
let DGPURE = false;

// --- Stealth state (guests only know what travels in the snapshot flags) ---
const isStl = (pl) => (NET.role == 'guest' ? !!(pl.fxb & FXB.stl) : pl.stl > 0);
// Invisible to enemies only: the viewed player and their allies still see it (see-through).
const stlHidden = (pl) => isStl(pl) && !ally(pl, viewPl());
// Floating numbers and texts over a stealthed player would give their position away.
defConcealed(isStl);
// Share of the missing health recovered on entering stealth (shared with the tooltip).
const stealthHealPct = (pl = P) => {
  const balanceRow = nv(DAGGERS.stealth, 1, pl);
  return Math.min(1, balanceRow.heal + apAdd(balanceRow.apHeal, pl));
};
// The total is fixed on entering and keeps healing even if stealth ends early. stlHr: health per time unit.
function stealthHealOn() {
  const healDuration = nv(DAGGERS.stealth, 1).healDur * TS;
  P.stlH = healDuration;
  P.stlHr = ((P.max - P.hp) * stealthHealPct()) / healDuration;
}
// Restores a share of the missing mana over time; the total is fixed on trigger and a new trigger replaces it.
function manaBackOn() {
  const duration = DAGGERS.manaBack.dur * TS;
  P.mnT = duration;
  P.mnR = ((P.mmp - P.mp) * DAGGERS.manaBack.missing) / duration;
}
// Ticks the mana recovery of the current player. Takes the frame time.
function manaBackTick(dt) {
  if (!(P.mnT > 0)) {
    return;
  }
  const activeTime = Math.min(dt, P.mnT);
  P.mnT -= dt;
  P.mp = Math.min(P.mmp, P.mp + P.mnR * activeTime);
}
// Enters stealth: starts the heal and mana recovery and clears any armed ambush bonuses.
function stealthOn() {
  const { x, z } = P.p;
  stealthHealOn();
  manaBackOn();
  P.stl = nv(DAGGERS.stealth, 1).dur * TS;
  P.ambAtk = 0;
  P.ambSk = 0;
  V_('stealth', x, z);
  SFX.stealth();
}
// Leaving stealth (attacking, using a power or running out) arms one empowered attack and one empowered power.
function stealthOff() {
  if (!(P.stl > 0)) {
    return;
  }
  P.stl = 0;
  P.ambAtk = 1;
  P.ambSk = 1;
  V_('shadow', P.p.x, P.p.z);
}
// Forced out of stealth by damage, stun or root: no ambush bonus.
function stealthBreak(pl) {
  if (!(pl.stl > 0)) {
    return;
  }
  pl.stl = 0;
  V_('shadow', pl.p.x, pl.p.z);
}
// Class end hook: clears all stealth and blade state of the player.
function dagEnd(pl) {
  pl.stl = 0;
  pl.stlH = 0;
  pl.stlHr = 0;
  pl.mnT = 0;
  pl.mnR = 0;
  pl.ambAtk = 0;
  pl.ambSk = 0;
  pl.mvB = 0;
  pl.noStl = 0;
  dagMarkClear(pl);
}
// Per player, from updPlayer: ticks the stealth heal, mana recovery, blade speed bonus, stealth lockout, stealth and blink mark.
function dagTick(dt) {
  if (P.stlH > 0) {
    const healTime = Math.min(dt, P.stlH);
    P.stlH -= dt;
    tmHeal(P, P.stlHr * healTime, 's1');
  }
  manaBackTick(dt);
  if (P.mvB > 0) {
    P.mvB -= dt;
  }
  if (P.noStl > 0) {
    P.noStl -= dt;
  }
  if (P.stl > 0) {
    if (P.stl > dt) {
      P.stl -= dt;
    } else {
      stealthOff();
    }
  }
  dagMarkTick(dt);
}

// --- Passive: extra damage and a short slow when the attacker stands behind the target ---
// True when attacker A is a daggers player standing behind enemy e.
function backstab(A, e) {
  if (A.w != 12 || e.t.crate) {
    return false;
  }
  const targetPos = e.g.position;
  const dx = A.p.x - targetPos.x;
  const dz = A.p.z - targetPos.z;
  const distance = Math.hypot(dx, dz) || 1;
  const targetYaw = e.g.rotation.y;
  return (dx * Math.sin(targetYaw) + dz * Math.cos(targetYaw)) / distance <= -Math.cos((DAGGERS.back.arc * PI) / 360);
}

// Share of movement speed a backstab of player pl takes away, 0..1 (shared with the tooltip).
function backSlowShare(pl = P) {
  const passive = DAGGERS.back;
  return Math.min(1, passive.slow + apAdd(passive.apSlow, pl));
}
// Slows an enemy hit from behind by the attacker; a new hit refreshes it. Dodging or invulnerable rivals are spared.
function backSlowApply(attacker, enemy) {
  const isEvading = enemy.pl && (enemy.pl.dash > 0 || enemy.pl.inv > 0);
  if (isEvading) {
    return;
  }
  enemy.backSlowTime = DAGGERS.back.slowDur * TS;
  enemy.backSlowPower = backSlowShare(attacker);
}
// Movement multiplier of a unit while its backstab slow runs, or null.
function backSlowFactor(enemy) {
  if (enemy.backSlowTime > 0) {
    return 1 - enemy.backSlowPower;
  }
  return null;
}
// Removes the backstab slow from a purged unit.
function backSlowPurge(target) {
  target.backSlowTime = 0;
}
defStatus({
  fields: { backSlowTime: 0, backSlowPower: 0 },
  timers: ['backSlowTime'],
  holds: ['backSlowTime'],
  slow: backSlowFactor,
  purge: backSlowPurge,
});

// --- Basic attack ---
// Basic attack hook: leaves stealth and spends the ambush attack bonus.
function dagAttack() {
  const weapon = WPN[12];
  stealthOff();
  const ambushMult = P.ambAtk ? nv(DAGGERS.stealth, 1).attack : 1;
  P.ambAtk = 0;
  slash(weapon);
  SFX.swing();
  arcHit(weapon.arc, weapon.rng, atkDmg() * ambushMult, 0.15, 0.3, null, true);
}

// --- Skills ---
// 0: malign blade · 1: stealth · 2: stab & slash. Attacking powers leave stealth and spend the power bonus.
// Skill hook: takes the skill index and uses the matching power.
function dagSkill(skillIndex) {
  if (skillIndex == 1) {
    stealthOn();
    return;
  }
  stealthOff();
  const ambushMult = P.ambSk ? nv(DAGGERS.stealth, 1).power : 1;
  P.ambSk = 0;
  if (skillIndex == 0) {
    dagThrow(ambushMult);
  } else {
    dagStab(ambushMult);
  }
}
// Stab & slash: channels in place while the strip shows on the ground, then the cut lands. Dash, stun and silence cancel it.
function dagStab(mult) {
  const balanceRow = nv(DAGGERS.slash, 2);
  const { x, z } = P.p;
  const facingAngle = P.g.rotation.y;
  const channelTime = balanceRow.channel * TS;
  P.chan = {
    k: 'dagstab',
    t: channelTime,
    dur: channelTime,
    x,
    z,
    angle: facingAngle,
    damage: abilityDmg(balanceRow.damage, balanceRow.ap, 's2') * skillDmgMult() * mult,
    row: balanceRow,
    tick: dagStabTick,
  };
  P.cast = { k: 'raise', t: channelTime, d: channelTime };
  P.dest = null;
  V_('dagmark', x, z, facingAngle, balanceRow.range, balanceRow.width, balanceRow.channel, pid());
}
// Channel tick (see chanTick): keeps the aim locked and lands the cut when the time runs out. Takes the frame time.
function dagStabTick(dt) {
  const channel = P.chan;
  P.g.rotation.y = channel.angle;
  P.aimT = 0;
  channel.t -= dt;
  if (channel.t > 1e-6) {
    return;
  }
  P.chan = null;
  P.cast = null;
  P.sw = 0.3;
  withPS(P, 's2', () => dagCutLand(channel));
}
// Lands a channeled cut: damages every enemy inside the strip, except the closest rival orc, which is marked instead.
function dagCutLand(cut) {
  const balanceRow = cut.row;
  const forwardX = Math.sin(cut.angle);
  const forwardZ = Math.cos(cut.angle);
  V_('dagcut', cut.x, cut.z, cut.angle, balanceRow.range);
  const hitEnemies = [];
  let markedEnemy = null;
  let closestDistance = 1e9;
  for (const e of E) {
    if (e.dead) {
      continue;
    }
    const offsetX = e.g.position.x - cut.x;
    const offsetZ = e.g.position.z - cut.z;
    const along = offsetX * forwardX + offsetZ * forwardZ;
    const across = Math.abs(offsetX * forwardZ - offsetZ * forwardX);
    const isBehindOrBeyond = along < -e.cr || along > balanceRow.range + e.cr;
    if (isBehindOrBeyond || across > balanceRow.width + e.cr) {
      continue;
    }
    // A rival dodging or invulnerable isn't "hit": they can't be marked.
    const canBeMarked = e.pvp && e.pl && !(e.pl.dash > 0 || e.pl.inv > 0) && !(ARENA.frz > 0);
    hitEnemies.push(e);
    if (canBeMarked && !e.pl.down && along < closestDistance) {
      closestDistance = along;
      markedEnemy = e;
    }
  }
  for (const e of hitEnemies) {
    const damage = cut.damage * rnd(0.95, 1.05);
    if (e !== markedEnemy) {
      hurt(e, damage);
      continue;
    }
    // The marked rival's damage is held back until the blink or the mark running out.
    P.mkTg = e.pl;
    P.mkT = balanceRow.markDur * TS;
    P.mkDmg = damage;
  }
}
// Deals the held damage, scaled by share, to the marked rival with a slash effect and sound.
function dagMarkStrike(target, share) {
  const enemy = E.find((e) => e.pl === target && !e.dead);
  if (!enemy) {
    return;
  }
  const facingAngle = P.g.rotation.y;
  const halfLength = PCR * 2;
  const startX = target.p.x - Math.sin(facingAngle) * halfLength;
  const startZ = target.p.z - Math.cos(facingAngle) * halfLength;
  const damage = P.mkDmg * share;
  V_('dagcut', startX, startZ, facingAngle, halfLength * 2);
  SFX.dagslice();
  withPS(P, 's2', () => hurt(enemy, damage));
}
// True while a living daggers player can still blink to player pl (host/solo).
function isDagMarked(pl) {
  return PL.some((owner) => !owner.down && !owner.gone && owner.mkT > 0 && owner.mkTg === pl);
}
// Forgets the player's blink mark.
function dagMarkClear(pl) {
  pl.mkTg = null;
  pl.mkT = 0;
  pl.mkDmg = 0;
}
// Ticks the blink mark of the current player; bots use it right away.
function dagMarkTick(dt) {
  if (!(P.mkT > 0)) {
    return;
  }
  P.mkT -= dt;
  const target = P.mkTg;
  const isTargetLost = target && (target.down || target.gone);
  if (isTargetLost) {
    dagMarkClear(P);
    return;
  }
  if (P.mkT <= 0) {
    dagMarkStrike(target, DAGGERS.slash.expiredShare);
    dagMarkClear(P);
    return;
  }
  if (P.bot) {
    dagRecast();
  }
}
// Blinks behind the marked rival, deals the held damage and spends the mark; the mark is kept if there is no free spot.
function dagRecast() {
  const target = P.mkTg;
  if (target && dagBlink(target)) {
    dagMarkStrike(target, 1);
    dagMarkClear(P);
  }
}
// Early hook: pressing stab & slash again while a rival is marked blinks behind them; returns true when it took the press.
function dagEarly(skillIndex) {
  if (skillIndex != 2 || !(P.mkT > 0)) {
    return false;
  }
  const isStateAllowed = state == 'play' || state == 'rest' || state == 'shop';
  if (paused || !isStateAllowed || P.down || P.chan || silenced(P)) {
    return false;
  }
  dagRecast();
  return true;
}
// Teleport behind a rival orc (or the closest free spot around their back); returns false if there is none.
function dagBlink(target) {
  const gap = PCR * 2 + 0.2;
  const targetYaw = target.g.rotation.y;
  for (const angleOffset of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) {
    const behindAngle = targetYaw + PI + angleOffset;
    const x = target.p.x + Math.sin(behindAngle) * gap;
    const z = target.p.z + Math.cos(behindAngle) * gap;
    if (Math.hypot(x, z) > ARENA.R - PCR || !ptFree(x, z, PCR)) {
      continue;
    }
    V_('shadowstep', P.p.x, P.p.z, x, z);
    SFX.dagblink();
    P.p.x = x;
    P.p.z = z;
    P.dest = null;
    P.aimT = 0;
    P.g.rotation.y = Math.atan2(target.p.x - x, target.p.z - z);
    return true;
  }
  return false;
}

// --- Malign blade ---
// Builds the malign blade model at the given position.
function knifeMesh(x, y, z) {
  const group = new THREE.Group();
  const tip = mesh(geo('Cone', 0.14, 0.55, 4), 0, 0, 0, 0.38, MB(0x80ff50));
  tip.rotation.x = PI / 2;
  group.add(
    tip,
    B(0.08, 0.05, 0.45, 0xb050ff, 0, 0, -0.05),
    B(0.34, 0.08, 0.09, 0x6a2a9a, 0, 0, -0.3),
    B(0.08, 0.08, 0.28, 0x2a1a30, 0, 0, -0.46)
  );
  group.position.set(x, y, z);
  return group;
}
// Throws the malign blade along the facing direction; mult is the ambush power bonus.
function dagThrow(mult) {
  const facingAngle = P.g.rotation.y;
  const mesh = knifeMesh(P.p.x, 1.3, P.p.z);
  mesh.rotation.y = facingAngle;
  S.add(mesh);
  P.sw = 0.3;
  DKN.push({
    m: mesh,
    x: P.p.x,
    z: P.p.z,
    sx: Math.sin(facingAngle),
    sz: Math.cos(facingAngle),
    s: 0,
    c: nv(DAGGERS.blade, 0),
    pow: skillDmgMult() * mult,
    ow: P,
  });
}
// Marks the target: slowed for the whole debuff, and a share of its max health spread over the first seconds.
function malApply(e, pow, balanceRow) {
  const pulseInterval = (balanceRow.damageDur * TS) / balanceRow.pulses;
  e.slowD = balanceRow.dur * TS;
  e.slowDk = balanceRow.slow;
  e.mal = {
    t: balanceRow.dur * TS,
    n: balanceRow.pulses,
    iv: pulseInterval,
    nx: pulseInterval,
    per: (e.max * balanceRow.healthMax * pow) / balanceRow.pulses,
    apPer: (scaleAdd(balanceRow.ap, 's0') * pow) / balanceRow.pulses,
    ow: P,
  };
}
// Called for every marked enemy and rival (enemyStep / arenaTick): ticks the slow and the malign damage pulses.
function malTick(e, dt) {
  if (e.slowD > 0) {
    e.slowD -= dt;
  }
  const mark = e.mal;
  if (!mark) {
    return;
  }
  mark.t -= dt;
  mark.nx -= dt;
  while (mark.n > 0 && mark.nx <= 1e-6) {
    mark.n--;
    mark.nx += mark.iv;
    DGPURE = true;
    try {
      withPS(mark.ow, 's0', () => hurt(e, mark.per, true));
    } finally {
      DGPURE = false;
    }
    if (mark.apPer > 0 && !e.dead) {
      withPS(mark.ow, 's0', () => hurt(e, mark.apPer, true));
    }
  }
  if (mark.t <= 0) {
    e.mal = null;
  }
}
// A blade reached enemy e: grants the owner's speed bonus and mana recovery, marks it and interrupts rival casts.
function knifeHit(knife, e) {
  const { x, z } = e.g.position;
  P.mvB = knife.c.dur * TS;
  manaBackOn();
  V_('malhit', x, z);
  SFX.knifehit();
  if (!e.t.crate) {
    malApply(e, knife.pow, knife.c);
  }
  if (e.pl) {
    const rival = e.pl;
    rival.chan = null;
    rival.cast = null;
    windCancel(rival);
  }
}
// Advances a blade and stops it on the first enemy inside the strip it swept this frame. Returns true when it is spent.
function knifeStep(knife, dt) {
  const balanceRow = knife.c;
  const position = knife.m.position;
  const startDistance = knife.s;
  const wantedDistance = Math.min(balanceRow.range, startDistance + NECRO.bolt.sp * dt);
  let hitWall = false;
  while (knife.s < wantedDistance && !hitWall) {
    knife.s = Math.min(wantedDistance, knife.s + 0.4);
    position.x = knife.x + knife.sx * knife.s;
    position.z = knife.z + knife.sz * knife.s;
    hitWall = inPillar(position);
  }
  let hitEnemy = null;
  let closestAlong = 1e9;
  for (const e of E) {
    if (e.dead || e.t.crate || (e.pl && (e.pl.dash > 0 || e.pl.inv > 0))) {
      continue;
    }
    const relX = e.g.position.x - knife.x;
    const relZ = e.g.position.z - knife.z;
    const along = relX * knife.sx + relZ * knife.sz;
    const isInsideStrip = along > -0.3 && along <= knife.s + e.cr && along < closestAlong;
    if (isInsideStrip && Math.abs(relX * knife.sz - relZ * knife.sx) < balanceRow.width + e.cr) {
      hitEnemy = e;
      closestAlong = along;
    }
  }
  if (hitEnemy) {
    knifeHit(knife, hitEnemy);
  }
  return !!hitEnemy || hitWall || knife.s >= balanceRow.range;
}
// Host/solo, once per frame: advances every blade in flight and removes the spent ones.
function dagWorldTick(dt) {
  for (let knifeIndex = DKN.length - 1; knifeIndex >= 0; knifeIndex--) {
    const knife = DKN[knifeIndex];
    withPS(knife.ow, 's0', () => {
      if (knifeStep(knife, dt)) {
        kill(knife.m);
        DKN.splice(knifeIndex, 1);
      }
    });
  }
}
// Class reset hook: removes all blades, skulls and crosses.
function dagReset() {
  for (const knife of DKN) {
    kill(knife.m);
  }
  for (const skull of DSKULL.values()) {
    kill(skull);
  }
  for (const cross of DCROSS.values()) {
    kill(cross);
  }
  DKN.length = 0;
  DSKULL.clear();
  DCROSS.clear();
}

// --- Visuals (host and guests) ---
const DAG_VIOLET = 0xb050ff;
const DAG_ORANGE = 0xff8c1a;
const DAG_GREEN = 0x70ff40;
// Smoke explosion left on both ends of a blink.
function smokeBlast(x, z) {
  const SMOKE_COLORS = [0x8a74a8, 0xcfc4dc, 0xf2eef8];
  const CLOUD_COUNT = 30;
  glow(x, 1.1, z, 0xe0b0ff, { size: 3.6, life: 0.22, grow: 0.6, alpha: 0.9 });
  decal('wave', x, z, 2.8, DAG_VIOLET, { from: 0.1, life: 0.45 });
  puff(x, z, 1.6, 0x2a2034, 30);
  dustRing(x, z, 2.6, 0xcfc4dc, 16);
  for (let cloudIndex = 0; cloudIndex < CLOUD_COUNT; cloudIndex++) {
    const angle = (cloudIndex / CLOUD_COUNT) * PI * 2 + rnd(-0.2, 0.2);
    const spread = rnd(0.5, 2.2);
    smoke(x, rnd(0.4, 1.8), z, SMOKE_COLORS[cloudIndex % SMOKE_COLORS.length], {
      size: rnd(1.8, 3),
      alpha: 1,
      life: rnd(0.7, 1.4),
      vx: Math.cos(angle) * spread,
      vy: rnd(0.4, 2),
      vz: Math.sin(angle) * spread,
    });
  }
}
// Effects replayed by guests (see V_ in fx/vfxplay.js).
Object.assign(VX, {
  // Telegraph of the channeled cut: the whole strip on the ground, filling up until it lands; red for arena rivals.
  dagmark(x, z, angle, length, halfWidth, duration, ownerIndex) {
    const caster = PL[ownerIndex];
    const isFoe = !!(ARENA.on && caster && LP && caster !== LP && caster.team !== LP.team);
    const color = isFoe ? 0xff3030 : DAG_VIOLET;
    const width = halfWidth * 2;
    const strip = new THREE.Group();
    // Adds a flat rectangle of the strip, centered at (side, along) in strip space.
    const addRect = (side, along, rectWidth, rectLength, opacity) => {
      const rect = flat(geo('Plane', 1, 1), fx(color, opacity), side, 0, along);
      rect.scale.set(rectWidth, rectLength, 1);
      strip.add(rect);
      return rect;
    };
    addRect(0, length / 2, width, length, 0.25);
    const progressFill = addRect(0, 0, width, 0.001, 0.45);
    for (const side of [-halfWidth, halfWidth]) {
      addRect(side, length / 2, 0.09, length, 0.95);
    }
    for (const along of [0, length]) {
      addRect(0, along, width, 0.09, 0.95);
    }
    strip.position.set(x, 0.12, z);
    strip.rotation.y = angle;
    vobj(strip, duration, (effect) => {
      const progress = Math.max(0.001, Math.min(1, effect.t / duration));
      progressFill.scale.y = length * progress;
      progressFill.position.z = (length * progress) / 2;
    });
  },
  // Blink: smoke explosions at the start and the end, joined by a violet and green trail.
  shadowstep(startX, startZ, endX, endZ) {
    smokeBlast(startX, startZ);
    smokeBlast(endX, endZ);
    for (let stepIndex = 0; stepIndex <= 10; stepIndex++) {
      const progress = stepIndex / 10;
      const x = startX + (endX - startX) * progress;
      const z = startZ + (endZ - startZ) * progress;
      glow(x, 1.1, z, stepIndex % 2 ? DAG_GREEN : DAG_VIOLET, {
        size: 0.9,
        life: 0.15 + progress * 0.2,
        alpha: 0.7,
      });
    }
  },
  // The cut itself: a violet and green streak along the line.
  dagcut(x, z, angle, length) {
    const endX = x + Math.sin(angle) * length;
    const endZ = z + Math.cos(angle) * length;
    bolt(x, 1.2, z, endX, 1.2, endZ, 0xb050ff, { n: 8, jit: 0.05, w: 0.14, life: 0.22 });
    bolt(x, 1.05, z, endX, 1.05, endZ, 0x80ff50, { n: 8, jit: 0.1, w: 0.06, life: 0.3 });
  },
});
// Green and violet skull floating over anyone under the malign blade.
const MSKULL = new THREE.Group();
{
  const VIOLET = 0x9a40e0;
  const GREEN = 0x70ff40;
  const DARK = 0x14081c;
  // Gives a part a glowing material of the given color and returns it.
  const glowing = (part, color) => {
    part.material = MB(color);
    return part;
  };
  MSKULL.add(
    glowing(SP(0.2, 0, 0, 0.02, 0, [1, 0.95, 0.9]), VIOLET),
    glowing(B(0.2, 0.1, 0.16, 0, 0, -0.17, 0.03), GREEN),
    glowing(SP(0.062, 0, 0.075, 0.01, 0.155), DARK),
    glowing(SP(0.062, 0, -0.075, 0.01, 0.155), DARK),
    glowing(SP(0.03, 0, 0.075, 0.01, 0.2), GREEN),
    glowing(SP(0.03, 0, -0.075, 0.01, 0.2), GREEN),
    glowing(CN(0.035, 0.07, 3, 0, 0, -0.065, 0.18).rotateX(PI), DARK)
  );
  for (let toothIndex = -1; toothIndex <= 1; toothIndex++) {
    MSKULL.add(glowing(B(0.022, 0.075, 0.02, 0, toothIndex * 0.05, -0.17, 0.12), DARK));
  }
}
// Fills one gash: a curved sliver, thickest in the middle and pointed at both ends.
function paintGash(context, gash, halfWidth, color) {
  const [startX, startY] = gash.start;
  const [endX, endY] = gash.end;
  const length = Math.hypot(endX - startX, endY - startY);
  const normalX = -(endY - startY) / length;
  const normalY = (endX - startX) / length;
  const middleX = (startX + endX) / 2;
  const middleY = (startY + endY) / 2;
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(startX, startY);
  for (const [side, targetX, targetY] of [
    [1, endX, endY],
    [-1, startX, startY],
  ]) {
    const offset = gash.bend + side * halfWidth;
    context.quadraticCurveTo(middleX + normalX * offset, middleY + normalY * offset, targetX, targetY);
  }
  context.fill();
}
// Cross-shaped cut of the blink mark: two uneven violet gashes, each with a faint thread of another color.
const CROSS_TEX = noMip(
  canvasTex(128, (context, radius) => {
    const gashes = [
      {
        start: [-radius * 0.82, -radius * 0.7], // upper tip
        end: [radius * 0.74, radius * 0.78], // lower tip
        bend: 9, // sideways curve, px
        thread: 'rgba(255,140,26,0.75)', // accent color
      },
      {
        start: [radius * 0.66, -radius * 0.58], // upper tip
        end: [-radius * 0.6, radius * 0.5], // lower tip
        bend: -7, // sideways curve, px
        thread: 'rgba(112,255,64,0.7)', // accent color
      },
    ];
    for (const gash of gashes) {
      context.shadowColor = '#7a20d0';
      context.shadowBlur = 10;
      paintGash(context, gash, 11, 'rgba(110,30,180,0.8)');
      context.shadowBlur = 0;
      paintGash(context, gash, 7, '#a040f0');
      paintGash(context, gash, 3.5, '#e2b8ff');
      paintGash(context, gash, 1, gash.thread);
    }
  })
);
// Builds a see-through cut sprite that is drawn over the body it marks.
function crossSprite() {
  const material = new THREE.SpriteMaterial({
    map: CROSS_TEX,
    transparent: true,
    opacity: 0.65,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(own(material));
  sprite.renderOrder = 8;
  return sprite;
}
// Per-frame visuals: keeps a faintly pulsing cut on the body of every rival that can be blinked to.
function dagCrossTick() {
  const WAIST_HEIGHT = 1;
  const SIZE = 1.4;
  const SPARK_COLORS = [DAG_VIOLET, DAG_VIOLET, DAG_VIOLET, DAG_ORANGE, DAG_GREEN];
  const marked = new Set();
  for (const pl of PL) {
    if (pl.down || pl.gone || !(pl.fxb & FXB.dmk) || stlHidden(pl)) {
      continue;
    }
    let cross = DCROSS.get(pl);
    if (!cross) {
      cross = crossSprite();
      S.add(cross);
      DCROSS.set(pl, cross);
    }
    const size = SIZE * (1 + Math.sin(T * 6) * 0.04);
    cross.position.set(pl.p.x, WAIST_HEIGHT, pl.p.z);
    cross.scale.set(size, size, 1);
    marked.add(pl);
    if (Math.random() < 0.06) {
      const color = SPARK_COLORS[Math.floor(Math.random() * SPARK_COLORS.length)];
      glow(pl.p.x + rnd(-0.4, 0.4), WAIST_HEIGHT + rnd(-0.4, 0.4), pl.p.z + rnd(-0.4, 0.4), color, {
        vy: 0.5,
        size: 0.22,
        life: 0.35,
        alpha: 0.6,
      });
    }
  }
  for (const [pl, cross] of DCROSS) {
    if (!marked.has(pl)) {
      kill(cross);
      DCROSS.delete(pl);
    }
  }
}
// Per-frame visuals: keeps one floating skull over every marked player and enemy and removes stale ones.
function dagFxTick() {
  dagCrossTick();
  const seen = new Set();
  const yaw = Math.atan2(off.x, off.z);
  // Places (creating if needed) the skull for a key at a position, height and scale, with occasional sparks.
  const put = (key, position, height, scale) => {
    let skull = DSKULL.get(key);
    if (!skull) {
      skull = MSKULL.clone();
      S.add(skull);
      DSKULL.set(key, skull);
    }
    skull.position.set(position.x, height + Math.sin(T * 6) * 0.08, position.z);
    skull.rotation.y = yaw;
    skull.scale.setScalar(scale * (1 + Math.sin(T * 9) * 0.06));
    seen.add(key);
    if (Math.random() < 0.12) {
      glow(position.x + rnd(-0.3, 0.3), height - 0.2, position.z + rnd(-0.3, 0.3), Math.random() < 0.5 ? 0x70ff40 : 0xb050ff, {
        vy: 0.8,
        size: 0.3,
        life: 0.45,
      });
    }
  };
  for (const pl of PL) {
    if (!pl.down && !pl.gone && pl.fxb & FXB.mal && !stlHidden(pl)) {
      put(pl, pl.p, 4.1, 1.7);
    }
  }
  for (const e of E) {
    if (!e.dead && !e.pvp && (NET.role == 'guest' ? e.vst | 0 : enemyBits(e)) & 64) {
      put(e, e.g.position, 2.5 * e.t.s + 1, 1.5);
    }
  }
  for (const [key, skull] of DSKULL) {
    if (!seen.has(key)) {
      kill(skull);
      DSKULL.delete(key);
    }
  }
}

// --- Backstab slow visuals (host, solo and guests): a heavy violet mire around the feet of the slowed unit ---
const BACK_SLOW_FADE_IN = 0.15; // seconds
const BACK_SLOW_FADE_OUT = 0.3; // seconds
const BACK_SLOW_PLAYER_RADIUS = 1.35;
const BACK_SLOW_WISP_RATE = 7; // wisps per second
const BACK_SLOW_WISP_COLORS = [0x7a2fc0, 0xb050ff, 0x4a1878];
const BACK_SLOW_VIEWS = new Map(); // slowed player or enemy -> view (see backSlowView)
// Broken ring: uneven arcs with drooping drips, so its slow spin is readable.
const BACK_SLOW_RING_TEX = canvasTex(256, (context, radius) => {
  const arcs = [
    { from: 0.1, to: 1.5, width: 13 }, // angles in radians, width in px
    { from: 2.2, to: 3.4, width: 9 },
    { from: 4.2, to: 5.7, width: 11 },
  ];
  context.strokeStyle = '#fff';
  context.fillStyle = '#fff';
  context.lineCap = 'round';
  context.shadowColor = '#fff';
  context.shadowBlur = 12;
  for (const arc of arcs) {
    context.lineWidth = arc.width;
    context.beginPath();
    context.arc(0, 0, radius * 0.8, arc.from, arc.to);
    context.stroke();
    context.beginPath();
    context.arc(Math.cos(arc.to) * radius * 0.66, Math.sin(arc.to) * radius * 0.66, arc.width * 0.55, 0, PI * 2);
    context.fill();
  }
});
// Creates the ground view of one slowed unit: a dark pool under two rings.
function backSlowView() {
  const group = new THREE.Group();
  const pool = flat(geo('Plane', 2, 2), tintMat(0x3c0c66, TEX.glow), 0, 0, 0);
  const outerRing = flat(geo('Plane', 2, 2), tintMat(0x9a3ce8, BACK_SLOW_RING_TEX), 0, 0.01, 0);
  const innerRing = flat(geo('Plane', 2, 2), tintMat(0xd29cff, BACK_SLOW_RING_TEX), 0, 0.02, 0);
  pool.renderOrder = 1;
  outerRing.renderOrder = 2;
  innerRing.renderOrder = 2;
  group.add(pool, outerRing, innerRing);
  S.add(group);
  return { group, pool, outerRing, innerRing, presence: 0 };
}
// Animates one view: slow counter-spinning rings, a heavy breathing pulse and lazy wisps while the slow runs.
function backSlowAnimate(view, radius, isActive, dt) {
  const breath = Math.sin(T * 2.4);
  const presence = view.presence;
  view.pool.material.opacity = presence * (0.85 + breath * 0.1);
  view.outerRing.material.opacity = presence * (0.8 + breath * 0.15);
  view.innerRing.material.opacity = presence * (0.6 - breath * 0.15);
  const poolSize = radius * (1.25 + breath * 0.06);
  const outerSize = radius * (1.05 + breath * 0.08);
  const innerSize = radius * (0.68 - breath * 0.07);
  view.pool.scale.set(poolSize, poolSize, 1);
  view.outerRing.scale.set(outerSize, outerSize, 1);
  view.innerRing.scale.set(innerSize, innerSize, 1);
  view.outerRing.rotation.z += dt * 0.9;
  view.innerRing.rotation.z -= dt * 0.55;
  if (!isActive || !often(BACK_SLOW_WISP_RATE, dt)) {
    return;
  }
  const angle = rnd(0, PI * 2);
  const distance = radius * rnd(0.35, 0.8);
  const x = view.group.position.x + Math.cos(angle) * distance;
  const z = view.group.position.z + Math.sin(angle) * distance;
  const color = BACK_SLOW_WISP_COLORS[Math.floor(Math.random() * BACK_SLOW_WISP_COLORS.length)];
  smoke(x, 0.2, z, color, { size: rnd(0.45, 0.8), alpha: 0.75 * presence, life: rnd(0.8, 1.2), vy: 0.35 });
  glow(x, 0.15, z, 0xc070ff, { size: 0.28, life: 0.7, vy: 0.45, alpha: 0.7 * presence });
}
// Whether a unit shows as slowed: guests and replays use the synced flag, the host reads the unit itself.
function isBackSlowShown(unit, proxy) {
  if (NET.role == 'guest') {
    return !!unit.backSlowSeen;
  }
  return !!proxy && proxy.backSlowTime > 0;
}
// Slowed units to draw this frame, as a map of unit -> { position, radius }.
function backSlowTargets() {
  const targets = new Map();
  for (const pl of PL) {
    if (pl.down || pl.gone || stlHidden(pl) || !isBackSlowShown(pl, pl.pvpE)) {
      continue;
    }
    targets.set(pl, { position: pl.p, radius: BACK_SLOW_PLAYER_RADIUS });
  }
  for (const enemy of E) {
    if (enemy.dead || enemy.pvp || !isBackSlowShown(enemy, enemy)) {
      continue;
    }
    const radius = Math.max(BACK_SLOW_PLAYER_RADIUS * 0.85, 1.25 * enemy.t.s);
    targets.set(enemy, { position: enemy.g.position, radius });
  }
  return targets;
}
// fxTick hook: keeps one mire under every slowed unit and fades out the finished ones. Takes the frame time.
function backSlowFxTick(dtGame) {
  const dt = dtGame / TS;
  const targets = backSlowTargets();
  for (const unit of targets.keys()) {
    if (!BACK_SLOW_VIEWS.has(unit)) {
      BACK_SLOW_VIEWS.set(unit, backSlowView());
    }
  }
  for (const [unit, view] of BACK_SLOW_VIEWS) {
    const target = targets.get(unit);
    if (target) {
      view.presence = Math.min(1, view.presence + dt / BACK_SLOW_FADE_IN);
      view.radius = target.radius;
      view.group.position.set(target.position.x, 0.11, target.position.z);
    } else {
      view.presence -= dt / BACK_SLOW_FADE_OUT;
    }
    if (view.presence <= 0) {
      kill(view.group);
      BACK_SLOW_VIEWS.delete(unit);
      continue;
    }
    backSlowAnimate(view, view.radius, !!target, dt);
  }
}
// reset hook: removes every mire.
function backSlowReset() {
  for (const view of BACK_SLOW_VIEWS.values()) {
    kill(view.group);
  }
  BACK_SLOW_VIEWS.clear();
}
classHooks({ fxTick: backSlowFxTick, reset: backSlowReset });
defPlayerSync(
  (pl) => (pl.pvpE && pl.pvpE.backSlowTime > 0 ? 1 : 0),
  (pl, isSlowedFlag) => {
    pl.backSlowSeen = isSlowedFlag;
  }
);
defEnemySync(
  (enemy) => (enemy.backSlowTime > 0 ? 1 : 0),
  (enemy, isSlowedFlag) => {
    enemy.backSlowSeen = isSlowedFlag;
  }
);

// Stealth look, applied before each render: see-through for you and allies, hidden (body, bars, name) for enemies.
const GHOSTM = new Map();
// Returns the cached see-through copy of a material.
const ghostOf = (material) => {
  let ghost = GHOSTM.get(material);
  if (!ghost) {
    ghost = material.clone();
    ghost.onBeforeCompile = material.onBeforeCompile;
    ghost.customProgramCacheKey = material.customProgramCacheKey;
    ghost.transparent = true;
    ghost.opacity = material.opacity * 0.35;
    ghost.depthWrite = false;
    GHOSTM.set(material, ghost);
  }
  return ghost;
};
// Swaps every mesh of a player between its solid and see-through materials.
function ghostSet(pl, on) {
  pl.g.traverse((part) => {
    if (!part.isMesh) {
      return;
    }
    const userData = part.userData;
    if (on) {
      if (!userData.solidMat) {
        userData.solidMat = part.material;
        part.material = ghostOf(part.material);
      }
    } else if (userData.solidMat) {
      part.material = userData.solidMat;
      delete userData.solidMat;
    }
  });
  pl.ghosted = on;
}
// War Trance: whole body glows red (Kyuubi-style aura), pulsing. Cloned materials are cached per original.
const REDM = new Map();
const REDC = new THREE.Color(1, 0.28, 0.2);
// Returns the cached red-tinted copy of a material.
const redOf = (material) => {
  let redMaterial = REDM.get(material);
  if (!redMaterial) {
    redMaterial = material.clone();
    redMaterial.onBeforeCompile = material.onBeforeCompile;
    redMaterial.customProgramCacheKey = material.customProgramCacheKey;
    if (redMaterial.color) {
      redMaterial.color.multiply(REDC);
    }
    redMaterial.userData = {};
    REDM.set(material, redMaterial);
  }
  return redMaterial;
};
// Applies or removes the pulsing red glow on a player's whole body.
function tranceTint(pl, on) {
  const selectionRing = pl.g.userData.sel;
  if (on) {
    const pulse = 0.45 + 0.25 * Math.sin(T * 9);
    for (const redMaterial of REDM.values()) {
      if (redMaterial.emissive) {
        redMaterial.emissive.setRGB(0.9 * pulse, 0.06 * pulse, 0.02 * pulse);
      }
    }
  }
  pl.g.traverse((part) => {
    if (!part.isMesh || part === selectionRing || (part.material.transparent && !part.userData.redSrc)) {
      return;
    }
    const userData = part.userData;
    if (on) {
      if (!userData.redSrc) {
        userData.redSrc = part.material;
        part.material = redOf(part.material);
      }
    } else if (userData.redSrc) {
      part.material = userData.redSrc;
      delete userData.redSrc;
    }
  });
  pl.tinted = on;
}
// Applies the stealth (ghost / hidden) and War Trance (red tint) looks to every player before rendering.
function stealthView() {
  if (!LP) {
    return;
  }
  for (const pl of PL) {
    const isStealthed = !pl.down && !pl.gone && state != 'menu' && isStl(pl);
    const isAllied = ally(pl, viewPl());
    const isTranced = !isStealthed && !pl.down && !pl.gone && state != 'menu' && pl.fxb & FXB.trance;
    if (isTranced || pl.tinted) {
      tranceTint(pl, !!isTranced);
    }
    if (isStealthed && isAllied) {
      ghostSet(pl, true);
    } else if (pl.ghosted) {
      ghostSet(pl, false);
    }
    if (isStealthed && !isAllied) {
      pl.hid = 1;
      pl.g.visible = false;
      pl.bar.visible = false;
      for (const hiddenPart of [pl.bsk, pl.irune, pl.rvBar]) {
        if (hiddenPart) {
          hiddenPart.visible = false;
        }
      }
      if (pl.nt) {
        css(pl.nt, 'display', 'none');
      }
    } else if (pl.hid) {
      pl.hid = 0;
      if (!pl.gone) {
        pl.g.visible = true;
        pl.bar.visible = true;
      }
    }
  }
}
classHooks({ end: dagEnd, playerTick: dagTick, lateTick: dagWorldTick, reset: dagReset });
defClass(12, {
  skill: dagSkill,
  pose: [0, 0, 0],
  early: dagEarly,
  // Holding the stab & slash key must not blink on its own.
  noRepeat: (skillIndex) => skillIndex === 2,
  // Lights up the stab & slash button while it can be pressed again to blink.
  glow: (skillIndex) => (skillIndex === 2 && P.mkT > 0 ? '0 0 14px 4px #b050ff' : ''),
  // Blocks stealth (skill 1) while recently damaged; returns true when blocked.
  guard: (skillIndex) => {
    if (skillIndex == 1 && P.noStl > 0) {
      if (P === LP) {
        pop(P.p, lk('passive.you_were_recently_damaged'), '#c9a0ff');
      }
      return true;
    }
  },
});
defDamage({
  // Outgoing damage multiplier: backstab bonus and slow unless the hit is flagged (q) or not from behind.
  out: (A, e, q) => {
    if (q || !backstab(A, e)) {
      return 1;
    }
    backSlowApply(A, e);
    V_('backstab', e.g.position.x, e.g.position.z);
    return 1 + DAGGERS.back.extra;
  },
  // Taking non-DoT damage locks stealth for a while.
  onHurt: (pl, kind) => {
    if (kind != 'dot') {
      pl.noStl = nv(DAGGERS.stealth, 1).sinDamage * TS;
    }
  },
});
// Speed multiplier: stealth speed and the malign blade speed bonus.
defSpeed((pl) => (pl.stl > 0 ? nv(DAGGERS.stealth, 1).vel : 1) * (pl.mvB > 0 ? 1 + nv(DAGGERS.blade, 0).vel : 1));
defStatus({
  fields: { slowD: 0, mal: null },
  holds: ['slowD'],
  // Removes this class's harmful effects from a purged unit.
  purge: (target) => {
    target.mal = null;
  },
  tick: malTick,
  slow: (e) => (e.slowD > 0 ? (e.slowDk ?? DAGGERS.blade.slow) : null),
});
defClass(12, { attack: dagAttack });
// Evil Blade damage line for the tooltip ('' when the blade has no AP scaling); blade is the resolved balance row.
function daggerBladeDamageText(blade, sk) {
  if (!blade.ap) {
    return '';
  }
  return tl('skill.damage', [nr(scaleAdd(blade.ap, 's0') * sk), apTxt(blade.ap * sk, 's0')]);
}
// Skill tooltips: tables arrive already resolved at the skill's level (see tipS2).
defClass(12, {
  tips: ({ DAGGERS, D, sk, f }) => [
    [
      tl('skill.evil_blade'),
      tl('skill.throws_a_blade_in_a_straight', [
        DAGGERS.blade.range,
        nr(DAGGERS.blade.vel * 100),
        nr((1 - DAGGERS.blade.slow) * 100),
        rt(DAGGERS.blade.dur),
        f(100 * DAGGERS.blade.healthMax * sk),
        daggerBladeDamageText(DAGGERS.blade, sk),
        rt(DAGGERS.blade.damageDur),
        nr(DAGGERS.manaBack.missing * 100),
        rt(DAGGERS.manaBack.dur),
      ]),
    ],
    [
      tl('skill.stealth'),
      tl('skill.for_s_you_are_invisible_to', [
        rt(DAGGERS.stealth.dur),
        nr(DAGGERS.stealth.vel * 100),
        f(DAGGERS.stealth.attack),
        f(DAGGERS.stealth.power),
        rt(DAGGERS.stealth.sinDamage),
        f(100 * stealthHealPct()),
        apPt(DAGGERS.stealth.apHeal),
        rt(DAGGERS.stealth.healDur),
        nr(DAGGERS.manaBack.missing * 100),
        rt(DAGGERS.manaBack.dur),
      ]),
    ],
    [
      tl('skill.stab_slash'),
      tl('skill.cuts_in_a_straight_line_after', [
        DAGGERS.slash.range,
        dec(DAGGERS.slash.width * 2),
        rt(DAGGERS.slash.channel),
        nr(D(DAGGERS.slash.damage, DAGGERS.slash.ap) * sk),
        apTxt(DAGGERS.slash.ap * sk),
        rt(DAGGERS.slash.markDur),
        nr(DAGGERS.slash.expiredShare * 100),
      ]),
    ],
  ],
});
defClass(12, {
  basicTip: () => {
    const weapon = WPN[P.w];
    return tl('levelup.cuts_in_a_arc_toward_the', [weapon.arc, weapon.rng]);
  },
});
// Damage type (armor or magic resist) and scaling stat of each damage source.
defClass(12, { damageStyle: DAGGERS_DAMAGE });
defClass(12, { weaponName: 'levelup.dual_daggers' });
defClass(12, { animSet: 'dual' }); // weapon family of the animation clips

// Aim preview: the blade throw and the slash are lines. Returns null for the other skill.
function daggersAimSpec(skillIndex) {
  if (skillIndex === 0) {
    const blade = nv(DAGGERS.blade, 0);
    return { line: blade.range, wide: blade.width * 2, c: 0x80ff50 };
  }
  if (skillIndex === 2) {
    const slash = nv(DAGGERS.slash, 2);
    return { line: slash.range, wide: slash.width * 2, c: 0xb050ff };
  }
  return null;
}

// The second skill's button is greyed out while the player was recently damaged (it cannot be used).
function daggersButtonDimmed(skillIndex) {
  return skillIndex === 1 && P.noStl > 0;
}

defClass(12, {
  mesh: 17,
  offhand: 1,
  anim: { dual: 1 },
  aim: daggersAimSpec,
  dim: daggersButtonDimmed,
});
// Values shown by the Backstab passive tooltip.
function backstabTipArgs() {
  const passive = DAGGERS.back;
  return [
    tipPct(nr(passive.extra * 100)),
    tipNum(dec(backSlowShare() * 100) + '%'),
    apPt(passive.apSlow),
    tipNum(rt(passive.slowDur)),
  ];
}
// Passive slot: ic icon, n name, d() text, st(p) -> {v: counter, f: 0..1 fill} while active, else null.
defClass(12, {
  passive: {
    ic: '🗡️',
    n: tl('passive.backstab'),
    d: () => tl('passive.damage_to_enemies_you_hit_from', backstabTipArgs()),
  },
});
// Buff icons (see buffList): added for any player carrying the state; the first number is the sort order.
defBuffs(27, (L, s, f1) => {
  if (P.stl > 0) {
    L.push({
      id: 'stl',
      ic: '👤',
      n: tl('skill.stealth'),
      v: '',
      t: P.stl,
      T: nv(DAGGERS.stealth, 1).dur * TS,
      c: '#9a70d0',
      tip: tl('buff.stealth_invisible_to_others_and_you', [nr(nv(DAGGERS.stealth, 1).vel * 100), s(P.stl)]),
    });
  }
  if (P.stlH > 0) {
    const healPerSecond = dec(P.stlHr * TS);
    L.push({
      id: 'stlh',
      ic: '💚',
      n: tl('buff.stealth_recovery_name'),
      v: '+' + healPerSecond + '/s',
      t: P.stlH,
      T: nv(DAGGERS.stealth, 1).healDur * TS,
      c: '#4cd964',
      tip: tl('buff.stealth_recovery', [healPerSecond, dec(P.stlHr * P.stlH), s(P.stlH)]),
    });
  }
  if (P.mnT > 0) {
    const manaPerSecond = dec(P.mnR * TS);
    L.push({
      id: 'dagmn',
      ic: '💧',
      n: tl('buff.mana_recovery_name'),
      v: '+' + manaPerSecond + '/s',
      t: P.mnT,
      T: DAGGERS.manaBack.dur * TS,
      c: '#7fb0ff',
      tip: tl('buff.mana_recovery', [manaPerSecond, dec(P.mnR * P.mnT), s(P.mnT)]),
    });
  }
  if (P.ambAtk || P.ambSk) {
    L.push({
      id: 'amb',
      ic: '🗡️',
      n: tl('buff.ambush'),
      v: [
        P.ambAtk ? tl('buff.ambush_attack', [String(nv(DAGGERS.stealth, 1).attack).replace('.', I18N.dec)]) : '',
        P.ambSk ? tl('buff.ambush_power', [String(nv(DAGGERS.stealth, 1).power).replace('.', I18N.dec)]) : '',
      ]
        .filter(Boolean)
        .join(' · '),
      t: null,
      c: '#d060ff',
      tip: tl('buff.ambush_bonus_on_leaving_stealth_spent'),
    });
  }
  if (P.mkT > 0) {
    L.push({
      id: 'dagmk',
      ic: '🎯',
      n: tl('buff.blink_mark'),
      v: '',
      t: P.mkT,
      T: nv(DAGGERS.slash, 2).markDur * TS,
      c: '#b050ff',
      tip: tl('buff.blink_mark_press_again', [s(P.mkT), nr(DAGGERS.slash.expiredShare * 100)]),
    });
  }
  if (P.mvB > 0) {
    L.push({
      id: 'mvb',
      ic: '☠️',
      n: tl('skill.evil_blade'),
      v: '+' + nr(nv(DAGGERS.blade, 0).vel * 100) + '%',
      t: P.mvB,
      T: nv(DAGGERS.blade, 0).dur * TS,
      c: '#80ff50',
      tip: tl('buff.evil_blade_movement_speed_remaining_s', [nr(nv(DAGGERS.blade, 0).vel * 100), s(P.mvB)]),
    });
  }
});
// Debuff icon: malign blade mark.
defDebuff({
  id: 'malign',
  read: (proxy) => (proxy.mal ? [proxy.mal.t, proxy.mal.n] : null),
  view: ([pulses], formatSeconds, timeLeft) => ({
    ic: '🗡️',
    n: tl('debuff.malign_name'),
    v: '×' + pulses,
    c: '#a060d0',
    tip: tl('debuff.malign', [pulses, formatSeconds(timeLeft)]),
  }),
});
// Debuff icon: a rival can blink to this player.
defDebuff({
  id: 'blink_mark',
  read: (proxy, pl) => {
    const owner = PL.find((other) => !other.down && !other.gone && other.mkT > 0 && other.mkTg === pl);
    return owner ? [owner.mkT] : null;
  },
  view: (values, formatSeconds, timeLeft) => ({
    ic: '🎯',
    n: tl('debuff.blink_mark_name'),
    v: '',
    c: '#9a70d0',
    tip: tl('debuff.blink_mark', [formatSeconds(timeLeft)]),
  }),
});
