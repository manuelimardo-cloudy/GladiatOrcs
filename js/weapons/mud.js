// Mud Cultist (weapon 18): slow circular punches, permanent max-health stacks that cake him in mud, and the Living Shield
// cast by every ability. No mana; his dash recharges slower.
// MUD is in constants/class_stats/mud.js (times in seconds). Player state: mudN (stacks), mudSh (total shield points left),
// mudL (one layer per cast: points v, time left t, full duration d), mudShT/mudShD (time left/full duration of the last layer),
// P.chg (Mud Exposure charging), mudRing (its radius, for guests), mudRoll (Dirt Charge: direction and distance left),
// mudRolling (same, as a flag for guests), mudCone (Mud Tide channel), mudCn (its cone length, for guests).
// Target state (monsters and arena proxies): mudSlow (time left), mudSlowK (speed kept), mudSlowF (frame it was set).
// MUD_PUDDLES: puddles; MUD_TIDE_QUEUE: Mud Tide waves on their way; MUD_SLOWED: enemies slowed by them (all host/solo only).
// MUD_WALLS: standing mud walls (host and guests; ow is only known on the host).
const MUD_WEAPON = 18; // weapon index of the class
const MUD_PUDDLES = [];
const MUD_TIDE_QUEUE = [];
const MUD_SLOWED = [];
const MUD_WALLS = [];
let mudNextWallId = 0;
// Radius of each block of a mud wall and the most space between two of them (as the common walls).
const MUD_WALL_RADIUS = 0.65;
const MUD_WALL_GAP = 1.2;
const MUD_COLOR_MID = 0x7a5230;
const MUD_COLOR_DARK = 0x4a301c;
const MUD_COLOR_LIGHT = 0xa8784a;
// Seconds the slow outlives the last frame an enemy spent inside the aura.
const MUD_LINGER = 0.15;

// --- Values shared by the code and the tooltips ---
const mudShieldVal = (pl = P) => MUD.shield.base + MUD.shield.perStack * (pl.mudN | 0);
const mudShieldDur = (pl = P) => MUD.shield.dur + MUD.shield.durLv * pl.lvl;
const mudRadius = () => MUD.shield.radius;
const mudRange = () => WPN[MUD_WEAPON].rng;
const mudHealK = () => MUD.shield.heal;

// --- Stacks ---
// The acting cultist hit an enemy: permanent max health. Crates, totems and skeletons give nothing.
function mudStack(enemy) {
  if (P.w != MUD_WEAPON) {
    return false;
  }
  if (enemy.t.crate || enemy.tot || enemy.skel) {
    return false;
  }
  if (enemy.pvp && (enemy.pl.dash > 0 || enemy.pl.inv > 0)) {
    return false;
  }
  mudGain(1);
  V_('mudstack', enemy.g.position.x, enemy.g.position.z, pid(P));
  return true;
}
// Adds the given number of stacks to the acting cultist.
function mudGain(amount) {
  if (!(amount > 0)) {
    return;
  }
  P.mudN = (P.mudN | 0) + amount;
  P.max += MUD.stack.hp * amount;
  if (!P.down) {
    P.hp += MUD.stack.hp * amount;
  }
}
// Removes up to the given number of stacks (and their max health, never killing) and returns how many were taken.
function mudSpend(amount) {
  const taken = Math.min(amount, P.mudN | 0);
  if (!(taken > 0)) {
    return 0;
  }
  P.mudN -= taken;
  P.max -= MUD.stack.hp * taken;
  if (!P.down) {
    P.hp = Math.max(1, P.hp - MUD.stack.hp * taken);
  }
  return taken;
}

// --- Basic attack: both fists full of mud, hitting all around ---
// The basic punch: a circular slam that hits everything around and grants stacks.
function mudAttack() {
  const weaponRow = WPN[MUD_WEAPON];
  const reach = mudRange();
  slash({ ...weaponRow, rng: reach });
  SFX.mudpunch();
  V_('mudslam', P.p.x, P.p.z, reach);
  arcHit(weaponRow.arc, reach, atkDmg(), MUD.basic.spread, MUD.basic.knockback, mudStack, true);
}

// --- Abilities: all of them cast the Living Shield ---
// Casts skill skillIndex: Exposure channels by itself, the other two cast a shield layer first.
function mudSkill(skillIndex) {
  if (skillIndex == 0) {
    mudExposure();
    return;
  }
  mudShield('s' + skillIndex);
  if (skillIndex == 1) {
    mudCharge();
  } else {
    mudTide();
  }
}
// Shields stack their points only: every cast is its own layer with its own duration. Returns the new layer.
function mudShield(source) {
  mudShieldSync(P);
  const points = mudShieldVal() * sustainMult(P);
  const duration = mudShieldDur() * TS;
  const layer = { v: points, t: duration, d: duration };
  tmShield(P, points, source);
  P.mudL.push(layer);
  P.mudSh += points;
  P.mudSrc = source;
  mudShieldClock(P);
  V_('mudshield', pid());
  return layer;
}
// Damage, thefts and shield breaks only lower the total (mudSh): take what is missing from the layers that end first.
// The layer of a Mud Exposure being charged is kept even when empty.
function mudShieldSync(pl) {
  const keptLayer = mudChargeLayer(pl);
  pl.mudSh = Math.max(0, pl.mudSh || 0);
  pl.mudL = pl.mudL || [];
  let lost = pl.mudL.reduce((total, layer) => total + layer.v, 0) - pl.mudSh;
  const layersByEnd = [...pl.mudL].sort((first, second) => first.t - second.t);
  for (const layer of layersByEnd) {
    if (!(lost > 0)) {
      break;
    }
    const taken = Math.min(layer.v, lost);
    layer.v -= taken;
    lost -= taken;
  }
  pl.mudL = pl.mudL.filter((layer) => layer.v > 1e-6 || layer === keptLayer);
}
// Copies the time left and full duration of the longest-lasting layer into mudShT / mudShD.
function mudShieldClock(pl) {
  let longest = null;
  for (const layer of pl.mudL) {
    if (!longest || layer.t > longest.t) {
      longest = layer;
    }
  }
  pl.mudShT = longest ? longest.t : 0;
  pl.mudShD = longest ? longest.d : 0;
}
// Runs the clock of every layer; one that ends takes only its own remaining points with it.
function mudShieldTick(dt) {
  mudShieldSync(P);
  const keptLayer = mudChargeLayer(P);
  P.mudL = P.mudL.filter((layer) => {
    layer.t -= dt;
    if (layer.t > 0 || layer === keptLayer) {
      return true;
    }
    P.mudSh -= layer.v;
    return false;
  });
  P.mudSh = P.mudL.length ? Math.max(0, P.mudSh) : 0;
  mudShieldClock(P);
}

// Slows an enemy, removing the share "lost" of its speed. Of everything applied in one frame the strongest wins.
function mudSlowApply(enemy, lost) {
  if (enemy.dead || enemy.t.crate || enemy.tot || enemy.skel) {
    return;
  }
  const speedKept = 1 - lost;
  if (enemy.mudSlowF === T) {
    enemy.mudSlowK = Math.min(enemy.mudSlowK, speedKept);
  } else {
    enemy.mudSlowK = speedKept;
  }
  enemy.mudSlowF = T;
  enemy.mudSlow = MUD_LINGER * TS;
}
// True when a living, non-dodging enemy overlaps the circle at (x,z) of the given radius.
function mudInside(enemy, x, z, radius) {
  if (enemy.dead || wlkDodged(enemy)) {
    return false;
  }
  return Math.hypot(enemy.g.position.x - x, enemy.g.position.z - z) < radius + enemy.cr;
}

// --- Skill 1: Mud Exposure ---
// Channels by itself; pressing the key again (see skillCast) releases it early. Attacks and Dirt Charge stay allowed.
// The radius grows with the charge fraction (see mudChargeFraction).
const mudExposureRadius = (charge, pl = P) =>
  nv(MUD.exposure, 0, pl).radius * (1 + (MUD.exposure.radiusMax - 1) * charge);
