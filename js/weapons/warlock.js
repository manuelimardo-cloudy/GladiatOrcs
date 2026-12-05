// Warlock grimoire (weapon 14): piercing blood bolt, curse stacks, blood orb, mark detonation and dread leap (fear).
// WARLOCK is in constants/class_stats/warlock.js (times in seconds, x TS when used; "damage" is a list per level for skills).
// Curses live on the target, one entry per warlock: e.cu=[{ow,n,t,nx}]. The blood orb's damage over time is e.bdot.
// Fear is e.fear / e.fearSrc: monsters flee in enemyStep, players (arena) in updPlayer. The Priest's empowered shield uses it too.
// BRB: blood shots in flight. BLOOD_TRAILS: blood trails (host/solo only).
// WARLOCK_VISUALS: per player visuals. CURSE_MARKERS: skulls over targets (everyone).
// Network projectile kinds (wire ids) of the basic bolt and the blood orb.
const BLOOD_BOLT_KIND = 22;
const BLOOD_ORB_KIND = 23;
const BRB = [];
const BLOOD_TRAILS = [];
const WARLOCK_VISUALS = new Map();
const CURSE_MARKERS = new Map();
// Blood clots dropped by detonated targets.
// BLOOD_CLOTS: simulation (host/solo). CLOT_VIEWS: meshes (everyone, created and removed by effects).
const BLOOD_CLOTS = [];
const CLOT_VIEWS = new Map();
const CLOT_HOP_SECONDS = 0.55; // seconds a clot hops out of the corpse
const CLOT_BOUNCE_SECONDS = 0.28; // seconds of its landing bounce
const CLOT_SCALE = 1.6; // clot mesh scale
const MARK_STACKS_SHIFT = 128; // the snapshot state packs the speed stacks above the leap/channel code
let lastClotId = 0;
// Why a clot disappeared (the `how` argument of endBloodClot / wlkblobend).
const CLOT_EXPIRED = 0;
const CLOT_PICKED_UP = 1; // collected by its warlock
const CLOT_STOMPED = 2; // destroyed by an enemy orc
// Heals the warlock (scaled in the arena like every heal); returns the amount healed.
function warlockHeal(player, amount, source) {
  if (player.down || player.gone) {
    return 0;
  }
  return tmHeal(player, amount, source, player);
}
const BLOOD = 0xc01020;
const BLOOD_LIGHT = 0xff4050;
const BLOOD_DARK = 0x5a0410;
const VIOLET = 0x3a1250;

// Skill damage ("damage" already at the skill's level) plus the scaling stat of source, for the acting player.
const warlockSkillDamage = (base, ratio, source) => (base + scaleAdd(ratio, source)) * skillDmgMult();
// Total damage of one curse stack applied by player.
const warlockCurseDamage = (player = P) => WARLOCK.curse.damage + scaleAdd(WARLOCK.curse.ap, 'p', player);
// A rival dashing, invulnerable or frozen by the countdown isn't hit by anything.
function wlkDodged(target) {
  if (!target.pvp || !target.pl) {
    return false;
  }
  const rival = target.pl;
  const isUntouchable = rival.dash > 0 || rival.inv > 0 || rival.cube > 0;
  return isUntouchable || ARENA.frz > 0;
}

// --- Passive: warlock's curse ---
// Adds curse stacks from the acting player P to a target (capped), refreshing the duration.
function curseAdd(target, stacks = 1) {
  if (target.dead || target.t.crate || wlkDodged(target)) {
    return;
  }
  const curseRow = WARLOCK.curse;
  if (!target.cu) {
    target.cu = [];
  }
  let curse = target.cu.find((entry) => entry.ow === P);
  if (!curse) {
    curse = { ow: P, n: 0, t: 0, nx: curseRow.tick * TS };
    target.cu.push(curse);
  }
  curse.n = Math.min(curseRow.max, curse.n + stacks);
  curse.t = curseRow.dur * TS;
}
// Curse stacks that a given warlock has on a target (0 if none).
function curseOf(target, warlock) {
  const curse = target.cu && target.cu.find((entry) => entry.ow === warlock);
  if (!curse) {
    return 0;
  }
  return curse.n;
}
// Highest curse stack count on a target from any warlock (0 if none).
function curseMax(target) {
  if (!target.cu) {
    return 0;
  }
  return target.cu.reduce((highest, curse) => Math.max(highest, curse.n), 0);
}
// Curse stacks of this warlock active on living enemies that count towards its movement speed (capped).
function warlockSpeedStacks(player) {
  if (player.w !== classWire('warlock')) {
    return 0;
  }
  // Guests don't simulate curses: the count arrives in the snapshot.
  if (NET.role == 'guest') {
    return Math.floor((player.wlkSt | 0) / MARK_STACKS_SHIFT);
  }
  let stacks = 0;
  for (const target of E) {
    const isGone = target.dead || (target.pvp && (target.pl.down || target.pl.gone));
    if (!isGone) {
      stacks += curseOf(target, player);
    }
  }
  return Math.min(WARLOCK.markSpeed.maxStacks, stacks);
}
// Movement speed bonus (0.06 = +6%) the warlock gets from the given number of stacks.
const warlockSpeedBonus = (stacks) => stacks * WARLOCK.markSpeed.perStack;
// Progress (1..15) of a detonation being channelled on e, 0 if none (or if the channel was cancelled).
function wlkDetK(target) {
  const detonation = target.det;
  if (!detonation || detonation.ow.chan !== detonation) {
    return 0;
  }
  const progress = Math.max(0, Math.min(1, 1 - detonation.t / detonation.dur));
  return 1 + Math.floor(14 * progress);
}
// Per target, per frame (enemyStep / arenaTick): fear and trail slow timers, orb damage and curse ticks.
function warlockStatusTick(target, dt) {
  if (target.slowW > 0) {
    target.slowW -= dt;
  }
  if (target.pvp) {
    if (target._fear > 0) {
      target._fear = Math.max(0, target._fear - dt);
    }
  } else if (target.fear > 0) {
    target.fear -= dt;
  }
  if (target.bdot && target.bdot.length) {
    for (const orbDot of target.bdot) {
      orbDot.t -= dt;
      while (orbDot.t <= 1e-6 && orbDot.n > 0) {
        orbDot.n--;
        orbDot.t += orbDot.iv;
        withPS(orbDot.ow, 's0', () => hurt(target, orbDot.per, true));
        if (!target.pvp && target.dead) {
          return;
        }
      }
    }
    target.bdot = target.bdot.filter((orbDot) => orbDot.n > 0);
  }
  if (!target.cu || !target.cu.length) {
    return;
  }
  const curseRow = WARLOCK.curse;
  for (const curse of target.cu) {
    curse.t -= dt;
    curse.nx -= dt;
    // Marks being detonated don't run out before the channel ends.
    if (wlkDetK(target) && target.det.ow === curse.ow) {
      curse.t = Math.max(curse.t, curseRow.tick * TS);
    }
    if (curse.nx <= 1e-6) {
      curse.nx += curseRow.tick * TS;
      const ownerDamage = warlockCurseDamage(curse.ow);
      const tickDamage = ((ownerDamage * curseRow.tick) / curseRow.dur) * curse.n;
      withPS(curse.ow, 'p', () => hurt(target, tickDamage, true));
      if (!target.pvp && target.dead) {
        return;
      }
    }
  }
  target.cu = target.cu.filter((curse) => curse.t > 1e-6);
}

// --- Blood shots: both pierce every enemy but stop at walls and pillars ---
// Builds the mesh of a blood shot at (x, y, z): the big blood orb or the small basic bolt.
function bloodMesh(x, y, z, isBloodOrb) {
  const group = new THREE.Group();
  const radius = isBloodOrb ? 0.72 : 0.2;
  const coreColor = isBloodOrb ? 0x8a0612 : BLOOD;
  const clotCount = isBloodOrb ? 7 : 3;
  const dropletCount = isBloodOrb ? 9 : 3;
  group.add(
    mesh(geo('Sphere', radius, 10, 8), 0, 0, 0, 0, MB(coreColor)),
    mesh(geo('Sphere', radius * 0.55, 8, 6), 0, radius * 0.3, radius * 0.35, radius * 0.4, MB(BLOOD_LIGHT))
  );
  for (let clotIndex = 0; clotIndex < clotCount; clotIndex++) {
    const angle = clotIndex * 2.4;
    group.add(
      mesh(
        geo('Sphere', radius * (0.38 - clotIndex * 0.03), 6, 5),
        0,
        Math.cos(angle) * radius * 0.8,
        Math.sin(angle * 1.7) * radius * 0.6,
        Math.sin(angle) * radius * 0.8 - radius * 0.4,
        MB(clotIndex % 2 ? BLOOD : BLOOD_DARK)
      )
    );
  }
  // Translucent liquid shell, glowing halo and droplets orbiting the core (spun by bloodShotFx).
  // Shared materials: guests drop shot meshes without disposing them.
  const veil = (veilRadius, color, opacity) =>
    mesh(
      geo('Sphere', veilRadius, 14, 10),
      0,
      0,
      0,
      0,
      memo(
        'veil' + color + '_' + opacity,
        () => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false })
      )
    );
  group.add(veil(radius * 1.3, 0xc01020, 0.35), veil(radius * 1.7, 0xff2030, 0.13));
  const orbit = new THREE.Group();
  orbit.name = 'orbit';
  for (let dropletIndex = 0; dropletIndex < dropletCount; dropletIndex++) {
    const angle = (dropletIndex / dropletCount) * PI * 2;
    orbit.add(
      mesh(
        geo('Sphere', radius * (0.12 + (dropletIndex % 3) * 0.05), 6, 5),
        Math.cos(angle) * radius * 1.45,
        Math.sin(angle * 2) * radius * 0.5,
        Math.sin(angle) * radius * 1.45,
        0,
        MB(dropletIndex % 2 ? BLOOD_LIGHT : BLOOD)
      )
    );
  }
  group.add(orbit);
  group.position.set(x, y, z);
  return group;
}
// Fires a warlock projectile from the player: the blood orb (skill) or the basic bolt, with the given damage.
function fireWarlockBolt(isBloodOrb, damage) {
  const balanceRow = isBloodOrb ? nv(WARLOCK.ball, 0) : WARLOCK.orb;
  const facingAngle = P.g.rotation.y;
  const mesh = bloodMesh(P.p.x, 1.4, P.p.z, isBloodOrb);
  mesh.rotation.y = facingAngle;
  S.add(mesh);
  BRB.push({
    m: mesh,
    k: isBloodOrb ? BLOOD_ORB_KIND : BLOOD_BOLT_KIND,
    v: V(Math.sin(facingAngle) * balanceRow.vel, 0, Math.cos(facingAngle) * balanceRow.vel),
    life: balanceRow.range / balanceRow.vel,
    r: balanceRow.radius, // hit radius
    big: isBloodOrb, // blood orb (skill) instead of the basic bolt
    d: damage, // damage
    c: balanceRow, // balance table row
    h: new Set(), // targets already hit
    ow: P, // owner
    src: isBloodOrb ? 's0' : 'b', // damage source tag
    tx: mesh.position.x, // where the last trail stretch ended
    tz: mesh.position.z,
  });
}
// Stretch of blood on the floor. It always slows; it only curses (once per target) when given a "hit" set.
// caps: which rounded ends the area indicator draws (1 = start, 2 = end, 3 = both).
function spawnBloodTrail(startX, startZ, endX, endZ, hitSet, caps) {
  const leapRow = nv(WARLOCK.jump, 2);
  BLOOD_TRAILS.push({ x0: startX, z0: startZ, x1: endX, z1: endZ, t: leapRow.trailDur * TS, c: leapRow, hit: hitSet, ow: P });
  V_('wlktrail', startX, startZ, endX, endZ, leapRow.trailDur, caps, leapRow.trailWidth);
}
// Basic attack hook: throws the blood bolt and lights the grimoire.
function warlockAttack() {
  fireWarlockBolt(false, atkDmg());
  V_('wlklit', pid(), 0.35);
  SFX.wlkshot();
}
// A blood shot hit a target: the orb applies its damage over time and curse, the bolt hits and curses once.
function warlockShotHit(shot, target) {
  const position = target.g.position;
  V_('wlkhit', position.x, position.z, shot.big);
  if (shot.big) {
    dropBloodClot(position.x, position.z);
    const orbRow = shot.c;
    const pulseInterval = (orbRow.dur * TS) / orbRow.pulses;
    if (!target.bdot) {
      target.bdot = [];
    }
    target.bdot.push({ n: orbRow.pulses, iv: pulseInterval, t: pulseInterval, per: shot.d / orbRow.pulses, ow: shot.ow });
    curseAdd(target, orbRow.charges);
    return;
  }
  curseAdd(target, 1);
  basicHurt(target, shot.d * rnd(0.9, 1.1));
}

