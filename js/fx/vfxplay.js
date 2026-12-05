// What each attack, skill, item and monster looks like, built on vfx.js.
// V_(name, ...numbers) plays an effect here and sends it to guests, who replay it from the 'vx' event.
function V_(name, ...a) {
  VX[name](...a);
  emit('vx', [name, ...a.map(r2)]);
}
const LANCE_FLIGHTS = new Map(); // player index -> flying arcane lance (vobj), so 'lancestop' can end it
const pid = (pl = P) => PL.indexOf(pl),
  onPl = (i, fn) => {
    const pl = PL[i];
    if (pl) {
      fn(pl.p, pl);
    }
  };
// Adds to zone the small roots that sprout from the center outward during a cast of dur s; returns them.
function rootSprouts(zone, radius, dur) {
  const count = Math.max(10, Math.round(radius * radius * 2));
  const sprouts = [];
  for (let i = 0; i < count; i++) {
    const distance = radius * 0.9 * Math.sqrt((i + 0.5) / count);
    const angle = i * 2.4;
    const model = ROOT_SPIKE.clone();
    model.position.set(Math.cos(angle) * distance, 0, Math.sin(angle) * distance);
    model.rotation.y = rnd(0, PI * 2);
    model.scale.setScalar(0.001);
    zone.add(model);
    sprouts.push({
      model,
      start: (distance / radius) * dur * 0.7 + rnd(0, 0.12 * dur),
      size: rnd(0.25, 0.45),
    });
  }
  return sprouts;
}
const ROOT_SINK_TIME = 0.35; // seconds the roots take to sink at the end of their life
// Big roots that burst out of the ground over the whole radius, curling inward; they stand for life s, then sink back.
function rootEruption(x, z, radius, life) {
  const rimCount = Math.round(radius * 4);
  const innerCount = Math.round(radius * 2.5);
  const eruption = new THREE.Group();
  const spikes = [];
  eruption.position.set(x, 0, z);
  for (let i = 0; i < rimCount + innerCount; i++) {
    const isRim = i < rimCount;
    let angle = (i / rimCount) * PI * 2;
    let distance = radius * 0.94;
    let size = rnd(0.95, 1.25);
    if (!isRim) {
      angle = i * 2.4;
      distance = radius * 0.7 * Math.sqrt((i - rimCount + 0.5) / innerCount);
      size = rnd(0.6, 1);
    }
    const model = ROOT_SPIKE.clone();
    model.position.set(Math.cos(angle) * distance, 0, Math.sin(angle) * distance);
    model.rotation.y = PI - angle; // the spike curls toward the center
    model.scale.setScalar(0.001);
    eruption.add(model);
    spikes.push({ model, size, delay: (distance / radius) * 0.1 });
  }
  const effect = vobj(eruption, life, (q) => {
    const sink = Math.max(0, Math.min(1, (life - q.t) / ROOT_SINK_TIME));
    for (const spike of spikes) {
      const progress = Math.max(0, Math.min(1, (q.t - spike.delay) / 0.2));
      const width = Math.max(0.001, spike.size * Math.min(1, progress * 2));
      const height = Math.max(0.001, spike.size * rootSnap(progress) * sink);
      spike.model.scale.set(width, height, width);
    }
  });
  effect.isRootZone = true;
}
// Melee swing color, indexed by weapon.
const SWINGC = [
  0xff9a50, 0xffb050, 0xfff0c0, 0x80ff70, 0xff3a3a, 0x70b8ff, 0xff7a20, 0xc080ff, 0xffd080, 0xa0e8ff, 0x90d8ff,
  0x80ffb0, 0xb070ff, 0xff8ac8, 0xc01020, 0x80ffd0, 0xffd84a, 0xffe27a, 0x9a6a40,
];
const faceOf = (pl) => pl.g.rotation.y;
// Flame color from a random roll: yellow below `yellowBelow`, orange below `orangeBelow`, red otherwise.
function flameColor(roll, yellowBelow, orangeBelow) {
  if (roll < yellowBelow) {
    return 0xffd840;
  }
  return roll < orangeBelow ? 0xff7a10 : 0xe83008;
}
// Absorb ring color by damage kind: 2 red, other non-zero blue, 0 pale.
function absorbColor(kind) {
  if (kind == 2) {
    return 0xff5040;
  }
  return kind ? 0x6ab0ff : 0xd8d0b8;
}
// Shout ring color: the middle ring is white, the others red for foes and gold for allies.
function shoutRingColor(ringIndex, isFoe) {
  if (ringIndex == 1) {
    return 0xffffff;
  }
  return isFoe ? 0xff3030 : 0xffc860;
}
// Signature flourish on skill cast, indexed [weapon][skill].
const CASTFX = [
  [
    // war axe
    (p, pl) => {
      for (let i = 0; i < 3; i++) {
        crescent(p, i * 2.1, 300, 3.4 + i * 0.3, i == 1 ? 0xffe0a0 : 0xff7a20, { life: 0.55, y: 0.7 + i * 0.3 });
      }
      decal('rune', p.x, p.z, 4, 0xff7a20, { life: 0.6, spin: 14, follow: p, alpha: 0.55 });
    },
    (p) => {
      pillar(p.x, p.z, 0xff3a20, { r: 1.1, h: 6, follow: p });
      decal('rune', p.x, p.z, 2.4, 0xff4020, { life: 1, spin: 3, follow: p, from: 0.3 });
      implode(p, 0xff7040, 26, 3);
      rise(p.x, p.z, 1, 0xffb040, 20);
    },
    null,
  ],
  [
    // shaman totems (the totem itself has its own effect)
    (p) => {
      rise(p.x, p.z, 1, 0xff7a20, 7, { s: 0.5 });
    },
    (p) => {
      rise(p.x, p.z, 1, 0x60ff80, 7, { s: 0.5 });
    },
    (p) => {
      rise(p.x, p.z, 1, 0xc8ccd4, 7, { s: 0.5 });
    },
  ],
  [
    // bow
    (p) => {
      pillar(p.x, p.z, 0xfff0c0, { r: 0.4, h: 8, life: 0.35 });
      spray(p.x, 2, p.z, 0xfff0c0, 10, 4, { lo: 1.5, hi: 3, grav: 2 });
    },
    (p, pl) => {
      const a = faceOf(pl);
      glow(p.x + Math.sin(a), 1.4, p.z + Math.cos(a), 0x7fe8ff, { size: 2.6, life: 0.3, grow: 0.6 });
      decal('wave', p.x, p.z, 2.2, 0x7fe8ff, { from: 0.1, life: 0.3 });
      quake(p.x, p.z, 0.15);
    },
    (p) => {
      decal('rune', p.x, p.z, 2.2, 0x70e040, { life: 0.9, spin: -4, follow: p, from: 0.4 });
      rise(p.x, p.z, 1.1, 0x80ff40, 24);
      rise(p.x, p.z, 1.1, 0xb060e0, 10);
    },
  ],
  [
    // druid
    (p) => {
      decal('rune', p.x, p.z, 1.8, 0x50c040, { life: 0.6, spin: 4, follow: p });
      rise(p.x, p.z, 0.9, 0x90e050, 16);
    },
    (p) => {
      pillar(p.x, p.z, 0x90ff70, { r: 0.8, h: 4, life: 0.5, follow: p });
      rise(p.x, p.z, 0.9, 0xe0ff90, 14);
    },
    (p) => {
      decal('rune', p.x, p.z, 1.8, 0xd8d0a0, { life: 0.6, spin: -3, follow: p });
      rise(p.x, p.z, 0.9, 0xd8d0b8, 12);
    },
  ],
  [
    // claws
    (p) => {
      pillar(p.x, p.z, 0xc00818, { r: 1.3, h: 5, follow: p });
      for (let i = 0; i < 3; i++) {
        decal('wave', p.x, p.z, 8, 0xff2020, { from: 0.05 + i * 0.15, life: 0.5 + i * 0.15, alpha: 0.7 });
      }
      implode(p, 0xff2030, 24, 3.5);
      quake(p.x, p.z, 0.2);
    },
    (p) => {
      rise(p.x, p.z, 0.8, 0xff4040, 10);
    },
    (p) => {
      implode(p, 0xff5050, 26, 2.6);
      decal('rune', p.x, p.z, 1.7, 0xff3030, { life: 0.7, spin: 9, follow: p, from: 1.8 });
    },
  ],
  [
    // guardian
    (p, pl) => {
      const a = faceOf(pl),
        x = p.x + Math.sin(a) * 1.6,
        z = p.z + Math.cos(a) * 1.6;
      crescent(p, a, 180, 3.4, 0xffffff, { life: 0.3, y: 1.2 });
      decal('wave', x, z, 2.4, 0x80c0ff, { from: 0.2, life: 0.35 });
      glow(x, 1.2, z, 0xa0d0ff, { size: 2.6, life: 0.2 });
      spray(x, 1, z, 0xfff0c0, 18, 9);
      quake(x, z, 0.3);
    },
    (p) => {
      pillar(p.x, p.z, 0x4aa0ff, { r: 1.2, h: 5, follow: p });
      decal('rune', p.x, p.z, 5, 0x4aa0ff, { life: 0.9, spin: 2, follow: p, from: 0.15 });
    },
    (p) => {
      pillar(p.x, p.z, 0xffd860, { r: 0.9, h: 4, follow: p });
      decal('rune', p.x, p.z, 2.2, 0xffd860, { life: 1.1, spin: -2, follow: p, from: 1.7 });
      implode(p, 0xffe080, 20);
    },
  ],
  [
    // fire mage
    (p, pl) => {
      const a = faceOf(pl),
        x = p.x + Math.sin(a) * 1.2,
        z = p.z + Math.cos(a) * 1.2;
      glow(x, 1.5, z, 0xff7a20, { size: 3, life: 0.3, grow: 0.5 });
      spray(x, 1.4, z, 0xffb040, 14, 6);
    },
    (p) => {
      decal('rune', p.x, p.z, 3, 0xff6a10, { life: 1.2, spin: 5, follow: p, from: 0.4 });
      implode(p, 0xff8020, 30, 4);
    },
    (p) => {
      decal('wave', p.x, p.z, 1.8, 0xff6a10, { from: 0.2, life: 0.5, follow: p });
      spray(p.x, 0.2, p.z, 0xffb040, 14, 5, { lo: 0.5, hi: 1.5 });
    },
  ],
  [
    // alchemy
    (p) => {
      rise(p.x, p.z, 0.8, 0x60ff90, 14);
    },
    (p) => {
      rise(p.x, p.z, 0.8, 0xffe860, 14);
    },
    (p) => {
      rise(p.x, p.z, 0.8, 0xff6040, 14);
    },
  ],
  [
    // two-handed hammer
    (p) => {
      rise(p.x, p.z, 1, 0xfff070, 18);
    },
    (p) => {
      rise(p.x, p.z, 0.8, 0xffb050, 12);
    },
    (p) => {
      implode(p, 0xc8b890, 20, 3);
    },
  ],
  [
    // two-handed spear
    (p) => {
      puff(p.x, p.z, 0.6, 0x9a8868, 8);
    },
    (p) => {
      rise(p.x, p.z, 0.9, 0xa0e8ff, 14);
    },
    (p, pl) => {
      decal('rune', p.x, p.z, 2.2, 0x60e0ff, { life: 0.9, spin: 6, follow: p, from: 0.3 });
      rise(p.x, p.z, 1, 0xa0e8ff, 18);
    },
  ],
  [
    // ice mage
    (p, pl) => {
      const a = faceOf(pl),
        x = p.x + Math.sin(a) * 1.1,
        z = p.z + Math.cos(a) * 1.1;
      glow(x, 1.5, z, 0x90d8ff, { size: 2.6, life: 0.3, grow: 0.5 });
      spray(x, 1.4, z, 0xd8f8ff, 14, 6);
    },
    (p) => {
      decal('rune', p.x, p.z, 2.2, 0x90d8ff, { life: 0.9, spin: 3, follow: p, from: 0.4 });
      rise(p.x, p.z, 1, 0xd8f8ff, 18);
    },
    (p) => {
      pillar(p.x, p.z, 0xa0e8ff, { r: 1.3, h: 5, follow: p });
      implode(p, 0xd8f8ff, 28, 3.5);
    },
  ],
  [
    // necromancer
    (p) => {
      pillar(p.x, p.z, 0xe8dcc0, { r: 1.1, h: 4, follow: p });
      implode(p, 0xf0e8d0, 24, 3);
    },
    (p) => {
      decal('rune', p.x, p.z, 2.4, 0x60ff90, { life: 0.9, spin: -4, follow: p, from: 0.3 });
      rise(p.x, p.z, 1.2, 0x80ffb0, 20);
    },
    (p, pl) => {
      const a = faceOf(pl);
      glow(p.x + Math.sin(a), 1.3, p.z + Math.cos(a), 0x60ffb0, { size: 2.6, life: 0.3, grow: 0.5 });
    },
  ],
  [
    // dual daggers
    (p, pl) => {
      const a = faceOf(pl);
      glow(p.x + Math.sin(a), 1.3, p.z + Math.cos(a), 0x80ff50, { size: 2.4, life: 0.25, grow: 0.5 });
      spray(p.x, 1.3, p.z, 0xb050ff, 10, 5);
    },
    (p) => {
      implode(p, 0x6a40a0, 22, 2.6);
    },
    (p) => {
      rise(p.x, p.z, 0.8, 0xc080ff, 10);
    },
  ],
  [
    // illusionist
    (p) => {
      implode(p, 0xffa0d8, 20, 2.6);
    },
    (p, pl) => {
      const a = faceOf(pl);
      glow(p.x + Math.sin(a), 1.5, p.z + Math.cos(a), 0xff8ac8, { size: 2.6, life: 0.3, grow: 0.5 });
      spray(p.x, 1.6, p.z, 0xffffff, 10, 5);
    },
    (p) => {
      decal('rune', p.x, p.z, 2.6, 0xc070ff, { life: 1, spin: 4, follow: p, from: 0.3 });
      rise(p.x, p.z, 1.2, 0xffb0e0, 22);
    },
  ],
  [
    // warlock
    (p, pl) => {
      const a = faceOf(pl),
        x = p.x + Math.sin(a),
        z = p.z + Math.cos(a);
      glow(x, 1.4, z, 0xff3040, { size: 3.4, life: 0.35, grow: 0.5 });
      implode(V(x, 0, z), 0xc01020, 22, 2);
      decal('rune', p.x, p.z, 2, 0xc01020, { life: 0.7, spin: 7, follow: p, from: 0.4 });
      spray(p.x, 1.5, p.z, 0xc01020, 20, 7, { grav: 16 });
    },
    (p) => {
      decal('rune', p.x, p.z, 3, 0xc01020, { life: 1.5, spin: -5, follow: p, from: 1.8 });
      decal('rune', p.x, p.z, 1.8, 0x9030c0, { life: 1.5, spin: 7, follow: p, from: 0.3 });
      pillar(p.x, p.z, 0x8a0612, { r: 1.1, h: 5, life: 1.2, follow: p, alpha: 0.55 });
      implode(p, 0xff2030, 30, 3.5);
    },
    (p) => {
      puff(p.x, p.z, 0.9, 0x4a0810, 16);
      pillar(p.x, p.z, 0xc01020, { r: 0.9, h: 4, life: 0.4 });
      decal('wave', p.x, p.z, 2.6, 0x9030c0, { from: 0.1, life: 0.35 });
      spray(p.x, 1, p.z, 0xc01020, 22, 9, { grav: 18 });
    },
  ],
  [
    // windblade master
    (p) => {
      puff(p.x, p.z, 0.8, 0xb8e8d8, 12);
      decal('wave', p.x, p.z, 2.2, 0x80ffd0, { from: 0.1, life: 0.3 });
    },
    (p) => {
      rise(p.x, p.z, 1, 0x80ffd0, 18);
    },
    (p) => {
      implode(p, 0xe8fff6, 22, 2.8);
    },
  ],
  [
    // bard guitar
    (p) => {
      rise(p.x, p.z, 1, 0xffd84a, 16);
      decal('wave', p.x, p.z, 2.2, 0x8fdcff, { from: 0.1, life: 0.4 });
    },
    (p) => {
      rise(p.x, p.z, 1, 0xff8ac8, 12);
      decal('rune', p.x, p.z, 1.8, 0xb8bcc4, { life: 1, spin: 6, follow: p, from: 0.4 });
    },
    (p) => {
      puff(p.x, p.z, 0.9, 0xc8b890, 10);
      implode(p, 0xff8a2a, 18, 2.4);
    },
  ],
  [
    // priest staff
    (p) => {
      implode(p, 0xffe27a, 20, 2.2);
      decal('rune', p.x, p.z, 1.9, 0xffe27a, { life: 1, spin: 6, follow: p, from: 0.4 });
    },
    (p) => {
      rise(p.x, p.z, 1, 0xffffff, 14);
      decal('rune', p.x, p.z, 1.9, 0xffffff, { life: 1, spin: -6, follow: p, from: 0.4 });
    },
    (p) => {
      pillar(p.x, p.z, 0xffffff, { r: 0.7, h: 5, life: 0.4 });
      rise(p.x, p.z, 1, 0xffc83a, 16);
    },
  ],
];
const VX = {
  // Dual daggers.
  shadow(x, z) {
    puff(x, z, 1.3, 0x2a2034, 22);
    puff(x, z, 0.8, 0x5a4070, 10);
    decal('glow', x, z, 1.7, 0x7040a0, { life: 0.5, alpha: 0.6 });
  },
  stealth(x, z) {
    const P0 = 0x7a10ff,
      P1 = 0xb040ff,
      P2 = 0x4a0a9a;
    decal('glow', x, z, 2.6, 0x9020ff, { life: 0.7, alpha: 0.8 });
    decal('wave', x, z, 2.4, 0xc060ff, { from: 0.1, life: 0.4 });
    puff(x, z, 1.5, P0, 30);
    puff(x, z, 1, P1, 18);
    for (let i = 0; i < 14; i++) {
      const a = rnd(0, PI * 2),
        d = rnd(0.1, 1);
      smoke(x + Math.cos(a) * d, rnd(0.2, 0.8), z + Math.sin(a) * d, i % 3 ? P0 : P2, {
        size: rnd(1.6, 2.6),
        alpha: 0.9,
        life: rnd(0.9, 1.5),
        vy: rnd(1, 2.2),
        vx: Math.cos(a) * rnd(0.5, 1.5),
        vz: Math.sin(a) * rnd(0.5, 1.5),
      });
    }
    for (let i = 0; i < 10; i++) {
      glow(x + rnd(-0.8, 0.8), rnd(0.3, 2), z + rnd(-0.8, 0.8), i % 2 ? P1 : 0xe0a0ff, {
        size: rnd(0.4, 0.9),
        life: rnd(0.4, 0.8),
        vy: rnd(0.5, 1.5),
        alpha: 0.8,
      });
    }
  },
  slash(x, z, a, r, arc) {
    const p = V(x, 0, z);
    crescent(p, a, arc, r, 0xb050ff, { y: 0.8, life: 0.28 });
    crescent(p, a, arc, r * 0.8, 0xffffff, { y: 1.2, life: 0.22, dir: -1 });
    crescent(p, a, arc, r * 0.6, 0x80ff50, { y: 1.5, life: 0.18 });
    const h = (arc * PI) / 360;
    for (let i = 0; i < 8; i++) {
      const q = a + rnd(-h, h),
        sx = Math.sin(q),
        sz = Math.cos(q);
      streak(x + sx, rnd(0.7, 1.6), z + sz, i % 2 ? 0xffffff : 0xc080ff, sx * r * 5, 0, sz * r * 5, {
        grav: 0,
        life: 0.16,
        w: 0.08,
      });
    }
  },
  malhit(x, z) {
    glow(x, 1.2, z, 0x80ff50, { size: 2.6, life: 0.25 });
    spray(x, 1.2, z, 0xb050ff, 16, 7);
    decal('wave', x, z, 1.8, 0x70ff40, { from: 0.2, life: 0.35 });
  },
  backstab(x, z) {
    glow(x, 1.5, z, 0xd060ff, { size: 1.4, life: 0.18 });
    spray(x, 1.4, z, 0xff3060, 6, 5);
  },
  cast(i, w, s) {
    onPl(i, (p, pl) => {
      const f = CASTFX[w] && CASTFX[w][s];
      if (f) {
        f(p, pl);
      }
    });
  },
  crit(x, z) {
    glow(x, 1.4, z, 0xffd040, { size: 2, life: 0.22, grow: 0.6 });
    decal('wave', x, z, 1.4, 0xffd040, { from: 0.2, life: 0.25 });
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4;
      streak(x, 1.4, z, i % 2 ? 0xffffff : 0xffc030, Math.cos(a) * 10, rnd(-1, 4), Math.sin(a) * 10, {
        grav: 0,
        life: 0.2,
        w: 0.08,
      });
    }
  },
  hurt(i) {
    onPl(i, (p, pl) => {
      pl.hs = null;
      glow(p.x, 1.2, p.z, 0xff2020, { size: 1.8, life: 0.2 });
      spray(p.x, 1.2, p.z, 0xc01010, 7, 5, { grav: 20 });
    });
  },
  block(i) {
    onPl(i, (p, pl) => {
      const a = faceOf(pl);
      glow(p.x, 1.3, p.z, 0xc9e4ff, { size: 2.4, life: 0.22 });
      crescent(p, a, 150, 1.3, 0xc9e4ff, { y: 1.3, life: 0.25 });
      spray(p.x + Math.sin(a), 1.3, p.z + Math.cos(a), 0xffffff, 12, 7);
    });
  },
  absorb(i, kind) {
    onPl(i, (p) => {
      const c = absorbColor(kind);
      decal('wave', p.x, p.z, 1.5, c, { from: 0.5, life: 0.25, follow: p });
      spray(p.x, 1.3, p.z, c, 6, 4);
    });
  },
  // Warrior Trance wiping the damage stored by Warrior Blood.
  cleanse(i) {
    onPl(i, (p) => {
      pillar(p.x, p.z, 0x50ff70, { r: 1, h: 6, life: 0.9, follow: p });
      decal('wave', p.x, p.z, 3, 0x50ff70, { from: 0.15, life: 0.6, follow: p });
      rise(p.x, p.z, 1.1, 0x90ffa0, 30);
      icross(p.x, p.z, [0x40ff60, 0xb0ffb0], 16, 1.1);
    });
  },
  dash(i) {
    onPl(i, (p) => {
      decal('glow', p.x, p.z, 1.4, 0x4fc3f7, { life: 0.35 });
      puff(p.x, p.z, 0.5, 0x9a8868, 7);
    });
  },
  // Level up of player i (see level_up_fx.js).
  lvl(i) {
    onPl(i, (p, pl) => {
      levelUpFx(pl);
    });
  },
  revive(i) {
    onPl(i, (p) => {
      pillar(p.x, p.z, 0xfff4c0, { r: 1, h: 9, life: 1.2 });
      decal('rune', p.x, p.z, 2.4, 0xfff4c0, { life: 1.2, spin: -3, from: 1.8 });
      implode(p, 0xffe890, 30, 3);
      rise(p.x, p.z, 1, 0xffffff, 24);
    });
  },
  // Items.
  drink(i, hp) {
    onPl(i, (p) => {
      const c = hp ? 0x5aff80 : 0x60a0ff;
      pillar(p.x, p.z, c, { r: 0.8, h: 3.5, follow: p });
      rise(p.x, p.z, 0.9, c, 24);
      decal('wave', p.x, p.z, 2, c, { from: 0.2, life: 0.45, follow: p });
    });
  },
  regen(i, hp) {
    onPl(i, (p) => {
      const c = hp ? 0x6fffa0 : 0x60b0ff;
      decal('rune', p.x, p.z, 2, c, { life: 1.1, spin: 4, follow: p, from: 0.3 });
      for (let k = 0; k < 36; k++) {
        const a = k * 0.55;
        glow(p.x + Math.cos(a) * 1.1, k * 0.07, p.z + Math.sin(a) * 1.1, c, {
          vy: 1.2,
          size: 0.35,
          life: 0.5 + k * 0.016,
        });
      }
    });
  },
  charge(i) {
    onPl(i, (p) => {
      implode(p, 0x70b8ff, 34, 3.5);
      pillar(p.x, p.z, 0x4090ff, { r: 0.7, h: 5, follow: p });
      for (let k = 0; k < 5; k++) {
        const a = k * PI * 0.4;
        bolt(p.x + Math.cos(a) * 2, 0.2, p.z + Math.sin(a) * 2, p.x, 1.4, p.z, 0x90d0ff, { life: 0.3 });
      }
    });
  },
  mend(i) {
    onPl(i, (p) => {
      pillar(p.x, p.z, 0x9cff7a, { r: 1.1, h: 7, life: 0.9, follow: p });
      decal('rune', p.x, p.z, 2.5, 0x9cff7a, { life: 1, spin: 2, follow: p, from: 0.4 });
      rise(p.x, p.z, 1.2, 0xe0ffb0, 30);
    });
  },
  roll(i) {
    onPl(i, (p) => {
      puff(p.x, p.z, 0.9, 0xa89878, 16);
      decal('glow', p.x, p.z, 1.8, 0xd8c8a0, { life: 0.5 });
      implode(p, 0xe0d8c0, 12, 1.8);
    });
  },
  blink(x0, z0, x1, z1) {
    bolt(x0, 1.2, z0, x1, 1.2, z1, 0xfff080, { n: 14, jit: 0.5, w: 0.14, life: 0.3 });
    bolt(x0, 1, z0, x1, 1, z1, 0xffffff, { n: 10, jit: 0.25, w: 0.06, life: 0.22 });
    for (const [x, z] of [
      [x0, z0],
      [x1, z1],
    ]) {
      glow(x, 1.2, z, 0xffe040, { size: 2.6, life: 0.25 });
      decal('wave', x, z, 1.8, 0xffe040, { from: 0.1, life: 0.3 });
      spray(x, 1, z, 0xfff080, 14, 8);
    }
    pillar(x1, z1, 0xffe860, { r: 0.6, h: 6, life: 0.35 });
  },
  // Weapons and skills.
  shout(i, r) {
    onPl(i, (p, pl) => {
      const foe = !!(ARENA.on && pl && LP && pl !== LP && pl.team !== LP.team);
      for (let k = 0; k < 3; k++) {
        decal('wave', p.x, p.z, r + 0.5, shoutRingColor(k, foe), {
          from: 0.05 + k * 0.12,
          life: 0.4 + k * 0.14,
          alpha: 0.9 - k * 0.2,
        });
      }
      const n = Math.max(16, Math.round(r * 7));
      for (let k = 0; k < n; k++) {
        const a = (k / n) * PI * 2;
        streak(
          p.x + Math.cos(a),
          1.2,
          p.z + Math.sin(a),
          foe ? 0xff6060 : 0xffe0a0,
          Math.cos(a) * 18,
          0,
          Math.sin(a) * 18,
          { grav: 0, life: 0.32, len: 0.07, w: 0.08 }
        );
      }
      quake(p.x, p.z, 0.3);
    });
  },
  whirl(i, r) {
    onPl(i, (p) => {
      crescent(p, rnd(0, 6), 300, r * 0.85, 0xff9a40, { life: 0.28, y: 0.9 });
      crescent(p, rnd(0, 6), 220, r * 0.6, 0xfff0c0, { life: 0.22, y: 1.4 });
      spray(p.x, 0.6, p.z, 0xffb060, 16, r * 2.4, { lo: 0.05, hi: 0.35 });
    });
  },
  rain(x, z) {
    decal('rune', x, z, 4, 0xffe8a0, { life: 0.9, spin: 1.5, from: 0.4, alpha: 0.7 });
    pillar(x, z, 0xfff0c0, { r: 3, h: 4, life: 0.5, alpha: 0.2 });
  },
  // Root zone telegraph: ground marked at once, roots sprout until the cast ends (dur s); red for arena rivals.
  rootZone(x, z, r, dur, own) {
    const caster = PL[own];
    const isFoe = !!(ARENA.on && caster && LP && caster !== LP && caster.team !== LP.team);
    const life = dur + 0.15; // the eruption takes over right after the cast
    const zone = new THREE.Group();
    const disc = flat(geo('Plane', 2, 2), tintMat(isFoe ? 0xc01818 : 0x2f7a24, TEX.glow), 0, 0.1, 0);
    const progressWave = flat(geo('Plane', 2, 2), tintMat(isFoe ? 0xff3030 : 0x58c040, TEX.wave), 0, 0.12, 0);
    const edge = flat(geo('Plane', 2, 2), tintMat(isFoe ? 0xff8040 : 0xb0ff70, TEX.rune), 0, 0.13, 0);
    disc.renderOrder = 1;
    progressWave.renderOrder = 2;
    edge.renderOrder = 2;
    disc.scale.set(r, r, 1);
    edge.scale.set(r, r, 1);
    zone.add(disc, progressWave, edge);
    zone.position.set(x, 0, z);
    const sprouts = rootSprouts(zone, r, dur);
    vobj(zone, life, (q) => {
      const time = q.t;
      const fade = Math.min(1, (life - time) / 0.15);
      const pulse = 0.5 + 0.5 * Math.sin(time * (isFoe ? 14 : 7));
      const progress = Math.min(1, time / dur);
      const isAboutToBurst = progress > 0.7;
      disc.material.opacity = (isFoe ? 0.4 : 0.26) * (0.6 + 0.4 * pulse) * fade;
      progressWave.scale.set(r * progress, r * progress, 1);
      progressWave.material.opacity = 0.9 * fade * (1 - progress * 0.5);
      edge.rotation.z = time * (isFoe ? 2.5 : 1);
      edge.material.opacity = (isFoe ? 0.95 : 0.7) * fade * Math.min(1, time * 6);
      for (const sprout of sprouts) {
        const grown = Math.max(0, Math.min(1, (time - sprout.start) / 0.45));
        const eased = 1 - (1 - grown) * (1 - grown);
        sprout.model.scale.set(sprout.size * eased, Math.max(0.001, sprout.size * eased), sprout.size * eased);
        sprout.model.rotation.z = isAboutToBurst ? Math.sin(time * 45 + sprout.start * 20) * 0.09 : 0;
      }
      if (time < dur && Math.random() < (isFoe ? 0.6 : 0.4)) {
        const angle = rnd(0, PI * 2);
        const distance = r * Math.sqrt(Math.random());
        glow(x + Math.cos(angle) * distance, 0.15, z + Math.sin(angle) * distance, isFoe ? 0xff3a20 : 0x90e060, {
          vy: rnd(0.8, 1.8),
          size: isFoe ? 0.35 : 0.25,
          life: 0.5,
        });
      }
    });
  },
  // Rooting zone left behind for dur s: tinted ground with low roots already grown; red for arena rivals.
  rootField(x, z, r, dur, own) {
    const caster = PL[own];
    const isFoe = !!(ARENA.on && caster && LP && caster !== LP && caster.team !== LP.team);
    const zone = new THREE.Group();
    const disc = flat(geo('Plane', 2, 2), tintMat(isFoe ? 0xc01818 : 0x2f7a24, TEX.glow), 0, 0.1, 0);
    const edge = flat(geo('Plane', 2, 2), tintMat(isFoe ? 0xff8040 : 0xb0ff70, TEX.rune), 0, 0.13, 0);
    disc.renderOrder = 1;
    edge.renderOrder = 2;
    disc.scale.set(r, r, 1);
    edge.scale.set(r, r, 1);
    zone.add(disc, edge);
    zone.position.set(x, 0, z);
    const sprouts = rootSprouts(zone, r, dur);
    const effect = vobj(zone, dur, (q) => {
      const fade = Math.max(0, Math.min(1, (dur - q.t) / 0.4));
      disc.material.opacity = (isFoe ? 0.34 : 0.24) * fade;
      edge.rotation.z = q.t * 0.6;
      edge.material.opacity = (isFoe ? 0.85 : 0.6) * fade;
      const sink = Math.max(0, Math.min(1, (dur - q.t) / ROOT_SINK_TIME));
      for (const sprout of sprouts) {
        sprout.model.scale.set(sprout.size, Math.max(0.001, sprout.size * sink), sprout.size);
      }
    });
    effect.isRootZone = true;
  },
  // Expires every standing root zone effect at once (new round).
  rootsClear() {
    for (const effect of VOB) {
      if (effect.isRootZone) {
        effect.t = effect.life;
      }
    }
  },
  // Burst when the roots cast ends: shockwave, cracked ground, thorny roots erupting over radius r and standing dur s.
  roots(x, z, r, dur) {
    decal('crack', x, z, r, 0x2a1a0a, { life: 2.2, alpha: 0.75 });
    decal('wave', x, z, r * 1.15, 0xb0ff70, { from: 0.1, life: 0.5, alpha: 1 });
    decal('wave', x, z, r, 0xffffff, { from: 0.05, life: 0.3, alpha: 0.8 });
    decal('rune', x, z, r, 0x58c040, { life: 0.9, spin: 2, from: 0.6 });
    glow(x, 0.6, z, 0xb0ff70, { size: r * 1.8, life: 0.25, grow: 0.5, alpha: 0.8 });
    rootEruption(x, z, r, dur);
    puff(x, z, r, 0x6a4a2a, Math.round(r * 14));
    spray(x, 0.3, z, 0x8a5a2a, Math.round(r * 8), r * 3, { lo: 0.5, hi: 1.5, life: 0.5, w: 0.12 });
    spray(x, 0.8, z, 0x90e060, Math.round(r * 8), r * 2.5, { lo: 0.3, hi: 1.2, life: 0.55 });
    rise(x, z, r, 0x90e060, Math.round(r * 10));
    quake(x, z, 0.3);
  },
  totem(k, x, z) {
    const c = [0xff7a20, 0x50ff80, 0xc8ccd4][k];
    if (c == null) {
      return;
    }
    pillar(x, z, c, { r: 0.35, h: 3, life: 0.55, alpha: 0.42 });
    decal('rune', x, z, 1.1, c, { life: 0.9, spin: 3, from: 0.2, alpha: 0.5 });
    decal('scorch', x, z, 0.65, 0x1a1208, { life: 3, alpha: 0.3 });
    puff(x, z, 0.5, 0x8a7050, 7);
    spray(x, 0.2, z, c, 7, 3, { lo: 0.4, hi: 1.4 });
    quake(x, z, 0.08);
  },
  // Totemic fury: the empowered totem lands in a golden column, with a nova in its own colour.
  totemFury(k, x, z, r) {
    const c = [0xff7a20, 0x50ff80, 0xc8d8e8][k];
    if (c == null) {
      return;
    }
    pillar(x, z, 0xffd860, { r: 0.65, h: 6.5, life: 0.9, alpha: 0.42 });
    pillar(x, z, c, { r: 0.4, h: 5, life: 1.1, alpha: 0.42 });
    decal('rune', x, z, 1.9, 0xffd860, { life: 1.8, spin: 5, from: 0.15, alpha: 0.5 });
    decal('wave', x, z, r, c, { from: 0.05, life: 0.75, alpha: 0.48 });
    decal('wave', x, z, r, 0xffffff, { from: 0.05, life: 0.45, alpha: 0.3 });
    rise(x, z, r, c, Math.round(r * 4.5), { s: 0.5 });
    spray(x, 0.4, z, 0xffd860, 13, 4.5, { lo: 0.6, hi: 1.8 });
    if (k == 2) {
      decal('crack', x, z, r * 0.8, 0xc8d8e8, { life: 2.5, alpha: 0.5 });
      puff(x, z, r * 0.8, 0x8a8e96, Math.round(r * 3));
    }
    quake(x, z, k == 2 ? 0.22 : 0.12);
  },
  totemNova(x, z, r = novaRadius()) {
    explosion(x, z, 2, 0xff5a10, 0xffc040);
    decal('wave', x, z, r, 0xff7a20, { from: 0.1, life: 0.55, alpha: 0.4 });
  },
  // Rend: three parallel diagonal claw marks (long, red with a white core) + blood; distinct from the common
  // slash.
  swipes(i) {
    onPl(i, (p, pl) => {
      const a = faceOf(pl),
        d = Math.random() < 0.5 ? 1 : -1,
        fx = Math.sin(a),
        fz = Math.cos(a),
        px = fz * d,
        pz = -fx * d;
      for (let k = -1; k <= 1; k++) {
        const bx = p.x + fx * 2.2 + px * k * 0.75,
          bz = p.z + fz * 2.2 + pz * k * 0.75;
        for (let j = 0; j < 6; j++) {
          const u = j / 5 - 0.5,
            x = bx + px * u * -1.6 + fx * u * 1.2,
            z = bz + pz * u * -1.6 + fz * u * 1.2,
            y = 1.7 - u * 1.4 - (k + 1) * 0.05,
            vx = (-px * 1.6 + fx * 1.2) * 7,
            vz = (-pz * 1.6 + fz * 1.2) * 7;
          streak(x, y, z, j % 2 ? 0xffffff : 0xff2030, vx, -u * 0, vz, { grav: 0, life: 0.2, w: 0.14, len: 0.16 });
          glow(x, y, z, k == 0 ? 0xffffff : 0xff2030, { size: 0.85, life: 0.24 });
        }
      }
      crescent(p, a, 120, 3.2, 0xff1830, { y: 1.1, life: 0.2, dir: d });
      spray(p.x + fx * 2.6, 1.2, p.z + fz * 2.6, 0xc01020, 10, 7, { lo: 0.1, hi: 0.6 });
    });
  },
  pierce(x, z, sx, sz, L, full) {
    const c = full ? 0xffffff : 0xff5050;
    for (let k = 0.5; k < L; k += 0.5) {
      const px = x + sx * k,
        pz = z + sz * k;
      glow(px, 1.2, pz, c, { size: 1.3 - (k / L) * 0.6, life: 0.2 + (k / L) * 0.2 });
      if (k % 1 < 0.5) {
        streak(px, 1.2, pz, 0xff3030, sx * 14 + rnd(-3, 3), rnd(-1, 4), sz * 14 + rnd(-3, 3), { life: 0.25 });
      }
    }
    decal('wave', x + sx * L, z + sz * L, full ? 2.6 : 1.6, c, { from: 0.2, life: 0.3 });
    spray(x + sx * L, 1.2, z + sz * L, c, 16, 9);
    if (full) {
      quake(x, z, 0.35);
    }
  },
  // Shield bash warning: the sector about to be hit fills up over duration seconds.
  bashWarn(x, z, angle, arc, range, duration) {
    const spread = (arc * PI) / 180;
    const sector = new THREE.Group();
    const fill = flat(geo('Circle', range, 24, -spread / 2, spread), tintMat(0x6ab0ff), 0, 0, 0);
    const edge = flat(geo('Ring', range - 0.14, range, 24, 1, -spread / 2, spread), tintMat(0xfff0a0), 0, 0.01, 0);
    sector.add(fill, edge);
    sector.position.set(x, 0.14, z);
    sector.rotation.y = angle - PI / 2;
    // Stays a moment past the warning so it is still visible on the impact frame.
    vobj(sector, duration + 0.08, (o) => {
      const progress = Math.min(1, o.t / duration);
      fill.material.opacity = 0.25 + 0.35 * progress;
      edge.material.opacity = 0.7 + 0.3 * progress;
    });
  },
  bash(i) {
    onPl(i, (p, pl) => {
      const facing = faceOf(pl);
      const x = p.x + Math.sin(facing) * 1.6;
      const z = p.z + Math.cos(facing) * 1.6;
      glow(x, 1, z, 0xffffff, { size: 2.2, life: 0.18, grow: 0.6 });
      decal('glow', x, z, 2, 0x80c0ff, { life: 0.3 });
      decal('wave', x, z, 2.4, 0xd8ecff, { from: 0.2, life: 0.3, alpha: 1 });
      spray(x, 0.9, z, 0xfff0a0, 18, 9);
      quake(x, z, 0.22);
    });
  },
  // Stoneskin breaking: flash, orbiting stones hurled out, ring of rock spikes, shockwave out to damage
  // radius r.
  rocks(x, z, r) {
    explosion(x, z, r * 0.7, 0x908870, 0xd8ffa0);
    pillar(x, z, 0xd8ffa0, { r: 1.4, h: 7, life: 0.45 });
    decal('crack', x, z, r * 0.85, 0x181008, { life: 3.5, alpha: 0.85, from: 0.3 });
    decal('scorch', x, z, r * 0.6, 0x282018, { life: 3, alpha: 0.6 });
    decal('wave', x, z, r, 0xfff4d0, { from: 0.1, life: 0.3, alpha: 1 });
    decal('wave', x, z, r, 0xc8b890, { from: 0.05, life: 0.6, alpha: 0.9 });
    dustRing(x, z, r * 0.9, 0xb8a888, 18);
    chunks(x, 1.1, z, [0x8a8e98, 0x6a6e76, 0x8a7050], 34, 11, 0.2);
    spray(x, 1.1, z, 0xfff0c0, 26, 13, { life: 0.45, len: 0.08, w: 0.08 });
    // The shield's own stones: thrown from their orbit, tumbling, one bounce, then they shrink away.
    const g = new THREE.Group(),
      life = 1.5,
      st = [];
    g.position.set(x, 0, z);
    for (let j = 0; j < SKIN_N; j++) {
      const m = skinStone(j),
        a = (j * PI * 2) / SKIN_N - T * SKIN_SPIN;
      g.add(m);
      st.push({
        m,
        a,
        y: m.position.y,
        d: r * rnd(0.6, 1),
        ft: rnd(0.32, 0.5),
        h: rnd(0.5, 1.8),
        sx: rnd(-14, 14),
        sz: rnd(-14, 14),
        hit: false,
      });
    }
    vobj(g, life, (q) => {
      const t = q.t,
        sc = Math.max(0.01, Math.min(1, (life - t) / 0.35));
      for (const s of st) {
        const u = Math.min(1, t / s.ft),
          v = Math.max(0, Math.min(1, (t - s.ft) / 0.25)),
          d = SKIN_R + (s.d - SKIN_R) * u + v * (2 - v) * 0.5,
          spun = Math.min(t, s.ft + 0.25);
        s.m.position.set(
          Math.cos(s.a) * d,
          s.y * (1 - u) + 0.18 * u + s.h * 4 * u * (1 - u) + Math.sin(v * PI) * 0.45,
          Math.sin(s.a) * d
        );
        s.m.rotation.set(s.sx * spun, 0, s.sz * spun);
        s.m.scale.setScalar(sc * (1.25 - 0.25 * u));
        if (u < 1) {
          if (often(0.5, 1)) {
            glow(x + s.m.position.x, s.m.position.y, z + s.m.position.z, 0xd8d0b0, {
              size: 0.5,
              life: 0.18,
              alpha: 0.6,
            });
          }
        } else if (!s.hit) {
          s.hit = true;
          puff(x + s.m.position.x, z + s.m.position.z, 0.4, 0xa89878, 3);
        }
      }
    });
    // Rock spikes bursting out of the ground and sinking back, in two rings that rise one after the other.
    const sp = new THREE.Group(),
      slife = 1.15,
      L = [];
    sp.position.set(x, 0, z);
    for (const [n, k, h0, t0] of [
      [8, 0.34, 1.5, 0.03],
      [14, 0.68, 1.05, 0.12],
    ]) {
      for (let i = 0; i < n; i++) {
        const a = (i * PI * 2) / n + rnd(-0.18, 0.18),
          h = h0 * rnd(0.75, 1.3),
          m = CN(1, 1, 5, i % 2 ? 0x7a746a : 0x948a78, Math.cos(a) * r * k, -h, Math.sin(a) * r * k);
        m.scale.set(h * 0.24, h, h * 0.24);
        m.rotation.set(Math.sin(a) * 0.35, rnd(0, PI), -Math.cos(a) * 0.35);
        sp.add(m);
        L.push({ m, h, t0: t0 + rnd(0, 0.05), done: false });
      }
    }
    vobj(sp, slife, (q) => {
      for (const s of L) {
        const up = Math.max(0, Math.min(1, (q.t - s.t0) / 0.1)),
          down = Math.max(0, Math.min(1, (q.t - slife + 0.4) / 0.4));
        s.m.position.y = s.h * (up * (1 - down * down) - 0.55);
        s.m.visible = up > 0;
        if (up > 0 && !s.done) {
          s.done = true;
          puff(x + s.m.position.x, z + s.m.position.z, 0.35, 0x8a7a58, 2);
        }
      }
    });
    quake(x, z, 0.55);
  },
  boom(x, z, r, big) {
    explosion(x, z, r, 0xff5a10, 0xffc040);
    if (big) {
      pillar(x, z, 0xff7a20, { r: r * 0.45, h: 6, life: 0.5 });
      decal('scorch', x, z, r * 0.8, 0x180c04, { life: 4, alpha: 0.75 });
      puff(x, z, r * 0.6, 0x2a2220, 18);
      quake(x, z, 0.4);
    } else {
      decal('scorch', x, z, r * 0.5, 0x180c04, { life: 1.6, alpha: 0.55 });
    }
  },
  // Basic fireball that hit no enemy: plays the fire-extinguish sound.
  firefizzle() {
    SFX.firefizzle();
  },
  nova(x, z, r) {
    decal('wave', x, z, r * 1.1, 0xffb040, { from: 0.1, life: 0.4, alpha: 1 });
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * PI * 2,
        v = r * 3;
      glow(x + Math.cos(a) * 0.6, rnd(0.3, 0.9), z + Math.sin(a) * 0.6, i % 3 ? 0xff6a10 : 0xffd040, {
        vx: Math.cos(a) * v,
        vz: Math.sin(a) * v,
        drag: 2.6,
        vy: rnd(0, 2),
        size: rnd(0.5, 1),
        life: 0.45,
      });
    }
    decal('scorch', x, z, r * 0.75, 0x180c04, { life: 1.4, alpha: 0.5 });
    quake(x, z, 0.18);
  },
  // A thrown potion breaking. k: 0 basic, 1 healing, 2 stun, 3 war.
  flask(x, z, r, k) {
    const c = [0xb060ff, 0x50ff80, 0xffe040, 0xff5040][k];
    if (c == null) {
      return;
    }
    glow(x, 0.8, z, c, { size: r * 1.7, life: 0.3, grow: 0.4 });
    decal('glow', x, z, r * 1.1, c, { life: 0.7, alpha: 0.6 });
    spray(x, 0.4, z, 0xd8f0ff, 12, 6, { lo: 0.4, hi: 1.2, grav: 20 });
    for (let i = 0; i < 30; i++) {
      const a = rnd(0, PI * 2),
        v = rnd(1, r * 2.6);
      glow(x, 0.5, z, c, {
        vx: Math.cos(a) * v,
        vz: Math.sin(a) * v,
        vy: rnd(1, 5),
        grav: 12,
        size: rnd(0.25, 0.55),
        life: rnd(0.4, 0.8),
      });
    }
    if (k == 0) {
      puff(x, z, r * 0.6, 0x6a3a8a, 10);
    }
    if (k == 1) {
      pillar(x, z, 0x60ff90, { r: r * 0.7, h: 3, life: 0.6, alpha: 0.35 });
      rise(x, z, r, 0xb0ffc0, 26);
    }
    if (k == 2) {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * PI * 2 + rnd(-0.3, 0.3),
          d = r * rnd(0.6, 1);
        bolt(x, 1.6, z, x + Math.cos(a) * d, 0.2, z + Math.sin(a) * d, 0xfff070, { life: 0.35, w: 0.1 });
      }
      bolt(x, 9, z, x, 0.2, z, 0xffffff, { n: 10, jit: 0.6, w: 0.16, life: 0.28 });
      quake(x, z, 0.3);
    }
    if (k == 3) {
      pillar(x, z, 0xff5040, { r: r * 0.8, h: 5, life: 0.6, alpha: 0.4 });
      decal('rune', x, z, r, 0xff7050, { life: 1, spin: 2, from: 0.3 });
      // Grey blast on top (it gives a shield): dome out to the potion radius, shockwave, smoke and balls.
      const dome = new THREE.Mesh(geo('Sphere', 1, 24, 16), tintMat(0xb8bcc8, null, { side: 0 }));
      dome.position.set(x, 0.2, z);
      dome.renderOrder = 5;
      vobj(dome, 0.55, (q, k) => {
        const e = 1 - (1 - k) * (1 - k) * (1 - k);
        dome.scale.setScalar(r * (0.15 + 0.85 * e));
        dome.material.opacity = 0.55 * (1 - k * k);
      });
      decal('wave', x, z, r * 1.15, 0xd8dce4, { from: 0.1, life: 0.5, alpha: 1 });
      puff(x, z, r * 0.7, 0x9a9ea8, 20);
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * PI * 2 + rnd(-0.1, 0.1),
          s = r * rnd(0.9, 1.8),
          l = rnd(0.5, 0.85);
        WARBALLS.add(
          particle(x + Math.cos(a) * 0.3, rnd(0.3, 1), z + Math.sin(a) * 0.3, i % 2 ? 0x9a9ea8 : 0xd8dce4, {
            size: rnd(0.12, 0.22),
            vx: (Math.cos(a) * s) / TS,
            vz: (Math.sin(a) * s) / TS,
            vy: rnd(2.5, 5.5) / TS,
            grav: 13 / (TS * TS),
            fade: 1 / TS,
            life: l,
            life0: l,
          })
        );
      }
    }
  },
  // Two-handed hammer.
  stomp(x, z, r) {
    decal('wave', x, z, r * 1.1, 0xffe860, { from: 0.1, life: 0.4 });
    decal('scorch', x, z, r * 0.7, 0x201c08, { life: 2, alpha: 0.6 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * PI * 2 + rnd(-0.2, 0.2);
      bolt(x, 1, z, x + Math.cos(a) * r, 0.2, z + Math.sin(a) * r, 0xfff070, { life: 0.35, w: 0.1 });
    }
    puff(x, z, r * 0.6, 0x8a7a58, 14);
    quake(x, z, 0.4);
  },
  smash(x, z, a, r) {
    const p = V(x, 0, z),
      fx = x + Math.sin(a) * r * 0.6,
      fz = z + Math.cos(a) * r * 0.6;
    crescent(p, a, 180, r, 0xffb050, { y: 0.8, life: 0.35 });
    crescent(p, a, 180, r * 0.7, 0xfff0c0, { y: 1.2, life: 0.28 });
    decal('scorch', fx, fz, r * 0.45, 0x2a2014, { life: 2, alpha: 0.6 });
    puff(fx, fz, r * 0.5, 0x8a7a58, 16);
    quake(x, z, 0.35);
  },
  wall(x, z, sx, sz, L, dur) {
    wallFx(x, z, sx, sz, L, dur);
    quake(x + (sx * L) / 2, z + (sz * L) / 2, 0.5);
  },
  // Ice mage.
  iceboom(x, z, r) {
    explosion(x, z, r, 0x40a8ff, 0xd8f8ff);
    decal('scorch', x, z, r * 0.55, 0x1c4a6a, { life: 1.6, alpha: 0.5 });
  },
  icenova(x, z, r) {
    decal('wave', x, z, r * 1.1, 0xb8f0ff, { from: 0.1, life: 0.45, alpha: 1 });
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * PI * 2,
        v = r * 3;
      glow(x + Math.cos(a) * 0.6, rnd(0.3, 0.9), z + Math.sin(a) * 0.6, i % 3 ? 0x70c0ff : 0xffffff, {
        vx: Math.cos(a) * v,
        vz: Math.sin(a) * v,
        drag: 2.6,
        vy: rnd(0, 2),
        size: rnd(0.5, 1),
        life: 0.45,
      });
    }
    spray(x, 0.8, z, 0xd8f8ff, 18, 8);
    quake(x, z, 0.2);
  },
  coldburst(x, z, r) {
    decal('wave', x, z, r * 1.2, 0xd8f8ff, { from: 0.15, life: 0.5, alpha: 1 });
    decal('scorch', x, z, r * 0.8, 0xa8e0ff, { life: 1.8, alpha: 0.55 });
    puff(x, z, r * 0.5, 0xe8f8ff, 10);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * PI * 2,
        v = r * rnd(2, 3);
      glow(x, rnd(0.2, 0.8), z, i % 3 ? 0x90d8ff : 0xffffff, {
        vx: Math.cos(a) * v,
        vz: Math.sin(a) * v,
        drag: 3,
        size: rnd(0.6, 1.2),
        life: rnd(0.4, 0.7),
        alpha: 0.6,
        grow: 0.4,
      });
    }
  },
  blizzard(x, z, r, dur) {
    blizzardFx(x, z, r, dur);
    decal('wave', x, z, r * 1.1, 0xd8f8ff, { from: 0.1, life: 0.5 });
    quake(x, z, 0.2);
  },
  // Necromancer.
  bonerise(x, z) {
    decal('rune', x, z, 1.2, 0x60ff90, { life: 0.6, spin: 5, from: 0.3 });
    puff(x, z, 0.8, 0x8a8070, 8);
    rise(x, z, 0.7, 0xc0ffd0, 10);
  },
  bonegrip(x, z, r) {
    decal('wave', x, z, r + 0.9, 0xf0e8d0, { from: 0.3, life: 0.4 });
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3;
      bolt(x + Math.cos(a) * (r + 0.4), 0.1, z + Math.sin(a) * (r + 0.4), x, 1.1, z, 0xf0e8d0, {
        n: 4,
        jit: 0.15,
        w: 0.1,
        life: 0.4,
      });
    }
  },
  // Bone shield breaking: a bone shockwave out to the nova radius r, shards flying and bone spikes at the rim.
  bonenova(x, z, r) {
    explosion(x, z, r * 0.6, 0xd8ccb0, 0x60ff90);
    decal('wave', x, z, r, 0xfff4d8, { from: 0.1, life: 0.35, alpha: 1 });
    decal('wave', x, z, r, 0xcfc2a2, { from: 0.05, life: 0.6, alpha: 0.9 });
    decal('rune', x, z, r * 0.8, 0x60ff90, { life: 0.9, spin: 4, from: 0.3 });
    chunks(x, 1.1, z, [0xf0e8d0, 0xe8dcc0, 0xcfc2a2], 30, 11, 0.18);
    spray(x, 1.1, z, 0xfff4d8, 26, 13, { life: 0.4, len: 0.08, w: 0.08 });
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * PI * 2;
      bolt(x, 1, z, x + Math.cos(a) * r, 0.15, z + Math.sin(a) * r, 0xf0e8d0, { n: 4, jit: 0.2, w: 0.1, life: 0.35 });
    }
    puff(x, z, r * 0.5, 0x8a8070, 14);
    quake(x, z, 0.4);
  },
  hookhit(x0, z0, x1, z1) {
    bolt(x0, 1.2, z0, x1, 1.2, z1, 0x60ffb0, { n: 12, jit: 0.15, w: 0.2, life: 0.35 });
    glow(x1, 1.2, z1, 0x80ffc0, { size: 2.8, life: 0.25 });
    spray(x1, 1, z1, 0xd0ffe8, 14, 8);
    quake(x1, z1, 0.25);
  },
  // Two-handed spear.
  thrust(x, z, a, L) {
    const sx = Math.sin(a),
      sz = Math.cos(a);
    for (let k = 0.8; k <= L; k += 0.35) {
      glow(x + sx * k, 1.3, z + sz * k, 0xa0e8ff, { size: 0.9 - (k / L) * 0.35, life: 0.1 + (k / L) * 0.12 });
    }
    for (let i = 0; i < 6; i++) {
      streak(
        x + sx * L * 0.5,
        1.3 + rnd(-0.2, 0.2),
        z + sz * L * 0.5,
        i % 2 ? 0xffffff : 0x80d8ff,
        sx * rnd(10, 18),
        rnd(-1, 1),
        sz * rnd(10, 18),
        { grav: 0, life: 0.18 }
      );
    }
    spray(x + sx * L, 1.3, z + sz * L, 0xffffff, 6, 5);
  },
  stab(x, z, a, r, arc) {
    const h = (arc * PI) / 360;
    for (let i = 0; i < 5; i++) {
      const q = a + rnd(-h, h),
        sx = Math.sin(q),
        sz = Math.cos(q),
        y = rnd(0.7, 1.7),
        v = rnd(0.45, 0.9) * r;
      streak(x + sx * v * 0.6, y, z + sz * v * 0.6, i % 2 ? 0xffffff : 0x80d8ff, sx * 22, 0, sz * 22, {
        grav: 0,
        life: 0.16,
        len: 0.09,
        w: 0.09,
      });
      glow(x + sx * v, y, z + sz * v, 0xa0e8ff, { size: 0.7, life: 0.14 });
    }
  },
  // Arcane lance thrown by player playerIndex from (x,z) at angle, flying range units at speed (stops early on 'lancestop').
  lancethrow(playerIndex, x, z, angle, range, speed) {
    const dirX = Math.sin(angle);
    const dirZ = Math.cos(angle);
    const lance = new THREE.Group();
    const shaft = mesh(geo('Cylinder', 0.05, 0.05, 1.6, 6), 0, 0, 0, 0, MB(0x8a5a30));
    shaft.rotation.x = PI / 2;
    const tip = mesh(geo('Cone', 0.16, 0.5, 4), 0, 0, 0, 1, MB(0xe0ffff));
    tip.rotation.x = PI / 2;
    lance.add(shaft, tip);
    lance.rotation.y = angle;
    const flight = vobj(lance, range / speed, (q, progress) => {
      const along = range * progress;
      lance.position.set(x + dirX * along, 1.3, z + dirZ * along);
      glow(lance.position.x, 1.3, lance.position.z, 0x80e0ff, { size: 0.8, life: 0.12 });
    });
    LANCE_FLIGHTS.set(playerIndex, flight);
  },
  // The thrown lance of player playerIndex stops at (x,z): flash and removal.
  lancestop(playerIndex, x, z) {
    const flight = LANCE_FLIGHTS.get(playerIndex);
    if (flight) {
      flight.life = flight.t;
      LANCE_FLIGHTS.delete(playerIndex);
    }
    glow(x, 1.3, z, 0xe0ffff, { size: 2, life: 0.18 });
    spray(x, 1.3, z, 0x80e0ff, 8, 5);
  },
  // Heal burst of the lance's wall hit, radius r around (x,z).
  lanceheal(x, z, r) {
    decal('wave', x, z, r, 0x80ffb0, { from: 0.2, life: 0.5 });
    for (let i = 0; i < 12; i++) {
      const a = rnd(0, PI * 2);
      const d = rnd(0, r);
      glow(x + Math.cos(a) * d, 0.3, z + Math.sin(a) * d, 0xa0ffc0, { vy: rnd(1, 3), size: 0.4, life: 0.6 });
    }
  },
  lancespin(x, z, r) {
    const p = V(x, 0, z);
    for (let i = 0; i < 3; i++) {
      crescent(p, i * 2.1, 300, r * (1 - i * 0.15), i == 1 ? 0xffffff : 0x60e0ff, { life: 0.4, y: 0.7 + i * 0.3 });
    }
    decal('wave', x, z, r * 1.1, 0x80e0ff, { from: 0.1, life: 0.4 });
    puff(x, z, r * 0.6, 0x8a7a58, 14);
    quake(x, z, 0.4);
  },
  // Monsters.
  splat(x, z) {
    decal('wave', x, z, NPC_ABILITIES.slimeJump.radius + 0.2, 0x70ff80, { from: 0.2, life: 0.4 });
    decal('scorch', x, z, 2, 0x1c5a24, { life: 3, alpha: 0.7 });
    for (let i = 0; i < 30; i++) {
      const a = rnd(0, PI * 2),
        v = rnd(2, 9);
      glow(x, 0.4, z, 0x50e060, {
        vx: Math.cos(a) * v,
        vz: Math.sin(a) * v,
        vy: rnd(2, 6),
        grav: 18,
        size: rnd(0.25, 0.55),
        life: rnd(0.35, 0.7),
      });
    }
    quake(x, z, 0.2);
  },
  bomb(x, z) {
    explosion(x, z, NPC_ABILITIES.bombExplosion.radius, 0xff4a10, 0xffe060);
    pillar(x, z, 0xff8020, { r: 1.6, h: 7, life: 0.55 });
    decal('scorch', x, z, 3.2, 0x140a04, { life: 5, alpha: 0.8 });
    puff(x, z, 2.4, 0x242020, 30);
    quake(x, z, 0.5);
  },
  warp(x0, z0, x1, z1) {
    implode(V(x0, 0, z0), 0x9060ff, 16, 2);
    bolt(x0, 1, z0, x1, 1, z1, 0xa080ff, { n: 10, jit: 0.5, life: 0.3 });
    pillar(x1, z1, 0x8060e0, { r: 1.1, h: 5, life: 0.5 });
    decal('rune', x1, z1, NPC_ABILITIES.ghostTeleport.radius, 0xa080ff, { life: 0.6, spin: -8 });
    rise(x1, z1, 1.6, 0xc0a0ff, 18);
  },
  sting(x, z, ax, az) {
    glow(x + ax, 1.2, z + az, 0xffe000, { size: 1.8, life: 0.2 });
    for (let i = 0; i < 14; i++) {
      streak(
        x + ax,
        1.2,
        z + az,
        i % 2 ? 0xffe000 : 0x90d020,
        ax * rnd(8, 22) + rnd(-3, 3),
        rnd(-1, 3),
        az * rnd(8, 22) + rnd(-3, 3),
        { life: 0.25 }
      );
    }
  },
  shadowray(x, z, ax, az) {
    const L = NPC_ABILITIES.shadowRay.len,
      w = NPC_ABILITIES.shadowRay.width / 2;
    for (let d = 0.8; d < L; d += 0.8) {
      const px = x + ax * d,
        pz = z + az * d;
      glow(px, 0.9, pz, 0x9040ff, { size: w * 2.4, life: 0.32, alpha: 0.8 });
      glow(px, 0.9, pz, 0xf0d0ff, { size: w, life: 0.14 });
      rise(px, pz, w, 0xb060ff, 2);
    }
    decal('scorch', x + (ax * L) / 2, z + (az * L) / 2, w + 0.4, 0x1a0830, { life: 2, alpha: 0.6 });
    bolt(x, 1.2, z, x + ax * L, 1.2, z + az * L, 0xd8a0ff, { n: 14, jit: 0.45, w: 0.14, life: 0.28 });
    quake(x + (ax * L) / 2, z + (az * L) / 2, 0.25);
  },
  shadowboom(x, z, r) {
    explosion(x, z, r, 0x7a20d0, 0xd8a0ff);
    decal('scorch', x, z, r * 0.7, 0x1a0830, { life: 2, alpha: 0.6 });
    puff(x, z, r * 0.5, 0x241238, 10);
  },
};

