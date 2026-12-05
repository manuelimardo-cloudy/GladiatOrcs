// Fire mage staff (weapon 6): fireball basic attack (costs mana), Firestarter passive (burn stacks), great fireball,
// Conflagrate (instant, reacts to the stacks of the clicked enemy), burning feet (toggle).
// Times in seconds (x TS when used); ability damage = abilityDmg(damage, ap) at the skill's level.
const FBL = []; // fireballs in flight (host/solo only)
const FZN = []; // damaging fire areas (host/solo only)
const FFX = []; // fire area visuals (everyone)
// Builds the fireball model (big = great fireball) at the given position.
const fireMesh = (big, x, y, z) =>
  mesh(geo('Icosahedron', (big ? FIRE.big : FIRE.ball).size, 1), 0, x, y, z, MB(big ? 0xff5a10 : 0xff8a20));
// Launches a fireball along the facing direction; leavesFire: it leaves burning ground on impact.
function fireShot(big, damage, life, leavesFire) {
  const balanceRow = big ? nv(FIRE.big, 0) : FIRE.ball;
  const facingAngle = P.g.rotation.y;
  const mesh = fireMesh(big, P.p.x, 1.4, P.p.z);
  S.add(mesh);
  const velocity = V(Math.sin(facingAngle) * balanceRow.sp, 0, Math.cos(facingAngle) * balanceRow.sp);
  const landX = P.p.x + velocity.x * life;
  const landZ = P.p.z + velocity.z * life;
  if (big) {
    V_('fireaim', landX, landZ, balanceRow.r, balanceRow.core.r, life);
  }
  FBL.push({
    m: mesh,
    v: velocity,
    tx: landX,
    tz: landZ,
    life,
    d: damage,
    big,
    leavesFire,
    c: balanceRow,
    ow: P,
    src: TSRC,
  });
}
// Basic attack: flies up to its range and explodes on the first thing it touches.
const fireCost = () => P.mmp * FIRE.ball.mp;
// Basic attack hook: pays mana and fires a small fireball.
function fireAttack() {
  P.mp = Math.max(0, P.mp - fireCost());
  fireShot(0, atkDmg() * FIRE.ball.dm, FIRE.ball.rng / FIRE.ball.sp);
  SFX.firecast();
}
// Firestarter stacks on a unit (one burn DoT per caster, its `st` is the stack count); owner limits it to that player.
function fireStacks(unit, owner = null) {
  if (!unit.dots) {
    return 0;
  }
  let stacks = 0;
  for (const dot of unit.dots) {
    if (dot.fs && (!owner || dot.ow === owner)) {
      stacks += dot.st;
    }
  }
  return Math.min(FIRE.passive.max, stacks);
}
// Firestarter: adds one burn stack from caster to enemy (up to FIRE.passive.max). The caster keeps a single burn per
// enemy whose tick damage is multiplied by its stacks; every hit renews it, so all stacks expire together.
function fireIgnite(enemy, caster, damageSource) {
  if (enemy.dead || !enemy.dots || (enemy.t.crate && !enemy.t.dummy)) {
    return;
  }
  const passiveRow = FIRE.passive;
  const burnTicks = Math.round(passiveRow.dur / passiveRow.tick);
  const damagePerTickPerStack = scaleAdd(passiveRow.ap, 'p', caster) / burnTicks;
  const burn = enemy.dots.find((dot) => dot.fs && dot.ow === caster);
  if (burn) {
    burn.st = Math.min(passiveRow.max, burn.st + 1);
    burn.n = burnTicks;
    burn.t = passiveRow.tick * TS;
    burn.per = damagePerTickPerStack;
    burn.src = damageSource;
    return;
  }
  enemy.dots.push({
    fs: true,
    damageSlot: 'p', // damage style entry that types its ticks
    st: 1,
    n: burnTicks,
    iv: passiveRow.tick * TS,
    t: passiveRow.tick * TS,
    per: damagePerTickPerStack,
    ow: caster,
    src: damageSource,
  });
}
// Explodes a fireball: damages and knocks back everything in the radius (double damage in the core of the great
// fireball), adds one Firestarter stack, and leaves the ground fire.
function fireBoom(fireball) {
  const balanceRow = fireball.c;
  const { x, z } = fireball.m.position;
  ring(x, z, balanceRow.r, 0xff6a20);
  V_('boom', x, z, balanceRow.r, fireball.big ? 1 : 0);
  burst(V(x, 0, z), 0xff7a20, fireball.big ? 22 : 10);
  burst(V(x, 0, z), 0xffd040, fireball.big ? 10 : 4);
  if (fireball.big) {
    SFX.fireboom();
    V_('fireaimoff', fireball.tx, fireball.tz);
  }
  eachE(
    x,
    z,
    balanceRow.r,
    (e) => {
      let damage = fireball.d * rnd(0.85, 1.15);
      if (fireball.big) {
        const coreRow = balanceRow.core;
        const distanceToCenter = Math.hypot(e.g.position.x - x, e.g.position.z - z);
        const isInCore = distanceToCenter < coreRow.r + e.cr;
        if (isInCore) {
          damage *= coreRow.mult;
        }
        hurt(e, damage);
      } else {
        basicHurt(e, damage);
      }
      knock(e, V(x, 0, z), 0.5);
      fireIgnite(e, fireball.ow, fireball.src);
    },
    true
  );
  if (fireball.leavesFire) {
    const groundRow = balanceRow.ground;
    const groundDuration = groundRow.dur * TS;
    FZN.push({
      x,
      z,
      r: balanceRow.r,
      t: groundDuration,
      iv: groundRow.every * TS,
      nx: groundRow.every * TS,
      n: Math.floor(groundRow.dur / groundRow.every),
      ow: fireball.ow,
      src: fireball.src,
    });
    burnFx(x, z, balanceRow.r, groundDuration);
    emit('burn', [x, z, balanceRow.r, groundDuration]);
  }
}
// Enemy the cursor points at: the closest burning one (own stacks) near the cursor and within range; without a
// cursor (touch) the closest burning enemy to the caster. Returns null when there is none.
function conflagTarget() {
  const conflagRow = FIRE.conflag;
  const usesCursor = cursorAim();
  const origin = usesCursor ? CUR : P.p;
  const maxFromOrigin = usesCursor ? conflagRow.pick : conflagRow.range;
  let closest = null;
  let closestDistance = Infinity;
  for (const e of E) {
    if (e.dead || fireStacks(e, P) === 0) {
      continue;
    }
    const enemyPos = e.g.position;
    const distanceToOrigin = Math.hypot(enemyPos.x - origin.x, enemyPos.z - origin.z);
    const distanceToCaster = Math.hypot(enemyPos.x - P.p.x, enemyPos.z - P.p.z);
    const isPicked = distanceToOrigin < maxFromOrigin + e.cr;
    const isInRange = distanceToCaster < conflagRow.range + e.cr;
    if (isPicked && isInRange && distanceToOrigin < closestDistance) {
      closest = e;
      closestDistance = distanceToOrigin;
    }
  }
  return closest;
}
// Burn damage still pending on the caster's Firestarter burn of a unit (remaining ticks x damage per tick x stacks).
function firePendingDamage(unit, caster) {
  let pending = 0;
  for (const burn of unit.dots) {
    if (burn.fs && burn.ow === caster) {
      pending += burn.n * burn.per * burn.st;
    }
  }
  return pending;
}
// Conflagrate: finishes the burn of the picked enemy: it takes the pending burn damage x multiplier + base + AP at
// once and the stacks are consumed; the effect depends on the stacks it had: 1 slows, 2 slows more, max stacks stun.
function fireConflagrate() {
  const target = conflagTarget();
  if (!target) {
    return;
  }
  const conflagRow = FIRE.conflag;
  const stacks = fireStacks(target, P);
  const { x, z } = target.g.position;
  ring(x, z, target.cr + 1, 0xff6a20);
  V_('boom', x, z, target.cr + 1, 0);
  SFX.conflagrate();
  burst(V(x, 0, z), 0xffd040, 8);
  const pendingDamage = firePendingDamage(target, P);
  target.dots = target.dots.filter((stack) => !(stack.fs && stack.ow === P));
  const finishDamage = pendingDamage * conflagRow.pendingMult + abilityDmg(conflagRow.base, conflagRow.ap) * skillDmgMult();
  hurt(target, finishDamage, false, false);
  if (target.dead) {
    return;
  }
  if (stacks >= FIRE.passive.max) {
    target.stun = Math.max(target.stun || 0, conflagRow.stun * TS);
    return;
  }
  const slow = stacks === 1 ? conflagRow.slowWith1 : conflagRow.slowWith2;
  const slowFactor = 1 - slow;
  const isAlreadySlowed = target.fireSlowT > 0;
  target.fireSlowK = isAlreadySlowed ? Math.min(target.fireSlowK, slowFactor) : slowFactor;
  target.fireSlowT = conflagRow.slowDur * TS;
}
const FIREBALL_DEFAULT_AIM = 8; // great fireball distance when there is no cursor to aim with
// Skill hook: 0 great fireball (flies to the aimed point), 1 Conflagrate, 2 burning feet toggle.
function fireSkill(skillIndex) {
  const playerPos = P.p;
  const skillMult = skillDmgMult();
  if (skillIndex == 0) {
    const balanceRow = nv(FIRE.big, 0);
    const target = aimPoint(FIREBALL_DEFAULT_AIM, balanceRow.rng);
    const distance = Math.max(1, Math.hypot(target.x - playerPos.x, target.z - playerPos.z));
    fireShot(1, abilityDmg(balanceRow.damage, balanceRow.ap) * skillMult, distance / balanceRow.sp, true);
    SFX.fireballcast();
  }
  if (skillIndex == 1) {
    fireConflagrate();
  }
  if (skillIndex == 2) {
    if (P.ffOn) {
      feetOff(lk('float.feet_off'));
    } else {
      P.ffOn = true;
      P.ffT = 0;
      P.cd[2] = 0;
      feetClear();
      pop(playerPos, lk('float.feet_on'), '#ff8a30');
    }
  }
}
// Burning feet: max FIRE.feet.dur s; cooldown starts when they go out (hand, timeout, no mana). Break roots, halve slows.
function feetOff(msg) {
  P.ffOn = false;
  const cooldown = nv(FIRE.feet, 2).cd * TS;
  P.cd[2] = cooldown;
  P.cmx[2] = cooldown;
  if (msg) {
    pop(P.p, msg, '#c0a080');
  }
}
// Breaks roots on the player's own combat entity (slows stay, but weaker: see slowShare).
function feetClear() {
  const playerEntity = P.pvpE;
  if (playerEntity) {
    clearHolds(playerEntity, true, false);
  }
}
// Burning feet: drains mana every frame while on and switches itself off when mana runs out.
const feetRate = () => {
  const balanceRow = nv(FIRE.feet, 2);
  return Math.min(balanceRow.max, balanceRow.drain + balanceRow.ramp * Math.floor(P.ffT || 0));
};
// Per-frame while the feet are on: ramps the mana drain, ends them on timeout or no mana.
function feetTick(dt) {
  P.ffT = (P.ffT || 0) + dt / TS;
  feetClear();
  if (P.ffT >= nv(FIRE.feet, 2).dur) {
    feetOff(lk('float.feet_off'));
    return;
  }
  P.mp -= (P.mmp * feetRate() * dt) / TS;
  if (P.mp <= 0) {
    P.mp = 0;
    feetOff();
    if (P === LP) {
      pop(P.p, lk('passive.no_mana'), '#7fb0ff');
    }
  }
}
// Per-frame channel dispatcher: routes every class's channel to its tick.
function chanTick(dt) {
  const channel = P.chan;
  // Channels that bring their own tick (it takes the frame time).
  if (channel.tick) {
    channel.tick(dt);
    return;
  }
  if (channel.k == 'lunge') {
    lungeTick(dt);
    return;
  }
  if (channel.k == 'drums') {
    drumTick(dt);
    return;
  }
  if (channel.k == 'deton') {
    detonTick(dt);
    return;
  }
  if (channel.k == 'bowpen') {
    channel.t -= dt;
    P.cast = { k: 'raise', t: Math.max(0.01, channel.t), d: channel.dur };
    if (channel.t <= 0) {
      P.chan = null;
      P.cast = null;
      const arrowRow = channel.c;
      fireArrow(abilityDmg(arrowRow.damage, arrowRow.ap, 's1'), 1, 0, 0, arrowRow.vel, arrowRow.range / arrowRow.vel);
    }
    return;
  }
  // Unknown channel kind: drop it so the player never stays stuck.
  P.chan = null;
  P.cast = null;
}
// Enemies inside a burning ground circle.
function inFire(zone, e) {
  const enemyPos = e.g.position;
  return Math.hypot(enemyPos.x - zone.x, enemyPos.z - zone.z) < zone.r + e.cr;
}
// Host/solo per frame: moves fireballs (exploding on contact or at end of range); ground fires add a stack every few seconds.
function fireTick(dt) {
  for (let fireballIndex = FBL.length - 1; fireballIndex >= 0; fireballIndex--) {
    const fireball = FBL[fireballIndex];
    withPS(fireball.ow, fireball.src, () => {
      const position = fireball.m.position;
      const balanceRow = fireball.c;
      const subSteps = Math.max(1, Math.ceil((fireball.v.length() * dt) / 0.4));
      const stepTime = Math.min(dt, Math.max(0, fireball.life)) / subSteps;
      let hit = false;
      let hitEnemy = false;
      for (let subStep = 0; subStep < subSteps && !hit; subStep++) {
        position.addScaledVector(fireball.v, stepTime);
        const hitsEnemy = E.some(
          (e) => !e.dead && Math.hypot(position.x - e.g.position.x, position.z - e.g.position.z) < balanceRow.size + e.cr
        );
        hit = inPillar(position) || hitsEnemy;
        hitEnemy = hitEnemy || hitsEnemy;
      }
      fireball.life -= dt;
      if (hit || fireball.life <= 0) {
        fireBoom(fireball);
        if (!fireball.big && !hitEnemy) {
          V_('firefizzle');
        }
        kill(fireball.m);
        FBL.splice(fireballIndex, 1);
      }
    });
  }
  for (let zoneIndex = FZN.length - 1; zoneIndex >= 0; zoneIndex--) {
    const zone = FZN[zoneIndex];
    withPS(zone.ow, zone.src, () => {
      zone.t -= dt;
      zone.nx -= dt;
      while (zone.nx <= 0 && zone.n > 0) {
        zone.n--;
        zone.nx += zone.iv;
        for (const e of E) {
          if (!e.dead && inFire(zone, e)) {
            fireIgnite(e, zone.ow, zone.src);
          }
        }
      }
      if (zone.n <= 0 && zone.t <= 0) {
        FZN.splice(zoneIndex, 1);
      }
    });
  }
}
// Visuals, replayed by guests from the 'burn' event.
function burnFx(x, z, radius, duration) {
  ring(x, z, FIRE.big.core.r, 0xffd040);
  FFX.push({
    m: marker(x, z, radius, 0.3, 0xff5a10, 0.8, 0.3),
    t: duration,
    at: () => {
      const angle = rnd(0, PI * 2);
      const distance = radius * Math.sqrt(Math.random());
      return { x: x + Math.cos(angle) * distance, z: z + Math.sin(angle) * distance };
    },
    rate: 45,
    h: 2,
    acc: 0,
  });
}
// Bits of enemyBits that carry the Firestarter stacks (0-3); players get them shifted by 10 (the status code).
const FIRE_STACK_SHIFT = 29;
const BURN_FLAME_RATE = 45; // flame particles per second for each small flame (1-2 stacks)
const BURN_ENGULF_RATE = 420; // flame particles per second when the whole body is engulfed (3 stacks)
// Spawns about `ratePerSecond * dt` flame particles this frame (whole part plus a random remainder).
function burnFlameCount(ratePerSecond, dt) {
  const expected = (dt / TS) * ratePerSecond;
  const whole = Math.floor(expected);
  return whole + (Math.random() < expected - whole ? 1 : 0);
}
// Flames on a burning unit: 1 stack = one small flame on the chest, 2 = a second one on the opposite side,
// 3 = the whole body engulfed in big flames.
function burnStackFx(position, stacks, radius, height, dt) {
  if (stacks <= 0) {
    return;
  }
  const isEngulfed = stacks >= FIRE.passive.max;
  if (isEngulfed) {
    for (let flame = burnFlameCount(BURN_ENGULF_RATE, dt); flame > 0; flame--) {
      const angle = rnd(0, PI * 2);
      const distance = radius * rnd(0.2, 1.3);
      const flameColor = Math.random() < 0.4 ? 0xffd040 : 0xff5a10;
      glow(position.x + Math.cos(angle) * distance, rnd(0.05, height * 1.1), position.z + Math.sin(angle) * distance, flameColor, {
        vy: rnd(2, 5),
        size: rnd(1.2, 2),
        life: 0.6,
        alpha: 1,
        grow: -0.5,
      });
    }
    return;
  }
  for (let anchorIndex = 0; anchorIndex < stacks; anchorIndex++) {
    const anchorAngle = anchorIndex * PI + 0.8;
    const anchorX = position.x + Math.cos(anchorAngle) * radius * 0.6;
    const anchorZ = position.z + Math.sin(anchorAngle) * radius * 0.6;
    for (let flame = burnFlameCount(BURN_FLAME_RATE, dt); flame > 0; flame--) {
      const flameColor = Math.random() < 0.35 ? 0xffd040 : 0xff5a10;
      glow(anchorX + rnd(-0.1, 0.1), rnd(height * 0.35, height * 0.55), anchorZ + rnd(-0.1, 0.1), flameColor, {
        vy: rnd(1, 2),
        size: rnd(0.6, 0.95),
        life: 0.5,
        alpha: 1,
        grow: -0.5,
      });
    }
  }
}
const FIRE_BURN_SOUND_GAIN = 0.5; // volume of the burning loop sound
const FIRE_SOUND_OVERLAP_MS = 100; // each loop restarts this early so the clips' fades crossfade
const FIRE_BURN_SOUND_LENGTH_MS = 1170 - FIRE_SOUND_OVERLAP_MS; // trimmed clip length minus the overlap
const FIRE_GROUND_SOUND_GAIN = FIRE_BURN_SOUND_GAIN * 0.25; // burning ground: a quarter of the passive's volume
const FIRE_GROUND_SOUND_LENGTH_MS = 9290 - FIRE_SOUND_OVERLAP_MS; // trimmed clip length minus the overlap
let fireBurnSoundEndsAt = 0; // performance.now() when the current burning sound ends
let fireGroundSoundEndsAt = 0; // performance.now() when the current ground fire sound ends
// Plays the ground fire sound (locally on every client) while at least one burning area exists.
function fireGroundSoundTick() {
  const now = performance.now();
  if (FFX.length == 0 || now < fireGroundSoundEndsAt) {
    return;
  }
  if (recSnd('fireground', FIRE_GROUND_SOUND_GAIN)) {
    fireGroundSoundEndsAt = now + FIRE_GROUND_SOUND_LENGTH_MS;
  }
}
const FIRE_BURN_SOUND_STACK_GAIN = [0, 0.5, 1, 1.8]; // volume multiplier by the highest stack count on screen
// Plays the burning sound (locally on every client), louder the more stacks the most-burning unit has.
function fireBurnSoundTick(highestStacks) {
  const now = performance.now();
  if (highestStacks <= 0 || now < fireBurnSoundEndsAt) {
    return;
  }
  const stackGain = FIRE_BURN_SOUND_STACK_GAIN[Math.min(highestStacks, FIRE_BURN_SOUND_STACK_GAIN.length - 1)];
  if (recSnd('fireburn', FIRE_BURN_SOUND_GAIN * stackGain)) {
    fireBurnSoundEndsAt = now + FIRE_BURN_SOUND_LENGTH_MS;
  }
}
const FEET_WALK_SOUND_GAIN = 0.7; // volume of the ignition sound when the burning feet turn on
const FEET_CROSSFADE_START_S = 0.2; // s after ignition the crossfade starts (just before its loudest part)
const FEET_CROSSFADE_S = 0.5; // s the ignition fades out while the fire loop fades in
const FEET_FIRE_SOUND_GAIN = 0.4; // volume of the ground fire loop while the feet burn
const FEET_SOUND_FADE_OUT_S = 0.4; // s the fire loop fades out when the feet go out
const feetSounds = new Map(); // player -> { ignition, fire } sound handles while their feet burn
// Starts the burning feet sound: ignition crossfading into the ground fire loop. Returns its handles.
function startFeetSound() {
  const ignition = recVoice('firewalk', FEET_WALK_SOUND_GAIN);
  if (ignition) {
    ignition.fadeTo(0, FEET_CROSSFADE_START_S, FEET_CROSSFADE_S);
  }
  const fire = recVoice('fireground', FEET_FIRE_SOUND_GAIN, {
    loop: true,
    delay: FEET_CROSSFADE_START_S,
    fadeIn: FEET_CROSSFADE_S,
    overlap: FIRE_SOUND_OVERLAP_MS / 1000,
  });
  return { ignition, fire };
}
// Fades out both parts of a burning feet sound.
function stopFeetSound(sound) {
  for (const handle of [sound.ignition, sound.fire]) {
    if (handle) {
      handle.stop(FEET_SOUND_FADE_OUT_S);
    }
  }
}
// Plays the burning feet sound (locally on every client) for as long as each player's feet burn.
function feetSoundTick() {
  for (const pl of PL) {
    const isBurning = pl.ffOn && !pl.down && !pl.gone && !mute;
    const sound = feetSounds.get(pl);
    if (isBurning && !sound) {
      const started = startFeetSound();
      const isLoaded = started.ignition || started.fire;
      if (isLoaded) {
        feetSounds.set(pl, started);
      }
    }
    if (!isBurning && sound) {
      stopFeetSound(sound);
      feetSounds.delete(pl);
    }
  }
  for (const [pl, sound] of feetSounds) {
    if (!PL.includes(pl)) {
      stopFeetSound(sound);
      feetSounds.delete(pl);
    }
  }
}
// Per-frame: flames over every unit with Firestarter stacks (guests read the stacks from the snapshot).
function burnStacksFxTick(dt) {
  const isGuest = NET.role == 'guest';
  let highestStacks = 0;
  for (const enemy of E) {
    if (enemy.dead || enemy.pvp || !enemy.g.visible) {
      continue;
    }
    const stacks = isGuest ? ((enemy.vst | 0) >> FIRE_STACK_SHIFT) & 3 : fireStacks(enemy);
    highestStacks = Math.max(highestStacks, stacks);
    burnStackFx(enemy.g.position, stacks, enemy.cr * 0.8, 1.8 * enemy.t.s, dt);
  }
  for (const pl of PL) {
    if (pl.down || pl.gone) {
      continue;
    }
    let stacks = 0;
    if (isGuest) {
      stacks = ((pl.wlkE | 0) >> (FIRE_STACK_SHIFT - 10)) & 3;
    } else if (pl.pvpE) {
      stacks = fireStacks(pl.pvpE);
    }
    highestStacks = Math.max(highestStacks, stacks);
    burnStackFx(pl.p, stacks, 0.6, 1.8, dt);
  }
  fireBurnSoundTick(highestStacks);
}
// Landing markers of great fireballs in flight (everyone): { m: mesh, x, z, t: time left }.
const FIRE_LANDINGS = [];
// Shows where a great fireball will explode if it hits nothing: blast radius plus its double damage core.
function fireLandingFx(x, z, radius, coreRadius, life) {
  const landingMarker = marker(x, z, radius, 0.1, 0xff6a20, 0.9, 0.25);
  const coreMarker = marker(0, 0, coreRadius, 0.06, 0xffd040, 0.9, 0.2);
  S.remove(coreMarker);
  coreMarker.rotation.x = 0; // the parent is already laid flat
  coreMarker.position.set(0, 0, 0.005); // local z is up: just above the outer fill
  landingMarker.add(coreMarker);
  FIRE_LANDINGS.push({ m: landingMarker, x, z, t: Math.min(5, life) });
}
// Removes the landing marker closest to (x, z): its fireball just exploded (maybe early, on contact).
function fireLandingOff(x, z) {
  let closestIndex = -1;
  let closestDistance = Infinity;
  FIRE_LANDINGS.forEach((landing, index) => {
    const distance = Math.hypot(landing.x - x, landing.z - z);
    if (distance < closestDistance) {
      closestDistance = distance;
      closestIndex = index;
    }
  });
  if (closestIndex >= 0 && closestDistance < 0.5) {
    kill(FIRE_LANDINGS[closestIndex].m);
    FIRE_LANDINGS.splice(closestIndex, 1);
  }
}
// Per-frame: removes landing markers whose fireball should already have landed.
function fireLandingTick(dt) {
  for (let index = FIRE_LANDINGS.length - 1; index >= 0; index--) {
    const landing = FIRE_LANDINGS[index];
    landing.t -= dt;
    if (landing.t <= 0) {
      kill(landing.m);
      FIRE_LANDINGS.splice(index, 1);
    }
  }
}
Object.assign(VX, { fireaim: fireLandingFx, fireaimoff: fireLandingOff });
// Per-frame: spawns sparks over every burning area and removes the expired ones.
function fireFxTick(dt) {
  burnStacksFxTick(dt);
  fireLandingTick(dt);
  fireGroundSoundTick();
  feetSoundTick();
  for (let areaIndex = FFX.length - 1; areaIndex >= 0; areaIndex--) {
    const area = FFX[areaIndex];
    area.t -= dt;
    area.acc += (dt / TS) * area.rate;
    while (area.acc >= 1) {
      area.acc--;
      const sparkPos = area.at();
      spark(
        sparkPos.x,
        rnd(0.1, 0.6),
        sparkPos.z,
        Math.random() < 0.3 ? 0xffd040 : 0xff6a10,
        area.h * rnd(0.6, 1.2),
        rnd(0.5, 1)
      );
    }
    if (area.t <= 0) {
      kill(area.m);
      FFX.splice(areaIndex, 1);
    }
  }
}
// Class reset hook: removes all fireballs and fire areas.
function fireReset() {
  for (const fireball of FBL) {
    kill(fireball.m);
  }
  for (const area of FFX) {
    kill(area.m);
  }
  for (const landing of FIRE_LANDINGS) {
    kill(landing.m);
  }
  FIRE_LANDINGS.length = 0;
  FBL.length = 0;
  FZN.length = 0;
  FFX.length = 0;
}
classHooks({
  // Turns the burning feet off when the fight ends.
  end: (pl) => {
    pl.ffOn = false;
  },
  // Ticks the burning feet while they are on.
  playerTick: (dt) => {
    if (P.ffOn) {
      feetTick(dt);
    }
  },
  // A stun puts the burning feet out and starts their cooldown.
  interrupt: () => {
    if (P.ffOn) {
      feetOff(lk('float.feet_off'));
    }
  },
  tick: fireTick,
  fxTick: fireFxTick,
  reset: fireReset,
});
// cdFree: the feet toggle shows no cooldown while on.
defClass(6, {
  skill: fireSkill,
  pose: ['shout', 'raise', 'raise'],
  cdFree: (skillIndex) => skillIndex == 2 && P.ffOn,
  // Refuses Conflagrate when no burning enemy is under the cursor (nothing is paid); returns true when refused.
  guard: (skillIndex) => {
    if (skillIndex == 1 && !conflagTarget()) {
      if (P === LP) {
        pop(P.p, lk('float.no_burning_target'), '#ffb040');
      }
      return true;
    }
  },
});
// Speed multiplier while the burning feet are on.
defSpeed((pl) => (pl.ffOn ? 1 + nv(FIRE.feet, 2).ms : 1));
// Slows of the player's arena proxy: while the burning feet are on only slowShare of each slow applies.
defSlowResist((pl, slowFactor) => {
  if (!pl.ffOn) {
    return slowFactor;
  }
  return 1 - (1 - slowFactor) * nv(FIRE.feet, 2, pl).slowShare;
});
defStatus({
  fields: { slowF: 0 },
  timers: ['slowF'],
  holds: ['slowF'],
  slow: (e) => {
    if (e.slowF > 0) {
      return e.slowFk;
    }
    return null;
  },
});
// Conflagrate slow on an enemy: fireSlowT time left, fireSlowK movement multiplier.
defStatus({
  fields: { fireSlowT: 0, fireSlowK: 1 },
  timers: ['fireSlowT'],
  holds: ['fireSlowT'],
  slow: (e) => {
    if (e.fireSlowT > 0) {
      return e.fireSlowK;
    }
    return null;
  },
});
defClass(6, { attack: fireAttack, attackCost: () => fireCost() });
// Skill tooltips: tables arrive already resolved at the skill's level (see tipS2).
defClass(6, {
  tips: ({ FIRE, D, sk, f }) => [
    [
      tl('skill.fireball'),
      tl('skill.large_ball_toward_the_cursor_range', [
        FIRE.big.rng,
        FIRE.big.r,
        nr(D(FIRE.big.damage, FIRE.big.ap) * sk),
        apTxt(FIRE.big.ap * sk),
        FIRE.big.core.mult,
        FIRE.big.core.r,
        rt(FIRE.big.ground.dur),
        rt(FIRE.big.ground.every),
      ]),
    ],
    [
      tl('skill.conflagrate'),
      tl('skill.instant_click_a_burning_enemy', [
        FIRE.conflag.range,
        FIRE.conflag.pick,
        FIRE.conflag.pendingMult,
        nr(D(FIRE.conflag.base, FIRE.conflag.ap) * sk),
        apTxt(FIRE.conflag.ap * sk),
        nr(FIRE.conflag.slowWith1 * 100),
        nr(FIRE.conflag.slowWith2 * 100),
        rt(FIRE.conflag.slowDur),
        rt(FIRE.conflag.stun),
        FIRE.passive.max,
      ]),
    ],
    [
      tl('skill.flaming_feet'),
      tl('skill.toggle_while_active_your_feet_burn', [
        nr(FIRE.feet.ms * 100),
        dec(FIRE.feet.drain * 100),
        nr(FIRE.feet.ramp * 100),
        nr(FIRE.feet.max * 100),
        f(FIRE.feet.dur),
        f(FIRE.feet.cd),
        nr(FIRE.feet.slowShare * 100),
      ]),
    ],
  ],
});
defClass(6, {
  basicTip: () =>
    tl('levelup.fires_an_orb_toward_the_cursor', [
      String(FIRE.ball.r).replace('.', I18N.dec),
      String(+(FIRE.ball.mp * 100).toFixed(1)).replace('.', I18N.dec),
    ]),
});
defClass(6, { atkMul: () => FIRE.ball.dm });
defClass(6, { weaponName: 'levelup.fire_staff' });
// Damage type and scaling of each source, and the AP ratio of the caster basic attack.
defClass(6, { damageStyle: FIRE_DAMAGE, basicAp: () => FIRE.ball.ap });
// Passive slot: Firestarter. It has no counter of its own: the stacks live on the enemies.
defClass(6, {
  passive: {
    ic: '🔥',
    n: tl('passive.firestarter'),
    d: () =>
      tl('passive.firestarter_desc', [
        nr(scaleAdd(FIRE.passive.ap, 'p')),
        apTxt(FIRE.passive.ap, 'p'),
        rt(FIRE.passive.dur),
        FIRE.passive.max,
      ]),
    st: (caster) => fireHudStacks(caster),
  },
});

