// Hunter's Bow skills.
// Fires an arrow from the player toward the cursor. Takes damage, piercing flag, slow flag, basic-attack flag, speed and lifetime.
function fireArrow(damage, pierce, slow, isBasicAttack, speed, life, onHit, onMiss, resistIgnore = 0) {
  aimCur();
  const facingAngle = P.g.rotation.y;
  let arrowMesh;
  if (pierce) {
    arrowMesh = mesh(geo('Box', 0.16, 0.16, 1.5), 0, P.p.x, 1.4, P.p.z, M(0x7fe8ff, 0x2a8aaa));
  } else {
    arrowMesh = B(0.08, 0.08, 0.9, 0xe8d8a8, P.p.x, 1.4, P.p.z);
  }
  arrowMesh.rotation.y = facingAngle;
  S.add(arrowMesh);
  PA.push({
    m: arrowMesh,
    v: V(Math.sin(facingAngle) * speed, 0, Math.cos(facingAngle) * speed), // velocity
    life, // seconds left
    d: damage, // damage
    pierce, // goes through enemies
    slow, // applies the arrow slow on hit
    bas: isBasicAttack, // basic attack (counts as a basic hit)
    pen: pierce, // piercing arrow (ignores pillars)
    resistIgnore, // share of the target's armor/magic resist the hit ignores
    bow: 1, // bow arrow (plays the miss sound when it ends without a hit)
    h: [], // enemies already hit
    onHit, // optional callback(enemy) when the arrow hits
    onMiss, // optional callback when the arrow ends without hitting anything
    ow: P, // owner
    src: TSRC, // damage source tag
  });
}
// Piercing Arrow recoil: a leap of backJump units opposite to where the arrow just flew; the pose reuses the claws leap.
function bowRecoilJump(backJump) {
  const facingAngle = P.g.rotation.y;
  const flightSeconds = backJump / BOW_RECOIL_SPEED;
  P.dest = null;
  P.dash = 0;
  P.bowLeap = {
    dirX: -Math.sin(facingAngle), // heading (opposite to the arrow)
    dirZ: -Math.cos(facingAngle),
    left: backJump, // distance still to travel
  };
  V_('bowleap', pid(), flightSeconds);
  ring(P.p.x, P.p.z, 1.6, 0x7fe8ff);
}
const BOW_RECOIL_SPEED = 26; // units per second of the recoil leap
// playerTick hook: moves the recoil leap one step; a pillar or the arena edge ends it. Takes the frame time.
function bowLeapTick(dt) {
  const leap = P.bowLeap;
  const stepLength = Math.min(leap.left, BOW_RECOIL_SPEED * dt);
  P.p.x += leap.dirX * stepLength;
  P.p.z += leap.dirZ * stepLength;
  leap.left -= stepLength;
  const pushed = { x: P.p.x, z: P.p.z };
  pushOut(nOB(pushed.x, pushed.z), pushed, PCR);
  const isBlocked = Math.hypot(pushed.x - P.p.x, pushed.z - P.p.z) > 1e-6;
  P.p.x = pushed.x;
  P.p.z = pushed.z;
  if (state != 'shop') {
    clampArena(P.p, 1);
  }
  if (isBlocked || leap.left <= 1e-6) {
    P.bowLeap = null;
  }
}
classHooks({
  // Stuns, death, respawn and new rounds drop the leap.
  interrupt: (pl) => {
    pl.bowLeap = null;
  },
  end: (pl) => {
    pl.bowLeap = null;
  },
  playerTick: (dt) => {
    if (P.bowLeap) {
      bowLeapTick(dt);
    }
    huntersFocusTick(dt);
  },
});
classHooks({ end: huntersFocusReset });
defClass(2, {
  // The player can't steer while leaping.
  moveLocked: (pl) => !!pl.bowLeap,
  // Skips the generic collisions while leaping; bowLeapTick checks pillars itself.
  phasing: (pl) => !!pl.bowLeap,
  // No dashing mid-leap.
  noDash: () => !!P.bowLeap,
  // Leap pose progress (0 when not leaping) and its airborne fraction, shared with the claws leap animation.
  animState: (pl) => ({ pounce: bowPoseProgress(pl), pounceTouch: bowAirFraction(pl) }),
});
const BOW_LAND_TIME = 0.15; // seconds of the landing after the flight
// Share of the leap pose of player pl spent in the air.
function bowAirFraction(pl) {
  const flight = pl.bowFlight || 1;
  return Math.max(0.1, (flight - BOW_LAND_TIME) / flight);
}
// Progress (0..1) of the leap pose of player pl; 0 when it is not leaping.
function bowPoseProgress(pl) {
  if (pl.bowLeapAt == null) {
    return 0;
  }
  const progress = (T - pl.bowLeapAt) / (pl.bowFlight * TS);
  const isRunning = progress >= 0 && progress < 1;
  return isRunning ? Math.max(progress, 0.01) : 0;
}
// Ground marker of an Arrow Rain zone, scaled relative to the base radius.
function rainMark(x, z, scale) {
  const marker_ = marker(x, z, BOW.rain.radius, 0.5, 0xfff0c0, 0.85, 0.15, 32);
  marker_.position.y = 0.08;
  marker_.scale.setScalar(scale);
  return marker_;
}
// Bear traps on the ground (host/solo only): armed after armDelay, they root the first rival that steps on them.
const BEAR_TRAPS = [];
let bearTrapCounter = 0; // id shared with guests so they can show the trap closing
// Whether the player stands on open ground: not airborne and not inside a pillar.
function standsOnGround() {
  if (P.bowLeap || P.clawDash || airborne(P)) {
    return false;
  }
  const probe = { x: P.p.x, z: P.p.z };
  pushOut(nOB(probe.x, probe.z), probe, PCR);
  return Math.hypot(probe.x - P.p.x, probe.z - P.p.z) < 1e-6;
}
// Drops a trap right under the player's feet; it starts closed and shows up on every client.
// Without ground under the feet nothing is placed and the cast is refunded. Returns true if placed.
function placeBearTrap() {
  const trapRow = nv(BOW.trap, 2);
  if (!standsOnGround()) {
    P.cd[2] = 0;
    P.mp = Math.min(P.mmp, P.mp + mcost(P.w, 2, P.up[2]));
    return false;
  }
  const trapX = P.p.x;
  const trapZ = P.p.z;
  bearTrapCounter++;
  BEAR_TRAPS.push({
    id: bearTrapCounter,
    x: trapX,
    z: trapZ,
    armIn: trapRow.armDelay * TS, // time left before it opens
    radius: trapRow.radius, // distance at which it is stepped on
    root: trapRow.root * TS, // root duration
    lifeLeft: trapRow.duration * TS, // time left before it expires
    ow: P, // owner
  });
  V_('trapset', bearTrapCounter, trapX, trapZ, trapRow.armDelay);
  ring(trapX, trapZ, 1.2, 0xb8bcc4);
  return true;
}
// Whether e is a living rival of the trap owner that stands on the trap.
function bearTrapTriggeredBy(trap, e) {
  if (e.dead || e.t.crate || !isRootFoe(trap, e)) {
    return false;
  }
  return Math.hypot(e.g.position.x - trap.x, e.g.position.z - trap.z) < trap.radius;
}
// The trap snaps shut on e: roots it (no stun) and the trap disappears.
function bearTrapSnap(trap, e) {
  e.root = Math.max(e.root || 0, trap.root);
  rootEnemy(e, trap.root);
  if (Number.isInteger(e.id)) {
    emit('roots', [[e.id], trap.root]);
  }
  pop(e.g.position, lk('float.immobilized'), '#60ffb0');
  V_('trapsnap', trap.id);
  withP(trap.ow, () => huntersFocusAdd(BOW.trap.focusStacks));
}
// Per frame (host/solo): arms the traps and springs the ones a rival stands on.
function bearTrapTick(dt) {
  for (let trapIndex = BEAR_TRAPS.length - 1; trapIndex >= 0; trapIndex--) {
    const trap = BEAR_TRAPS[trapIndex];
    trap.lifeLeft -= dt;
    if (trap.lifeLeft <= 0) {
      V_('trapexpire', trap.id);
      BEAR_TRAPS.splice(trapIndex, 1);
      continue;
    }
    trap.armIn -= dt;
    if (trap.armIn > 0) {
      continue;
    }
    const victim = withPS(trap.ow, 's2', () => E.find((e) => bearTrapTriggeredBy(trap, e)));
    if (victim) {
      bearTrapSnap(trap, victim);
      BEAR_TRAPS.splice(trapIndex, 1);
    }
  }
}
// New round / reset: removes every trap and its visual.
function bearTrapReset() {
  const hadTraps = BEAR_TRAPS.length > 0;
  BEAR_TRAPS.length = 0;
  // Skipped without traps: the boot reset runs before the network event queue exists.
  if (hadTraps) {
    V_('trapsclear');
  }
}
classHooks({ tick: bearTrapTick, reset: bearTrapReset });
// Casts the bow skill at skillIndex: Arrow Rain (0), Bear Trap (2). Piercing Arrow (1) is the 'bow_piercing' charge.
function bowSkill(skillIndex) {
  const playerPos = P.p;
  if (skillIndex == 0) {
    const balanceRow = nv(BOW.rain, 0);
    const { x, z } = aimPoint(balanceRow.def, balanceRow.max);
    V_('rain', x, z);
    const zoneMarker = rainMark(x, z, balanceRow.radius / BOW.rain.radius);
    const duration = balanceRow.dur * TS;
    ZN.push({
      x,
      z,
      r: balanceRow.radius,
      t: duration,
      dur: duration,
      sp: 0,
      rate: abilityDmg(balanceRow.damage, balanceRow.ap, 's0') / duration,
      m: zoneMarker,
      ow: P,
    });
  }
  if (skillIndex == 2) {
    placeBearTrap();
  }
}
// Piercing Arrow: starts drawing at once, standing still; holds as long as the key is down; the arrow leaves on release.
// Releasing before the draw time cancels it (mana back, but the skill goes on cooldown).
defCharge('bow_piercing', {
  w: 2,
  slot: 1,
  endless: true, // holds past full charge
  dashCancel: true, // dashing cuts the draw
  free: true, // other skills allowed meanwhile
  cdOnRelease: true, // cooldown starts when the arrow leaves
  hold: 1, // keeps facing the cursor
  time: () => nv(BOW.piercing, 1).cast, // minimum draw time
  vel: () => 0, // rooted while drawing
  bar: true, // shows the charge bar above the HUD bars
  // Plays the bow-stretch sound when the draw begins.
  start: () => {
    SFX.bowdraw();
  },
  // Per frame: shows the bow-draw pose, progressing with the draw.
  tick: (charge) => {
    P.cast = { k: 'draw', t: Math.max(BOW_DRAW_HELD_LEFT, charge.mx - charge.t), d: charge.mx };
    P.dest = null;
    // Bots have no key to let go: they shoot as soon as the draw is complete.
    if (P.bot && charge.t >= charge.mx) {
      chargeRelease();
    }
  },
  // Draw completed and key released: fires the arrow, starts the cooldown and hops back.
  release: () => {
    const arrowRow = nv(BOW.piercing, 1);
    P.cast = null;
    P.cd[1] = P.cmx[1] = CDM[1] * cdm(1);
    const arrowDamage = abilityDmg(arrowRow.damage, arrowRow.ap, 's1');
    const arrowLife = arrowRow.range / arrowRow.vel;
    fireArrow(arrowDamage, 1, 0, 0, arrowRow.vel, arrowLife, undefined, undefined, arrowRow.resistIgnore);
    SFX.bowpiercing();
    bowRecoilJump(arrowRow.backJump);
  },
  // Released too early: gives the mana back and starts the cooldown.
  cancel: () => {
    P.cast = null;
    P.cd[1] = P.cmx[1] = CDM[1] * cdm(1);
    P.mp = Math.min(P.mmp, P.mp + mcost(P.w, 1, P.up[1]));
  },
});
defClass(2, { skill: bowSkill, pose: ['raise', 0, 'shout'] });
defClass(2, { attack: bowAttack });
// Hunter's Focus (passive): each basic arrow hit adds a stack of attack speed and refreshes the timer; a miss or timeout drops all stacks.
function huntersFocusReset(pl) {
  pl.focusStacks = 0;
  pl.focusTimer = 0;
}
// Adds stacks (up to the cap) and restarts the fixed duration; runs with P = owner.
function huntersFocusAdd(stackCount) {
  P.focusStacks = Math.min((P.focusStacks || 0) + stackCount, BOW.passive.maxStacks);
  P.focusTimer = BOW.passive.dur * TS;
}
// A basic arrow hit gives one stack; runs with P = owner.
function huntersFocusHit() {
  huntersFocusAdd(1);
  P.cd[2] = Math.max(0, P.cd[2] - BOW.trap.basicCdReduce * TS);
}
// Per-frame countdown of the stacks; all of them are lost when the timer runs out.
function huntersFocusTick(dt) {
  if (!P.focusStacks) {
    return;
  }
  P.focusTimer -= dt;
  if (P.focusTimer <= 0) {
    huntersFocusReset(P);
  }
}
// Attack speed multiplier from the current stacks.
function huntersFocusAttackSpeed() {
  return 1 + (P.focusStacks || 0) * BOW.passive.attackSpeed;
}
defAttackSpeed(() => huntersFocusAttackSpeed());
// Basic attack: fires a slowing arrow toward the cursor; the passive reacts to its hit or miss.
function bowAttack() {
  const owner = P;
  const onHit = () => withP(owner, huntersFocusHit);
  const onMiss = () => withP(owner, () => huntersFocusReset(owner));
  fireArrow(atkDmg(), 0, 1, 1, BOW.arrow.vel, BOW.arrow.range / BOW.arrow.vel, onHit, onMiss);
  SFX.bowshot();
}
// Tooltip arguments of Hunter's Focus: per-stack and maximum attack speed (colored), duration, stacks.
function huntersFocusTipArgs() {
  const perStack = BOW.passive.attackSpeed * 100;
  const maximum = perStack * BOW.passive.maxStacks;
  return [tipPct(nr(perStack)), BOW.passive.dur, BOW.passive.maxStacks, BOW.trap.focusStacks, tipPct(nr(maximum))];
}
// Passive slot: icon, name, description and live stack counter.
defClass(2, {
  passive: {
    ic: '🎯',
    n: tl('passive.hunters_focus'),
    d: () =>
      tl('passive.hunters_focus_desc', huntersFocusTipArgs()),
    st: (pl) => {
      if (!pl.focusStacks) {
        return null;
      }
      return {
        v: 'x' + pl.focusStacks,
        f: pl.focusTimer / (BOW.passive.dur * TS),
      };
    },
  },
});
// Buff icon for Hunter's Focus: stack count and the time left before the stacks drop.
defBuffs(59, (buffList) => {
  if (!P.focusStacks) {
    return;
  }
  buffList.push({
    id: 'hunters_focus',
    ic: '🎯',
    n: tl('passive.hunters_focus'),
    v: 'x' + P.focusStacks,
    t: P.focusTimer,
    T: BOW.passive.dur * TS,
    c: '#ffd36a',
    tip: tl('passive.hunters_focus_desc', huntersFocusTipArgs()),
  });
});
// Skill tooltips: tables arrive already resolved at the skill's level (see tipS2).
defClass(2, {
  tips: ({ BOW, D, f }) => [
    [
      tl('skill.arrow_rain'),
      tl('skill.area_of_radius_at_the_cursor', [
        f(BOW.rain.radius),
        BOW.rain.max,
        tipDmg(D(BOW.rain.damage, BOW.rain.ap), BOW.rain.ap),
        rt(BOW.rain.dur),
      ]),
    ],
    [
      tl('skill.piercing_arrow'),
      tl('skill.s_cast_standing_still_dash_cancels', [
        f(BOW.piercing.cast),
        f(BOW.piercing.range),
        f(BOW.piercing.backJump),
        tipDmg(D(BOW.piercing.damage, BOW.piercing.ap), BOW.piercing.ap),
        nr(BOW.piercing.pillarMult * 100),
        tipNum(nr(BOW.piercing.resistIgnore * 100) + '%'),
      ]),
    ],
    [
      tl('skill.bear_trap'),
      tl('skill.drops_a_trap_m_away', [
        f(BOW.trap.armDelay),
        f(BOW.trap.root),
        BOW.trap.focusStacks,
        BOW.trap.basicCdReduce,
        f(BOW.trap.duration),
      ]),
    ],
  ],
});
defClass(2, {
  basicTip: () =>
    tl('levelup.fires_a_projectile_toward_the_cursor', [
      String(BOW.arrow.range).replace('.', I18N.dec),
      nr((1 - CHARACTER.slowLight) * 100),
      BOW.arrow.slowDur,
    ]),
});
// Damage type (armor or magic resist) and scaling stat of each damage source.
defClass(2, { damageStyle: BOW_DAMAGE });
defClass(2, { weaponName: 'levelup.hunter_s_bow' });
defClass(2, { animSet: 'bow' }); // weapon family of the animation clips

