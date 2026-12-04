// Arena PvP: free-for-all (each player a team) or red vs blue; the last team standing wins a round, ARENA.WIN rounds win.
// The host simulates everything; guests get the score in snapshots ('ar') and messages through the event queue.
// Each player has a proxy in E (the enemy list) so every weapon/skill/projectile hits opponents without per-class code.
// A proxy reads as dead to its own team (P = acting player); hurt() hands its damage to pvpHurt, which applies it
// to the real player through hurtP (dash, armor, shields...). ARENA_* numbers come from constants/orc_stats.js via classes.js.
// ARENA_HEAL scales heals/shields in the arena (they are fractions of max health, so ~3x stronger than in waves; arHeal()).
// ARENA_CLS: per-class outgoing damage multiplier (spear, ice, necromancer untuned), from the 1v1 duel simulation.
// ARENA_STANCE / ARENA_WARCUT: weaker damage cuts than in waves.
// ARENA_POIS_AS / ARENA_POIS_T: poisoned-arrows frenzy (attack-interval multiplier; seconds in game time units, x TS).
// ARENA_SKL: extra multiplier for skill damage only (telemetry source s0..s2), to tune skills apart from basics.
const arSkl = (w) => (/^s\d/.test(TSRC || '') ? ARENA_SKL[w] || 1 : 1);
const arHeal = () => (ARENA.on ? ARENA_HEAL : 1);
// A stun cancels everything pl is doing: charges, channels, spins, dashes and every class skill in progress.
// Effects already launched (projectiles, zones, totems) and timed buffs stay.
function interruptActions(pl) {
  withP(pl, () => {
    chargeCancel(P);
    P.chan = null;
    P.cast = null;
    P.spin = 0;
    P.wh = null;
    P.dash = 0;
    P.dest = null;
    P.aimT = 0;
    P.sw = 0;
    P.rgSw = 0;
    classInterrupt(P);
  });
}
// CC lands at ARENA_CC strength (a 2 s stun on a monster is 1 s on a player).
// A new stun/root/fear also cancels lunge and wind channels; re-applying while already rooted doesn't.
const ccSet = (o, k, v) => {
  if (v > 0 && o.pl) {
    if (o.pl.chan && o.pl.chan.k == 'lunge') {
      o.pl.chan = null;
    }
    windCancel(o.pl);
  }
  o[k] = v > o[k] ? o[k] + (v - o[k]) * ARENA_CC * (o.pl && o.pl.brResT > 0 ? 1 - o.pl.brResK : 1) : v;
  const isStun = k == '_st' && v > 0;
  if (isStun && o.pl) {
    interruptActions(o.pl);
  }
};
function pvpProxy(pl) {
  return {
    pl,
    pvp: 1,
    id: -1 - pl.slot,
    ti: -1,
    g: pl.g,
    cr: PCR,
    t: { s: 1, pvp: 1 },
    pz: [],
    pa: 0,
    pt: 0,
    dots: [],
    side: 1,
    ph: 0,
    fl: 0,
    sw: 0,
    ms: 1,
    ap: 0,
    slow: 0,
    slow2: 0,
    ...statusDefaults(),
    _st: 0,
    _rt: 0,
    _dz: 0,
    src: null,
    get gone() {
      return !ARENA.on || state != 'play' || pl.down || pl.gone || pl.cube > 0 || airborne(pl);
    },
    get dead() {
      return this.gone || !P || P.team === pl.team;
    },
    set dead(v) {},
    get hp() {
      return pl.hp;
    },
    set hp(v) {},
    get max() {
      return pl.max;
    },
    set max(v) {},
    get stun() {
      return this._st;
    },
    set stun(v) {
      ccSet(this, '_st', v);
    },
    get sil() {
      return this._sil;
    },
    set sil(v) {
      ccSet(this, '_sil', v);
      silenceCut(pl);
    },
    get fear() {
      return this._fear;
    },
    set fear(v) {
      ccSet(this, '_fear', v);
    },
    get root() {
      return this._rt;
    },
    set root(v) {
      ccSet(this, '_rt', v);
    },
    get dz() {
      return this._dz;
    },
    set dz(v) {
      ccSet(this, '_dz', v);
    },
  };
}
// Runs as the attacker (P); mirrors the attacker side of hurt(): bonuses, damage credit, vampirism, lifesteal.
function pvpHurt(e, d, crit, q, hk) {
  const isBasicHit = hk > 0;
  const A = P,
    Vt = e.pl;
  if (e.dead || A === Vt || ARENA.frz > 0) {
    return;
  }
  if (!DGPURE) {
    d *= ARENA_DMG * (ARENA_CLS[A.w] || 1) * arSkl(A.w) * outMult(A, e, q);
  }
  if (!q) {
    e.src = A;
    if (!SKHIT) {
      classArenaHit(A, e);
    }
  }
  const pool = () => Vt.hp + shieldOf(Vt),
    b = pool();
  const near = dist(A.p, Vt.p) < 4;
  Vt.lastBy = A;
  withP(Vt, () => {
    if (!q) {
      necroFocus(A.pvpE);
    }
    hurtP(d, q ? 'dot' : SKHIT || near ? 'melee' : 'proj', isBasicHit);
  });
  const dealt = Math.max(0, b - pool());
  if (!dealt) {
    return;
  }
  if (!q) {
    burst(Vt.p, 0xffd070, 3);
    if (crit === true) {
      V_('crit', Vt.p.x, Vt.p.z);
    }
    if (hk || isSkillHit()) {
      hitFx(e, hk, crit === true, !!Vt.down);
    }
  }
  pvpCredit(A, Vt, dealt);
}
// Damage, vampirism, lifesteal and kill owed to A (running as A).
function pvpCredit(A, Vt, dealt) {
  A.dd = (A.dd || 0) + dealt;
  tmDmg(dealt);
  if (!A.down) {
    for (const [k, s] of [
      // [heal share, telemetry source tag]
      [A.ls > 0 ? A.lsr || 0 : 0, 's0'], // lifesteal
      [vampOf(A), 'p'], // class vampirism
    ]) {
      if (k > 0) {
        tmHeal(A, dealt * k, s);
      }
    }
  }
  if (Vt.down) {
    A.kills = (A.kills || 0) + 1;
    tmKill();
    killFeed(A, Vt);
    if (A.killHeal) {
      tmHeal(A, A.killHeal, 'x');
    }
  }
}

