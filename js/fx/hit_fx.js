// Impact feel for basic hits (and ability hits on rivals in the arena): squash, sparks, sound, hold, camera
// nudge. Visual/audio only, never touches damage or movement. Only the attacker feels it. Times in real ms.
const HIT_FX = {
  squash: { ms: 130, normal: 0.1, crit: 0.18 }, // target squash scale: duration ms, amplitude by hit type
  sparks: { normal: 5, crit: 9, kill: 12, pvp: 3 }, // impact spark count by hit type
  // Freezes the attacker's pose at melee contact: hold ms; at/shieldAt are P.sw values.
  hold: { normal: 50, heavy: 80, at: 0.12, shieldAt: 0.07 }, // hold ms (normal/heavy); P.sw to freeze at
  // Camera nudge along the hit direction (own hits only). skillGap: min ms between nudges from ability hits.
  kick: { ms: 110, pvp: 0.07, crit: 0.12, kill: 0.16, skillGap: 200 }, // nudge duration ms; strength by hit type
  // Arena: squash of the rival you hit (your screen only), its flash ms, and your impact sound volume factor.
  pvp: { squash: { normal: 0.13, crit: 0.22 }, flashMs: 110, volume: 1.3 }, // squash amplitudes, flash ms, volume x
  // Hits closer than this many ms (area/piercing attacks) share one sound.
  soundGap: 50,
  color: 0xffe6b0, // spark color, normal hit
  critColor: 0xffc030, // spark color, crit
};
// Set by basicHurt so hurt() can tell basic attacks apart: 0 other damage, 1 ranged basic, 2 melee basic.
let HIT_KIND = 0;
function basicHurt(e, d, melee) {
  HIT_KIND = melee ? 2 : 1;
  try {
    hurt(e, d);
  } finally {
    HIT_KIND = 0;
  }
  const onBasicHit = classApi(P.w).onBasicHit;
  if (onBasicHit) {
    onBasicHit(e);
  }
}
const HIT_CRIT = 1, // hit flag: crit
  HIT_KILL = 2, // hit flag: kill
  HIT_MELEE = 4, // hit flag: melee basic
  HIT_SKILL = 8; // hit flag: ability hit
