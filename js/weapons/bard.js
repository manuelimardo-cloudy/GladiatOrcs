// Bard Guitar (weapon 16): 3-hit combo, Magic Song (skill keys become three songs), War Drums, Musical Leap.
// Times in seconds (x TS when used); BARD lists are values per skill level.
// Player state (br* fields); buffs live on the receiver: brSpd (dance), brBoost / brRes / brCalm (drums),
// brRed (leap damage reduction), brMpK (passive mana regen received), brPassT (walks through units),
// brSh / brShBy (song shield and its giver), brHot (healing song).
// Song aura (on the bard): brA kind (SONG_*), brAT time left, brAK strength (health per time unit or speed).
// brSpd, brHot and the song shield only last while the receiver stands inside the aura.
// Target state (monsters, arena proxies): slowBd/slowBdk (slow, speed kept), vulT/vulK (extra damage taken).
const BDW = []; // sound waves in flight (host/solo only)
const BDV = new Map(); // per-player visuals (everyone)
const BDE = new Map(); // vulnerability markers over enemies (everyone)
const BARDY = 0xffd84a; // yellow
const BARDG = 0x3f8a3a; // dark green
const BARDO = 0xd8a010; // dark gold
const BARDB = 0x8fdcff; // light blue
const BARDPK = 0xff8ac8; // pink
const BARDGR = 0xb8bcc4; // grey
const BARDOR = 0xff8a2a; // orange
const SONG_KEYS = ['war_song', 'healing_song', 'movement_dance']; // song label keys, in skill-key order
const BARD_VUL_BIT = 1 << 24; // snapshot bit: vulnerable
// Sound wave kinds, as in the snapshot.
const BARD_WAVE_THIN = 27; // basic thin wave
const BARD_WAVE_BIG = 28; // finale wave
const BARD_WAVE_WAR = 29; // war song wave
// Movement Dance palette (periwinkle violet and lilac).
const BARDDN = 0x9a82ff;
const BARDDN2 = 0xd89cff;
const SONG_HEAL = 1; // song kinds (0 = none)
const SONG_DANCE = 2;
const SONG_WAR = 3;
const SONG_COL = [0, 0x58ff8a, BARDDN, 0xff8a2a]; // main color per song kind
const SONG_COL2 = [0, 0xd8ffb0, BARDDN2, 0xffd84a]; // accent color per song kind

// --- Values shared by the code and the tooltips (acting player = P unless given) ---
const bardDmg = (base, ratio) => (base + scaleAdd(ratio, 's0')) * skillDmgMult();
// Song heals and shields: base plus their scaling stat, with the skill damage multiplier.
const bardSupport = (base, ratio) => (base + supportAdd(ratio, 's0')) * skillDmgMult();
const bardWarDmg = () => {
  const warRow = nv(BARD.war, 0);
  return bardDmg(warRow.damage, warRow.ap);
};
const bardHealTot = () => {
  const healRow = nv(BARD.heal, 0);
  return bardSupport(healRow.heal, healRow.ap);
};
const bardSongShield = () => {
  const healRow = nv(BARD.heal, 0);
  return bardSupport(healRow.shield, healRow.apShield);
};
const bardDanceK = () => {
  const danceRow = nv(BARD.dance, 0);
  return danceRow.speed + apAdd(danceRow.apSpeed);
};
const bardLeapRed = (leapRow = nv(BARD.leap, 2)) => Math.min(0.9, leapRow.reduction + apAdd(leapRow.apReduction));
// Health per second of one passive stack.
const bardStackRegen = (pl = P) => BARD.passive.regen + supportAdd(BARD.passive.apRegen, 'p', pl);
const bardStacks = (pl) => (pl.brPT > 0 ? pl.brPS | 0 : 0);
// Share added to mana regeneration by a number of passive stacks.
const bardStackMana = (n) => n * BARD.passive.manaRegen;
// Can aura effects pass from the bard to pl? (Both standing, same team.)
function isAuraAlly(pl, bard) {
  if (pl.down || pl.gone || pl.cube > 0) {
    return false;
  }
  if (bard.down || bard.gone) {
    return false;
  }
  return ally(pl, bard);
}
// Is pl inside the passive aura of this bard? (Only positions and teams, so host and guests agree.)
const inSonata = (pl, bd) =>
  isAuraAlly(pl, bd) && Math.hypot(pl.p.x - bd.p.x, pl.p.z - bd.p.z) <= BARD.passive.radius;
// Buffs read by the rest of the game.
const bardBoost = (pl) => (pl.brBoostT > 0 ? 1 + pl.brBoostK : 1);
const bardSpd = (pl) => (pl.brSpdT > 0 ? 1 + pl.brSpdK : 1) * (pl.brCalmT > 0 ? 1 + pl.brCalmK : 1);
const bardCut = (pl) => (pl.brRedT > 0 ? pl.brRedK : 0);
const bardVuln = (e) => (e.vulT > 0 ? 1 + e.vulK : 1);
// Speed kept by a slowed player once the drums' crowd control resistance is applied.
const bardResist = (pl, k) => (pl.brResT > 0 ? 1 - (1 - k) * (1 - pl.brResK) : k);
defSlowResist(bardResist);
// The drums' resistance also shortens stuns, roots, fears and silences.
defCcResist((pl) => (pl.brResT > 0 ? pl.brResK : 0));
// Untouchable and off the ground: the Windblade's leap and the Bard's.
const airborne = (pl) => !!(pl.wbj || pl.brj);
// Allies (the bard included) standing within radius of a point.
function bardAllies(x, z, radius) {
  return PL.filter((pl) => {
    if (pl.down || pl.gone || !ally(pl, P) || pl.cube > 0) {
      return false;
    }
    return Math.hypot(pl.p.x - x, pl.p.z - z) <= radius;
  });
}

// --- Song auras ---
// Balance row of a buffing song kind (heal or dance).
const songCfg = (songKind) => (songKind == SONG_HEAL ? BARD.heal : BARD.dance);
// Duration of a song kind in game time.
function songDur(songKind) {
  if (songKind == SONG_HEAL) {
    return BARD.heal.healDur * TS;
  }
  if (songKind == SONG_DANCE) {
    return BARD.dance.dur * TS;
  }
  return BARD.war.flare * TS;
}
// Is pl standing in the buffing aura of this bard? (Only positions and teams, so host and guests agree.)
const inSong = (pl, bd, songKind) =>
  isAuraAlly(pl, bd) && Math.hypot(pl.p.x - bd.p.x, pl.p.z - bd.p.z) <= songCfg(songKind).radius;
const songOn = (pl, bd, songKind) => bd.brA == songKind && bd.brAT > 0 && inSong(pl, bd, songKind);
// Starts a song aura on the acting bard with the given strength.
function songStart(songKind, power) {
  P.brA = songKind;
  P.brAT = songDur(songKind);
  P.brAK = power;
}

// Passive, Musical Sonata: each skill that takes effect adds a stack for the bard, plus one per other unit reached.
function bardStack(amount = 1) {
  if (P.w != 16 || amount <= 0) {
    return;
  }
  const passiveRow = BARD.passive;
  P.brPS = Math.min(passiveRow.max, bardStacks(P) + amount);
  P.brPT = passiveRow.dur * TS;
}

// Basic attack: advances the 3-hit combo (thin wave, drum cone, big slowing wave); the dance makes every hit a finale.
function bardAttack() {
  const comboRow = BARD.combo;
  let step;
  if (P.brDance > 0) {
    P.brDance--;
    step = 2;
  } else {
    if (!(P.brT > 0)) {
      P.brC = 0;
    }
    step = P.brC | 0;
    P.brC = (step + 1) % comboRow.dm.length;
    P.brT = comboRow.window * TS;
    if (step == 2) {
      P.atk += comboRow.cooldown * TS;
    }
  }
  if (step == 1) {
    const drumRow = BARD.drum;
    V_('bardcone', P.p.x, P.p.z, P.g.rotation.y, drumRow.arc, drumRow.radius);
    SFX.bardcone();
    arcHit(drumRow.arc, drumRow.radius, atkDmg() * comboRow.dm[1], 0.15, 0.8, null, true);
    return;
  }
  const isFinale = step == 2;
  const waveRow = isFinale ? BARD.finale : BARD.wave;
  const waveKind = isFinale ? BARD_WAVE_BIG : BARD_WAVE_THIN;
  bardShot(waveKind, waveRow, atkDmg() * comboRow.dm[step], {
    basic: true,
    pierce: isFinale,
    src: 'b',
    slow: isFinale ? waveRow.slow : 0,
    slowDur: isFinale ? waveRow.slowDur : 0,
  });
  if (isFinale) {
    SFX.bardfinale();
  } else {
    SFX.bardwave();
  }
}