const plName = (pl) => String((pl && pl.name) || tl('lobby.gladiator')).replace(/[<>&"']/g, '');
// Kill announcement: top banner (3 s, then fades) plus a chat line. The host calls killFeed; guests run killShow on 'kill'.
const KILL_MS = 3000,
  KILL_FADE_MS = 600,
  KILL_MAX = 4;
const teamCss = (pl) => '#' + teamCol(pl.team).toString(16).padStart(6, '0');
function killShow(ks, vs) {
  const a = PL.find((p) => p.slot === ks),
    v = PL.find((p) => p.slot === vs);
  if (!a || !v || REPLAY.amb) {
    return;
  } // menu background replay: no banners
  const box = $('killfeed'),
    row = document.createElement('div'),
    nm = (pl) => {
      const b = document.createElement('b');
      b.textContent = plName(pl);
      b.style.color = teamCss(pl);
      return b;
    };
  row.append('⚔ ', nm(a), ' ' + tl('lobby.killed'), nm(v));
  box.append(row);
  while (box.children.length > KILL_MAX) {
    box.firstChild.remove();
  }
  setTimeout(() => {
    row.classList.add('out');
    setTimeout(() => row.remove(), KILL_FADE_MS);
  }, KILL_MS);
  if (!REPLAY.on && window.chatKill) {
    chatKill(a, v);
  }
}
function killFeed(A, V) {
  killShow(A.slot, V.slot);
  emit('kill', [A.slot, V.slot]);
}
// Teams still in the match (someone connected), and those with someone standing.
const arenaTeams = (ok = (p) => !p.gone) => [...new Set(PL.filter(ok).map((p) => p.team))];
// Winner label: a player name (string) or, for a team, an lk spec (js/net/sync.js) so each client reads its own language.
const teamLabel = (t) => {
  const tm = PL.filter((p) => p.team === t);
  return ARENA.mode == 1 || tm.length == 1 ? plName(tm[0]) : lk(t ? 'arena.team_blue' : 'arena.team_red');
};
const scoreTxt = () =>
  ARENA.mode == 1
    ? PL.filter((p) => !p.gone)
        .map((p) => plName(p) + ' ' + ARENA.score[p.team])
        .join(' · ')
    : TEAMI[0] + ' ' + ARENA.score[0] + ' – ' + ARENA.score[1] + ' ' + TEAMI[1];
function arenaHud() {
  return tl('arena.hud', [tl(ARENA.mode == 1 ? 'arena.ffa' : 'arena.teams'), Math.max(1, ARENA.round), scoreTxt()]);
}

// Arena replacement of defeatCheck (from hurtP with P = fallen player, and on disconnects).
// Always true so hurtP skips the co-op "an ally can revive you" message.
function arenaDown() {
  if (state != 'play' || ARENA.next > 0) {
    return true;
  }
  const alive = arenaTeams((p) => !p.down && !p.gone);
  if (alive.length > 1) {
    if (P && P.down && !P.gone) {
      const m = lk('msg.downed_arena');
      if (P === LP) {
        localOnly(() => showMsg(m, 2500));
      } else if (!P.bot) {
        emit('msg', [m, 2500], P.slot);
      }
    }
    return true;
  }
  const w = alive.length ? alive[0] : -1;
  if (w >= 0) {
    ARENA.score[w]++;
  }
  flRound(w);
  if (w >= 0 && ARENA.score[w] >= ARENA.WIN) {
    arenaEnd(w);
  } else {
    showMsg(w < 0 ? lk('arena.draw', [scoreTxt()]) : lk('arena.round_to', [teamLabel(w), scoreTxt()]), 2600);
    ARENA.next = 3;
  }
  return true;
}
// why: optional i18n key of the reason, shown above the score.
function arenaEnd(w, why) {
  state = 'over';
  overT = T;
  tmEnd('end', w);
  SFX.lvlUp();
  const lb = teamLabel(w);
  showMsg(
    lk('arena.match_over', [
      lk(typeof lb == 'object' ? 'arena.victory_team' : 'arena.victory_player', [lb]),
      why ? lk(why) : '',
      scoreTxt(),
      lk('msg.tap_to_continue'),
    ]),
    0,
    1
  );
}

// Spawn spots: teams on opposite sides (teammates adjacent) or FFA players spread around the ring; nudged off pillars/water.
function arenaSpot(x0, z0) {
  for (let k = 0; k < 80; k++) {
    const a = k * 2.4,
      r = k * 0.18,
      x = x0 + Math.cos(a) * r,
      z = z0 + Math.sin(a) * r;
    if (ptFree(x, z, 1.1) && Math.hypot(x, z) < ARENA.R - 2) {
      return { x, z };
    }
  }
  return { x: x0, z: z0 };
}
function arenaRound() {
  const left = arenaTeams();
  if (left.length < 2) {
    return arenaEnd(left.length ? left[0] : 0, 'arena.rivals_left');
  }
  // From round 2 on, every orc levels up ARENA_LV_ROUND times: co-op level-up stat gains plus a skill point each.
  const isLevelUpRound = ARENA.round > 0 && ARENA_LV_ROUND > 0;
  if (isLevelUpRound) {
    for (const pl of PL) {
      if (pl.gone) {
        continue;
      }
      withP(pl, () => {
        for (let i = 0; i < ARENA_LV_ROUND; i++) {
          P.lvl++;
          P.max += CLASS_BASE[P.w].hpLv;
          P.dmg += CLASS_BASE[P.w].dmgLv;
          P.mmp += CLASS_BASE[P.w].mpLv;
          regenLv(P);
          P.pend++;
        }
        capPend(P);
        if (P.pend > 0 && (P.bot || (P !== LP && !ONLINE()))) {
          autoSpend(P);
        }
      });
    }
  }
  ARENA.round++;
  ARENA.next = 0;
  ARENA.frz = ARENA_SETTINGS.pickTime + ARENA_SETTINGS.readyTime;
  wipe(TO, (t) => t.g);
  wipe(PA, (a) => a.m);
  wipe(FB, (f) => f.m);
  wipe(ZN, (z) => z.m);
  wipe(AW, (a) => a.m);
  classReset();
  const ffa = PL.filter((p) => !p.gone),
    spot = new Map(),
    sd = ((ARENA.map ? FORT_SPAWN : 12) * ARENA.R) / ARENA_SETTINGS.radius; // spawn distance scales with the ring
  if (ARENA.mode == 1) {
    const ord = ffa.map((_, i) => i);
    for (let i = ord.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ord[i], ord[j]] = [ord[j], ord[i]];
    }
    ffa.forEach((pl, i) => {
      const a = PI + (ord[i] / ffa.length) * PI * 2;
      spot.set(pl, arenaSpot(Math.cos(a) * sd, Math.sin(a) * sd));
    });
  } else {
    for (const t of [0, 1]) {
      const tm = ffa.filter((p) => p.team === t),
        sx = t ? 1 : -1;
      tm.forEach((pl, i) => spot.set(pl, arenaSpot(sx * sd, (i - (tm.length - 1) / 2) * 3.5)));
    }
  }
  for (const pl of ffa) {
    const q = spot.get(pl);
    withP(pl, () => {
      if (P.down) {
        P.down = false;
        unDown();
        P.g.userData.sel.material.color.setHex(P.col);
      }
      P.hp = P.max;
      P.mp = P.mmp;
      P.sh = 0;
      P.cd = [0, 0, 0];
      P.st = P.sm;
      P.stt = 0;
      P.atk = 0;
      P.dash = 0;
      P.spin = 0;
      P.wh = null;
      P.chan = null;
      classEnd(P);
      P.cast = null;
      P.rev = P.revK = 0;
      P.dest = P.tg = null;
      P.inv = 0;
      P.trT = 0;
      P.warT = 0;
      P.potSh = 0;
      P.pois = 0;
      P.rjs = [];
      P.regs = [];
      P.poisAtkBoost = 0;
      P.ls = 0;
      P.skin = null;
      P.skinOn = false;
      P.soul = null;
      P.rg = null;
      P.cube = 0;
      P.clOn = 0;
      P.g.rotation.x = 0;
      P.fearT = 0;
      P.p.set(q.x, 0, q.z);
      P.g.rotation.y = Math.atan2(-q.x, -q.z);
      P.g.visible = true;
    });
    const e = pl.pvpE;
    if (e) {
      e._st = e._rt = e._dz = e.slow = e.slow2 = 0;
      statusReset(e);
      e.pz = [];
      e.pa = 0;
      e.tpa = null;
      e.dots = [];
      e.src = null;
    }
  }
  if (LP) {
    camF.copy(LP.p);
  }
  dirty = true;
  SFX.wave();
  showMsg(lk('arena.round_start', [ARENA.round, scoreTxt()]), 1400);
  // Played after respawning, so every client sees it on the orc's new spot.
  if (isLevelUpRound) {
    for (const pl of ffa) {
      V_('lvl', pid(pl));
    }
  }
}

// Subtle cue that every player picked: a sound and a green ring under each orc.
function allPickedCue() {
  SFX.allPicked();
  for (const pl of PL) {
    if (!pl.gone) {
      ring(pl.p.x, pl.p.z, 3, 0x6fe08a);
    }
  }
}

// Host tick replacing waveTick: countdown, between-round time, proxy status (CC timers, poison, DoTs).
function arenaTick(dt) {
  const rs = dt / TS;
  // Everyone has spent their ability points: cut the pick time short and signal it.
  const isPickPhase = ARENA.frz > ARENA_SETTINGS.readyTime;
  const hasPendingPicks = PL.some((pl) => !pl.gone && !pl.bot && pl.pend > 0);
  if (isPickPhase && !hasPendingPicks) {
    ARENA.frz = ARENA_SETTINGS.readyTime;
    allPickedCue();
    showMsg(lk('arena.countdown', [ARENA_SETTINGS.readyTime]), 700);
  }
  ARENA.pickLeft = Math.max(0, ARENA.frz - ARENA_SETTINGS.readyTime);
  if (ARENA.frz > 0) {
    const secondsBefore = Math.ceil(ARENA.frz);
    ARENA.frz -= rs;
    const secondsAfter = Math.ceil(Math.max(0, ARENA.frz));
    const isReadyPhase = secondsAfter <= ARENA_SETTINGS.readyTime;
    if (secondsAfter != secondsBefore && isReadyPhase) {
      if (secondsAfter > 0) {
        showMsg(lk('arena.countdown', [secondsAfter]), 700);
      } else {
        showMsg(lk('arena.fight'), 900);
      }
    }
  }
  if (ARENA.next > 0) {
    ARENA.next -= rs;
    if (ARENA.next <= 0) {
      arenaRound();
    }
  }
  for (const pl of PL) {
    const e = pl.pvpE;
    if (!e) {
      continue;
    }
    e._st = Math.max(0, e._st - dt);
    e._rt = Math.max(0, e._rt - dt);
    e._dz = Math.max(0, Math.min(e._dz, e._st) - dt);
    e.slow -= dt;
    e.slow2 -= dt;
    statusTick(e, dt);
    if (pl.down || pl.gone) {
      statusReset(e);
      e.pz = [];
      e.pa = 0;
      e.tpa = null;
      e.dots = [];
      continue;
    }
    const src = e.src && !e.src.gone ? e.src : PL.find((o) => o.team !== pl.team && !o.gone);
    if (src) {
      withP(src, () => {
        tickPoison(e, dt);
        dotTick(e, dt);
      });
    }
  }
}

// Gold ring on the ground marking the fighting area (host and guests).
let arenaRing = null;
function arenaRingSet(on) {
  if (arenaRing) {
    kill(arenaRing);
    arenaRing = null;
  }
  if (on) {
    arenaRing = flat(geo('Ring', ARENA.R - 0.3, ARENA.R, 96), fx(0xc88a30, 0.5, { depthWrite: false }), 0, 0.06, 0);
    S.add(arenaRing);
  }
}

// Map 0, "Colosseum": visual-only amphitheatre around the ring; the player is clamped to ARENA.R, so no collision.
let coli = null;
// Spectators on the seating: two instanced meshes (body + head), per-instance colours.
function crowd(add, R) {
  const spots = [];
  for (let i = 0; i < 5; i++) {
    const r = R + 0.5 + i * 3 + 1.5,
      h = 2.2 + i * 1.6,
      n = Math.floor((PI * 2 * r) / 1.15);
    for (let k = 0; k < n; k++) {
      if (Math.random() < 0.22) {
        continue;
      }
      const a = ((k + Math.random() * 0.5) / n) * PI * 2,
        rr = r + rnd(-0.6, 0.6);
      spots.push([Math.cos(a) * rr, h, Math.sin(a) * rr]);
    }
  }
  const cl = [0xa03030, 0x3a5fa0, 0x4a8a48, 0xc8a040, 0x7a4a8a, 0xd8d0c0, 0x8a5a30, 0x2e6a6a],
    sk = [0xe0b890, 0xc89468, 0x9a6a44, 0x6e4a30],
    mat = () => new THREE.MeshLambertMaterial({ color: 0xffffff });
  const bo = new THREE.InstancedMesh(geo('Cylinder', 0.26, 0.32, 0.95, 6), mat(), spots.length),
    hd = new THREE.InstancedMesh(geo('Sphere', 0.21, 8, 6), mat(), spots.length),
    m = new THREE.Matrix4(),
    c = new THREE.Color();
  spots.forEach(([x, y, z], j) => {
    const up = Math.random() < 0.25 ? 0.12 : 0;
    m.makeTranslation(x, y + 0.48 + up, z);
    bo.setMatrixAt(j, m);
    bo.setColorAt(j, c.setHex(cl[(Math.random() * cl.length) | 0]).multiplyScalar(0.38 + Math.random() * 0.3));
    m.makeTranslation(x, y + 1.17 + up, z);
    hd.setMatrixAt(j, m);
    hd.setColorAt(j, c.setHex(sk[(Math.random() * sk.length) | 0]).multiplyScalar(0.5));
  });
  bo.frustumCulled = hd.frustumCulled = false;
  add(bo);
  add(hd);
}
function coliSet(on) {
  if (coli) {
    kill(coli);
    coli = null;
  }
  if (!on) {
    return;
  }
  coli = new THREE.Group();
  S.add(coli);
  const R = ARENA.R,
    add = (m) => {
      coli.add(m);
      return m;
    },
    open = (r1, r2, h, c, y) => {
      const m = add(mesh(geo('Cylinder', r1, r2, h, 48, 1, true), c, 0, y, 0));
      m.material = memo('Lo' + c, () => new THREE.MeshLambertMaterial({ color: c, side: 2 }));
      return m;
    };
  const st = gtex.clone();
  st.needsUpdate = true;
  st.repeat.set(R / 3, R / 3);
  add(
    flat(
      geo('Circle', R + 0.5, 64),
      memo('sandM' + R, () => new THREE.MeshLambertMaterial({ color: 0x8a7258, map: st })),
      0,
      0.04,
      0
    )
  );
  crowd(add, R);
  for (let i = 0; i < 5; i++) {
    const r = R + 0.5 + i * 3,
      h = 2.2 + i * 1.6,
      c = i % 2 ? 0x6a6052 : 0x7a6e5a;
    open(r, r, h, c, h / 2);
    add(flat(geo('Ring', r, r + 3, 48), M(i % 2 ? 0x564e40 : 0x62584a), 0, h, 0));
  }
  const Ro = R + 0.5 + 5 * 3,
    H = 2.2 + 5 * 1.6 + 1.5;
  open(Ro, Ro, H, 0x6e6452, H / 2);
  add(flat(geo('Ring', Ro - 0.2, Ro + 0.8, 48), M(0x5a5242), 0, H, 0));
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * PI * 2,
      x = Math.cos(a) * (Ro + 0.05),
      z = Math.sin(a) * (Ro + 0.05);
    const ar = add(B(2.2, 3.6, 0.6, 0x2a2018, x, 1.8, z));
    ar.rotation.y = -a + PI / 2;
    const b = a + PI / 24,
      px = Math.cos(b) * (Ro + 0.2),
      pz = Math.sin(b) * (Ro + 0.2);
    add(CY(0.7, 0.8, H + 1, 8, 0x7a705c, px, (H + 1) / 2, pz));
  }
  // Gladiator gates and torches at the four cardinal points of the sand.
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2,
      x = Math.cos(a) * (R + 0.4),
      z = Math.sin(a) * (R + 0.4),
      g = add(B(3.4, 3, 0.8, 0x1a1410, x, 1.5, z));
    g.rotation.y = -a + PI / 2;
    const t = a + 0.18;
    add(B(0.2, 1.8, 0.2, 0x4a3020, Math.cos(t) * (R - 0.3), 0.9, Math.sin(t) * (R - 0.3)));
    add(I(0.28, 0xffa030, Math.cos(t) * (R - 0.3), 1.95, Math.sin(t) * (R - 0.3))).material = MB(0xffa030);
  }
}