// Ground zones tick for as long as they last: their damage gives no ability impact.
let HIT_QUIET = false;
function quietHit(fn) {
  const o = HIT_QUIET;
  HIT_QUIET = true;
  try {
    fn();
  } finally {
    HIT_QUIET = o;
  }
}
// A direct hit from one of the acting player's abilities (not a minion, item or ground zone).
const isSkillHit = () => !HIT_QUIET && !SKHIT && /^s\d/.test(TSRC || '');
// Host: plays the impact here and sends it to guests. kind: 0 ability, 1 ranged basic, 2 melee basic.
// target: a monster or an arena proxy (player, totem, skeleton).
// Body that flashes and squashes on a hit: the skeleton view, nothing for arena players / totems, else the monster.
function hitBodyOf(target) {
  if (target.skel) {
    return target.skel.g.userData.view;
  }
  if (target.pvp || target.tot) {
    return null;
  }
  return target;
}
// World position of the hit target.
function hitPointOf(target) {
  if (target.pl) {
    return target.pl.p;
  }
  return target.tot ? target.tot : target.g.position;
}
// Camera nudge strength: kill > crit > pvp hit > none.
function hitKickStrength(kill, crit, pvp) {
  if (kill) {
    return HIT_FX.kick.kill;
  }
  if (crit) {
    return HIT_FX.kick.crit;
  }
  return pvp ? HIT_FX.kick.pvp : 0;
}
// Spark count: faint hits first, then kill, crit, normal.
function hitSparkCount(faint, kill, crit) {
  if (faint) {
    return HIT_FX.sparks.pvp;
  }
  if (kill) {
    return HIT_FX.sparks.kill;
  }
  return crit ? HIT_FX.sparks.crit : HIT_FX.sparks.normal;
}
function hitFx(target, kind, crit, kill) {
  // body: what flashes and squashes (monster or skeleton view); arena players and totems have none.
  const body = hitBodyOf(target),
    p = hitPointOf(target);
  const dx = p.x - P.p.x,
    dz = p.z - P.p.z,
    l = Math.hypot(dx, dz) || 1,
    flags = (crit ? HIT_CRIT : 0) | (kill ? HIT_KILL : 0) | (kind == 2 ? HIT_MELEE : 0) | (kind == 0 ? HIT_SKILL : 0);
  const a = [
    body ? body.id : 0,
    r2(p.x),
    r2(p.z),
    r2(dx / l),
    r2(dz / l),
    flags,
    PL.indexOf(P),
    target.pl ? PL.indexOf(target.pl) : -1,
  ];
  playHit(body, ...a.slice(1));
  emit('hit', a);
}
// Host and guests. monster is null for arena players, totems and bodies a guest doesn't know yet.
function playHit(monster, x, z, dx, dz, flags, attacker, victim) {
  const crit = !!(flags & HIT_CRIT),
    kill = !!(flags & HIT_KILL),
    melee = !!(flags & HIT_MELEE),
    skill = !!(flags & HIT_SKILL),
    pl = PL[attacker],
    mine = !!pl && pl === LP,
    pvp = victim >= 0;
  hitSparks(x, z, dx, dz, crit, kill, pvp && !mine);
  if (monster) {
    monster.fl = 0.1;
    if (!kill) {
      hitSquashStart(monster, crit);
    }
  }
  if (pl && melee) {
    pl.hs = {
      ms: crit || kill ? HIT_FX.hold.heavy : HIT_FX.hold.normal,
      at: classHoldAt(pl.w) ?? HIT_FX.hold.at,
      until: 0,
    };
  }
  if (mine && pvp && PL[victim]) {
    hitRival(PL[victim], crit, kill);
  }
  if (mine) {
    hitSound(melee, crit, kill, pvp ? HIT_FX.pvp.volume : 1);
    hitNudge(dx, dz, hitKickStrength(kill, crit, pvp), skill && !kill);
  }
  // Other players' hits keep the plain blip. Arena hits on players stay silent for everyone but the attacker.
  else if (!pvp) {
    localOnly(() => SFX.hit());
  }
}
// faint: an arena hit between two other players, or the one you receive.
function hitSparks(x, z, dx, dz, crit, kill, faint) {
  const n = hitSparkCount(faint, kill, crit),
    c = crit ? HIT_FX.critColor : HIT_FX.color,
    a = Math.atan2(dx, dz),
    big = crit || kill;
  for (let i = 0; i < n; i++) {
    const q = a + rnd(-0.6, 0.6),
      v = rnd(6, big ? 15 : 11);
    streak(x, rnd(0.8, 1.4), z, c, Math.sin(q) * v, rnd(0.5, 4), Math.cos(q) * v, {
      life: rnd(0.14, big ? 0.32 : 0.24),
      w: big ? 0.075 : 0.055,
      len: 0.05,
    });
  }
  glow(x - dx * 0.3, 1.15, z - dz * 0.3, c, {
    size: faint ? 0.7 : big ? 1.4 : 0.85,
    life: big ? 0.14 : 0.09,
    alpha: 0.65,
  });
}
// --- Impact sound ---
let hitSndT = 0,
  hitSndRank = 0;
function hitSound(melee, crit, kill, v = 1) {
  if (!AC || mute) {
    return;
  }
  const now = performance.now(),
    rank = kill ? 2 : crit ? 1 : 0;
  if (now - hitSndT < HIT_FX.soundGap && rank <= hitSndRank) {
    return;
  }
  hitSndT = now;
  hitSndRank = rank;
  const k = rnd(0.9, 1.1);
  if (melee) {
    sTone(0, 150 * k, 55, 0.09, 'sine', 0.24 * v, 0.002);
    sNoise(0, 0.05, 2400 * k, 700, 0.13 * v, 'bandpass', 1.2);
  } else {
    sTone(0, 215 * k, 90, 0.06, 'sine', 0.14 * v, 0.002);
    sNoise(0, 0.035, 3600 * k, 1500, 0.09 * v, 'bandpass', 2);
  }
  if (crit) {
    sTone(0, 1300 * k, 720, 0.09, 'triangle', 0.08 * v, 0.002);
  }
  if (kill) {
    sTone(0.015, 95 * k, 36, 0.16, 'sine', 0.26 * v, 0.003);
    sNoise(0, 0.12, 900, 120, 0.13 * v, 'lowpass');
  }
}
// --- Target squash ---
function hitSquashStart(e, crit, amp = HIT_FX.squash) {
  if (!e.baseScale) {
    e.baseScale = e.g.scale.clone();
  }
  e.sq = { t: performance.now(), a: (crit ? amp.crit : amp.normal) / Math.sqrt(Math.max(1, e.t.s)) };
}
// Per monster, per frame (host enemyStep and guest gUpd).
function hitSquash(e) {
  const q = e.sq;
  if (!q) {
    return;
  }
  const k = (performance.now() - q.t) / HIT_FX.squash.ms;
  if (k >= 1) {
    hitReset(e);
    return;
  }
  const a = q.a * Math.cos(k * PI * 1.5) * (1 - k),
    b = e.baseScale;
  e.g.scale.set(b.x * (1 + a), b.y * (1 - 1.2 * a), b.z * (1 + a));
}
function hitReset(e) {
  if (e.sq) {
    e.sq = null;
    e.g.scale.copy(e.baseScale);
  }
}
// --- Rival reaction (arena) ---
// Attacker's screen only. Like fearTint it swaps materials just while the frame is drawn (hitTint/hitUntint),
// so it stacks with stealth, trance, fear...
function hitRival(pl, crit, kill) {
  let v = pl.hitView;
  if (!v || v.g !== pl.g) {
    v = pl.hitView = { g: pl.g, t: { s: 1 } };
  }
  v.flashEnd = performance.now() + HIT_FX.pvp.flashMs;
  if (!kill) {
    hitSquashStart(v, crit, HIT_FX.pvp.squash);
  }
}
const HITM = new WeakMap(),
  HITSW = [],
  HITE = new THREE.Color();
