// Windblade Master (weapon 15): three-hit combo with a piercing wind cut, wind clones and an airborne leap.
// WINDBLADE is in constants/class_stats/windblade.js (times in seconds, x TS when used; "damage" is a list per level for skills).
// "Orcs" are rival players (arena proxies, e.pvp); everything else is a monster.
// Bleeds live on the target, one entry per stack: e.wbb=[{ow,src,n,iv,t,per}]. Stolen speed is e.wbsT / e.wbsK.
// WBS: wind cuts in flight, WBK: returning dash clones, WBG: leap clones (host/solo only). WBV, WBM: visuals (everyone).
const WBS = [];
const WBK = [];
const WBG = [];
const WBV = new Map();
const WBM = new Map();
const WIND = 0x80ffd0;
const WINDL = 0xe8fff6;
const WINDD = 0x2aa882;
const WRED = 0xff4050;
const WGRN = 0x50ff80;
// Projectile kinds of liveShots(): plain wind cut, empowered cut, leap clone.
const WIND_CUT_KIND = 24;
const WIND_EMPOWERED_CUT_KIND = 25;
const WIND_CLONE_KIND = 26;
// Enemy status bits (enemyBits >> 10): stolen speed, wind bleed.
const WIND_STOLEN_SPEED_BIT = 256;
const WIND_BLEED_BIT = 512;

// Ability damage from a base value plus the skill's scaling stat, with the skill damage multiplier.
const windAbilityDamage = (base, ratio, source) => abilityDmg(base, ratio, source) * skillDmgMult();
// Total damage of one bleed stack; empowered cuts (skill 2) multiply it.
const windBleedTot = (emp = false) => {
  const baseDamage = WINDBLADE.bleed.damage + scaleAdd(WINDBLADE.bleed.ap, 'p');
  if (emp) {
    return baseDamage * (1 + (P.wbB || 0));
  }
  return baseDamage;
};
// Extra damage of empowered cuts at the skill's level, plus AP.
const windBuffExtra = () => {
  const balanceRow = nv(WINDBLADE.cuts, 1);
  return balanceRow.extra + apAdd(balanceRow.apExtra);
};
// Fraction of movement speed stolen per hit (capped at 0.9).
const windStealAmount = (pl = P) => Math.min(0.9, WINDBLADE.passive.steal + (pl.ap || 0) * WINDBLADE.passive.apSteal);
// Movement speed bonus: the passive (AP) plus whatever speed is currently stolen.
const windMoveSpeedBonus = (pl) => {
  let passiveBonus = 0;
  if (pl.w == 15) {
    passiveBonus = (pl.ap || 0) * WINDBLADE.passive.apVel;
  }
  let stolenBonus = 0;
  if (pl.wbsT > 0) {
    stolenBonus = pl.wbsK || 0;
  }
  return passiveBonus + stolenBonus;
};
const windBusy = (pl) => !!(pl.wbd || airborne(pl));

// --- Basic attack: two plain slashes, then a wind cut that leaves the blade recharging ---
// The 3rd combo hit is channelled first (P.wbW={t,a}): he can keep moving but stays aimed at a locked angle shown on the
// ground to everyone; the cut flies when it ends. Empowered cuts (skill 2) come out at once.
// Basic attack hook: slash 1-2, channelled wind cut on the 3rd hit, or an instant empowered cut.
function windAttack() {
  const comboRow = WINDBLADE.combo;
  const isEmpowered = P.wbN > 0;
  if (!(P.wbT > 0)) {
    P.wbC = 0;
  }
  if (isEmpowered) {
    P.wbN--;
    if (P.wbN <= 0) {
      P.wbBT = 0;
    }
    windRelease(true);
    return;
  }
  if (P.wbC == 2) {
    const channelTime = comboRow.warning * TS;
    P.wbW = { t: channelTime, a: P.g.rotation.y };
    // The combo is kept until the cut flies, so a cancelled channel doesn't lose the third hit.
    P.atk = channelTime;
    P.wbT = channelTime + comboRow.window * TS;
    P.sw = P.aimT = 0;
    P.dest = null;
    P.cast = { k: 'raise', t: channelTime, d: channelTime };
    SFX.windwarn();
    return;
  }
  const weapon = WPN[P.w];
  slash(weapon);
  SFX.swing();
  arcHit(weapon.arc, weapon.rng, atkDmg() * comboRow.dm[P.wbC], 0.15, 0.8, windSteal, true);
  P.wbC = (P.wbC | 0) + 1;
  P.wbT = comboRow.window * TS;
  if (WINDBLADE.deflect.active) {
    P.wbP = WINDBLADE.deflect.window * TS;
    windDeflect();
  }
}

// The wind cut leaves the blade: the combo starts over and the blade recharges.
function windRelease(isEmpowered) {
  P.wbC = 0;
  P.wbT = 0;
  P.wbR = WINDBLADE.combo.cooldown * TS;
  P.atk = P.wbR;
  windShot(isEmpowered);
}
// Advances the 3rd-hit channel (locked aim); releases the cut when its timer ends. Takes the frame time.
function windChannelTick(dt) {
  const channel = P.wbW;
  P.g.rotation.y = channel.a;
  channel.t -= dt;
  if (channel.t > 1e-6) {
    return;
  }
  P.wbW = 0;
  P.cast = null;
  P.sw = 0.3;
  windRelease(false);
}
// Dashing, falling or being stunned, rooted or feared cancels the channel.
function windCancel(pl) {
  if (pl.wbW) {
    pl.wbW = 0;
    pl.cast = null;
  }
}
// Channel progress (1..100), 0 if not channelling.
const windChannelProgress = (pl) => {
  if (!pl.wbW) {
    return 0;
  }
  const fraction = Math.max(0, Math.min(1, 1 - pl.wbW.t / (WINDBLADE.combo.warning * TS)));
  return 1 + Math.floor(99 * fraction);
};

// Passive: basic attacks on rival orcs steal movement speed.
function windSteal(target) {
  if (!target.pl || target.dead || wlkDodged(target)) {
    return;
  }
  const stolenAmount = windStealAmount();
  const stealDuration = WINDBLADE.passive.stealDur * TS;
  const isFresh = !(target.wbsT > 0);
  target.wbsK = stolenAmount;
  target.wbsT = stealDuration;
  P.wbsK = stolenAmount;
  P.wbsT = stealDuration;
  if (isFresh) {
    const targetPos = target.g.position;
    V_('windsteal', targetPos.x, targetPos.z);
    pop(targetPos, lk('float.wind_stolen'), '#60ffd0');
  }
}

// Adds a bleed stack of the given total damage to the target.
function windBleed(target, total, src) {
  if (target.dead || target.t.crate || wlkDodged(target)) {
    return;
  }
  const bleedRow = WINDBLADE.bleed;
  const tickCount = Math.round(bleedRow.dur / bleedRow.every);
  const interval = bleedRow.every * TS;
  if (!target.wbb) {
    target.wbb = [];
  }
  target.wbb.push({ n: tickCount, iv: interval, t: interval, per: total / tickCount, ow: P, src });
}
// One bleed tick (acting player = the Windblade): heals a share of what was really taken from the target.
function windBleedTick(target, tickDamage) {
  const healthPool = () => {
    if (target.pvp) {
      return target.pl.hp + shieldOf(target.pl);
    }
    return Math.max(0, target.hp);
  };
  const poolBefore = healthPool();
  withDamageType(damageTypeOf(P.w, 'p'), () => hurt(target, tickDamage, true));
  const dealt = Math.max(0, poolBefore - healthPool());
  if (!dealt || P.down || P.gone) {
    return;
  }
  const bleedRow = WINDBLADE.bleed;
  let healShare = bleedRow.healMonster;
  if (target.pvp) {
    healShare = bleedRow.healOrc;
  }
  tmHeal(P, dealt * healShare, 'p');
}
// Per target, per frame (enemyStep / arenaTick): slow and stolen speed timers, bleed ticks.
function windStatus(target, dt) {
  if (target.slowC > 0) {
    target.slowC -= dt;
  }
  if (target.wbsT > 0) {
    target.wbsT -= dt;
  }
  if (!target.wbb || !target.wbb.length) {
    return;
  }
  for (const stack of target.wbb) {
    stack.t -= dt;
    while (stack.t <= 1e-6 && stack.n > 0) {
      stack.n--;
      stack.t += stack.iv;
      withPS(stack.ow, stack.src, () => windBleedTick(target, stack.per));
      if (!target.pvp && target.dead) {
        return;
      }
    }
  }
  if (target.wbb) {
    target.wbb = target.wbb.filter((stack) => stack.n > 0);
  }
}