// --- Sound waves (kinds as in the snapshot: BARD_WAVE_THIN, BARD_WAVE_BIG, BARD_WAVE_WAR) ---
// Half width of a wave kind (the war song row stores the full width).
function bardWaveHalfWidth(waveKind) {
  if (waveKind == BARD_WAVE_WAR) {
    return BARD.war.width / 2;
  }
  if (waveKind == BARD_WAVE_BIG) {
    return BARD.finale.width;
  }
  return BARD.wave.width;
}
// Three arc colours of a wave kind, outermost first.
function bardWaveColors(waveKind) {
  if (waveKind == BARD_WAVE_WAR) {
    return [BARDOR, BARDY, 0xfff2c0];
  }
  if (waveKind == BARD_WAVE_BIG) {
    return [BARDO, BARDG, BARDO];
  }
  return [0xfff2c0, BARDY, 0xffffff];
}
// Builds the 3D group of a sound wave of the given kind at (x, y, z).
function bardWaveMesh(waveKind, x, y, z) {
  const group = new THREE.Group();
  const isThin = waveKind == BARD_WAVE_THIN;
  const radius = bardWaveHalfWidth(waveKind);
  const colors = bardWaveColors(waveKind);
  const arcMaterial = (color, opacity) =>
    memo(
      'bwave' + color + '_' + opacity,
      () => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false })
    );
  colors.forEach((color, arcIndex) => {
    const arc = mesh(
      geo('Torus', radius * (1 - arcIndex * 0.2), isThin ? 0.05 : 0.1, 5, 18, PI),
      0,
      0,
      0,
      -arcIndex * (isThin ? 0.22 : 0.34),
      arcMaterial(color, 0.9 - arcIndex * 0.22)
    );
    arc.rotation.x = PI / 2;
    arc.scale.set(1, 0.6, 1);
    group.add(arc);
  });
  group.position.set(x, y, z);
  return group;
}
// Fires a wave of the given kind from the acting bard; waveRow is its balance row, extra overrides projectile fields.
function bardShot(waveKind, waveRow, damage, extra) {
  const facingAngle = P.g.rotation.y;
  const vel = waveRow.sp || waveRow.vel;
  const range = waveRow.range || waveRow.length;
  const mesh = bardWaveMesh(waveKind, P.p.x, 1.2, P.p.z);
  mesh.rotation.y = facingAngle;
  S.add(mesh);
  BDW.push({
    m: mesh,
    k: waveKind,
    v: V(Math.sin(facingAngle) * vel, 0, Math.cos(facingAngle) * vel),
    life: range / vel,
    d: damage,
    half: waveKind == BARD_WAVE_WAR ? waveRow.width / 2 : waveRow.width,
    h: new Set(),
    ow: P,
    ...extra,
  });
  V_('bardshot', pid(), facingAngle, waveKind);
}
// Slows a target to (1 - slow) speed for dur seconds; keeps the strongest slow while one is active.
function bardSlow(target, slow, dur) {
  if (target.dead || target.t.crate) {
    return;
  }
  target.slowBdk = target.slowBd > 0 ? Math.min(target.slowBdk, 1 - slow) : 1 - slow;
  target.slowBd = Math.max(target.slowBd || 0, dur * TS);
}
// Applies a wave hit (damage, passive stack, slow) to one target.
function bardWaveHit(wave, target) {
  const pos = target.g.position;
  V_('bardhit', pos.x, pos.z, wave.k);
  if (wave.basic) {
    basicHurt(target, wave.d * rnd(0.9, 1.1));
  } else {
    if (!target.t.crate) {
      bardStack();
    }
    hurt(target, wave.d);
  }
  if (wave.slow) {
    bardSlow(target, wave.slow, wave.slowDur);
  }
}
// Host/solo simulation of the waves.
function bardTick(dt) {
  for (let waveIndex = BDW.length - 1; waveIndex >= 0; waveIndex--) {
    const wave = BDW[waveIndex];
    withPS(wave.ow, wave.src, () => {
      const pos = wave.m.position;
      const stepTime = Math.min(dt, Math.max(0, wave.life));
      const subSteps = Math.max(1, Math.ceil((wave.v.length() * stepTime) / 0.4));
      let done = false;
      for (let subStep = 0; subStep < subSteps && !done; subStep++) {
        pos.addScaledVector(wave.v, stepTime / subSteps);
        done = inPillar(pos);
        for (const target of E) {
          if (done && !wave.pierce) {
            break;
          }
          if (target.dead || wave.h.has(target) || wlkDodged(target)) {
            continue;
          }
          const distance = Math.hypot(pos.x - target.g.position.x, pos.z - target.g.position.z);
          if (distance >= wave.half + target.cr) {
            continue;
          }
          wave.h.add(target);
          if (target.tot && wave.basic) {
            tmRun('b', null, () => bardWaveHit(wave, target));
          } else {
            bardWaveHit(wave, target);
          }
          if (!wave.pierce) {
            done = true;
          }
        }
      }
      wave.life -= dt;
      if (done || wave.life <= 0) {
        S.remove(wave.m);
        BDW.splice(waveIndex, 1);
      }
    });
  }
}

// Musical Leap and the buffing songs recharge it: cut a share of the cooldown left (true if any was left).
// cmx stays untouched so the skill icon shows the jump at once.
function bardLeapRecharge() {
  if (!(P.cd[2] > 0)) {
    return false;
  }
  P.cd[2] *= 1 - BARD.leap.songCdCut;
  return true;
}

// --- Skill 1: Magic Song. The first press arms the songs; the next skill key picks one. ---
// Arms the songs: the next skill key plays one of them.
function bardArm() {
  P.brSong = 1;
  P.cd[0] = 0;
  V_('bardarm', pid());
  pop(P.p, lk('float.choose_song'), '#ffd84a');
}
// Plays the song chosen by skill key songIndex (0 war, 1 healing, 2 dance) while the songs are armed.
function bardSong(songIndex) {
  const isPlayState = state == 'play' || state == 'rest' || state == 'shop';
  if (paused || !isPlayState || P.down || P.chan || P.brj || P.cube > 0) {
    return;
  }
  P.brSong = 0;
  P.cd[0] = P.cmx[0] = CDM[0] * cdm(0);
  aimCur(0.4);
  P.cast = { k: songIndex == 0 ? 'shout' : 'raise', t: 0.38, d: 0.38 };
  V_('cast', pid(), 16, songIndex);
  tmRun('s0', null, () => [bardWarSong, bardHealSong, bardDanceSong][songIndex]());
  if (songIndex != 0 && bardLeapRecharge()) {
    pop(P.p, lk('float.leap_recharged'), '#ffd84a');
  }
}
// War Song: a piercing damaging wave that also colours the bard's aura.
function bardWarSong() {
  const warRow = nv(BARD.war, 0);
  SFX.bardwar();
  bardStack();
  // Only colours around the bard, and never over a buffing aura that is still playing.
  if (!(P.brAT > 0 && P.brA != SONG_WAR)) {
    songStart(SONG_WAR, 0);
  }
  bardShot(BARD_WAVE_WAR, warRow, bardWarDmg(), {
    basic: false,
    pierce: true,
    src: 's0',
    slow: warRow.slow,
    slowDur: warRow.slowDur,
  });
}
// Healing Song: starts the healing aura and shields allies below the health threshold.
function bardHealSong() {
  const healRow = nv(BARD.heal, 0);
  const { x, z } = P.p;
  const shieldAmount = bardSongShield();
  songStart(SONG_HEAL, bardHealTot() / songDur(SONG_HEAL));
  V_('bardheal', x, z, healRow.radius);
  SFX.bardheal();
  for (const pl of bardAllies(x, z, healRow.radius)) {
    if (pl.hp < pl.max * healRow.shieldBelow) {
      const receivedShield = shieldAmount * sustainMult(pl);
      pl.brSh = Math.max(pl.brSh || 0, receivedShield);
      pl.brShT = healRow.shieldDur * TS;
      pl.brShBy = P;
      tmShield(P, receivedShield, 's0');
      pop(pl.p, lk('float.song_shield'), '#ffe88a');
    }
    bardStack();
    V_('bardbless', pid(pl), 0);
  }
}
// Movement Dance: speed aura and the next basic attacks become finales.
function bardDanceSong() {
  const danceRow = nv(BARD.dance, 0);
  const { x, z } = P.p;
  songStart(SONG_DANCE, bardDanceK());
  V_('barddance', x, z, danceRow.radius);
  SFX.barddance();
  for (const pl of bardAllies(x, z, danceRow.radius)) {
    bardStack();
    V_('bardbless', pid(pl), 1);
  }
  P.brDance = danceRow.attacks;
  P.brDanceT = danceRow.attackDur * TS;
}
// The playing bard heals whoever stands in the healing aura.
function bardAuraTick(dt) {
  if (!(P.brAT > 0)) {
    return;
  }
  const auraTime = Math.min(dt, P.brAT);
  if (P.brA == SONG_HEAL) {
    for (const pl of PL) {
      if (inSong(pl, P, SONG_HEAL)) {
        tmHeal(pl, P.brAK * auraTime, 's0', P);
      }
    }
  }
  P.brAT -= dt;
  if (P.brAT <= 1e-6) {
    P.brA = 0;
    P.brAT = 0;
    P.brAK = 0;
  }
}
// What the acting player gets from the auras it stands in: stepping out removes it at once.
function bardAuraRecv() {
  P.brSpdT = 0;
  P.brSpdK = 0;
  P.brHotT = 0;
  P.brHotL = 0;
  P.brMpK = 0;
  for (const bd of PL) {
    // Several bards do not add up: the strongest passive aura counts.
    if (bardStacks(bd) && inSonata(P, bd)) {
      P.brMpK = Math.max(P.brMpK, bardStackMana(bardStacks(bd)));
    }
    if (songOn(P, bd, SONG_DANCE)) {
      P.brSpdK = Math.max(P.brSpdK, bd.brAK);
      P.brSpdT = Math.max(P.brSpdT, bd.brAT);
    }
    if (songOn(P, bd, SONG_HEAL)) {
      P.brHotT = Math.max(P.brHotT, bd.brAT);
      P.brHotL += bd.brAK * bd.brAT;
    }
  }
  // The song shield is lost for good on leaving the aura (or when the bard stops that song).
  if (P.brShBy && !(P.brSh > 0 && songOn(P, P.brShBy, SONG_HEAL))) {
    P.brSh = 0;
    P.brShT = 0;
    P.brShBy = null;
  }
}

// --- Skill 2: War Drums. Short channel (walking slowed) that cleanses and empowers nearby allies. ---
// Starts the War Drums channel.
function bardDrums() {
  const drumsRow = nv(BARD.drums, 1);
  const channelTime = drumsRow.channel * TS;
  P.chan = { k: 'drums', t: channelTime, dur: channelTime, beat: 0 };
  P.dest = null;
  pop(P.p, lk('float.channeling'), '#ff8ac8');
}
// Removes stun, root, fear and slows (true if there was any), then every other harmful effect.
function bardCleanse(pl) {
  const status = pl.pvpE;
  if (!status) {
    return false;
  }
  let hadEffect = clearHolds(status);
  if (status._st > 0 || status._fear > 0 || status._sil > 0) {
    hadEffect = true;
  }
  status._st = 0;
  status._dz = 0;
  status._fear = 0;
  status._sil = 0;
  status.dots = [];
  status.pz = [];
  status.pa = 0;
  status.tpa = null;
  status.cu = null;
  status.bdot = null;
  status.det = null;
  status.wbb = null;
  status.mal = null;
  status.alcD = 0;
  status.starT = 0;
  status.starN = 0;
  status.vulT = 0;
  return hadEffect;
}
// Per frame while the acting bard channels the drums; on completion cleanses and buffs nearby allies.
function drumTick(dt) {
  const channel = P.chan;
  const drumsRow = nv(BARD.drums, 1);
  const status = P.pvpE;
  // A stun or a fear cuts the channel short.
  if (status && (status._st > 0 || status._fear > 0)) {
    P.chan = null;
    P.cast = null;
    return;
  }
  channel.t -= dt;
  channel.beat -= dt;
  P.cast = { k: 'shout', t: 0.2, d: 0.38 };
  if (channel.beat <= 0 && channel.t > 0) {
    channel.beat = channel.dur / 4;
    V_('bardbeat', P.p.x, P.p.z, drumsRow.radius);
    SFX.barddrum();
  }
  if (channel.t > 0) {
    return;
  }
  P.chan = null;
  P.cast = null;
  const { x, z } = P.p;
  const alliesInRange = bardAllies(x, z, drumsRow.radius);
  let removedAny = false;
  V_('barddrums', x, z, drumsRow.radius);
  SFX.bardroll();
  for (const pl of alliesInRange) {
    if (bardCleanse(pl)) {
      removedAny = true;
    }
    pl.brBoostK = pl.brBoostT > 0 ? Math.max(pl.brBoostK, drumsRow.boost) : drumsRow.boost;
    pl.brBoostT = drumsRow.boostDur * TS;
    pl.brResK = drumsRow.resist;
    pl.brResT = drumsRow.resistDur * TS;
    bardStack();
    V_('bardbless', pid(pl), 2);
  }
  // Nothing to break: the drums quicken everyone's step instead.
  if (!removedAny) {
    for (const pl of alliesInRange) {
      pl.brCalmK = pl.brCalmT > 0 ? Math.max(pl.brCalmK, drumsRow.calm) : drumsRow.calm;
      pl.brCalmT = drumsRow.calmDur * TS;
    }
  } else {
    pop(P.p, lk('float.cleansed'), '#ff8ac8');
  }
}