// Aim preview: Rain of Arrows is a ground circle. Returns null for other skills (Piercing Arrow casts at once).
function bowAimSpec(skillIndex) {
  if (skillIndex === 0) {
    return { def: BOW.rain.def, max: BOW.rain.max, r: nv(BOW.rain, 0).radius, c: 0xfff0c0 };
  }
  return null;
}

// Mana cost override: Rain of Arrows = table value + the level's manaExtra. Returns null for other skills.
function bowSkillCost(skillIndex, level) {
  if (skillIndex !== 0) {
    return null;
  }
  return Math.round(mcBase(2, 0, level)) + lvAt(BOW.rain, level).manaExtra;
}

defClass(2, {
  mesh: 4,
  weaponScale: 1.35,
  anim: { bow: 1 },
  aim: bowAimSpec,
  cost: bowSkillCost,
});

// Bear trap visual: two toothed jaws hinged on a bar around a trigger plate. Starts closed, opens after the arm
// delay, slams shut when sprung and then sinks into the ground.
const TRAP_JAW_CLOSED = 1.42; // hinge angle (rad) with the jaws folded up and meeting
const TRAP_JAW_OPEN = 0.05; // hinge angle when armed (almost flat)
const TRAP_OPEN_TIME = 0.25; // seconds the jaws take to open
const TRAP_SHUT_TIME = 0.1; // seconds the jaws take to slam shut
const TRAP_LINGER_TIME = 0.5; // seconds a sprung trap stays before sinking
const TRAP_SINK_TIME = 0.3; // seconds the sprung trap takes to sink
const TRAP_RADIUS = 1.05; // jaw ring radius
const TRAP_TEETH = 9; // teeth per jaw
const TRAP_EFFECTS = new Map(); // trap id -> visual effect, to close it when it springs
// One half of the trap: a half ring with teeth, lying on the z >= 0 side of the hinge axis (x axis).
function bearTrapJaw() {
  const jaw = new THREE.Group();
  const steel = M(0x55595f, 0x0a0a0c);
  const toothSteel = M(0x9aa0a8, 0x101012);
  const arc = mesh(geo('Torus', TRAP_RADIUS, 0.07, 6, 20, PI), 0, 0, 0.07, 0, steel);
  arc.rotation.x = PI / 2;
  jaw.add(arc);
  for (let toothIndex = 0; toothIndex < TRAP_TEETH; toothIndex++) {
    const angle = ((toothIndex + 0.5) / TRAP_TEETH) * PI;
    const isLongTooth = toothIndex % 2 == 0;
    const toothHeight = isLongTooth ? 0.42 : 0.3;
    const toothX = Math.cos(angle) * TRAP_RADIUS;
    const toothY = 0.07 + toothHeight / 2;
    const toothZ = Math.sin(angle) * TRAP_RADIUS;
    const tooth = mesh(geo('Cone', 0.11, toothHeight, 4), 0, toothX, toothY, toothZ, toothSteel);
    tooth.rotation.y = PI / 4;
    jaw.add(tooth);
  }
  return jaw;
}
// The whole trap: hinge bar, trigger plate and the two jaws (returned in `jaws` to animate them).
function bearTrapModel() {
  const trap = new THREE.Group();
  const jawFront = bearTrapJaw();
  const jawBackPivot = new THREE.Group();
  const jawBack = bearTrapJaw();
  jawBack.rotation.y = PI; // same half ring, on the z <= 0 side
  jawBackPivot.add(jawBack);
  const hingeBar = mesh(geo('Cylinder', 0.06, 0.06, TRAP_RADIUS * 2.1, 8), 0, 0, 0.07, 0, M(0x3c4046));
  hingeBar.rotation.z = PI / 2;
  const plate = mesh(geo('Box', 0.85, 0.07, 0.55), 0, 0, 0.12, 0, M(0x2e3238, 0x050506));
  trap.add(hingeBar, plate, jawFront, jawBackPivot);
  return { trap, jawFront, jawBackPivot };
}
// Eases t from 0 to 1 and back out of range safely.
const trapEase = (t) => {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - (1 - clamped) * (1 - clamped);
};
Object.assign(VX, {
  // Player number playerIndex starts the recoil leap pose; it lasts flightSeconds.
  bowleap(playerIndex, flightSeconds) {
    SFX.bowjump();
    onPl(playerIndex, (position, pl) => {
      pl.bowLeapAt = T;
      pl.bowFlight = flightSeconds + BOW_LAND_TIME;
    });
  },
  // A trap appears closed at (x, z) and opens after armDelay seconds. id links it to its later 'trapsnap'.
  trapset(id, x, z, armDelay) {
    const { trap, jawFront, jawBackPivot } = bearTrapModel();
    trap.position.set(x, 0.02, z);
    trap.rotation.y = (id * 2.4) % (PI * 2);
    SFX.beartrapplace();
    const animation = { didOpenFx: false, snapAt: null, snapFrom: TRAP_JAW_OPEN };
    const effect = vobj(trap, 3600, (q) => {
      let hingeAngle = TRAP_JAW_CLOSED;
      let sinkDepth = 0;
      if (animation.snapAt != null) {
        const sinceSnap = q.t - animation.snapAt;
        const shut = trapEase(sinceSnap / TRAP_SHUT_TIME);
        hingeAngle = animation.snapFrom + (TRAP_JAW_CLOSED - animation.snapFrom) * shut;
        sinkDepth = Math.max(0, Math.min(1, (sinceSnap - TRAP_LINGER_TIME) / TRAP_SINK_TIME));
        if (sinceSnap >= TRAP_LINGER_TIME + TRAP_SINK_TIME) {
          q.life = q.t;
        }
      } else if (q.t >= armDelay) {
        const opened = trapEase((q.t - armDelay) / TRAP_OPEN_TIME);
        hingeAngle = TRAP_JAW_CLOSED + (TRAP_JAW_OPEN - TRAP_JAW_CLOSED) * opened;
        animation.snapFrom = hingeAngle;
        if (!animation.didOpenFx) {
          animation.didOpenFx = true;
          SFX.beartraparmed();
          puff(x, z, 0.8, 0x8a7050, 6);
          decal('wave', x, z, 1.4, 0xd8dce4, { from: 0.3, life: 0.3, alpha: 0.6 });
        }
      }
      const popIn = trapEase(q.t / 0.15);
      trap.scale.setScalar(0.4 + 0.6 * popIn);
      trap.position.y = 0.02 - sinkDepth * 0.5;
      jawFront.rotation.x = -hingeAngle;
      jawBackPivot.rotation.x = hingeAngle;
    });
    effect.isBearTrap = true;
    effect.animation = animation;
    TRAP_EFFECTS.set(id, effect);
  },
  // The trap with this id springs: the jaws slam shut, then it sinks away.
  trapsnap(id) {
    const effect = TRAP_EFFECTS.get(id);
    if (!effect || effect.animation.snapAt != null) {
      return;
    }
    TRAP_EFFECTS.delete(id);
    effect.animation.snapAt = effect.t;
    SFX.beartrap();
    const { x, z } = effect.m.position;
    decal('wave', x, z, 2, 0xff6040, { from: 0.2, life: 0.35, alpha: 0.8 });
    spray(x, 0.3, z, 0xd8dce4, 8, 4, { lo: 0.4, hi: 1.4 });
    quake(x, z, 0.12);
  },
  // The trap with this id expires unsprung: it disappears without closing.
  trapexpire(id) {
    const effect = TRAP_EFFECTS.get(id);
    if (!effect) {
      return;
    }
    TRAP_EFFECTS.delete(id);
    effect.life = effect.t;
  },
  // Removes every standing trap at once (new round).
  trapsclear() {
    for (const effect of VOB) {
      if (effect.isBearTrap) {
        effect.life = effect.t;
      }
    }
    TRAP_EFFECTS.clear();
  },
});
// Golden arrows that circle the hunter close to its body, one per Hunter's Focus stack.
const FOCUS_ARROW_ORBIT_RADIUS = 0.75; // distance from the hunter's center
const FOCUS_ARROW_HEIGHT = 1.1; // base height of the orbit
const FOCUS_ARROW_SPIN_SPEED = 2.6; // radians per second
const FOCUS_ARROWS = new Map(); // player -> {arrows: meshes, group}
// Builds one small golden arrow pointing along +Z (shaft, head and fletching).
function focusArrowMesh() {
  const gold = M(0xffc83a, 0xa86a08);
  const group = new THREE.Group();
  const shaft = mesh(geo('Box', 0.04, 0.04, 0.5), 0, 0, 0, 0, gold);
  const head = mesh(geo('Cone', 0.08, 0.2, 4), 0, 0, 0, 0.34, gold);
  head.rotation.x = PI / 2;
  const fletchingUp = mesh(geo('Box', 0.01, 0.14, 0.14), 0, 0, 0, -0.22, gold);
  const fletchingSide = mesh(geo('Box', 0.14, 0.01, 0.14), 0, 0, 0, -0.22, gold);
  group.add(shaft, head, fletchingUp, fletchingSide);
  S.add(group);
  return group;
}
// Removes the arrows of one player from the scene.
function focusArrowsDrop(pl) {
  const visuals = FOCUS_ARROWS.get(pl);
  if (!visuals) {
    return;
  }
  visuals.forEach((arrow) => kill(arrow));
  FOCUS_ARROWS.delete(pl);
}
// Per frame: shows one orbiting arrow per stack for every hunter (host and guests read the synced stacks).
function focusArrowsFxTick() {
  const time = T / TS;
  for (const pl of PL) {
    const stacks = pl.focusStacks | 0;
    const isShown = stacks > 0 && !pl.down && !pl.gone && !stlHidden(pl);
    if (!isShown) {
      focusArrowsDrop(pl);
      continue;
    }
    let arrows = FOCUS_ARROWS.get(pl);
    if (!arrows) {
      arrows = [];
      FOCUS_ARROWS.set(pl, arrows);
    }
    while (arrows.length < stacks) {
      arrows.push(focusArrowMesh());
    }
    while (arrows.length > stacks) {
      kill(arrows.pop());
    }
    arrows.forEach((arrow, arrowIndex) => {
      const angle = time * FOCUS_ARROW_SPIN_SPEED + (arrowIndex * PI * 2) / stacks;
      const bob = 0.08 * Math.sin(time * 3 + arrowIndex * 1.7);
      arrow.position.set(
        pl.p.x + Math.cos(angle) * FOCUS_ARROW_ORBIT_RADIUS,
        FOCUS_ARROW_HEIGHT + bob,
        pl.p.z + Math.sin(angle) * FOCUS_ARROW_ORBIT_RADIUS
      );
      arrow.rotation.y = -angle;
    });
  }
  for (const pl of [...FOCUS_ARROWS.keys()]) {
    if (!PL.includes(pl)) {
      focusArrowsDrop(pl);
    }
  }
}
classHooks({ fxTick: focusArrowsFxTick, reset: () => [...FOCUS_ARROWS.keys()].forEach(focusArrowsDrop) });
// Piercing Arrow draw warning: energy gathering on the arrowhead, a flash when fully drawn and a pulse while held.
// It never shows where the arrow will go.
const DRAW_GLOW_ALLY_COLOR = 0x7fe8ff; // own and allied hunters
const DRAW_GLOW_FOE_COLOR = 0xff4030; // rival hunters
const DRAW_GLOW_TIP_Y = -0.92; // arrowhead position, in weapon model coordinates
const DRAW_GLOW_MIN_RADIUS = 0.07; // core radius when the draw starts
const DRAW_GLOW_MAX_RADIUS = 0.19; // core radius when fully drawn
const DRAW_GLOW_HALO_SCALE = 2.1; // halo radius over core radius
const DRAW_GLOW_PULSE_SPEED = 18; // radians per second of the held pulse
const DRAW_GLOW_SPARK_INTERVAL = 0.03; // seconds between converging sparks
const DRAW_GLOW_SPARK_DISTANCE = 1.1; // distance the sparks come from
const DRAW_GLOW_SPARK_LIFE = 0.22; // seconds a spark takes to reach the arrowhead
const DRAW_GLOW_FLASH_SPARKS = 16; // sparks thrown out by the fully-drawn flash
const DRAW_GLOWS = new Map(); // player -> {core, halo, weaponModel, color, sparkWait, wasHeld}
const drawGlowPoint = new THREE.Vector3(); // scratch: world position of the arrowhead
// Draw of player pl as {left, total} cast time, or null. Host/solo read the cast, guests and replays the snapshot.
function bowDrawState(pl) {
  if (pl.cast) {
    if (pl.cast.k != 'draw') {
      return null;
    }
    return { left: pl.cast.t, total: pl.cast.d };
  }
  const isRemoteDraw = castKindOfFlags(pl.fl | 0) == 'draw' && pl.castT > 0 && pl.castD > 0;
  if (!isRemoteDraw) {
    return null;
  }
  return { left: pl.castT, total: pl.castD };
}
// The held weapon model of player pl, or null.
function heldWeaponModel(pl) {
  let weaponModel = null;
  pl.g.userData.wp.traverse((node) => {
    if (node.userData.hand) {
      weaponModel = node;
    }
  });
  return weaponModel;
}
// Creates the glow of player pl in the given color; returns null without a weapon model.
function drawGlowCreate(pl, color) {
  const weaponModel = heldWeaponModel(pl);
  if (!weaponModel) {
    return null;
  }
  const sphere = geo('Sphere', 1, 18, 14);
  const additive = { depthWrite: false, blending: THREE.AdditiveBlending };
  const core = mesh(sphere, 0, 0, 0, 0, fx(color, 0.95, additive));
  const halo = mesh(sphere, 0, 0, 0, 0, fx(color, 0.22, additive));
  S.add(core, halo);
  const visuals = { core, halo, weaponModel, color, sparkWait: 0, wasHeld: false };
  DRAW_GLOWS.set(pl, visuals);
  return visuals;
}
// Removes the glow of one player from the scene.
function drawGlowDrop(pl) {
  const visuals = DRAW_GLOWS.get(pl);
  if (!visuals) {
    return;
  }
  kill(visuals.core);
  kill(visuals.halo);
  DRAW_GLOWS.delete(pl);
}
// One spark flying from a random point around the arrowhead into it.
function drawGlowSpark(point, color) {
  const angle = rnd(0, PI * 2);
  const height = rnd(-0.7, 0.9);
  const offsetX = Math.cos(angle) * DRAW_GLOW_SPARK_DISTANCE;
  const offsetY = height * DRAW_GLOW_SPARK_DISTANCE;
  const offsetZ = Math.sin(angle) * DRAW_GLOW_SPARK_DISTANCE;
  glow(point.x + offsetX, point.y + offsetY, point.z + offsetZ, color, {
    vx: -offsetX / DRAW_GLOW_SPARK_LIFE,
    vy: -offsetY / DRAW_GLOW_SPARK_LIFE,
    vz: -offsetZ / DRAW_GLOW_SPARK_LIFE,
    life: DRAW_GLOW_SPARK_LIFE,
    size: 0.28,
    grow: -0.5,
  });
}
// Burst on the arrowhead the moment the bow is fully drawn.
function drawGlowFlash(point, color) {
  glow(point.x, point.y, point.z, 0xffffff, { life: 0.22, size: 1.5, grow: 0.6 });
  glow(point.x, point.y, point.z, color, { life: 0.35, size: 2.3, grow: 0.4 });
  for (let sparkIndex = 0; sparkIndex < DRAW_GLOW_FLASH_SPARKS; sparkIndex++) {
    const angle = (sparkIndex / DRAW_GLOW_FLASH_SPARKS) * PI * 2;
    glow(point.x, point.y, point.z, color, {
      vx: Math.cos(angle) * 5,
      vy: rnd(-1, 2),
      vz: Math.sin(angle) * 5,
      drag: 4,
      life: 0.3,
      size: 0.35,
    });
  }
}
// Updates the glow of one drawing player. Takes its draw state and the frame time.
function drawGlowUpdate(pl, draw, dt) {
  const isFoe = !ally(pl, viewPl());
  const color = isFoe ? DRAW_GLOW_FOE_COLOR : DRAW_GLOW_ALLY_COLOR;
  let visuals = DRAW_GLOWS.get(pl);
  if (visuals && visuals.color !== color) {
    drawGlowDrop(pl);
    visuals = null;
  }
  if (!visuals) {
    visuals = drawGlowCreate(pl, color);
  }
  if (!visuals) {
    return;
  }
  visuals.weaponModel.updateWorldMatrix(true, false);
  const point = visuals.weaponModel.localToWorld(drawGlowPoint.set(0, DRAW_GLOW_TIP_Y, 0));
  const progress = Math.max(0, Math.min(1, 1 - draw.left / draw.total));
  const isHeld = draw.left <= BOW_DRAW_HELD_LEFT;
  let radius = DRAW_GLOW_MIN_RADIUS + (DRAW_GLOW_MAX_RADIUS - DRAW_GLOW_MIN_RADIUS) * progress;
  if (isHeld) {
    radius *= 1 + 0.3 * Math.sin((T / TS) * DRAW_GLOW_PULSE_SPEED);
  }
  visuals.core.position.copy(point);
  visuals.core.scale.setScalar(radius);
  visuals.halo.position.copy(point);
  visuals.halo.scale.setScalar(radius * DRAW_GLOW_HALO_SCALE);
  if (isHeld && !visuals.wasHeld) {
    drawGlowFlash(point, color);
  }
  visuals.wasHeld = isHeld;
  visuals.sparkWait -= dt;
  if (!isHeld && visuals.sparkWait <= 0) {
    visuals.sparkWait = DRAW_GLOW_SPARK_INTERVAL;
    drawGlowSpark(point, color);
  }
}
// Per frame: shows the glow on every drawing hunter and removes it from the rest.
function drawGlowFxTick(dt) {
  for (const pl of PL) {
    const isGone = state == 'over' || pl.down || pl.gone || stlHidden(pl);
    const draw = isGone ? null : bowDrawState(pl);
    if (!draw) {
      drawGlowDrop(pl);
      continue;
    }
    drawGlowUpdate(pl, draw, dt);
  }
  for (const pl of [...DRAW_GLOWS.keys()]) {
    if (!PL.includes(pl)) {
      drawGlowDrop(pl);
    }
  }
}
classHooks({ fxTick: drawGlowFxTick, reset: () => [...DRAW_GLOWS.keys()].forEach(drawGlowDrop) });
// Guests mirror the host's stack count so everyone sees the arrows.
defPlayerSync(
  (pl) => pl.focusStacks | 0,
  (pl, stacks) => {
    pl.focusStacks = stacks;
  }
);
