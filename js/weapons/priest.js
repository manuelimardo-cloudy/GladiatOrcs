// Priest Staff (weapon 17): holy orbs, the Consecrate passive, Holy Orb and Power Shield (both charged by holding their key)
// and Holy Novas. Silence, the crowd control of the first nova, lives here too.
// PRIEST is in constants/class_stats/priest.js (times in seconds, x TS when used; lists are values per skill level).
// Player state: pr* fields. P.chg (charge in progress, see charge.js), prSh/prShT/prShEmp (shield on whoever receives it; empowered),
// prRegT/prRegHp/prRegMp/prRegBy (empowered-shield regen: time left, per second, caster), prCN/prCK/prCT (Consecrate speed:
// stacks, speed per stack, time left), prMp (extra mana regen while that buff lasts), prSilD (silence left),
// prEmpN/prEmpT (empowerment of the next Holy Orb or Power Shield: rival orcs silenced, time left).
// Target state (monsters and arena proxies): prSlow/prSlowK (slow, speed kept), sil (silence), consT (consecrated mark).
// PRB: basic orbs and Holy Orbs flying in a straight line, PRH: Holy Orbs bouncing (both read by net/sync.js and fx/vfxplay.js),
// PRIEST_NOVAS: nova casts (host/solo only).
// PRIEST_PLAYER_FX: per player visuals, PRIEST_MARKS: marks over enemies (everyone).
const PRIEST_WEAPON = 17; // weapon index of the Priest Staff
const PRB = [];
const PRH = [];
const PRIEST_NOVAS = [];
const PRIEST_PLAYER_FX = new Map();
const PRIEST_MARKS = new Map();
const PRIEST_WHITE = 0xffffff;
const PRIEST_YELLOW = 0xffe27a;
const PRIEST_GOLD = 0xffc83a;
const PRIEST_ORANGE = 0xffb060;
const PRIEST_PURPLE = 0xc09aff;
const PRIEST_GREEN = 0x8affa8;
// Snapshot kinds of the projectiles and status bits of enemyBits (fx/vfxplay.js).
const PR_BASIC = 30; // basic orb projectile kind
const PR_ORB = 31; // Holy Orb projectile kind
const PR_EMP_ORB = 32; // empowered Holy Orb projectile kind
const PR_SIL_BIT = 1 << 25; // enemy is silenced
const PR_CONS_BIT = 1 << 26; // enemy is consecrated
const PR_CHARGE_BIT = 1 << 27; // enemy holds the first basic hit of a priest
// Violets of the empowered priest, Holy Orb and Power Shield.
const PRIEST_VIOLET = 0x8a30e0;
const PRIEST_VIOLET_LIGHT = 0xd9a8ff;
const PRIEST_VIOLET_DARK = 0x5a14a0;
// Health and mana regeneration tints of the empowered Power Shield.
const PRIEST_REGEN_RED = 0xff4a5e;
const PRIEST_REGEN_BLUE = 0x4aa0ff;
const PRIEST_REGEN_GREEN = 0x4cff8a;
// Nova kinds.
const NOVA_SLOW = 0;
const NOVA_SILENCE = 1;
const NOVA_HEAL = 2;
const NOVA_SMALL = 3;
const NOVA_FEAR = 4;
// Colour of each nova kind.
const PRIEST_NOVA_COLORS = [PRIEST_ORANGE, PRIEST_PURPLE, PRIEST_GREEN, PRIEST_GREEN, PRIEST_VIOLET];

// --- Values shared by the code and the tooltips (acting player = P unless given) ---
const prLerp = (from, to, progress) => from + (to - from) * progress;
// Base damage plus the scaling stat of source (default: whatever is hitting now), scaled by the skill damage multiplier.
const priestDmg = (base, ratio, source = TSRC) => (base + scaleAdd(ratio, source)) * skillDmgMult();
// Heals and shields of source: base plus their scaling stat, scaled by the skill damage multiplier.
const priestSupport = (base, ratio, source) => (base + supportAdd(ratio, source)) * skillDmgMult();
// Holy Orb and Power Shield at charge chargeProgress (0 = just pressed, 1 = full).
const priestOrbDmg = (chargeProgress) => {
  const balanceRow = nv(PRIEST.orb, 0);
  return priestDmg(
    prLerp(balanceRow.damage, balanceRow.damageMax, chargeProgress),
    prLerp(balanceRow.ap, balanceRow.apMax, chargeProgress),
    's0'
  );
};
const priestBounceDmg = (chargeProgress) => {
  const balanceRow = nv(PRIEST.orb, 0);
  return priestDmg(prLerp(balanceRow.bounce, balanceRow.bounceMax, chargeProgress), balanceRow.apBounce, 's0');
};
const priestShieldVal = (chargeProgress) => {
  const balanceRow = nv(PRIEST.shield, 1);
  return priestSupport(
    prLerp(balanceRow.shield, balanceRow.shieldMax, chargeProgress),
    prLerp(balanceRow.ap, balanceRow.apMax, chargeProgress),
    's1'
  );
};
const priestNovaDmg = () => {
  const balanceRow = nv(PRIEST.nova, 2);
  return priestDmg(balanceRow.damage, balanceRow.apDamage);
};
const priestSlowLost = () => {
  const balanceRow = nv(PRIEST.nova, 2);
  return Math.min(balanceRow.slowMax, balanceRow.slow + apAdd(balanceRow.apSlow));
};
const priestHeal = () => {
  const balanceRow = nv(PRIEST.nova, 2);
  return priestSupport(balanceRow.heal, balanceRow.apHeal, 's2');
};
const priestSmallHeal = () => {
  const smallRow = nv(PRIEST.nova, 2).small;
  return priestSupport(smallRow.heal, smallRow.apHeal, 's2');
};
// Holy Orb empowerment per rival orc caught by the silence nova: damage fraction and flat damage (grow with Holy Novas).
const priestEmpPct = () => nv(PRIEST.nova, 2).empower.damage;
const priestEmpFlat = () => priestDmg(0, nv(PRIEST.nova, 2).empower.ap, 's0');
// Damage of one Holy Orb hit empowered by orcCount orcs (0 leaves it unchanged).
const priestEmpDmg = (damage, orcCount) => {
  if (!orcCount) {
    return damage;
  }
  return damage * (1 + orcCount * priestEmpPct()) + orcCount * priestEmpFlat();
};
const priestEmpowered = (pl) => pl.prEmpT > 0 || !!(pl.chg && pl.chg.emp);
// Empowered Power Shield (values grow with Holy Novas): extra points and share of the missing health it regenerates.
const priestEmpShield = (pl = P) => nv(PRIEST.nova, 2, pl).empower.shield;
const priestEmpShieldBonus = () => {
  const empowerRow = priestEmpShield();
  return priestSupport(empowerRow.bonus, empowerRow.ap, 's2');
};
const priestEmpHpShare = () => priestEmpShield().hpRegen;
// Damage multiplier of whatever enemy e deals: reduced while it carries the Consecrate mark.
const consDmg = (e) => {
  if (e && e.consT > 0) {
    return 1 - PRIEST.passive.weaken;
  }
  return 1;
};
// Consecrate: speed per stack and extra mana regeneration, both growing with the hero level.
const priestStackK = (pl = P) => PRIEST.passive.speed + PRIEST.passive.speedLv * pl.lvl;
const priestManaK = (pl = P) => PRIEST.passive.manaRegen + PRIEST.passive.manaRegenLv * pl.lvl;
// Move-speed multiplier of player pl from Consecrate stacks.
const priestSpd = (pl) => {
  if (pl.prCT > 0) {
    return 1 + pl.prCN * pl.prCK;
  }
  return 1;
};
const priestCost = () => P.mmp * PRIEST.basic.mp;
// True while player pl is silenced (guests read the snapshot bit).
const silenced = (pl) => {
  if (NET.role == 'guest') {
    return !!(pl.prSt & PR_SNAP_SIL);
  }
  return !!(pl.pvpE && pl.pvpE._sil > 0);
};

// --- Consecrate, slows and silence ---
// The acting priest consecrates enemy e: all enemies get the mark; rival orcs (and enemies hit by the orb) feed the buff.
function consecrate(e, fromHolyOrb) {
  if (P.w != PRIEST_WEAPON || e.t.crate || e.tot || e.skel) {
    return;
  }
  e.consT = PRIEST.passive.mark * TS;
  if (!e.pvp && !fromHolyOrb) {
    return;
  }
  const passiveRow = PRIEST.passive;
  P.prCN = Math.min(passiveRow.max, (P.prCT > 0 ? P.prCN : 0) + 1);
  P.prCK = priestStackK();
  P.prMp = priestManaK();
  P.prCT = passiveRow.dur * TS;
}
// A shield or heal while Consecrate is active restarts its duration; on another ally it also shares stacks and mana regen.
function priestShare(target) {
  if (P.w != PRIEST_WEAPON || !(P.prCT > 0)) {
    return;
  }
  const duration = PRIEST.passive.dur * TS;
  const manaRegen = priestManaK();
  if (target === P) {
    P.prCT = duration;
    return;
  }
  target.prCN = Math.max(target.prCT > 0 ? target.prCN : 0, P.prCN);
  target.prCK = P.prCK;
  P.prCT = duration;
  target.prCT = duration;
  P.prMp = manaRegen;
  target.prMp = manaRegen;
  V_('prbless', pid(target), 0);
}
// lost = share of speed removed. The strongest slow wins while one is running.
function priestSlow(e, lost, duration) {
  if (e.dead || e.t.crate || e.tot || e.skel) {
    return;
  }
  e.prSlowK = e.prSlow > 0 ? Math.min(e.prSlowK, 1 - lost) : 1 - lost;
  e.prSlow = Math.max(e.prSlow || 0, duration * TS);
}
// Silences enemy e for the given seconds (keeps the longest).
function silence(e, duration) {
  if (e.dead || e.t.crate || e.tot || e.skel) {
    return;
  }
  e.sil = Math.max(e.sil || 0, duration * TS);
  pop(e.g.position, lk('float.silenced'), '#c09aff');
}
// A silenced orc loses whatever it was charging or channeling (see pvpProxy).
function silenceCut(pl) {
  if (pl.chan) {
    pl.chan = null;
    pl.cast = null;
  }
  chargeCancel(pl);
  pl.brSong = 0;
}