// Map 1, "Fort": walled keep mid-ring (co-op wall/gate builders), 4 gates, 4 cover blocks.
// Built per match, so collision, nav grid and minimap refresh when it appears or goes.
const FORT_R = 8.5,
  FORT_SPAWN = 16;
let fort = null,
  fortWL = [];
function fortSet(on) {
  if (!fort && !on) {
    return;
  }
  if (fort) {
    kill(fort);
    fort = null;
    for (const w of fortWL) {
      const i = WL.indexOf(w);
      if (i >= 0) {
        WL.splice(i, 1);
      }
    }
    fortWL = [];
  }
  if (on) {
    fort = new THREE.Group();
    S.add(fort);
    const k = wallKit((m) => {
      fort.add(m);
      return m;
    }, fortWL);
    k.floor(0, 0, FORT_R - 0.4);
    k.ring(0, 0, FORT_R, [0, PI / 2, PI, -PI / 2], 4.4);
    for (let i = 0; i < 4; i++) {
      const a = PI / 4 + (i * PI) / 2,
        x = Math.cos(a) * 3.8,
        z = Math.sin(a) * 3.8,
        tx = -Math.sin(a) * 1.7,
        tz = Math.cos(a) * 1.7;
      k.line(x - tx, z - tz, x + tx, z + tz);
      k.deco(Math.cos(a) * 6.6, Math.sin(a) * 6.6);
    }
    WL.push(...fortWL);
  }
  indexObstacles();
  buildGrid();
  mmBuild();
  flowKey = null;
}