// --- The wind cut: flies straight, pierces every enemy, stops on pillars ---
// Builds the three-ring crescent mesh of a wind cut at (x,y,z); empowered cuts are red/green.
function windCutMesh(x, y, z, isEmpowered) {
  const group = new THREE.Group();
  const baseRadius = WINDBLADE.cut.width * 0.85;
  const material = (color, opacity) =>
    memo(
      'wcut' + color + '_' + opacity,
      () => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false })
    );
  const outerColor = isEmpowered ? WRED : WIND;
  const middleColor = isEmpowered ? WGRN : WINDL;
  const innerColor = isEmpowered ? WRED : WINDD;
  // Each ring: radius, tube thickness, color, opacity, z offset.
  const rings = [
    [baseRadius, 0.17, outerColor, 0.9, 0],
    [baseRadius * 0.85, 0.1, middleColor, 0.85, -0.22],
    [baseRadius * 0.68, 0.07, innerColor, 0.6, -0.45],
  ];
  for (const [ringRadius, tube, color, opacity, offset] of rings) {
    const ringMesh = mesh(geo('Torus', ringRadius, tube, 5, 18, PI), 0, 0, 0, offset, material(color, opacity));
    ringMesh.rotation.x = PI / 2;
    ringMesh.scale.set(1, 0.6, 1);
    group.add(ringMesh);
  }
  group.position.set(x, y, z);
  return group;
}
// Launches a wind cut from the player (empowered: tagged as a skill, red/green, bigger bleed).
function windShot(isEmpowered) {
  const cutRow = WINDBLADE.cut;
  const facingAngle = P.g.rotation.y;
  const cutMesh = windCutMesh(P.p.x, 1.2, P.p.z, isEmpowered);
  const damageSource = isEmpowered ? 's1' : 'b';
  const projectileKind = isEmpowered ? WIND_EMPOWERED_CUT_KIND : WIND_CUT_KIND;
  cutMesh.rotation.y = facingAngle;
  S.add(cutMesh);
  WBS.push({
    m: cutMesh,
    k: projectileKind,
    v: V(Math.sin(facingAngle) * cutRow.vel, 0, Math.cos(facingAngle) * cutRow.vel),
    life: cutRow.range / cutRow.vel,
    d: atkDmg() * WINDBLADE.combo.dm[2],
    bleed: windBleedTot(isEmpowered),
    h: new Set(),
    ow: P,
    src: damageSource,
  });
  V_('windshot', pid(), facingAngle, isEmpowered ? 1 : 0);
  SFX.windshot();
}
// A wind cut hits an enemy: damage (may crit), bleed and speed steal. Takes the projectile and the enemy.
function windHit(cut, target) {
  basicHurt(target, cut.d * rnd(0.9, 1.1));
  windBleed(target, cut.bleed, cut.src);
  windSteal(target);
}

// --- Returning projectiles with the plain slashes ---
// Sends the first projectile inside the slash arc back at its owner (arena: also rival projectiles).
function windDeflect() {
  if (P.wbDef > 0) {
    return;
  }
  const deflectRow = WINDBLADE.deflect;
  const weapon = WPN[15];
  const reach = weapon.rng + deflectRow.rangeExtra;
  const halfArc = (weapon.arc * PI) / 360;
  const facingAngle = P.g.rotation.y;
  // True if the projectile is within reach and inside the slash arc.
  const isInArc = (projectile) => {
    const offsetX = projectile.m.position.x - P.p.x;
    const offsetZ = projectile.m.position.z - P.p.z;
    const angleToProjectile = Math.atan2(offsetX, offsetZ) - facingAngle;
    const isInReach = Math.hypot(offsetX, offsetZ) <= reach;
    const isInCone = Math.abs(Math.atan2(Math.sin(angleToProjectile), Math.cos(angleToProjectile))) <= halfArc;
    return isInReach && isInCone;
  };
  // Starts the return cooldown and plays the deflect effect at the projectile.
  const onDeflected = (projectile) => {
    P.wbDef = deflectRow.cooldown * TS;
    P.wbP = 0;
    const projectilePos = projectile.m.position;
    ring(projectilePos.x, projectilePos.z, 1.2, WIND);
    burst(projectilePos, WIND, 10);
    SFX.hit();
  };
  for (const projectile of AW) {
    if (!projectile.back && isInArc(projectile)) {
      let returnTarget = null;
      if (projectile.src && !projectile.src.dead) {
        returnTarget = projectile.src.g.position;
      }
      turnBack(projectile, returnTarget);
      projectile.back = P;
      projectile.d *= deflectRow.dm;
      onDeflected(projectile);
      return;
    }
  }
  if (!ARENA.on) {
    return;
  }
  for (const projectileList of [PA, FB, FBL, IBL, ISS, BRB, BDW, PRB]) {
    for (const projectile of projectileList) {
      if (!projectile.ow || ally(projectile.ow, P) || !isInArc(projectile)) {
        continue;
      }
      let returnTarget = projectile.ow.p;
      if (projectile.ow.down || projectile.ow.gone) {
        returnTarget = null;
      }
      turnBack(projectile, returnTarget);
      projectile.ow = P;
      projectile.d *= deflectRow.dm;
      if (projectile.db) {
        projectile.db *= deflectRow.dm;
      }
      projectile.src = 'b';
      if (projectile.h) {
        if (projectile.h instanceof Set) {
          projectile.h = new Set();
        } else {
          projectile.h = [];
        }
      }
      if (projectileList === FB) {
        projectile.tg = null;
        projectile.tot = 0;
      }
      onDeflected(projectile);
      return;
    }
  }
}

// --- Wind clones (see-through figures; not entities, so they can't be hit) ---
const windCloneMat = new THREE.MeshLambertMaterial({
  color: 0x9cffe0,
  emissive: 0x1c7a60,
  transparent: true,
  opacity: 0.55,
  depthWrite: false,
});
// Builds a see-through clone figure at (x,z) facing rotationY.
function windCloneFig(x, z, rotationY) {
  const figure = fig({ skin: 0x5e7a46, cloth: 0x2a3445, eye: 0xffffff, w: 20, tusk: 1, cls: 15, s: 0.95 });
  figure.traverse((part) => {
    if (part.isMesh && part.material !== SHADOW_MAT) {
      part.material = windCloneMat;
    }
  });
  figure.rotation.order = 'YXZ';
  figure.position.set(x, 0, z);
  figure.rotation.y = rotationY;
  return figure;
}
// Hits every enemy near (x,z) not hit yet on this pass, slows it and adds a bleed stack (total damage, source slot).
function windSweep(x, z, hitSet, damage, bleed, source) {
  const cloneRow = nv(WINDBLADE.clone, 0);
  for (const enemy of E) {
    if (enemy.dead || hitSet.has(enemy) || wlkDodged(enemy)) {
      continue;
    }
    const enemyPos = enemy.g.position;
    if (Math.hypot(enemyPos.x - x, enemyPos.z - z) > cloneRow.width + enemy.cr) {
      continue;
    }
    hitSet.add(enemy);
    V_('windhit', enemyPos.x, enemyPos.z);
    hurt(enemy, damage);
    windBleed(enemy, bleed, source);
    if (!enemy.dead && !enemy.t.crate) {
      enemy.slowC = cloneRow.slowDur * TS;
      enemy.slowCk = cloneRow.slow;
    }
  }
}