// --- Skill 3: Musical Leap to the ally under the cursor ---
// Ally the leap would pick: the closest to the cursor (within the pick radius), or the closest to the bard without a cursor.
function bardLeapTarget() {
  const leapRow = nv(BARD.leap, 2);
  let bestTarget = null;
  let bestDistance = cursorAim() ? leapRow.pick : Infinity;
  for (const pl of PL) {
    if (pl === P || pl.down || pl.gone || pl.cube > 0 || !ally(pl, P)) {
      continue;
    }
    if (dist(pl.p, P.p) > leapRow.range) {
      continue;
    }
    const candidateDistance = cursorAim() ? Math.hypot(pl.p.x - CUR.x, pl.p.z - CUR.z) : dist(pl.p, P.p);
    if (candidateDistance < bestDistance) {
      bestDistance = candidateDistance;
      bestTarget = pl;
    }
  }
  return bestTarget;
}
// Closest ally the leap can reach (touch quick cast).
function bardLeapNear() {
  const leapRow = nv(BARD.leap, 2);
  return nearest(
    PL.filter((pl) => pl !== P && !pl.down && !pl.gone && !(pl.cube > 0) && ally(pl, P)),
    P.p,
    (pl) => pl.p,
    leapRow.range
  );
}
// Starts the leap toward the chosen ally.
function bardLeap() {
  const leapRow = nv(BARD.leap, 2);
  const target = bardLeapTarget();
  if (!target) {
    return;
  }
  // Takes off even if rooted, and leaves slows behind; every other effect stays on.
  if (P.pvpE) {
    clearHolds(P.pvpE);
  }
  // Leaping with a buffing song on: the song starts over and the leap recharges sooner.
  if (P.brAT > 0 && (P.brA == SONG_HEAL || P.brA == SONG_DANCE)) {
    P.brAT = songDur(P.brA);
    bardLeapRecharge();
    pop(P.p, lk('float.song_renewed'), '#ffd84a');
  }
  P.brj = { tg: target, t: 0, dur: leapRow.air * TS, x0: P.p.x, z0: P.p.z, tx: target.p.x, tz: target.p.z };
  P.dest = null;
  P.dash = 0;
  P.chan = null;
  V_('bardjump', P.p.x, P.p.z, pid(target), leapRow.radius, leapRow.air);
}
// Per frame while leaping: moves the bard toward the ally and lands at the end.
function bardLeapTick(dt) {
  const leap = P.brj;
  const target = leap.tg;
  leap.t += dt;
  const progress = Math.min(1, leap.t / leap.dur);
  // Follows the ally while it is still standing.
  if (!target.down && !target.gone) {
    leap.tx = target.p.x;
    leap.tz = target.p.z;
  }
  const deltaX = leap.tx - leap.x0;
  const deltaZ = leap.tz - leap.z0;
  const distance = Math.hypot(deltaX, deltaZ) || 1;
  const travelDistance = Math.max(0, distance - PCR * 2);
  const endX = leap.x0 + (deltaX / distance) * travelDistance;
  const endZ = leap.z0 + (deltaZ / distance) * travelDistance;
  P.p.x = leap.x0 + (endX - leap.x0) * progress;
  P.p.z = leap.z0 + (endZ - leap.z0) * progress;
  if (distance > 0.1) {
    P.g.rotation.y = Math.atan2(deltaX, deltaZ);
  }
  if (progress < 1) {
    return;
  }
  P.brj = null;
  bardLand(leap);
}
// Landing: buffs the ally and the bard, exposes the enemies around the ally.
function bardLand(leap) {
  const leapRow = nv(BARD.leap, 2);
  const target = leap.tg;
  const x = leap.tx;
  const z = leap.tz;
  solid(P.p, PCR);
  V_('bardland', x, z, leapRow.radius);
  SFX.bardland();
  P.sw = 0.3;
  if (!target.down && !target.gone) {
    target.brRedK = bardLeapRed();
    target.brRedT = leapRow.reductionDur * TS;
    target.brPassT = leapRow.passDur * TS;
    bardStack();
    V_('bardbless', pid(target), 3);
  }
  P.brPassT = leapRow.passDur * TS;
  bardStack();
  for (const enemy of E) {
    if (enemy.dead || enemy.t.crate || wlkDodged(enemy)) {
      continue;
    }
    const pos = enemy.g.position;
    if (Math.hypot(pos.x - x, pos.z - z) > leapRow.radius + enemy.cr) {
      continue;
    }
    enemy.vulK = enemy.vulT > 0 ? Math.max(enemy.vulK, leapRow.vulnerable) : leapRow.vulnerable;
    enemy.vulT = leapRow.vulnerableDur * TS;
    bardStack();
  }
}

// Casts skill skillIndex (0 magic song, 1 war drums, 2 musical leap).
function bardSkill(skillIndex) {
  if (skillIndex == 0) {
    bardArm();
  } else if (skillIndex == 1) {
    bardDrums();
  } else {
    bardLeap();
  }
}

// --- Bots ---
// Support bot: picks the song by need, drums when allies are controlled or in a fight, leaps to an ally in trouble.
// Bot brain: me = the bot, tg = its enemy target, td = distance to it.
function bardBot(me, tg, td) {
  const alliesNear = bardAllies(me.p.x, me.p.z, BARD.heal.radius);
  const hurtNear = alliesNear.some((pl) => pl.hp < pl.max * 0.7);
  const enemyInWarRange = tg && td < BARD.war.length - 2;
  // Casts skill skillIndex with the cursor temporarily placed on a world point.
  const castAt = (point, skillIndex) => {
    const savedCursor = CUR.clone();
    CUR.copy(point);
    skill(skillIndex);
    CUR.copy(savedCursor);
  };
  if (me.brSong) {
    if (hurtNear) {
      skill(1);
    } else if (enemyInWarRange) {
      skill(0);
    } else {
      skill(2);
    }
    return;
  }
  const isReady = (skillIndex) => {
    const level = me.up[skillIndex];
    return level && !(me.cd[skillIndex] > 0) && me.mp >= mcost(me.w, skillIndex, level);
  };
  if (isReady(2)) {
    const allyInTrouble = PL.find((pl) => {
      if (pl === me || pl.down || pl.gone || !ally(pl, me)) {
        return false;
      }
      if (!(pl.hp < pl.max * 0.55)) {
        return false;
      }
      const distance = dist(pl.p, me.p);
      return distance <= nv(BARD.leap, 2, me).range && distance > BARD.leap.radius;
    });
    if (allyInTrouble) {
      castAt(allyInTrouble.p, 2);
      return;
    }
  }
  if (isReady(1)) {
    const alliesNearDrums = bardAllies(me.p.x, me.p.z, BARD.drums.radius);
    const someoneHeld = alliesNearDrums.some((pl) => {
      const status = pl.pvpE;
      return status && (status._rt > 0 || status.slowBd > 0 || status.slow > 0);
    });
    if (someoneHeld || (tg && td < 9)) {
      skill(1);
      return;
    }
  }
  if (isReady(0) && (hurtNear || enemyInWarRange)) {
    skill(0);
  }
}

// --- Timers ---
// Per target, per frame (enemyStep / arenaTick).
function bardStatus(target, dt) {
  if (target.slowBd > 0) {
    target.slowBd -= dt;
  }
  if (target.vulT > 0) {
    target.vulT -= dt;
  }
}
// Class end hook: clears every bard field of pl.
function bardEnd(pl) {
  const resetFields = [
    'brSong',
    'brC',
    'brT',
    'brPS',
    'brPT',
    'brDance',
    'brDanceT',
    'brSpdT',
    'brSpdK',
    'brBoostT',
    'brBoostK',
    'brResT',
    'brResK',
    'brCalmT',
    'brCalmK',
    'brRedT',
    'brRedK',
    'brMpK',
    'brPassT',
    'brSh',
    'brShT',
    'brHotT',
    'brHotL',
    'brVulD',
    'brVulK',
    'brA',
    'brAT',
    'brAK',
  ];
  for (const field of resetFields) {
    pl[field] = 0;
  }
  pl.brShBy = null;
  pl.brj = null;
  if (pl.chan && pl.chan.k == 'drums') {
    pl.chan = null;
  }
}
// Per frame for the acting player (updPlayer): buffs from any bard, plus the bard's own timers and passive.
function bardPlayerTick(dt) {
  // Mirrored on the player for its own buff list (guests have no arena proxy).
  const status = P.pvpE;
  P.brVulD = status && status.vulT > 0 ? status.vulT : 0;
  P.brVulK = P.brVulD ? status.vulK : 0;
  for (const timerField of ['brBoostT', 'brResT', 'brCalmT', 'brRedT', 'brPassT']) {
    if (P[timerField] > 0) {
      P[timerField] = Math.max(0, P[timerField] - dt);
    }
  }
  if (P.brShT > 0) {
    P.brShT -= dt;
    if (P.brShT <= 0) {
      P.brSh = 0;
      P.brShT = 0;
    }
  }
  if (P.w == 16) {
    bardAuraTick(dt);
  }
  bardAuraRecv();
  if (P.w != 16) {
    return;
  }
  if (P.brT > 0) {
    P.brT -= dt;
    if (P.brT <= 0) {
      P.brC = 0;
    }
  }
  if (P.brDanceT > 0) {
    P.brDanceT -= dt;
    if (P.brDanceT <= 0) {
      P.brDance = 0;
    }
  }
  if (P.brPT > 0) {
    P.brPT -= dt;
    if (P.brPT <= 0) {
      P.brPS = 0;
      P.brPT = 0;
    } else {
      const healPerFrame = (P.brPS * bardStackRegen() * dt) / TS;
      // Credited without healing numbers, like any passive regeneration.
      for (const pl of bardAllies(P.p.x, P.p.z, BARD.passive.radius)) {
        const healed = Math.min(pl.max, pl.hp + healPerFrame * sustainMult(pl)) - pl.hp;
        if (healed > 0) {
          pl.hp += healed;
          tmOf(P).heal.p += healed;
          tmOf(pl).healIn += healed;
        }
      }
    }
  }
}
// Arena reset hook: removes waves, visuals and markers.
function bardReset() {
  for (const wave of BDW) {
    S.remove(wave.m);
  }
  BDW.length = 0;
  for (const visuals of BDV.values()) {
    bardDropFx(visuals);
  }
  BDV.clear();
  for (const marker of BDE.values()) {
    S.remove(marker);
  }
  BDE.clear();
}