function mudExposureDamage() {
  const levelRow = nv(MUD.exposure, 0);
  return abilityDmg(levelRow.damage, levelRow.ap, 's0') * skillDmgMult();
}
// Charge goes from 0 (just pressed) to 1 (full).
const mudChargeFraction = (pl) => (pl.chg && pl.chg.kind == 'mud_exposure' ? chargeK(pl) : 0);
const mudExposureDurationMult = (charge) => 1 + (MUD.exposure.durMax - 1) * charge;
const mudExposureSlow = (charge) => MUD.exposure.slowMin + (MUD.exposure.slowMax - MUD.exposure.slowMin) * charge;
const mudSpeedMultiplier = (pl) => (pl.mudCone ? MUD.tide.vel : 1);
// Shield layer of the Mud Exposure that pl is charging (null when it is not charging one).
const mudChargeLayer = (pl) => (pl.chg && pl.chg.kind == 'mud_exposure' ? pl.chg.l : null);
// Skill 1: pays stacks, casts the shield and starts the channel.
function mudExposure() {
  const spent = mudSpend(MUD.exposure.stackCost);
  const layer = mudShield('s0');
  P.dest = null;
  chargeStart('mud_exposure', { l: layer, spent });
}
// Its shield layer grows with the charge (damage taken stays taken); rivals in reach lose part of theirs to it.
function mudChargeTick(charge, step) {
  const table = MUD.exposure;
  const maxCharge = charge.mx;
  mudShieldSync(P);
  const grow = ((charge.base * (table.shieldMax - 1) * step) / maxCharge) * sustainMult(P);
  charge.l.v += grow;
  P.mudSh += grow;
  tmShield(P, grow, 's0');
  const layerDuration = mudShieldDur() * TS;
  charge.l.t = layerDuration;
  charge.l.d = layerDuration;
  mudShieldClock(P);
  // The channeling pose gives way to the punch while one is swinging.
  P.cast = P.sw > 0 ? null : { k: 'raise', t: 0.2, d: 0.38 };
  const reach = mudExposureRadius(mudChargeFraction(P));
  for (const other of E) {
    if (other.pvp && !other.tot && !other.skel && !charge.robbed.has(other.pl) && mudInside(other, P.p.x, P.p.z, reach)) {
      mudSteal(charge, other.pl);
    }
  }
}
// Takes the same share from every shield pl is carrying and adds it to the cultist's.
function mudSteal(charge, pl) {
  const shieldBefore = shieldOf(pl);
  if (shieldBefore < 1) {
    return;
  }
  const keepFraction = 1 - MUD.exposure.steal;
  for (const shield of SHIELDS) {
    shield.scale(pl, keepFraction);
  }
  const stolen = shieldBefore - shieldOf(pl);
  const gained = stolen * sustainMult(P);
  charge.robbed.add(pl);
  charge.l.v += gained;
  P.mudSh += gained;
  tmShield(P, gained, 's0');
  pop(pl.p, '-' + nr(stolen) + ' 🛡', '#d8a870');
  pop(P.p, '+' + nr(gained) + ' 🛡', '#d8a870');
  V_('mudsteal', pid(pl), pid());
}
// Explosion, puddle, and its shield layer now lasts longer the longer it was charged.
function mudRelease(chargeFraction, charge) {
  P.cast = { k: 'shout', t: 0.38, d: 0.38 };
  const layerDuration = mudShieldDur() * mudExposureDurationMult(chargeFraction) * TS;
  charge.l.t = layerDuration;
  charge.l.d = layerDuration;
  mudShieldClock(P);
  tmRun('s0', null, () => {
    const radius = mudExposureRadius(chargeFraction);
    const x = P.p.x;
    const z = P.p.z;
    const damage = mudExposureDamage();
    const puddleDuration = MUD.exposure.puddle;
    MUD_PUDDLES.push({ x, z, r: radius, t: puddleDuration * TS, lost: mudExposureSlow(chargeFraction), ow: P });
    V_('mudboom', x, z, radius, puddleDuration);
    SFX.mudboom();
    let hitAny = false;
    for (const enemy of E) {
      if (mudInside(enemy, x, z, radius)) {
        hurt(enemy, damage);
        if (mudStack(enemy)) {
          hitAny = true;
        }
      }
    }
    if (hitAny) {
      mudGain(charge.spent * MUD.exposure.stackReturn);
    }
  });
}
// Host/solo: Mud Tide and the puddles.
function mudTick(dt) {
  mudTideWaves(dt);
  for (let index = MUD_PUDDLES.length - 1; index >= 0; index--) {
    const puddle = MUD_PUDDLES[index];
    puddle.t -= dt;
    if (puddle.t <= 0 || !PL.includes(puddle.ow)) {
      MUD_PUDDLES.splice(index, 1);
      continue;
    }
    withP(puddle.ow, () => {
      for (const enemy of E) {
        if (mudInside(enemy, puddle.x, puddle.z, puddle.r)) {
          mudSlowApply(enemy, puddle.lost);
        }
      }
    });
  }
}

// --- Skill 2: Dirt Charge ---
const mudRollRadius = (hitWall) => MUD.charge.radius * (hitWall ? 1 + MUD.charge.wall.radiusBonus : 1);
// Damage of the crash: the wall variant uses its own table row.
function mudRollDamage(hitWall) {
  const levelRow = nv(MUD.charge, 1);
  const damageRow = hitWall ? levelRow.wall : levelRow;
  return (abilityDmg(damageRow.damage, damageRow.ap, 's1') + damageRow.perStack * (P.mudN | 0)) * skillDmgMult();
}
// Skill 2: starts rolling toward the cursor.
function mudCharge() {
  faceCur();
  P.mudRoll = { a: P.g.rotation.y, left: MUD.charge.dist, turns: MUD.charge.redirect.max };
  P.dest = null;
  SFX.mudroll();
}
// Dash button while rolling: turns the ball (toward direction, else the cursor) and restarts the roll at full distance.
function mudRedirect(direction) {
  const roll = P.mudRoll;
  const cost = MUD.charge.redirect.cost;
  if (!(roll.turns > 0) || dashBars() < cost - 1e-9) {
    return;
  }
  spendDash(cost);
  roll.turns--;
  roll.left = MUD.charge.dist;
  if (direction) {
    P.g.rotation.y = Math.atan2(direction.x, direction.z);
  } else {
    faceCur();
  }
  roll.a = P.g.rotation.y;
}
// True when a ball at (x,z) heading (dirX,dirZ) runs into the obstacle. The edge of the map or ring is not one.
function mudAhead(obstacle, x, z, dirX, dirZ, radius) {
  if (Math.hypot(obstacle.x - x, obstacle.z - z) >= obstacle.r + radius) {
    return false;
  }
  return (obstacle.x - x) * dirX + (obstacle.z - z) * dirZ > 0;
}
// True when the ball runs into a pillar or a wall.
function mudWall(x, z, dirX, dirZ, radius) {
  const obstacles = [...nOB(x, z), ...nWL(x, z)];
  return obstacles.some((obstacle) => mudAhead(obstacle, x, z, dirX, dirZ, radius));
}
// Dirt Charge destroys the cultist's own mud wall on contact.
function mudBreakOwn(x, z, dirX, dirZ, radius) {
  for (let index = MUD_WALLS.length - 1; index >= 0; index--) {
    const wall = MUD_WALLS[index];
    if (wall.ow === P && wall.pts.some((block) => mudAhead(block, x, z, dirX, dirZ, radius))) {
      V_('mudwallbreak', wall.id);
    }
  }
}
// Advances the rolling ball in small substeps; crashes on enemies and walls, stops at the arena edge.
function mudRollTick(dt) {
  const roll = P.mudRoll;
  const table = MUD.charge;
  const arenaProxy = P.pvpE;
  // A root or a fear stops the ball without exploding (a stun cancels it through the interrupt hook).
  if (arenaProxy && (arenaProxy._rt > 0 || arenaProxy._fear > 0)) {
    P.mudRoll = null;
    return;
  }
  const dirX = Math.sin(roll.a);
  const dirZ = Math.cos(roll.a);
  const travel = Math.min(roll.left, (table.vel * dt) / TS);
  const substeps = Math.max(1, Math.ceil(travel / 0.3));
  const substepLength = travel / substeps;
  P.g.rotation.y = roll.a;
  roll.left -= travel;
  for (let step = 0; step < substeps; step++) {
    if (E.some((other) => !other.t.crate && mudInside(other, P.p.x, P.p.z, PCR))) {
      mudCrash(false);
      return;
    }
    const x = P.p.x + dirX * substepLength;
    const z = P.p.z + dirZ * substepLength;
    if (mudWall(x, z, dirX, dirZ, PCR)) {
      mudBreakOwn(x, z, dirX, dirZ, PCR);
      mudCrash(true);
      return;
    }
    if (Math.hypot(x, z) > (ARENA.on ? ARENA.R - PCR : AR - 1)) {
      P.mudRoll = null;
      return;
    }
    P.p.x = x;
    P.p.z = z;
  }
  if (roll.left <= 0) {
    P.mudRoll = null;
  }
}
// The ball explodes: damage and stacks around it plus a slowing puddle; hitting a wall cuts the cooldown.
function mudCrash(hitWall) {
  P.mudRoll = null;
  P.cast = { k: 'shout', t: 0.38, d: 0.38 };
  if (hitWall) {
    P.cd[1] *= 1 - MUD.charge.wall.cdCut;
  }
  tmRun('s1', null, () => {
    const levelRow = nv(MUD.charge, 1);
    const radius = mudRollRadius(hitWall);
    const x = P.p.x;
    const z = P.p.z;
    const damage = mudRollDamage(hitWall);
    MUD_PUDDLES.push({ x, z, r: radius, t: levelRow.puddle * TS, lost: levelRow.slow, ow: P });
    V_('mudcrash', x, z, radius, hitWall ? 1 : 0);
    V_('mudpuddle', x, z, radius, levelRow.puddle);
    SFX.mudboom();
    for (const enemy of E) {
      if (mudInside(enemy, x, z, radius)) {
        hurt(enemy, damage);
        mudStack(enemy);
      }
    }
  });
}