// True while e holds the first basic hit of some priest: the next one in a row consecrates it.
const priestCharged = (e) => PL.some((pl) => pl.prHitE === e && pl.prHitT > 0 && !pl.down && !pl.gone);

// --- Basic attack ---
// Basic attack: pays mana and fires a basic orb along the facing direction.
function priestAttack() {
  const basicRow = PRIEST.basic;
  const facingAngle = P.g.rotation.y;
  P.mp = Math.max(0, P.mp - priestCost());
  priestShot(PR_BASIC, facingAngle, basicRow.sp, basicRow.range, {
    d: atkDmg() * basicRow.dm,
    half: basicRow.radius,
    src: 'b',
  });
  SFX.prshot();
}
// Spawns an orb of projectile kind kind flying at speed along facingAngle; extraFields are merged into the projectile.
function priestShot(kind, facingAngle, speed, range, extraFields) {
  const orbMesh = priestMesh(kind, P.p.x, 1.3, P.p.z);
  orbMesh.rotation.y = facingAngle;
  S.add(orbMesh);
  PRB.push({
    m: orbMesh,
    k: kind,
    v: V(Math.sin(facingAngle) * speed, 0, Math.cos(facingAngle) * speed),
    life: range / speed,
    h: new Set(),
    ow: P,
    ...extraFields,
  });
}
// A basic orb hit enemy e: damage, then slow and Consecrate on the second hit in a row.
function priestBasicHit(orb, e) {
  const basicRow = PRIEST.basic;
  const position = e.g.position;
  V_('prhit', position.x, position.z, 0);
  basicHurt(e, orb.d * rnd(0.9, 1.1));
  if (e.t.crate) {
    return;
  }
  // Second orb in a row on the same enemy: slow and Consecrate.
  if (P.prHitE === e && P.prHitT > 0) {
    priestSlow(e, basicRow.slow, basicRow.slowDur);
    consecrate(e);
    P.prHitE = null;
    P.prHitT = 0;
  } else {
    P.prHitE = e;
    P.prHitT = basicRow.window * TS;
  }
}

// --- Skills 1 and 2: charged while the key is held ---
// Orb (skill 0) and Power Shield (skill 1) charge while the key is held; mana is paid on press; stun/fear/silence cancels.
function priestSkill(skillIndex) {
  if (skillIndex < 2) {
    P.dest = null;
    chargeStart(skillIndex ? 'priest_shield' : 'priest_orb');
  } else {
    priestNova();
  }
}
// Builds the extra charge state of skill slot: slot, ally target, mana paid and the empowerment it starts with.
const priestChargeStart = (slot) => () => ({
  i: slot,
  tg: null,
  paid: mcost(P.w, slot, P.up[slot]),
  emp: P.prEmpT > 0 ? P.prEmpN : 0,
});
// Per-frame pose of the charging priest.
function priestChargeTick() {
  P.cast = { k: 'raise', t: 0.2, d: 0.38 };
}
// Charge released: pose, consume the empowerment and cast the skill after the cast delay.
function priestRelease(chargeProgress, charge) {
  faceCur();
  aimCur(0.3);
  P.cast = { k: charge.i ? 'shout' : 'raise', t: 0.3, d: 0.38 };
  // The skill takes the empowerment running now, or the one it started charging with, and uses it up.
  const empoweredBy = P.prEmpT > 0 ? P.prEmpN : charge.emp;
  P.prEmpT = 0;
  P.prEmpN = 0;
  tmRun('s' + charge.i, null, () => {
    if (charge.i) {
      priestShield(chargeProgress, charge.tg, empoweredBy);
    } else {
      priestOrb(chargeProgress, charge.paid, empoweredBy);
    }
  });
}
// Fires the Holy Orb. empoweredBy = rival orcs that empowered it (0 = normal orb).
function priestOrb(chargeProgress, paid, empoweredBy) {
  const orbRow = nv(PRIEST.orb, 0);
  const empowerRow = nv(PRIEST.nova, 2).empower;
  const speed = orbRow.sp * (empoweredBy ? empowerRow.speed : 1);
  priestShot(empoweredBy ? PR_EMP_ORB : PR_ORB, P.g.rotation.y, speed, orbRow.range, {
    d: priestEmpDmg(priestOrbDmg(chargeProgress), empoweredBy),
    db: priestEmpDmg(priestBounceDmg(chargeProgress), empoweredBy),
    sp: speed,
    left: orbRow.bounces,
    paid,
    half: orbRow.radius * (empoweredBy ? empowerRow.size : 1),
    src: 's0',
    holy: true,
  });
  SFX.prorb();
}
// Casts the Power Shield. givenTarget: ally chosen by a bot; players use the ally under the cursor (themselves if none).
// empoweredBy = rival orcs that empowered it (0 = normal shield).
function priestShield(chargeProgress, givenTarget, empoweredBy) {
  const shieldRow = nv(PRIEST.shield, 1);
  const isValidTarget = givenTarget && !givenTarget.down && !givenTarget.gone;
  const target = isValidTarget ? givenTarget : allyAim();
  const castValue = priestShieldVal(chargeProgress) + (empoweredBy ? priestEmpShieldBonus() : 0);
  const shieldValue = castValue * sustainMult(target);
  target.prSh = shieldValue;
  target.prShT = shieldRow.dur * TS;
  target.prShBy = P;
  target.prShEmp = empoweredBy ? 1 : 0;
  tmShield(P, shieldValue, 's1');
  V_('prshield', pid(), pid(target), empoweredBy ? 1 : 0);
  SFX.prshield();
  priestShare(target);
  if (empoweredBy) {
    priestShieldBurst(target);
  }
}
// The extras of an empowered shield on target: regeneration of what it is missing now, and a fear nova around it.
function priestShieldBurst(target) {
  const empowerRow = priestEmpShield();
  target.prRegT = empowerRow.regenDur * TS;
  target.prRegHp = (Math.max(0, target.max - target.hp) * priestEmpHpShare()) / empowerRow.regenDur;
  target.prRegMp = (Math.max(0, target.mmp - target.mp) * empowerRow.mpRegen) / empowerRow.regenDur;
  target.prRegBy = P;
  V_('prnova', target.p.x, target.p.z, empowerRow.radius, NOVA_FEAR);
  for (const e of priestFoes(target.p.x, target.p.z, empowerRow.radius)) {
    if (!e.tot && !e.skel) {
      fearApply(e, target, empowerRow.fear, empowerRow.fearVel);
    }
  }
}
// Per-frame health and mana regeneration of the empowered shield on P.
function priestRegenTick(dt) {
  if (!(P.prRegT > 0)) {
    return;
  }
  const seconds = Math.min(dt, P.prRegT) / TS;
  tmHeal(P, P.prRegHp * seconds, 's1', P.prRegBy || P);
  P.mp = Math.min(P.mmp, P.mp + P.prRegMp * seconds);
  P.prRegT -= dt;
  if (P.prRegT <= 0) {
    P.prRegT = 0;
    P.prRegHp = 0;
    P.prRegMp = 0;
    P.prRegBy = null;
  }
}

// --- Holy Orb bounces ---
// Closest enemy around the last target; may be the one hit before, never the same twice in a row. With none in reach
// the orb bounces off the priest (never twice in a row), who can send it back.
function priestNext(last) {
  const bounceRadius = nv(PRIEST.orb, 0).bounceRadius;
  const lastPosition = last.g.position;
  let best = null;
  let bestDistance = bounceRadius;
  for (const e of E) {
    if (e === last || e.dead || e.t.crate || wlkDodged(e)) {
      continue;
    }
    const distance = Math.hypot(e.g.position.x - lastPosition.x, e.g.position.z - lastPosition.z) - e.cr;
    if (distance <= bestDistance) {
      bestDistance = distance;
      best = e;
    }
  }
  const priestInReach = Math.hypot(P.p.x - lastPosition.x, P.p.z - lastPosition.z) <= bounceRadius;
  if (!best && !last.pr && !P.down && !P.gone && priestInReach) {
    best = priestSelf(P);
  }
  return best;
}
// The priest as a bounce target, shaped like an enemy for the flight code. pr marks it.
const priestSelf = (pl) => ({
  pr: true,
  g: { position: pl.p },
  cr: 0.6,
  get dead() {
    return !!(pl.down || pl.gone);
  },
});
const PR_HOP = 0.12; // shortest time of one bounce, so close enemies still show the orb travelling
// A Holy Orb hit enemy e for damage: hurts and consecrates it.
function priestOrbHit(orb, e, damage) {
  const position = e.g.position;
  V_('prhit', position.x, position.z, orb.k == PR_EMP_ORB ? 2 : 1);
  hurt(e, damage);
  consecrate(e, true);
}
// Sends the orb on to its next victim, or ends it. Returns true if it keeps flying.
function priestBounce(orb, from) {
  const target = orb.left > 0 ? priestNext(from) : null;
  if (!target) {
    S.remove(orb.m);
    return false;
  }
  orb.left--;
  orb.tg = target;
  orb.last = from;
  orb.t = 0;
  return true;
}