// --- Skills ---
// Casts the windblade skill at skillIndex: cut clone dash (0), wind cuts buff (1) or wind leap (2).
function windSkill(skillIndex) {
  if (skillIndex == 0) {
    const cloneRow = nv(WINDBLADE.clone, 0);
    const facingAngle = P.g.rotation.y;
    const { x, z } = P.p;
    P.wbd = {
      sx: Math.sin(facingAngle), // dash direction
      sz: Math.cos(facingAngle),
      left: cloneRow.dist, // distance left
      x0: x, // start position
      z0: z,
      d: windAbilityDamage(cloneRow.damage1, cloneRow.ap1, 's0'), // damage
      bleed: windBleedTot(), // bleed stack total
      hit: new Set(), // enemies already hit
    };
    P.dest = null;
    P.dash = 0;
    const cloneFigure = windCloneFig(x, z, facingAngle);
    S.add(cloneFigure);
    WBK.push({
      m: cloneFigure,
      t: cloneRow.delay * TS,
      d: windAbilityDamage(cloneRow.damage2, cloneRow.ap2, 's0'),
      bleed: windBleedTot(),
      hit: new Set(),
      far: 0,
      ow: P,
      src: 's0',
    });
    return;
  }
  if (skillIndex == 1) {
    const cutsRow = nv(WINDBLADE.cuts, 1);
    P.wbN = cutsRow.attacks;
    P.wbBT = cutsRow.dur * TS;
    P.wbB = windBuffExtra();
    V_('windbuff', pid());
    return;
  }
  const jumpRow = nv(WINDBLADE.jump, 2);
  const aimedPoint = aimPoint(jumpRow.def, jumpRow.max);
  const landing = V(aimedPoint.x, 0, aimedPoint.z);
  solid(landing, PCR);
  clampArena(landing, 1);
  if (ARENA.on) {
    const landingDistance = Math.hypot(landing.x, landing.z);
    const limit = ARENA.R - PCR;
    if (landingDistance > limit) {
      landing.x *= limit / landingDistance;
      landing.z *= limit / landingDistance;
    }
  }
  let heading = P.g.rotation.y;
  if (Math.hypot(landing.x - P.p.x, landing.z - P.p.z) > 0.1) {
    heading = Math.atan2(landing.x - P.p.x, landing.z - P.p.z);
  }
  P.wbj = {
    x0: P.p.x, // takeoff
    z0: P.p.z,
    x1: landing.x, // landing
    z1: landing.z,
    a: heading, // heading
    t: 0, // time in the air
    dur: jumpRow.air * TS, // total air time
    d: windAbilityDamage(jumpRow.damage, jumpRow.ap, 's2'), // damage
    bleed: windBleedTot(), // landing bleed stack total
    cd: windAbilityDamage(jumpRow.cloneDamage, jumpRow.cloneAp, 's2'), // leap clone damage
    hits: jumpRow.strikes + Math.floor(scaleAdd(jumpRow.apStrikes, 's2')), // strikes
  };
  P.dest = null;
  P.dash = 0;
  P.wbd = null;
  // Takes off even if rooted.
  if (P.pvpE) {
    P.pvpE._rt = 0;
  }
  V_('windjump', P.p.x, P.p.z, landing.x, landing.z, jumpRow.radius, jumpRow.air);
}

// Skill 1 dash: cuts everything on the way; walls and pillars stop it. Takes the frame time.
function windDashTick(dt) {
  const dash = P.wbd;
  const cloneRow = nv(WINDBLADE.clone, 0);
  const playerPos = P.p;
  const stepLength = Math.min(dash.left, cloneRow.vel * dt);
  const substeps = Math.max(1, Math.ceil(stepLength / 0.25));
  let isStopped = false;
  for (let substep = 0; substep < substeps && !isStopped; substep++) {
    playerPos.x += (dash.sx * stepLength) / substeps;
    playerPos.z += (dash.sz * stepLength) / substeps;
    const pushedPos = { x: playerPos.x, z: playerPos.z };
    pushOut(nWL(pushedPos.x, pushedPos.z), pushedPos, 0.45);
    pushOut(nOB(pushedPos.x, pushedPos.z), pushedPos, 0.45);
    if (Math.hypot(pushedPos.x - playerPos.x, pushedPos.z - playerPos.z) > 0.02) {
      playerPos.x = pushedPos.x;
      playerPos.z = pushedPos.z;
      isStopped = true;
    }
    if (state != 'shop') {
      let limit = AR - 1;
      if (ARENA.on) {
        limit = ARENA.R - PCR;
      }
      const distanceFromCenter = Math.hypot(playerPos.x, playerPos.z);
      if (distanceFromCenter > limit) {
        playerPos.x *= limit / distanceFromCenter;
        playerPos.z *= limit / distanceFromCenter;
        isStopped = true;
      }
    }
    windSweep(playerPos.x, playerPos.z, dash.hit, dash.d, dash.bleed, 's0');
  }
  P.g.rotation.y = Math.atan2(dash.sx, dash.sz);
  dash.left -= stepLength;
  if (isStopped || dash.left <= 1e-6) {
    P.wbd = null;
    V_('winddash', dash.x0, dash.z0, playerPos.x, playerPos.z);
  }
}
// Skill 3: airborne (untouchable) from the take-off spot to the target. Takes the frame time.
function windJumpTick(dt) {
  const jump = P.wbj;
  jump.t += dt;
  const progress = Math.min(1, jump.t / jump.dur);
  P.p.x = jump.x0 + (jump.x1 - jump.x0) * progress;
  P.p.z = jump.z0 + (jump.z1 - jump.z0) * progress;
  P.g.rotation.y = jump.a;
  if (progress < 1) {
    return;
  }
  P.wbj = null;
  windLand(jump);
}
// Landing of the leap: damages everything in radius and spawns a clone on each rival orc hit.
function windLand(jump) {
  const jumpRow = nv(WINDBLADE.jump, 2);
  const { x, z } = P.p;
  V_('windland', x, z, jumpRow.radius);
  SFX.windland();
  P.sw = 0.3;
  for (const enemy of E) {
    if (enemy.dead || wlkDodged(enemy)) {
      continue;
    }
    const enemyPos = enemy.g.position;
    if (Math.hypot(enemyPos.x - x, enemyPos.z - z) > jumpRow.radius + enemy.cr) {
      continue;
    }
    const isOrc = !!enemy.pl;
    hurt(enemy, jump.d);
    windBleed(enemy, jump.bleed, 's2');
    if (isOrc) {
      windCloneSpawn(enemy, jump);
    }
  }
}
// Spawns a leap clone around the player that chases the given orc.
function windCloneSpawn(target, jump) {
  const jumpRow = nv(WINDBLADE.jump, 2);
  const spawnAngle = WBG.length * 2.4;
  const x = P.p.x + Math.cos(spawnAngle) * 1.2;
  const z = P.p.z + Math.sin(spawnAngle) * 1.2;
  const cloneFigure = windCloneFig(x, z, jump.a);
  S.add(cloneFigure);
  WBG.push({
    m: cloneFigure,
    tg: target,
    hits: jump.hits,
    d: jump.cd,
    t: 0.25 * TS,
    sw: 0,
    life: jumpRow.cloneHealth * TS,
    ow: P,
    src: 's2',
  });
  V_('windpuff', x, z);
}