// Stacks the fire mage `caster` has on the unit; guests only know the snapshot bits (all casters' stacks).
function fireStacksSeen(unit, caster) {
  if (NET.role == 'guest') {
    return ((unit.vst | 0) >> FIRE_STACK_SHIFT) & 3;
  }
  return fireStacks(unit, caster);
}
// Passive HUD counter: the highest own stack count on any enemy and the time left of its longest stack (0..1).
// Returns { v, f } for the passive button, or null when nothing is burning.
function fireHudStacks(caster) {
  let bestStacks = 0;
  let bestFraction = 0;
  const fullTicks = Math.round(FIRE.passive.dur / FIRE.passive.tick);
  for (const enemy of E) {
    if (enemy.dead) {
      continue;
    }
    const stacks = fireStacksSeen(enemy, caster);
    if (stacks === 0 || stacks < bestStacks) {
      continue;
    }
    let fraction = 1;
    if (enemy.dots) {
      const ownDots = enemy.dots.filter((dot) => dot.fs && dot.ow === caster);
      fraction = Math.max(...ownDots.map((dot) => (dot.n - 1 + dot.t / dot.iv) / fullTicks));
    }
    bestFraction = stacks > bestStacks ? fraction : Math.max(bestFraction, fraction);
    bestStacks = stacks;
  }
  if (bestStacks === 0) {
    return null;
  }
  return { v: '×' + bestStacks, f: Math.min(1, bestFraction) };
}
// Firestarter stacks burning the player `pl` (any caster); 0 when none.
function fireStacksOnPlayer(pl) {
  if (NET.role == 'guest') {
    return ((pl.wlkE | 0) >> (FIRE_STACK_SHIFT - 10)) & 3;
  }
  return pl.pvpE ? fireStacks(pl.pvpE) : 0;
}
// Frames left on the longest Firestarter burn on unit (any caster); 0 when it is not burning.
function fireBurnFramesLeft(unit) {
  let framesLeft = 0;
  for (const dot of unit.dots || []) {
    if (dot.fs) {
      framesLeft = Math.max(framesLeft, (dot.n - 1) * dot.iv + dot.t);
    }
  }
  return framesLeft;
}
// Time left (game units) on the Firestarter burn of player pl, on any client (synced to guests).
const fireBurnTimeOnPlayer = defPlayerTimer('fireBurn', (pl) => (pl.pvpE ? fireBurnFramesLeft(pl.pvpE) : 0));
// Buff icon for a player who is burning from Firestarter stacks, counting down until the stacks go out.
defBuffs(24, (buffList, formatSeconds) => {
  const stacks = fireStacksOnPlayer(P);
  if (stacks === 0) {
    return;
  }
  buffList.push({
    id: 'burn',
    debuff: true,
    ic: '🔥',
    n: tl('buff.burning'),
    v: '×' + stacks,
    t: fireBurnTimeOnPlayer(P),
    T: FIRE.passive.dur * TS,
    c: '#ff7a30',
    tip: tl('buff.burning_desc', [stacks, FIRE.passive.max, rt(FIRE.passive.dur)]),
  });
});