// The orb landed its last bounce on e: the mana it cost comes back and a healing nova bursts there.
function priestOrbFull(orb, e) {
  const refund = Math.min(orb.paid || 0, P.mmp - P.mp);
  const position = e.g.position;
  if (refund > 0 && !P.down) {
    P.mp += refund;
    pop(P.p, '+' + Math.round(refund), '#7fb0ff');
  }
  priestHealNova(P, position, NOVA_HEAL, 's0');
}
// A single healing nova of kind kind at position, cast by the priest owner. source = skill credited in the stats.
function priestHealNova(owner, position, kind, source) {
  PRIEST_NOVAS.push({ x: position.x, z: position.z, t: 0, seq: [kind], ow: owner, src: source });
}
// The Power Shield on pl was destroyed before running out (damage or a shield breaker).
// Its caster also gets back part of the remaining Power Shield cooldown.
function priestShieldBroke(pl) {
  const caster = pl.prShBy;
  pl.prSh = 0;
  pl.prShT = 0;
  pl.prShEmp = 0;
  pl.prShBy = null;
  if (!caster || caster.gone) {
    return;
  }
  if (caster.cd[1] > 0) {
    caster.cd[1] *= 1 - PRIEST.shield.brokeCdCut;
  }
  priestHealNova(caster, pl.p, NOVA_SMALL, 's1');
}

// Host/solo simulation of the orbs and novas.
function priestTick(dt) {
  for (let orbIndex = PRB.length - 1; orbIndex >= 0; orbIndex--) {
    const orb = PRB[orbIndex];
    withPS(orb.ow, orb.src, () => {
      const position = orb.m.position;
      const stepTime = Math.min(dt, Math.max(0, orb.life));
      const stepCount = Math.max(1, Math.ceil((orb.v.length() * stepTime) / 0.4));
      let done = false;
      let hit = null;
      for (let step = 0; step < stepCount && !done; step++) {
        position.addScaledVector(orb.v, stepTime / stepCount);
        // The Holy Orb flies through pillars and walls.
        if (!orb.holy && inPillar(position)) {
          done = true;
        } else {
          for (const e of E) {
            const distance = Math.hypot(position.x - e.g.position.x, position.z - e.g.position.z);
            if (e.dead || wlkDodged(e) || distance >= orb.half + e.cr) {
              continue;
            }
            hit = e;
            done = true;
            break;
          }
        }
      }
      orb.life -= dt;
      if (hit && orb.holy) {
        PRB.splice(orbIndex, 1);
        const hitPosition = hit.g.position;
        position.x = hitPosition.x;
        position.z = hitPosition.z;
        priestOrbHit(orb, hit, orb.d);
        if (priestBounce(orb, hit)) {
          PRH.push(orb);
        }
        return;
      }
      if (hit) {
        if (hit.tot) {
          tmRun('b', null, () => priestBasicHit(orb, hit));
        } else {
          priestBasicHit(orb, hit);
        }
      }
      if (done || orb.life <= 0) {
        S.remove(orb.m);
        PRB.splice(orbIndex, 1);
      }
    });
  }
  for (let orbIndex = PRH.length - 1; orbIndex >= 0; orbIndex--) {
    const orb = PRH[orbIndex];
    withPS(orb.ow, orb.src, () => {
      const position = orb.m.position;
      orb.t += dt;
      // The target vanished: look for another one around where the orb is now.
      if (orb.tg.dead) {
        const newTarget = priestNext({ g: orb.m, pr: orb.last.pr });
        if (!newTarget || orb.t > 4 * TS) {
          S.remove(orb.m);
          PRH.splice(orbIndex, 1);
          return;
        }
        orb.tg = newTarget;
      }
      const targetPosition = orb.tg.g.position;
      const dx = targetPosition.x - position.x;
      const dz = targetPosition.z - position.z;
      const remaining = Math.hypot(dx, dz);
      const step = Math.min(remaining, orb.sp * dt);
      if (remaining > 0.01) {
        position.x += (dx / remaining) * step;
        position.z += (dz / remaining) * step;
        orb.m.rotation.y = Math.atan2(dx, dz);
      }
      if (remaining - step > orb.tg.cr * 0.5 || orb.t < PR_HOP * TS) {
        return;
      }
      const bounceTarget = orb.tg;
      // On the priest it deals nothing: it spends the bounce and restarts Consecrate.
      if (bounceTarget.pr) {
        priestShare(P);
        V_('prbless', pid(), 0);
      } else {
        priestOrbHit(orb, bounceTarget, orb.db);
      }
      if (!orb.left) {
        priestOrbFull(orb, bounceTarget);
      }
      if (!priestBounce(orb, bounceTarget)) {
        PRH.splice(orbIndex, 1);
      }
    });
  }
  for (let novaIndex = PRIEST_NOVAS.length - 1; novaIndex >= 0; novaIndex--) {
    const novaCast = PRIEST_NOVAS[novaIndex];
    const source = novaCast.src || 's2';
    withPS(novaCast.ow, source, () => {
      if (novaCast.pl && !novaCast.pl.down && !novaCast.pl.gone) {
        novaCast.x = novaCast.pl.p.x;
        novaCast.z = novaCast.pl.p.z;
      }
      novaCast.t -= dt;
      if (novaCast.warn) {
        priestWarn(novaCast);
      }
      if (novaCast.t > 0) {
        return;
      }
      const kind = novaCast.seq.shift();
      const novaRow = nv(PRIEST.nova, 2);
      const radius = priestNovaRadius(kind);
      novaCast.t = novaRow.every * TS;
      novaCast.warned = false;
      V_('prnova', novaCast.x, novaCast.z, radius, kind);
      if (kind == NOVA_SILENCE) {
        let hits = 0;
        let orcs = 0;
        SFX.prsilence();
        for (const e of priestFoes(novaCast.x, novaCast.z, radius)) {
          hits++;
          if (e.pvp && !e.tot && !e.skel) {
            orcs++;
          }
          silence(e, novaRow.silence);
          consecrate(e);
        }
        // Rival orcs caught empower the next Holy Orb or Power Shield; a new empowerment replaces the previous one.
        if (orcs && !P.down) {
          P.prEmpN = orcs;
          P.prEmpT = novaRow.empower.dur * TS;
        }
        // Nobody caught: the slow and the big heal become small healing novas.
        novaCast.seq = hits ? [NOVA_SLOW, NOVA_HEAL] : Array(novaRow.small.count).fill(NOVA_SMALL);
      } else if (kind == NOVA_SLOW) {
        const slowLost = priestSlowLost();
        SFX.prslow();
        for (const e of priestFoes(novaCast.x, novaCast.z, radius)) {
          priestSlow(e, slowLost, novaRow.slowDur);
          consecrate(e);
        }
      } else {
        const healAmount = kind == NOVA_HEAL ? priestHeal() : priestSmallHeal();
        SFX.prheal();
        for (const ally of priestAllies(novaCast.x, novaCast.z, radius)) {
          const healed = tmHeal(ally, healAmount, source, P);
          if (healed > 0) {
            healShow(ally, healed);
          }
          priestShare(ally);
        }
      }
      // Every nova hurts the enemies inside, after its own effect.
      const novaDamage = priestNovaDmg();
      for (const e of priestFoes(novaCast.x, novaCast.z, radius)) {
        hurt(e, novaDamage);
      }
      if (!novaCast.seq.length) {
        PRIEST_NOVAS.splice(novaIndex, 1);
      }
    });
  }
}
// Radius of a nova of kind kind.
const priestNovaRadius = (kind) => {
  const novaRow = nv(PRIEST.nova, 2);
  if (kind == NOVA_SMALL) {
    return novaRow.small.radius;
  }
  return novaRow.radius;
};
// Marks the area of the coming nova once, "warning" seconds before it hits. It follows the same ally as the nova.
function priestWarn(novaCast) {
  if (novaCast.warned || novaCast.t > nv(PRIEST.nova, 2).warning * TS) {
    return;
  }
  novaCast.warned = true;
  const kind = novaCast.seq[0];
  const followedPlayer = novaCast.pl && !novaCast.pl.down && !novaCast.pl.gone ? pid(novaCast.pl) : -1;
  V_(
    'prwarn',
    novaCast.x,
    novaCast.z,
    priestNovaRadius(kind),
    kind,
    followedPlayer,
    Math.max(0, novaCast.t) / TS
  );
}
// Enemies whose body touches the circle at (x, z) with radius radius.
const priestFoes = (x, z, radius) =>
  E.filter(
    (e) =>
      !e.dead &&
      !e.t.crate &&
      !wlkDodged(e) &&
      Math.hypot(e.g.position.x - x, e.g.position.z - z) < radius + e.cr
  );
// Allies of the acting priest inside the circle at (x, z) with radius radius.
const priestAllies = (x, z, radius) =>
  PL.filter(
    (pl) =>
      !pl.down &&
      !pl.gone &&
      !(pl.cube > 0) &&
      ally(pl, P) &&
      Math.hypot(pl.p.x - x, pl.p.z - z) <= radius
  );

// --- Skill 3: Holy Novas ---
// Ally (the priest included) under the cursor and within reach: the novas follow it.
function priestNovaAlly() {
  if (!cursorAim()) {
    return null;
  }
  const novaRow = nv(PRIEST.nova, 2);
  let target = null;
  let bestDistance = novaRow.pick;
  for (const pl of PL) {
    if (pl.down || pl.gone || pl.cube > 0 || !ally(pl, P) || dist(pl.p, P.p) > novaRow.range) {
      continue;
    }
    const cursorDistance = Math.hypot(pl.p.x - CUR.x, pl.p.z - CUR.z);
    if (cursorDistance < bestDistance) {
      bestDistance = cursorDistance;
      target = pl;
    }
  }
  return target;
}
// Starts the Holy Novas on the ally under the cursor, or on the aimed ground point.
function priestNova() {
  const novaRow = nv(PRIEST.nova, 2);
  const followedAlly = priestNovaAlly();
  const center = followedAlly ? followedAlly.p : aimPoint(novaRow.def, novaRow.range);
  PRIEST_NOVAS.push({
    pl: followedAlly,
    x: center.x,
    z: center.z,
    t: novaRow.warning * TS,
    warn: true,
    seq: [NOVA_SILENCE],
    ow: P,
  });
}