// Class end hook: clears all windblade state on the player.
function windEnd(pl) {
  windCancel(pl);
  pl.wbd = null;
  pl.wbj = null;
  pl.wbN = 0;
  pl.wbBT = 0;
  pl.wbsT = 0;
  pl.wbsD = 0;
  pl.wbR = 0;
  pl.wbT = 0;
  pl.wbC = 0;
  pl.wbP = 0;
  pl.wbDef = 0;
}
// Per frame for the acting player (updPlayer): timers and the projectile-return window.
function windPlayerTick(dt) {
  const ownEnemy = P.pvpE;
  P.wbsD = 0;
  P.wbsDK = 0;
  if (ownEnemy && ownEnemy.wbsT > 0) {
    P.wbsD = ownEnemy.wbsT;
    P.wbsDK = ownEnemy.wbsK;
  }
  if (P.wbsT > 0) {
    P.wbsT -= dt;
  }
  if (P.w != 15) {
    return;
  }
  if (P.wbT > 0) {
    P.wbT -= dt;
    if (P.wbT <= 0) {
      P.wbC = 0;
    }
  }
  if (P.wbR > 0) {
    P.wbR -= dt;
  }
  if (P.wbDef > 0) {
    P.wbDef -= dt;
  }
  if (P.wbBT > 0) {
    P.wbBT -= dt;
    if (P.wbBT <= 0) {
      P.wbN = 0;
    }
  }
  if (P.wbP > 0) {
    P.wbP -= dt;
    windDeflect();
  }
  if (P.wbW) {
    windChannelTick(dt);
  }
}

// Host/solo simulation: cuts and clones. Takes the frame time.
function windTick(dt) {
  windCutsTick(dt);
  windReturnClonesTick(dt);
  windLeapClonesTick(dt);
}
// Moves wind cuts in flight, hitting every enemy they cross; removes them on pillars or at end of life.
function windCutsTick(dt) {
  for (let index = WBS.length - 1; index >= 0; index--) {
    const cut = WBS[index];
    withPS(cut.ow, cut.src, () => {
      const cutPos = cut.m.position;
      const stepTime = Math.min(dt, Math.max(0, cut.life));
      const substeps = Math.max(1, Math.ceil((cut.v.length() * stepTime) / 0.4));
      let hitWall = false;
      for (let substep = 0; substep < substeps && !hitWall; substep++) {
        cutPos.addScaledVector(cut.v, stepTime / substeps);
        hitWall = inPillar(cutPos);
        // Hits the enemy if it is in reach and not hit yet.
        const cutEnemy = (enemy) => {
          if (enemy.dead || cut.h.has(enemy) || wlkDodged(enemy)) {
            return;
          }
          const distance = Math.hypot(cutPos.x - enemy.g.position.x, cutPos.z - enemy.g.position.z);
          if (distance < WINDBLADE.cut.width + enemy.cr) {
            cut.h.add(enemy);
            windHit(cut, enemy);
          }
        };
        // An empowered cut is tagged as a skill, but it is still the basic attack: totems take it as one.
        for (const enemy of E) {
          if (enemy.tot) {
            tmRun('b', null, () => cutEnemy(enemy));
          } else {
            cutEnemy(enemy);
          }
        }
      }
      cut.life -= dt;
      if (hitWall || cut.life <= 0) {
        S.remove(cut.m);
        WBS.splice(index, 1);
      }
    });
  }
}
// The clone left behind by the dash flies back to its owner, cutting on the way.
function windReturnClonesTick(dt) {
  for (let index = WBK.length - 1; index >= 0; index--) {
    const clone = WBK[index];
    if (clone.ow.down || clone.ow.gone) {
      kill(clone.m);
      WBK.splice(index, 1);
      continue;
    }
    if (clone.t > 0) {
      clone.t -= dt;
      continue;
    }
    withPS(clone.ow, clone.src, () => {
      const cloneRow = nv(WINDBLADE.clone, 0);
      const clonePos = clone.m.position;
      const toOwnerX = P.p.x - clonePos.x;
      const toOwnerZ = P.p.z - clonePos.z;
      const distanceToOwner = Math.hypot(toOwnerX, toOwnerZ);
      const stepLength = Math.min(distanceToOwner, cloneRow.velClone * dt);
      const substeps = Math.max(1, Math.ceil(stepLength / 0.25));
      const startX = clonePos.x;
      const startZ = clonePos.z;
      if (distanceToOwner > 0.01) {
        clone.m.rotation.y = Math.atan2(toOwnerX, toOwnerZ);
        for (let substep = 0; substep < substeps; substep++) {
          clonePos.x += ((toOwnerX / distanceToOwner) * stepLength) / substeps;
          clonePos.z += ((toOwnerZ / distanceToOwner) * stepLength) / substeps;
          windSweep(clonePos.x, clonePos.z, clone.hit, clone.d, clone.bleed, clone.src);
        }
      }
      clone.far += stepLength;
      if (stepLength > 0.05) {
        V_('winddash', startX, startZ, clonePos.x, clonePos.z);
      }
      if (distanceToOwner - stepLength < 0.4 || clone.far > 60) {
        V_('windpuff', clonePos.x, clonePos.z);
        kill(clone.m);
        WBK.splice(index, 1);
      }
    });
  }
}
// Leap clones chase their orc (or the closest one) and strike a few times before fading.
function windLeapClonesTick(dt) {
  for (let index = WBG.length - 1; index >= 0; index--) {
    const clone = WBG[index];
    withPS(clone.ow, clone.src, () => {
      const jumpRow = nv(WINDBLADE.jump, 2);
      const clonePos = clone.m.position;
      clone.life -= dt;
      clone.t -= dt;
      clone.sw = Math.max(0, clone.sw - dt);
      if (!clone.tg || clone.tg.dead) {
        clone.tg = nearest(E, clonePos, posE);
      }
      const target = clone.tg;
      let isMoving = false;
      if (target && !target.dead) {
        const toTargetX = target.g.position.x - clonePos.x;
        const toTargetZ = target.g.position.z - clonePos.z;
        const distance = Math.hypot(toTargetX, toTargetZ) || 0.01;
        const reach = jumpRow.rangeClone + target.cr;
        clone.m.rotation.y = Math.atan2(toTargetX, toTargetZ);
        if (distance > reach) {
          let speed = CHARACTER.speed * (1 + (P.msB || 0));
          speed *= 1 + (WPN[15].ms || 0);
          speed *= 1 + windMoveSpeedBonus(P);
          speed *= jumpRow.velClone;
          const stepLength = Math.min(distance - reach * 0.8, speed * dt);
          clonePos.x += (toTargetX / distance) * stepLength;
          clonePos.z += (toTargetZ / distance) * stepLength;
          isMoving = true;
        } else if (clone.t <= 0 && clone.hits > 0 && !wlkDodged(target)) {
          clone.hits--;
          clone.t = jumpRow.every * TS;
          clone.sw = 0.3;
          V_('windhit', target.g.position.x, target.g.position.z);
          hurt(target, clone.d);
        }
      }
      anim(clone.m, isMoving, clone.sw);
      const isFinished = P.down || P.gone || clone.life <= 0 || (clone.hits <= 0 && clone.sw <= 0);
      if (isFinished) {
        V_('windpuff', clonePos.x, clonePos.z);
        kill(clone.m);
        WBG.splice(index, 1);
      }
    });
  }
}
// Class reset hook: removes every windblade mesh, projectile and marker.
function windReset() {
  for (const view of WBV.values()) {
    if (view.mark) {
      kill(view.mark);
    }
  }
  for (const cut of WBS) {
    S.remove(cut.m);
  }
  for (const clone of [...WBK, ...WBG]) {
    kill(clone.m);
  }
  WBS.length = 0;
  WBK.length = 0;
  WBG.length = 0;
  for (const debuffMarker of WBM.values()) {
    kill(debuffMarker);
  }
  WBM.clear();
  WBV.clear();
}