// --- Continuous effects, drawn from state that host and guests both have ---
// Player buffs, auras and item passives travel as this bit mask (see sync.js). Value = condition that sets the bit.
const FXB = {
  rj: 1, // druid rejuvenate stacks
  heal: 4, // inside a healing totem
  stone: 8, // inside a stone claw totem
  def: 16, // defense buff (dstT)
  dmg: 32, // temporary damage buff
  bsk: 64, // berserk
  trance: 128, // trance
  ls: 256, // lifesteal buff
  war: 512, // war potion
  rhp: 1024, // health regen potion
  rmp: 2048, // mana regen potion
  unt: 4096, // untargetable
  cmk: 1 << 14, // claws bleeding mark on this player
  dmk: 1 << 13, // daggers blink mark on this player
  chrg: 32768, // mana amulet charged
  boots: 65536, // move-speed boots
  hpR: 1 << 17, // health regen item
  mpR: 1 << 18, // mana regen item
  sh: 1 << 19, // shield >= 1
  chg: 1 << 20, // charge pose
  spin: 1 << 23, // whirlwind spin
  feet: 1 << 24, // fire mage feet flames (ffOn)
  chill: 1 << 26, // chilled
  froz: 1 << 27, // frozen-in (chillIn)
  cube: 1 << 28, // ice cube
  bone: 1 << 29, // bone shield
  stl: 1 << 30, // stealth
  mal: 1 << 31, // malign blade mark
};
function buffBits(pl) {
  let b = 0;
  const on = (k, v) => {
    if (v) {
      b |= FXB[k];
    }
  };
  on('rj', pl.rjs && pl.rjs.length);
  on('heal', pl.inHeal);
  on('stone', pl.inStone);
  on('def', pl.dstT > 0);
  on('dmg', pl.tempDmgT > 0);
  on('bsk', pl.berserk > 0);
  on('trance', pl.trT > 0);
  on('ls', pl.ls > 0);
  on('war', pl.warT > 0);
  on('rhp', pl.regs && pl.regs.some((r) => r.hp > 0));
  on('rmp', pl.regs && pl.regs.some((r) => !r.hp && r.mp > 0));
  on('unt', pl.unt > 0);
  on('chrg', pl.chrg > 0 && hasItem(pl, 'mana_amulet'));
  on('boots', itemSum(pl, 'msB'));
  on('hpR', itemSum(pl, 'hpR'));
  on('mpR', itemSum(pl, 'mpR'));
  on('sh', pl.sh >= 1);
  on('chg', chargePose(pl));
  on('spin', pl.spin > 0);
  on('feet', pl.ffOn);
  on('chill', pl.pvpE && (pl.pvpE.chill > 0 || pl.pvpE.iceT > 0));
  on('froz', pl.pvpE && pl.pvpE.chillIn > 0);
  on('cube', pl.cube > 0);
  on('bone', pl.bone > 0);
  on('stl', pl.stl > 0);
  on('mal', pl.pvpE && pl.pvpE.mal);
  on('dmk', isDagMarked(pl));
  on('cmk', pl.pvpE && pl.pvpE.clawMark);
  return b;
}
// True when any slow source (generic, class or fire) is active on the enemy.
const isEnemySlowed = (e) =>
  e.slow > 0 ||
  e.slow2 > 0 ||
  e.slowH > 0 ||
  e.slowB > 0 ||
  e.slowD > 0 ||
  e.slowW > 0 ||
  e.slowF > 0 ||
  e.fireSlowT > 0;