// --- Skill 3: Mud Tide ---
const mudTideRange = () => MUD.tide.range;
const mudTideDamage = () => {
  const levelRow = nv(MUD.tide, 2);
  return (abilityDmg(levelRow.damage, levelRow.ap, 's2') + levelRow.perStack * (P.mudN | 0)) * skillDmgMult();
};
// Skill 3: starts channeling the cone.
function mudTide() {
  P.mudCone = { t: 0 };
  P.dest = null;
  aimCur(0.2);
}
// The cultist keeps facing the cursor; the cone goes wherever they aim when the channel ends.
function mudTideTick(dt) {
  const channel = P.mudCone;
  const arenaProxy = P.pvpE;
  const maxTime = MUD.tide.channel * TS;
  channel.t += dt;
  aimCur(0.2);
  P.cast = { k: 'raise', t: 0.2, d: 0.38 };
  // A fear or a silence sets it off early (a stun cancels it through the interrupt hook).
  const isInterrupted = arenaProxy && (arenaProxy._fear > 0 || arenaProxy._sil > 0);
  if (channel.t >= maxTime || isInterrupted) {
    mudTideRelease();
  }
}
// Ends the channel and queues the waves of the cone toward the cursor.
function mudTideRelease() {
  P.mudCone = null;
  faceCur();
  P.cast = { k: 'shout', t: 0.38, d: 0.38 };
  const levelRow = nv(MUD.tide, 2);
  MUD_TIDE_QUEUE.push({
    ow: P, // owner
    x: P.p.x, // origin
    z: P.p.z,
    a: P.g.rotation.y, // heading
    len: mudTideRange(), // cone length
    n: 0, // next wave index
    t: 0, // time until the next wave
    d: mudTideDamage(), // damage per wave
    slow: levelRow.slow, // speed fraction lost
    hit: new Set(), // enemies already hit
  });
}
// Wave n covers its band of the cone; the last one leaves the wall behind.
function mudWave(tide) {
  const table = MUD.tide;
  const band = tide.len / table.waves;
  const innerRadius = band * tide.n;
  const outerRadius = innerRadius + band;
  const halfAngle = (table.angle * PI) / 360;
  V_('mudwave', tide.x, tide.z, tide.a, innerRadius, outerRadius, halfAngle);
  SFX.mudboom();
  tmRun('s2', null, () => {
    for (const enemy of E) {
      if (!mudInside(enemy, tide.x, tide.z, outerRadius)) {
        continue;
      }
      const offsetX = enemy.g.position.x - tide.x;
      const offsetZ = enemy.g.position.z - tide.z;
      const angleDiff = Math.atan2(offsetX, offsetZ) - tide.a;
      const isBehindBand = Math.hypot(offsetX, offsetZ) < innerRadius - enemy.cr;
      const isOutsideCone = Math.abs(Math.atan2(Math.sin(angleDiff), Math.cos(angleDiff))) > halfAngle;
      if (isBehindBand || isOutsideCone) {
        continue;
      }
      const isRepeatHit = tide.hit.has(enemy);
      tide.hit.add(enemy);
      hurt(enemy, tide.d * (isRepeatHit ? table.repeat : 1));
      if (!isRepeatHit) {
        mudStack(enemy);
      }
      MUD_SLOWED.push({ e: enemy, ow: P, t: table.slowDur * TS, lost: tide.slow });
    }
  });
  tide.n++;
  if (tide.n < table.waves) {
    return;
  }
  const wallId = ++mudNextWallId;
  V_('mudwall', wallId, tide.x, tide.z, tide.a, tide.len, halfAngle, table.wall);
  const wall = MUD_WALLS.find((candidate) => candidate.id == wallId);
  if (wall) {
    wall.ow = P;
  }
}
// Fires the due waves of every queued tide and keeps the enemies they slowed slowed.
function mudTideWaves(dt) {
  for (let index = MUD_TIDE_QUEUE.length - 1; index >= 0; index--) {
    const tide = MUD_TIDE_QUEUE[index];
    if (!PL.includes(tide.ow)) {
      MUD_TIDE_QUEUE.splice(index, 1);
      continue;
    }
    tide.t -= dt;
    if (tide.t > 0) {
      continue;
    }
    tide.t += MUD.tide.gap * TS;
    withP(tide.ow, () => mudWave(tide));
    if (tide.n >= MUD.tide.waves) {
      MUD_TIDE_QUEUE.splice(index, 1);
    }
  }
  for (let index = MUD_SLOWED.length - 1; index >= 0; index--) {
    const slowed = MUD_SLOWED[index];
    slowed.t -= dt;
    if (slowed.t <= 0 || slowed.e.dead || !PL.includes(slowed.ow)) {
      MUD_SLOWED.splice(index, 1);
      continue;
    }
    withP(slowed.ow, () => mudSlowApply(slowed.e, slowed.lost));
  }
}
// Blocks of a wall along the arc of radius len; the ones that would fall outside the map or ring are left out.
function mudWallPts(x, z, heading, len, halfAngle) {
  const blockCount = Math.max(1, Math.ceil((len * halfAngle * 2) / MUD_WALL_GAP));
  const limit = (ARENA.on ? ARENA.R : AR) - 0.5;
  const blocks = [];
  for (let index = 0; index <= blockCount; index++) {
    const blockAngle = heading - halfAngle + (halfAngle * 2 * index) / blockCount;
    const blockX = x + Math.sin(blockAngle) * len;
    const blockZ = z + Math.cos(blockAngle) * len;
    if (Math.hypot(blockX, blockZ) < limit) {
      blocks.push({ x: blockX, z: blockZ, r: MUD_WALL_RADIUS });
    }
  }
  return blocks;
}
// Removes the wall at the given index from the list and from the common walls; returns it.
function mudWallDrop(index) {
  const wall = MUD_WALLS.splice(index, 1)[0];
  kill(wall.g);
  for (const block of wall.pts) {
    const wallIndex = WL.indexOf(block);
    if (wallIndex >= 0) {
      WL.splice(wallIndex, 1);
    }
  }
  wallsChanged(wall.pts);
  return wall;
}
// Dust and chunks where each block of a wall falls apart.
function mudWallCrumble(wall) {
  for (const block of wall.pts) {
    puff(block.x, block.z, 0.8, MUD_COLOR_MID, 5);
    for (let index = 0; index < 5; index++) {
      const color = index % 2 ? MUD_COLOR_MID : MUD_COLOR_DARK;
      BITS.add(
        particle(block.x + rnd(-0.5, 0.5), rnd(0.3, 1.4), block.z + rnd(-0.5, 0.5), color, {
          size: rnd(0.15, 0.32),
          vx: rnd(-3, 3),
          vy: rnd(1, 5),
          vz: rnd(-3, 3),
        })
      );
    }
  }
}
// Host and guests: the walls rise, stand and crumble.
function mudWallTick(dtGame) {
  for (let index = MUD_WALLS.length - 1; index >= 0; index--) {
    const wall = MUD_WALLS[index];
    wall.t -= dtGame;
    wall.age += dtGame / TS;
    wall.g.position.y = -1.6 * Math.max(0, 1 - wall.age / 0.18);
    if (wall.t <= 0) {
      mudWallCrumble(mudWallDrop(index));
    }
  }
}

// --- Per frame for the acting player (updPlayer) ---
function mudPlayerTick(dt) {
  if (P.w != MUD_WEAPON) {
    return;
  }
  if (P.mudRoll) {
    mudRollTick(dt);
  }
  if (P.mudCone) {
    mudTideTick(dt);
  }
  P.mudCn = P.mudCone ? mudTideRange() : 0;
  P.mudRolling = P.mudRoll ? 1 : 0;
  P.mudRing = P.chg ? mudExposureRadius(mudChargeFraction(P)) : 0;
  if (!(P.mudShT > 0)) {
    return;
  }
  mudShieldTick(dt);
  // Every layer ran out or the shield was destroyed: the aura ends with it (a charge in progress rebuilds it).
  if (!(P.mudSh > 0)) {
    return;
  }
  const shieldTable = MUD.shield;
  const auraRadius = mudRadius();
  let slowedCount = 0;
  for (const enemy of E) {
    if (enemy.t.crate || enemy.tot || enemy.skel || !mudInside(enemy, P.p.x, P.p.z, auraRadius)) {
      continue;
    }
    slowedCount++;
    mudSlowApply(enemy, shieldTable.slow);
  }
  if (slowedCount && !P.down) {
    tmHeal(P, (P.max * mudHealK() * slowedCount * dt) / TS, P.mudSrc || 'p');
  }
}
// Per target, per frame (enemyStep / arenaTick).
function mudStatus(enemy, dt) {
  if (enemy.mudSlow > 0) {
    enemy.mudSlow -= dt;
  }
}
// Drops the shield; the stacks are permanent.
function mudEnd(pl) {
  pl.mudL = [];
  pl.mudSh = 0;
  pl.mudShT = 0;
  pl.mudRing = 0;
  pl.mudRolling = 0;
  pl.mudCn = 0;
  pl.mudRoll = null;
  pl.mudCone = null;
}

// --- Bots: cast any ready ability when an enemy is close ---
// True when the bot may cast skill skillIndex now; isNear = an enemy is inside the shield with no shield up.
function mudBotCanCast(me, skillIndex, targetDistance, isNear) {
  if (!me.up[skillIndex] || me.cd[skillIndex] > 0) {
    return false;
  }
  if (me.chg && skillIndex != 1) {
    return false;
  }
  if (skillIndex == 1) {
    return targetDistance < MUD.charge.dist - 2;
  }
  if (skillIndex == 2) {
    return targetDistance < mudTideRange(me) - 1;
  }
  if (!isNear) {
    return false;
  }
  return me.hp > mcost(me.w, 0, me.up[0]);
}
// Bot hook: casts the first ready ability (charge, tide, exposure) when the target is close.
function mudBot(me, target, targetDistance) {
  if (!target || me.mudRoll || me.mudCone) {
    return;
  }
  const isNear = targetDistance < mudRadius(me) + 2 && !(me.mudSh > 0);
  const skillIndex = [1, 2, 0].find((candidate) => mudBotCanCast(me, candidate, targetDistance, isNear));
  if (skillIndex != null) {
    skill(skillIndex);
  }
}