// --- Skills ---
// Living enemies carrying at least one curse from the given warlock.
const warlockMarkedTargets = (warlock) => E.filter((enemy) => !enemy.dead && curseOf(enemy, warlock) > 0);
// Skill hook: 0 = blood ball, 1 = detonate marks (starts the channel), 2 = dread leap.
function warlockSkill(skillIndex) {
  if (skillIndex == 0) {
    const ballRow = nv(WARLOCK.ball, 0);
    fireWarlockBolt(true, warlockSkillDamage(ballRow.damage, ballRow.ap, 's0'));
    return;
  }
  if (skillIndex == 1) {
    const detonateRow = nv(WARLOCK.detonate, 1);
    const channelTime = detonateRow.channel * TS;
    const channel = {
      k: 'deton',
      t: channelTime,
      dur: channelTime,
      ow: P,
      list: warlockMarkedTargets(P),
      extra: detonateRow.extra,
      d: warlockSkillDamage(detonateRow.damage, detonateRow.ap, 's1'),
    };
    for (const target of channel.list) {
      target.det = channel;
    }
    P.chan = channel;
    P.dest = null;
    pop(P.p, lk('float.channeling'), '#ff5060');
    return;
  }
  const leapRow = nv(WARLOCK.jump, 2);
  const facingAngle = P.g.rotation.y;
  P.wj = {
    sx: Math.sin(facingAngle),
    sz: Math.cos(facingAngle),
    left: leapRow.dist,
    x0: P.p.x,
    z0: P.p.z,
    d: warlockSkillDamage(leapRow.damage, leapRow.ap, 's2'),
  };
  P.dest = null;
  P.dash = 0;
  V_('wlklit', pid(), 0.6);
}

// Detonation channel (called from chanTick). Dashing and leaping don't cancel it; falling or being feared does.
function detonTick(dt) {
  const channel = P.chan;
  channel.t -= dt;
  P.cast = { k: 'raise', t: Math.max(channel.dur * 0.5, channel.t), d: channel.dur };
  if (channel.t > 0) {
    return;
  }
  P.chan = null;
  P.cast = null;
  let anyDetonated = false;
  let totalDamage = 0;
  for (const target of channel.list) {
    if (target.det === channel) {
      target.det = null;
    }
    const stacks = curseOf(target, P);
    // Dodged: the marks stay on the target.
    if (!stacks || target.dead || wlkDodged(target)) {
      continue;
    }
    const position = target.g.position;
    const damage = channel.d * (1 + channel.extra * (stacks - 1));
    V_('wlkdet', position.x, position.z, stacks);
    target.cu = target.cu.filter((curse) => curse.ow !== P);
    anyDetonated = true;
    totalDamage += damage;
    hurt(target, damage);
    for (let clotIndex = 0; clotIndex < stacks; clotIndex++) {
      dropBloodClot(position.x, position.z);
    }
  }
  // Part of the damage dealt by the explosion heals the warlock.
  if (totalDamage > 0) {
    warlockHeal(P, totalDamage * WARLOCK.healMark, 's1');
  }
  if (anyDetonated) {
    SFX.wlkboom();
  }
}

// --- Blood clots: each detonated target leaves one; the warlock heals over time by picking it up, an enemy orc destroys it ---
// Drops a clot that hops out from (originX, originZ) to a random spot around it; owner is the acting player P.
function dropBloodClot(originX, originZ) {
  const clotRow = WARLOCK.clot;
  const id = ++lastClotId;
  const angle = rnd(0, PI * 2);
  const distance = rnd(clotRow.scatterMin, clotRow.scatterMax);
  const landing = clotLandingSpot(originX + Math.cos(angle) * distance, originZ + Math.sin(angle) * distance);
  BLOOD_CLOTS.push({ id, x: landing.x, z: landing.z, t: clotRow.dur * TS, ow: P });
  V_('wlkblob', id, landing.x, landing.z, originX, originZ);
}
// Moves a landing point (x, z) out of walls and obstacles and back inside the map; returns the corrected {x, z}.
function clotLandingSpot(x, z) {
  const spot = { x, z };
  pushOut(nWL(spot.x, spot.z), spot, 0.45);
  pushOut(nOB(spot.x, spot.z), spot, 0.45);
  if (state == 'shop') {
    return spot;
  }
  const limit = ARENA.on ? ARENA.R - PCR : AR - 1;
  const distanceFromCenter = Math.hypot(spot.x, spot.z);
  if (distanceFromCenter > limit) {
    spot.x *= limit / distanceFromCenter;
    spot.z *= limit / distanceFromCenter;
  }
  return spot;
}
// Removes clot number clotIndex; how is one of the CLOT_* end reasons.
function endBloodClot(clotIndex, how) {
  const clot = BLOOD_CLOTS[clotIndex];
  BLOOD_CLOTS.splice(clotIndex, 1);
  V_('wlkblobend', clot.id, clot.x, clot.z, how);
}
// Arena: whether a rival orc is standing on a clot. One still flying out of the corpse can't be stepped on.
function isClotStomped(clot) {
  const clotRow = WARLOCK.clot;
  if (!ARENA.on) {
    return false;
  }
  const isStillHopping = clotRow.dur * TS - clot.t < CLOT_HOP_SECONDS * TS;
  if (isStillHopping) {
    return false;
  }
  return PL.some((rival) => {
    if (rival.down || rival.gone || rival === clot.ow || rival.team === clot.ow.team) {
      return false;
    }
    return Math.hypot(rival.p.x - clot.x, rival.p.z - clot.z) < clotRow.stompRadius + PCR;
  });
}
// Host/solo: lifetime, pick-up by the warlock that dropped it, and the heal over time that follows.
function bloodClotTick(dt) {
  const clotRow = WARLOCK.clot;
  for (let clotIndex = BLOOD_CLOTS.length - 1; clotIndex >= 0; clotIndex--) {
    const clot = BLOOD_CLOTS[clotIndex];
    const owner = clot.ow;
    clot.t -= dt;
    if (clot.t <= 0) {
      endBloodClot(clotIndex, CLOT_EXPIRED);
      continue;
    }
    const ownerIsActive = !owner.down && !owner.gone && PL.includes(owner);
    const ownerIsOnClot = Math.hypot(owner.p.x - clot.x, owner.p.z - clot.z) < clotRow.radius + PCR;
    if (ownerIsActive && ownerIsOnClot) {
      if (!owner.bhl) {
        owner.bhl = [];
      }
      owner.bhl.push({ t: clotRow.healDur * TS, rate: (owner.max * clotRow.health) / (clotRow.healDur * TS) });
      endBloodClot(clotIndex, CLOT_PICKED_UP);
      continue;
    }
    if (isClotStomped(clot)) {
      endBloodClot(clotIndex, CLOT_STOMPED);
    }
  }
  for (const player of PL) {
    if (!player.bhl || !player.bhl.length) {
      continue;
    }
    for (const healing of player.bhl) {
      const healTime = Math.min(dt, healing.t);
      healing.t -= dt;
      warlockHeal(player, healing.rate * healTime, 'p');
    }
    player.bhl = player.bhl.filter((healing) => healing.t > 0);
  }
}

// Dread leap: fast charge that bursts on the first enemy or wall, or just stops at full range.
function wlkLeapTick(dt) {
  const leap = P.wj;
  const leapRow = nv(WARLOCK.jump, 2);
  const position = P.p;
  const stepLength = Math.min(leap.left, CHARACTER.speed * leapRow.vel * dt);
  const subSteps = Math.max(1, Math.ceil(stepLength / 0.25));
  let hasHit = false;
  for (let subStep = 0; subStep < subSteps && !hasHit; subStep++) {
    position.x += (leap.sx * stepLength) / subSteps;
    position.z += (leap.sz * stepLength) / subSteps;
    hasHit = E.some((enemy) => {
      if (enemy.dead || enemy.t.crate || wlkDodged(enemy)) {
        return false;
      }
      const distance = Math.hypot(position.x - enemy.g.position.x, position.z - enemy.g.position.z);
      return distance < enemy.cr + PCR + 0.15;
    });
    const pushed = { x: position.x, z: position.z };
    pushOut(nWL(pushed.x, pushed.z), pushed, 0.45);
    pushOut(nOB(pushed.x, pushed.z), pushed, 0.45);
    if (Math.hypot(pushed.x - position.x, pushed.z - position.z) > 0.02) {
      position.x = pushed.x;
      position.z = pushed.z;
      hasHit = true;
    }
    if (state != 'shop') {
      const limit = ARENA.on ? ARENA.R - PCR : AR - 1;
      const distanceFromCenter = Math.hypot(position.x, position.z);
      if (distanceFromCenter > limit) {
        position.x *= limit / distanceFromCenter;
        position.z *= limit / distanceFromCenter;
        hasHit = true;
      }
    }
  }
  leap.left -= stepLength;
  if (hasHit) {
    warlockLeapBlast(leap.d);
  }
  if (hasHit || leap.left <= 1e-6) {
    landWarlockLeap();
  }
}
// Ends the leap and paints the blood trail along the whole path.
function landWarlockLeap() {
  const leap = P.wj;
  const { x, z } = P.p;
  P.wj = null;
  spawnBloodTrail(leap.x0, leap.z0, x, z, new Set(), 3);
}
// Leap impact: damages, curses and frightens everything in the radius, and drops two clots on each.
function warlockLeapBlast(damage) {
  const leapRow = nv(WARLOCK.jump, 2);
  const { x, z } = P.p;
  V_('wlkblast', x, z, leapRow.radius);
  SFX.wlkblast();
  eachE(
    x,
    z,
    leapRow.radius,
    (target) => {
      if (wlkDodged(target)) {
        return;
      }
      curseAdd(target, leapRow.charges);
      hurt(target, damage);
      if (!target.dead) {
        fearApply(target, P, leapRow.fear);
      }
      const position = target.g.position;
      dropBloodClot(position.x, position.z);
      dropBloodClot(position.x, position.z);
    },
    true
  );
}