// --- Texts: every number comes from the same helpers and tables the code uses ---
// Number with up to 2 decimals, using the locale decimal separator.
const bardDecI = (value) => String(+value.toFixed(2)).replace('.', I18N.dec);
// [name, description] of song songIndex, at the level of skill 1.
function bardSongText(songIndex) {
  const skillMult = skillDmgMult();
  if (songIndex == 0) {
    const warRow = nv(BARD.war, 0);
    return [
      tl('skill.war_song'),
      tl('skill.bard_war_song_desc', [
        warRow.length,
        bardDecI(warRow.width),
        nr(bardWarDmg()),
        apTxt(warRow.ap * skillMult, 's0'),
        nr(warRow.slow * 100),
        rt(warRow.slowDur),
      ]),
    ];
  }
  if (songIndex == 1) {
    const healRow = nv(BARD.heal, 0);
    return [
      tl('skill.healing_song'),
      tl('skill.bard_healing_song_desc', [
        healRow.radius,
        nr(bardHealTot()),
        supportTxt(healRow.ap * skillMult, 's0'),
        rt(healRow.healDur),
        nr(healRow.shieldBelow * 100),
        nr(bardSongShield()),
        supportTxt(healRow.apShield * skillMult, 's0'),
        rt(healRow.shieldDur),
        nr(BARD.leap.songCdCut * 100),
      ]),
    ];
  }
  const danceRow = nv(BARD.dance, 0);
  return [
    tl('skill.movement_dance'),
    tl('skill.bard_dance_desc', [
      danceRow.radius,
      nr(bardDanceK() * 100),
      apPt(danceRow.apSpeed),
      rt(danceRow.dur),
      danceRow.attacks,
      rt(danceRow.attackDur),
      nr(BARD.leap.songCdCut * 100),
    ]),
  ];
}
// HTML list of the three songs, for the Magic Song tooltip.
const bardSongList = () =>
  [0, 1, 2]
    .map((songIndex) => {
      const [songName, songDesc] = bardSongText(songIndex);
      return '<b>' + (songIndex + 1) + ' · ' + songName + ':</b> ' + songDesc;
    })
    .join('<br>');
// Tooltip of a skill key while a song is being chosen.
function bardSongTip(songIndex) {
  const [songName, songDesc] = bardSongText(songIndex);
  const footer = tl('skill.bard_song_foot', [rt((CDM[0] * cdm(0)) / TS), P.up[0], SK_MAX]);
  return `<b class="tip-t">${songName}</b>${songDesc}<br><span class="tip-gap"></span>${footer}`;
}
// Tooltip of the basic attack combo.
function bardBasicText() {
  const comboRow = BARD.combo;
  const drumRow = BARD.drum;
  const finaleRow = BARD.finale;
  return tl('levelup.bard_combo', [
    nr(atkDmg() * comboRow.dm[0]),
    BARD.wave.range,
    nr(atkDmg() * comboRow.dm[1]),
    drumRow.arc,
    drumRow.radius,
    nr(atkDmg() * comboRow.dm[2]),
    finaleRow.range,
    nr(finaleRow.slow * 100),
    rt(finaleRow.slowDur),
    rt(comboRow.window),
    rt(comboRow.cooldown),
  ]);
}

// Skill bar while a song is being chosen (HUD).
function bardHud(who) {
  if (who.w != 16 || !who.brSong) {
    return;
  }
  for (let skillIndex = 0; skillIndex < 3; skillIndex++) {
    const slot = $('s' + skillIndex);
    slot.querySelector('u').style.height = '0%';
    txt(slot.querySelector('em'), tl('hud.free'));
    css(slot, 'opacity', 1);
  }
}

// --- Visuals (host and guests) ---
// Snapshot bits per player: leap progress (0-6), passive stacks (low 3 bits in 7-9, fourth in 24), then one bit each:
// song armed (10), dance speed (11), drum boost (12), cc resistance (13), damage reduction (14),
// walking through units (15), drumming (16); then the song aura (17-23).
const BARD_BIT_ARMED = 1024; // song armed
const BARD_BIT_DANCE_SPEED = 2048; // dance speed
const BARD_BIT_DRUM_BOOST = 4096; // drum boost
const BARD_BIT_CC_RESIST = 8192; // crowd control resistance
const BARD_BIT_DAMAGE_CUT = 16384; // damage reduction
const BARD_BIT_WALK_THROUGH = 32768; // walking through units
const BARD_BIT_DRUMMING = 65536; // drumming
// Passive stacks (0-15) stored in a snapshot.
const bardSnapStacks = (st) => ((st >> 7) & 7) | (((st >> 24) & 1) << 3);
// Snapshot bits for a stack count.
const bardStackBits = (n) => 128 * (n & 7) + 16777216 * ((n >> 3) & 1);
// Snapshot bits of one player's bard state.
const bardSnap = (pl) =>
  (pl.brj ? 1 + Math.floor(99 * Math.min(1, pl.brj.t / pl.brj.dur)) : 0) +
  bardStackBits(Math.min(15, bardStacks(pl))) +
  (pl.brSong ? BARD_BIT_ARMED : 0) +
  (pl.brSpdT > 0 || pl.brCalmT > 0 ? BARD_BIT_DANCE_SPEED : 0) +
  (pl.brBoostT > 0 ? BARD_BIT_DRUM_BOOST : 0) +
  (pl.brResT > 0 ? BARD_BIT_CC_RESIST : 0) +
  (pl.brRedT > 0 ? BARD_BIT_DAMAGE_CUT : 0) +
  (pl.brPassT > 0 ? BARD_BIT_WALK_THROUGH : 0) +
  (pl.chan && pl.chan.k == 'drums' ? BARD_BIT_DRUMMING : 0) +
  // Song aura: kind (bits 17-18) and share of its duration left (bits 19-23).
  (pl.brAT > 0 ? 131072 * pl.brA + 524288 * Math.ceil(31 * Math.min(1, pl.brAT / songDur(pl.brA))) : 0);
