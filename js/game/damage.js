// XP, damage, defeat and disconnects.
function gain(x) {
  for (const pl of PL) {
    withP(pl, () => gain1(x));
  }
}
// Level-up gains as an lk spec (js/net/sync.js), so each client shows its own language.
const lvlGainTxt = () => {
  const classBase = CLASS_BASE[P.w];
  const gains = [
    classBase.hpLv, // max health
    classBase.dmgLv, // attack damage
    classBase.mpLv, // max mana
    classBase.hpRLv, // health regen
    classBase.mpRLv, // mana regen
    Math.round(CHARACTER.healPerLevel * 100), // restored percent
  ];
  let text = lk('msg.level_gains', gains);
  if (classBase.apLv > 0) {
    text = lk('msg.level_gains_ap', [...gains, classBase.apLv]);
  }
  if (classBase.armorLv > 0) {
    text = lk('msg.level_gains_armor', [text, classBase.armorLv]);
  }
  if (classBase.mrLv > 0) {
    text = lk('msg.level_gains_magic_resist', [text, classBase.mrLv]);
  }
  return text;
};
// Skill points: no skill passes SK_MAX; points that can't be spent are dropped so the panel never gets stuck.
const freeLv = (pl) => pl.up.reduce((n, u) => n + SK_MAX - u, 0),
  capPend = (pl) => {
    pl.pend = Math.max(0, Math.min(pl.pend, freeLv(pl)));
  };