// --- Fear ---
// Whether a player is currently feared (arena only: the fear lives on its enemy-side entity).
function feared(player) {
  return !!(player && player.pvpE && player.pvpE._fear > 0);
}
// Frightens a target for secs seconds, fleeing from src at the given speed factor, and interrupts what it was doing.
function fearApply(target, source, secs, speedFactor) {
  if (target.dead || target.t.crate) {
    return;
  }
  target.fear = Math.max(target.fear || 0, secs * TS);
  target.fearSrc = source;
  target.fearK = speedFactor ?? nv(WARLOCK.jump, 2, source).fearVel;
  const position = target.g.position;
  V_('wlkfear', position.x, position.z);
  SFX.wlkfear();
  pop(position, lk('float.fear'), '#c070ff');
  // Whatever the target was doing is interrupted.
  if (target.pvp) {
    withP(target.pl, () => {
      P.chan = null;
      P.cast = null;
      P.chg = null;
      P.rg = null;
      P.flur = null;
      P.bash = null;
      P.wh = null;
      P.wj = null;
      P.spin = 0;
      P.dash = 0;
      P.dest = null;
      P.aimT = 0;
    });
    return;
  }
  target.ap = 0;
  target.apT = null;
  if (target.ls == 1) {
    endLeap(target, NPC_ABILITIES.slimeJump.cooldownInterrupted * TS);
  }
  if (target.ws) {
    if (target.t.mino) {
      minoEnd(target);
    } else {
      cancelW(target);
      target.wc = TS;
    }
  }
}
// A feared monster runs from the source of the fear, slowed. Returns whether it moved.
function wlkFlee(monster, dt) {
  const position = monster.g.position;
  const source = monster.fearSrc.p;
  const awayX = position.x - source.x;
  const awayZ = position.z - source.z;
  const awayLength = Math.hypot(awayX, awayZ) || 0.01;
  const direction = steer(monster, awayX / awayLength, awayZ / awayLength);
  const rootFactor = monster.root > 0 ? 0 : 1;
  const stepLength = monster.t.sp * monster.fearK * rootFactor * dt;
  monster.g.rotation.y = Math.atan2(direction.x, direction.z);
  return stepLength > 0 && tryMove(monster, position, monster.cr, direction.x * stepLength, direction.z * stepLength);
}

// Clears the warlock's per-player state (class end hook).
function warlockEnd(player) {
  player.wj = null;
  player.bhl = null;
}

// Host/solo simulation: clots, blood shots and trails.
function warlockTick(dt) {
  bloodClotTick(dt);
  for (let shotIndex = BRB.length - 1; shotIndex >= 0; shotIndex--) {
    const shot = BRB[shotIndex];
    withPS(shot.ow, shot.src, () => {
      const position = shot.m.position;
      const stepTime = Math.min(dt, Math.max(0, shot.life));
      const subSteps = Math.max(1, Math.ceil((shot.v.length() * stepTime) / 0.4));
      let hitWall = false;
      for (let subStep = 0; subStep < subSteps && !hitWall; subStep++) {
        position.addScaledVector(shot.v, stepTime / subSteps);
        hitWall = inGround(position);
        for (const target of E) {
          if (target.dead || shot.h.has(target) || wlkDodged(target)) {
            continue;
          }
          const distance = Math.hypot(position.x - target.g.position.x, position.z - target.g.position.z);
          if (distance < shot.r + target.cr) {
            shot.h.add(target);
            warlockShotHit(shot, target);
          }
        }
      }
      shot.life -= dt;
      const isEnding = hitWall || shot.life <= 0;
      // The blood orb paints a slow-only trail (same look as the leap's) in short stretches as it advances.
      const hasAdvancedEnough = Math.hypot(position.x - shot.tx, position.z - shot.tz) >= 1.6;
      if (shot.big && (isEnding || hasAdvancedEnough)) {
        const startCap = shot.joined ? 0 : 1;
        const endCap = isEnding ? 2 : 0;
        spawnBloodTrail(shot.tx, shot.tz, position.x, position.z, null, startCap | endCap);
        shot.tx = position.x;
        shot.tz = position.z;
        shot.joined = true;
      }
      if (isEnding) {
        kill(shot.m);
        BRB.splice(shotIndex, 1);
      }
    });
  }
  for (let trailIndex = BLOOD_TRAILS.length - 1; trailIndex >= 0; trailIndex--) {
    const trail = BLOOD_TRAILS[trailIndex];
    const leapRow = trail.c;
    withPS(trail.ow, 's2', () => {
      const trailDx = trail.x1 - trail.x0;
      const trailDz = trail.z1 - trail.z0;
      const trailLengthSq = trailDx * trailDx + trailDz * trailDz || 1;
      for (const target of E) {
        if (target.dead || target.t.crate || wlkDodged(target)) {
          continue;
        }
        const targetX = target.g.position.x;
        const targetZ = target.g.position.z;
        const alongTrail = ((targetX - trail.x0) * trailDx + (targetZ - trail.z0) * trailDz) / trailLengthSq;
        const clamped = Math.max(0, Math.min(1, alongTrail));
        const distance = Math.hypot(targetX - trail.x0 - trailDx * clamped, targetZ - trail.z0 - trailDz * clamped);
        if (distance > leapRow.trailWidth + target.cr) {
          continue;
        }
        target.slowW = leapRow.trailSlowDur * TS;
        target.slowWk = leapRow.trailSlow;
        // One curse stack per target and trail; the slow is refreshed while it stays on the blood.
        if (trail.hit && !trail.hit.has(target)) {
          trail.hit.add(target);
          curseAdd(target, leapRow.trailCharges);
        }
      }
    });
    trail.t -= dt;
    if (trail.t <= 0) {
      BLOOD_TRAILS.splice(trailIndex, 1);
    }
  }
}
// Arena/wave reset: removes every blood shot, skull and clot and the pending heals.
function warlockReset() {
  for (const shot of BRB) {
    kill(shot.m);
  }
  for (const skullMesh of CURSE_MARKERS.values()) {
    kill(skullMesh);
  }
  for (const clotView of CLOT_VIEWS.values()) {
    kill(clotView.m);
  }
  BRB.length = 0;
  BLOOD_TRAILS.length = 0;
  BLOOD_CLOTS.length = 0;
  CURSE_MARKERS.clear();
  CLOT_VIEWS.clear();
  for (const player of PL) {
    player.bhl = null;
  }
}