// A floating musical note: head, stem and flag.
function bardNote(color) {
  const group = new THREE.Group();
  const material = fx(color, 0.95, { depthWrite: false });
  const head = mesh(geo('Sphere', 0.13, 8, 6), 0, 0, 0, 0, material);
  head.scale.set(1.25, 0.9, 0.8);
  head.rotation.z = 0.4;
  const flag = mesh(geo('Box', 0.2, 0.07, 0.04), 0, 0.19, 0.4, 0, material);
  flag.rotation.z = -0.6;
  group.add(head, mesh(geo('Box', 0.045, 0.46, 0.04), 0, 0.12, 0.22, 0, material), flag);
  return group;
}
// Passive aura, Musical Sonata: yellow and light blue, softer than songs; BARD_NOTES_PER_STACK notes per stack circle it.
const BARD_NOTES_PER_STACK = 3;
// Builds the passive aura group (disc, rings, spinning arcs, pulse and notes) and returns its parts.
function bardSonata() {
  const group = new THREE.Group();
  const radius = BARD.passive.radius;
  const parts = [];
  // Adds a flat translucent shape to parent and remembers it so its opacity can be driven later.
  const addPart = (parent, geometry, color, opacity, height) => {
    const part = flat(geometry, fx(color, opacity, { depthWrite: false }), 0, height, 0);
    part.userData.op = opacity;
    parts.push(part);
    parent.add(part);
    return part;
  };
  const ring = (innerRadius, outerRadius, arc = PI * 2, start = 0) =>
    geo('Ring', innerRadius, outerRadius, 64, 1, start, arc);
  addPart(group, geo('Circle', radius, 64), BARDB, 0.09, 0);
  addPart(group, ring(radius - 0.1, radius), BARDY, 0.75, 0.006);
  addPart(group, ring(radius - 0.15, radius - 0.1), BARDB, 0.6, 0.008);
  const spin = new THREE.Group();
  group.add(spin);
  for (let arcIndex = 0; arcIndex < 3; arcIndex++) {
    const arcStart = (arcIndex * PI * 2) / 3;
    addPart(spin, ring(radius - 0.42, radius - 0.39, PI * 0.4, arcStart), BARDB, 0.5, 0.014);
  }
  const pulse = addPart(group, ring(0.9, 1), BARDY, 0.4, 0.01);
  const notes = [];
  for (let noteIndex = 0; noteIndex < BARD.passive.max * BARD_NOTES_PER_STACK; noteIndex++) {
    const note = bardNote(noteIndex % 2 ? BARDB : BARDY);
    notes.push(note);
    group.add(note);
  }
  S.add(group);
  return { g: group, r: radius, parts, spin, pulse, notes, age: 0 };
}
// stacks = passive stacks of the bard (0 = no aura): it grows brighter and gains more notes with each one.
function bardSonataFx(visuals, pl, stacks, dt) {
  if (!stacks) {
    if (visuals.sonata) {
      kill(visuals.sonata.g);
      visuals.sonata = null;
    }
    return;
  }
  const aura = visuals.sonata || (visuals.sonata = bardSonata());
  const time = T / TS;
  const brightness = 0.55 + 0.45 * Math.min(1, stacks / BARD.passive.max);
  aura.age += dt;
  const grow = Math.min(1, aura.age / 0.22);
  aura.g.position.set(pl.p.x, 0.11, pl.p.z);
  aura.g.scale.set(grow, 1, grow);
  for (const part of aura.parts) {
    part.material.opacity = part.userData.op * brightness;
  }
  aura.spin.rotation.y = -time * 0.9;
  const pulseProgress = (time * 0.6) % 1;
  const pulseScale = aura.r * (0.15 + 0.85 * pulseProgress);
  aura.pulse.scale.set(pulseScale, pulseScale, 1);
  aura.pulse.material.opacity = aura.pulse.userData.op * (1 - pulseProgress) * brightness;
  const shownNotes = stacks * BARD_NOTES_PER_STACK;
  aura.notes.forEach((note, noteIndex) => {
    note.visible = noteIndex < shownNotes;
    const angle = -time * 0.7 + (noteIndex * PI * 2) / shownNotes;
    const orbitRadius = aura.r - 0.1;
    note.position.set(
      Math.cos(angle) * orbitRadius,
      0.55 + 0.2 * Math.sin(time * 3 + noteIndex * 1.7),
      Math.sin(angle) * orbitRadius
    );
    note.rotation.y = -angle + PI / 2;
    note.scale.setScalar(1.1);
  });
  if (often(2 + stacks, dt)) {
    const angle = rnd(0, PI * 2);
    const distance = aura.r * rnd(0.4, 1);
    glow(
      pl.p.x + Math.cos(angle) * distance,
      0.2,
      pl.p.z + Math.sin(angle) * distance,
      Math.random() < 0.5 ? BARDY : BARDB,
      { vy: 0.8, size: 0.2, life: 0.6, alpha: 0.45 }
    );
  }
}
// The passive aura is only shown to the bard and its allies.
const sonataSeen = (bd) => !stlHidden(bd) && (!ARENA.on || !LP || ally(bd, LP));
// Song aura (Sona style): the edge is the real buff reach; inside, staff lines turn, notes circle
// and pulses travel from the bard to the edge. The war song only wraps the bard.
function bardAura(songKind) {
  const group = new THREE.Group();
  const isWar = songKind == SONG_WAR;
  const radius = isWar ? 1.5 : songCfg(songKind).radius;
  const mainColor = SONG_COL[songKind];
  const accentColor = SONG_COL2[songKind];
  const parts = [];
  // Adds a flat translucent shape to parent and remembers it so its opacity can be driven later.
  const addPart = (parent, geometry, color, opacity, height) => {
    const part = flat(geometry, fx(color, opacity, { depthWrite: false }), 0, height, 0);
    part.userData.op = opacity;
    parts.push(part);
    parent.add(part);
    return part;
  };
  const ring = (innerRadius, outerRadius, arc = PI * 2, start = 0) =>
    geo('Ring', innerRadius, outerRadius, 64, 1, start, arc);
  addPart(group, geo('Circle', radius, 64), mainColor, isWar ? 0.1 : 0.14, 0);
  addPart(group, ring(radius - 0.14, radius), mainColor, 0.95, 0.01);
  addPart(group, ring(radius - 0.19, radius - 0.14), 0xffffff, 0.7, 0.012);
  const spin = new THREE.Group();
  group.add(spin);
  const staffLines = [
    [0.4, 0.55], // inset from the edge, opacity
    [0.55, 0.4],
  ];
  for (let arcIndex = 0; arcIndex < 3; arcIndex++) {
    for (const [inset, opacity] of staffLines) {
      const arcStart = (arcIndex * PI * 2) / 3;
      addPart(spin, ring(radius - inset - 0.035, radius - inset, PI * 0.45, arcStart), accentColor, opacity, 0.02);
    }
  }
  const pulses = [0, 1].map(() => addPart(group, ring(0.9, 1), accentColor, 0.55, 0.015));
  const notes = [];
  const noteCount = isWar ? 4 : 7;
  for (let noteIndex = 0; noteIndex < noteCount; noteIndex++) {
    const note = bardNote(noteIndex % 2 ? accentColor : mainColor);
    note.userData.s = isWar ? 1.1 : 1.6;
    notes.push(note);
    group.add(note);
  }
  S.add(group);
  return { g: group, k: songKind, r: radius, parts, spin, pulses, notes, age: 0 };
}
// songKind = song kind (0 none), left = share of its duration still to play.
function bardAuraFx(visuals, pl, songKind, left, dt) {
  let aura = visuals.aura;
  if (aura && aura.k != songKind) {
    kill(aura.g);
    aura = visuals.aura = null;
  }
  if (!songKind) {
    return;
  }
  if (!aura) {
    aura = visuals.aura = bardAura(songKind);
  }
  const time = T / TS;
  const isDance = songKind == SONG_DANCE;
  aura.age += dt;
  const grow = Math.min(1, aura.age / 0.22);
  // Blinks when the song is about to end.
  const isEnding = songKind != SONG_WAR && left * songDur(songKind) < 0.8 * TS;
  const blink = isEnding ? 0.55 + 0.45 * Math.sin(time * 22) : 1;
  aura.g.position.set(pl.p.x, 0.13, pl.p.z);
  aura.g.scale.set(grow, 1, grow);
  for (const part of aura.parts) {
    part.material.opacity = part.userData.op * blink;
  }
  aura.spin.rotation.y = time * (isDance ? 2.6 : 1.1);
  aura.pulses.forEach((pulse, pulseIndex) => {
    const pulseProgress = (time * (isDance ? 1.5 : 0.9) + pulseIndex * 0.5) % 1;
    const pulseScale = aura.r * (0.15 + 0.85 * pulseProgress);
    pulse.scale.set(pulseScale, pulseScale, 1);
    pulse.material.opacity = pulse.userData.op * (1 - pulseProgress) * blink;
  });
  aura.notes.forEach((note, noteIndex) => {
    const angle = time * (isDance ? 1.9 : 0.8) + (noteIndex * PI * 2) / aura.notes.length;
    const orbitRadius = aura.r - 0.12;
    note.position.set(
      Math.cos(angle) * orbitRadius,
      0.75 + 0.35 * Math.sin(time * (isDance ? 8 : 3.5) + noteIndex * 1.9),
      Math.sin(angle) * orbitRadius
    );
    note.rotation.y = -angle + PI / 2;
    note.scale.setScalar(note.userData.s * (0.8 + 0.2 * blink));
  });
  if (songKind != SONG_WAR && often(22, dt)) {
    const angle = rnd(0, PI * 2);
    glow(pl.p.x + Math.cos(angle) * aura.r, 0.15, pl.p.z + Math.sin(angle) * aura.r, SONG_COL[songKind], {
      vy: rnd(0.8, 1.8),
      size: 0.22,
      life: 0.5,
      alpha: 0.7,
    });
  }
}
// The mark on whoever is receiving a song: a ring of its colour (one per kind, nested) and a note overhead.
// receivedKinds = set of song kinds pl is receiving (may be undefined).
function bardMarks(visuals, pl, receivedKinds, dt) {
  const marks = visuals.marks || (visuals.marks = {});
  const time = T / TS;
  for (const songKind of [SONG_HEAL, SONG_DANCE]) {
    let mark = marks[songKind];
    if (receivedKinds && receivedKinds.has(songKind)) {
      if (!mark) {
        mark = marks[songKind] = new THREE.Group();
        const ringRadius = songKind == SONG_HEAL ? 1 : 1.22;
        const ringMaterial = fx(SONG_COL[songKind], 0.95, { depthWrite: false });
        mark.add(flat(geo('Ring', ringRadius - 0.15, ringRadius, 32), ringMaterial, 0, 0, 0));
        const note = bardNote(SONG_COL[songKind]);
        note.name = 'note';
        mark.add(note);
        S.add(mark);
        decal('wave', pl.p.x, pl.p.z, 1.5, SONG_COL[songKind], { from: 0.3, life: 0.35, follow: pl.p });
      }
      mark.position.set(pl.p.x, 0.16, pl.p.z);
      const note = mark.getObjectByName('note');
      note.position.set(songKind == SONG_HEAL ? -0.45 : 0.45, 2.9 + 0.15 * Math.sin(time * 6 + songKind), 0);
      note.rotation.y = time * 3;
      if (often(5, dt)) {
        glow(pl.p.x + rnd(-0.5, 0.5), rnd(0.2, 1), pl.p.z + rnd(-0.5, 0.5), SONG_COL[songKind], {
          vy: 1.2,
          size: 0.24,
          life: 0.45,
        });
      }
    } else if (mark) {
      kill(mark);
      delete marks[songKind];
      // Fading grey ring: the buff is gone.
      if (!pl.down && !pl.gone && !stlHidden(pl)) {
        decal('wave', pl.p.x, pl.p.z, 1.7, 0x8a8a8a, { from: 0.5, life: 0.45, alpha: 0.9 });
      }
    }
  }
}
// Pink effects on a player: light at the feet in the Movement Dance, bubble around the head under War Drums.
// make() builds the group the first time; returns it while on, and removes it when off.
function bardPinkFx(visuals, key, isOn, make) {
  const halos = visuals.halos || (visuals.halos = {});
  let halo = halos[key];
  if (!isOn) {
    if (halo) {
      kill(halo);
      delete halos[key];
    }
    return null;
  }
  if (!halo) {
    halo = halos[key] = make();
    S.add(halo);
  }
  return halo;
}
// Pink translucent plane/sphere mesh with its base opacity kept in userData.op.
const bardPinkMesh = (geometry, map, opacity, extraMaterial) => {
  const pinkMesh = new THREE.Mesh(geometry, tintMat(BARDPK, map, extraMaterial));
  pinkMesh.userData.op = opacity;
  pinkMesh.renderOrder = 3;
  return pinkMesh;
};
// Light at the feet for the Movement Dance: glow and wave discs.
function bardFeetMesh() {
  const group = new THREE.Group();
  const additive = { blending: THREE.AdditiveBlending };
  const discs = [
    [TEX.glow, 1.75, 1], // texture, scale, opacity, extra material options
    [TEX.glow, 1.2, 0.85, additive],
    [TEX.wave, 1.35, 1],
    [TEX.wave, 1.35, 0.7, additive],
  ];
  for (const [texture, scale, opacity, extraMaterial] of discs) {
    const disc = bardPinkMesh(geo('Plane', 2, 2), texture, opacity, extraMaterial);
    disc.rotation.x = -PI / 2;
    disc.scale.set(scale, scale, 1);
    group.add(disc);
  }
  return group;
}
// Per frame: pink light at the feet of a player under the Movement Dance, with orbiting sparks.
function bardFeetFx(visuals, pl, isOn, dt) {
  const halo = bardPinkFx(visuals, 'feet', isOn, bardFeetMesh);
  if (!halo) {
    return;
  }
  const time = T / TS;
  const pulse = 0.85 + 0.15 * Math.sin(time * 6);
  const pos = pl.p;
  const height = pos.y + 0.18;
  const sparkRadius = 1.25;
  halo.position.set(pos.x, height, pos.z);
  halo.scale.set(0.92 + 0.08 * pulse, 1, 0.92 + 0.08 * pulse);
  for (const disc of halo.children) {
    disc.material.opacity = disc.userData.op * pulse;
  }
  for (let sparkIndex = 0; sparkIndex < 4; sparkIndex++) {
    const angle = time * 3.2 + (sparkIndex * PI) / 2;
    glow(pos.x + Math.cos(angle) * sparkRadius, height + 0.1, pos.z + Math.sin(angle) * sparkRadius, BARDPK, {
      size: 0.48,
      life: 0.25,
      alpha: 1,
    });
  }
  if (often(34, dt)) {
    const angle = rnd(0, PI * 2);
    const distance = sparkRadius * rnd(0.35, 1.05);
    glow(
      pos.x + Math.cos(angle) * distance,
      height + rnd(0, 0.2),
      pos.z + Math.sin(angle) * distance,
      Math.random() < 0.8 ? BARDPK : 0xffd8ee,
      {
        vy: rnd(0.9, 2),
        size: rnd(0.24, 0.42),
        life: rnd(0.4, 0.7),
        alpha: 1,
      }
    );
  }
}
// Bubble of radius 1: a see-through shell, an outline that always faces the camera and a small shine.
function bardBubbleMesh() {
  const group = new THREE.Group();
  const rim = new THREE.Group();
  group.add(bardPinkMesh(geo('Sphere', 1, 20, 14), null, 0.2, { side: THREE.FrontSide }));
  const edge = bardPinkMesh(geo('Plane', 2, 2), TEX.wave, 1);
  edge.scale.set(1.08, 1.08, 1);
  const shine = new THREE.Mesh(geo('Plane', 2, 2), tintMat(0xffffff, TEX.glow));
  shine.userData.op = 0.9;
  shine.renderOrder = 4;
  shine.position.set(-0.42, 0.45, 0.9);
  shine.scale.set(0.24, 0.18, 1);
  rim.add(edge, shine);
  rim.name = 'rim';
  group.add(rim);
  return group;
}
const _bardHead = new THREE.Vector3();
// Per frame: pink bubble around the head of a player under the drum boost or resistance, with orbiting sparks.
function bardBubbleFx(visuals, pl, isOn, dt) {
  const halo = bardPinkFx(visuals, 'head', isOn, bardBubbleMesh);
  if (!halo) {
    return;
  }
  const time = T / TS;
  const bubbleRadius = 0.6 * pl.g.scale.y;
  const headPos = pl.g.userData.hd.getWorldPosition(_bardHead);
  halo.position.copy(headPos);
  halo.scale.setScalar(bubbleRadius * (1 + 0.05 * Math.sin(time * 5)));
  halo.getObjectByName('rim').quaternion.copy(cam.quaternion);
  halo.traverse((child) => {
    if (child.isMesh) {
      child.material.opacity = child.userData.op;
    }
  });
  for (let sparkIndex = 0; sparkIndex < 2; sparkIndex++) {
    const angle = time * 3.4 + sparkIndex * PI;
    glow(
      headPos.x + Math.cos(angle) * bubbleRadius,
      headPos.y + Math.sin(time * 2.3 + sparkIndex * PI) * bubbleRadius * 0.45,
      headPos.z + Math.sin(angle) * bubbleRadius,
      BARDPK,
      { size: 0.3, life: 0.22 }
    );
  }
  if (often(11, dt)) {
    const angle = rnd(0, PI * 2);
    glow(
      headPos.x + Math.cos(angle) * bubbleRadius,
      headPos.y + rnd(-0.5, 0.5) * bubbleRadius,
      headPos.z + Math.sin(angle) * bubbleRadius,
      Math.random() < 0.7 ? BARDPK : 0xffd8ee,
      { vy: rnd(0.5, 1.2), size: rnd(0.18, 0.3), life: rnd(0.35, 0.6) }
    );
  }
}
// Removes every visual of one player (aura, marks, halos).
function bardDropFx(visuals) {
  if (visuals.sonata) {
    kill(visuals.sonata.g);
  }
  if (visuals.aura) {
    kill(visuals.aura.g);
  }
  for (const object of [...Object.values(visuals.marks || {}), ...Object.values(visuals.halos || {})]) {
    kill(object);
  }
  visuals.sonata = null;
  visuals.aura = null;
  visuals.marks = null;
  visuals.halos = null;
}
// Snapshot state of a player: received from the host on guests, computed locally otherwise.
const bardSt = (pl) => (NET.role == 'guest' ? pl.brSt | 0 : bardSnap(pl));
// Songs each player is receiving, worked out from the auras that travel in the snapshot.
function bardCovered() {
  const coveredKinds = new Map();
  for (const bard of PL) {
    const songKind = (bardSt(bard) >> 17) & 3;
    if ((songKind != SONG_HEAL && songKind != SONG_DANCE) || stlHidden(bard)) {
      continue;
    }
    for (const pl of PL) {
      if (!stlHidden(pl) && inSong(pl, bard, songKind)) {
        let kinds = coveredKinds.get(pl);
        if (!kinds) {
          kinds = new Set();
          coveredKinds.set(pl, kinds);
        }
        kinds.add(songKind);
      }
    }
  }
  return coveredKinds;
}
// Per frame: all visuals of one player (auras, leap arc, state sparks) from its snapshot bits.
function bardPlayerFx(pl, dt) {
  let visuals = BDV.get(pl);
  if (!visuals) {
    visuals = {};
    BDV.set(pl, visuals);
  }
  const snapshot = bardSt(pl);
  const leapProgress = snapshot & 127;
  const stacks = bardSnapStacks(snapshot);
  const pos = pl.p;
  const time = T / TS;
  const isAlive = !pl.down && !pl.gone;
  const isHidden = !isAlive || stlHidden(pl);
  bardSonataFx(visuals, pl, !isHidden && sonataSeen(pl) ? stacks : 0, dt);
  bardAuraFx(visuals, pl, isHidden ? 0 : (snapshot >> 17) & 3, ((snapshot >> 19) & 31) / 31, dt);
  // Leap arc. The height is only visual (collisions and aiming use x and z).
  if (leapProgress && isAlive) {
    pos.y = Math.sin((PI * (leapProgress - 1)) / 99) * 4;
    visuals.air = 1;
    for (let sparkIndex = 0; sparkIndex < 2; sparkIndex++) {
      glow(
        pos.x + rnd(-0.4, 0.4),
        pos.y + rnd(0.2, 1.4),
        pos.z + rnd(-0.4, 0.4),
        sparkIndex ? BARDY : BARDG,
        { size: rnd(0.35, 0.7), life: 0.35, alpha: 0.6 }
      );
    }
  } else if (visuals.air) {
    visuals.air = 0;
    pos.y = 0;
  }
  if (isHidden) {
    return;
  }
  // Song armed: the three song colours circle the bard.
  if (snapshot & BARD_BIT_ARMED) {
    [BARDOR, 0x70ff90, BARDDN].forEach((color, songIndex) => {
      const angle = time * 4 + (songIndex * PI * 2) / 3;
      glow(
        pos.x + Math.cos(angle) * 1.1,
        1.7 + Math.sin(time * 6 + songIndex) * 0.2,
        pos.z + Math.sin(angle) * 1.1,
        color,
        { size: 0.45, life: 0.16 }
      );
    });
  }
  if (snapshot & BARD_BIT_DRUMMING && often(20, dt)) {
    glow(
      pos.x + rnd(-0.8, 0.8),
      rnd(0.4, 1.8),
      pos.z + rnd(-0.8, 0.8),
      Math.random() < 0.5 ? BARDPK : BARDGR,
      { vy: 1.4, size: 0.35, life: 0.4 }
    );
  }
  if (snapshot & BARD_BIT_DANCE_SPEED && often(8, dt)) {
    glow(pos.x + rnd(-0.5, 0.5), rnd(0.1, 0.5), pos.z + rnd(-0.5, 0.5), BARDDN2, { vy: 1, size: 0.22, life: 0.4 });
  }
  if (snapshot & BARD_BIT_DRUM_BOOST && often(7, dt)) {
    glow(pos.x + rnd(-0.5, 0.5), rnd(0.6, 2.2), pos.z + rnd(-0.5, 0.5), BARDPK, { vy: 1.1, size: 0.26, life: 0.45 });
  }
  if (snapshot & BARD_BIT_CC_RESIST && often(5, dt)) {
    const angle = rnd(0, PI * 2);
    glow(pos.x + Math.cos(angle) * 0.9, rnd(0.3, 1.6), pos.z + Math.sin(angle) * 0.9, BARDGR, {
      size: 0.24,
      life: 0.35,
    });
  }
  if (snapshot & BARD_BIT_DAMAGE_CUT) {
    const angle = time * 2.4;
    for (let sparkIndex = 0; sparkIndex < 2; sparkIndex++) {
      const sparkAngle = angle + sparkIndex * PI;
      glow(pos.x + Math.cos(sparkAngle) * 0.95, 1.1, pos.z + Math.sin(sparkAngle) * 0.95, BARDY, {
        size: 0.36,
        life: 0.14,
        alpha: 0.8,
      });
    }
  }
  if (snapshot & BARD_BIT_WALK_THROUGH && often(6, dt)) {
    glow(pos.x + rnd(-0.4, 0.4), rnd(0.2, 1.8), pos.z + rnd(-0.4, 0.4), BARDB, { size: 0.3, life: 0.3, alpha: 0.5 });
  }
}
// Vulnerability marker over an enemy: a spinning orange ring overhead.
const BARDVUL = new THREE.Group();
{
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.07, 5, 20, PI * 1.6),
    new THREE.MeshBasicMaterial({ color: BARDOR, transparent: true, opacity: 0.95, depthWrite: false })
  );
  ring.rotation.x = PI / 2;
  ring.position.y = 3.1;
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: 0xffd060 }));
  gem.position.y = 3.1;
  BARDVUL.add(ring, gem);
}
// Per frame on every client: player visuals, vulnerability markers and wave trails.
function bardFxTick(dtGame) {
  const dt = dtGame / TS;
  const time = T / TS;
  const seenMarkers = new Set();
  for (const pl of PL) {
    bardPlayerFx(pl, dt);
  }
  const songsByPlayer = bardCovered();
  for (const pl of PL) {
    bardMarks(BDV.get(pl), pl, songsByPlayer.get(pl), dt);
  }
  for (const pl of PL) {
    const visuals = BDV.get(pl);
    const isSeen = !pl.down && !pl.gone && !stlHidden(pl);
    const songs = songsByPlayer.get(pl);
    bardFeetFx(visuals, pl, isSeen && !!songs && songs.has(SONG_DANCE), dt);
    // Drum boost (bit 12) or crowd control resistance (bit 13).
    bardBubbleFx(visuals, pl, isSeen && !!(bardSt(pl) & (BARD_BIT_DRUM_BOOST | BARD_BIT_CC_RESIST)), dt);
  }
  // Blue motes rise from whoever has its mana regeneration raised by a passive aura.
  for (const pl of PL) {
    if (stlHidden(pl)) {
      continue;
    }
    const isInSonata = PL.some((bard) => bardSnapStacks(bardSt(bard)) && sonataSeen(bard) && inSonata(pl, bard));
    if (isInSonata && often(5, dt)) {
      glow(pl.p.x + rnd(-0.5, 0.5), rnd(0.1, 0.8), pl.p.z + rnd(-0.5, 0.5), BARDB, {
        vy: 1.1,
        size: 0.22,
        life: 0.45,
        alpha: 0.7,
      });
    }
  }
  for (const [pl, visuals] of BDV) {
    if (!PL.includes(pl)) {
      bardDropFx(visuals);
      BDV.delete(pl);
    }
  }
  // Puts (or moves) the vulnerability marker of one target.
  const placeMarker = (key, pos) => {
    let marker = BDE.get(key);
    if (!marker) {
      marker = BARDVUL.clone();
      S.add(marker);
      BDE.set(key, marker);
    }
    seenMarkers.add(key);
    marker.position.set(pos.x, 0, pos.z);
    marker.rotation.y = time * 5;
  };
  const isGuest = NET.role == 'guest';
  for (const pl of PL) {
    if (pl.down || pl.gone || stlHidden(pl)) {
      continue;
    }
    let enemyCode = 0;
    if (isGuest) {
      enemyCode = (pl.wlkE | 0) << 10;
    } else if (pl.pvpE) {
      enemyCode = enemyBits(pl.pvpE);
    }
    if (enemyCode & BARD_VUL_BIT) {
      placeMarker(pl, pl.p);
    }
  }
  for (const enemy of E) {
    if (!enemy.dead && !enemy.pvp && enemy.g.visible) {
      const enemyCode = isGuest ? enemy.vst | 0 : enemyBits(enemy);
      if (enemyCode & BARD_VUL_BIT) {
        placeMarker(enemy, enemy.g.position);
      }
    }
  }
  for (const [key, marker] of BDE) {
    if (!seenMarkers.has(key)) {
      S.remove(marker);
      BDE.delete(key);
    }
  }
  // Waves in flight leave a trail of notes.
  for (const [waveKind, waveMesh] of liveShots()) {
    if (waveKind < BARD_WAVE_THIN || waveKind > BARD_WAVE_WAR) {
      continue;
    }
    const pos = waveMesh.position;
    const halfWidth = bardWaveHalfWidth(waveKind);
    const facingAngle = waveMesh.rotation.y;
    const trailCount = waveKind == BARD_WAVE_THIN ? 1 : 3;
    for (let trailIndex = 0; trailIndex < trailCount; trailIndex++) {
      const sideOffset = rnd(-1, 1) * halfWidth;
      glow(
        pos.x + Math.cos(facingAngle) * sideOffset,
        pos.y + rnd(-0.25, 0.25),
        pos.z - Math.sin(facingAngle) * sideOffset,
        bardTrailColor(waveKind, trailIndex),
        { size: waveKind == BARD_WAVE_THIN ? 0.25 : 0.42, life: 0.2, alpha: 0.65 }
      );
    }
  }
}
// Colour of the trail note number noteIndex of a wave kind.
function bardTrailColor(waveKind, noteIndex) {
  if (waveKind == BARD_WAVE_WAR) {
    return noteIndex % 2 ? BARDY : BARDOR;
  }
  if (waveKind == BARD_WAVE_BIG) {
    return noteIndex % 2 ? BARDG : BARDO;
  }
  return BARDY;
}
// Little notes thrown into the air.
function bardNotes(x, z, radius, color, count) {
  for (let noteIndex = 0; noteIndex < count; noteIndex++) {
    const angle = rnd(0, PI * 2);
    const distance = radius * Math.sqrt(Math.random());
    glow(
      x + Math.cos(angle) * distance,
      rnd(0.3, 1.2),
      z + Math.sin(angle) * distance,
      noteIndex % 2 ? color : 0xffffff,
      {
        vy: rnd(1.4, 3),
        size: rnd(0.18, 0.36),
        life: rnd(0.4, 0.8),
      }
    );
  }
}
// Two expanding wave rings of colors outerColor and innerColor.
function bardWaves(x, z, radius, outerColor, innerColor) {
  decal('wave', x, z, radius, outerColor, { from: 0.15, life: 0.45, alpha: 0.8 });
  decal('wave', x, z, radius * 0.75, innerColor, { from: 0.1, life: 0.6, alpha: 0.65 });
}