// --- Bots ---
// Support play: shields the most hurt, saves novas for fights or wounded allies, throws the orb in range.
// me = the bot, target = its enemy (or null), targetDistance = distance to it.
function priestBot(me, target, targetDistance) {
  const isReady = (skillIndex) =>
    me.up[skillIndex] && !(me.cd[skillIndex] > 0) && !me.chg && me.mp >= mcost(me.w, skillIndex, me.up[skillIndex]);
  // Casts skill skillIndex aimed at point aimPosition, then restores the cursor.
  const castSkillAt = (aimPosition, skillIndex) => {
    const savedCursor = CUR.clone();
    CUR.copy(aimPosition);
    skill(skillIndex);
    CUR.copy(savedCursor);
  };
  const mostHurtAlly = PL.filter((pl) => !pl.down && !pl.gone && ally(pl, me) && dist(pl.p, me.p) < 14).sort(
    (a, b) => a.hp / a.max - b.hp / b.max
  )[0];
  // The empowerment is short-lived: spend it first, on a shield for a hurt ally or else on the orb.
  if (me.prEmpT > 0 && isReady(1) && mostHurtAlly && mostHurtAlly.hp < mostHurtAlly.max * 0.75) {
    castSkillAt(mostHurtAlly.p, 1);
    if (me.chg) {
      me.chg.tg = mostHurtAlly;
    }
    return;
  }
  if (me.prEmpT > 0 && isReady(0) && target && targetDistance < nv(PRIEST.orb, 0, me).range - 1) {
    const targetPosition = posE(target);
    if (targetPosition) {
      castSkillAt(targetPosition, 0);
      return;
    }
  }
  if (isReady(1) && mostHurtAlly && (mostHurtAlly.hp < mostHurtAlly.max * 0.75 || (target && targetDistance < 9))) {
    castSkillAt(mostHurtAlly.p, 1);
    if (me.chg) {
      me.chg.tg = mostHurtAlly;
    }
    return;
  }
  if (isReady(2)) {
    if (mostHurtAlly && mostHurtAlly.hp < mostHurtAlly.max * 0.5) {
      castSkillAt(mostHurtAlly.p, 2);
      return;
    }
    if (target && targetDistance < nv(PRIEST.nova, 2, me).range) {
      castSkillAt(posE(target) || me.p, 2);
      return;
    }
  }
  if (isReady(0) && target && targetDistance < nv(PRIEST.orb, 0, me).range - 1) {
    const targetPosition = posE(target);
    if (targetPosition) {
      castSkillAt(targetPosition, 0);
    }
  }
}

// --- Timers ---
// Per target, per frame (enemyStep / arenaTick).
function priestStatus(e, dt) {
  if (e.prSlow > 0) {
    e.prSlow -= dt;
  }
  if (e.consT > 0) {
    e.consT -= dt;
  }
  if (e.pvp) {
    if (e._sil > 0) {
      e._sil = Math.max(0, e._sil - dt);
    }
  } else if (e.sil > 0) {
    e.sil -= dt;
  }
}
// Clears every priest field of player pl (end of fight).
function priestEnd(pl) {
  pl.prShBy = null;
  pl.prRegBy = null;
  pl.prShEmp = 0;
  pl.prRegT = 0;
  pl.prRegHp = 0;
  pl.prRegMp = 0;
  pl.prSh = 0;
  pl.prShT = 0;
  pl.prCN = 0;
  pl.prCK = 0;
  pl.prCT = 0;
  pl.prMp = 0;
  pl.prSilD = 0;
  pl.prHitT = 0;
  pl.prEmpT = 0;
  pl.prEmpN = 0;
  pl.prHitE = null;
}
// Per frame for the acting player (updPlayer).
function priestPlayerTick(dt) {
  // Mirrored on the player for its own buff list (guests have no arena proxy).
  P.prSilD = P.pvpE ? P.pvpE._sil || 0 : 0;
  if (P.prShT > 0) {
    P.prShT -= dt;
    if (P.prShT <= 0) {
      P.prSh = 0;
      P.prShT = 0;
      P.prShEmp = 0;
    }
  }
  priestRegenTick(dt);
  if (P.prCT > 0) {
    P.prCT -= dt;
    if (P.prCT <= 0) {
      P.prCT = 0;
      P.prCN = 0;
      P.prCK = 0;
      P.prMp = 0;
    }
  }
  if (P.prHitT > 0) {
    P.prHitT -= dt;
  }
  if (P.prEmpT > 0) {
    P.prEmpT -= dt;
    if (P.prEmpT <= 0) {
      P.prEmpT = 0;
      P.prEmpN = 0;
    }
  }
}
// Arena reset: removes every orb, nova and visual.
function priestReset() {
  for (const orb of PRB) {
    S.remove(orb.m);
  }
  for (const orb of PRH) {
    S.remove(orb.m);
  }
  PRB.length = 0;
  PRH.length = 0;
  PRIEST_NOVAS.length = 0;
  for (const [pl, playerFx] of PRIEST_PLAYER_FX) {
    priestDropFx(playerFx, pl);
  }
  PRIEST_PLAYER_FX.clear();
  for (const markMesh of PRIEST_MARKS.values()) {
    S.remove(markMesh);
  }
  PRIEST_MARKS.clear();
}

// --- Texts: every number comes from the same helpers and tables the code uses ---
const prDec = (value) => String(+value.toFixed(2)).replace('.', I18N.dec);
const prPct = (fraction) => prDec(100 * fraction);
// Holy Orb tooltip.
function priestOrbText() {
  const orbRow = nv(PRIEST.orb, 0);
  const novaRow = nv(PRIEST.nova, 2);
  const skillMult = skillDmgMult();
  return tl('skill.priest_orb_desc', [
    rt(PRIEST.charge.max),
    prPct(PRIEST.charge.vel),
    orbRow.range,
    orbRow.bounces,
    orbRow.bounceRadius,
    nr(priestOrbDmg(0)),
    apTxt(orbRow.ap * skillMult),
    nr(priestOrbDmg(1)),
    apTxt(orbRow.apMax * skillMult),
    nr(priestBounceDmg(0)),
    nr(priestBounceDmg(1)),
    apTxt(orbRow.apBounce * skillMult),
    prDec(novaRow.radius),
    nr(priestHeal()),
    supportTxt(novaRow.apHeal * skillMult, 's2'),
    nr(priestNovaDmg()),
    apTxt(novaRow.apDamage * skillMult),
  ]);
}
// Power Shield tooltip.
function priestShieldText() {
  const shieldRow = nv(PRIEST.shield, 1);
  const novaRow = nv(PRIEST.nova, 2);
  const smallRow = novaRow.small;
  const healMult = skillDmgMult();
  const empowerRow = priestEmpShield();
  return tl('skill.priest_shield_desc', [
    rt(PRIEST.charge.max),
    prPct(PRIEST.charge.vel),
    rt(shieldRow.dur),
    nr(priestShieldVal(0)),
    supportTxt(shieldRow.ap * healMult, 's1'),
    nr(priestShieldVal(1)),
    supportTxt(shieldRow.apMax * healMult, 's1'),
    prDec(smallRow.radius),
    nr(priestSmallHeal()),
    supportTxt(smallRow.apHeal * healMult, 's2'),
    nr(priestNovaDmg()),
    apTxt(novaRow.apDamage * skillDmgMult()),
    prPct(shieldRow.brokeCdCut),
    nr(priestEmpShieldBonus()),
    supportTxt(empowerRow.ap * healMult, 's2'),
    prDec(empowerRow.radius),
    rt(empowerRow.fear),
    prPct(1 - empowerRow.fearVel),
    prPct(priestEmpHpShare()),
    prPct(empowerRow.mpRegen),
    prDec(empowerRow.regenDur),
  ]);
}
// Holy Novas tooltip.
function priestNovaText() {
  const novaRow = nv(PRIEST.nova, 2);
  const smallRow = novaRow.small;
  const empowerRow = novaRow.empower;
  const healMult = skillDmgMult();
  return tl('skill.priest_nova_desc', [
    novaRow.range,
    prDec(novaRow.radius),
    prDec(novaRow.every),
    prPct(priestSlowLost()),
    apPt(novaRow.apSlow),
    prPct(novaRow.slowMax),
    rt(novaRow.slowDur),
    rt(novaRow.silence),
    nr(priestHeal()),
    supportTxt(novaRow.apHeal * healMult, 's2'),
    smallRow.count,
    prDec(smallRow.radius),
    nr(priestSmallHeal()),
    supportTxt(smallRow.apHeal * healMult, 's2'),
    nr(priestNovaDmg()),
    apTxt(novaRow.apDamage * skillDmgMult()),
    rt(novaRow.warning),
    rt(empowerRow.dur),
    prPct(priestEmpPct()),
    nr(priestEmpFlat()),
    apTxt(empowerRow.ap * skillDmgMult(), 's0'),
    prPct(empowerRow.speed - 1),
    prPct(empowerRow.size - 1),
  ]);
}
// Consecrate passive tooltip.
function priestPassiveText() {
  const passiveRow = PRIEST.passive;
  const stacks = P.prCT > 0 ? P.prCN : 0;
  return tl('passive.priest_consecrate_desc', [
    rt(passiveRow.mark),
    prPct(passiveRow.speed),
    prPct(passiveRow.speedLv),
    prPct(priestStackK()),
    passiveRow.max,
    rt(passiveRow.dur),
    prPct(passiveRow.manaRegen),
    prPct(passiveRow.manaRegenLv),
    prPct(priestManaK()),
    prPct(stacks * (P.prCK || 0)),
    prPct(passiveRow.weaken),
  ]);
}
// Basic attack tooltip.
function priestBasicText() {
  const basicRow = PRIEST.basic;
  return tl('levelup.priest_basic', [
    nr(atkDmg() * basicRow.dm),
    basicRow.range,
    prDec(basicRow.mp * 100),
    rt(basicRow.window),
    prPct(basicRow.slow),
    rt(basicRow.slowDur),
  ]);
}