// Enemy status bit mask, read by the status effects below and by class code (e.g. >>10 curse, >>20 alchemy
// level).
const enemyBits = (e) =>
  (e.stun > 0 ? 1 : 0) | // stunned
  (e.pz && e.pz.length ? 2 : 0) | // poisoned
  (isEnemySlowed(e) ? 4 : 0) | // slowed (any source)
  (e.dots && e.dots.length ? 8 : 0) | // DoT/bleeding
  (e.chill > 0 || e.iceT > 0 ? 16 : 0) | // chilled
  (e.chillIn > 0 ? 32 : 0) | // frozen-in
  (e.mal ? 64 : 0) | // malign blade mark
  (e.slowI > 0 || e.slowC > 0 ? 4 : 0) | // slowed (illusion/windblade)
  (e.wbb && e.wbb.length ? 8 | (1 << 19) : 0) | // windblade bleed: DoT bit + bit 19
  (e.wbsT > 0 ? 1 << 18 : 0) | // windblade stolen speed, bit 18
  (e.starT > 0 ? e.starN << 7 : 0) | // illusion star stacks, bits 7-9
  (curseMax(e) << 10) | // warlock curse level, from bit 10
  (e.fear > 0 ? 1 << 13 : 0) | // feared
  (wlkDetK(e) << 14) | // warlock detonation code, from bit 14
  (alcLvl(e) << 20) | // alchemy level, bits 20-23
  (e.slowBd > 0 ? 4 : 0) | // slowed (bard)
  (e.vulT > 0 ? BARD_VUL_BIT : 0) | // bard vulnerable
  (e.clawMark ? CLAW_MARK_BIT : 0) | // claws bleeding mark
  (STATUS.some((status) => status.slow && status.slow(e) != null) ? 4 : 0) | // slowed (class status)
  (e.prSlow > 0 ? 4 : 0) | // slowed (priest)
  (e.mudSlow > 0 ? 4 : 0) | // slowed (mud)
  ((e.pvp ? e._sil : e.sil) > 0 ? PR_SIL_BIT : 0) | // silenced
  (e.consT > 0 ? PR_CONS_BIT : 0) | // priest consecrated mark
  (priestCharged(e) ? PR_CHARGE_BIT : 0) | // priest hit target (prHitE)
  (fireStacks(e) << FIRE_STACK_SHIFT); // fire mage Firestarter stacks, bits 29-30
