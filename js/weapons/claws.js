// Claws weapon skills.
// Casts the claws skill at skillIndex: Bloodthirst (0) or Rip (1).
function clawSkill(skillIndex) {
  const playerPos = P.p;
  const skillMult = skillDmgMult();
  if (skillIndex == 0) {
    const balanceRow = nv(CLAWS.sed, 0);
    ring(playerPos.x, playerPos.z, 8, 0xff3030);
    burst(playerPos, 0xff3030, 24);
    P.ls = balanceRow.dur * TS;
    P.lsr = balanceRow.steal + apAdd(balanceRow.apSteal);
    pop(playerPos, lk('float.bloodthirst'), '#ff5a5a');
  }
  if (skillIndex == 1) {
    const balanceRow = nv(CLAWS.rip, 1);
    P.rg = {
      n: balanceRow.strikes,
      iv: balanceRow.every * TS,
      t: 0.001,
      d: abilityDmg(balanceRow.damage, balanceRow.ap, 's1') * skillMult,
    };
  }
}
// Advances Rip: fires the pending claw swipes as their timers elapse. Takes the frame time.
function rendTick(dt) {
  const rip = P.rg;
  rip.t -= dt;
  while (rip.t <= 0 && rip.n > 0) {
    rip.n--;
    rip.t += rip.iv;
    if (rip.n > 0) {
      aimCur(rip.iv + 0.05);
    } else {
      aimCur(0.3);
    }
    P.rgSw = 0.3;
    const balanceRow = nv(CLAWS.rip, 1);
    V_('swipes', pid());
    SFX.rend();
    arcHit(balanceRow.arc, balanceRow.range, rip.d, 0.1, 0.5, clawHit);
  }
  if (rip.n <= 0) {
    P.rg = null;
  }
}
// Releases the piercing strike: starts a leaping dash toward the facing direction. Takes the charge fraction (0..1).
function clawRelease(chargeFraction) {
  const balanceRow = nv(CLAWS.stab, 2);
  const damageBase = balanceRow.damageMin + (balanceRow.damageMax - balanceRow.damageMin) * chargeFraction;
  const apBase = balanceRow.apMin + (balanceRow.apMax - balanceRow.apMin) * chargeFraction;
  const damage = abilityDmg(damageBase, apBase, 's2') * skillDmgMult();
  const facingAngle = P.g.rotation.y;
  const dirX = Math.sin(facingAngle);
  const dirZ = Math.cos(facingAngle);
  const length = balanceRow.lenMin + (balanceRow.lenMax - balanceRow.lenMin) * chargeFraction;
  P.cd[2] = P.cmx[2] = CDM[2] * cdm(2);
  P.dest = null;
  P.dash = 0;
  P.clawDash = {
    from: { x: P.p.x, z: P.p.z }, // takeoff spot
    dirX, // heading
    dirZ,
    left: length, // distance still to travel
    damage, // total damage, split between the pass and the burst
    knockback: balanceRow.knockMin + (balanceRow.knockMax - balanceRow.knockMin) * chargeFraction, // side shove
    hit: new Set(), // enemies already struck
    row: balanceRow, // balance at the skill's level
  };
  SFX.pierce();
  V_('clawleap', pid(), length / (balanceRow.dashSpeed * TS));
  V_('pierce', P.p.x, P.p.z, dirX, dirZ, length, chargeFraction >= 1 ? 1 : 0);
}
const CLAW_SHOVE_FORWARD = 0.35; // forward share of the side shove
let clawImpactSoundAt = -1; // game time of the last dash impact sound
// Shoves an enemy off the dash line, toward the side it stands on and slightly forward.
function clawShoveAside(enemy, dash) {
  const position = enemy.g.position;
  const offsetX = position.x - dash.from.x;
  const offsetZ = position.z - dash.from.z;
  const side = offsetX * dash.dirZ - offsetZ * dash.dirX >= 0 ? 1 : -1;
  const pushX = dash.dirZ * side + dash.dirX * CLAW_SHOVE_FORWARD;
  const pushZ = -dash.dirX * side + dash.dirZ * CLAW_SHOVE_FORWARD;
  const shoveOrigin = { x: position.x - pushX, z: position.z - pushZ };
  knock(enemy, shoveOrigin, dash.knockback);
}
// True while enemy can't be struck by the dash (a rival dodging, invulnerable or off the ground).
function clawDodged(enemy) {
  const rival = enemy.pl;
  if (wlkDodged(enemy)) {
    return true;
  }
  return Boolean(rival && (rival.dash > 0 || rival.inv > 0 || airborne(rival)));
}
// Strikes one enemy passed through by the dash: part of the damage now, the rest held in a bleeding mark.
function clawStrike(enemy, dash) {
  const balanceRow = dash.row;
  const damage = dash.damage * rnd(0.95, 1.05);
  const isCrate = !!enemy.t.crate;
  const burstDamage = isCrate ? 0 : damage * balanceRow.burstShare;
  V_('clawimpact', enemy.g.position.x, enemy.g.position.z, dash.dirX, dash.dirZ);
  // Enemies crossed on the same frame share one slash sound.
  if (clawImpactSoundAt !== T) {
    clawImpactSoundAt = T;
    SFX.rend();
  }
  hurt(enemy, damage - burstDamage);
  clawShoveAside(enemy, dash);
  clawHit(enemy);
  if (enemy.pvp) {
    enemy.slow = Math.max(enemy.slow || 0, balanceRow.slowDur);
  }
  if (isCrate || enemy.dead) {
    return;
  }
  const heldDamage = enemy.clawMark ? enemy.clawMark.damage : 0;
  enemy.clawMark = {
    owner: P, // who gets the damage and the lifesteal
    damage: heldDamage + burstDamage, // dealt when the mark bursts
    timeLeft: balanceRow.fuse * TS,
  };
}
// True for a rival orc (arena player); monsters, crates, totems and skeletons don't stop the leap.
function clawIsRivalOrc(enemy) {
  return Boolean(enemy.pvp && !enemy.t.crate);
}
// Strikes every enemy within the dash width of the player's current spot, once per dash.
// Returns true when one of them is a rival orc ahead of the player, which ends the leap.
function clawSweep(dash) {
  let isRivalAhead = false;
  for (const enemy of E) {
    if (enemy.dead || dash.hit.has(enemy) || clawDodged(enemy)) {
      continue;
    }
    const offsetX = enemy.g.position.x - P.p.x;
    const offsetZ = enemy.g.position.z - P.p.z;
    if (Math.hypot(offsetX, offsetZ) > dash.row.width + enemy.cr) {
      continue;
    }
    dash.hit.add(enemy);
    const isAhead = offsetX * dash.dirX + offsetZ * dash.dirZ >= 0;
    if (isAhead && clawIsRivalOrc(enemy)) {
      isRivalAhead = true;
    }
    clawStrike(enemy, dash);
  }
  return isRivalAhead;
}
// Keeps the player inside the arena edge; returns true when the edge stopped the dash.
function clawEdgeStop() {
  if (state == 'shop') {
    return false;
  }
  const limit = ARENA.on ? ARENA.R - PCR : AR - 1;
  const distanceFromCenter = Math.hypot(P.p.x, P.p.z);
  if (distanceFromCenter <= limit) {
    return false;
  }
  P.p.x *= limit / distanceFromCenter;
  P.p.z *= limit / distanceFromCenter;
  return true;
}
// Moves the player one dash step; returns true when a pillar stopped it (low walls are leapt over).
function clawPillarStop(dash, stepX, stepZ) {
  P.p.x += stepX;
  P.p.z += stepZ;
  const pushed = { x: P.p.x, z: P.p.z };
  pushOut(nOB(pushed.x, pushed.z), pushed, PCR);
  // A pillar only counts if it opposes the leap, so one can leap away from a pillar being touched.
  const opposition = (pushed.x - P.p.x) * dash.dirX + (pushed.z - P.p.z) * dash.dirZ;
  if (opposition >= -1e-6) {
    return false;
  }
  P.p.x = pushed.x;
  P.p.z = pushed.z;
  return true;
}
// playerTick hook: advances the dash over low walls, striking on the way, until it ends or hits a rival orc,
// a pillar or the arena edge. Takes the frame time.
function clawDashTick(dt) {
  const dash = P.clawDash;
  if (!dash) {
    return;
  }
  const stepLength = Math.min(dash.left, dash.row.dashSpeed * dt);
  const substeps = Math.max(1, Math.ceil(stepLength / 0.25));
  const stepX = (dash.dirX * stepLength) / substeps;
  const stepZ = (dash.dirZ * stepLength) / substeps;
  let isStopped = clawSweep(dash);
  for (let substep = 0; substep < substeps && !isStopped; substep++) {
    const hitPillar = clawPillarStop(dash, stepX, stepZ);
    const hitEdge = clawEdgeStop();
    const hitRival = clawSweep(dash);
    isStopped = hitPillar || hitEdge || hitRival;
  }
  P.g.rotation.y = Math.atan2(dash.dirX, dash.dirZ);
  dash.left -= stepLength;
  if (isStopped) {
    V_('clawstop', pid());
  }
  if (isStopped || dash.left <= 1e-6) {
    P.clawDash = null;
  }
}
// Status tick of every enemy and rival: runs the fuse of its bleeding mark and bursts it. Takes the frame time.
function clawMarkTick(enemy, dt) {
  const mark = enemy.clawMark;
  if (!mark) {
    return;
  }
  // A rival's proxy.dead depends on the acting player's team, so read the rival's own state.
  const isVictimOut = enemy.pl ? enemy.pl.down || enemy.pl.gone : enemy.dead;
  if (isVictimOut) {
    enemy.clawMark = null;
    return;
  }
  mark.timeLeft -= dt;
  if (mark.timeLeft > 0) {
    return;
  }
  enemy.clawMark = null;
  withPS(mark.owner, 's2', () => {
    V_('clawburst', enemy.g.position.x, enemy.g.position.z);
    SFX.rend();
    bloodStealHit(enemy);
    hurt(enemy, mark.damage);
    clawTendonHit(enemy);
  });
}
// Fades and removes the piercing-strike line indicators. Takes the frame time.
function flsTick(dt) {
  for (let index = FLS.length - 1; index >= 0; index--) {
    const line = FLS[index];
    line.t += dt / TS;
    line.m.children[0].material.opacity = Math.max(0, 0.8 * (1 - line.t / 0.35));
    if (line.t > 0.35) {
      kill(line.m);
      FLS.splice(index, 1);
    }
  }
}
// Piercing strike: hold to charge, release to leap-dash. The preview line is local only (from the cursor).
defCharge('claws', {
  w: 4,
  slot: 2,
  color: 0xff3030,
  free: true,
  cdOnRelease: true,
  time: () => nv(CLAWS.stab, 2).charge,
  vel: () => nv(CLAWS.stab, 2).velCharging,
  start: () => SFX.w4_2(),
  release: clawRelease,
  view: {
    own: true,
    make: (pl) => [lInd(pl.p, 0, 1, 1, 0xff3030, 0.15)],
    // Orients the preview line toward the cursor and grows it with the charge fraction.
    update: ([line], pl, chargeFraction) => {
      const balanceRow = nv(CLAWS.stab, 2, pl);
      const playerPos = pl.p;
      let aimAngle = pl.g.rotation.y;
      if (cursorAim()) {
        aimAngle = Math.atan2(CUR.x - playerPos.x, CUR.z - playerPos.z);
      }
      line.position.set(playerPos.x, 0.1, playerPos.z);
      line.rotation.y = aimAngle;
      line.scale.z = balanceRow.lenMin + (balanceRow.lenMax - balanceRow.lenMin) * chargeFraction;
      line.children[0].material.opacity = 0.15 + 0.5 * chargeFraction;
    },
  },
});
defClass(4, { skill: clawSkill, pose: ['shout', 0, 0] });
// Blocks the basic attack while Rip still has swipes pending; returns true during the channel.
defClass(4, { noAttack: () => !!P.rg });
defClass(4, {
  // Blocks every skill but Rip while leaping; takes the pressed skill (none for basic attacks, which stay allowed).
  busy: (skillIndex) => {
    const isBasicAttack = skillIndex === undefined;
    const isRip = skillIndex === 1;
    return !!P.clawDash && !isBasicAttack && !isRip;
  },
  // Blocks the dash key while leaping.
  noDash: () => !!P.clawDash,
  // The player can't steer while leaping.
  moveLocked: (pl) => !!pl.clawDash,
  // Skips the generic collisions while leaping; clawDashTick checks pillars and rival orcs itself.
  phasing: (pl) => !!pl.clawDash,
  // Extra figure animation of player pl: leap pose progress (0 when not leaping) and its airborne fraction.
  animState: (pl) => ({ pounce: clawPoseProgress(pl), pounceTouch: clawTouchFraction(pl) }),
});
defStatus({
  fields: { clawMark: null },
  tick: clawMarkTick,
  // Removes this class's harmful effects from a purged unit.
  purge: (target) => {
    target.clawMark = null;
  },
});
// Skill tooltips: tables arrive already resolved at the skill's level (see tipS2).
defClass(4, {
  tips: ({ CLAWS, D, sk, f }) => {
    let strikeApText = '';
    if (CLAWS.stab.apMin || CLAWS.stab.apMax) {
      const minPercent = dec(100 * CLAWS.stab.apMin * sk);
      const maxPercent = dec(100 * CLAWS.stab.apMax * sk);
      strikeApText = apSpan(`+${minPercent}–${maxPercent}% ${scaleStatLabel()}`, scaleStatLabel());
    }
    return [
      [
        tl('skill.bloodthirst'),
        tl('skill.for_s_you_heal_for_of', [
          rt(CLAWS.sed.dur),
          f(100 * (CLAWS.sed.steal + apAdd(CLAWS.sed.apSteal))),
          apPt(CLAWS.sed.apSteal),
        ]),
      ],
      [
        tl('skill.rip'),
        tl('skill.claw_swipes_toward_the_cursor_arc', [
          CLAWS.rip.strikes,
          CLAWS.rip.arc,
          f(CLAWS.rip.range),
          f(CLAWS.rip.every),
          nr(D(CLAWS.rip.damage, CLAWS.rip.ap) * sk),
          apTxt(CLAWS.rip.ap * sk),
        ]),
      ],
      [
        tl('skill.piercing_strike'),
        tl('skill.hold_to_charge_up_to_s', [
          f(CLAWS.stab.charge),
          nr(CLAWS.stab.velCharging * 100),
          f(CLAWS.stab.lenMin),
          f(CLAWS.stab.lenMax),
          f(CLAWS.stab.width * 2),
          nr(D(CLAWS.stab.damageMin, CLAWS.stab.apMin) * sk),
          nr(D(CLAWS.stab.damageMax, CLAWS.stab.apMax) * sk),
          strikeApText,
          nr((1 - CHARACTER.slowLight) * 100),
          rt(CLAWS.stab.slowDur / TS),
          nr(CLAWS.stab.dashSpeed),
          nr((1 - CLAWS.stab.burstShare) * 100),
          nr(CLAWS.stab.burstShare * 100),
          f(CLAWS.stab.fuse),
        ]),
      ],
    ];
  },
});
// Damage type (armor or magic resist) and scaling stat of each damage source.
defClass(4, { damageStyle: CLAWS_DAMAGE });
defClass(4, { weaponName: 'levelup.claws' });
defClass(4, { energyBar: true }); // mana shown as a yellow energy bar
defClass(4, { animSet: 'dual' }); // weapon family of the animation clips