// --- Texts: every number comes from the same helpers and tables the code uses ---
const mudDec = (value) => String(+value.toFixed(2)).replace('.', I18N.dec);
// Living Shield description.
function mudShieldText() {
  const table = MUD.shield;
  return tl('passive.mud_shield_desc', [
    mudDec(table.base),
    mudDec(table.perStack),
    nr(mudShieldVal()),
    mudDec(table.dur),
    mudDec(table.durLv),
    mudDec(mudShieldDur()),
    mudDec(mudRadius()),
    mudDec(100 * table.slow),
    mudDec(100 * mudHealK()),
    mudDec(P.max * mudHealK()),
  ]);
}
// Mud Tide tooltip.
function mudTideText() {
  const table = MUD.tide;
  const levelRow = nv(table, 2);
  const skillMult = skillDmgMult();
  const damage = mudTideDamage();
  return tl('skill.mud_tide_desc', [
    mudDec(table.channel),
    mudDec(100 * table.vel),
    table.waves,
    mudDec(mudTideRange()),
    mudDec(table.angle),
    mudDec(table.gap),
    nr(damage),
    mudDec(table.perStack * skillMult),
    P.mudN | 0,
    apTxt(table.ap * skillMult),
    nr(damage * table.repeat),
    mudDec(100 * table.repeat),
    mudDec(100 * levelRow.slow),
    mudDec(table.slowDur),
    mudDec(table.wall),
    MUD.stack.hp,
  ]);
}
// Mud Exposure tooltip.
function mudExposureText() {
  const table = MUD.exposure;
  const skillMult = skillDmgMult();
  return tl('skill.mud_exposure_desc', [
    mudDec(100 * table.hpCost),
    mudDec(table.charge),
    mudDec(100 * table.vel),
    mudDec(table.shieldMax),
    mudDec(mudExposureRadius(0)),
    mudDec(100 * table.steal),
    nr(mudExposureDamage()),
    apTxt(table.ap * skillMult),
    mudDec(table.puddle),
    mudDec(100 * table.slowMin),
    mudDec(100 * table.slowMax),
    MUD.stack.hp,
    mudDec(mudExposureRadius(1)),
    mudDec(table.radiusMax),
    table.stackCost,
    table.stackCost * table.stackReturn,
    mudDec(table.durMax),
  ]);
}
// Dirt Charge tooltip.
function mudChargeText() {
  const table = MUD.charge;
  const levelRow = nv(table, 1);
  const skillMult = skillDmgMult();
  const stacks = P.mudN | 0;
  return tl('skill.mud_charge_desc', [
    table.dist,
    mudDec(table.vel),
    mudDec(mudRollRadius(false)),
    nr(mudRollDamage(false)),
    mudDec(table.perStack * skillMult),
    stacks,
    apTxt(table.ap * skillMult),
    mudDec(mudRollRadius(true)),
    nr(mudRollDamage(true)),
    mudDec(table.wall.perStack * skillMult),
    apTxt(table.wall.ap * skillMult),
    mudDec(100 * table.wall.cdCut),
    MUD.stack.hp,
    mudDec(levelRow.puddle),
    mudDec(100 * levelRow.slow),
    table.redirect.max,
    mudDec(table.redirect.cost),
  ]);
}
// Passive (Living Mud) description.
function mudPassiveText() {
  return tl('passive.living_mud_desc', [
    MUD.stack.hp,
    MUD.coat.full,
    P.mudN | 0,
    mudDec(MUD.dash.cooldownMult),
    mudDec(stRT() / TS),
    mudShieldText(),
  ]);
}
// Basic attack tooltip.
function mudBasicText() {
  return tl('levelup.mud_basic', [nr(atkDmg()), mudDec(mudRange()), MUD.stack.hp]);
}

