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
    arcHit(balanceRow.arc, balanceRow.range, rip.d, 0.1, 0.5);
  }
  if (rip.n <= 0) {
    P.rg = null;
  }
}
// Length of a straight strike from origin along (dirX,dirZ) up to the first pillar (the piercing strike can't cross them).
function pillarCut(origin, dirX, dirZ, maxLength) {
  for (let distance = 0.2; distance < maxLength; distance += 0.2) {
    if (inPillar({ x: origin.x + dirX * distance, z: origin.z + dirZ * distance })) {
      return Math.max(0, distance - 0.2);
    }
  }
  return maxLength;
}
// Releases the piercing strike: damages enemies along the line, dashes to the first one hit. Takes the charge fraction (0..1).
function clawRelease(chargeFraction) {
  const balanceRow = nv(CLAWS.stab, 2);
  const damageBase = balanceRow.damageMin + (balanceRow.damageMax - balanceRow.damageMin) * chargeFraction;
  const apBase = balanceRow.apMin + (balanceRow.apMax - balanceRow.apMin) * chargeFraction;
  const damage = abilityDmg(damageBase, apBase, 's2') * skillDmgMult();
  const facingAngle = P.g.rotation.y;
  const dirX = Math.sin(facingAngle);
  const dirZ = Math.cos(facingAngle);
  const fullLength = balanceRow.lenMin + (balanceRow.lenMax - balanceRow.lenMin) * chargeFraction;
  const length = pillarCut(P.p, dirX, dirZ, fullLength);
  const lineColor = chargeFraction >= 1 ? 0xffffff : 0xff6060;
  let firstHit = null;
  P.cd[2] = P.cmx[2] = CDM[2] * cdm(2);
  P.sw = 0.3;
  SFX.pierce();
  for (const enemy of E) {
    if (enemy.dead) {
      continue;
    }
    const offsetX = enemy.g.position.x - P.p.x;
    const offsetZ = enemy.g.position.z - P.p.z;
    const alongLine = offsetX * dirX + offsetZ * dirZ;
    const acrossLine = Math.abs(offsetX * dirZ - offsetZ * dirX);
    const isInLine = alongLine > -0.3 && alongLine < length + enemy.cr && acrossLine < balanceRow.width + enemy.cr;
    if (isInLine) {
      hurt(enemy, damage * rnd(0.95, 1.05));
      knock(enemy, P.p, 0.6 + chargeFraction);
      if (enemy.pvp) {
        enemy.slow = Math.max(enemy.slow || 0, balanceRow.slowDur);
      }
      if (!firstHit || alongLine < firstHit.al) {
        firstHit = { e: enemy, al: alongLine };
      }
    }
  }
  if (firstHit) {
    const target = firstHit.e;
    const gap = target.cr + PCR + 0.2;
    const dashDistance = firstHit.al - gap;
    if (dashDistance > 0) {
      const destX = P.p.x + dirX * dashDistance;
      const destZ = P.p.z + dirZ * dashDistance;
      if (!inPillar({ x: destX, z: destZ })) {
        P.p.set(destX, P.p.y, destZ);
      }
    }
  }
  FLS.push({ m: lInd(P.p, dirX, dirZ, length, lineColor, 0.8), t: 0 });
  emit('fls', [P.p.x, P.p.z, dirX, dirZ, length, lineColor]);
  V_('pierce', P.p.x, P.p.z, dirX, dirZ, length, chargeFraction >= 1 ? 1 : 0);
  for (let step = 0; step < 10; step++) {
    burst(V(P.p.x + (dirX * length * step) / 10, 0, P.p.z + (dirZ * length * step) / 10), 0xff3030, 1);
  }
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
// Piercing strike: hold to charge, release to dash. The preview line is local only (from the cursor).
defCharge('claws', {
  w: 4,
  slot: 2,
  color: 0xff3030,
  free: true,
  attack: true,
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
defClass(4, { swingVel: CHARACTER.velOnAttackClawsDaggers });
// Blocks the basic attack while Rip still has swipes pending; returns true during the channel.
defClass(4, { noAttack: () => !!P.rg });
// Skill tooltips: tables arrive already resolved at the skill's level (see tipS2).
defClass(4, {
  tips: ({ CLAWS, D, sk, f }) => {
    let strikeApText = '';
    if (CLAWS.stab.apMin || CLAWS.stab.apMax) {
      strikeApText = apSpan(`+${dec(100 * CLAWS.stab.apMin * sk)}–${dec(100 * CLAWS.stab.apMax * sk)}% ${scaleStatLabel()}`);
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
        ]),
      ],
    ];
  },
});
// Damaging skill slots that deal physical damage (armor) instead of magic.
defClass(4, { physicalSkills: [false, true, true] });
defClass(4, { weaponName: 'levelup.claws' });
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
  // A stun cancels Rip.
  interrupt: (pl) => {
    pl.rg = null;
  },
});