// Effects replayed by guests (see V_ in fx/vfxplay.js).
Object.assign(VX, {
  bardshot(playerIndex, angle, waveKind) {
    onPl(playerIndex, (pos) => {
      const isWar = waveKind == BARD_WAVE_WAR;
      const isBig = waveKind == BARD_WAVE_BIG;
      let length = 1.4;
      let color = BARDY;
      if (isWar) {
        length = 2.6;
        color = BARDOR;
      } else if (isBig) {
        length = 2;
        color = BARDG;
      }
      crescent(pos, angle, isWar ? 170 : 110, length, color, { y: 1.2, life: 0.24 });
      if (waveKind > BARD_WAVE_THIN) {
        crescent(pos, angle, 90, 1.5, isBig ? BARDO : BARDY, { y: 0.9, life: 0.32, dir: -1 });
      }
    });
  },
  bardhit(x, z, waveKind) {
    const isThin = waveKind == BARD_WAVE_THIN;
    glow(x, 1.2, z, waveKind == BARD_WAVE_WAR ? BARDOR : BARDY, { size: isThin ? 0.9 : 1.5, life: 0.16 });
    bardNotes(x, z, 0.5, waveKind == BARD_WAVE_BIG ? BARDG : BARDY, isThin ? 4 : 9);
  },
  bardcone(x, z, angle, arc, radius) {
    const origin = V(x, 0, z);
    crescent(origin, angle, arc, radius, BARDOR, { y: 0.9, life: 0.3 });
    crescent(origin, angle, arc, radius * 0.7, BARDGR, { y: 0.6, life: 0.36, dir: -1 });
    for (let streakIndex = 0; streakIndex < 14; streakIndex++) {
      const streakAngle = angle + (rnd(-arc, arc) * PI) / 360;
      const speed = rnd(6, 13);
      streak(
        x + Math.sin(streakAngle),
        rnd(0.4, 1.3),
        z + Math.cos(streakAngle),
        streakIndex % 2 ? BARDOR : 0xfff2c0,
        Math.sin(streakAngle) * speed,
        rnd(0, 2),
        Math.cos(streakAngle) * speed,
        { life: 0.24 }
      );
    }
    puff(x + Math.sin(angle) * radius * 0.6, z + Math.cos(angle) * radius * 0.6, 1.2, 0xc8b890, 6);
    quake(x, z, 0.12);
  },
  bardarm(playerIndex) {
    onPl(playerIndex, (pos) => {
      decal('rune', pos.x, pos.z, 1.8, BARDY, { life: 0.6, spin: 7, follow: pos, from: 0.3 });
      bardNotes(pos.x, pos.z, 1, BARDB, 14);
    });
  },
  bardheal(x, z, radius) {
    bardWaves(x, z, radius, 0x70ff90, BARDY);
    bardNotes(x, z, radius, 0x90ffb0, 28);
  },
  barddance(x, z, radius) {
    bardWaves(x, z, radius, BARDDN, BARDDN2);
    decal('rune', x, z, radius, BARDDN, { life: 0.8, spin: 8, alpha: 0.6 });
    bardNotes(x, z, radius, BARDDN2, 28);
  },
  bardbeat(x, z, radius) {
    bardWaves(x, z, radius, BARDGR, BARDPK);
    quake(x, z, 0.1);
  },
  barddrums(x, z, radius) {
    bardWaves(x, z, radius * 1.2, BARDPK, BARDGR);
    shockFx(x, z, radius, BARDPK);
    bardNotes(x, z, radius, BARDPK, 24);
    quake(x, z, 0.22);
  },
  // A buff landing on a player: 0 healing song, 1 dance, 2 drums, 3 leap.
  bardbless(playerIndex, buffKind) {
    onPl(playerIndex, (pos) => {
      const color = [0x70ff90, BARDDN, BARDPK, BARDY][buffKind];
      pillar(pos.x, pos.z, color, { r: 0.8, h: 3.5, life: 0.45, follow: pos, alpha: 0.55 });
      if (buffKind == 2) {
        decal('wave', pos.x, pos.z, 1.8, BARDGR, { from: 0.2, life: 0.5, follow: pos });
      }
      bardNotes(pos.x, pos.z, 0.7, color, 8);
    });
  },
  // Take-off, plus the landing warning around the ally that everyone can see for the whole flight.
  bardjump(x0, z0, playerIndex, radius, duration) {
    puff(x0, z0, 1, 0xc8b890, 12);
    bardNotes(x0, z0, 0.8, BARDY, 10);
    onPl(playerIndex, (pos) => {
      const warning = marker(pos.x, pos.z, radius, 0.16, BARDOR, 0.95, 0.16);
      vobj(warning, duration, (effect) => effect.m.position.set(pos.x, 0.1, pos.z));
      decal('rune', pos.x, pos.z, radius, BARDY, { life: duration, spin: 5, from: 1, alpha: 0.65, follow: pos });
    });
  },
  bardland(x, z, radius) {
    explosion(x, z, radius, 0xc87a18, 0xffe88a);
    bardWaves(x, z, radius * 1.1, BARDOR, BARDG);
    bardNotes(x, z, radius, BARDY, 30);
    quake(x, z, 0.3);
  },
});
classHooks({ end: bardEnd, tick: bardTick, playerTick: bardPlayerTick, reset: bardReset });
classHooks({
  // A stun disarms the songs waiting to be chosen.
  interrupt: (pl) => {
    pl.brSong = 0;
  },
});
// Speed multiplier of a player: dance and march buffs, and the drum channel slowdown.
function bardSpeedMult(pl) {
  const isDrumming = pl.chan && pl.chan.k == 'drums';
  return bardSpd(pl) * (isDrumming ? BARD.drums.vel : 1);
}
defClass(16, {
  skill: bardSkill,
  pose: ['raise', 'shout', 0],
  // While the songs are armed, a skill key plays that song; returns true when it handled the key.
  early: (skillIndex) => {
    if (P.brSong && !silenced(P)) {
      bardSong(skillIndex);
      return true;
    }
  },
  // Blocks the leap (returns true) when there is no ally to jump to.
  guard: (skillIndex) => {
    if (skillIndex == 2 && !bardLeapTarget()) {
      if (P === LP) {
        pop(P.p, lk('float.no_ally_target'), '#ffd84a');
      }
      return true;
    }
  },
});
defDamage({ out: (attacker) => bardBoost(attacker), objects: true, in: () => 1 - bardCut(P) });
defDamage({ out: (attacker, target) => bardVuln(target) });
defSpeed(bardSpeedMult);
defShield(numShield('brSh', { order: 3, color: '#ffe88a' }));
defStatus({
  fields: { slowBd: 0, slowBdk: 1, vulT: 0, vulK: 0 },
  holds: ['slowBd'],
  tick: bardStatus,
  slow: (target) => (target.slowBd > 0 ? target.slowBdk : null),
});
defClass(16, { attack: bardAttack });
defAttackSpeed(() => bardBoost(P));
// Skill tooltips: tables arrive already resolved at the skill's level (see tipS2).
defClass(16, {
  tips: ({ BARD }) => [
    [tl('skill.magic_song'), tl('skill.bard_song_desc', [bardSongList()])],
    [
      tl('skill.war_drums'),
      tl('skill.bard_drums_desc', [
        rt(BARD.drums.channel),
        nr(BARD.drums.vel * 100),
        BARD.drums.radius,
        nr(BARD.drums.boost * 100),
        rt(BARD.drums.boostDur),
        nr(BARD.drums.resist * 100),
        rt(BARD.drums.resistDur),
        nr(BARD.drums.calm * 100),
        rt(BARD.drums.calmDur),
      ]),
    ],
    [
      tl('skill.musical_leap'),
      tl('skill.bard_leap_desc', [
        BARD.leap.range,
        rt(BARD.leap.air),
        nr(bardLeapRed(BARD.leap) * 100),
        apPt(BARD.leap.apReduction),
        rt(BARD.leap.reductionDur),
        rt(BARD.leap.passDur),
        BARD.leap.radius,
        nr(BARD.leap.vulnerable * 100),
        rt(BARD.leap.vulnerableDur),
        nr(BARD.leap.songCdCut * 100),
      ]),
    ],
  ],
});
defClass(16, { basicTip: () => bardBasicText() });
// Damage type and scaling of each source, and the AP ratio of the caster basic attack.
defClass(16, { damageStyle: BARD_DAMAGE, basicAp: () => BARD.combo.ap });
defClass(16, { weaponName: 'levelup.bard_guitar' });