// --- Visuals (host and guests) ---
// Per player: the clumps of mud stuck on the figure and the Living Shield aura.
const MUD_VISUALS = new Map();
// Clump number index sits on a golden-angle spiral around the body, so new ones never move the old ones.
function mudClump(index) {
  const angle = index * 2.39996;
  const unit = (index * 0.61803) % 1;
  const height = 0.25 + unit * 1.75;
  const radius = (height > 1.7 ? 0.3 : 0.44) + ((index * 0.37) % 1) * 0.08;
  const size = 0.07 + ((index * 0.53) % 1) * 0.07;
  const color = [MUD_COLOR_MID, MUD_COLOR_DARK, MUD_COLOR_LIGHT][index % 3];
  const clump = mesh(geo('Icosahedron', 1, 0), 0, Math.sin(angle) * radius, height, Math.cos(angle) * radius * 0.8, M(color));
  clump.scale.set(size, size * 0.75, size);
  clump.rotation.set(angle, unit * 6, 0);
  return clump;
}
// The ball of mud the cultist becomes while charging.
function mudBall() {
  const ball = new THREE.Group();
  const core = new THREE.Group();
  core.add(mesh(geo('Icosahedron', 1, 2), 0, 0, 0, 0, M(MUD_COLOR_MID)));
  for (let index = 0; index < 22; index++) {
    const lumpY = 1 - (2 * (index + 0.5)) / 22;
    const ringRadius = Math.sqrt(1 - lumpY * lumpY);
    const angle = index * 2.39996;
    const size = 0.22 + ((index * 0.53) % 1) * 0.16;
    const color = [MUD_COLOR_DARK, MUD_COLOR_MID, MUD_COLOR_DARK, MUD_COLOR_LIGHT][index % 4];
    const lump = mesh(
      geo('Icosahedron', 1, 1),
      0,
      Math.cos(angle) * ringRadius * 0.82,
      lumpY * 0.82,
      Math.sin(angle) * ringRadius * 0.82,
      M(color)
    );
    lump.scale.set(size, size * 0.8, size);
    core.add(lump);
  }
  ball.add(core);
  ball.userData.core = core;
  S.add(ball);
  return ball;
}
// Flat sector of radius len pointing along +z, with its edge marked by dots.
function mudCone(len) {
  const cone = new THREE.Group();
  const halfAngle = (MUD.tide.angle * PI) / 360;
  cone.add(flat(geo('Circle', 1, 24, -PI / 2 - halfAngle, halfAngle * 2), fx(MUD_COLOR_DARK, 0.3, { depthWrite: false })));
  cone.children[0].scale.set(len, len, 1);
  for (let wave = 1; wave <= MUD.tide.waves; wave++) {
    const waveRadius = (len * wave) / MUD.tide.waves;
    const arc = geo('Ring', 0.97, 1, 24, 1, -PI / 2 - halfAngle, halfAngle * 2);
    cone.add(flat(arc, fx(MUD_COLOR_LIGHT, 0.9, { depthWrite: false }), 0, 0.01, 0));
    cone.children[wave].scale.set(waveRadius, waveRadius, 1);
  }
  S.add(cone);
  return cone;
}
// Rolls the ball along the path and leaves the ground muddy behind it. Returns true while it replaces the figure.
function mudRollFx(pl, visual) {
  const isRolling = !!pl.mudRolling && !pl.down && !pl.gone && !stlHidden(pl);
  const position = pl.p;
  if (!isRolling) {
    if (visual.ball) {
      kill(visual.ball);
      visual.ball = null;
      pl.g.visible = !pl.gone && !stlHidden(pl);
    }
    return false;
  }
  const ballRadius = 1.1;
  if (!visual.ball) {
    visual.ball = mudBall();
    visual.last = { x: position.x, z: position.z };
    visual.trail = 0;
    decal('splat', position.x, position.z, ballRadius * 1.2, MUD_COLOR_DARK, { life: 3, alpha: 0.9 });
  }
  const moveX = position.x - visual.last.x;
  const moveZ = position.z - visual.last.z;
  const moved = Math.hypot(moveX, moveZ);
  const ball = visual.ball;
  visual.last = { x: position.x, z: position.z };
  ball.position.set(position.x, ballRadius, position.z);
  ball.scale.setScalar(ballRadius);
  if (moved > 0.001) {
    ball.rotation.y = Math.atan2(moveX, moveZ);
    ball.userData.core.rotation.x += moved / ballRadius;
    visual.trail += moved;
  }
  while (visual.trail > 0.8) {
    visual.trail -= 0.8;
    decal(
      'splat',
      position.x + rnd(-0.3, 0.3),
      position.z + rnd(-0.3, 0.3),
      ballRadius * rnd(0.8, 1.2),
      MUD_COLOR_DARK,
      { life: 3, alpha: 1 }
    );
    for (let index = 0; index < 4; index++) {
      BITS.add(
        particle(position.x, 0.3, position.z, index % 2 ? MUD_COLOR_MID : MUD_COLOR_DARK, {
          size: rnd(0.1, 0.2),
          vx: rnd(-4, 4),
          vy: rnd(2, 5),
          vz: rnd(-4, 4),
        })
      );
    }
  }
  pl.g.visible = false;
  return true;
}
// Living Shield aura (in the style of the Bard's songs): the edge is the real reach of the slow; inside it arcs turn
// and pulses travel to the edge, and small balls of mud circle it. The fill is faint so the puddles stay visible.
const MUD_BALLS = 28;
// A small ball of mud: a core with two lumps stuck on it.
function mudOrb(index) {
  const orb = new THREE.Group();
  const addLump = (x, y, z, size, color) => {
    const lump = mesh(geo('Icosahedron', 1, 1), 0, x, y, z, M(color));
    lump.scale.set(size, size * 0.85, size);
    orb.add(lump);
  };
  addLump(0, 0, 0, 0.18, index % 2 ? MUD_COLOR_MID : MUD_COLOR_DARK);
  addLump(0.13, 0.07, 0.02, 0.09, MUD_COLOR_LIGHT);
  addLump(-0.1, -0.06, 0.09, 0.08, index % 2 ? MUD_COLOR_DARK : MUD_COLOR_MID);
  return orb;
}
// The ground part is built with radius 1 and scaled to the reach; the balls stay outside it so they keep their shape.
function mudAura() {
  const root = new THREE.Group();
  const ground = new THREE.Group();
  root.add(ground);
  const addDisc = (parent, geometry, color, opacity, y) => {
    const disc = flat(geometry, fx(color, opacity, { depthWrite: false }), 0, y, 0);
    disc.userData.op = opacity;
    parent.add(disc);
    return disc;
  };
  const ring = (innerRadius, outerRadius, arc = PI * 2, startAngle = 0) =>
    geo('Ring', innerRadius, outerRadius, 64, 1, startAngle, arc);
  addDisc(ground, geo('Circle', 1, 64), MUD_COLOR_LIGHT, 0.06, 0);
  addDisc(ground, ring(0.955, 1), MUD_COLOR_LIGHT, 0.85, 0.01);
  addDisc(ground, ring(0.935, 0.955), MUD_COLOR_DARK, 0.7, 0.012);
  const spin = new THREE.Group();
  ground.add(spin);
  for (let index = 0; index < 3; index++) {
    addDisc(spin, ring(0.85, 0.87, PI * 0.45, (index * PI * 2) / 3), MUD_COLOR_MID, 0.55, 0.02);
  }
  const pulses = [0, 1].map(() => addDisc(ground, ring(0.9, 1), MUD_COLOR_LIGHT, 0.35, 0.015));
  const balls = [];
  for (let index = 0; index < MUD_BALLS; index++) {
    const orb = mudOrb(index);
    balls.push(orb);
    root.add(orb);
  }
  S.add(root);
  return { g: root, ground, spin, pulses, balls, age: 0 };
}
// Animates the aura around position; reach = radius of the aura.
function mudAuraStep(aura, position, reach, dt) {
  const time = T / TS;
  aura.age += dt;
  const grow = Math.min(1, aura.age / 0.22);
  const orbit = reach - 0.12;
  aura.g.position.set(position.x, 0.13, position.z);
  aura.g.scale.set(grow, 1, grow);
  aura.ground.scale.set(reach, 1, reach);
  aura.spin.rotation.y = time * 1.1;
  aura.pulses.forEach((pulse, index) => {
    const phase = (time * 0.9 + index * 0.5) % 1;
    const scale = 0.15 + 0.85 * phase;
    pulse.scale.set(scale, scale, 1);
    pulse.material.opacity = pulse.userData.op * (1 - phase);
  });
  aura.balls.forEach((ball, index) => {
    const angle = time * 1.2 + (index * PI * 2) / aura.balls.length;
    ball.position.set(
      Math.cos(angle) * orbit,
      0.6 + 0.25 * Math.sin(time * 3.5 + index * 1.9),
      Math.sin(angle) * orbit
    );
    ball.rotation.set(time * 3 + index, -angle, time * 2 + index * 2);
  });
  // Drops falling off the balls.
  if (often(9, dt)) {
    const ballPosition = aura.balls[Math.floor(Math.random() * aura.balls.length)].position;
    BITS.add(
      particle(
        position.x + ballPosition.x * grow,
        ballPosition.y,
        position.z + ballPosition.z * grow,
        Math.random() < 0.5 ? MUD_COLOR_MID : MUD_COLOR_DARK,
        {
          size: rnd(0.06, 0.11),
          vx: 0,
          vy: 0,
          vz: 0,
        }
      )
    );
  }
}
// Detaches a mesh from its parent, if it has one.
function mudUnstick(object) {
  if (object.parent) {
    object.parent.remove(object);
  }
}
// Frees every visual of one player (cone, ball, reach marker, aura and mud clumps).
function mudDropFx(visual) {
  if (visual.cone) {
    kill(visual.cone);
  }
  visual.cone = null;
  visual.clumps.forEach(mudUnstick);
  if (visual.ball) {
    kill(visual.ball);
  }
  visual.ball = null;
  if (visual.reach) {
    kill(visual.reach);
  }
  visual.reach = null;
  if (visual.aura) {
    kill(visual.aura.g);
  }
  visual.clumps.length = 0;
  visual.aura = null;
}
// Bare footprints left while walking, only for looks: one every MUD_FOOT_STEP of ground, MUD_FOOT_SIDE to each side
// of the path, gone after MUD_FOOT_LIFE seconds. A longer move than MUD_FOOT_JUMP in one frame is a teleport.
const MUD_FOOT_LIFE = 2;
const MUD_FOOT_STEP = 0.6;
const MUD_FOOT_SIDE = 0.2;
const MUD_FOOT_JUMP = 1.5;
// Sole and toes pointing to the top of the canvas; painted white and tinted by the material.
function mudFootTex() {
  return memo('mudfoot', () =>
    canvasTex(64, (context) => {
      context.fillStyle = '#fff';
      const oval = (x, y, radiusX, radiusY) => {
        context.beginPath();
        context.ellipse(x, y, radiusX, radiusY, 0, 0, PI * 2);
        context.fill();
      };
      oval(0, -3, 13, 12);
      oval(0, 8, 9, 11);
      oval(0, 19, 10, 10);
      for (let toe = 0; toe < 4; toe++) {
        oval(-11 + toe * 7.3, -21 + Math.abs(toe - 1) * 2.4, 3.4, 4.4);
      }
    })
  );
}
// heading = direction of the walk; side = offset to the right (negative) or left of the path, which also mirrors the foot.
function mudFootprint(x, z, heading, side) {
  const print = flat(
    geo('Plane', 2, 2),
    tintMat(MUD_COLOR_DARK, mudFootTex()),
    x + Math.cos(heading) * side,
    0.075,
    z - Math.sin(heading) * side
  );
  print.rotation.z = heading + PI;
  print.scale.set(side < 0 ? -0.3 : 0.3, 0.3, 1);
  print.renderOrder = 1;
  vobj(print, MUD_FOOT_LIFE, (effect, progress) => {
    print.material.opacity = 0.85 * Math.min(1, (1 - progress) * 2.5);
  });
}
// Leaves alternating footprints while the cultist walks.
function mudFootFx(pl, visual) {
  const position = pl.p;
  if (pl.down || pl.gone || stlHidden(pl) || pl.mudRolling || pl.dash > 0 || airborne(pl)) {
    visual.foot = null;
    return;
  }
  const foot = visual.foot;
  if (!foot) {
    visual.foot = { x: position.x, z: position.z, d: 0, side: 1 };
    return;
  }
  const moveX = position.x - foot.x;
  const moveZ = position.z - foot.z;
  const moved = Math.hypot(moveX, moveZ);
  foot.x = position.x;
  foot.z = position.z;
  if (moved > MUD_FOOT_JUMP) {
    foot.d = 0;
    return;
  }
  foot.d += moved;
  if (foot.d < MUD_FOOT_STEP || moved < 0.001) {
    return;
  }
  foot.d %= MUD_FOOT_STEP;
  foot.side = -foot.side;
  mudFootprint(position.x, position.z, Math.atan2(moveX, moveZ), foot.side * MUD_FOOT_SIDE);
}
// Swaps in the body meshes of the mud stage that matches the stacks. Only geometries change, so materials, bones and
// gear stay as they are.
function mudDress(pl) {
  const userData = pl.g.userData;
  const coat = MUD.coat;
  const stage = Math.min(coat.steps, Math.floor(((pl.mudN | 0) * coat.steps) / coat.full));
  if (!userData.skin || stage === (userData.mudStage | 0)) {
    return;
  }
  userData.mudStage = stage;
  const stageSkin = fig({ ...userData.opts, mud: stage }).userData.skin;
  userData.skin.forEach((skinMesh, index) => {
    skinMesh.geometry = stageSkin[index].geometry;
  });
}
// Per frame for every cultist (host and guests): coat, footprints, clumps, aura, reach ring, cone and drips.
function mudPlayerFx(pl, dt) {
  mudDress(pl);
  let visual = MUD_VISUALS.get(pl);
  if (!visual) {
    visual = { clumps: [] };
    MUD_VISUALS.set(pl, visual);
    for (let variant = 0; variant < MUD_VARIANTS; variant++) {
      mudTex(variant);
    }
  }
  const stacks = pl.mudN | 0;
  const position = pl.p;
  mudFootFx(pl, visual);
  const wantedClumps = Math.min(MUD.particles.max, stacks);
  while (visual.clumps.length < wantedClumps) {
    const clump = mudClump(visual.clumps.length);
    pl.g.add(clump);
    visual.clumps.push(clump);
  }
  while (visual.clumps.length > wantedClumps) {
    mudUnstick(visual.clumps.pop());
  }
  const isHidden = pl.down || pl.gone || stlHidden(pl);
  const isRolling = mudRollFx(pl, visual);
  const showAura = !isHidden && !isRolling && pl.mudSh > 0;
  if (showAura) {
    const auraRadius = mudRadius(pl);
    if (!visual.aura) {
      visual.aura = mudAura();
    }
    mudAuraStep(visual.aura, position, auraRadius, dt);
    if (often(18, dt)) {
      const angle = rnd(0, PI * 2);
      const distance = rnd(0.3, auraRadius);
      BITS.add(
        particle(
          position.x + Math.cos(angle) * distance,
          0.15,
          position.z + Math.sin(angle) * distance,
          Math.random() < 0.5 ? MUD_COLOR_MID : MUD_COLOR_LIGHT,
          {
            size: rnd(0.08, 0.15),
            vy: rnd(1.5, 3),
            vx: 0,
            vz: 0,
          }
        )
      );
    }
  } else if (visual.aura) {
    kill(visual.aura.g);
    visual.aura = null;
  }
  // Reach of the Mud Exposure being charged, shown to everyone.
  const reachRadius = isHidden ? 0 : pl.mudRing || 0;
  if (reachRadius) {
    if (!visual.reach) {
      visual.reach = marker(0, 0, 1, 0.1, MUD_COLOR_DARK, 0.95, 0.22);
    }
    visual.reach.position.set(position.x, 0.12, position.z);
    visual.reach.scale.setScalar(reachRadius);
    if (often(30, dt)) {
      const angle = rnd(0, PI * 2);
      const life = 0.35;
      glow(
        position.x + Math.cos(angle) * reachRadius,
        rnd(0.2, 0.8),
        position.z + Math.sin(angle) * reachRadius,
        MUD_COLOR_LIGHT,
        {
          vx: (-Math.cos(angle) * reachRadius) / life,
          vz: (-Math.sin(angle) * reachRadius) / life,
          size: 0.3,
          life,
        }
      );
    }
  } else if (visual.reach) {
    kill(visual.reach);
    visual.reach = null;
  }
  // Cone of the Mud Tide being channeled, shown to everyone; it follows the aim.
  const coneLength = isHidden ? 0 : pl.mudCn || 0;
  if (coneLength) {
    if (!visual.cone || visual.cl !== coneLength) {
      if (visual.cone) {
        kill(visual.cone);
      }
      visual.cl = coneLength;
      visual.cone = mudCone(coneLength);
    }
    visual.cone.position.set(position.x, 0.13, position.z);
    visual.cone.rotation.y = pl.g.rotation.y;
  } else if (visual.cone) {
    kill(visual.cone);
    visual.cone = null;
  }
  // Mud dripping off the body, more with every stack.
  if (!isHidden && stacks && often(Math.min(MUD.particles.dripMax, stacks * MUD.particles.drip), dt)) {
    const angle = rnd(0, PI * 2);
    const distance = rnd(0.3, 0.6);
    BITS.add(
      particle(
        position.x + Math.cos(angle) * distance,
        rnd(0.6, 1.9),
        position.z + Math.sin(angle) * distance,
        Math.random() < 0.6 ? MUD_COLOR_MID : MUD_COLOR_DARK,
        {
          size: rnd(0.07, 0.13),
          vy: 0,
          vx: 0,
          vz: 0,
        }
      )
    );
  }
}
// Per frame visuals for walls and for every cultist; frees the visuals of players that left.
function mudFxTick(dtGame) {
  mudWallTick(dtGame);
  const dt = dtGame / TS;
  for (const pl of PL) {
    if (pl.w == MUD_WEAPON) {
      mudPlayerFx(pl, dt);
    }
  }
  for (const [pl, visual] of MUD_VISUALS) {
    if (!PL.includes(pl)) {
      mudDropFx(visual);
      MUD_VISUALS.delete(pl);
    }
  }
}
// Clears puddles, waves, slowed enemies, walls and visuals (arena reset).
function mudReset() {
  MUD_PUDDLES.length = 0;
  MUD_TIDE_QUEUE.length = 0;
  MUD_SLOWED.length = 0;
  while (MUD_WALLS.length) {
    mudWallDrop(0);
  }
  for (const visual of MUD_VISUALS.values()) {
    mudDropFx(visual);
  }
  MUD_VISUALS.clear();
}