// HUD (left edge): combo pips and blade-return recharge (own or watched player), plus your own "no wind" warning.
function windHud() {
  const box = $('wbhud');
  const isActive = P.w == 15 && !P.down;
  css(box, 'display', isActive ? '' : 'none');
  const showNoWind = isActive && P === LP && P.wbR > 0;
  css($('wbnowind'), 'display', showNoWind ? 'block' : 'none');
  if (!isActive) {
    return;
  }
  const comboRow = WINDBLADE.combo;
  const isEmpowered = P.wbN > 0;
  let hitsDone = 0;
  if (P.wbT > 0) {
    hitsDone = P.wbC | 0;
  }
  box.querySelectorAll('b').forEach((pip, pipIndex) => {
    let pipClass = '';
    if (isEmpowered || pipIndex == hitsDone) {
      pipClass = 'next';
    } else if (pipIndex < hitsDone) {
      pipClass = 'done';
    }
    if (pip.className !== pipClass) {
      pip.className = pipClass;
    }
  });
  let label = tl('windblade.next_slash', [hitsDone + 1, comboRow.dm.length]);
  if (isEmpowered) {
    label = tl('windblade.wind_cuts', [P.wbN]);
  } else if (hitsDone == 2) {
    label = tl('windblade.next_wind_cut');
  }
  txt(box.querySelector('span'), label);
  // Time left to chain the next hit before the combo starts over.
  let windowFraction = 0;
  if (!isEmpowered && hitsDone) {
    windowFraction = Math.max(0, Math.min(1, P.wbT / (comboRow.window * TS)));
  }
  css(box.querySelector('i'), 'width', (windowFraction * 100).toFixed(1) + '%');
  windDeflectHud();
}
// Projectile return: ready, or seconds left with a bar that fills back up.
function windDeflectHud() {
  const deflectRow = WINDBLADE.deflect;
  const element = $('wbdef');
  const cooldownLeft = Math.max(0, P.wbDef || 0);
  const elementClass = cooldownLeft > 0 ? 'cd' : '';
  css(element, 'display', deflectRow.active ? '' : 'none');
  if (element.className !== elementClass) {
    element.className = elementClass;
  }
  let label = tl('windblade.return_ready');
  if (cooldownLeft > 0) {
    label = tl('windblade.return_cooldown', [(cooldownLeft / TS).toFixed(1).replace('.', I18N.dec)]);
  }
  txt(element.querySelector('span'), label);
  css(
    element.querySelector('i'),
    'width',
    (100 * Math.max(0, 1 - cooldownLeft / (deflectRow.cooldown * TS))).toFixed(1) + '%'
  );
}