// Aim preview: the fireball's ground circle. Returns null for the other skills.
function fireAimSpec(skillIndex) {
  if (skillIndex !== 0) {
    return null;
  }
  const fireball = nv(FIRE.big, 0);
  return { def: FIREBALL_DEFAULT_AIM, max: fireball.rng, r: fireball.r, c: 0xff6a20, core: fireball.core.r, coreC: 0xffd040 };
}

// Cost label: burning feet drain a share of max mana per second, not a flat cost. Returns null for other skills.
function fireCostText(skillIndex) {
  if (skillIndex !== 2) {
    return null;
  }
  const drainPerSecond = P.ffOn ? feetRate() : nv(FIRE.feet, 2).drain;
  return dec(drainPerSecond * 100) + '%/s';
}

// Glow of the skill button while the burning feet are on.
function fireButtonGlow(skillIndex) {
  return skillIndex === 2 && P.ffOn ? '0 0 12px 3px #ff7a20' : '';
}

defClass(6, {
  mesh: 11,
  aim: fireAimSpec,
  costText: fireCostText,
  glow: fireButtonGlow,
});
// Buff icons (see buffList): added for any player carrying the state; the first number is the sort order.
defBuffs(56, (L, s, f1) => {
  const feetRow = nv(FIRE.feet, 2);
  if (P.ffOn) {
    L.push({
      id: 'ff',
      ic: '🔥',
      n: tl('skill.flaming_feet'),
      v: '+' + nr(feetRow.ms * 100) + '%',
      t: Math.max(0, (feetRow.dur - (P.ffT || 0)) * TS),
      T: feetRow.dur * TS,
      c: '#ff7a20',
      tip: tl('buff.flaming_feet_movement_speed_consumes_of', [
        nr(feetRow.ms * 100),
        dec(feetRate() * 100),
        nr(feetRow.ramp * 100),
        nr(feetRow.max * 100),
        rt(feetRow.dur),
        rt(feetRow.cd),
        s(Math.max(0, (feetRow.dur - (P.ffT || 0)) * TS)),
      ]),
    });
  }
});