// --- Muddy ground of the puddles ---
// Half side of the painted square, in puddle radii: leaves room for the ragged edge and the stray drops.
const MUD_PAD = 1.2;
const MUD_VARIANTS = 2;
// Smoothstep of x between edgeStart and edgeEnd.
function mudStep(edgeStart, edgeEnd, x) {
  const fraction = Math.max(0, Math.min(1, (x - edgeStart) / (edgeEnd - edgeStart)));
  return fraction * fraction * (3 - 2 * fraction);
}
const mudMix = (from, to, fraction) => from + (to - from) * fraction;
// Paints variant number variant once onto context: churned wet earth with a ragged edge (on average at the real radius),
// standing water, footprints and pebbles. half = half side of the canvas in pixels.
function mudPaint(variant, context, half) {
  const size = half * 2;
  const imageData = context.createImageData(size, size);
  const pixels = imageData.data;
  const heightMap = new Float32Array(size * size);
  const waterMap = new Float32Array(size * size);
  const seedOffset = variant * 17.3;
  const toLocal = (pixel) => ((pixel - half) / half) * MUD_PAD;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const localX = toLocal(x);
      const localY = toLocal(y);
      const index = y * size + x;
      if (localX * localX + localY * localY > 1.7) {
        continue;
      }
      const water = mudStep(0.52, 0.565, fbm(localX * 2.1 + seedOffset + 9, localY * 2.1 + seedOffset + 4, 3));
      const warpedX = localX * 3.4 + (fbm(localX * 2 + seedOffset, localY * 2 + 7, 2) - 0.5) * 2.4;
      const warpedY = localY * 3.4 + (fbm(localX * 2 + 5, localY * 2 + seedOffset, 2) - 0.5) * 2.4;
      waterMap[index] = water;
      heightMap[index] = mudMix(
        fbm(warpedX + seedOffset, warpedY + seedOffset, 3) + 0.07 * fbm(localX * 15 + seedOffset, localY * 15 - seedOffset, 2),
        0.42,
        water
      );
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const localX = toLocal(x);
      const localY = toLocal(y);
      const index = y * size + x;
      const radius = Math.hypot(localX, localY);
      const angle = Math.atan2(localY, localX);
      const angularNoise = (fbm(Math.cos(angle) * 2.4 + seedOffset, Math.sin(angle) * 2.4 + seedOffset, 3) - 0.5) * 0.3;
      const detailNoise = (fbm(localX * 11 + seedOffset, localY * 11 + seedOffset, 2) - 0.5) * 0.12;
      const edge = 1 + angularNoise + detailNoise;
      const alpha = 1 - mudStep(edge - 0.07, edge + 0.025, radius);
      if (alpha <= 0) {
        continue;
      }
      const height = heightMap[index];
      const above = heightMap[y > 1 ? index - 2 * size : index];
      const below = heightMap[y < size - 2 ? index + 2 * size : index];
      const left = heightMap[x > 1 ? index - 2 : index];
      const right = heightMap[x < size - 2 ? index + 2 : index];
      const slope = above - below + (left - right);
      const water = waterMap[index];
      const tone = mudStep(0.35, 0.85, height);
      const rim = mudStep(0.62, 0.98, radius / edge);
      const grain = (hsh(x + variant * 977, y) - 0.5) * 6;
      const light = 1 + Math.max(-0.5, Math.min(0.75, slope * 4.5));
      const gloss = mudStep(0.047, 0.113, slope) * 62;
      const lip = mudStep(0.74, 0.86, radius / edge) * (1 - mudStep(0.9, 0.97, radius / edge));
      const soak = mudStep(0.89, 0.95, radius / edge);
      // A darker soaked middle, a raised churned lip and wet glints on the slopes facing the light.
      let red = (mudMix(44, 98, tone) + lip * 42 - rim * 4) * light + grain + gloss;
      let green = (mudMix(26, 61, tone) + lip * 28 - rim * 3) * light + grain * 0.8 + gloss * 0.82;
      let blue = (mudMix(14, 33, tone) + lip * 17 - rim * 2) * light + grain * 0.6 + gloss * 0.62;
      red *= 1 - soak * 0.42;
      green *= 1 - soak * 0.44;
      blue *= 1 - soak * 0.46;
      if (water > 0) {
        // Water: dark and smooth, reflecting the sky in streaks, with a bright line along the near bank.
        const sky = mudStep(0.52, 0.74, fbm(localX * 3 + localY * 1.5 + seedOffset, localY * 9 - localX * 2 + seedOffset, 3));
        let bankIndex = index;
        if (y > 4) {
          const bankShiftX = x > 4 ? 5 : 0;
          bankIndex = index - 5 * size - bankShiftX;
        }
        const bank = Math.max(0, water - waterMap[bankIndex]);
        red = mudMix(red, mudMix(46, 112, sky) + bank * 105, water);
        green = mudMix(green, mudMix(28, 92, sky) + bank * 96, water);
        blue = mudMix(blue, mudMix(16, 76, sky) + bank * 80, water);
      }
      pixels[index * 4] = red;
      pixels[index * 4 + 1] = green;
      pixels[index * 4 + 2] = blue;
      pixels[index * 4 + 3] = 255 * alpha * mudMix(0.98, 0.9, rim);
    }
  }
  context.putImageData(imageData, 0, 0);
  const scale = half / MUD_PAD;
  const randomAt = (first, second) => hsh(first + variant * 131, second);
  const fillOval = (x, y, radiusX, radiusY, rotation, color) => {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, radiusX, radiusY, rotation, 0, PI * 2);
    context.fill();
  };
  // A random point between innerFraction and outerFraction of the puddle radius, in canvas units.
  const randomSpot = (first, second, innerFraction, outerFraction) => {
    const spotAngle = randomAt(first, second) * PI * 2;
    const spotRadius = (innerFraction + (outerFraction - innerFraction) * Math.sqrt(randomAt(first, second + 1))) * scale;
    return [Math.cos(spotAngle) * spotRadius, Math.sin(spotAngle) * spotRadius];
  };
  // Two trails of footprints stamped into the mud: a lit lip below a dark hollow.
  const footprintLayers = [
    [3, 'rgba(168,122,80,.6)'],
    [0, 'rgba(18,9,4,.8)'],
  ];
  for (let trail = 0; trail < 2; trail++) {
    const [startX, startY] = randomSpot(trail, 31, 0.2, 0.55);
    const trailAngle = randomAt(trail, 35) * PI * 2;
    for (let step = 0; step < 4; step++) {
      const forward = (step - 1.5) * 0.17 * scale;
      const sideways = (step % 2 ? 0.055 : -0.055) * scale;
      const x = startX + Math.cos(trailAngle) * forward - Math.sin(trailAngle) * sideways;
      const y = startY + Math.sin(trailAngle) * forward + Math.cos(trailAngle) * sideways;
      if (Math.hypot(x, y) > 0.82 * scale) {
        continue;
      }
      for (const [shiftY, color] of footprintLayers) {
        fillOval(x, y + shiftY, 0.056 * scale, 0.036 * scale, trailAngle, color);
        fillOval(
          x + Math.cos(trailAngle) * 0.08 * scale,
          y + Math.sin(trailAngle) * 0.08 * scale + shiftY,
          0.024 * scale,
          0.031 * scale,
          trailAngle,
          color
        );
      }
    }
  }
  for (let pebble = 0; pebble < 26; pebble++) {
    const [x, y] = randomSpot(pebble, 41, 0, 0.9);
    const pebbleSize = (0.008 + randomAt(pebble, 45) * 0.019) * scale;
    const rotation = randomAt(pebble, 47) * PI;
    fillOval(x + 2, y + 3, pebbleSize, pebbleSize * 0.7, rotation, 'rgba(20,11,5,.55)');
    fillOval(x, y, pebbleSize, pebbleSize * 0.7, rotation, pebble % 3 ? '#5e4631' : '#7c6549');
    fillOval(x - pebbleSize * 0.25, y - pebbleSize * 0.25, pebbleSize * 0.4, pebbleSize * 0.25, rotation, 'rgba(255,232,196,.5)');
  }
  // Drops thrown past the edge.
  for (let drop = 0; drop < 34; drop++) {
    const [x, y] = randomSpot(drop, 51, 1.03, 1.15);
    const dropSize = (0.008 + randomAt(drop, 55) * 0.022) * scale;
    fillOval(x, y, dropSize, dropSize * 0.8, randomAt(drop, 57) * PI, 'rgba(74,48,28,.85)');
    fillOval(x - dropSize * 0.3, y - dropSize * 0.3, dropSize * 0.3, dropSize * 0.2, 0, 'rgba(190,150,105,.6)');
  }
}
const mudTex = (variant) => memo('mudtex' + variant, () => canvasTex(384, (context, half) => mudPaint(variant, context, half)));
// A random spot inside the puddle (radius), away from its edge: edgeFraction = how far out it may reach.
function mudSpot(radius, edgeFraction) {
  const angle = rnd(0, PI * 2);
  const distance = edgeFraction * radius * Math.sqrt(Math.random());
  return { x: Math.cos(angle) * distance, z: Math.sin(angle) * distance };
}
// The whole puddle: painted ground, lumps and stones in relief and bubbles that swell and burst.
function mudGround(x, z, radius, duration) {
  const root = new THREE.Group();
  const variant = Math.floor(Math.random() * MUD_VARIANTS);
  const ground = flat(geo('Plane', 2, 2), tintMat(0xffffff, mudTex(variant)), 0, 0.07, 0);
  const density = LOWFX ? 0.5 : 1;
  const lumps = [];
  const bubbles = [];
  root.position.set(x, 0, z);
  ground.scale.set(radius * MUD_PAD, radius * MUD_PAD, 1);
  ground.rotation.z = rnd(0, PI * 2);
  ground.renderOrder = 1;
  root.add(ground);
  const lumpCount = Math.round(Math.min(30, 6 + radius * radius * 0.7) * density);
  for (let index = 0; index < lumpCount; index++) {
    const spot = mudSpot(radius, 0.9);
    const lumpSize = rnd(0.08, 0.19);
    const lumpMesh = mesh(
      geo('Dodecahedron', 1, 0),
      0,
      spot.x,
      0.07,
      spot.z,
      M(index % 3 ? MUD_COLOR_DARK : MUD_COLOR_MID, 0x160c05)
    );
    lumpMesh.rotation.y = rnd(0, PI * 2);
    root.add(lumpMesh);
    lumps.push({ m: lumpMesh, s: lumpSize });
  }
  // Moves a bubble to a new spot and gives it a new size, start time (after time) and lifetime.
  const respawnBubble = (bubble, time) => {
    const spot = mudSpot(radius, 0.8);
    bubble.m.position.set(spot.x, 0.07, spot.z);
    bubble.s = rnd(0.2, 0.42);
    bubble.t = time + rnd(0, 0.9);
    bubble.d = rnd(0.45, 1.1);
  };
  const bubbleCount = Math.round(Math.min(14, 4 + radius * 1.4) * density);
  for (let index = 0; index < bubbleCount; index++) {
    const dome = mesh(
      geo('Sphere', 1, 10, 5, 0, PI * 2, 0, PI / 2),
      0,
      0,
      0,
      0,
      M(MUD_COLOR_DARK, index % 3 ? 0x140a04 : 0x1e1108)
    );
    const bubble = { m: dome };
    const glint = mesh(geo('Sphere', 0.22, 6, 4), 0, -0.35, 0.82, -0.35, MB(0xf2dcc0));
    dome.add(glint);
    root.add(dome);
    respawnBubble(bubble, 0);
    bubbles.push(bubble);
  }
  vobj(root, duration, (effect, progress) => {
    const fade = Math.min(1, ((1 - progress) * duration) / 0.5);
    const spread = 0.7 + 0.3 * mudStep(0, 0.15, effect.t);
    root.scale.set(spread, 1, spread);
    ground.material.opacity = fade;
    for (const { m: lumpMesh, s: lumpSize } of lumps) {
      lumpMesh.scale.set(lumpSize * fade, lumpSize * 0.5 * fade, lumpSize * fade);
    }
    for (const bubble of bubbles) {
      let growth = (effect.t - bubble.t) / bubble.d;
      if (growth >= 1) {
        if (fade >= 1) {
          const bubblePosition = bubble.m.position;
          for (let index = 0; index < 3; index++) {
            BITS.add(
              particle(x + bubblePosition.x, 0.2, z + bubblePosition.z, index % 2 ? MUD_COLOR_MID : MUD_COLOR_LIGHT, {
                size: bubble.s * 0.35,
                vx: rnd(-1.5, 1.5),
                vy: rnd(1.5, 3.5),
                vz: rnd(-1.5, 1.5),
              })
            );
          }
        }
        respawnBubble(bubble, effect.t);
        growth = -1;
      }
      const bubbleSize = growth < 0 ? 0 : bubble.s * Math.sqrt(growth) * fade;
      bubble.m.visible = bubbleSize > 0;
      bubble.m.scale.set(bubbleSize, bubbleSize * 0.8, bubbleSize);
    }
  });
}