// True about `rate` times per second.
const often = (rate, dt) => Math.random() < rate * dt;
function orbit(p, c, n, r, y, sp, size) {
  for (let k = 0; k < n; k++) {
    const a = (T / TS) * sp + (k * PI * 2) / n;
    glow(p.x + Math.cos(a) * r, y, p.z + Math.sin(a) * r, c, { size, life: 0.16, grow: -0.5 });
  }
}
// Bone shield: thirty-six skulls with glowing green eyes circle the necromancer in three tiers while it lasts.
const BSKULL = new THREE.Group();
{
  const BN = 0xe8dcc0,
    BD = 0xcfc2a2,
    DK = 0x100810;
  BSKULL.add(
    SP(0.17, BN, 0, 0, 0, [1, 0.95, 1.08]),
    B(0.17, 0.08, 0.13, BD, 0, -0.14, 0.04),
    SP(0.05, DK, 0.065, 0.01, 0.135),
    SP(0.05, DK, -0.065, 0.01, 0.135),
    CN(0.028, 0.06, 3, DK, 0, -0.06, 0.16).rotateX(PI)
  );
  for (let i = -1; i <= 1; i++) {
    BSKULL.add(B(0.028, 0.035, 0.02, 0xf4ecd8, i * 0.045, -0.12, 0.115));
  }
  for (const sx of [-1, 1]) {
    BSKULL.add(mesh(geo('Sphere', 0.024, 6, 4), 0, sx * 0.065, 0.01, 0.165, MB(0x60ff90)));
  }
  bake(BSKULL, 'boneSkull');
}
function boneSkulls(pl, on, dt) {
  let R = pl.bsk;
  if (!on) {
    if (R) {
      R.visible = false;
    }
    return;
  }
  // A new group starts hidden so the line below also resets its timer on first cast (else NaN, no skull shows).
  if (!R) {
    R = pl.bsk = new THREE.Group();
    R.visible = false;
    for (let i = 0; i < 36; i++) {
      R.add(BSKULL.clone());
    }
  }
  if (!R.parent) {
    S.add(R);
  }
  if (!R.visible) {
    R.visible = true;
    R.userData.t = 0;
  }
  const t = (R.userData.t += dt / TS),
    s = pl.g ? pl.g.scale.x : 1,
    grow = Math.min(1, t / 0.25),
    a0 = T * 2.6,
    r = (1.25 - 0.25 * grow) * s;
  R.position.copy(pl.g ? pl.g.position : V(pl.p.x, 0, pl.p.z));
  // Three tiers of twelve, each turned a third of a step so the skulls don't stack; the middle one is wider.
  R.children.forEach((k, i) => {
    const tier = i % 3,
      a = a0 + (((i / 3) | 0) * PI) / 6 + (tier * PI) / 18,
      rr = r + (tier == 1 ? 0.3 * s : 0),
      y = (0.55 + tier * 0.65 + Math.sin(T * 3 + i * 1.7) * 0.12) * s;
    k.position.set(Math.cos(a) * rr, y, Math.sin(a) * rr);
    k.rotation.set(Math.sin(T * 4 + i) * 0.2, -a, Math.sin(T * 3 + i) * 0.25);
    k.scale.setScalar(0.95 * grow * s);
    if (often(5, dt)) {
      glow(R.position.x + k.position.x, y, R.position.z + k.position.z, 0xf0e8d0, {
        size: 0.38,
        life: 0.35,
        grow: -0.5,
        alpha: 0.85,
      });
    }
    if (often(1, dt)) {
      glow(R.position.x + k.position.x, y, R.position.z + k.position.z, 0x60ff90, {
        size: 0.3,
        life: 0.3,
        grow: -0.5,
        alpha: 0.6,
      });
    }
  });
}
function playerFx(pl, dt) {
  const p = pl.p,
    b = pl.fxb || 0,
    o = pl.vx || (pl.vx = { x: p.x, z: p.z, t: 0, d: 0 });
  o.t += dt;
  const moved = Math.hypot(p.x - o.x, p.z - o.z),
    sp = moved / Math.max(dt, 0.001);
  o.x = p.x;
  o.z = p.z;
  boneSkulls(pl, !!(b & FXB.bone) && !pl.down && !pl.gone && state != 'menu', dt);
  if (pl.down || pl.gone || stlHidden(pl)) {
    return;
  }
  const has = (k) => b & FXB[k],
    mote = (c, rate, s = 1) => {
      if (often(rate, dt)) {
        rise(p.x, p.z, 0.75, c, 1, { s });
      }
    },
    every = (key, s, fn) => {
      o[key] = (o[key] || 0) - dt;
      if (o[key] <= 0) {
        o[key] = s;
        fn();
      }
    };
  // Footsteps, dash after-images and boot trails.
  if (sp > 3 && sp < 60) {
    o.d += moved;
    if (o.d > 1.1) {
      o.d = 0;
      puff(p.x, p.z, 0.35, 0x8a7a58, 2);
    }
    if (has('boots') && often(16, dt)) {
      glow(p.x + rnd(-0.3, 0.3), rnd(0.1, 0.35), p.z + rnd(-0.3, 0.3), 0x80e0ff, { size: 0.28, life: 0.35 });
    }
  }
  if (sp > 16 && sp < 60) {
    for (let k = 0; k < 2; k++) {
      glow(p.x + rnd(-0.2, 0.2), rnd(0.4, 1.8), p.z + rnd(-0.2, 0.2), 0x4fc3f7, {
        size: rnd(0.6, 1.1),
        life: 0.28,
        alpha: 0.5,
      });
    }
  }
  if (has('spin')) {
    every('spin', 0.09, () =>
      crescent(p, rnd(0, 6), 250, rnd(2, 3.4), Math.random() < 0.5 ? 0xff9a40 : 0xfff0c0, {
        y: rnd(0.5, 1.6),
        life: 0.2,
      })
    );
  }
  // Item passives.
  if (has('hpR')) {
    mote(0x70ff90, 2.5, 0.7);
  }
  if (has('mpR')) {
    mote(0x60a8ff, 2.5, 0.7);
  }
  if (has('chrg')) {
    orbit(p, 0x70c0ff, 3, 0.8, 1.9, 3.5, 0.3);
  }
  // Buffs.
  // Rejuvenate: one full set of motes, orbs and ground circle per stack.
  if (has('rj')) {
    for (let i = 0, n = rjStacks(pl); i < n; i++) {
      mote(0x9cff7a, 24);
      mote(RJV, 5);
      orbit(p, 0xe0ff90, 3, 0.8 + i * 0.15, [0.6, 1.35, 0.25][i % 3], i % 2 ? -4 : 4, 0.32);
      orbit(p, RJV, 1, 0.95 + i * 0.15, [1, 1.7, 0.65][i % 3], i % 2 ? 3 : -3, 0.28);
      every('rj' + i, 0.8 + i * 0.07, () =>
        decal('wave', p.x, p.z, 1.6 + i * 0.4, 0x7ae85a, { from: 0.4, life: 0.9, follow: p, alpha: 0.55 })
      );
    }
  }
  if (has('rj')) {
    every('rjv', 1.3, () => decal('rune', p.x, p.z, 1.5, RJV, { life: 1.4, spin: 2, follow: p, alpha: 0.35 }));
  }
  if (has('heal')) {
    mote(0x50ff80, 9, 0.9);
  }
  if (has('stone')) {
    mote(0xa89888, 6);
    mote(0xc8ccd4, 3);
    if (often(5, dt)) {
      puff(p.x, p.z, 0.8, SHD_DUST[(Math.random() * SHD_DUST.length) | 0], 1);
    }
  }
  if (has('dmg')) {
    mote(0xff8a50, 10);
    every('dm', 1, () => decal('glow', p.x, p.z, 1.5, 0xff7030, { life: 1.1, follow: p, alpha: 0.5 }));
  }
  if (has('bsk')) {
    mote(0xff3a20, 18, 1.3);
    every('bk', 0.7, () => decal('wave', p.x, p.z, 1.8, 0xff3020, { from: 0.3, life: 0.6, follow: p }));
  }
  if (has('trance')) {
    mote(0xff5030, 14, 1.2);
    orbit(p, 0xffb040, 2, 0.9, 1, 7, 0.38);
    every('tr', 0.8, () => decal('rune', p.x, p.z, 1.7, 0xff5030, { life: 0.9, spin: 4, follow: p, alpha: 0.65 }));
  }
  if (has('ls')) {
    mote(0xff1020, 16, 1.1);
    orbit(p, 0xff2030, 3, 0.85, 0.8, -6, 0.32);
  }
  if (has('war')) {
    mote(0xff5040, 9);
    orbit(p, 0xffc0a0, 2, 0.9, 1.5, 5, 0.34);
    every('wr', 0.9, () => decal('rune', p.x, p.z, 1.6, 0xff5040, { life: 1, spin: -3, follow: p, alpha: 0.6 }));
  }
  if (has('rhp')) {
    mote(0x6fffa0, 12);
    orbit(p, 0x6fffa0, 2, 0.9, 0.5 + (o.t % 1) * 1.4, 5, 0.3);
  }
  if (has('rmp')) {
    mote(0x60b0ff, 12);
    orbit(p, 0x60b0ff, 2, 0.9, 0.5 + (o.t % 1) * 1.4, 5, 0.3);
  }
  if (has('unt') && often(30, dt)) {
    glow(p.x + rnd(-0.5, 0.5), rnd(0.3, 1.8), p.z + rnd(-0.5, 0.5), 0xd8d0c0, {
      size: rnd(0.5, 1),
      life: 0.4,
      alpha: 0.3,
    });
  }
  if (has('feet')) {
    const fl = () => {
      const hot = Math.random();
      return flameColor(hot, 0.25, 0.7);
    };
    for (let k = 0; k < 4; k++) {
      if (often(34, dt)) {
        glow(p.x + rnd(-0.5, 0.5), rnd(0.05, 0.4), p.z + rnd(-0.5, 0.5), fl(), {
          vy: rnd(2, 4),
          size: rnd(0.6, 1.1),
          life: rnd(0.3, 0.55),
          alpha: 0.9,
        });
      }
    } // flames around the feet
    for (let k = 0; k < 3; k++) {
      if (often(26, dt)) {
        glow(p.x + rnd(-0.35, 0.35), rnd(0.4, 1.7), p.z + rnd(-0.35, 0.35), fl(), {
          vy: rnd(1.5, 3),
          size: rnd(0.45, 0.8),
          life: rnd(0.25, 0.45),
          alpha: 0.75,
        });
      }
    } // body engulfed
    if (often(18, dt)) {
      glow(p.x, rnd(0.05, 0.2), p.z, 0xff4010, { size: 1.6, life: 0.3, alpha: 0.5 });
    }
    if (sp > 1 && often(16, dt)) {
      const x = p.x + rnd(-0.2, 0.2),
        z = p.z + rnd(-0.2, 0.2);
      decal('glow', x, z, 0.8, 0xff5a10, { life: 1.3, alpha: 0.55 });
      glow(x, 0.15, z, fl(), { vy: rnd(0.8, 1.6), size: rnd(0.5, 0.8), life: rnd(0.7, 1.1), alpha: 0.8 });
    } // short fire trail
    every('ff', 0.5, () => decal('glow', p.x, p.z, 1.4, 0xff6a10, { life: 0.6, follow: p, alpha: 0.5 }));
  }
  if (has('chill')) {
    mote(0xb8f0ff, 9);
  }
  if (has('bone')) {
    orbit(p, 0xf0e8d0, 9, 0.95, 0.3, -4, 0.36);
    orbit(p, 0xf0e8d0, 9, 1.25, 1, -5, 0.36);
    orbit(p, 0xf0e8d0, 9, 0.95, 1.7, -3, 0.36);
  }
  if (has('cube') && often(18, dt)) {
    glow(p.x + rnd(-1, 1), rnd(0.2, 3), p.z + rnd(-1, 1), 0xd8f8ff, { size: 0.35, life: 0.4 });
  }
  if (has('chg')) {
    implode(p, 0xff4040, 1, 1.8);
    glow(p.x, 1.2, p.z, 0xff3030, { size: 1.1 + Math.sin(T * 40) * 0.2, life: 0.08, alpha: 0.5 });
  }
  if (pl.gcR > 0) {
    every('gc', 0.45, () => {
      decal('rune', p.x, p.z, pl.gcR, 0x4aa0ff, { life: 0.55, follow: p, alpha: 0.5, spin: 1 });
      for (let i = 0; i < 8; i++) {
        const a = rnd(0, PI * 2);
        glow(p.x + Math.cos(a) * pl.gcR, 0.2, p.z + Math.sin(a) * pl.gcR, 0x90c8ff, {
          vy: rnd(1, 3),
          size: 0.35,
          life: 0.6,
        });
      }
    });
  }
}
// Spawn portals, claw swipes and status effects over enemies.
function enemyFx(e, dt) {
  const p = e.g.position,
    bits = NET.role == 'guest' ? e.vst || 0 : enemyBits(e),
    top = 1.8 * e.t.s + 0.4;
  if (!e.vx) {
    e.vx = { sw: 0 };
    if (!e.t.crate) {
      pillar(p.x, p.z, 0xff3a2a, { r: e.cr + 0.2, h: 3.5, life: 0.5, alpha: 0.45 });
      decal('rune', p.x, p.z, e.cr + 0.9, 0xff4a30, { life: 0.7, spin: 5, from: 0.3 });
      puff(p.x, p.z, e.cr, 0x4a3020, 5);
    }
  }
  if (e.t.crate) {
    return;
  }
  if (e.t.shade) {
    const h = e.g.userData.hover;
    if (h) {
      h.position.y = 0.12 + Math.sin(T * 3 + (e.ph || 0)) * 0.12;
    }
    if (often(8, dt)) {
      glow(p.x + rnd(-0.4, 0.4), rnd(0.1, 0.5), p.z + rnd(-0.4, 0.4), 0x5a20a0, {
        vy: 0.5,
        size: rnd(0.35, 0.65),
        life: 0.6,
        alpha: 0.6,
      });
    }
  }
  monsterFx(e, dt, bits);
  if (bits & 1) {
    orbit(p, 0xffe860, 3, e.cr * 0.9, top, 6, 0.36);
    if (often(3, dt)) {
      bolt(p.x + rnd(-0.5, 0.5), top, p.z + rnd(-0.5, 0.5), p.x + rnd(-0.4, 0.4), 0.4, p.z + rnd(-0.4, 0.4), 0xfff070, {
        n: 5,
        jit: 0.2,
        w: 0.045,
        life: 0.12,
      });
    }
  }
  if (bits & 2 && often(9, dt)) {
    glow(p.x + rnd(-0.5, 0.5), rnd(0.4, top), p.z + rnd(-0.5, 0.5), Math.random() < 0.7 ? 0x70e030 : 0xa040c0, {
      vy: 0.8,
      size: rnd(0.25, 0.45),
      life: 0.6,
    });
  }
  if (bits & 4 && often(7, dt)) {
    glow(p.x + rnd(-0.5, 0.5), rnd(0.1, 0.7), p.z + rnd(-0.5, 0.5), 0x80d0ff, { vy: -0.4, size: 0.3, life: 0.5 });
  }
  if (bits & 16 && often(9, dt)) {
    glow(p.x + rnd(-0.5, 0.5), rnd(0.5, top), p.z + rnd(-0.5, 0.5), Math.random() < 0.5 ? 0xffffff : 0x90d8ff, {
      vy: -0.7,
      size: rnd(0.18, 0.32),
      life: 0.6,
    });
  }
  if (bits & 8 && often(7, dt)) {
    glow(p.x + rnd(-0.4, 0.4), rnd(0.6, top), p.z + rnd(-0.4, 0.4), 0xd02020, {
      vy: -1.5,
      grav: 5,
      size: 0.24,
      life: 0.5,
    });
  }
  if (e.rage && often(10, dt)) {
    glow(p.x + rnd(-0.5, 0.5), rnd(0.2, top), p.z + rnd(-0.5, 0.5), 0xff2a10, {
      vy: 1.8,
      size: rnd(0.35, 0.6),
      life: 0.45,
    });
  }
}
// Projectile looks. Kinds match the snapshot codes in sync.js: [colour, core colour, glow size, trail length].
const PJ = {
  30: [0xffe27a, 0xffffff, 0.75, 0.2],
  31: [0xffd860, 0xffffff, 1.9, 0.4],
  32: [0x8a30e0, 0xe8c8ff, 2.1, 0.4],
  19: [0x80ff50, 0xd0ffa0, 0.4, 0.14],
  1: [0xffe8b0, 0xffffff, 0.55, 0.16],
  2: [0x40d8ff, 0xffffff, 1.3, 0.3],
  4: [0xff6a10, 0xffd060, 0.9, 0.28],
  5: [0x40e860, 0xd0ffb0, 1.3, 0.3],
  6: [0xd8c8a8, 0xfff0d0, 0.28, 0.1],
  7: [0x90e020, 0xe0ff60, 0.9, 0.24],
  8: [0xff5a10, 0xffd040, 1.5, 0.34],
  9: [0xff4a08, 0xffc030, 3, 0.45],
  10: [0xb060ff, 0xe0c0ff, 1, 0.3],
  11: [0x50ff80, 0xd0ffd0, 1.2, 0.35],
  12: [0xffe040, 0xffffff, 1.2, 0.35],
  13: [0xff5040, 0xffc0a0, 1.2, 0.35],
  14: [0x60c8ff, 0xffffff, 1.5, 0.34],
  15: [0xe8dcc0, 0xffffff, 0.5, 0.14],
  16: [0x40e890, 0xd0ffe8, 2, 0.4],
  17: [0x70ff40, 0xd0a0ff, 0.9, 0.22],
  18: [0x8030e0, 0xe0b0ff, 1.4, 0.36],
  21: [0xff60b8, 0xffffff, 1.7, 0.7],
  22: [0xb00818, 0xff5060, 0.45, 0.18],
  23: [0x8a0612, 0xff3040, 2.1, 0.5],
};
function liveShots() {
  const L = [],
    add = (k, m) => L.push([k, m]);
  if (NET.role == 'guest') {
    for (const o of GPR.values()) {
      add(o.k, o.m);
    }
  } else {
    for (const a of PA) {
      add(a.k || (a.pen ? 2 : 1), a.m);
    }
    for (const a of NHK) {
      add(16, a.m);
    }
    for (const a of FB) {
      add(a.nat ? 5 : 4, a.m);
    }
    for (const a of AW) {
      add(a.r ? 18 : a.k ? 7 : 6, a.m);
    }
    for (const a of FBL) {
      add(a.big ? 9 : 8, a.m);
    }
    for (const a of PTL) {
      add(10 + a.k, a.m);
    }
    for (const a of IBL) {
      add(a.wave ? 20 : 14, a.m);
    }
    for (const a of DKN) {
      add(17, a.m);
    }
    for (const a of ISS) {
      add(21, a.m);
    }
    for (const a of BRB) {
      add(a.k, a.m);
    }
    for (const a of WBS) {
      add(a.k, a.m);
    }
    for (const a of WBK) {
      add(26, a.m);
    }
    for (const a of WBG) {
      add(26, a.m);
    }
    for (const a of BDW) {
      add(a.k, a.m);
    }
    for (const a of PRB) {
      add(a.k, a.m);
    }
    for (const a of PRH) {
      add(a.k, a.m);
    }
  }
  return L;
}
let SHOTS = new Map(),
  COINS = new Set();