// --- Visuals (host and guests) ---
// Per-player snapshot bits: leap progress (0-6), empowered cuts left (7-9), blade recharge left (10-16), 3rd-hit channel (17+).
const windSnap = (pl) => {
  let leapProgress = 0;
  if (pl.wbj) {
    leapProgress = 1 + Math.floor(99 * Math.min(1, pl.wbj.t / pl.wbj.dur));
  }
  const empoweredCuts = Math.min(7, pl.wbN | 0);
  const rechargeFraction = Math.max(0, Math.min(1, (pl.wbR || 0) / (WINDBLADE.combo.cooldown * TS)));
  const rechargeBits = 1024 * Math.round(100 * rechargeFraction);
  return leapProgress + 128 * empoweredCuts + rechargeBits + 131072 * windChannelProgress(pl);
};
// Ground warning of the 3rd hit: the strip it covers, a fill reaching the tip on release, and its edges.
// Red for rivals, wind green for you and allies.
function windMark(isRival) {
  const group = new THREE.Group();
  const cutRow = WINDBLADE.cut;
  const stripWidth = cutRow.width * 2;
  const stripLength = cutRow.range;
  const fillColor = isRival ? 0xff3020 : WIND;
  const edgeColor = isRival ? 0xffb0a0 : WINDL;
  // Adds a flat colored plane centered at (x,z) with the given width and length.
  const addPart = (color, opacity, x, z, width, length) => {
    const plane = flat(geo('Plane', 1, 1), fx(color, opacity, { depthWrite: false }), x, 0, z);
    plane.scale.set(width, length, 1);
    group.add(plane);
    return plane;
  };
  addPart(fillColor, 0.25, 0, stripLength / 2, stripWidth, stripLength);
  group.userData.fill = addPart(fillColor, 0.5, 0, 0, stripWidth, 0.01);
  for (const edgeX of [-stripWidth / 2, stripWidth / 2]) {
    addPart(edgeColor, 0.95, edgeX, stripLength / 2, 0.12, stripLength);
  }
  addPart(edgeColor, 0.95, 0, stripLength, stripWidth + 0.12, 0.2);
  S.add(group);
  return group;
}
// Shows/updates the 3rd-hit ground warning of a player; chargePercent is the channel progress (0 hides it).
function windWarnFx(pl, view, chargePercent) {
  if (!chargePercent) {
    if (view.mark) {
      kill(view.mark);
      view.mark = null;
    }
    return;
  }
  if (!view.mark) {
    view.mark = windMark(ARENA.on && !!LP && !ally(pl, LP));
  }
  const group = view.mark;
  const playerPos = pl.p;
  let lockedAngle = pl.g.rotation.y;
  if (pl.wbW) {
    lockedAngle = pl.wbW.a;
  }
  const fillLength = (WINDBLADE.cut.range * chargePercent) / 100;
  const fill = group.userData.fill;
  group.position.set(playerPos.x, 0.13, playerPos.z);
  group.rotation.y = lockedAngle;
  fill.position.set(0, 0.005, fillLength / 2);
  fill.scale.y = Math.max(0.01, fillLength);
  // Wind gathering on the hilt.
  for (let sparkIndex = 0; sparkIndex < 2; sparkIndex++) {
    const sparkAngle = rnd(0, PI * 2);
    const sparkRadius = 1.7 * (1 - chargePercent / 100) + 0.3;
    glow(
      playerPos.x + Math.cos(sparkAngle) * sparkRadius,
      rnd(0.6, 2),
      playerPos.z + Math.sin(sparkAngle) * sparkRadius,
      sparkIndex ? WINDL : WIND,
      {
        size: 0.35 + chargePercent / 200,
        life: 0.12,
      }
    );
  }
}
// Debuff marker over an orc whose speed was stolen: spinning wind rings at the legs and a "slowed" arrow overhead.
const WBDEB = new THREE.Group();
{
  const ringMaterial = (color) =>
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false });
  // Each ring: radius, height, color.
  const ringSpecs = [
    [0.95, 0.3, 0x40ffd0],
    [0.75, 0.75, 0xc0fff0],
    [0.55, 1.15, 0x20c8a0],
  ];
  for (const [ringRadius, ringHeight, ringColor] of ringSpecs) {
    const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(ringRadius, 0.07, 5, 24, PI * 1.4), ringMaterial(ringColor));
    ringMesh.rotation.x = PI / 2;
    ringMesh.position.y = ringHeight;
    ringMesh.userData.ring = 1;
    WBDEB.add(ringMesh);
  }
  const icon = new THREE.Sprite(
    new THREE.SpriteMaterial({
      depthTest: false,
      depthWrite: false,
      transparent: true,
      map: canvasTex(64, (g, r) => {
        g.beginPath();
        g.arc(0, 0, r * 0.9, 0, 7);
        g.fillStyle = '#06382c';
        g.fill();
        g.lineWidth = r * 0.12;
        g.strokeStyle = '#60ffd0';
        g.stroke();
        g.beginPath();
        for (const y of [-0.4, 0.1]) {
          g.moveTo(-r * 0.45, y * r);
          g.lineTo(0, (y + 0.38) * r);
          g.lineTo(r * 0.45, y * r);
        }
        g.lineWidth = r * 0.17;
        g.lineCap = 'round';
        g.strokeStyle = '#e8fff6';
        g.stroke();
      }),
    })
  );
  noMip(icon.material.map);
  icon.renderOrder = 20;
  icon.position.y = 3.5;
  icon.scale.set(0.8, 0.8, 1);
  WBDEB.add(icon);
}
// Per-frame visuals of one windblade player: ground warning, frontflip, blade regrowth and wind particles.
function windPlayerFx(pl, dt) {
  let view = WBV.get(pl);
  if (!view) {
    view = {};
    WBV.set(pl, view);
    pl.g.traverse((object) => {
      if (object.userData.wblade) {
        view.blade = object;
      }
    });
  }
  const isGuest = NET.role == 'guest';
  let snapshot = 0;
  if (isGuest) {
    snapshot = pl.wbSt | 0;
  } else {
    snapshot = windSnap(pl);
  }
  const airProgress = snapshot & 127;
  const empoweredCuts = (snapshot >> 7) & 7;
  const rechargeFraction = ((snapshot >> 10) & 127) / 100;
  const playerPos = pl.p;
  const seconds = T / TS;
  const isAlive = !pl.down && !pl.gone;
  let channelPercent = 0;
  if (isAlive && state != 'over' && !stlHidden(pl)) {
    channelPercent = snapshot >> 17;
  }
  windWarnFx(pl, view, channelPercent);
  // Frontflip arc. Height and tilt are only visual (collisions and aiming use x and z).
  if (airProgress && isAlive) {
    const flipFraction = (airProgress - 1) / 99;
    playerPos.y = Math.sin(PI * flipFraction) * 5 + (1 - Math.cos(PI * 2 * flipFraction));
    pl.g.rotation.x = PI * 2 * flipFraction;
    view.air = 1;
    for (let sparkIndex = 0; sparkIndex < 3; sparkIndex++) {
      const sparkX = playerPos.x + rnd(-0.5, 0.5);
      const sparkY = playerPos.y + rnd(0, 1.5);
      const sparkZ = playerPos.z + rnd(-0.5, 0.5);
      glow(sparkX, sparkY, sparkZ, sparkIndex ? WIND : WINDL, {
        size: rnd(0.4, 0.9),
        life: 0.3,
        alpha: 0.6,
      });
    }
  } else if (view.air) {
    view.air = 0;
    playerPos.y = 0;
    pl.g.rotation.x = 0;
  }
  // The blade is gone right after a wind cut and regrows while it recharges.
  if (view.blade) {
    const bladeGrowth = 1 - rechargeFraction;
    view.blade.scale.set(
      1 + Math.sin(seconds * 23) * 0.12,
      1 + Math.sin(seconds * 31) * 0.12,
      Math.max(0.02, bladeGrowth)
    );
    view.blade.rotation.z = Math.sin(seconds * 6) * 0.3;
    view.blade.visible = bladeGrowth > 0.04;
  }
  if (!isAlive || stlHidden(pl)) {
    return;
  }
  if (view.blade && rechargeFraction < 0.6 && often(14, dt)) {
    const sparkAngle = pl.g.rotation.y + 0.6;
    const sparkX = playerPos.x + Math.sin(sparkAngle) * rnd(0.8, 1.5);
    const sparkY = playerPos.y + rnd(0.7, 1.3);
    const sparkZ = playerPos.z + Math.cos(sparkAngle) * rnd(0.8, 1.5);
    const sparkColor = Math.random() < 0.5 ? WIND : WINDL;
    glow(sparkX, sparkY, sparkZ, sparkColor, { size: 0.22, life: 0.3, vy: 0.5 });
  }
  // Empowered cuts: a whirlwind that swings between red and green.
  if (empoweredCuts) {
    const swingColor = Math.sin(seconds * 5) > 0 ? WRED : WGRN;
    const otherColor = swingColor == WRED ? WGRN : WRED;
    for (let sparkIndex = 0; sparkIndex < 5; sparkIndex++) {
      const riseFraction = (seconds * 1.3 + sparkIndex / 5) % 1;
      const sparkAngle = seconds * 11 + sparkIndex * PI * 0.4;
      const sparkRadius = 0.75 + riseFraction * 0.7;
      glow(
        playerPos.x + Math.cos(sparkAngle) * sparkRadius,
        0.2 + riseFraction * 2.3,
        playerPos.z + Math.sin(sparkAngle) * sparkRadius,
        sparkIndex % 2 ? swingColor : otherColor,
        {
          size: 0.45,
          life: 0.2,
        }
      );
    }
    if (often(30, dt)) {
      glow(playerPos.x, 1.2, playerPos.z, swingColor, { size: 2.4, life: 0.14, alpha: 0.35 });
    }
  }
}
// Class fxTick hook: visuals of every windblade player, speed-steal/bleed markers and wind cuts in flight.
function windFxTick(dtGame) {
  const dt = dtGame / TS;
  const seconds = T / TS;
  const markedKeys = new Set();
  for (const pl of PL) {
    if (pl.w == 15) {
      windPlayerFx(pl, dt);
    }
  }
  for (const [pl, view] of WBV) {
    if (!PL.includes(pl)) {
      if (view.mark) {
        kill(view.mark);
      }
      WBV.delete(pl);
    }
  }
  // Draws the debuff effects of one target at position; statusBits = enemyBits>>10 (bit 8 stolen speed, bit 9 wind bleed).
  const markTarget = (key, position, statusBits) => {
    if (statusBits & WIND_STOLEN_SPEED_BIT) {
      let debuffMarker = WBM.get(key);
      if (!debuffMarker) {
        debuffMarker = WBDEB.clone();
        S.add(debuffMarker);
        WBM.set(key, debuffMarker);
      }
      markedKeys.add(key);
      debuffMarker.position.set(position.x, 0, position.z);
      debuffMarker.children.forEach((child, childIndex) => {
        if (child.userData.ring) {
          const spinDirection = childIndex % 2 ? -1 : 1;
          child.rotation.z = seconds * (7 + childIndex * 2) * spinDirection;
        }
      });
      if (often(18, dt)) {
        const streakAngle = rnd(0, PI * 2);
        streak(
          position.x + Math.cos(streakAngle),
          rnd(0.3, 1.4),
          position.z + Math.sin(streakAngle),
          WIND,
          -Math.sin(streakAngle) * 7,
          0,
          Math.cos(streakAngle) * 7,
          {
            grav: 0,
            life: 0.2,
          }
        );
      }
    }
    if (statusBits & WIND_BLEED_BIT && often(14, dt)) {
      const dropX = position.x + rnd(-0.4, 0.4);
      const dropY = rnd(0.6, 1.8);
      const dropZ = position.z + rnd(-0.4, 0.4);
      const dropColor = Math.random() < 0.7 ? 0xd01828 : WIND;
      glow(dropX, dropY, dropZ, dropColor, {
        vy: -1.5,
        grav: 5,
        size: 0.28,
        life: 0.5,
      });
    }
  };
  for (const pl of PL) {
    if (pl.down || pl.gone || stlHidden(pl)) {
      continue;
    }
    let statusBits = 0;
    if (NET.role == 'guest') {
      statusBits = pl.wlkE | 0;
    } else if (pl.pvpE) {
      statusBits = enemyBits(pl.pvpE) >> 10;
    }
    if (statusBits) {
      markTarget(pl, pl.p, statusBits);
    }
  }
  for (const enemy of E) {
    if (!enemy.dead && !enemy.pvp && enemy.g.visible) {
      let rawBits = 0;
      if (NET.role == 'guest') {
        rawBits = enemy.vst | 0;
      } else {
        rawBits = enemyBits(enemy);
      }
      const statusBits = rawBits >> 10;
      if (statusBits) {
        markTarget(enemy, enemy.g.position, statusBits);
      }
    }
  }
  for (const [key, debuffMarker] of WBM) {
    if (!markedKeys.has(key)) {
      S.remove(debuffMarker);
      WBM.delete(key);
    }
  }
  // Wind cuts in flight and clones.
  for (const [projectileKind, projectileMesh] of liveShots()) {
    if (projectileKind < WIND_CUT_KIND || projectileKind > WIND_CLONE_KIND) {
      continue;
    }
    const meshPos = projectileMesh.position;
    if (projectileKind == WIND_CLONE_KIND) {
      if (often(20, dt)) {
        const sparkX = meshPos.x + rnd(-0.5, 0.5);
        const sparkY = rnd(0.2, 2);
        const sparkZ = meshPos.z + rnd(-0.5, 0.5);
        const sparkColor = Math.random() < 0.5 ? WIND : WINDL;
        glow(sparkX, sparkY, sparkZ, sparkColor, {
          size: rnd(0.3, 0.6),
          life: 0.35,
          alpha: 0.7,
        });
      }
      if (NET.role == 'guest') {
        anim(projectileMesh, true, 0);
      }
      continue;
    }
    for (let sparkIndex = 0; sparkIndex < 3; sparkIndex++) {
      const sideOffset = rnd(-1, 1) * WINDBLADE.cut.width;
      const cutAngle = projectileMesh.rotation.y;
      let sparkColor = sparkIndex % 2 ? WIND : WINDL;
      if (projectileKind == WIND_EMPOWERED_CUT_KIND) {
        sparkColor = sparkIndex % 2 ? WRED : WGRN;
      }
      glow(
        meshPos.x + Math.cos(cutAngle) * sideOffset,
        meshPos.y + rnd(-0.2, 0.2),
        meshPos.z - Math.sin(cutAngle) * sideOffset,
        sparkColor,
        { size: 0.4, life: 0.18, alpha: 0.7 }
      );
    }
  }
}