// --- Visuals (host and guests) ---
// What travels in the snapshot for each warlock: the speed stacks packed over the action code.
function wlkStateOf(player) {
  return warlockSpeedStacks(player) * MARK_STACKS_SHIFT + warlockActionCode(player);
}
// Action code: 100 while leaping, 1..99 channel progress, else 0.
function warlockActionCode(player) {
  if (player.wj) {
    return 100;
  }
  const channel = player.chan;
  if (!channel || channel.k != 'deton') {
    return 0;
  }
  const progress = Math.max(0, Math.min(1, 1 - channel.t / channel.dur));
  return 1 + Math.floor(98 * progress);
}
// Swaps a mesh's material for an unlit one of the same colour; returns the mesh.
function toUnlitMaterial(partMesh) {
  partMesh.material = MB(partMesh.material.color.getHex());
  return partMesh;
}
// Red skull orbiting a cursed target, one per stack.
const CURSE_SKULL_MODEL = new THREE.Group();
{
  const skullRed = 0xe01828;
  const skullDark = 0x1a0206;
  CURSE_SKULL_MODEL.add(
    toUnlitMaterial(SP(0.17, skullRed, 0, 0.02, 0, [1, 0.95, 0.95])),
    toUnlitMaterial(B(0.17, 0.09, 0.13, skullRed, 0, -0.14, 0.04)),
    toUnlitMaterial(SP(0.052, skullDark, 0.065, 0.01, 0.135)),
    toUnlitMaterial(SP(0.052, skullDark, -0.065, 0.01, 0.135)),
    toUnlitMaterial(CN(0.028, 0.06, 3, skullDark, 0, -0.06, 0.16).rotateX(PI))
  );
  for (let toothIndex = -1; toothIndex <= 1; toothIndex++) {
    CURSE_SKULL_MODEL.add(toUnlitMaterial(B(0.016, 0.06, 0.02, skullDark, toothIndex * 0.045, -0.15, 0.11)));
  }
  bake(CURSE_SKULL_MODEL, 'bruSkull');
}
// Big skull of the detonation: its jaw starts wide open and closes while the warlock channels.
const DETONATION_SKULL_MODEL = new THREE.Group();
{
  const skullRed = 0xe0121e;
  const skullLight = 0xff5a50;
  const skullDark = 0x120104;
  const jaw = new THREE.Group();
  jaw.name = 'jaw';
  jaw.userData.bone = 1;
  jaw.position.set(0, -0.28, 0);
  DETONATION_SKULL_MODEL.add(
    toUnlitMaterial(SP(0.55, skullRed, 0, 0.2, 0, [1.05, 0.95, 0.95])),
    toUnlitMaterial(B(0.62, 0.24, 0.42, skullRed, 0, -0.14, 0.18)),
    toUnlitMaterial(SP(0.17, skullDark, 0.21, 0.14, 0.43)),
    toUnlitMaterial(SP(0.17, skullDark, -0.21, 0.14, 0.43)),
    toUnlitMaterial(SP(0.06, skullLight, 0.21, 0.14, 0.58)),
    toUnlitMaterial(SP(0.06, skullLight, -0.21, 0.14, 0.58)),
    toUnlitMaterial(CN(0.09, 0.17, 3, skullDark, 0, -0.07, 0.52).rotateX(PI))
  );
  for (let toothIndex = -2; toothIndex <= 2; toothIndex++) {
    DETONATION_SKULL_MODEL.add(toUnlitMaterial(CN(0.045, 0.17, 4, 0xffe0d0, toothIndex * 0.12, -0.31, 0.35).rotateX(PI)));
    jaw.add(toUnlitMaterial(CN(0.045, 0.17, 4, 0xffe0d0, toothIndex * 0.12, 0.06, 0.35)));
  }
  jaw.add(
    toUnlitMaterial(B(0.6, 0.15, 0.45, 0xa80c18, 0, -0.08, 0.15)),
    toUnlitMaterial(B(0.34, 0.1, 0.2, 0xa80c18, 0, -0.17, 0.28))
  );
  DETONATION_SKULL_MODEL.add(jaw);
  bake(DETONATION_SKULL_MODEL, 'bruBig');
  // Drawn over the target's body (no depth test) so the moment to dodge is always readable.
  const overlayMaterials = new Map();
  DETONATION_SKULL_MODEL.traverse((part) => {
    if (!part.isMesh) {
      return;
    }
    let overlayMaterial = overlayMaterials.get(part.material);
    if (!overlayMaterial) {
      overlayMaterial = part.material.clone();
      overlayMaterial.depthTest = false;
      overlayMaterials.set(part.material, overlayMaterial);
    }
    part.material = overlayMaterial;
    part.renderOrder = 15;
  });
}
// Blood clot on the floor: dark wet blob with a bright core and droplets.
const CLOT_MODEL = new THREE.Group();
{
  CLOT_MODEL.add(
    toUnlitMaterial(SP(0.34, 0x9a0a1a, 0, 0.22, 0, [1.15, 0.7, 1.15])),
    toUnlitMaterial(SP(0.18, 0xff4050, 0.06, 0.34, 0.08, [1, 0.8, 1])),
    toUnlitMaterial(SP(0.1, 0xffb0b8, 0.12, 0.42, 0.12)),
    toUnlitMaterial(SP(0.12, 0x6a0612, 0.4, 0.08, 0.1, [1, 0.6, 1])),
    toUnlitMaterial(SP(0.09, 0x6a0612, -0.34, 0.07, -0.18, [1, 0.6, 1])),
    toUnlitMaterial(SP(0.07, 0xc01020, 0.1, 0.06, -0.4, [1, 0.6, 1]))
  );
  bake(CLOT_MODEL, 'bruBlob');
}
const TAT_DIM = new THREE.Color(0x6a1038);
const TAT_HOT = new THREE.Color(0xff3050);
// Body turns redder with glowAmount (0..1); cloned materials are per player so only that warlock glows.
function tintWarlockBody(player, view, glowAmount) {
  if (!glowAmount && !view.tinted) {
    return;
  }
  if (!view.mats) {
    view.mats = new Map();
  }
  player.g.traverse((part) => {
    if (!part.isMesh || part === player.g.userData.sel || part.userData.tat || part.material.transparent) {
      return;
    }
    const userData = part.userData;
    if (glowAmount) {
      if (!userData.wlkSrc) {
        userData.wlkSrc = part.material;
        let tintedMaterial = view.mats.get(part.material);
        if (!tintedMaterial) {
          tintedMaterial = part.material.clone();
          tintedMaterial.onBeforeCompile = part.material.onBeforeCompile;
          tintedMaterial.customProgramCacheKey = part.material.customProgramCacheKey;
          tintedMaterial.userData = { base: tintedMaterial.color.clone() };
          view.mats.set(part.material, tintedMaterial);
        }
        part.material = tintedMaterial;
      }
    } else if (userData.wlkSrc) {
      part.material = userData.wlkSrc;
      delete userData.wlkSrc;
    }
  });
  // Green and blue are dimmed too: just adding red light to green skin would look golden.
  for (const tintedMaterial of view.mats.values()) {
    const base = tintedMaterial.userData.base;
    tintedMaterial.color.setRGB(base.r, base.g * (1 - 0.85 * glowAmount), base.b * (1 - 0.75 * glowAmount));
    if (tintedMaterial.emissive) {
      tintedMaterial.emissive.setRGB(0.45 * glowAmount, 0, 0.03 * glowAmount);
    }
  }
  view.tinted = !!glowAmount;
}
// Feared targets (monsters and players) turn dark violet. Materials are swapped only while the frame is drawn
// (fearTint before the render, fearUntint after), so it stacks with hit flashes, rage, stealth, etc.
const FEAR_MATERIALS = new WeakMap();
const FEAR_SWAPS = []; // flat list of [mesh, original material] pairs to restore after the frame
const FEAR_COLOR = new THREE.Color(0.5, 0.22, 0.8);
const FEAR_EMISSIVE = new THREE.Color(0x24064a);
// Returns the (cached) violet clone of a material, refreshed from its source colours.
function fearMat(sourceMaterial) {
  let fearMaterial = FEAR_MATERIALS.get(sourceMaterial);
  if (!fearMaterial) {
    fearMaterial = sourceMaterial.clone();
    fearMaterial.userData = {};
    fearMaterial.onBeforeCompile = sourceMaterial.onBeforeCompile;
    fearMaterial.customProgramCacheKey = sourceMaterial.customProgramCacheKey;
    FEAR_MATERIALS.set(sourceMaterial, fearMaterial);
    sourceMaterial.addEventListener('dispose', () => fearMaterial.dispose());
  }
  if (fearMaterial.color) {
    fearMaterial.color.copy(sourceMaterial.color).multiply(FEAR_COLOR);
  }
  if (fearMaterial.emissive) {
    fearMaterial.emissive.copy(sourceMaterial.emissive).add(FEAR_EMISSIVE);
  }
  fearMaterial.opacity = sourceMaterial.opacity;
  return fearMaterial;
}
// Swaps every mesh material of a figure for its violet version, remembering the originals.
function fearTintOne(figure) {
  figure.traverse((part) => {
    if (!part.isMesh || part === figure.userData.sel || part.material === SHADOW_MAT) {
      return;
    }
    FEAR_SWAPS.push(part, part.material);
    part.material = fearMat(part.material);
  });
}
// Before drawing the frame: tints every feared monster and player.
function fearTint() {
  if (state == 'menu') {
    return;
  }
  const isGuest = NET.role == 'guest';
  for (const enemy of E) {
    if (enemy.dead || enemy.pvp || !enemy.g.visible) {
      continue;
    }
    const statusBits = isGuest ? enemy.vst | 0 : enemyBits(enemy);
    if (statusBits & (1 << 13)) {
      fearTintOne(enemy.g);
    }
  }
  for (const player of PL) {
    if (player.down || player.gone || stlHidden(player)) {
      continue;
    }
    let code = 0;
    if (isGuest) {
      code = player.wlkE | 0;
    } else if (player.pvpE) {
      code = enemyBits(player.pvpE) >> 10;
    }
    if (code & 8) {
      fearTintOne(player.g);
    }
  }
}
// After drawing the frame: restores the original materials.
function fearUntint() {
  for (let swapIndex = 0; swapIndex < FEAR_SWAPS.length; swapIndex += 2) {
    FEAR_SWAPS[swapIndex].material = FEAR_SWAPS[swapIndex + 1];
  }
  FEAR_SWAPS.length = 0;
}
// Terrified face floating over a feared target.
const FEAR_FACE = new THREE.Sprite(
  new THREE.SpriteMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.65,
    map: canvasTex(128, (context, scale) => {
      const oval = (centerX, centerY, radiusX, radiusY, fillColor, lineWidth) => {
        context.beginPath();
        context.ellipse(centerX * scale, centerY * scale, radiusX * scale, radiusY * scale, 0, 0, Math.PI * 2);
        context.fillStyle = fillColor;
        context.fill();
        if (lineWidth) {
          context.lineWidth = lineWidth * scale;
          context.strokeStyle = '#1c0630';
          context.stroke();
        }
      };
      oval(0, 0, 0.84, 0.9, '#b78ae8', 0.09);
      // Wide eyes with tiny pupils, raised worried brows and a gaping mouth.
      for (const side of [-1, 1]) {
        oval(side * 0.33, -0.17, 0.23, 0.28, '#ffffff', 0.06);
        oval(side * 0.3, -0.15, 0.06, 0.07, '#1c0630');
        context.beginPath();
        context.moveTo(side * 0.1 * scale, -0.67 * scale);
        context.quadraticCurveTo(side * 0.28 * scale, -0.5 * scale, side * 0.6 * scale, -0.48 * scale);
        context.lineWidth = 0.09 * scale;
        context.lineCap = 'round';
        context.strokeStyle = '#1c0630';
        context.stroke();
      }
      oval(0, 0.46, 0.25, 0.31, '#2a0440', 0.07);
      oval(0, 0.62, 0.15, 0.1, '#8a2a6a');
      // Cold sweat drop.
      context.beginPath();
      context.moveTo(0.72 * scale, -0.78 * scale);
      context.quadraticCurveTo(0.98 * scale, -0.38 * scale, 0.76 * scale, -0.32 * scale);
      context.quadraticCurveTo(0.52 * scale, -0.38 * scale, 0.72 * scale, -0.78 * scale);
      context.fillStyle = '#8ad8ff';
      context.fill();
      context.lineWidth = 0.05 * scale;
      context.stroke();
    }),
  })
);
noMip(FEAR_FACE.material.map);
FEAR_FACE.renderOrder = 20;
// Grimoire on the palm, tattoos that light up and the channel / leap look.
function warlockPlayerFx(player, dt) {
  let view = WARLOCK_VISUALS.get(player);
  if (!view) {
    view = { lit: 0, tat: own(new THREE.MeshBasicMaterial({ color: TAT_DIM.getHex() })), tats: [] };
    WARLOCK_VISUALS.set(player, view);
    player.g.traverse((part) => {
      if (part.userData.book) {
        view.book = part;
      }
      if (part.userData.tat) {
        part.material = view.tat;
        view.tats.push(part);
      }
      if (part.userData.page) {
        if (!view.pages) {
          view.pages = [];
        }
        view.pages.push(part);
      }
    });
  }
  const position = player.p;
  const seconds = T / TS;
  const snapshotState = NET.role == 'guest' ? (player.wlkSt | 0) % MARK_STACKS_SHIFT : warlockActionCode(player);
  const isAlive = !player.down && !player.gone;
  const isLeaping = isAlive && snapshotState == 100;
  const isChanneling = isAlive && snapshotState > 0 && snapshotState < 100;
  const channelProgress = isChanneling ? snapshotState / 99 : 0;
  if (view.lit > 0) {
    view.lit -= dt;
  }
  const tattooHeat = warlockTattooHeat(view, isAlive, isLeaping, channelProgress, seconds);
  view.tat.color.copy(TAT_DIM).lerp(TAT_HOT, tattooHeat);
  if (view.book) {
    view.book.rotation.z = Math.sin(seconds * 1.7) * 0.05; // rests on the palm, rocking a little
    if (view.pages) {
      view.pages.forEach((page, pageIndex) => {
        const flutterSpeed = channelProgress ? 22 : 3;
        page.rotation.z = (pageIndex - 1) * 0.35 + Math.sin(seconds * flutterSpeed + pageIndex * 2) * 0.22;
      });
    }
  }
  tintWarlockBody(player, view, isLeaping ? 1 : channelProgress);
  if (!isAlive || stlHidden(player)) {
    return;
  }
  bloodyFeetFx(player, dt);
  if (view.book && often(tattooHeat > 0.5 ? 24 : 7, dt)) {
    const bookAngle = player.g.rotation.y + 0.7;
    glow(
      position.x + Math.sin(bookAngle) * 0.9 + rnd(-0.2, 0.2),
      rnd(1, 1.7),
      position.z + Math.cos(bookAngle) * 0.9 + rnd(-0.2, 0.2),
      Math.random() < 0.5 ? BLOOD_LIGHT : 0x9040d0,
      { vy: 0.7, size: 0.25, life: 0.45 }
    );
  }
  if (channelProgress) {
    // Red energy drawn in from all around, thicker and brighter as the channel advances.
    for (let wisps = Math.floor(dt * (25 + 110 * channelProgress) + Math.random()); wisps > 0; wisps--) {
      const angle = rnd(0, PI * 2);
      const distance = rnd(2, 4.5);
      const life = rnd(0.25, 0.45);
      const height = rnd(0.1, 2.6);
      const wispColor = Math.random() < 0.3 ? BLOOD_DARK : BLOOD;
      glow(position.x + Math.cos(angle) * distance, height, position.z + Math.sin(angle) * distance, wispColor, {
        vx: (-Math.cos(angle) * distance) / life,
        vz: (-Math.sin(angle) * distance) / life,
        vy: (1.2 - height) / life,
        size: rnd(0.25, 0.5),
        life,
        grow: -0.4,
      });
    }
    if (often(30, dt)) {
      glow(position.x, 1.2, position.z, BLOOD, {
        size: 1.2 + 2.6 * channelProgress,
        life: 0.12,
        alpha: 0.25 + 0.4 * channelProgress,
      });
    }
  }
  if (isLeaping) {
    for (let puffIndex = 0; puffIndex < 5; puffIndex++) {
      const puffColor = puffIndex % 2 ? BLOOD : BLOOD_DARK;
      glow(position.x + rnd(-0.5, 0.5), rnd(0.2, 2), position.z + rnd(-0.5, 0.5), puffColor, {
        size: rnd(0.6, 1.2),
        life: rnd(0.25, 0.5),
        alpha: 0.9,
      });
    }
    spray(position.x, 1, position.z, BLOOD, 2, 4);
  }
}
// Blood at the warlock's feet while its marks grant speed: footprints and drips, thicker with each stack.
function bloodyFeetFx(player, dt) {
  const stacks = warlockSpeedStacks(player);
  if (!stacks) {
    return;
  }
  const position = player.p;
  const intensity = stacks / WARLOCK.markSpeed.maxStacks;
  const facingAngle = player.g.rotation.y;
  if (often(5 + 7 * intensity, dt)) {
    const side = Math.random() < 0.5 ? -0.28 : 0.28;
    const footX = position.x + Math.cos(facingAngle) * side;
    const footZ = position.z - Math.sin(facingAngle) * side;
    const printColor = Math.random() < 0.5 ? BLOOD : BLOOD_DARK;
    decal('splat', footX, footZ, 0.32 + 0.4 * intensity, printColor, {
      life: 0.9 + 0.9 * intensity,
      alpha: 0.85,
      from: 0.6,
    });
  }
  if (often(8 + 30 * intensity, dt)) {
    const angle = rnd(0, PI * 2);
    const distance = rnd(0.2, 0.7);
    const dripColor = Math.random() < 0.6 ? BLOOD : BLOOD_LIGHT;
    glow(position.x + Math.cos(angle) * distance, 0.15, position.z + Math.sin(angle) * distance, dripColor, {
      vy: rnd(0.5, 1.2 + intensity),
      size: rnd(0.18, 0.28 + 0.2 * intensity),
      life: rnd(0.3, 0.55),
      alpha: 0.85,
    });
  }
}
// How brightly the tattoos glow (0..1): leaping is full, channelling ramps up, a recent cast flashes, else a faint pulse.
function warlockTattooHeat(view, isAlive, isLeaping, channelProgress, seconds) {
  if (!isAlive) {
    return 0;
  }
  if (isLeaping) {
    return 1;
  }
  if (channelProgress) {
    return 0.35 + 0.65 * channelProgress;
  }
  if (view.lit > 0) {
    return Math.min(1, view.lit * 3);
  }
  return 0.08 + 0.06 * Math.sin(seconds * 2);
}
// Per-frame visuals (host and guests): warlock fx, curse skulls, fear faces, detonation skulls, clots and blood shots.
function wlkFxTick(dtGame) {
  const dt = dtGame / TS;
  const seconds = T / TS;
  const seenKeys = new Set();
  const cameraYaw = Math.atan2(off.x, off.z);
  for (const player of PL) {
    if (player.w == 14) {
      warlockPlayerFx(player, dt);
    }
  }
  for (const player of WARLOCK_VISUALS.keys()) {
    if (!PL.includes(player)) {
      WARLOCK_VISUALS.delete(player);
    }
  }
  // Returns the (cloned on first use) mesh stored under key in CURSE_MARKERS, and marks it as seen this frame.
  const markerFor = (key, baseModel) => {
    let marker = CURSE_MARKERS.get(key);
    if (!marker) {
      marker = baseModel.clone();
      S.add(marker);
      CURSE_MARKERS.set(key, marker);
    }
    seenKeys.add(key);
    return marker;
  };
  // code = enemyBits>>10: curse stacks (3 bits), feared (1 bit), detonation progress (4 bits).
  const drawMarks = (owner, position, code, orbitRadius, orbitHeight, headHeight) => {
    const stacks = code & 7;
    const detonationProgress = (code >> 4) & 15;
    for (let stackIndex = 0; stackIndex < stacks; stackIndex++) {
      if (!owner.bs) {
        owner.bs = Array.from({ length: 6 }, () => ({}));
      }
      const skull = markerFor(owner.bs[stackIndex], CURSE_SKULL_MODEL);
      const angle = seconds * 2.2 + (stackIndex * PI * 2) / stacks;
      skull.position.set(
        position.x + Math.cos(angle) * orbitRadius,
        orbitHeight + Math.sin(seconds * 5 + stackIndex) * 0.08,
        position.z + Math.sin(angle) * orbitRadius
      );
      skull.rotation.y = cameraYaw;
      skull.scale.setScalar(1.15);
      if (often(14, dt)) {
        glow(skull.position.x, skull.position.y, skull.position.z, Math.random() < 0.5 ? BLOOD : BLOOD_DARK, {
          vy: 0.5,
          size: rnd(0.25, 0.45),
          life: 0.35,
          alpha: 0.6,
        });
      }
    }
    // The big skull grows with the stacks: 1 stack = small, 6 = huge.
    if (detonationProgress) {
      const progress = (detonationProgress - 1) / 14;
      if (!owner.bb) {
        owner.bb = {};
      }
      const bigSkull = markerFor(owner.bb, DETONATION_SKULL_MODEL);
      const jawOpen = 1 - progress;
      const jaw = bigSkull.getObjectByName('jaw');
      const skullSize = (0.5 + 0.2 * Math.max(1, stacks)) * (1 + 0.25 * progress);
      const skullHeight = headHeight - 1.1 + (skullSize - 1) * 0.45;
      const userData = bigSkull.userData;
      const shakeX = progress > 0.7 ? rnd(-0.06, 0.06) : 0;
      bigSkull.position.set(position.x + shakeX, skullHeight, position.z);
      bigSkull.rotation.y = cameraYaw;
      bigSkull.scale.setScalar(skullSize);
      jaw.position.y = -0.28 - 0.55 * jawOpen;
      jaw.rotation.x = 0.55 * jawOpen;
      glow(position.x, skullHeight, position.z, 0x8a0612, {
        size: 2.2 * skullSize,
        life: 0.1,
        alpha: 0.25 + 0.3 * progress,
      });
      if (often(14 + 30 * progress, dt)) {
        glow(
          position.x + rnd(-0.8, 0.8) * skullSize,
          skullHeight + rnd(-0.7, 0.7) * skullSize,
          position.z + rnd(-0.8, 0.8) * skullSize,
          BLOOD,
          { vy: 0.5, size: rnd(0.3, 0.7) * skullSize, life: 0.35 }
        );
      }
      // Blood spiralling up from the ground into the skull, over a shrinking summoning circle.
      for (let spiralIndex = 0; spiralIndex < 2; spiralIndex++) {
        const rise = (seconds * 1.4 + spiralIndex * 0.5) % 1;
        const angle = seconds * 7 + spiralIndex * PI;
        const spiralRadius = (1 - rise) * (0.6 + 0.12 * stacks);
        glow(
          position.x + Math.cos(angle) * spiralRadius,
          0.15 + rise * (skullHeight - 0.5),
          position.z + Math.sin(angle) * spiralRadius,
          spiralIndex ? BLOOD_LIGHT : BLOOD,
          { size: 0.45, life: 0.3 }
        );
      }
      const isRuneStillFresh = seconds < userData.nx && userData.nx - seconds < 1;
      if (!isRuneStillFresh) {
        userData.nx = seconds + 0.3;
        decal('rune', position.x, position.z, 1.1 + 0.22 * stacks, 0xb00818, {
          life: 0.45,
          spin: 5,
          from: 1.25,
          alpha: 0.75,
        });
      }
    }
    // Feared: trembling face of terror above the head (higher while the detonation skull is there).
    if (code & 8) {
      if (!owner.ff) {
        owner.ff = {};
      }
      const face = markerFor(owner.ff, FEAR_FACE);
      const faceScale = 0.95 * (1 + Math.sin(seconds * 14) * 0.07);
      const faceHeight = headHeight + (detonationProgress ? 1.6 : -0.35) + Math.sin(seconds * 6) * 0.08;
      face.position.set(position.x + Math.sin(seconds * 37) * 0.07, faceHeight, position.z);
      face.scale.set(faceScale, faceScale, 1);
      if (often(16, dt)) {
        glow(
          position.x + rnd(-0.4, 0.4),
          orbitHeight + 0.5,
          position.z + rnd(-0.4, 0.4),
          Math.random() < 0.5 ? 0xc070ff : 0x30104a,
          { vy: 1.6, size: rnd(0.3, 0.55), life: 0.45 }
        );
      }
    }
  };
  const isGuest = NET.role == 'guest';
  for (const enemy of E) {
    if (enemy.dead || enemy.pvp || !enemy.g.visible) {
      continue;
    }
    const statusBits = isGuest ? enemy.vst | 0 : enemyBits(enemy);
    const code = statusBits >> 10;
    if (code) {
      const scale = enemy.t.s;
      drawMarks(enemy, enemy.g.position, code, enemy.cr + 0.55, 1.3 * scale + 0.4, 2.4 * scale + 1.7);
    }
  }
  for (const player of PL) {
    if (player.down || player.gone || stlHidden(player)) {
      continue;
    }
    let code = 0;
    if (isGuest) {
      code = player.wlkE | 0;
    } else if (player.pvpE) {
      code = enemyBits(player.pvpE) >> 10;
    }
    if (code) {
      drawMarks(player, player.p, code, 1.15, 2, 4.3);
    }
  }
  for (const [key, marker] of CURSE_MARKERS) {
    if (!seenKeys.has(key)) {
      kill(marker);
      CURSE_MARKERS.delete(key);
    }
  }
  // Blood clots: bob, pulse, blink when about to vanish; guests also drop them on their own timer.
  for (const [id, clotView] of CLOT_VIEWS) {
    clotView.t -= dtGame;
    if (clotView.t <= 0) {
      kill(clotView.m);
      CLOT_VIEWS.delete(id);
      continue;
    }
    const secondsLeft = clotView.t / TS;
    const isBlinkedOut = secondsLeft < 1.5 && Math.sin(seconds * 22) > 0;
    clotView.jt += dt;
    // Hop out of the corpse to the side, land, bounce once and settle; a sound on each take-off and landing.
    if (clotView.jt < 0) {
      clotView.m.visible = false;
      continue;
    }
    let height = 0.05 + Math.sin(seconds * 3 + id) * 0.05;
    let clotX = clotView.x;
    let clotZ = clotView.z;
    if (clotView.jt < CLOT_HOP_SECONDS) {
      if (clotView.ph < 1) {
        clotView.ph = 1;
        SFX.wlkhop();
      }
      const hopProgress = clotView.jt / CLOT_HOP_SECONDS;
      clotX = clotView.sx + (clotView.x - clotView.sx) * hopProgress;
      clotZ = clotView.sz + (clotView.z - clotView.sz) * hopProgress;
      height = 0.05 + 4 * 2.2 * hopProgress * (1 - hopProgress);
    } else if (clotView.jt < CLOT_HOP_SECONDS + CLOT_BOUNCE_SECONDS) {
      if (clotView.ph < 2) {
        clotView.ph = 2;
        SFX.wlkland();
        glow(clotView.x, 0.2, clotView.z, BLOOD_LIGHT, { size: 1.3, life: 0.2 });
        spawnGore(clotView.x, clotView.z, 0.5, 2);
      }
      const bounceProgress = (clotView.jt - CLOT_HOP_SECONDS) / CLOT_BOUNCE_SECONDS;
      height = 0.05 + 4 * 0.55 * bounceProgress * (1 - bounceProgress);
    } else if (clotView.ph < 3) {
      clotView.ph = 3;
      SFX.wlkland();
    }
    clotView.m.visible = !isBlinkedOut;
    clotView.m.position.set(clotX, height, clotZ);
    clotView.m.rotation.y = seconds * 0.8 + id;
    clotView.m.scale.setScalar(CLOT_SCALE * (1 + Math.sin(seconds * 6 + id) * 0.07));
    if (clotView.jt >= CLOT_HOP_SECONDS + CLOT_BOUNCE_SECONDS && often(5, dt)) {
      glow(
        clotView.x + rnd(-0.2, 0.2),
        0.3,
        clotView.z + rnd(-0.2, 0.2),
        Math.random() < 0.5 ? BLOOD : BLOOD_LIGHT,
        { vy: rnd(0.6, 1.2), size: rnd(0.18, 0.3), life: 0.6, alpha: 0.7 }
      );
    }
  }
  bloodShotFx(dt, seconds);
}
// Living look of the blood shots in flight: spinning droplets, a throbbing core and drips falling to the floor.
function bloodShotFx(dt, seconds) {
  for (const [kind, shotMesh] of liveShots()) {
    if (kind != BLOOD_BOLT_KIND && kind != BLOOD_ORB_KIND) {
      continue;
    }
    const isBloodOrb = kind == BLOOD_ORB_KIND;
    const position = shotMesh.position;
    const orbit = shotMesh.getObjectByName('orbit');
    if (orbit) {
      orbit.rotation.y = seconds * (isBloodOrb ? 9 : 14);
      orbit.rotation.x = Math.sin(seconds * 5) * 0.5;
    }
    shotMesh.scale.setScalar(1 + Math.sin(seconds * 18) * (isBloodOrb ? 0.08 : 0.12));
    if (often(isBloodOrb ? 40 : 10, dt)) {
      streak(
        position.x + rnd(-0.5, 0.5),
        position.y,
        position.z + rnd(-0.5, 0.5),
        Math.random() < 0.5 ? BLOOD : BLOOD_DARK,
        rnd(-1, 1),
        rnd(-1, 2),
        rnd(-1, 1),
        { grav: 18, life: 0.35, w: isBloodOrb ? 0.1 : 0.06 }
      );
    }
    if (isBloodOrb) {
      for (let haloIndex = 0; haloIndex < 2; haloIndex++) {
        const angle = seconds * 12 + haloIndex * PI;
        glow(
          position.x + Math.cos(angle) * 1.1,
          position.y + Math.sin(angle) * 0.5,
          position.z + Math.sin(angle) * 1.1,
          BLOOD_LIGHT,
          { size: 0.45, life: 0.3 }
        );
      }
      if (often(14, dt)) {
        smoke(position.x, position.y, position.z, 0x2a0208, { size: 1, life: 0.5 });
      }
    }
  }
}