function shotFx(dt) {
  const now = new Map();
  for (const [k, m] of liveShots()) {
    if (k == 20) {
      waveTrail(m, dt);
      continue;
    }
    const c = PJ[k];
    if (!c) {
      continue;
    }
    const p = m.position;
    let o = SHOTS.get(m);
    if (!o) {
      o = { k, x: p.x, y: p.y, z: p.z };
      glow(p.x, p.y, p.z, c[0], { size: c[2] * 1.8, life: 0.14 });
    }
    const dx = p.x - o.x,
      dy = p.y - o.y,
      dz = p.z - o.z,
      n = Math.min(8, Math.ceil(Math.hypot(dx, dy, dz) / 0.22));
    for (let i = 0; i < n; i++) {
      const u = (i + 1) / n;
      glow(o.x + dx * u, o.y + dy * u, o.z + dz * u, c[0], { size: c[2] * 0.75, life: c[3], alpha: 0.55, grow: -0.85 });
    }
    glow(p.x, p.y, p.z, c[0], { size: c[2] * 1.5, life: 0.07, alpha: 0.7 });
    glow(p.x, p.y, p.z, c[1], { size: c[2] * 0.65, life: 0.07 });
    if (c[2] >= 1 && often(28, dt)) {
      glow(p.x + rnd(-0.25, 0.25), p.y + rnd(-0.25, 0.25), p.z + rnd(-0.25, 0.25), c[1], {
        vx: rnd(-1, 1),
        vy: rnd(-0.5, 1.4),
        vz: rnd(-1, 1),
        size: rnd(0.15, 0.32),
        life: 0.45,
      });
    }
    if (k == 18 && m.children[1]) {
      m.children[1].rotation.y = T * 14;
      m.children[1].rotation.x = T * 5;
      if (often(24, dt)) {
        smoke(p.x, p.y, p.z, 0x1c0830, { size: 0.7, life: 0.5 });
      }
    }
    if (k == 7 && often(26, dt)) {
      glow(p.x, p.y, p.z, 0x70c818, { vy: -1, grav: 9, size: 0.2, life: 0.45 });
    }
    o.x = p.x;
    o.y = p.y;
    o.z = p.z;
    now.set(m, o);
  }
  // Whatever vanished since the last frame hit something or ran out. Fireballs and potions have their own
  // explosions.
  for (const [m, o] of SHOTS) {
    if (!now.has(m) && (o.k < 8 || o.k == 19)) {
      const c = PJ[o.k];
      glow(o.x, o.y, o.z, c[0], { size: c[2] * 2.2, life: 0.18 });
      spray(o.x, o.y, o.z, c[0], o.k == 2 ? 12 : 6, 6);
    }
  }
  SHOTS = now;
}
function coinFx(dt) {
  const now = new Set(GD);
  for (const c of GD) {
    if (often(1.2, dt)) {
      glow(c.position.x, 0.55, c.position.z, 0xffe070, { vy: 0.7, size: 0.3, life: 0.5 });
    }
  }
  for (const c of COINS) {
    if (!now.has(c)) {
      const p = c.position;
      glow(p.x, 0.6, p.z, 0xffd23a, { size: 1.1, life: 0.22 });
      spray(p.x, 0.6, p.z, 0xffe890, 4, 4, { lo: 0.8, hi: 1.6 });
    }
  }
  COINS = now;
}
// Totems, arrow rain and healing smoke.
function areaFx(dt) {
  const g = NET.role == 'guest';
  for (const t of g ? GTO.values() : TO) {
    const x = t.g.position.x,
      z = t.g.position.z;
    t.vt = (t.vt || 0) - dt;
    if (t.k == 0) {
      if (often(13, dt)) {
        glow(x + rnd(-0.07, 0.07), rnd(0.85, 1.1), z + rnd(-0.07, 0.07), Math.random() < 0.4 ? 0xffd040 : 0xff6a10, {
          vy: rnd(0.5, 1.2),
          size: rnd(0.18, 0.4),
          life: 0.45,
          alpha: 0.5,
        });
      }
      if (t.vt <= 0) {
        t.vt = 0.8;
        decal('glow', x, z, 0.9, 0xff6a10, { life: 1, alpha: 0.2 });
      }
    } else {
      const c = t.k == 1 ? 0x50ff80 : 0xc8d8e8,
        r = t.r || 5.4;
      if (often(8, dt)) {
        rise(x, z, r, c, 1, { y: 0.3, s: 0.5 });
      }
      orbit({ x, z }, c, 2, 0.3, 1.05, t.k == 1 ? 2.5 : 1.4, 0.13);
      if (t.vt <= 0) {
        t.vt = 1.1;
        decal('wave', x, z, r, c, { from: 0.1, life: 1.1, alpha: 0.25 });
      }
    }
  }
  // Empowered totems keep a golden swirl while they last.
  for (const t of g ? GTO.values() : TO) {
    if (!t.em) {
      continue;
    }
    const x = t.g.position.x,
      z = t.g.position.z;
    orbit({ x, z }, 0xffd860, 2, 0.6, 0.6, 4, 0.17);
    if (often(9, dt)) {
      rise(x, z, 0.6, [0xffa030, 0x80ffa0, 0xd8f0ff][t.k], 1, { y: 0.2, s: 0.5 });
    }
    t.gt = (t.gt || 0) - dt;
    if (t.gt <= 0) {
      t.gt = 1.2;
      decal('rune', x, z, 1.1, 0xffd860, { life: 1.3, spin: 2, alpha: 0.28 });
    }
  }
  for (const z of g ? GZN.values() : ZN) {
    const c = 0xfff0c0;
    z.vt = (z.vt || 0) - dt;
    if (z.vt <= 0) {
      z.vt = 0.6;
      decal('rune', z.x, z.z, z.r, c, { life: 0.75, alpha: 0.3, spin: 0.6 });
    }
    for (let i = 0; i < 3; i++) {
      if (often(12, dt)) {
        const a = rnd(0, PI * 2),
          d = z.r * Math.sqrt(Math.random()),
          x = z.x + Math.cos(a) * d,
          zz = z.z + Math.sin(a) * d;
        spray(x, 0.15, zz, c, 3, 3.5, { life: 0.22, lo: 0.4, hi: 1.1 });
        glow(x, 0.2, zz, c, { size: 0.8, life: 0.15, alpha: 0.5 });
      }
    }
  }
  // Burning ground: flames for as long as they last.
  for (const f of FFX) {
    const n = f.rate * dt * 0.8;
    for (let i = Math.floor(n + Math.random()); i > 0; i--) {
      const q = f.at(),
        hot = Math.random();
      glow(q.x, rnd(0.2, 0.5), q.z, flameColor(hot, 0.2, 0.65), {
        vy: rnd(0.8, 1.4) * f.h * 0.5,
        size: rnd(0.45, 1),
        life: rnd(0.3, 0.6),
        alpha: 0.8,
      });
    }
  }
  for (const s of PSM) {
    if (often(20, dt)) {
      rise(s.x, s.z, s.r, 0xb0ffc0, 1);
    }
    s.vt = (s.vt || 0) - dt;
    if (s.vt <= 0) {
      s.vt = 0.5;
      decal('wave', s.x, s.z, s.r, 0x60ff90, { from: 0.15, life: 0.6, alpha: 0.6 });
    }
  }
}
// Per-frame entry point, called from vfx() with game-scaled time.
function vfxAll(dtGame) {
  const dt = dtGame / TS;
  wallFxTick(dtGame);
  if (state != 'menu') {
    for (const pl of PL) {
      if (NET.role != 'guest') {
        pl.fxb = buffBits(pl);
      }
      playerFx(pl, dt);
      druidAura(pl, dt);
    }
    for (const e of E) {
      if (!e.dead) {
        enemyFx(e, dt);
      }
    }
    shotFx(dt);
    coinFx(dt);
    areaFx(dt);
    iceFxTick(dtGame);
    dagFxTick();
    illuFxTick(dtGame);
    potBubbleTick(dtGame);
    stoneBubbleTick(dtGame);
    necroMarkFx();
    wlkFxTick(dtGame);
    windFxTick(dtGame);
    bardFxTick(dtGame);
    priestFxTick(dtGame);
    mudFxTick(dtGame);
  }
  vfxStep(dt);
}
function vfxForget() {
  SHOTS = new Map();
  COINS = new Set();
}