// --- Visuals (host and guests) ---
// Translucent unlit material of colour color and opacity opacity (cached).
const prMat = (color, opacity) =>
  memo(
    'priest' + color + '_' + opacity,
    () => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false })
  );
// Basic orb: white core in a golden shell. The Holy Orb is thicker and carries two spinning halos.
function priestMesh(kind, x, y, z) {
  const group = new THREE.Group();
  const isEmpowered = kind == PR_EMP_ORB;
  const isHolyOrb = isEmpowered || kind == PR_ORB;
  const orbRadius = isHolyOrb ? PRIEST.orb.radius * 0.62 : PRIEST.basic.radius * 0.75;
  let shellOpacity = 0.45;
  if (isEmpowered) {
    shellOpacity = 0.7;
  } else if (isHolyOrb) {
    shellOpacity = 0.55;
  }
  group.add(
    mesh(geo('Sphere', orbRadius * 0.62, 10, 8), 0, 0, 0, 0, prMat(isEmpowered ? PRIEST_VIOLET_LIGHT : PRIEST_WHITE, 1)),
    mesh(geo('Sphere', orbRadius, 12, 9), 0, 0, 0, 0, prMat(isEmpowered ? PRIEST_VIOLET : PRIEST_YELLOW, shellOpacity))
  );
  if (isEmpowered) {
    group.scale.setScalar(PRIEST.nova.empower.size);
  }
  if (isHolyOrb) {
    const halos = [
      [PI / 2, 0, isEmpowered ? PRIEST_VIOLET_DARK : PRIEST_GOLD],
      [0.6, 0.9, isEmpowered ? PRIEST_VIOLET_LIGHT : PRIEST_WHITE],
    ];
    for (const [rotationX, rotationZ, haloColor] of halos) {
      const halo = mesh(geo('Torus', orbRadius * 1.35, 0.055, 5, 22), 0, 0, 0, 0, prMat(haloColor, 0.8));
      halo.rotation.set(rotationX, 0, rotationZ);
      group.add(halo);
    }
  }
  group.position.set(x, y, z);
  return group;
}
// Per-player snapshot bits: charge progress (0-6), which skill charges (7), shield (8), Consecrate stacks (9-11),
// silenced (12), empowerment ready or charging (13), empowered shield (14).
const PR_SNAP_SIL = 4096;
const PR_SNAP_EMP = 8192;
const PR_SNAP_ESH = 16384;
// Packs the visible priest state of player pl into the snapshot bits above.
const priestSnap = (pl) => {
  let bits = 0;
  if (pl.w == PRIEST_WEAPON && pl.chg) {
    bits += 1 + Math.floor(99 * chargeK(pl));
    if (pl.chg.slot) {
      bits += 128;
    }
  }
  if (pl.prSh > 0) {
    bits += 256;
  }
  bits += 512 * Math.min(7, pl.prCT > 0 ? pl.prCN : 0);
  if (silenced(pl)) {
    bits += PR_SNAP_SIL;
  }
  if (priestEmpowered(pl)) {
    bits += PR_SNAP_EMP;
  }
  if (pl.prSh > 0 && pl.prShEmp) {
    bits += PR_SNAP_ESH;
  }
  return bits;
};
// Snapshot bits of player pl (guests read what the host sent).
const priestSt = (pl) => {
  if (NET.role == 'guest') {
    return pl.prSt | 0;
  }
  return priestSnap(pl);
};
// Aim preview of the charge in progress, local only. An empowered shield previews the area of its fear nova.
const priestEmpKey = (pl) => !!(priestSt(pl) & PR_SNAP_EMP);
const priestView = {
  own: true,
  key: priestEmpKey,
  // Builds the preview objects: a ring on the shield ally, or the orb line.
  make: (pl, foe, isEmpowered = priestEmpKey(pl)) => {
    const isShieldCharge = pl.chgSlot == 1 || (pl.chg && pl.chg.slot == 1);
    if (isShieldCharge) {
      const ringRadius = isEmpowered ? priestEmpShield(pl).radius : 1;
      const ringColor = isEmpowered ? PRIEST_VIOLET : PRIEST_YELLOW;
      return [marker(0, 0, ringRadius, 0.12, ringColor, 0.9, isEmpowered ? 0.15 : 0.25)];
    }
    return [lInd(pl.p, 0, 1, 1, isEmpowered ? PRIEST_VIOLET : PRIEST_YELLOW, 0.2)];
  },
  // Positions the preview each frame; chargeProgress goes 0..1.
  update: ([previewMesh], pl, chargeProgress) => {
    const isEmpowered = priestEmpKey(pl);
    const position = pl.p;
    const chargingShield = pl.chg ? pl.chg.slot : pl.chgSlot;
    if (chargingShield) {
      const allyTarget = withP(pl, allyAim);
      previewMesh.position.set(allyTarget.p.x, 0.11, allyTarget.p.z);
      previewMesh.scale.setScalar(isEmpowered ? 1 : 1 + 0.6 * chargeProgress);
    } else {
      const orbRow = nv(PRIEST.orb, 0, pl);
      const aimAngle = cursorAim() ? Math.atan2(CUR.x - position.x, CUR.z - position.z) : pl.g.rotation.y;
      previewMesh.position.set(position.x, 0.1, position.z);
      previewMesh.rotation.y = aimAngle;
      previewMesh.scale.set(orbRow.radius * 2 * (isEmpowered ? PRIEST.nova.empower.size : 1), 1, orbRow.range);
      previewMesh.children[0].material.opacity = 0.15 + 0.35 * chargeProgress;
    }
  },
};
for (const [kind, slot] of [
  ['priest_orb', 0],
  ['priest_shield', 1],
]) {
  defCharge(kind, {
    w: PRIEST_WEAPON, // weapon index
    slot, // skill slot
    time: () => PRIEST.charge.max, // seconds to full charge
    vel: () => PRIEST.charge.vel, // move-speed multiplier while charging
    hold: 0.2, // seconds the character keeps facing the aim
    start: priestChargeStart(slot), // extra charge state
    tick: priestChargeTick, // per-frame update
    release: priestRelease, // the skill itself
    dashCancel: true, // dashing cuts it
    view: priestView, // aim preview
  });
}
// Particle rolls per frame of the shield bubble, and particles per second of each roll.
const PR_BUBBLE_ROLLS = 10;
const PR_BUBBLE_RATE = 25;
// Power Shield bubble: white and gold; the empowered one is dark violet with green (heal), red (health), blue (mana) rings.
function priestBubble(isEmpowered) {
  const group = new THREE.Group();
  group.add(
    mesh(
      geo('Sphere', 1.25, 18, 14),
      0,
      0,
      1.1,
      0,
      prMat(isEmpowered ? PRIEST_VIOLET_DARK : PRIEST_YELLOW, isEmpowered ? 0.36 : 0.16)
    ),
    mesh(
      geo('Sphere', 1.18, 18, 14),
      0,
      0,
      1.1,
      0,
      prMat(isEmpowered ? 0x1c0630 : PRIEST_WHITE, isEmpowered ? 0.22 : 0.09)
    )
  );
  const rings = new THREE.Group();
  rings.position.y = 1.1;
  const ringSpecs = [
    [PI / 2, 0, isEmpowered ? PRIEST_REGEN_GREEN : PRIEST_YELLOW],
    [0.35, 0.5, isEmpowered ? PRIEST_REGEN_RED : PRIEST_WHITE],
    [-0.4, -0.6, isEmpowered ? PRIEST_REGEN_BLUE : PRIEST_GOLD],
    [1.05, -0.25, isEmpowered ? PRIEST_REGEN_GREEN : PRIEST_YELLOW],
    [-1.1, 0.35, isEmpowered ? PRIEST_REGEN_RED : PRIEST_WHITE],
    [0.2, 1.2, isEmpowered ? PRIEST_REGEN_BLUE : PRIEST_GOLD],
  ];
  for (const [rotationX, rotationZ, ringColor] of ringSpecs) {
    const ring = mesh(geo('Torus', 1.26, 0.028, 5, 40), 0, 0, 0, 0, prMat(ringColor, 0.65));
    ring.rotation.set(rotationX, 0, rotationZ);
    rings.add(ring);
  }
  group.add(
    rings,
    flat(geo('Ring', 1.05, 1.3, 36), fx(isEmpowered ? PRIEST_VIOLET : PRIEST_YELLOW, 0.8, { depthWrite: false }), 0, 0.12, 0)
  );
  group.userData.rings = rings;
  S.add(group);
  return group;
}
// Removes the visuals in playerFx and resets the dye of player pl.
function priestDropFx(playerFx, pl) {
  playerFx.dye = 0;
  priestDyeSet(pl, playerFx.dye);
  if (playerFx.bubble) {
    kill(playerFx.bubble);
  }
  if (playerFx.charge) {
    kill(playerFx.charge);
  }
  playerFx.bubble = null;
  playerFx.charge = null;
}
// Per-frame visuals of player pl: shield bubble, dye and aura, charge light, Consecrate motes, staff sparks.
function priestPlayerFx(pl, dt) {
  let playerFx = PRIEST_PLAYER_FX.get(pl);
  if (!playerFx) {
    playerFx = {};
    PRIEST_PLAYER_FX.set(pl, playerFx);
  }
  const snapshot = priestSt(pl);
  const position = pl.p;
  const seconds = T / TS;
  const isHidden = pl.down || pl.gone || stlHidden(pl);
  const chargeBits = isHidden ? 0 : snapshot & 127;
  const hasEmpoweredShield = !!(snapshot & PR_SNAP_ESH);
  if (playerFx.bubble && playerFx.bubbleEmp != hasEmpoweredShield) {
    kill(playerFx.bubble);
    playerFx.bubble = null;
  }
  if (!isHidden && snapshot & 256) {
    if (!playerFx.bubble) {
      playerFx.bubbleEmp = hasEmpoweredShield;
      playerFx.bubble = priestBubble(hasEmpoweredShield);
    }
    const bubble = playerFx.bubble;
    bubble.position.set(position.x, 0, position.z);
    bubble.userData.rings.rotation.y = seconds * 1.8;
    bubble.scale.setScalar(1 + 0.03 * Math.sin(seconds * 5));
    // Several independent rolls, so the particle density holds even at low frame rates.
    for (let roll = 0; roll < PR_BUBBLE_ROLLS; roll++) {
      if (often(PR_BUBBLE_RATE, dt)) {
        const angle = rnd(0, PI * 2);
        const radius = rnd(0.3, 1.2);
        const glowX = position.x + Math.cos(angle) * radius;
        const glowY = rnd(0.1, 1.4);
        const glowZ = position.z + Math.sin(angle) * radius;
        let glowColor;
        if (hasEmpoweredShield) {
          glowColor = [PRIEST_REGEN_GREEN, PRIEST_REGEN_RED, PRIEST_REGEN_BLUE, PRIEST_VIOLET][(Math.random() * 4) | 0];
        } else {
          glowColor = Math.random() < 0.5 ? PRIEST_WHITE : PRIEST_YELLOW;
        }
        glow(glowX, glowY, glowZ, glowColor, { vy: rnd(1.4, 2.8), size: rnd(0.16, 0.3), life: rnd(0.6, 1) });
      }
    }
  } else if (playerFx.bubble) {
    kill(playerFx.bubble);
    playerFx.bubble = null;
    if (!isHidden) {
      const burstColor = playerFx.bubbleEmp ? PRIEST_VIOLET : PRIEST_YELLOW;
      burst(position, burstColor, 10);
      decal('wave', position.x, position.z, 1.7, burstColor, { from: 0.5, life: 0.35, alpha: 0.7 });
    }
  }
  // Empowerment: clothes and eyes fade to violet fast and back slowly, with a violet aura of the same strength.
  const isEmpowerOn = !!(snapshot & PR_SNAP_EMP);
  if (pl.down || pl.gone) {
    playerFx.dye = 0;
  } else if (isEmpowerOn) {
    playerFx.dye = Math.min(1, (playerFx.dye || 0) + dt / PR_DYE_IN);
  } else {
    playerFx.dye = Math.max(0, (playerFx.dye || 0) - dt / PR_DYE_OUT);
  }
  priestDyeSet(pl, playerFx.dye);
  if (playerFx.dye > 0 && !isHidden) {
    priestAura(position, playerFx.dye, dt, seconds);
  }
  // Light gathering over the staff while charging.
  if (playerFx.charge && playerFx.chargeEmp != isEmpowerOn) {
    kill(playerFx.charge);
    playerFx.charge = null;
  }
  if (chargeBits) {
    const chargeProgress = (chargeBits - 1) / 99;
    if (!playerFx.charge) {
      playerFx.chargeEmp = isEmpowerOn;
      playerFx.charge = priestMesh(isEmpowerOn ? PR_EMP_ORB : PR_ORB, 0, 0, 0);
      S.add(playerFx.charge);
    }
    const chargeLight = playerFx.charge;
    chargeLight.position.set(position.x, 3.1, position.z);
    chargeLight.scale.setScalar((0.25 + 0.75 * chargeProgress) * (isEmpowerOn ? PRIEST.nova.empower.size : 1));
    chargeLight.rotation.y = seconds * 6;
    if (often(20 + 30 * chargeProgress, dt)) {
      const angle = rnd(0, PI * 2);
      const radius = rnd(1, 1.8);
      const life = 0.3;
      const glowX = position.x + Math.cos(angle) * radius;
      const glowY = rnd(1.5, 3.5);
      const glowZ = position.z + Math.sin(angle) * radius;
      let glowColor;
      if (Math.random() < 0.5) {
        glowColor = isEmpowerOn ? PRIEST_VIOLET_LIGHT : PRIEST_WHITE;
      } else {
        glowColor = isEmpowerOn ? PRIEST_VIOLET : PRIEST_YELLOW;
      }
      glow(glowX, glowY, glowZ, glowColor, {
        vx: (-Math.cos(angle) * radius) / life,
        vz: (-Math.sin(angle) * radius) / life,
        size: 0.2,
        life,
      });
    }
  } else if (playerFx.charge) {
    kill(playerFx.charge);
    playerFx.charge = null;
  }
  if (isHidden) {
    return;
  }
  const consecrateStacks = (snapshot >> 9) & 7;
  if (consecrateStacks && often(5 * consecrateStacks, dt)) {
    glow(
      position.x + rnd(-0.5, 0.5),
      rnd(0.05, 0.5),
      position.z + rnd(-0.5, 0.5),
      Math.random() < 0.6 ? PRIEST_YELLOW : PRIEST_WHITE,
      { vy: 0.9, size: 0.22, life: 0.45 }
    );
  }
  if (pl.w == PRIEST_WEAPON && often(5, dt)) {
    const facingAngle = pl.g.rotation.y;
    const glowX = position.x + Math.sin(facingAngle) * 1.1 - Math.cos(facingAngle) * 0.7 + rnd(-0.2, 0.2);
    const glowY = 1.9 + rnd(-0.3, 0.4);
    const glowZ = position.z + Math.cos(facingAngle) * 1.1 + Math.sin(facingAngle) * 0.7 + rnd(-0.2, 0.2);
    let glowColor;
    if (Math.random() < (playerFx.dye || 0)) {
      glowColor = PRIEST_VIOLET;
    } else {
      glowColor = Math.random() < 0.6 ? PRIEST_WHITE : PRIEST_YELLOW;
    }
    glow(glowX, glowY, glowZ, glowColor, { vy: 0.7, size: 0.18, life: 0.5, alpha: 0.8 });
  }
}
// Seconds the violet takes to cover the priest and to fade away.
const PR_DYE_IN = 0.2;
const PR_DYE_OUT = 0.8;
// Violet aura around an empowered priest at position, strength strength (0..1).
function priestAura(position, strength, dt, seconds) {
  glow(position.x, 0.2, position.z, PRIEST_VIOLET_DARK, {
    size: 3.2 + 0.25 * Math.sin(seconds * 7),
    life: 0.1,
    alpha: 0.5 * strength,
    grow: 0,
  });
  glow(position.x, 1.3, position.z, PRIEST_VIOLET, { size: 2.6, life: 0.1, alpha: 0.16 * strength, grow: 0 });
  if (often(30 * strength, dt)) {
    const angle = rnd(0, PI * 2);
    const radius = rnd(0.45, 1.05);
    glow(
      position.x + Math.cos(angle) * radius,
      rnd(0.1, 1.6),
      position.z + Math.sin(angle) * radius,
      Math.random() < 0.7 ? PRIEST_VIOLET : PRIEST_VIOLET_LIGHT,
      { vy: rnd(1, 2.4), size: rnd(0.22, 0.45), life: rnd(0.45, 0.8), alpha: 0.9 * strength }
    );
  }
}
// Marks over enemies: a golden halo on the ground and a haloed cross overhead (consecrated), two orbiting circles of
// which one is lit (one basic hit landed, see priestCharged) and a crossed violet ring overhead (silenced).
const prMark = (build) => {
  const group = new THREE.Group();
  build(group);
  return group;
};
const PR_HALO = prMark((group) => {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.72, 0.86, 28),
    new THREE.MeshBasicMaterial({ color: PRIEST_YELLOW, transparent: true, opacity: 0.8, depthWrite: false, side: 2 })
  );
  ring.rotation.x = -PI / 2;
  ring.position.y = 0.14;
  group.add(ring);
});
const PR_SIGIL = prMark((group) => {
  const goldMaterial = new THREE.MeshBasicMaterial({
    color: PRIEST_GOLD,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const paleMaterial = new THREE.MeshBasicMaterial({
    color: PRIEST_WHITE,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const verticalBar = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.92, 0.12), goldMaterial);
  const horizontalBar = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.17, 0.12), goldMaterial);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), paleMaterial);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.045, 5, 28), paleMaterial);
  horizontalBar.position.y = 0.17;
  core.position.y = 0.17;
  halo.position.y = 0.17;
  core.position.z = 0.05;
  group.add(verticalBar, horizontalBar, core, halo);
});
// Height of the consecrate sigil and of the charge circles: above the head of a monster or of an orc.
const prSigilY = (e) => {
  if (e.t) {
    return 2.4 * e.t.s + 1.9;
  }
  return 4.5;
};
const prChargeY = (e) => {
  if (e.t) {
    return 2.4 * e.t.s + 0.9;
  }
  return 2.9;
};
// The sigil bobs facing the camera, with a soft glow and motes of light rising along the body.
function prSigilFx(e, key, position, dt) {
  let sigil = PRIEST_MARKS.get(key);
  if (!sigil) {
    sigil = PR_SIGIL.clone();
    S.add(sigil);
    PRIEST_MARKS.set(key, sigil);
  }
  const seconds = T / TS;
  const sigilY = prSigilY(e);
  sigil.position.set(position.x, sigilY + Math.sin(seconds * 3) * 0.1, position.z);
  sigil.rotation.y = Math.atan2(off.x, off.z);
  sigil.scale.setScalar(1 + 0.06 * Math.sin(seconds * 6));
  glow(position.x, sigil.position.y + 0.15, position.z, PRIEST_GOLD, { size: 1.2, life: 0.1, alpha: 0.12, grow: 0 });
  if (often(14, dt)) {
    const angle = rnd(0, PI * 2);
    const radius = rnd(0.4, 0.85);
    glow(
      position.x + Math.cos(angle) * radius,
      rnd(0.2, sigilY - 1.2),
      position.z + Math.sin(angle) * radius,
      Math.random() < 0.6 ? PRIEST_YELLOW : PRIEST_WHITE,
      { vy: rnd(1, 2), size: rnd(0.18, 0.32), life: rnd(0.45, 0.75) }
    );
  }
}
// Two circles orbiting the head: the lit one is the hit already landed, the dim one the hit still missing.
function prChargeFx(e, position) {
  const height = prChargeY(e);
  const orbitRadius = 0.7;
  const circleRadius = 0.26;
  const segmentCount = LOWFX ? 7 : 11;
  for (let circleIndex = 0; circleIndex < 2; circleIndex++) {
    const orbitAngle = (T / TS) * 2.4 + circleIndex * PI;
    const x = position.x + Math.cos(orbitAngle) * orbitRadius;
    const z = position.z + Math.sin(orbitAngle) * orbitRadius;
    const isLit = !circleIndex;
    for (let segment = 0; segment < segmentCount; segment++) {
      const segmentAngle = (segment / segmentCount) * PI * 2;
      glow(
        x + Math.cos(segmentAngle) * circleRadius,
        height + Math.sin(segmentAngle) * circleRadius,
        z,
        isLit ? PRIEST_YELLOW : 0xc8bc98,
        {
          size: isLit ? 0.2 : 0.16,
          alpha: isLit ? 0.95 : 0.75,
          life: 0.1,
          grow: 0,
        }
      );
    }
    if (isLit) {
      glow(x, height, z, PRIEST_WHITE, { size: 0.46, alpha: 0.9, life: 0.1, grow: 0 });
      glow(x, height, z, PRIEST_GOLD, { size: 0.9, alpha: 0.4, life: 0.1, grow: 0 });
    }
  }
}
const PR_MUTE = prMark((group) => {
  const material = new THREE.MeshBasicMaterial({
    color: PRIEST_PURPLE,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.07, 5, 22), material);
  const slash = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.1, 0.1), material);
  ring.position.y = 3.4;
  slash.position.y = 3.4;
  slash.rotation.z = PI / 4;
  group.add(ring, slash);
});
// Per-frame visuals: every player's effects, marks over enemies and the trail of light of the Holy Orb.
function priestFxTick(dtGame) {
  const dt = dtGame / TS;
  const seenKeys = new Set();
  const isGuest = NET.role == 'guest';
  for (const pl of PL) {
    priestPlayerFx(pl, dt);
  }
  for (const [pl, playerFx] of PRIEST_PLAYER_FX) {
    if (!PL.includes(pl)) {
      priestDropFx(playerFx, pl);
      PRIEST_PLAYER_FX.delete(pl);
    }
  }
  // Shows (creating if needed) the mark meshMold under markKey at position.
  const showMark = (meshMold, markKey, position) => {
    let markMesh = PRIEST_MARKS.get(markKey);
    if (!markMesh) {
      markMesh = meshMold.clone();
      S.add(markMesh);
      PRIEST_MARKS.set(markKey, markMesh);
    }
    seenKeys.add(markKey);
    markMesh.position.set(position.x, 0, position.z);
    if (cam) {
      markMesh.rotation.y = meshMold === PR_MUTE ? cam.rotation.y : 0;
    }
  };
  // Shows the marks that the status bits statusBits give to target e at position.
  const showMarks = (e, statusBits, position) => {
    let keys = e.prKeys;
    if (!keys) {
      keys = e.prKeys = { c: {}, s: {}, g: {} };
    }
    if (statusBits & PR_CONS_BIT) {
      showMark(PR_HALO, keys.c, position);
      prSigilFx(e, keys.g, position, dt);
      seenKeys.add(keys.g);
    }
    if (statusBits & PR_CHARGE_BIT) {
      prChargeFx(e, position);
    }
    if (statusBits & PR_SIL_BIT) {
      showMark(PR_MUTE, keys.s, position);
      if (often(6, dt)) {
        glow(position.x + rnd(-0.4, 0.4), rnd(2.4, 3.2), position.z + rnd(-0.4, 0.4), PRIEST_PURPLE, {
          vy: 0.5,
          size: 0.22,
          life: 0.4,
        });
      }
    }
  };
  for (const pl of PL) {
    if (pl.down || pl.gone || stlHidden(pl)) {
      continue;
    }
    let statusBits = 0;
    if (isGuest) {
      statusBits = (pl.wlkE | 0) << 10;
    } else if (pl.pvpE) {
      statusBits = enemyBits(pl.pvpE);
    }
    showMarks(pl, statusBits, pl.p);
  }
  for (const e of E) {
    if (!e.dead && !e.pvp && e.g.visible) {
      showMarks(e, isGuest ? e.vst | 0 : enemyBits(e), e.g.position);
    }
  }
  for (const [markKey, markMesh] of PRIEST_MARKS) {
    if (!seenKeys.has(markKey)) {
      S.remove(markMesh);
      PRIEST_MARKS.delete(markKey);
    }
  }
  // The Holy Orb throws balls of light all along its path.
  for (const [kind, orbMesh] of liveShots()) {
    if (kind != PR_ORB && kind != PR_EMP_ORB) {
      continue;
    }
    const isEmpowered = kind == PR_EMP_ORB;
    const position = orbMesh.position;
    orbMesh.children[2].rotation.z += dt * 9;
    orbMesh.children[3].rotation.x += dt * 7;
    for (let sparkCount = Math.floor(40 * dt + Math.random()); sparkCount > 0; sparkCount--) {
      const glowX = position.x + rnd(-0.4, 0.4);
      const glowY = position.y + rnd(-0.4, 0.4);
      const glowZ = position.z + rnd(-0.4, 0.4);
      let glowColor;
      if (Math.random() < 0.5) {
        glowColor = isEmpowered ? PRIEST_VIOLET_LIGHT : PRIEST_WHITE;
      } else {
        glowColor = isEmpowered ? PRIEST_VIOLET : PRIEST_YELLOW;
      }
      glow(glowX, glowY, glowZ, glowColor, {
        vx: rnd(-2.6, 2.6),
        vy: rnd(-0.5, 2.4),
        vz: rnd(-2.6, 2.6),
        grav: 3,
        size: rnd(0.18, 0.34),
        life: rnd(0.45, 0.8),
      });
    }
  }
}