// Effects replayed by guests (see V_ in fx/vfxplay.js).
Object.assign(VX, {
  windshot(playerIndex, angle, isEmpowered) {
    onPl(playerIndex, (playerPos) => {
      crescent(playerPos, angle, 150, 2.2, isEmpowered ? WRED : WIND, { y: 1.2, life: 0.22 });
      crescent(playerPos, angle, 120, 1.7, isEmpowered ? WGRN : WINDL, { y: 1, life: 0.3, dir: -1 });
    });
  },
  windhit(x, z) {
    glow(x, 1.2, z, WINDL, { size: 1.3, life: 0.15 });
    for (let streakIndex = 0; streakIndex < 7; streakIndex++) {
      const streakAngle = rnd(0, PI * 2);
      const streakY = rnd(0.7, 1.7);
      const streakVy = rnd(-1, 2);
      streak(
        x,
        streakY,
        z,
        streakIndex % 2 ? WIND : 0xffffff,
        Math.cos(streakAngle) * 9,
        streakVy,
        Math.sin(streakAngle) * 9,
        {
          grav: 0,
          life: 0.18,
        }
      );
    }
  },
  windsteal(x, z) {
    decal('wave', x, z, 2.4, 0x40ffd0, { from: 1, life: 0.45 });
    implode(V(x, 0, z), WIND, 20, 2.2);
  },
  winddash(startX, startZ, endX, endZ) {
    const length = Math.hypot(endX - startX, endZ - startZ);
    const segments = Math.max(1, Math.ceil(length / 0.5));
    for (let segmentIndex = 0; segmentIndex <= segments; segmentIndex++) {
      const progress = segmentIndex / segments;
      const x = startX + (endX - startX) * progress;
      const z = startZ + (endZ - startZ) * progress;
      glow(x, 1.1, z, segmentIndex % 2 ? WIND : WINDL, { size: 0.9, life: 0.18 + progress * 0.18, alpha: 0.55 });
      if (segmentIndex % 3 == 0) {
        puff(x, z, 0.4, 0xb8e8d8, 2);
      }
    }
    if (length > 2) {
      bolt(startX, 1.1, startZ, endX, 1.1, endZ, WINDL, { n: 8, jit: 0.15, w: 0.1, life: 0.25 });
    }
  },
  windpuff(x, z) {
    puff(x, z, 0.9, 0xb8e8d8, 10);
    spray(x, 1.1, z, WINDL, 12, 5);
  },
  windbuff(playerIndex) {
    onPl(playerIndex, (playerPos) => {
      pillar(playerPos.x, playerPos.z, WRED, { r: 1.1, h: 4, life: 0.4, follow: playerPos });
      pillar(playerPos.x, playerPos.z, WGRN, { r: 0.8, h: 6, life: 0.6, follow: playerPos });
      decal('rune', playerPos.x, playerPos.z, 2.2, WGRN, { life: 0.9, spin: 9, follow: playerPos, from: 0.3 });
    });
  },
  // Take-off, plus the landing warning everyone can see for the whole flight.
  windjump(takeoffX, takeoffZ, x, z, radius, duration) {
    puff(takeoffX, takeoffZ, 1, 0xb8e8d8, 14);
    decal('wave', takeoffX, takeoffZ, 2.4, WIND, { from: 0.2, life: 0.35 });
    vobj(marker(x, z, radius, 0.16, 0xff4030, 0.95, 0.2), duration, (landingMarker) => {
      landingMarker.m.position.set(x, 0.1, z);
    });
    decal('rune', x, z, radius, 0xff6040, { life: duration, spin: 5, from: 1, alpha: 0.7 });
    decal('wave', x, z, radius, WINDL, { from: 1, life: duration });
  },
  windland(x, z, radius) {
    explosion(x, z, radius, 0x30c898, 0xe8fff6);
    for (let waveIndex = 0; waveIndex < 3; waveIndex++) {
      decal('wave', x, z, radius * (1 + waveIndex * 0.18), waveIndex % 2 ? 0xffffff : WIND, {
        from: 0.05 + waveIndex * 0.1,
        life: 0.35 + waveIndex * 0.1,
      });
    }
    const center = V(x, 0, z);
    for (let crescentIndex = 0; crescentIndex < 4; crescentIndex++) {
      crescent(center, (crescentIndex * PI) / 2, 200, radius * (0.6 + crescentIndex * 0.13), crescentIndex % 2 ? WINDL : WIND, {
        y: 0.5 + crescentIndex * 0.3,
        life: 0.35,
      });
    }
    decal('crack', x, z, radius * 0.8, 0x1a2a24, { life: 3, alpha: 0.7, from: 0.5 });
    quake(x, z, 0.35);
  },
});
classHooks({ end: windEnd, tick: windTick, playerTick: windPlayerTick, reset: windReset });
classHooks({
  // A stun cancels the third-hit channel and the cut clone dash (the leap can't be stunned: it is untargetable).
  interrupt: (pl) => {
    windCancel(pl);
    pl.wbd = null;
  },
});
defClass(15, { skill: windSkill, pose: [0, 'raise', 0] });
defSpeed((pl) => 1 + windMoveSpeedBonus(pl));
defStatus({
  fields: { slowC: 0, wbsT: 0, wbsK: 0, wbb: null },
  holds: ['slowC', 'wbsT'],
  // Removes this class's harmful effects from a purged unit.
  purge: (target) => {
    target.wbb = null;
  },
  tick: windStatus,
  slow: (target) => {
    if (!(target.slowC > 0)) {
      return null;
    }
    return target.slowCk ?? WINDBLADE.clone.slow;
  },
  mul: (target) => {
    if (target.wbsT > 0) {
      return 1 - target.wbsK;
    }
    return 1;
  },
  pvp: true,
});
defClass(15, {
  attack: windAttack,
  busy: () => !!P.wbW || windBusy(P),
  noDash: () => windBusy(P),
  onDash: () => windCancel(P),
});
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(15, {
  tips: ({ WINDBLADE, sk }) => [
    [
      tl('skill.cut_clone'),
      tl('skill.dash_of_toward_the_cursor_stopped', [
        WINDBLADE.clone.dist,
        nr(abilityDmg(WINDBLADE.clone.damage1, WINDBLADE.clone.ap1, 's0') * sk),
        apTxt(WINDBLADE.clone.ap1 * sk, 's0'),
        rt(WINDBLADE.clone.delay),
        nr(abilityDmg(WINDBLADE.clone.damage2, WINDBLADE.clone.ap2, 's0') * sk),
        apTxt(WINDBLADE.clone.ap2 * sk, 's0'),
        nr((1 - WINDBLADE.clone.slow) * 100),
        rt(WINDBLADE.clone.slowDur),
        nr(windBleedTot()),
        apTxt(WINDBLADE.bleed.ap, 'p'),
        WINDBLADE.bleed.dur,
        nr(WINDBLADE.bleed.healOrc * 100),
        nr(WINDBLADE.bleed.healMonster * 100),
      ]),
    ],
    [
      tl('skill.wind_cuts'),
      tl('skill.for_s_your_next_attacks_are', [
        rt(WINDBLADE.cuts.dur),
        WINDBLADE.cuts.attacks,
        nr((WINDBLADE.cuts.extra + apAdd(WINDBLADE.cuts.apExtra)) * 100),
        apPt(WINDBLADE.cuts.apExtra),
        rt(WINDBLADE.combo.cooldown),
      ]),
    ],
    [
      tl('skill.wind_leap'),
      tl('skill.you_leap_for_s_toward_the', [
        rt(WINDBLADE.jump.air),
        WINDBLADE.jump.max,
        dec(WINDBLADE.jump.radius),
        nr(abilityDmg(WINDBLADE.jump.damage, WINDBLADE.jump.ap, 's2') * sk),
        apTxt(WINDBLADE.jump.ap * sk, 's2'),
        rt(WINDBLADE.jump.cloneHealth),
        nr(WINDBLADE.jump.velClone),
        WINDBLADE.jump.strikes + Math.floor(scaleAdd(WINDBLADE.jump.apStrikes, 's2')),
        nr(abilityDmg(WINDBLADE.jump.cloneDamage, WINDBLADE.jump.cloneAp, 's2') * sk),
        apTxt(WINDBLADE.jump.cloneAp * sk, 's2'),
        rt(WINDBLADE.jump.every),
        nr(windBleedTot()),
        apTxt(WINDBLADE.bleed.ap, 'p'),
        WINDBLADE.bleed.dur,
        nr(WINDBLADE.bleed.healOrc * 100),
        nr(WINDBLADE.bleed.healMonster * 100),
      ]),
    ],
  ],
});
defClass(15, {
  basicTip: () => {
    const weapon = WPN[P.w];
    return tl('levelup.3_hit_combo_two_slashes_in', [
      weapon.arc,
      nr(atkDmg() * WINDBLADE.combo.dm[0]),
      nr(atkDmg() * WINDBLADE.combo.dm[1]),
      WINDBLADE.deflect.cooldown,
      nr(atkDmg() * WINDBLADE.combo.dm[2]),
      rt(WINDBLADE.combo.warning),
      WINDBLADE.cut.range,
      rt(WINDBLADE.combo.cooldown),
      nr(windBleedTot()),
      apTxt(WINDBLADE.bleed.ap, 'p'),
      WINDBLADE.bleed.dur,
      nr(WINDBLADE.bleed.healOrc * 100),
      nr(WINDBLADE.bleed.healMonster * 100),
    ]);
  },
});
// Damage type (armor or magic resist) and scaling stat of each damage source.
defClass(15, { damageStyle: WINDBLADE_DAMAGE });
defClass(15, { weaponName: 'levelup.windblade_master' });
defClass(15, { animSet: 'heavy' }); // weapon family of the animation clips
defClass(15, { twoHanded: true }); // both hands on the weapon in idle and walk