(() => {
  const _reset = reset;
  reset = function (w, ros) {
    E = E.filter((e) => !e.pvp);
    if (!ros) {
      ARENA.on = false;
    }
    _reset(w, ros);
    ARENA.R = arenaRadius(PL.length);
    arenaRingSet(ARENA.on);
    fortSet(ARENA.on && ARENA.map == 1);
    coliSet(ARENA.on && ARENA.map != 1);
    if (!ARENA.on) {
      return;
    }
    ARENA.score = [0, 0, 0, 0, 0, 0, 0, 0];
    ARENA.round = ARENA.next = ARENA.frz = 0;
    if (NET.role == 'guest') {
      return;
    }
    // Start with all 3 skills at level 1, the stat bonus of ARENA_LV levels and ARENA_PTS points to spend.
    // No XP in the arena: levels only come from arenaRound (ARENA_LV_ROUND per finished round).
    for (const pl of PL) {
      for (let i = 0; i < ARENA_LV; i++) {
        pl.max += CLASS_BASE[pl.w].hpLv;
        pl.dmg += CLASS_BASE[pl.w].dmgLv;
        pl.mmp += CLASS_BASE[pl.w].mpLv;
        regenLv(pl);
      }
      pl.hp = pl.max;
      pl.mp = pl.mmp;
      pl.up = [1, 1, 1];
      pl.pend = ARENA_PTS;
      capPend(pl);
      if (pl.bot) {
        if (pl.sk == null) {
          pl.sk = 0.6;
        }
        autoSpend(pl);
      }
      pl.pvpE = pvpProxy(pl);
      E.push(pl.pvpE);
    }
    arenaRound();
  };
  const held = () => ARENA.on && (ARENA.frz > 0 || kbOn(P) || !!(P.pvpE && P.pvpE._st > 0));
  const _attack = attack;
  attack = function () {
    if (!held()) {
      _attack();
    }
  };
  const _skill = skill;
  skill = function (i) {
    if (!held()) {
      _skill(i);
    }
  };
  const _dash = dash;
  dash = function (dir) {
    if (!held()) {
      _dash(dir);
    }
  };
  // Fear is handled in updPlayer / command(); the blood trail slows like any other slow.
  // Frozen in the countdown, stunned or rooted: can't move (dashing out of roots works). Slows scale movement.
  const _upd = updPlayer;
  updPlayer = function (dt) {
    if (!ARENA.on || P.gone || P.down) {
      return _upd(dt);
    }
    const e = P.pvpE,
      x = P.p.x,
      z = P.p.z,
      ff = !!P.ffOn,
      hold = held() || !!(!ff && e && e._rt > 0),
      ry = P.g.rotation.y,
      stn = !!(e && e._st > 0);
    _upd(dt);
    if (stn) {
      P.g.rotation.y = ry;
    }
    if (hold && !(P.dash > 0 || P.wj || windBusy(P))) {
      P.p.x = x;
      P.p.z = z;
    } else if (e && !ff && isSlowed(e) && !(P.dash > 0 || P.mudRoll || P.wj || windBusy(P))) {
      const k = moveSlow(e),
        kr = bardResist(P, k);
      P.p.x = x + (P.p.x - x) * kr;
      P.p.z = z + (P.p.z - z) * kr;
    }
    const r = Math.hypot(P.p.x, P.p.z),
      lim = ARENA.R - PCR;
    if (r > lim) {
      P.p.x *= lim / r;
      P.p.z *= lim / r;
    }
  };
})();