// --- Painted blood and spell meshes (cosmetic) ---
// Irregular pool: dark clotted rim, wet red centre, droplets around it and a few glints.
const BLOOD_POOL_TEXTURES = [0, 1, 2].map((variant) =>
  canvasTex(256, (context, size) => {
    // Draws a wobbly blob of the given radius; wobble is the radius jitter, seed varies the outline.
    const blob = (centerX, centerY, radius, color, wobble, seed) => {
      context.fillStyle = color;
      context.beginPath();
      for (let pointIndex = 0; pointIndex <= 40; pointIndex++) {
        const angle = ((pointIndex % 40) / 40) * Math.PI * 2;
        const jitter = hsh((pointIndex % 40) + variant * 50, seed);
        const pointRadius = radius * (1 - wobble + wobble * 2 * jitter);
        context.lineTo(centerX + Math.cos(angle) * pointRadius, centerY + Math.sin(angle) * pointRadius);
      }
      context.fill();
    };
    blob(0, 0, size * 0.74, 'rgba(48,0,4,.92)', 0.2, 1);
    blob(0, 0, size * 0.6, 'rgba(110,4,12,.95)', 0.18, 2);
    blob(size * 0.08, -size * 0.05, size * 0.36, 'rgba(165,10,22,.9)', 0.25, 3);
    for (let dropletIndex = 0; dropletIndex < 16; dropletIndex++) {
      const angle = hsh(dropletIndex, variant + 4) * Math.PI * 2;
      const distance = size * (0.68 + 0.24 * hsh(dropletIndex, variant + 5));
      const dropletRadius = size * (0.025 + 0.06 * hsh(dropletIndex, variant + 6));
      blob(Math.cos(angle) * distance, Math.sin(angle) * distance, dropletRadius, 'rgba(80,2,8,.9)', 0.15, dropletIndex + 7);
    }
    for (let glintIndex = 0; glintIndex < 7; glintIndex++) {
      context.fillStyle = 'rgba(255,150,150,' + (0.25 + 0.35 * hsh(glintIndex, variant + 8)) + ')';
      context.beginPath();
      context.arc(
        (hsh(glintIndex, variant + 9) - 0.5) * size * 0.8,
        (hsh(glintIndex, variant + 10) - 0.5) * size * 0.8,
        size * (0.012 + 0.022 * hsh(glintIndex, variant + 11)),
        0,
        7
      );
      context.fill();
    }
  })
);
// Trail on the floor: pools plus a translucent strip (and rounded ends) that marks exactly where it takes effect.
function bloodTrailMesh(x0, z0, x1, z1, duration, caps, halfWidth = WARLOCK.jump.trailWidth) {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const length = Math.hypot(dx, dz);
  const group = new THREE.Group();
  group.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  group.rotation.y = Math.atan2(dx, dz);
  const makeMaterial = (color, opacity, extra) => fx(color, opacity, { depthWrite: false, ...extra });
  const fillMaterial = makeMaterial(0xff2438, 0.28);
  const edgeMaterial = makeMaterial(0xffd0d8, 0.85);
  const poolMaterials = BLOOD_POOL_TEXTURES.map((map) => makeMaterial(0xffffff, 1, { map }));
  // Adds a flat quad to the group at (x, y, z) with the given draw order and x/y scale; returns it.
  const addFlat = (geometry, material, x, y, z, renderOrder, scaleX = 1, scaleY = 1) => {
    const quad = flat(geometry, material, x, y, z);
    quad.scale.set(scaleX, scaleY, 1);
    quad.renderOrder = renderOrder;
    group.add(quad);
    return quad;
  };
  const poolCount = Math.max(1, Math.ceil(length / 0.55));
  for (let poolIndex = 0; poolIndex < poolCount; poolIndex++) {
    const poolScale = halfWidth * rnd(0.66, 0.84);
    const pool = addFlat(
      geo('Plane', 2, 2),
      poolMaterials[(Math.random() * 3) | 0],
      rnd(-0.15, 0.15),
      0.045 + Math.random() * 0.01,
      -length / 2 + ((poolIndex + 0.5) * length) / poolCount,
      1,
      poolScale,
      poolScale
    );
    pool.rotation.z = rnd(0, PI * 2);
  }
  addFlat(geo('Plane', 1, 1), fillMaterial, 0, 0.12, 0, 2, halfWidth * 2, length);
  for (const side of [-1, 1]) {
    addFlat(geo('Plane', 1, 1), edgeMaterial, side * (halfWidth - 0.04), 0.13, 0, 2, 0.08, length);
  }
  const capDefinitions = [
    [1, 0, -length / 2], // start cap: bit, arc start, z
    [2, PI, length / 2], // end cap
  ];
  for (const [capBit, arcStart, capZ] of capDefinitions) {
    if (caps & capBit) {
      addFlat(geo('Circle', halfWidth, 20, arcStart, PI), fillMaterial, 0, 0.12, capZ, 2);
      addFlat(geo('Ring', halfWidth - 0.08, halfWidth, 20, 1, arcStart, PI), edgeMaterial, 0, 0.13, capZ, 2);
    }
  }
  let lastTime = 0;
  let bubbleBudget = 0;
  vobj(group, duration, (view, progress) => {
    const fadeOut = Math.min(1, (1 - progress) * 12);
    const pulse = 0.75 + 0.25 * Math.sin(view.t * 6);
    fillMaterial.opacity = 0.28 * pulse * fadeOut;
    edgeMaterial.opacity = 0.85 * pulse * fadeOut;
    for (const poolMaterial of poolMaterials) {
      poolMaterial.opacity = Math.min(1, (1 - progress) * 3);
    }
    // Bubbles and red vapour while the blood is fresh.
    bubbleBudget += (view.t - lastTime) * length * 1.6;
    lastTime = view.t;
    for (; bubbleBudget >= 1; bubbleBudget--) {
      const along = Math.random();
      const sideOffset = rnd(-halfWidth, halfWidth) * 0.7;
      const bubbleX = x0 + dx * along + (dz / (length || 1)) * sideOffset;
      const bubbleZ = z0 + dz * along - (dx / (length || 1)) * sideOffset;
      glow(bubbleX, 0.12, bubbleZ, Math.random() < 0.6 ? BLOOD : BLOOD_LIGHT, {
        vy: rnd(0.3, 1.1),
        size: rnd(0.16, 0.38),
        life: rnd(0.4, 0.8),
        alpha: 0.7 * (1 - progress),
      });
    }
  });
}
// Big spectral skull that surges upwards, snapping its jaw, and fades into the air.
function spawnSoulSkull(x, z, size, startHeight, rise, life) {
  const skull = DETONATION_SKULL_MODEL.clone();
  const jaw = skull.getObjectByName('jaw');
  vobj(skull, life, (view, progress) => {
    skull.position.set(x, startHeight + rise * (1 - (1 - progress) * (1 - progress)), z);
    skull.rotation.y = Math.atan2(off.x, off.z);
    skull.scale.setScalar(size * Math.min(1, progress * 6 + 0.3) * (1 - progress * progress * progress));
    jaw.position.y = -0.28 - 0.45 * Math.abs(Math.sin(view.t * 14));
  });
}
// Ring of blood-crystal spikes bursting out of the ground.
function spawnBloodSpikes(x, z, ringRadius, count, height, life) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  for (let spikeIndex = 0; spikeIndex < count; spikeIndex++) {
    const angle = (spikeIndex / count) * PI * 2 + rnd(-0.2, 0.2);
    const distance = ringRadius * rnd(0.8, 1.05);
    const spikeHeight = height * rnd(0.6, 1.25);
    const spike = new THREE.Group();
    spike.position.set(Math.sin(angle) * distance, 0, Math.cos(angle) * distance);
    spike.rotation.set(0.4, angle, 0, 'YXZ');
    spike.add(
      mesh(geo('Cone', 0.22, 1, 5), 0, 0, 0.5, 0, MB(spikeIndex % 2 ? 0x8a0612 : BLOOD_DARK)),
      mesh(geo('Cone', 0.09, 0.55, 4), 0, 0, 0.85, 0, MB(BLOOD_LIGHT))
    );
    spike.userData.s = spikeHeight;
    group.add(spike);
  }
  vobj(group, life, (view, progress) => {
    const growth = Math.min(1, view.t / 0.12) * Math.min(1, (1 - progress) * 3);
    for (const spike of group.children) {
      spike.scale.set(growth, spike.userData.s * growth + 0.001, growth);
    }
  });
}
// Droplets thrown in an arc that leave small pools where they land.
function spawnGore(x, z, radius, count) {
  spray(x, 1.2, z, BLOOD, count * 3, 4 + radius * 2, { grav: 20, life: 0.6, w: 0.1 });
  spray(x, 1, z, BLOOD_DARK, count * 2, 3 + radius * 1.5, { grav: 22, life: 0.7, w: 0.13 });
  for (let splatIndex = 0; splatIndex < count; splatIndex++) {
    const angle = rnd(0, PI * 2);
    const distance = radius * rnd(0.35, 1.1);
    decal('splat', x + Math.cos(angle) * distance, z + Math.sin(angle) * distance, rnd(0.25, 0.6), 0x5a040c, {
      life: rnd(2, 3.5),
      alpha: 0.85,
      from: 0.4,
    });
  }
}