// Aim preview: the clone dash is a line, the jump is a ground circle. Returns null for the other skill.
function windbladeAimSpec(skillIndex) {
  if (skillIndex === 0) {
    const clone = nv(WINDBLADE.clone, 0);
    return { line: clone.dist, wide: clone.width * 2, c: 0x60ffd0 };
  }
  if (skillIndex === 2) {
    const jump = nv(WINDBLADE.jump, 2);
    return { def: jump.def, max: jump.max, r: jump.radius, c: 0x60ffd0 };
  }
  return null;
}

defClass(15, {
  mesh: 20,
  aim: windbladeAimSpec,
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
defClass(15, {
  passive: {
    ic: '🌪️',
    n: tl('passive.wind'),
    d: () =>
      tl('passive.your_basic_attacks_on_rival_orcs', [
        dec(windStealAmount() * 100),
        WINDBLADE.passive.stealDur,
        dec(WINDBLADE.passive.apSteal * 100),
        String(+(WINDBLADE.passive.apVel * 100).toFixed(2)).replace('.', I18N.dec),
        dec((P.ap || 0) * WINDBLADE.passive.apVel * 100),
      ]),
    st: (p) => {
      if (!(p.wbsT > 0)) {
        return null;
      }
      return { v: '+', f: p.wbsT / (WINDBLADE.passive.stealDur * TS) };
    },
  },
});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(33, (buffList, formatSeconds, f1) => {
  if (P.wbN > 0 && P.wbBT > 0) {
    const cutsRow = nv(WINDBLADE.cuts, 1);
    buffList.push({
      id: 'wbc',
      ic: '🌪️',
      n: tl('skill.wind_cuts'),
      v: '×' + P.wbN,
      t: P.wbBT,
      T: cutsRow.dur * TS,
      c: '#80ffd0',
      tip: tl('buff.wind_cuts_your_next_attacks_are', [P.wbN, nr((P.wbB || 0) * 100), formatSeconds(P.wbBT)]),
    });
  }
  if (P.w == 15 && P.wbsT > 0) {
    buffList.push({
      id: 'wbs',
      ic: '💨',
      n: tl('buff.stolen_wind'),
      v: '+' + nr(P.wbsK * 100) + '%',
      t: P.wbsT,
      T: WINDBLADE.passive.stealDur * TS,
      c: '#60ffd0',
      tip: tl('buff.stolen_wind_movement_speed_stolen_from', [nr(P.wbsK * 100), formatSeconds(P.wbsT)]),
    });
  }
  if (P.wbsD > 0) {
    buffList.push({
      id: 'wbsd',
      debuff: true,
      ic: '🌀',
      n: tl('buff.wind_stolen_from_you'),
      v: '−' + nr((P.wbsDK || 0) * 100) + '%',
      t: P.wbsD,
      T: WINDBLADE.passive.stealDur * TS,
      c: '#ff7060',
      tip: tl('buff.wind_stolen_from_you_movement_speed', [nr((P.wbsDK || 0) * 100), formatSeconds(P.wbsD)]),
    });
  }
});
// Debuff icon: windblade bleed stacks.
defDebuff({
  id: 'wind_bleed',
  read: (proxy) => {
    if (!proxy.wbb || !proxy.wbb.length) {
      return null;
    }
    const timeLeft = Math.max(...proxy.wbb.map((stack) => (stack.n - 1) * stack.iv + stack.t));
    return [timeLeft, proxy.wbb.length];
  },
  view: ([stacks], formatSeconds, timeLeft) => ({
    ic: '🌬️',
    n: tl('debuff.wind_bleed_name'),
    v: '×' + stacks,
    c: '#ff7060',
    tip: tl('debuff.wind_bleed', [stacks, formatSeconds(timeLeft)]),
  }),
});