// Spends pending points on random non-maxed skills (bots, panel-less players); arena bots follow botBuild instead.
function autoSpend(pl) {
  capPend(pl);
  const t = typeof botBuild == 'function' && botBuild(pl);
  while (pl.pend > 0) {
    const o = [0, 1, 2].filter((i) => pl.up[i] < SK_MAX),
      n = pl.up[0] + pl.up[1] + pl.up[2] + 1;
    const i =
      t && o.length
        ? o.reduce((a, b) => (t[b] - pl.up[b] / n > t[a] - pl.up[a] / n ? b : a))
        : o[(Math.random() * o.length) | 0];
    pl.up[i]++;
    pl.pend--;
  }
}
function gain1(x) {
  if (ARENA.on) {
    return;
  }
  const B0 = CHARACTER;
  P.xp += x;
  while (P.xp >= P.nx) {
    P.xp -= P.nx;
    P.nx = Math.round(P.nx * B0.xpGrowth);
    P.lvl++;
    P.max += CLASS_BASE[P.w].hpLv;
    const h = Math.min(P.max, P.hp + P.max * B0.healPerLevel) - P.hp;
    P.hp += h;
    if (!P.down) {
      healShow(P, h);
    }
    P.dmg += CLASS_BASE[P.w].dmgLv;
    P.ap += CLASS_BASE[P.w].apLv;
    P.pend++;
    capPend(P);
    V_('lvl', pid());
    P.mmp += CLASS_BASE[P.w].mpLv;
    regenLv(P);
    resistLv(P);
    P.mp = Math.min(P.mmp, P.mp + P.mmp * B0.healPerLevel);
    const lm = lk('msg.level_up', [P.lvl, lvlGainTxt()]);
    if (P === LP) {
      localOnly(() => {
        showMsg(lm, 2400);
      });
    } else if (!P.bot) {
      emit('msg', [lm, 2400], P.slot);
    }
  }
  if (P.pend) {
    if (P !== LP) {
      if (P.bot || !ONLINE()) {
        autoSpend(P);
      }
    } else if (!paused) {
      levelUp();
    }
  }
}
// Damage a supply crate takes from the current hit: an ability breaks it outright, a basic hit takes half its health
// (always 2 basic hits), and anything else (passives, items, damage over time) does nothing.
function crateDamage(crate, isDot) {
  if (/^s\d/.test(TSRC || '')) {
    return crate.hp;
  }
  if (isDot || (TSRC && TSRC != 'b')) {
    return 0;
  }
  return crate.max / 2 + 1e-6;
}
// Damage number color of a normal hit, by damage type.
const DAMAGE_COLORS = {
  AD: '#ff5a4a', // physical: red
  AP: '#c9a0ff', // magic: light violet
};
let resistIgnoreShare = 0; // share (0..1) of the target's armor/magic resist ignored by the hit being applied
// Runs applyDamage with its hits ignoring the given share of the target's armor or magic resist.
function withResistIgnore(share, applyDamage) {
  const previousShare = resistIgnoreShare;
  resistIgnoreShare = share;
  try {
    return applyDamage();
  } finally {
    resistIgnoreShare = previousShare;
  }
}
// Share of a hit that gets through the target's armor or magic resist (points), capped by RESISTANCE.cap.
function resistMultiplier(points) {
  const reduction = Math.max(0, points || 0) * (1 - resistIgnoreShare) * RESISTANCE.perPoint;
  return 1 - Math.min(1, RESISTANCE.cap, reduction);
}
// Armor (AD hits) or magic resist (AP hits) points of monster type enemyType; 0 when it has no defense row or the hit is true damage.
function monsterResist(enemyType, damageType) {
  const defense = MONSTER_DEFENSE[enemyType.n];
  if (!defense || damageType === 'TRUE') {
    return 0;
  }
  if (damageType === 'AD') {
    return defense.armor;
  }
  return defense.magicResist;
}
// Damage type of the basic attack or shot of monster enemy.
function monsterAttackType(enemy) {
  const defense = enemy && enemy.t && MONSTER_DEFENSE[enemy.t.n];
  return (defense && defense.attack) || 'AD';
}
// P damages enemy e by d. isDot: damage over time (green number, no impact). Direct hits can crit unless canCrit is false.
function hurt(e, d, isDot = false, canCrit = true) {
  const crit = canCrit && !isDot && Math.random() < (P.crit || 0);
  if (crit) {
    d *= CHARACTER.critMult;
  }
  const hk = isDot ? 0 : HIT_KIND;
  HIT_KIND = 0;
  if (e.tot) {
    return totHurt(e, d, crit, isDot, hk);
  }
  if (e.skel) {
    return skelHurt(e, d, crit, isDot, hk);
  }
  if (e.pvp) {
    return pvpHurt(e, d, crit, isDot, hk);
  }
  if (e.dead) {
    return;
  }
  if (enraged(e)) {
    d *= NPC_ABILITIES.bruteFury.damageReceived;
  }
  d *= outMult(P, e, isDot);
  const damageType = hitDamageType(P.w);
  if (!e.t.crate) {
    d *= resistMultiplier(monsterResist(e.t, damageType));
  }
  if (e.t.crate && !e.t.dummy) {
    d = crateDamage(e, isDot);
    if (d <= 0) {
      return;
    }
  }
  if (!SKHIT) {
    necroFocus(e);
  }
  if (!e.t.crate) {
    const a = Math.min(d, Math.max(0, e.hp));
    P.dd = (P.dd || 0) + a;
    tmDmg(a);
  }
  e.hp -= d;
  if (e.t.dummy) {
    e.hp = e.max;
    dummyRecordHit(e, d);
  }
  if (crit) {
    V_('crit', e.g.position.x, e.g.position.z);
  }
  if (P.ls > 0 && !e.t.crate) {
    lifestealHeal(P, d * (P.lsr || 0));
  }
  if (vampOf(P) > 0 && !e.t.crate && !P.down) {
    tmHeal(P, d * vampOf(P), 'p');
  }
  e.fl = silentHurtSound ? BURN_HIT_FLASH : 0.1;
  if (silentHurtSound) {
    burst(e.g.position, 0xff7a20, 4);
  }
  if (!isDot) {
    burst(e.g.position, 0xffd070, 3);
    if (hk) {
      hitFx(e, hk, crit, e.hp <= 0);
    } else {
      SFX.hit();
    }
  }
  let popColor = DAMAGE_COLORS[damageType];
  let popKind = '';
  if (isDot) {
    popColor = silentHurtSound ? '#ff8a30' : '#8be04a';
    popKind = 'dot';
  } else if (crit) {
    popColor = '#ffd24a';
    popKind = 'crit';
  }
  pop(e.g.position, Math.round(d), popColor, popKind);
  if (e.hp <= 0) {
    e.dead = 1;
    SFX.die();
    if (e.t.crate) {
      const n = 3 + ((Math.random() * 4) | 0);
      for (let i = 0; i < n; i++) {
        drop(e.g.position.clone().add(V(rnd(-0.8, 0.8), 0, rnd(-0.8, 0.8))));
      }
      burst(e.g.position, 0x9a6a3a, 14);
      burst(e.g.position, 0x5a3a1a, 8);
      removeEnemy(e);
    } else {
      for (let i = 0, n = coinsFor(e.ti); i < n; i++) {
        drop(i ? e.g.position.clone().add(V(rnd(-0.8, 0.8), 0, rnd(-0.8, 0.8))) : e.g.position);
      }
      kills++;
      P.kills = (P.kills || 0) + 1;
      tmKill();
      gain(e.t.xp);
      burst(e.g.position, e.t.c);
      ragdoll(e);
      removeEnemy(e, true);
    }
    if (P.killHeal) {
      tmHeal(P, P.killHeal || 0, 'x');
    }
  }
}
// Timed shields (Stoneskin, Bone shield, war potion, Twin shield) and all shields plus the permanent pool.
const tmpShield = (pl) => SHIELDS.reduce((n, s) => n + (s.timed ? s.get(pl) : 0), 0);
const shieldOf = (pl) => SHIELDS.reduce((n, s) => n + s.get(pl), 0);
// Shatters every shield of P at once; Stoneskin and Bone shield still set off their blast.
function breakShields() {
  for (const s of SHIELDS) {
    if (s.get(P) > 0 && s.broke) {
      s.broke(P);
    }
    s.clear(P);
  }
  V_('absorb', pid(), 1);
  pop(P.p, lk('fx.shield_broken'), '#ffe040');
}
const BURN_HIT_FLASH = 0.22; // seconds of hit flash on a burn tick (longer than a normal hit so it reads between ticks)
// True while a burn tick is applied: the burning loop is its only sound (the hit flash and sparks still play).
let silentHurtSound = false;
// Runs applyDamage with the hurt grunt muted (used by Firestarter burn ticks).
function withSilentHurt(applyDamage) {
  silentHurtSound = true;
  try {
    applyDamage();
  } finally {
    silentHurtSound = false;
  }
}
// Damage taken by P. kind: 'melee' | 'proj' | 'dot' | 'skill'. 'AD' damage is reduced by armor, 'AP' by magic resist,
// 'TRUE' by neither.
function hurtP(d, kind, damageType = 'AP', ignoreCap = false) {
  if (airborne(P) || P.dash > 0 || P.inv > 0 || P.cube > 0 || P.down || (P.dv && P.dv.god)) {
    return;
  }
  onHurtMods(kind);
  if (!silentHurtSound) {
    SFX.hurt();
  }
  let resist = P.mr;
  if (damageType === 'AD') {
    resist = P.armor;
  } else if (damageType === 'TRUE') {
    resist = 0;
  }
  d = d * (1 - (P.dmgReduce || 0)) * resistMultiplier(resist) * inMult(kind);
  d = absorbDamage(d);
  if (d <= 0) {
    return;
  }
  if (!ignoreCap) {
    d = capHit(d);
  }
  tmOf(P).taken += Math.min(d, Math.max(0, P.hp));
  P.hp -= d;
  P.hit = silentHurtSound ? BURN_HIT_FLASH : 0.15;
  if (silentHurtSound) {
    burst(P.p, 0xff7a20, 4);
  }
  V_('hurt', pid());
  pop(P.p, Math.round(d), DAMAGE_COLORS[damageType]);
  if (P.hp <= 0) {
    pDown();
  }
}
function pDown() {
  P.hp = 0;
  P.down = true;
  P.downs = (P.downs || 0) + 1;
  tmOf(P).deaths++;
  P.rev = 0;
  P.sh = 0;
  P.soul = null;
  P.regs = [];
  P.unt = 0;
  classDown(P);
  P.trT = 0;
  P.warT = 0;
  P.potSh = 0;
  pDeath();
  if (!defeatCheck()) {
    const fm = lk('msg.downed_coop', [REVIVE_S]);
    if (P === LP) {
      localOnly(() => showMsg(fm, 3000));
    } else if (!P.bot) {
      emit('msg', [fm, 3000], P.slot);
    }
  }
}
function defeatCheck() {
  if (ARENA.on) {
    return arenaDown();
  }
  if (state == 'over' || state == 'menu' || !PL.every((o) => o.down)) {
    return false;
  }
  state = 'over';
  overT = T;
  tmEnd('lose');
  SFX.over();
  showMsg(lk('msg.defeat', [wave, kills, lk(ONLINE() ? 'msg.tap_to_continue' : 'msg.tap_to_retry')]), 0, 1);
  return true;
}
// Marks a player as gone from the match (disconnect or kick); `includeBots` also lets it remove a bot.
function dropPlayer(slot, includeBots = false) {
  const pl = PL.find((o) => o.slot == slot && (includeBots || !o.bot));
  if (!pl || pl.gone) {
    return;
  }
  pl.gone = true;
  pl.inp.mv.set(0, 0, 0);
  pl.inp.atk = false;
  if (!pl.down) {
    pl.down = true;
    pl.hp = 0;
  }
  pl.g.visible = false;
  pl.bar.visible = false;
  if (pl.nt) {
    pl.nt.style.display = 'none';
  }
  chargeCancel(pl);
  if (!pl.bot) {
    showMsg(
      lk('msg.player_disconnected', [pl.name ? String(pl.name).replace(/[<>&]/g, '') : lk('lobby.a_player')]),
      2500
    );
  }
  defeatCheck();
  checkShopGo();
}
function natBoom(p, d) {
  const r = DRUID.orb.radius;
  ring(p.x, p.z, r, 0x40e060);
  burst(p, 0x40e060, 10);
  eachE(
    p.x,
    p.z,
    r,
    (e) => {
      basicHurt(e, d * rnd(0.85, 1.15));
      e.slow2 = DRUID.orb.slowDur * TS;
    },
    true
  );
}
function whirlTick(dt) {
  const w = P.wh;
  if (!w) {
    return;
  }
  w.t -= dt;
  while (w.t <= 0 && w.n > 0) {
    w.n--;
    w.t += w.iv;
    V_('whirl', pid(), Math.min(w.r, 8));
    ring(P.p.x, P.p.z, Math.min(w.r, 22), 0xff8a30);
    SFX.axewhirl();
    for (const e of E) {
      if (!e.dead && P.p.distanceTo(e.g.position) < w.r) {
        hurt(e, w.d);
      }
    }
  }
  if (w.n <= 0) {
    P.wh = null;
  }
}
// Seconds without damage after which a training dummy's combo ends.
const DUMMY_COMBO_WINDOW = 1.5;
// Training dummy: records damage d as the last hit and adds it to the running combo.
function dummyRecordHit(dummy, damage) {
  dummy.lastHit = damage;
  dummy.combo = (dummy.combo || 0) + damage;
  dummy.comboTimer = DUMMY_COMBO_WINDOW;
}
// Training dummy: ticks the combo timer and shows the last hit and "COMBO: n" above the dummy.
function dummyReadoutTick(dummy, dt) {
  if (dummy.comboTimer > 0) {
    dummy.comboTimer -= dt;
    if (dummy.comboTimer <= 0) {
      dummy.combo = 0;
    }
  }
  if (!dummy.lastHit) {
    return;
  }
  if (!dummy.readout) {
    const readout = document.createElement('div');
    readout.className = 'dummy-readout';
    readout.innerHTML = '<div class="dummy-hit"></div><div class="dummy-combo"></div>';
    document.body.appendChild(readout);
    dummy.readout = readout;
  }
  const readout = dummy.readout;
  readout.children[0].textContent = '-' + Math.round(dummy.lastHit);
  const isComboActive = dummy.combo > 0;
  readout.children[1].textContent = isComboActive ? tl('dummy.combo', [Math.round(dummy.combo)]) : '';
}
// Training dummy: pins its readout above the dummy using the final camera of this frame.
function dummyReadoutPlace(dummy) {
  if (!dummy.readout || dummy.dead) {
    return;
  }
  cam.updateMatrixWorld();
  const point = dummy.g.position.clone();
  point.y += 2.6 * dummy.t.s;
  point.project(cam);
  dummy.readout.style.left = ((point.x + 1) / 2) * innerWidth + 'px';
  dummy.readout.style.top = ((1 - point.y) / 2) * innerHeight + 'px';
}
// Training dummy: removes its on-screen readout.
function dummyReadoutRemove(dummy) {
  if (dummy.readout) {
    dummy.readout.remove();
    dummy.readout = null;
  }
}