// Aim preview: the cone of Rip. Returns null for the other skills.
function clawsAimSpec(skillIndex) {
  if (skillIndex !== 1) {
    return null;
  }
  const rip = nv(CLAWS.rip, 1);
  return { cone: rip.arc, r: rip.range, follow: (rip.strikes - 1) * rip.every, c: 0xff3030 };
}

defClass(4, {
  mesh: 6,
  offhand: 1,
  look: { pad: 1, punk: 1 },
  aim: clawsAimSpec,
});
// Buff icons (see buffList): added for any player carrying the state; the first number is the sort order.
defBuffs(17, (buffList, formatSeconds, f1) => {
  if (P.ls > 0) {
    buffList.push({
      id: 'ls',
      ic: '🩸',
      n: tl('skill.bloodthirst'),
      v: nr((P.lsr || 0) * 100) + '%',
      t: P.ls,
      T: nv(CLAWS.sed, 0).dur * TS,
      c: '#ff3030',
      tip: tl('buff.bloodthirst_you_steal_of_the_damage', [nr((P.lsr || 0) * 100), formatSeconds(P.ls)]),
    });
  }
});
classHooks({
  // A stun cancels Rip and the leap.
  interrupt: (pl) => {
    pl.rg = null;
    pl.clawDash = null;
  },
  // Death, respawn or a new round drops the leap.
  end: (pl) => {
    pl.clawDash = null;
  },
  playerTick: (dt) => {
    if (P.clawDash) {
      tmRun('s2', null, () => clawDashTick(dt));
    }
  },
});