// Aim preview: free line for the war song while songs are armed; otherwise the leap shows the ally it would pick.
function bardAimSpec(skillIndex) {
  if (LP.brSong) {
    if (skillIndex !== 0) {
      return null;
    }
    return { line: BARD.war.length, wide: BARD.war.width, free: 1, c: 0xff8a2a };
  }
  if (skillIndex === 2) {
    return { ally: 1, r: BARD.leap.radius, tg: bardLeapTarget, near: bardLeapNear, c: 0xff8a2a };
  }
  return null;
}

// While choosing a song the three keys show the songs (free); returns their label keys, or null for normal keys.
function bardAlternateKit(player) {
  return player.brSong ? SONG_KEYS : null;
}

// Tooltip of a skill key while choosing a song; returns null for the normal tooltip.
function bardAlternateTip(skillIndex) {
  return P.brSong ? bardSongTip(skillIndex) : null;
}

defClass(16, {
  mesh: 21,
  // The guitar hangs across the body from a mount group; the figure keeps it as userData.guitar.
  mount: guitarMount,
  mountKey: 'guitar',
  aim: bardAimSpec,
  altKit: bardAlternateKit,
  tipAlt: bardAlternateTip,
  bot: bardBot,
});
// Passive slot: ic icon, n name, d() text, st(p) -> {v: counter, f: 0..1 fill} while active, else null.
defClass(16, {
  passive: {
    ic: '🎼',
    n: tl('passive.musical_sonata'),
    d: () => {
      const passiveRow = BARD.passive;
      return tl('passive.every_unit_hit_by_your_skills', [
        passiveRow.max,
        passiveRow.dur,
        dec(passiveRow.regen),
        passiveRow.apRegen * 100,
        dec(bardStackRegen(P)),
        dec(passiveRow.radius),
        dec(bardStacks(P) * bardStackRegen(P)),
        nr(bardStackMana(1) * 100),
        nr(bardStackMana(passiveRow.max) * 100),
        nr(bardStackMana(bardStacks(P)) * 100),
        supportScalingOf(P.w, 'p'),
      ]);
    },
    st: (pl) => (bardStacks(pl) ? { v: '×' + bardStacks(pl), f: pl.brPT / (BARD.passive.dur * TS) } : null),
  },
});
// Buff icons (see buffList): added for any player carrying the state; the first number is the sort order.
defBuffs(36, (buffList, formatSeconds) => {
  const drumsRow = nv(BARD.drums, 1);
  if (P.brSpdT > 0) {
    buffList.push({
      id: 'brsp',
      ic: '💃',
      n: tl('skill.movement_dance'),
      v: '+' + nr(P.brSpdK * 100) + '%',
      t: P.brSpdT,
      T: BARD.dance.dur * TS,
      c: '#b09cff',
      tip: tl('buff.bard_dance', [nr(P.brSpdK * 100), formatSeconds(P.brSpdT)]),
    });
  }
  if (P.brDance > 0) {
    buffList.push({
      id: 'brat',
      ic: '🎸',
      n: tl('buff.bard_finales_name'),
      v: '×' + P.brDance,
      t: P.brDanceT,
      T: BARD.dance.attackDur * TS,
      c: '#d8a010',
      tip: tl('buff.bard_finales', [P.brDance, formatSeconds(P.brDanceT)]),
    });
  }
  if (P.brBoostT > 0) {
    buffList.push({
      id: 'brbo',
      ic: '🥁',
      n: tl('buff.bard_boost_name'),
      v: '+' + nr(P.brBoostK * 100) + '%',
      t: P.brBoostT,
      T: drumsRow.boostDur * TS,
      c: '#ff8ac8',
      tip: tl('buff.bard_boost', [nr(P.brBoostK * 100), formatSeconds(P.brBoostT)]),
    });
  }
  if (P.brResT > 0) {
    buffList.push({
      id: 'brre',
      ic: '🛡️',
      n: tl('buff.bard_resist_name'),
      v: nr(P.brResK * 100) + '%',
      t: P.brResT,
      T: drumsRow.resistDur * TS,
      c: '#b8bcc4',
      tip: tl('buff.bard_resist', [nr(P.brResK * 100), formatSeconds(P.brResT)]),
    });
  }
  if (P.brCalmT > 0) {
    buffList.push({
      id: 'brca',
      ic: '👟',
      n: tl('buff.bard_march_name'),
      v: '+' + nr(P.brCalmK * 100) + '%',
      t: P.brCalmT,
      T: drumsRow.calmDur * TS,
      c: '#9cffb0',
      tip: tl('buff.bard_march', [nr(P.brCalmK * 100), formatSeconds(P.brCalmT)]),
    });
  }
  if (P.brRedT > 0) {
    buffList.push({
      id: 'brrd',
      ic: '🎵',
      n: tl('buff.bard_guard_name'),
      v: '−' + nr(P.brRedK * 100) + '%',
      t: P.brRedT,
      T: BARD.leap.reductionDur * TS,
      c: '#ffd84a',
      tip: tl('buff.bard_guard', [nr(P.brRedK * 100), formatSeconds(P.brRedT)]),
    });
  }
  if (P.brPassT > 0) {
    buffList.push({
      id: 'brpa',
      ic: '🌫️',
      n: tl('buff.bard_pass_name'),
      v: '',
      t: P.brPassT,
      T: BARD.leap.passDur * TS,
      c: '#8fdcff',
      tip: tl('buff.bard_pass', [formatSeconds(P.brPassT)]),
    });
  }
  if (P.brMpK > 0) {
    buffList.push({
      id: 'brmp',
      ic: '🎼',
      n: tl('passive.musical_sonata'),
      v: '+' + nr(P.brMpK * 100) + '%',
      t: null,
      c: '#8fdcff',
      tip: tl('buff.bard_sonata', [nr(P.brMpK * 100)]),
    });
  }
  if (P.brHotT > 0) {
    buffList.push({
      id: 'brho',
      ic: '🎶',
      n: tl('skill.healing_song'),
      v: '+' + nr(P.brHotL),
      t: P.brHotT,
      T: BARD.heal.healDur * TS,
      c: '#70ff90',
      tip: tl('buff.bard_healing', [nr(P.brHotL), formatSeconds(P.brHotT)]),
    });
  }
  if (P.brSh > 0) {
    buffList.push({
      id: 'brsh',
      ic: '🛡',
      n: tl('buff.bard_shield_name'),
      v: '' + nr(P.brSh),
      t: P.brShT,
      T: BARD.heal.shieldDur * TS,
      c: '#ffe88a',
      tip: tl('buff.bard_shield', [nr(P.brSh), formatSeconds(P.brShT)]),
    });
  }
  if (P.brVulD > 0) {
    buffList.push({
      id: 'brvu',
      ic: '🎯',
      n: tl('buff.bard_exposed_name'),
      v: '+' + nr(P.brVulK * 100) + '%',
      t: P.brVulD,
      T: BARD.leap.vulnerableDur * TS,
      c: '#ff7060',
      tip: tl('buff.bard_exposed', [nr(P.brVulK * 100), formatSeconds(P.brVulD)]),
    });
  }
});