// Balls and crumbs of mud knocked out of an enemy that fly back to the cultist with each new stack.
const MUD_STEAL = {
  balls: 4, // balls per stack
  style: {
    colors: [MUD_COLOR_DARK, 0x2c1a0c, 0xd09a62], // ball, particle and spark colors: darker and lighter than the sand
    radius: [0.16, 0.26], // ball size range
    motes: 10, // small particles per stack
    moteRadius: [0.06, 0.1], // particle size range
  },
};
// Effects replayed by guests (see V_ in fx/vfxplay.js).
Object.assign(VX, {
  // A stack taken at (x,z) by player number playerIndex.
  mudstack(x, z, playerIndex) {
    ballStealFx(x, z, playerIndex, MUD_STEAL.balls, MUD_STEAL.style);
  },
  mudslam(x, z, radius) {
    decal('wave', x, z, radius, MUD_COLOR_MID, { from: 0.25, life: 0.4, alpha: 0.85 });
    quake(x, z, 0.12);
    for (let index = 0; index < 18; index++) {
      const angle = rnd(0, PI * 2);
      const distance = rnd(0.5, radius);
      const mudColor = index % 2 ? MUD_COLOR_MID : MUD_COLOR_DARK;
      BITS.add(
        particle(x + Math.cos(angle) * distance, 0.3, z + Math.sin(angle) * distance, mudColor, {
          size: rnd(0.1, 0.2),
          vx: Math.cos(angle) * 2,
          vy: rnd(2, 5),
          vz: Math.sin(angle) * 2,
        })
      );
    }
  },
  mudsteal(fromIndex, toIndex) {
    onPl(fromIndex, (from) => {
      onPl(toIndex, (to) => {
        for (let step = 1; step < 12; step++) {
          const fraction = step / 12;
          glow(
            from.x + (to.x - from.x) * fraction,
            1.3 + Math.sin(PI * fraction),
            from.z + (to.z - from.z) * fraction,
            MUD_COLOR_LIGHT,
            {
              size: 0.35,
              life: 0.2 + fraction * 0.2,
            }
          );
        }
      });
    });
  },
  mudboom(x, z, radius, duration) {
    decal('wave', x, z, radius * 1.1, MUD_COLOR_LIGHT, { from: 0.1, life: 0.45, alpha: 0.95 });
    quake(x, z, 0.3);
    puff(x, z, radius * 0.6, MUD_COLOR_MID, 20);
    for (let index = 0; index < 30; index++) {
      const angle = rnd(0, PI * 2);
      const distance = rnd(0, radius);
      const mudColor = index % 2 ? MUD_COLOR_MID : MUD_COLOR_DARK;
      BITS.add(
        particle(x + Math.cos(angle) * distance, 0.4, z + Math.sin(angle) * distance, mudColor, {
          size: rnd(0.14, 0.3),
          vx: Math.cos(angle) * 3,
          vy: rnd(4, 9),
          vz: Math.sin(angle) * 3,
        })
      );
    }
    VX.mudpuddle(x, z, radius, duration);
  },
  // A slowing puddle; it fades out during its last half second.
  mudpuddle(x, z, radius, duration) {
    mudGround(x, z, radius, duration);
  },
  mudcrash(x, z, radius, hitWall) {
    decal('wave', x, z, radius * 1.1, MUD_COLOR_LIGHT, { from: 0.1, life: 0.45, alpha: 0.95 });
    decal('splat', x, z, radius * 0.9, MUD_COLOR_DARK, { life: 3, alpha: 0.9 });
    puff(x, z, radius * 0.6, MUD_COLOR_MID, hitWall ? 34 : 20);
    quake(x, z, hitWall ? 0.45 : 0.25);
    const dropCount = hitWall ? 44 : 26;
    for (let index = 0; index < dropCount; index++) {
      const angle = rnd(0, PI * 2);
      const distance = rnd(0, radius * 0.6);
      const mudColor = index % 2 ? MUD_COLOR_MID : MUD_COLOR_DARK;
      BITS.add(
        particle(x + Math.cos(angle) * distance, 0.5, z + Math.sin(angle) * distance, mudColor, {
          size: rnd(0.14, hitWall ? 0.4 : 0.28),
          vx: Math.cos(angle) * rnd(3, 7),
          vy: rnd(4, hitWall ? 12 : 8),
          vz: Math.sin(angle) * rnd(3, 7),
        })
      );
    }
  },
  // One wave of Mud Tide: mud bursting along its band of the cone.
  mudwave(x, z, heading, innerRadius, outerRadius, halfAngle) {
    quake(x, z, 0.15);
    const splatCount = Math.ceil(outerRadius * halfAngle * 2.2);
    for (let index = 0; index <= splatCount; index++) {
      const splatAngle = heading - halfAngle + (halfAngle * 2 * index) / splatCount;
      const splatRadius = rnd(innerRadius + (outerRadius - innerRadius) * 0.4, outerRadius);
      const splatX = x + Math.sin(splatAngle) * splatRadius;
      const splatZ = z + Math.cos(splatAngle) * splatRadius;
      decal('splat', splatX, splatZ, rnd(0.6, 1), MUD_COLOR_DARK, { life: 1.2, alpha: 0.85 });
      puff(splatX, splatZ, 0.6, MUD_COLOR_MID, 3);
      for (let drop = 0; drop < 3; drop++) {
        BITS.add(
          particle(splatX, 0.3, splatZ, drop % 2 ? MUD_COLOR_MID : MUD_COLOR_LIGHT, {
            size: rnd(0.13, 0.28),
            vx: Math.sin(splatAngle) * rnd(1, 4),
            vy: rnd(4, 9),
            vz: Math.cos(splatAngle) * rnd(1, 4),
          })
        );
      }
    }
  },
  // A temporary wall: its blocks join the common walls (collision, pathing and minimap) for "duration" seconds.
  mudwall(id, x, z, heading, len, halfAngle, duration) {
    const blocks = mudWallPts(x, z, heading, len, halfAngle);
    const group = new THREE.Group();
    blocks.forEach((block, index) => {
      const pillarColor = index % 2 ? MUD_COLOR_MID : MUD_COLOR_DARK;
      const pillar = mesh(geo('Cylinder', 0.62, 0.8, 1.5, 7), 0, block.x, 0.72, block.z, M(pillarColor));
      pillar.rotation.y = index;
      group.add(pillar);
      const topColor = index % 3 ? MUD_COLOR_MID : MUD_COLOR_LIGHT;
      const top = mesh(
        geo('Dodecahedron', 0.55, 0),
        0,
        block.x + (((index * 0.37) % 1) - 0.5) * 0.3,
        1.45 + ((index * 0.61) % 1) * 0.25,
        block.z,
        M(topColor)
      );
      top.rotation.set(index, index * 2, 0);
      group.add(top);
      decal('splat', block.x, block.z, 1.2, MUD_COLOR_DARK, { life: duration, alpha: 0.9 });
    });
    group.position.y = -1.6;
    S.add(group);
    MUD_WALLS.push({ id, pts: blocks, g: group, t: duration * TS, age: 0 });
    WL.push(...blocks);
    wallsChanged(blocks);
    quake(x, z, 0.3);
  },
  mudwallbreak(id) {
    const index = MUD_WALLS.findIndex((wall) => wall.id == id);
    if (index >= 0) {
      mudWallCrumble(mudWallDrop(index));
    }
  },
  mudshield(playerIndex) {
    onPl(playerIndex, (position) => {
      decal('wave', position.x, position.z, 2.4, MUD_COLOR_LIGHT, { from: 0.2, life: 0.45, follow: position });
      burst(position, MUD_COLOR_MID, 12);
    });
  },
});
classHooks({ end: mudEnd, tick: mudTick, playerTick: mudPlayerTick, reset: mudReset });
classHooks({
  // A stun cancels the Dirt Charge ball and the Mud Tide channel.
  interrupt: (pl) => {
    pl.mudRoll = null;
    pl.mudCone = null;
  },
});
// Exposure: shield grows while held and rivals in reach lose part of theirs; key again releases early, stun/fear/silence cancels.
// It does not use the charging pose.
defCharge('mud_exposure', {
  w: MUD_WEAPON, // weapon index
  slot: 0, // skill slot
  time: () => MUD.exposure.charge, // seconds to full charge
  vel: () => MUD.exposure.vel, // move-speed multiplier while charging
  start: () => ({ base: mudShieldVal(), robbed: new Set() }), // extra charge state
  tick: mudChargeTick, // per-frame update
  release: mudRelease, // the skill itself
  repress: true, // pressing the key again releases
  free: [1], // skill slots castable meanwhile
  attack: true, // basic attacks allowed meanwhile
});
defClass(MUD_WEAPON, {
  skill: mudSkill, // casts skill skillIndex
  pose: ['shout', 'shout', 'shout'], // cast animation per skill
  payHp: (skillIndex) => skillIndex == 0, // skill 1 is paid in health
});
defSpeed(mudSpeedMultiplier);
defShield(numShield('mudSh', { order: 1, color: '#d8a870' }));
defStatus({
  fields: { mudSlow: 0, mudSlowK: 1 }, // slow time left and speed kept
  holds: ['mudSlow'], // fields a purge does not clear
  tick: mudStatus, // per-target, per-frame update
  // Speed multiplier from the mud slow, or null when not slowed.
  slow: (enemy) => (enemy.mudSlow > 0 ? enemy.mudSlowK : null),
});
defClass(MUD_WEAPON, {
  attack: mudAttack, // the basic attack
  // True while rolling or channeling the tide: blocks skills, attacks and dashing.
  busy: () => !!(P.mudRoll || P.mudCone),
});
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(MUD_WEAPON, {
  // Returns [name, text] for each of the three skills.
  tips: ({}) => [
    [tl('skill.mud_exposure'), mudExposureText()],
    [tl('skill.dirt_charge'), mudChargeText()],
    [tl('skill.mud_tide'), mudTideText()],
  ],
});
defClass(MUD_WEAPON, { basicTip: () => mudBasicText() }); // basic attack tooltip
// Damage type and scaling of each source, and the AP ratio of the caster basic attack.
defClass(MUD_WEAPON, { damageStyle: MUD_DAMAGE, basicAp: () => MUD.basic.ap });
defClass(MUD_WEAPON, { weaponName: 'levelup.mud_cultist' }); // i18n key of the class name
defClass(MUD_WEAPON, { animSet: 'caster' }); // weapon family of the animation clips