// Effects replayed by guests (see V_ in fx/vfxplay.js).
// Bursts sparkCount sparks of colour color (every third one coreColor) inside the disc at (x, z) with radius radius.
const prSparks = (x, z, radius, color, sparkCount, coreColor = PRIEST_WHITE) => {
  for (let sparkIndex = 0; sparkIndex < sparkCount; sparkIndex++) {
    const angle = rnd(0, PI * 2);
    const distance = radius * Math.sqrt(Math.random());
    glow(
      x + Math.cos(angle) * distance,
      rnd(0.2, 1),
      z + Math.sin(angle) * distance,
      sparkIndex % 3 ? color : coreColor,
      { vy: rnd(1.4, 3.2), size: rnd(0.2, 0.4), life: rnd(0.5, 0.9) }
    );
  }
};
Object.assign(VX, {
  // orbKind: 0 basic orb, 1 Holy Orb, 2 empowered Holy Orb.
  prhit(x, z, orbKind) {
    const isEmpowered = orbKind == 2;
    const color = isEmpowered ? PRIEST_VIOLET : PRIEST_YELLOW;
    const coreColor = isEmpowered ? PRIEST_VIOLET_LIGHT : PRIEST_WHITE;
    const sizeScale = isEmpowered ? PRIEST.nova.empower.size : 1;
    glow(x, 1.3, z, color, { size: (orbKind ? 2.4 : 1) * sizeScale, life: 0.2 });
    glow(x, 1.3, z, coreColor, { size: (orbKind ? 1.1 : 0.5) * sizeScale, life: 0.12 });
    prSparks(x, z, orbKind ? sizeScale : 0.4, color, orbKind ? 16 : 5, coreColor);
    if (orbKind) {
      decal('wave', x, z, 1.8 * sizeScale, color, { from: 0.2, life: 0.35 });
      quake(x, z, 0.12);
    }
  },
  // isEmpowered: 1 empowered shield.
  prshield(casterIndex, targetIndex, isEmpowered) {
    const color = isEmpowered ? PRIEST_VIOLET : PRIEST_YELLOW;
    const coreColor = isEmpowered ? PRIEST_VIOLET_LIGHT : PRIEST_WHITE;
    onPl(targetIndex, (targetPosition) => {
      pillar(targetPosition.x, targetPosition.z, color, {
        r: 0.9,
        h: 4,
        life: 0.45,
        follow: targetPosition,
        alpha: 0.55,
      });
      decal('wave', targetPosition.x, targetPosition.z, 2, coreColor, {
        from: 0.2,
        life: 0.45,
        follow: targetPosition,
      });
      prSparks(targetPosition.x, targetPosition.z, 1, color, 18, coreColor);
      if (isEmpowered) {
        for (const regenColor of [PRIEST_REGEN_GREEN, PRIEST_REGEN_RED, PRIEST_REGEN_BLUE]) {
          prSparks(targetPosition.x, targetPosition.z, 1.2, regenColor, 8, regenColor);
        }
      }
    });
    if (casterIndex != targetIndex) {
      onPl(casterIndex, (casterPosition) =>
        onPl(targetIndex, (targetPosition) => {
          for (let pointIndex = 1; pointIndex < 14; pointIndex++) {
            const along = pointIndex / 14;
            glow(
              casterPosition.x + (targetPosition.x - casterPosition.x) * along,
              1.4 + Math.sin(PI * along),
              casterPosition.z + (targetPosition.z - casterPosition.z) * along,
              pointIndex % 2 ? color : coreColor,
              { size: 0.32, life: 0.2 + along * 0.2 }
            );
          }
        })
      );
    }
  },
  prbless(playerIndex) {
    onPl(playerIndex, (position) => {
      decal('rune', position.x, position.z, 1.7, PRIEST_YELLOW, { life: 0.7, spin: 6, follow: position, from: 0.3 });
      prSparks(position.x, position.z, 0.8, PRIEST_YELLOW, 10);
    });
  },
  // Holy Nova warning: edge at full size plus a disc that reaches it on impact. followedIndex = followed player (-1 = none).
  prwarn(x, z, radius, kind, followedIndex, duration) {
    const color = PRIEST_NOVA_COLORS[kind];
    const followedPlayer = PL[followedIndex];
    const edge = marker(x, z, radius, 0.14, color, 0.9, 0.1);
    const disc = flat(geo('Circle', 1, 36), fx(color, 0.22), x, 0.12, z);
    const followPlayer = (object) => {
      if (followedPlayer) {
        object.position.x = followedPlayer.p.x;
        object.position.z = followedPlayer.p.z;
      }
    };
    vobj(edge, duration, () => followPlayer(edge));
    vobj(disc, duration, (unused, progress) => {
      followPlayer(disc);
      disc.scale.setScalar(radius * Math.max(0.01, progress));
    });
  },
  // Holy Novas, mostly white: violet (silence), orange (slow), green (heals), deep violet (fear of the empowered shield).
  prnova(x, z, radius, kind) {
    const color = PRIEST_NOVA_COLORS[kind];
    const isSmall = kind == NOVA_SMALL;
    decal('wave', x, z, radius * 1.04, PRIEST_WHITE, { from: 0.12, life: 0.5, alpha: 0.95 });
    decal('wave', x, z, radius, color, { from: 0.08, life: 0.62, alpha: 0.85 });
    decal('glow', x, z, radius, color, { life: 0.45, from: 0.5, alpha: 0.3 });
    decal('rune', x, z, radius * 0.8, color, {
      life: 0.55,
      spin: kind == NOVA_SILENCE ? -5 : 5,
      alpha: 0.55,
      from: 0.3,
    });
    pillar(x, z, PRIEST_WHITE, { r: 0.8, h: isSmall ? 3 : 5, life: 0.4, alpha: 0.6 });
    prSparks(x, z, radius, color, isSmall ? 22 : 34);
    quake(x, z, isSmall ? 0.08 : 0.18);
  },
});
classHooks({ end: priestEnd, tick: priestTick, playerTick: priestPlayerTick, reset: priestReset });
defClass(PRIEST_WEAPON, { skill: priestSkill, pose: ['raise', 'raise', 'shout'] });
defDamage({ out: (A) => consDmg(A.pvpE), objects: true });
defSpeed(priestSpd);
defShield(numShield('prSh', { order: 2, color: '#fff2b0', broke: priestShieldBroke }));
defStatus({
  fields: { prSlow: 0, prSlowK: 1, consT: 0, _sil: 0 },
  holds: ['prSlow'],
  // Removes this class's harmful effects from a purged unit.
  purge: (target) => {
    target._sil = 0;
    target.consT = 0;
  },
  tick: priestStatus,
  slow: (e) => (e.prSlow > 0 ? e.prSlowK : null),
});
defClass(PRIEST_WEAPON, { attack: priestAttack, attackCost: () => priestCost() });
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(PRIEST_WEAPON, {
  tips: ({}) => [
    [tl('skill.holy_orb'), priestOrbText()],
    [tl('skill.power_shield'), priestShieldText()],
    [tl('skill.holy_novas'), priestNovaText()],
  ],
});
defClass(PRIEST_WEAPON, { basicTip: () => priestBasicText() });
// Damage type and scaling of each source, and the AP ratio of the caster basic attack.
defClass(PRIEST_WEAPON, { damageStyle: PRIEST_DAMAGE, basicAp: () => PRIEST.basic.ap });
defClass(PRIEST_WEAPON, { weaponName: 'levelup.priest_staff' });
defClass(PRIEST_WEAPON, { animSet: 'caster' }); // weapon family of the animation clips