function hitMat(src) {
  let r = HITM.get(src);
  if (!r) {
    r = src.clone();
    r.userData = {};
    r.onBeforeCompile = src.onBeforeCompile;
    r.customProgramCacheKey = src.customProgramCacheKey;
    HITM.set(src, r);
    src.addEventListener('dispose', () => r.dispose());
  }
  r.color.copy(src.color);
  r.emissive.copy(src.emissive).add(HITE.setHex(HIT_FLASH));
  r.opacity = src.opacity;
  return r;
}
function hitTint() {
  for (const pl of PL) {
    const v = pl.hitView;
    if (!v) {
      continue;
    }
    if (pl.down) {
      hitReset(v);
    } else {
      hitSquash(v);
    }
    if (performance.now() < v.flashEnd) {
      v.g.traverse((m) => {
        if (!m.isMesh || m === v.g.userData.sel || m.material === SHADOW_MAT || !m.material.emissive) {
          return;
        }
        HITSW.push(m, m.material);
        m.material = hitMat(m.material);
      });
    }
  }
}
function hitUntint() {
  for (let i = 0; i < HITSW.length; i += 2) {
    HITSW[i].material = HITSW[i + 1];
  }
  HITSW.length = 0;
}
// --- Swing hold ---
// Swing value to pose a player with. Only the pose freezes: pl.sw keeps running (it drives movement speed).
// Taking a hit, dashing or casting drops the hold.
function poseSwing(pl, sw) {
  const h = pl.hs;
  if (!h) {
    return sw;
  }
  if (!(sw > 0) || pl.hit > 0 || pl.dash > 0 || pl.cast) {
    pl.hs = null;
    return sw;
  }
  if (!h.until) {
    if (sw > h.at) {
      return sw;
    }
    h.held = sw;
    h.until = performance.now() + h.ms;
    return sw;
  }
  // A newer swing (higher value) takes over.
  if (performance.now() < h.until && sw <= h.held + 0.01) {
    return h.held;
  }
  pl.hs = null;
  return sw;
}
// --- Camera nudge ---
let HIT_KICK = null,
  hitSkillKickT = 0;
function hitNudge(x, z, a, skill) {
  if (!a) {
    return;
  }
  const now = performance.now();
  if (skill) {
    if (now - hitSkillKickT < HIT_FX.kick.skillGap) {
      return;
    }
    hitSkillKickT = now;
  }
  // A weaker hit doesn't cut a stronger nudge short.
  if (HIT_KICK && now - HIT_KICK.t < HIT_FX.kick.ms && HIT_KICK.a > a) {
    return;
  }
  HIT_KICK = { t: now, x, z, a };
}
function hitKick() {
  const q = HIT_KICK;
  if (!q) {
    return;
  }
  const k = (performance.now() - q.t) / HIT_FX.kick.ms;
  if (k >= 1) {
    HIT_KICK = null;
    return;
  }
  const a = q.a * Math.sin(PI * Math.min(1, k * 1.6 + 0.2)) * (1 - k);
  cam.position.x += q.x * a;
  cam.position.z += q.z * a;
}