// Aim preview: the path of the rolling Dirt Charge ball. Returns null for the other skills.
function mudAimSpec(skillIndex) {
  if (skillIndex !== 1) {
    return null;
  }
  return { line: MUD.charge.dist, wide: 2 * PCR, c: 0xa8784a };
}

// The first skill costs a share of max health; the other two show no cost.
function mudSkillCost(skillIndex) {
  if (skillIndex !== 0) {
    return null;
  }
  const maxHealth = (P && P.max) || CLASS_BASE[MUD_WEAPON].hp;
  return Math.ceil(maxHealth * MUD.exposure.hpCost);
}

// Dash button while rolling turns the ball instead of dashing; returns true when it handled the press.
function mudDashRedirect(direction) {
  if (!P.mudRoll) {
    return false;
  }
  mudRedirect(direction);
  return true;
}

defClass(MUD_WEAPON, {
  mesh: 23, // weapon model id
  offhand: 1, // the model is also held in the other hand
  noMana: 1, // no mana bar
  // The first skill (Exposure) is a channel: holding its key must not re-cast it.
  noRepeat: (skillIndex) => skillIndex === 0,
  noCost: (skillIndex) => skillIndex > 0, // skills 2 and 3 show no cost
  aim: mudAimSpec, // aim preview spec
  cost: mudSkillCost, // cost of a skill
  bot: mudBot, // bot skill logic
  coat: mudCoat, // paints the mud coat before baking
  bakeTint: mudTint, // tints vertices while baking
  dashRedirect: mudDashRedirect, // dash key turns the rolling ball
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
// Counter shown on the passive slot: the stacks and how full the coat is, or null with no stacks.
function mudPassiveState(pl) {
  if (!(pl.mudN > 0)) {
    return null;
  }
  return { v: '×' + pl.mudN, f: Math.min(1, pl.mudN / MUD.coat.full) };
}
defClass(MUD_WEAPON, {
  passive: {
    ic: '🟤', // icon
    n: tl('passive.living_mud'), // name
    d: () => mudPassiveText(), // description
    st: mudPassiveState, // counter and fill while active
  },
});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(48, (buffs, formatSeconds) => {
  if (P.mudSh > 0) {
    buffs.push({
      id: 'mudsh',
      ic: '🟤',
      n: tl('buff.mud_shield_name'),
      v: '' + nr(P.mudSh),
      t: P.mudShT,
      T: P.mudShD || mudShieldDur() * TS,
      c: '#a8784a',
      tip: tl('buff.mud_shield', [
        nr(P.mudSh),
        formatSeconds(P.mudShT),
        mudDec(mudRadius()),
        mudDec(100 * MUD.shield.slow),
        mudDec(100 * mudHealK()),
      ]),
    });
  }
});