// Aim preview: skills 1 and 2 charge on press (own preview, see charge.js; flags drive the touch drag); nova is a ground circle.
function priestAimSpec(skillIndex) {
  if (skillIndex === 0) {
    return { charge: 1, line: nv(PRIEST.orb, 0).range };
  }
  if (skillIndex === 1) {
    return { charge: 1, ally: 1 };
  }
  const nova = nv(PRIEST.nova, 2);
  return { def: nova.def, max: nova.range, r: nova.radius, snap: priestNovaAlly, c: 0xffe27a };
}

defClass(PRIEST_WEAPON, {
  mesh: 22,
  // Each priest gets its own dye materials (strength changes with the empowered state).
  onMake: priestDyeSetup,
  figureDone: (figure, options, leatherColor) => priestDyeMarks(figure, options, leatherColor),
  aim: priestAimSpec,
  bot: priestBot,
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
defClass(PRIEST_WEAPON, {
  passive: {
    ic: '✨',
    n: tl('passive.priest_consecrate'),
    d: () => priestPassiveText(),
    st: (p) => (p.prCT > 0 ? { v: '×' + p.prCN, f: p.prCT / (PRIEST.passive.dur * TS) } : null),
  },
});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(49, (buffList, formatSeconds) => {
  if (P.prSh > 0) {
    buffList.push({
      id: 'prsh',
      ic: '🫧',
      n: tl('skill.power_shield'),
      v: '' + nr(P.prSh),
      t: P.prShT,
      T: PRIEST.shield.dur * TS,
      c: P.prShEmp ? '#a050f0' : '#ffe27a',
      tip: tl('buff.priest_shield', [nr(P.prSh), formatSeconds(P.prShT)]),
    });
  }
  if (P.prRegT > 0) {
    buffList.push({
      id: 'prrg',
      ic: '💜',
      n: tl('buff.priest_regen_name'),
      v: '',
      t: P.prRegT,
      T: priestEmpShield().regenDur * TS,
      c: '#a050f0',
      tip: tl('buff.priest_regen', [prDec(P.prRegHp), prDec(P.prRegMp), formatSeconds(P.prRegT)]),
    });
  }
  if (P.prCT > 0) {
    buffList.push({
      id: 'prco',
      ic: '✨',
      n: tl('passive.priest_consecrate'),
      v: '+' + nr(P.prCN * P.prCK * 100) + '%',
      t: P.prCT,
      T: PRIEST.passive.dur * TS,
      c: '#ffd860',
      tip:
        tl('buff.priest_speed', [nr(P.prCN * P.prCK * 100), P.prCN, formatSeconds(P.prCT)]) +
        (P.prMp > 0 ? '<br>' + tl('buff.priest_mana', [nr(P.prMp * 100)]) : ''),
    });
  }
  if (P.prEmpT > 0) {
    const empowerRow = nv(PRIEST.nova, 2).empower;
    const shieldRow = empowerRow.shield;
    buffList.push({
      id: 'prem',
      ic: '🟣',
      n: tl('buff.priest_empower_name'),
      v: '×' + P.prEmpN,
      t: P.prEmpT,
      T: empowerRow.dur * TS,
      c: '#a050f0',
      tip: tl('buff.priest_empower', [
        P.prEmpN,
        prPct(P.prEmpN * priestEmpPct()),
        nr(P.prEmpN * priestEmpFlat()),
        prPct(empowerRow.speed - 1),
        prPct(empowerRow.size - 1),
        formatSeconds(P.prEmpT),
        nr(priestEmpShieldBonus()),
        prDec(shieldRow.radius),
        rt(shieldRow.fear),
        prPct(priestEmpHpShare()),
        prPct(shieldRow.mpRegen),
        prDec(shieldRow.regenDur),
      ]),
    });
  }
  if (P.prSilD > 0) {
    buffList.push({
      id: 'prsi',
      debuff: true,
      ic: '🔇',
      n: tl('buff.silenced_name'),
      v: '',
      t: P.prSilD,
      T: PRIEST.nova.silence[4] * TS,
      c: '#c09aff',
      tip: tl('buff.silenced', [formatSeconds(P.prSilD)]),
    });
  }
});
// Debuff icon: consecrated, dealing less damage.
defDebuff({
  id: 'consecrated',
  read: (proxy) => (proxy.consT > 0 ? [proxy.consT] : null),
  view: (values, formatSeconds, timeLeft) => ({
    ic: '✝️',
    n: tl('debuff.consecrated_name'),
    v: '−' + nr(PRIEST.passive.weaken * 100) + '%',
    c: '#ffe27a',
    tip: tl('debuff.consecrated', [nr(PRIEST.passive.weaken * 100), formatSeconds(timeLeft)]),
  }),
});