// --- Leap pose and bleeding cross visuals (host, solo and guests) ---
const CLAW_MARK_BIT = 1 << 28; // snapshot bit: bleeding mark on a monster
const CLAW_LAND_TIME = 0.3; // seconds of the landing after the flight
const CLAW_MIN_FLIGHT = 0.18; // shortest flight shown, so short leaps still read
const CLAW_TRAIL_POINT = [0, -1, 0.26]; // middle of the claw blades, in weapon space
const CLAW_CROSS = new Map(); // marked player or enemy -> cross sprite
const CLAW_BLOOD_COLORS = [0x8a0008, 0xc00812, 0xe8202a, 0x5a0006];
let clawCrossTexture = null;

// Progress (0..1) of the leap pose of player pl; 0 when it is not leaping.
function clawPoseProgress(pl) {
  if (pl.clawLeapAt == null) {
    return 0;
  }
  const progress = (T - pl.clawLeapAt) / ((pl.clawFlight + CLAW_LAND_TIME) * TS);
  const isRunning = progress >= 0 && progress < 1;
  return isRunning ? Math.max(progress, 0.01) : 0;
}
// Fraction of the leap pose of player pl spent in the air.
function clawTouchFraction(pl) {
  const flight = pl.clawFlight || CLAW_MIN_FLIGHT;
  return flight / (flight + CLAW_LAND_TIME);
}
// Draws the red and white trails left by both claws of a flying player pl.
function clawFlightTrail(pl) {
  const figure = pl.g;
  const { fL, fR } = figure.userData;
  figure.updateMatrixWorld(true);
  const [pointX, pointY, pointZ] = CLAW_TRAIL_POINT;
  const hands = [fL, fR].map((forearm) => forearm.localToWorld(V(pointX, pointY - ELBOW.y, pointZ)));
  const previousHands = pl.clawTrail || hands;
  const steps = 5;
  hands.forEach((hand, handIndex) => {
    const previous = previousHands[handIndex];
    for (let step = 1; step <= steps; step++) {
      const amount = step / steps;
      const x = previous.x + (hand.x - previous.x) * amount;
      const y = previous.y + (hand.y - previous.y) * amount;
      const z = previous.z + (hand.z - previous.z) * amount;
      glow(x, y, z, 0xff1830, { size: 0.65, life: 0.2 });
    }
    glow(hand.x, hand.y, hand.z, 0xffffff, { size: 0.35, life: 0.12 });
  });
  pl.clawTrail = hands;
  const backX = -Math.sin(figure.rotation.y);
  const backZ = -Math.cos(figure.rotation.y);
  for (let line = 0; line < 2; line++) {
    streak(pl.p.x + rnd(-0.7, 0.7), rnd(0.5, 2.2), pl.p.z + rnd(-0.7, 0.7), 0xff5050, backX * 9, 0, backZ * 9, {
      grav: 0,
      life: 0.18,
    });
  }
}
// Dust, shockwave and sparks where the leap of player pl touches down.
function clawLandingBurst(pl) {
  const { x, z } = pl.p;
  decal('wave', x, z, 2, 0xff3030, { from: 0.2, life: 0.35 });
  decal('crack', x, z, 1.1, 0x281008, { life: 1.4, alpha: 0.6 });
  puff(x, z, 0.9, 0xb09878, 10);
  spray(x, 0.2, z, 0xffd0c0, 10, 6, { lo: 0.1, hi: 0.5 });
  quake(x, z, 0.16);
}
// fxTick hook: claw trails while each leaping player flies, and one burst when it lands.
function clawLeapFxTick() {
  for (const pl of PL) {
    if (!clawPoseProgress(pl) || pl.down || pl.gone || stlHidden(pl)) {
      continue;
    }
    const isAirborne = T - pl.clawLeapAt < pl.clawFlight * TS;
    if (isAirborne) {
      clawFlightTrail(pl);
    } else if (!pl.clawLanded) {
      pl.clawLanded = true;
      clawLandingBurst(pl);
    }
  }
}
classHooks({ fxTick: clawLeapFxTick });
// Returns the texture of the bloody cross, painted on first use (paintGash comes from a later script).
function clawCrossMap() {
  if (!clawCrossTexture) {
    clawCrossTexture = noMip(
      canvasTex(128, (context, radius) => {
        const gashes = [
          { start: [-radius * 0.82, -radius * 0.72], end: [radius * 0.76, radius * 0.8], bend: 9 },
          { start: [radius * 0.74, -radius * 0.7], end: [-radius * 0.72, radius * 0.74], bend: -8 },
        ];
        for (const gash of gashes) {
          context.shadowColor = '#5a0006';
          context.shadowBlur = 10;
          paintGash(context, gash, 12, 'rgba(90,0,6,0.9)');
          context.shadowBlur = 0;
          paintGash(context, gash, 8, '#c00812');
          paintGash(context, gash, 3.5, '#ff3a30');
          paintGash(context, gash, 1, '#ffd0c0');
        }
      })
    );
  }
  return clawCrossTexture;
}
// Builds the cross sprite drawn over a marked body.
function clawCrossSprite() {
  const material = new THREE.SpriteMaterial({
    map: clawCrossMap(),
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(own(material));
  sprite.renderOrder = 8;
  return sprite;
}
// Drops blood balls at (x,z) that fall, bounce and shrink away on the floor. speedScale widens the throw.
function clawBloodBalls(x, z, ballCount, speedScale) {
  const group = new THREE.Group();
  const balls = [];
  for (let ballIndex = 0; ballIndex < ballCount; ballIndex++) {
    const ball = ballStealBall(group, x, z, ballIndex, CLAW_BLOOD_COLORS, [0.07, 0.15]);
    ball.vx *= speedScale;
    ball.vz *= speedScale;
    ball.vy *= speedScale * 0.7;
    balls.push(ball);
  }
  const life = 1.3;
  let lastTime = 0;
  vobj(group, life, (effect) => {
    const dt = effect.t - lastTime;
    lastTime = effect.t;
    for (const ball of balls) {
      ballStealFall(ball, dt);
      if (effect.t > life * 0.7) {
        ballStealFade(ball, dt);
      }
    }
  });
}
// Keeps the cross of one marked body in place, dripping blood. Takes seconds.
function clawCrossUpdate(key, position, height, size, dt) {
  let cross = CLAW_CROSS.get(key);
  if (!cross) {
    cross = clawCrossSprite();
    S.add(cross);
    CLAW_CROSS.set(key, cross);
  }
  const pulse = size * (1 + Math.sin(T * 14) * 0.08);
  cross.position.set(position.x, height, position.z);
  cross.scale.set(pulse, pulse, 1);
  if (often(28, dt)) {
    const color = CLAW_BLOOD_COLORS[Math.floor(Math.random() * CLAW_BLOOD_COLORS.length)];
    BITS.add(
      particle(position.x + rnd(-0.4, 0.4), height + rnd(-0.4, 0.4), position.z + rnd(-0.4, 0.4), color, {
        size: rnd(0.06, 0.13),
        vx: rnd(-0.5, 0.5),
        vy: rnd(-1, 0.5),
        vz: rnd(-0.5, 0.5),
      })
    );
  }
  if (often(7, dt)) {
    clawBloodBalls(position.x, position.z, 1, 0.6);
  }
  if (often(3, dt)) {
    decal('splat', position.x + rnd(-0.6, 0.6), position.z + rnd(-0.6, 0.6), rnd(0.25, 0.55), 0x7a0008, { life: 2 });
  }
}
// fxTick hook: shows a bleeding cross over every marked rival and monster. Takes the frame time.
function clawCrossFxTick(dtGame) {
  const dt = dtGame / TS;
  const marked = new Set();
  for (const pl of PL) {
    if (pl.down || pl.gone || !(pl.fxb & FXB.cmk) || stlHidden(pl)) {
      continue;
    }
    clawCrossUpdate(pl, pl.p, 1.1, 1.7, dt);
    marked.add(pl);
  }
  for (const enemy of E) {
    if (enemy.dead || enemy.pvp) {
      continue;
    }
    const bits = NET.role == 'guest' ? enemy.vst | 0 : enemyBits(enemy);
    if (bits & CLAW_MARK_BIT) {
      clawCrossUpdate(enemy, enemy.g.position, enemy.t.s, 1.5 * enemy.t.s, dt);
      marked.add(enemy);
    }
  }
  for (const [key, cross] of CLAW_CROSS) {
    if (!marked.has(key)) {
      kill(cross);
      CLAW_CROSS.delete(key);
    }
  }
}
// reset hook: removes every cross.
function clawCrossReset() {
  for (const cross of CLAW_CROSS.values()) {
    kill(cross);
  }
  CLAW_CROSS.clear();
}
classHooks({ fxTick: clawCrossFxTick, reset: clawCrossReset });
// Replayed by guests (see V_ in fx/vfxplay.js).
Object.assign(VX, {
  // Player number playerIndex starts the leap pose; its dash lasts flightSeconds.
  clawleap(playerIndex, flightSeconds) {
    onPl(playerIndex, (position, pl) => {
      pl.clawLeapAt = T;
      pl.clawFlight = Math.max(CLAW_MIN_FLIGHT, flightSeconds);
      pl.clawLanded = false;
      pl.clawTrail = null;
    });
  },
  // The leap of player number playerIndex was cut short: it lands now.
  clawstop(playerIndex) {
    onPl(playerIndex, (position, pl) => {
      if (pl.clawLeapAt != null) {
        pl.clawFlight = Math.max(CLAW_MIN_FLIGHT, (T - pl.clawLeapAt) / TS);
      }
    });
  },
  // The leap tears through a body at (x,z), heading (dirX,dirZ).
  clawimpact(x, z, dirX, dirZ) {
    const sideX = dirZ;
    const sideZ = -dirX;
    for (let gash = -1; gash <= 1; gash++) {
      const centerX = x + dirX * gash * 0.35;
      const centerZ = z + dirZ * gash * 0.35;
      const color = gash === 0 ? 0xffffff : 0xff2030;
      for (let point = 0; point < 7; point++) {
        const along = point / 6 - 0.5;
        const gashX = centerX + sideX * along * 1.8 + dirX * along * 0.8;
        const gashZ = centerZ + sideZ * along * 1.8 + dirZ * along * 0.8;
        const gashY = 1.4 - along * 1.2;
        glow(gashX, gashY, gashZ, color, { size: 0.7, life: 0.26 });
        streak(gashX, gashY, gashZ, 0xff2030, sideX * 8, -3, sideZ * 8, { grav: 0, life: 0.18, w: 0.12, len: 0.14 });
      }
    }
    glow(x, 1.2, z, 0xff1418, { size: 2.6, life: 0.22, grow: 0.7 });
    for (let jet = 0; jet < 14; jet++) {
      const speed = rnd(5, 13);
      const velocityX = dirX * speed + rnd(-3, 3);
      const velocityZ = dirZ * speed + rnd(-3, 3);
      streak(x, rnd(0.8, 1.6), z, 0xc00812, velocityX, rnd(0, 5), velocityZ, { life: rnd(0.2, 0.45), w: 0.09 });
    }
    clawBloodBalls(x, z, 7, 1.1);
    decal('splat', x + dirX * 0.7, z + dirZ * 0.7, 1.1, 0x7a0008, { life: 2.5 });
    decal('wave', x, z, 1.5, 0xff3030, { from: 0.2, life: 0.25 });
    quake(x, z, 0.24);
  },
  // A bleeding mark bursts at (x,z).
  clawburst(x, z) {
    clawBloodBalls(x, z, 22, 1.5);
    decal('splat', x, z, 2.2, 0x7a0008, { life: 3 });
    decal('wave', x, z, 2.4, 0xc00812, { from: 0.2, life: 0.35 });
    glow(x, 1.2, z, 0xff1418, { size: 3.4, life: 0.3, grow: 0.6 });
    spray(x, 1.2, z, 0xc00812, 26, 10);
    quake(x, z, 0.3);
  },
});

// --- Bloodthirst visuals (host, solo and guests): glowing red claws and eyes plus red and white balls ---
const BLOOD_FX = new Map(); // player -> { figure, parts, lights }
const BLOOD_RED = 0xff1418;
const BLOOD_WHITE = 0xffffff;
const CLAW_BLADE_COLORS = [0xd0d4dc, 0xf4f6fa]; // blade colors of the claw weapon model
const CLAW_LIGHT_POINTS = [
  [0, -0.8, 0.27], // blade middle, in weapon space
  [0, -1.2, 0.25], // blade tips
];
const EYE_FRONT = [0.11, 0.052, 0.264]; // right eye position in head space

// Builds a red shell over the blades of one claw; returns the group, already placed for the forearm bone.
function bloodClawShell(weaponModel) {
  const shell = weapon(weaponModel);
  const material = fx(BLOOD_RED, 0.8, { depthWrite: false, blending: THREE.AdditiveBlending });
  const unused = [];
  shell.traverse((part) => {
    if (!part.isMesh) {
      return;
    }
    if (CLAW_BLADE_COLORS.includes(part.material.color.getHex())) {
      part.material = material;
      part.scale.x *= 1.5;
      part.scale.z *= 1.5;
    } else {
      unused.push(part);
    }
  });
  for (const part of unused) {
    part.parent.remove(part);
  }
  shell.position.y = -ELBOW.y;
  return shell;
}
// Attaches the glowing claws and eyes to player pl's figure; returns the view that removes them later.
function bloodViewMake(pl) {
  const figure = pl.g;
  const { fL, fR, hd, opts } = figure.userData;
  const parts = [];
  const lights = [];
  for (const forearm of [fL, fR]) {
    const shell = bloodClawShell(opts.w);
    forearm.add(shell);
    parts.push(shell);
    for (const point of CLAW_LIGHT_POINTS) {
      lights.push({ node: shell, at: V(...point), size: 0.85 });
    }
  }
  const [eyeX, eyeY, eyeZ] = EYE_FRONT;
  for (const side of [-1, 1]) {
    const eye = mesh(geo('Sphere', 0.047, 8, 6), 0, side * eyeX, eyeY, eyeZ, MB(BLOOD_RED));
    eye.scale.set(1.3, 0.8, 0.7);
    hd.add(eye);
    parts.push(eye);
    lights.push({ node: hd, at: V(side * eyeX, eyeY, eyeZ + 0.06), size: 0.38 });
  }
  return { figure, parts, lights };
}
// Removes the glowing claws and eyes of one player.
function bloodViewDrop(pl) {
  const view = BLOOD_FX.get(pl);
  if (!view) {
    return;
  }
  for (const part of view.parts) {
    part.parent.remove(part);
    part.traverse((node) => {
      if (node.material && node.material.userData.own) {
        node.material.dispose();
      }
    });
  }
  BLOOD_FX.delete(pl);
}
// Emits this frame's halos on claws and eyes, and the red and white balls around the body. Takes seconds.
function bloodEmit(pl, view, dt) {
  view.figure.updateMatrixWorld(true);
  for (const light of view.lights) {
    const world = light.node.localToWorld(light.at.clone());
    glow(world.x, world.y, world.z, BLOOD_RED, { size: light.size, life: 0.09, grow: -0.3, alpha: 0.7 });
  }
  const playerPos = pl.p;
  if (often(22, dt)) {
    const angle = rnd(0, PI * 2);
    const radius = rnd(0.5, 1.1);
    const color = Math.random() < 0.65 ? BLOOD_RED : BLOOD_WHITE;
    WARBALLS.add(
      particle(playerPos.x + Math.cos(angle) * radius, rnd(0.2, 1.8), playerPos.z + Math.sin(angle) * radius, color, {
        size: rnd(0.07, 0.14),
        vy: rnd(1, 2.4) / TS,
        grav: 0,
        fade: 1 / TS,
      })
    );
  }
  if (often(30, dt)) {
    const color = Math.random() < 0.65 ? BLOOD_RED : BLOOD_WHITE;
    rise(playerPos.x, playerPos.z, 0.9, color, 1, { y: 1.6 });
  }
  // Two orbiting lights, one red and one white.
  const spin = (T / TS) * 5;
  [BLOOD_RED, BLOOD_WHITE].forEach((color, index) => {
    const angle = spin + index * PI;
    glow(playerPos.x + Math.cos(angle), 1.1 + Math.sin(angle * 2) * 0.3, playerPos.z + Math.sin(angle), color, {
      size: 0.42,
      life: 0.25,
    });
  });
}
// fxTick hook: shows the Bloodthirst look on every player that has it active. Takes the frame time.
function bloodFxTick(dtGame) {
  const dt = dtGame / TS;
  for (const pl of PL) {
    const isActive = pl.w == 4 && !!(pl.fxb & FXB.ls) && !pl.down && !pl.gone && state != 'menu';
    let view = BLOOD_FX.get(pl);
    if (view && (!isActive || view.figure !== pl.g)) {
      bloodViewDrop(pl);
      view = null;
    }
    if (!isActive || !pl.g.visible) {
      continue;
    }
    if (!view) {
      view = bloodViewMake(pl);
      BLOOD_FX.set(pl, view);
    }
    bloodEmit(pl, view, dt);
  }
  for (const pl of BLOOD_FX.keys()) {
    if (!PL.includes(pl)) {
      bloodViewDrop(pl);
    }
  }
}
// Removes every Bloodthirst look (new game, new arena round).
function bloodFxReset() {
  for (const pl of [...BLOOD_FX.keys()]) {
    bloodViewDrop(pl);
  }
}
classHooks({ fxTick: bloodFxTick, reset: bloodFxReset });

// --- Bloodthirst steal: blood balls knocked out by each claw hit fall to the floor and fly back to the claws ---
const BLOOD_STEAL = {
  balls: 9, // balls per hit
  style: {
    colors: [0x8a0008, 0xc00812, 0xe8202a, 0x5a0006], // blood reds, dark to bright
    radius: [0.1, 0.17], // ball size range
    motes: 18, // small drops per hit
    moteRadius: [0.04, 0.07], // drop size range
  },
};
// Replayed by guests (see V_ in fx/vfxplay.js).
Object.assign(VX, {
  // Blood taken at (x,z) by player number playerIndex.
  clawblood(x, z, playerIndex) {
    ballStealFx(x, z, playerIndex, BLOOD_STEAL.balls, BLOOD_STEAL.style);
  },
});
// Stolen health travels with the blood balls: held on the hit, then paid ball by ball as they arrive (host only).
const BLOOD_HELD = new Map(); // player -> lifesteal of the current hit, not yet assigned to balls
const BLOOD_HEALS = []; // heals in flight: { player, amount, timeLeft (real seconds) }
// holdLifesteal hook: keeps the lifesteal of player pl until its blood arrives; returns true (taken).
function bloodHold(pl, amount) {
  BLOOD_HELD.set(pl, (BLOOD_HELD.get(pl) || 0) + amount);
  return true;
}
// Splits the health held for player pl into one pending heal per blood ball.
function bloodSendHeals(pl) {
  const held = BLOOD_HELD.get(pl);
  if (!held) {
    return;
  }
  BLOOD_HELD.delete(pl);
  for (let ballIndex = 0; ballIndex < BLOOD_STEAL.balls; ballIndex++) {
    BLOOD_HEALS.push({
      player: pl,
      amount: held / BLOOD_STEAL.balls,
      timeLeft: ballStealArrival(ballIndex),
    });
  }
}
// Heals player pl with stolen blood, unless it is down or gone (its balls fade out).
function bloodHeal(pl, amount) {
  if (!pl.down && !pl.gone) {
    tmHeal(pl, amount, 's0');
  }
}
// lateTick hook: pays the heals whose ball arrived, and at once any lifesteal no claw hit sent flying. Takes the frame time.
function bloodHealTick(dtGame) {
  for (const [pl, amount] of BLOOD_HELD) {
    bloodHeal(pl, amount);
  }
  BLOOD_HELD.clear();
  for (let index = BLOOD_HEALS.length - 1; index >= 0; index--) {
    const pending = BLOOD_HEALS[index];
    pending.timeLeft -= dtGame / TS;
    if (pending.timeLeft <= 0) {
      bloodHeal(pending.player, pending.amount);
      BLOOD_HEALS.splice(index, 1);
    }
  }
}
// end hook: drops the stolen blood of player pl (death, respawn, new arena round).
function bloodHealDrop(pl) {
  BLOOD_HELD.delete(pl);
  for (let index = BLOOD_HEALS.length - 1; index >= 0; index--) {
    if (BLOOD_HEALS[index].player === pl) {
      BLOOD_HEALS.splice(index, 1);
    }
  }
}
// reset hook: drops all stolen blood.
function bloodHealReset() {
  BLOOD_HELD.clear();
  BLOOD_HEALS.length = 0;
}
classHooks({ lateTick: bloodHealTick, end: bloodHealDrop, reset: bloodHealReset });
// A claw hit (basic attack, Rip swipe or Piercing Strike) on enemy while Bloodthirst runs: sends the stolen blood flying.
function bloodStealHit(enemy) {
  // Crates give no lifesteal, so no blood.
  if (P.ls > 0 && !enemy.t.crate) {
    V_('clawblood', enemy.g.position.x, enemy.g.position.z, pid());
    bloodSendHeals(P);
  }
}
defClass(4, { onBasicHit: clawHit, holdLifesteal: bloodHold });

// --- Hamstring passive: every claw hit stacks on the target; full stacks slow it and add damage to later hits ---
// One instance of claw damage landed on enemy. The bonus goes first so its lifesteal travels with the blood.
function clawHit(enemy) {
  clawTendonHit(enemy);
  bloodStealHit(enemy);
}
// Bonus damage of a hit on a fully stacked enemy: a share of its maximum health plus a share of the attacker's AD.
function clawTendonBonus(enemy) {
  const maxHealth = enemy.max || enemy.hp || 0;
  return maxHealth * CLAWS.passive.maxHpPct + scaleAdd(CLAWS.passive.adRatio, 'p');
}
// Deals the bonus if enemy was already fully stacked, then adds a stack and refreshes the duration and the slow.
function clawTendonHit(enemy) {
  const isPlainCrate = enemy.t.crate && !enemy.t.dummy;
  if (enemy.dead || enemy.tot || isPlainCrate) {
    return;
  }
  const passive = CLAWS.passive;
  const stacks = enemy.clawTendonStacks || 0;
  if (stacks >= passive.maxStacks) {
    V_('clawtendon', enemy.g.position.x, enemy.g.position.z);
    SFX.tendon();
    tmRun('p', null, () => hurt(enemy, clawTendonBonus(enemy), true));
  }
  enemy.clawTendonStacks = Math.min(passive.maxStacks, stacks + 1);
  enemy.clawTendonTime = passive.dur * TS;
  if (enemy.clawTendonStacks >= passive.maxStacks) {
    enemy.clawTendonSlow = passive.dur * TS;
  }
}
// Drops every stack once the duration runs out.
function clawTendonExpire(enemy) {
  if (enemy.clawTendonStacks && !(enemy.clawTendonTime > 0)) {
    enemy.clawTendonStacks = 0;
  }
}
defStatus({
  fields: { clawTendonStacks: 0, clawTendonTime: 0, clawTendonSlow: 0 },
  timers: ['clawTendonTime', 'clawTendonSlow'],
  holds: ['clawTendonSlow'], // a cleanse lifts the slow; the next hit applies it again
  tick: clawTendonExpire,
  // Movement multiplier while the slow runs, or null.
  slow: (enemy) => {
    if (enemy.clawTendonSlow > 0) {
      return 1 - CLAWS.passive.slow;
    }
    return null;
  },
  // A purge removes the stacks and the slow.
  purge: (target) => {
    target.clawTendonStacks = 0;
    target.clawTendonTime = 0;
    target.clawTendonSlow = 0;
  },
});
// --- Hamstring visuals (host, solo and guests): one cut per stack over the victim; full stacks tear them open ---
const CLAW_CUT_OPEN_TIME = 0.35; // seconds the cuts take to open
const CLAW_CUT_FRAMES = 6; // textures of the opening animation
const CLAW_CUT_MIN_SIZE = 1.7; // smallest cuts, so they read over little monsters
const CLAW_CUT_SPACING = 0.56; // distance between cuts, as a share of the texture radius
const CLAW_CUT_VIEWS = new Map(); // victim player or enemy -> { sprite, openedAt }
const CLAW_CUT_TEXTURES = new Map(); // 'count:frame' -> texture

// Paints one cut at horizontal position centerX; openness (0..1) widens it and bares the torn tendon fibers.
function clawPaintCut(context, radius, centerX, openness) {
  const gash = {
    start: [centerX + radius * 0.24, -radius * 0.7], // upper tip
    end: [centerX - radius * 0.24, radius * 0.7], // lower tip
    bend: 5, // sideways curve, px
  };
  const width = 9 + 11 * openness;
  context.shadowColor = '#3a0004';
  context.shadowBlur = 8;
  paintGash(context, gash, width + 4, 'rgba(60,0,4,0.95)');
  context.shadowBlur = 0;
  paintGash(context, gash, width, '#d40c16');
  if (openness <= 0) {
    paintGash(context, gash, width * 0.45, '#ff4a38');
    paintGash(context, gash, 1.4, '#ffe0d0');
    return;
  }
  paintGash(context, gash, width * 0.66, '#2c0002');
  clawPaintFibers(context, gash, width * 0.36, openness);
}
// Paints the torn tendon inside an open cut: frayed strands curling back from both edges, one still hanging on.
function clawPaintFibers(context, gash, halfSpan, openness) {
  const [startX, startY] = gash.start;
  const [endX, endY] = gash.end;
  const strands = [
    { spot: 0.32, isTorn: true }, // spot = position along the cut
    { spot: 0.46, isTorn: false },
    { spot: 0.6, isTorn: true },
    { spot: 0.72, isTorn: true },
  ];
  context.strokeStyle = `rgba(255,196,170,${openness})`;
  context.lineCap = 'round';
  for (const strand of strands) {
    const x = startX + (endX - startX) * strand.spot + gash.bend * 0.45;
    const y = startY + (endY - startY) * strand.spot;
    const span = halfSpan * (1 - Math.abs(strand.spot - 0.5));
    context.beginPath();
    if (strand.isTorn) {
      context.lineWidth = 2.4;
      context.moveTo(x - span, y - 3);
      context.quadraticCurveTo(x - span * 0.4, y - 2, x - span * 0.25, y + 7);
      context.moveTo(x + span, y + 1);
      context.quadraticCurveTo(x + span * 0.45, y, x + span * 0.3, y - 8);
    } else {
      context.lineWidth = 1.3;
      context.moveTo(x - span, y + 8);
      context.quadraticCurveTo(x, y + 4, x + span, y - 8);
    }
    context.stroke();
  }
}
// Returns the texture with cutCount cuts at opening frame `frame`, painted on first use.
function clawCutMap(cutCount, frame) {
  const key = `${cutCount}:${frame}`;
  let texture = CLAW_CUT_TEXTURES.get(key);
  if (!texture) {
    const openness = frame / (CLAW_CUT_FRAMES - 1);
    texture = noMip(
      canvasTex(128, (context, radius) => {
        const middleSlot = (CLAWS.passive.maxStacks - 1) / 2;
        for (let slot = 0; slot < cutCount; slot++) {
          clawPaintCut(context, radius, (slot - middleSlot) * radius * CLAW_CUT_SPACING, openness);
        }
      })
    );
    CLAW_CUT_TEXTURES.set(key, texture);
  }
  return texture;
}
// Places the cuts of one victim at the given height and size; creates the view the first time.
function clawCutUpdate(victim, position, stacks, height, size, dt) {
  let view = CLAW_CUT_VIEWS.get(victim);
  if (!view) {
    const material = new THREE.SpriteMaterial({
      map: clawCutMap(stacks, 0),
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(own(material));
    sprite.renderOrder = 12;
    S.add(sprite);
    view = { sprite, openedAt: null };
    CLAW_CUT_VIEWS.set(victim, view);
  }
  const isTorn = stacks >= CLAWS.passive.maxStacks;
  let openness = 0;
  if (isTorn) {
    if (view.openedAt === null) {
      view.openedAt = T;
    }
    openness = Math.min(1, (T - view.openedAt) / (CLAW_CUT_OPEN_TIME * TS));
  } else {
    view.openedAt = null;
  }
  view.sprite.material.map = clawCutMap(stacks, Math.round(openness * (CLAW_CUT_FRAMES - 1)));
  let scale = size;
  if (isTorn) {
    // Open wounds throb, with a short swell while they tear.
    scale = size * (1 + Math.sin(openness * PI) * 0.35 + Math.sin(T * 9) * 0.05);
  }
  view.sprite.position.set(position.x, height, position.z);
  view.sprite.scale.set(scale, scale, 1);
  if (isTorn && often(6, dt)) {
    BITS.add(
      particle(position.x + rnd(-0.4, 0.4), height - 0.2, position.z + rnd(-0.2, 0.2), CLAW_BLOOD_COLORS[1], {
        size: rnd(0.05, 0.1),
        vy: rnd(-1, 0),
      })
    );
  }
}
// Stacks to draw on a unit: guests and replays use the synced count, the host reads the unit itself.
function clawShownStacks(unit, proxy) {
  if (NET.role == 'guest') {
    return unit.clawTendonSeen | 0;
  }
  return proxy ? proxy.clawTendonStacks | 0 : 0;
}
// fxTick hook: shows the Hamstring cuts over every stacked rival and monster. Takes the frame time.
function clawCutFxTick(dtGame) {
  const dt = dtGame / TS;
  const shown = new Set();
  for (const pl of PL) {
    const stacks = clawShownStacks(pl, pl.pvpE);
    if (!stacks || pl.down || pl.gone || stlHidden(pl)) {
      continue;
    }
    clawCutUpdate(pl, pl.p, stacks, 3.9, 1.9, dt);
    shown.add(pl);
  }
  for (const enemy of E) {
    const stacks = clawShownStacks(enemy, enemy);
    if (!stacks || enemy.dead || enemy.pvp) {
      continue;
    }
    const size = Math.max(CLAW_CUT_MIN_SIZE, 1.5 * enemy.t.s);
    clawCutUpdate(enemy, enemy.g.position, stacks, 2.6 * enemy.t.s + size * 0.45, size, dt);
    shown.add(enemy);
  }
  for (const [victim, view] of CLAW_CUT_VIEWS) {
    if (!shown.has(victim)) {
      kill(view.sprite);
      CLAW_CUT_VIEWS.delete(victim);
    }
  }
}
// reset hook: removes every cut.
function clawCutReset() {
  for (const view of CLAW_CUT_VIEWS.values()) {
    kill(view.sprite);
  }
  CLAW_CUT_VIEWS.clear();
}
classHooks({ fxTick: clawCutFxTick, reset: clawCutReset });
defPlayerSync(
  (pl) => (pl.pvpE ? pl.pvpE.clawTendonStacks | 0 : 0),
  (pl, stacks) => {
    pl.clawTendonSeen = stacks;
  }
);
defEnemySync(
  (enemy) => enemy.clawTendonStacks | 0,
  (enemy, stacks) => {
    enemy.clawTendonSeen = stacks;
  }
);
// Replayed by guests (see V_ in fx/vfxplay.js).
Object.assign(VX, {
  // A claw hit on the torn tendons of the victim at (x,z): one bright slash, snapped fibers and a blood spurt.
  clawtendon(x, z) {
    const side = Math.random() < 0.5 ? 1 : -1;
    for (let point = 0; point < 11; point++) {
      const along = point / 10 - 0.5;
      const pointX = x + along * 2 * side;
      const pointY = 1.3 - along * 1.5;
      const taper = 1 - Math.abs(along) * 1.4;
      glow(pointX, pointY, z, 0xffffff, { size: 0.55 * taper, life: 0.14 });
      glow(pointX, pointY, z, 0xff1418, { size: 1.1 * taper, life: 0.22 });
    }
    for (let fiber = 0; fiber < 10; fiber++) {
      const angle = rnd(0, PI * 2);
      const speed = rnd(5, 10);
      streak(x, rnd(0.9, 1.7), z, 0xffd9c8, Math.cos(angle) * speed, rnd(-1, 4), Math.sin(angle) * speed, {
        life: rnd(0.12, 0.24),
        w: 0.05,
      });
    }
    spray(x, 1.3, z, 0xc00812, 14, 8);
    clawBloodBalls(x, z, 4, 0.9);
    decal('splat', x, z, 0.9, 0x7a0008, { life: 2 });
  },
});
// Values shown by the Hamstring passive tooltip.
function clawsTipArgs() {
  const passive = CLAWS.passive;
  return [
    tipNum(passive.maxStacks),
    tipNum(dec(passive.dur)),
    tipNum(`${dec(passive.slow * 100)}%`),
    tipNum(`${dec(passive.maxHpPct * 100)}%`),
    tipDmg(scaleAdd(passive.adRatio, 'p'), passive.adRatio, 'p'),
  ];
}
// Passive slot: Hamstring. It has no counter of its own: the stacks live on the enemies.
defClass(4, {
  passive: {
    ic: '🦵',
    n: tl('passive.hamstring'),
    d: () => tl('passive.hamstring_desc', clawsTipArgs()),
  },
});
// Debuff icon: Hamstring stacks.
defDebuff({
  id: 'claw_tendon',
  read: (proxy) => (proxy.clawTendonStacks ? [proxy.clawTendonTime, proxy.clawTendonStacks] : null),
  view: ([stacks], formatSeconds, timeLeft) => ({
    ic: '🦵',
    n: tl('passive.hamstring'),
    v: '×' + stacks,
    c: '#ff7040',
    tip: tl('debuff.claw_tendon', [
      tipNum(stacks),
      tipNum(CLAWS.passive.maxStacks),
      tipNum(`${dec(CLAWS.passive.slow * 100)}%`),
      formatSeconds(timeLeft),
    ]),
  }),
});
// Debuff icon: bleeding mark waiting to burst.
defDebuff({
  id: 'claw_mark',
  read: (proxy) => (proxy.clawMark ? [proxy.clawMark.timeLeft, proxy.clawMark.damage] : null),
  view: ([damage], formatSeconds, timeLeft) => ({
    ic: '🐾',
    n: tl('debuff.claw_mark_name'),
    v: '',
    c: '#ff4040',
    tip: tl('debuff.claw_mark', [nr(damage), formatSeconds(timeLeft)]),
  }),
});