// Effects replayed by guests (see V_ in fx/vfxplay.js).
Object.assign(VX, {
  // A clot appears at its corpse (startX, startZ) and hops to (x, z); the start defaults to the landing spot.
  wlkblob(id, x, z, startX, startZ) {
    if (CLOT_VIEWS.has(id)) {
      return;
    }
    const originX = startX ?? x;
    const originZ = startX == null ? z : startZ;
    const clotMesh = CLOT_MODEL.clone();
    clotMesh.position.set(originX, 0.05, originZ);
    clotMesh.visible = false;
    S.add(clotMesh);
    CLOT_VIEWS.set(id, {
      m: clotMesh,
      x,
      z,
      sx: originX,
      sz: originZ,
      jt: -rnd(0, 0.2),
      t: WARLOCK.clot.dur * TS,
      ph: 0,
    });
    glow(originX, 0.4, originZ, BLOOD_LIGHT, { size: 1.2, life: 0.25 });
    decal('splat', originX, originZ, 0.7, BLOOD_DARK, { life: 1.2, alpha: 0.7, from: 0.3 });
  },
  // how: CLOT_EXPIRED, CLOT_PICKED_UP or CLOT_STOMPED.
  wlkblobend(id, x, z, how) {
    const clotView = CLOT_VIEWS.get(id);
    if (clotView) {
      kill(clotView.m);
      CLOT_VIEWS.delete(id);
    }
    if (how == CLOT_PICKED_UP) {
      glow(x, 0.6, z, 0xff7080, { size: 2.4, life: 0.3 });
      decal('wave', x, z, 1.3, 0xff4050, { from: 0.2, life: 0.35 });
      for (let sparkIndex = 0; sparkIndex < 6; sparkIndex++) {
        glow(x + rnd(-0.3, 0.3), 0.3, z + rnd(-0.3, 0.3), sparkIndex % 2 ? BLOOD_LIGHT : BLOOD, {
          vy: rnd(1.5, 3),
          size: rnd(0.25, 0.45),
          life: 0.5,
        });
      }
    } else if (how == CLOT_STOMPED) {
      spawnGore(x, z, 0.8, 3);
      glow(x, 0.5, z, BLOOD_LIGHT, { size: 1.6, life: 0.2 });
    } else {
      puff(x, z, 0.3, 0x4a0810, 4);
    }
  },
  // Lights the tattoos of player number playerIndex for dur seconds.
  wlklit(playerIndex, dur) {
    const player = PL[playerIndex];
    const view = player && WARLOCK_VISUALS.get(player);
    if (view) {
      view.lit = Math.max(view.lit, dur);
    }
  },
  // A blood shot lands; isBloodOrb picks the big version.
  wlkhit(x, z, isBloodOrb) {
    glow(x, 1.2, z, BLOOD_LIGHT, { size: isBloodOrb ? 2.6 : 1.2, life: 0.18 });
    decal('wave', x, z, isBloodOrb ? 1.8 : 0.9, 0xff3040, { from: 0.2, life: 0.25 });
    spawnGore(x, z, isBloodOrb ? 1.5 : 0.7, isBloodOrb ? 6 : 2);
    if (isBloodOrb) {
      pillar(x, z, BLOOD, { r: 0.55, h: 3, life: 0.3 });
      puff(x, z, 0.5, 0x4a0810, 6);
    }
  },
  // Mark detonation explosion on a target that carried stacks curse stacks.
  wlkdet(x, z, stacks) {
    const radius = 1.8 + stacks * 0.22;
    explosion(x, z, radius, 0xd01020, 0xff6050);
    pillar(x, z, BLOOD, { r: 0.8 + stacks * 0.1, h: 4 + stacks * 0.9, life: 0.7 });
    pillar(x, z, 0xffb0a0, { r: 0.35, h: 5 + stacks, life: 0.35 });
    decal('splat', x, z, radius, BLOOD_DARK, { life: 3, alpha: 0.85 });
    decal('crack', x, z, radius * 1.1, 0x1a0204, { life: 3.5, alpha: 0.85, from: 0.5 });
    decal('rune', x, z, radius, 0xff2030, { life: 0.9, spin: -6, from: 0.4 });
    spawnSoulSkull(x, z, 0.5 + 0.2 * stacks, 2.2, 2.5, 0.9);
    spawnBloodSpikes(x, z, radius * 0.6, 5 + stacks, 0.7 + stacks * 0.14, 0.9);
    spawnGore(x, z, radius, 5 + stacks);
    for (let streakIndex = 0; streakIndex < 12; streakIndex++) {
      const angle = (streakIndex * PI) / 6;
      const streakColor = streakIndex % 2 ? 0xffe0d0 : BLOOD_LIGHT;
      streak(x, 2.6, z, streakColor, Math.cos(angle) * 12, rnd(-2, 7), Math.sin(angle) * 12, {
        life: 0.45,
        w: 0.11,
      });
    }
    quake(x, z, 0.2 + stacks * 0.06);
  },
  // Dread leap impact of the given radius.
  wlkblast(x, z, radius) {
    explosion(x, z, radius, 0xb00818, 0xff5060);
    decal('splat', x, z, radius * 0.75, BLOOD_DARK, { life: 3, alpha: 0.8 });
    decal('crack', x, z, radius * 0.9, 0x1a0204, { life: 3.5, alpha: 0.85, from: 0.4 });
    decal('rune', x, z, radius, 0x9030c0, { life: 1.1, spin: 7, from: 0.3 });
    decal('wave', x, z, radius * 1.1, 0xc070ff, { from: 0.05, life: 0.7, alpha: 0.8 });
    spawnBloodSpikes(x, z, radius * 0.45, 9, 1.3, 0.9);
    spawnBloodSpikes(x, z, radius * 0.85, 16, 1, 1.1);
    spawnSoulSkull(x, z, 1.7, 1.8, 2.2, 0.9);
    spawnGore(x, z, radius * 0.7, 10);
    puff(x, z, radius * 0.4, 0x4a0810, 26);
    for (let smokeIndex = 0; smokeIndex < 26; smokeIndex++) {
      const angle = (smokeIndex / 26) * PI * 2;
      const smokeColor = smokeIndex % 2 ? 0x2a0630 : 0x3a040a;
      smoke(x + Math.cos(angle) * radius * 0.3, 0.4, z + Math.sin(angle) * radius * 0.3, smokeColor, {
        vx: Math.cos(angle) * radius * 1.2,
        vz: Math.sin(angle) * radius * 1.2,
        size: 1.2,
        life: 0.65,
        vy: 0.8,
      });
    }
    quake(x, z, 0.4);
  },
  // Blood trail on the floor between two points, lasting dur seconds; halfWidth is the trail's half width.
  wlktrail(x0, z0, x1, z1, dur, caps, halfWidth) {
    bloodTrailMesh(x0, z0, x1, z1, dur, caps, halfWidth);
    spray((x0 + x1) / 2, 0.3, (z0 + z1) / 2, BLOOD, 5, 4, { grav: 18 });
  },
  // Fear is applied at (x, z).
  wlkfear(x, z) {
    implode(V(x, 0, z), 0x7030a0, 18, 1.8);
    glow(x, 2.4, z, 0xc070ff, { size: 2, life: 0.35 });
    spawnSoulSkull(x, z, 0.6, 2.4, 1.3, 0.8);
    decal('rune', x, z, 1.3, 0x9030c0, { life: 0.8, spin: -8, from: 1.5 });
  },
});
classHooks({ end: warlockEnd, tick: warlockTick, reset: warlockReset });
classHooks({
  // A stun cancels the fear leap.
  interrupt: (pl) => {
    pl.wj = null;
  },
});
// Guard hook: blocks the detonation (and warns the local player) when there is nothing marked; true = blocked.
function warlockSkillGuard(skillIndex) {
  const isDetonation = skillIndex == 1;
  if (!isDetonation || !P.up[skillIndex] || warlockMarkedTargets(P).length) {
    return undefined;
  }
  if (P === LP) {
    pop(P.p, lk('passive.no_marks'), '#c9a0ff');
  }
  return true;
}
// Channel hook: true when skill skillIndex (the dread leap) can be cast during the current channel of P.
function warlockCastsInChannel(skillIndex) {
  const isLeap = skillIndex === 2;
  const isDetonating = !!P.chan && P.chan.k == 'deton';
  return isLeap && isDetonating;
}
// Speed hook: movement multiplier from the active marks and from channelling the detonation.
function warlockSpeedFactor(player) {
  const markFactor = 1 + warlockSpeedBonus(warlockSpeedStacks(player));
  if (player.chan && player.chan.k == 'deton') {
    return markFactor * nv(WARLOCK.detonate, 1).vel;
  }
  return markFactor;
}
// Slow hook: speed factor from the blood trail, or null when the target isn't on one.
function warlockTrailSlow(target) {
  if (target.slowW > 0) {
    return target.slowWk ?? WARLOCK.jump.trailSlow;
  }
  return null;
}
defClass(14, {
  skill: warlockSkill,
  pose: ['raise', 0, 0],
  payHp: () => true,
  guard: warlockSkillGuard,
  castInChannel: warlockCastsInChannel,
});
defSpeed(warlockSpeedFactor);
defStatus({
  fields: { slowW: 0, _fear: 0, fearSrc: null, cu: null, bdot: null, det: null },
  holds: ['slowW'],
  // Removes this class's harmful effects from a purged unit.
  purge: (target) => {
    target._fear = 0;
    target.cu = null;
    target.bdot = null;
    target.det = null;
  },
  tick: warlockStatusTick,
  slow: warlockTrailSlow,
});
defClass(14, { attack: warlockAttack, busy: () => !!P.wj, noDash: () => !!P.wj });
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(14, {
  tips: ({ WARLOCK, sk }) => [
    [
      tl('skill.blood_ball'),
      tl('skill.thick_blood_ball_toward_the_cursor', [
        WARLOCK.ball.range,
        nr((WARLOCK.ball.damage + scaleAdd(WARLOCK.ball.ap, 's0')) * sk),
        apTxt(WARLOCK.ball.ap * sk, 's0'),
        WARLOCK.ball.pulses,
        rt(WARLOCK.ball.dur),
        WARLOCK.ball.charges,
        rt(WARLOCK.jump.trailDur),
        nr((1 - WARLOCK.jump.trailSlow) * 100),
      ]),
    ],
    [
      tl('skill.detonate_marks'),
      tl('skill.you_channel_for_s_while_moving', [
        rt(WARLOCK.detonate.channel),
        nr(WARLOCK.detonate.vel * 100),
        nr((WARLOCK.detonate.damage + scaleAdd(WARLOCK.detonate.ap, 's1')) * sk),
        apTxt(WARLOCK.detonate.ap * sk, 's1'),
        nr(WARLOCK.detonate.extra * 100),
        nr(WARLOCK.healMark * 100),
        nr(WARLOCK.clot.health * 100),
        rt(WARLOCK.clot.healDur),
        rt(WARLOCK.clot.dur),
        tl('skill.fear_leap'),
      ]),
    ],
    [
      tl('skill.fear_leap'),
      tl('skill.you_charge_toward_the_cursor_on', [
        WARLOCK.jump.dist,
        WARLOCK.jump.radius,
        nr((WARLOCK.jump.damage + scaleAdd(WARLOCK.jump.ap, 's2')) * sk),
        apTxt(WARLOCK.jump.ap * sk, 's2'),
        WARLOCK.jump.charges,
        rt(WARLOCK.jump.fear),
        nr((1 - WARLOCK.jump.fearVel) * 100),
        rt(WARLOCK.jump.trailDur),
        WARLOCK.jump.trailCharges,
        nr((1 - WARLOCK.jump.trailSlow) * 100),
      ]),
    ],
  ],
});
defClass(14, {
  basicTip: () => tl('levelup.throws_a_blood_ball_toward_the', [WARLOCK.orb.range]),
});
defClass(14, { weaponName: 'levelup.warlock_s_book' });
defClass(14, { animSet: 'caster' }); // weapon family of the animation clips
// Damage type and scaling of each source, and the AP ratio of the caster basic attack.
defClass(14, { damageStyle: WARLOCK_DAMAGE, basicAp: () => WARLOCK.orb.ap });

// Aim preview: the blood ball is a line, the jump is a thin line. Returns null for the curse detonation.
function warlockAimSpec(skillIndex) {
  if (skillIndex === 0) {
    const ball = nv(WARLOCK.ball, 0);
    return { line: ball.range, wide: ball.radius * 2, c: 0xc01020 };
  }
  if (skillIndex === 2) {
    return { line: nv(WARLOCK.jump, 2).dist, wide: 1.2, c: 0x9030c0 };
  }
  return null;
}

// Skills cost a share of max health instead of mana.
function warlockSkillCost(skillIndex) {
  const maxHealth = (P && P.max) || CLASS_BASE[classWire('warlock')].hp;
  return Math.ceil(maxHealth * WARLOCK.healthCost[skillIndex]);
}

// The generic bot holds the detonation back until the target carries at least 3 curses.
function warlockBotShouldSkip(bot, skillIndex, target) {
  const isDetonation = skillIndex === 1;
  const targetIsWellCursed = target && curseOf(target, bot) >= 3;
  return isDetonation && !targetIsWellCursed;
}

// The grimoire rests open on the palm of the weapon hand, placed by GEAR_MOUNTS.warlock_book. Returns the gear list.
defClass(14, {
  forearmGear: () => [{ mount: 'warlock_book', model: warlockGrimoireModel(), scale: 1, hand: true }],
});
defClass(14, {
  mesh: 19,
  noMana: 1,
  aim: warlockAimSpec,
  cost: warlockSkillCost,
  botSkip: warlockBotShouldSkip,
});
// Passive slot (#s3): ic icon, n name, d() description.
defClass(14, {
  passive: {
    ic: '☠️',
    n: tl('passive.curse'),
    d: () =>
      tl('passive.your_basic_attack_blood_ball_and', [
        nr(warlockCurseDamage()),
        apTxt(WARLOCK.curse.ap, 'p'),
        WARLOCK.curse.dur,
        WARLOCK.curse.max,
        tipNum(nr(WARLOCK.markSpeed.perStack * 100)),
        tipNum(WARLOCK.markSpeed.maxStacks),
      ]),
  },
});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(32, (L, s, f1) => {
  if (P.fearT > 0) {
    L.push({
      id: 'fear',
      debuff: true,
      ic: '😱',
      n: tl('buff.feared'),
      v: '',
      t: P.fearT,
      T: Math.max(P.fearT, WARLOCK.jump.fear * TS),
      c: '#c070ff',
      tip: tl('buff.feared_desc', [nr((1 - ((P.pvpE && P.pvpE.fearK) || WARLOCK.jump.fearVel)) * 100), s(P.fearT)]),
    });
  }
});
// Buff icon: movement speed from the active marks.
defBuffs(32, (buffList) => {
  const stacks = warlockSpeedStacks(P);
  if (!stacks) {
    return;
  }
  const bonus = nr(warlockSpeedBonus(stacks) * 100);
  buffList.push({
    id: 'blood_steps',
    ic: '🩸',
    n: tl('buff.blood_steps'),
    v: '+' + bonus + '%',
    c: '#ff4050',
    tip: tl('buff.blood_steps_desc', [tipNum(bonus), stacks, WARLOCK.markSpeed.maxStacks]),
  });
});
// Debuff icon: warlock curse stacks.
defDebuff({
  id: 'curse',
  read: (proxy) => {
    if (!curseMax(proxy)) {
      return null;
    }
    return [Math.max(...proxy.cu.map((curse) => curse.t)), curseMax(proxy)];
  },
  view: ([stacks], formatSeconds, timeLeft) => ({
    ic: '☠️',
    n: tl('debuff.curse_name'),
    v: '×' + stacks,
    c: '#c070ff',
    tip: tl('debuff.curse', [stacks, WARLOCK.curse.max, formatSeconds(timeLeft)]),
  }),
});
// Debuff icon: blood ball damage over time.
defDebuff({
  id: 'blood_dot',
  read: (proxy) => {
    if (!proxy.bdot || !proxy.bdot.length) {
      return null;
    }
    return [Math.max(...proxy.bdot.map((orb) => (orb.n - 1) * orb.iv + orb.t))];
  },
  view: (values, formatSeconds, timeLeft) => ({
    ic: '🔴',
    n: tl('debuff.blood_dot_name'),
    v: '',
    c: '#c01020',
    tip: tl('debuff.blood_dot', [formatSeconds(timeLeft)]),
  }),
});
