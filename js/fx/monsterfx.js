// Warcraft 3 style monster attack, ability and death effects, built on vfx.js. Cosmetic only;
// host and guests run it from the same state (swing timer, position and 'vx' events).

// --- Extra painted textures: ground cracks, liquid splats and soft smoke ---
TEX.crack = canvasTex(256, (g, r) => {
  radial(g, r * 0.35, [
    [0, 0.8],
    [1, 0],
  ]);
  g.strokeStyle = '#fff';
  g.lineCap = 'round';
  const branch = (x, y, a, w, n, seed) => {
    for (let k = 0; k < n; k++) {
      a += (hsh(seed, k) - 0.5) * 0.9;
      const nx = x + Math.cos(a) * r * 0.13,
        ny = y + Math.sin(a) * r * 0.13;
      g.lineWidth = w * (1 - k / n) + 1;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(nx, ny);
      g.stroke();
      x = nx;
      y = ny;
      if (k == 2 && w > 5) {
        branch(x, y, a + (hsh(seed, 9) > 0.5 ? 0.8 : -0.8), w * 0.5, 3, seed + 31);
      }
    }
  };
  for (let i = 0; i < 9; i++) {
    branch(0, 0, (i * PI * 2) / 9 + hsh(i, 5) * 0.4, 9, 5 + Math.floor(hsh(i, 8) * 2), i);
  }
});
TEX.splat = canvasTex(128, (g, r) => {
  radial(g, r * 0.52, [
    [0, 0.95],
    [0.75, 0.9],
    [1, 0],
  ]);
  for (let i = 0; i < 26; i++) {
    const a = hsh(i, 2) * PI * 2,
      d = r * (0.3 + hsh(i, 4) * 0.6),
      s = r * (0.03 + hsh(i, 6) * 0.12) * (1.25 - d / r);
    g.save();
    g.translate(Math.cos(a) * d, Math.sin(a) * d);
    radial(g, s * 1.6, [
      [0, 0.9],
      [0.6, 0.8],
      [1, 0],
    ]);
    g.restore();
  }
});
TEX.smoke = canvasTex(128, (g, r) => {
  for (let i = 0; i < 22; i++) {
    const a = hsh(i, 12) * PI * 2,
      d = r * 0.52 * Math.sqrt(hsh(i, 14));
    g.save();
    g.translate(Math.cos(a) * d, Math.sin(a) * d);
    radial(g, r * (0.22 + hsh(i, 16) * 0.24), [
      [0, 0.42],
      [0.6, 0.22],
      [1, 0],
    ]);
    g.restore();
  }
});
noMip(TEX.smoke);

// A soft billboard puff that rises, grows and fades (dust, smoke, gas).
function smoke(x, y, z, c, o = {}) {
  if (LOWFX && Math.random() < 0.5) {
    return;
  }
  const m = new THREE.Sprite(
    own(new THREE.SpriteMaterial({ map: TEX.smoke, color: c, transparent: true, depthWrite: false }))
  );
  m.renderOrder = 4;
  const size = o.size || 1.2,
    al = o.alpha == null ? 0.75 : o.alpha,
    vx = o.vx || 0,
    vy = o.vy == null ? 0.9 : o.vy,
    vz = o.vz || 0,
    rot = rnd(0, 6);
  return vobj(m, o.life || 0.8, (q, k) => {
    const e = 1 - (1 - k) * (1 - k);
    m.position.set(x + vx * e, y + vy * e, z + vz * e);
    const s = size * (0.55 + e * 0.9);
    m.scale.set(s, s, 1);
    m.material.rotation = rot + k * 0.8;
    m.material.opacity = al * Math.min(1, k * 7 + 0.2) * (1 - k);
  });
}
function dustRing(x, z, r, c, n = 10) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2 + rnd(-0.2, 0.2);
    smoke(x + Math.cos(a) * r * 0.25, 0.35, z + Math.sin(a) * r * 0.25, c, {
      vx: Math.cos(a) * r * 0.8,
      vz: Math.sin(a) * r * 0.8,
      vy: rnd(0.2, 0.8),
      size: rnd(0.9, 1.5),
      life: rnd(0.45, 0.8),
      alpha: 0.65,
    });
  }
}
// Solid debris that arcs and lands: rocks, bone shards, wood, chitin, droplets.
function chunks(x, y, z, cols, n, sp = 6, size = 0.14) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, PI * 2),
      v = rnd(0.3, 1) * sp;
    BITS.add(
      particle(x, y, z, cols[i % cols.length], {
        vx: (Math.cos(a) * v) / TS,
        vy: (rnd(0.5, 1.2) * sp) / TS,
        vz: (Math.sin(a) * v) / TS,
        grav: 22 / TS / TS,
        size: rnd(0.6, 1.4) * size,
        life: 1.1,
        life0: 1.1,
        fade: 1 / TS,
        spin: 9 / TS,
      })
    );
  }
}
// Liquid spray: heavy glowing droplets plus a stain on the ground.
function splash(x, y, z, c, stain, n, sp, r) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, PI * 2),
      v = rnd(1, sp);
    glow(x, y, z, c, {
      vx: Math.cos(a) * v,
      vz: Math.sin(a) * v,
      vy: rnd(1.5, sp),
      grav: 18,
      size: rnd(0.18, 0.42),
      life: rnd(0.35, 0.7),
      grow: -0.3,
    });
  }
  if (r) {
    decal('splat', x, z, r, stain, { life: 4, alpha: 0.75 });
  }
}
// Claw marks: n parallel crescents.
function rake(p, a, r, c, n, o = {}) {
  const dir = Math.random() < 0.5 ? 1 : -1;
  for (let i = 0; i < n; i++) {
    crescent(p, a + (i - (n - 1) / 2) * 0.07, o.arc || 80, r * (1 - i * 0.14), i == 0 ? o.core || 0xffffff : c, {
      y: (o.y || 1) + (i - (n - 1) / 2) * 0.28,
      life: 0.17 + i * 0.03,
      dir,
      alpha: 0.9,
    });
  }
}

// --- Basic attacks ---
// The blow lands when the wind-up ends: strike() runs then, in front of the monster.
const MSTRIKE = {
  goblin(p, a, x, z, e) {
    rake(p, a, e.cr + 1.1, 0xc8d0d8, 2, { y: 0.7, arc: 90 });
    spray(x, 0.8, z, 0xfff0b0, 6, 6, { life: 0.2 });
  },
  warrior(p, a, x, z, e) {
    crescent(p, a, 125, e.cr + 1.5, 0xd8e0ea, { y: 1, life: 0.24 });
    crescent(p, a, 95, e.cr + 1.25, 0x60c8ff, { y: 0.85, life: 0.18, alpha: 0.7 });
    spray(x, 1, z, 0xffe8a0, 10, 8, { life: 0.22 });
    puff(x, z, 0.4, 0xc8bc98, 3);
  },
  ogre(p, a, x, z, e) {
    crescent(p, a, 140, e.cr + 1.7, 0xffd8a0, { y: 1.4, life: 0.26 });
    const fx_ = p.x + Math.sin(a) * (e.cr + 1),
      fz = p.z + Math.cos(a) * (e.cr + 1);
    decal('crack', fx_, fz, 2, 0x1c1008, { life: 3.5, alpha: 0.85, from: 0.6 });
    decal('wave', fx_, fz, 2.6, 0xe8c890, { from: 0.15, life: 0.35, alpha: 0.8 });
    dustRing(fx_, fz, 2, 0xa8885c, 11);
    chunks(fx_, 0.3, fz, [0x8a7050, 0x6a5a48, 0xa89070], 12, 7, 0.17);
    glow(fx_, 0.5, fz, 0xffc060, { size: 2.4, life: 0.16 });
    quake(fx_, fz, 0.22);
  },
  slime(p, a, x, z) {
    splash(x, 0.7, z, 0x70ff60, 0x1e6a28, 12, 6, 0.9);
    glow(x, 0.8, z, 0x90ff70, { size: 1.7, life: 0.18 });
  },
  sapper(p, a, x, z, e) {
    rake(p, a, e.cr + 1.1, 0xffa040, 1);
    spray(x, 0.9, z, 0xffd060, 12, 7);
    smoke(x, 1, z, 0x3a3230, { size: 0.9, life: 0.45 });
  },
  spec(p, a, x, z, e) {
    rake(p, a, e.cr + 1.6, 0x8060ff, 3, { y: 1.1, arc: 100, core: 0xd8f8ff });
    glow(x, 1.2, z, 0x90a0ff, { size: 2, life: 0.2 });
    for (let i = 0; i < 5; i++) {
      smoke(x + rnd(-0.3, 0.3), rnd(0.6, 1.5), z + rnd(-0.3, 0.3), 0x6050b0, { size: 0.8, life: 0.45, alpha: 0.5 });
    }
  },
  scorp(p, a, x, z, e) {
    for (const s of [-1, 1]) {
      crescent(p, a + s * 0.35, 80, e.cr + 1.1, 0xf0d880, { y: 0.65, life: 0.2, dir: -s });
    }
    spray(x, 0.7, z, 0xfff0a0, 9, 7, { life: 0.2 });
    splash(x, 0.7, z, 0xa0f030, 0, 5, 4, 0);
    puff(x, z, 0.4, 0xb89868, 3);
  },
};
const monKind = (t) =>
  t.brute || t.mino
    ? 'ogre'
    : t.slime
      ? 'slime'
      : t.bomb
        ? 'sapper'
        : t.spec
          ? 'spec'
          : t.scorp
            ? 'scorp'
            : t.n == 'mob_skeleton_warrior'
              ? 'warrior'
              : 'goblin';
// A ranged monster starts its attack: bowstring snap, blowpipe breath or gathering shadow.
function muzzle(e, p, a) {
  const x = p.x + Math.sin(a) * 0.8,
    z = p.z + Math.cos(a) * 0.8;
  if (e.t.shade) {
    implode(V(x, 0, z), 0xb060ff, 10, 1.1);
    glow(x, 1.4, z, 0x7020c0, { size: 1.5, life: 0.28, grow: 0.4 });
    decal('rune', p.x, p.z, e.cr + 0.7, 0x9040ff, { life: 0.5, spin: 6, alpha: 0.7 });
  } else if (e.ti == 8) {
    for (let i = 0; i < 3; i++) {
      smoke(x + Math.sin(a) * i * 0.2, 1.1, z + Math.cos(a) * i * 0.2, 0x80c060, {
        size: 0.5,
        life: 0.35,
        vx: Math.sin(a),
        vz: Math.cos(a),
        vy: 0.2,
        alpha: 0.6,
      });
    }
    glow(x, 1.1, z, 0xa0ff60, { size: 0.7, life: 0.14 });
  } else {
    glow(x, 1.3, z, 0xfff0d0, { size: 0.8, life: 0.12 });
    for (let i = 0; i < 4; i++) {
      streak(
        x,
        1.4,
        z,
        0xe8f4ff,
        Math.sin(a) * rnd(7, 13) + rnd(-2, 2),
        rnd(-1, 2),
        Math.cos(a) * rnd(7, 13) + rnd(-2, 2),
        { life: 0.16, grav: 0 }
      );
    }
  }
}

// Per-frame hook called by enemyFx(): swings, delayed impacts and each monster's ambient effects.
function monsterFx(e, dt, bits) {
  const p = e.g.position,
    a = e.g.rotation.y,
    v = e.vx,
    t = e.t,
    s = Math.sin(a),
    c = Math.cos(a);
  if (e.sw > v.sw + 0.05) {
    if (t.rg) {
      muzzle(e, p, a);
    } else {
      v.imp = NPC_ABILITIES.melee.charge;
    }
  }
  v.sw = e.sw;
  if (v.imp > 0) {
    if (bits & 1) {
      v.imp = 0;
    } else if ((v.imp -= dt) <= 0) {
      const r = e.cr + 0.6;
      MSTRIKE[monKind(t)](p, a, p.x + s * r, p.z + c * r, e);
    }
  }
  if (!e.g.visible) {
    return;
  }
  const moved = Math.hypot(p.x - (v.x == null ? p.x : v.x), p.z - (v.z == null ? p.z : v.z));
  v.x = p.x;
  v.z = p.z;
  v.d = (v.d || 0) + moved;
  // Heavy monsters kick up dust; the slime leaves a trail of ooze.
  if (v.d > (t.brute || t.mino ? 2 : 1.5)) {
    v.d = 0;
    if (t.brute || t.mino) {
      smoke(p.x, 0.25, p.z, 0xa8885c, { size: 1.4, life: 0.55, alpha: 0.5 });
      quake(p.x, p.z, 0.04);
    } else if (t.slime && p.y < 0.2) {
      decal('splat', p.x, p.z, 0.75, 0x2a8a34, { life: 1.6, alpha: 0.5 });
    } else if (t.scorp) {
      puff(p.x - s, p.z - c, 0.5, 0xb89868, 2);
    }
  }
  if (t.bomb) {
    const u = e.g.userData;
    if (u.fuse && often(16, dt)) {
      const q = u.fuse.getWorldPosition(_mv);
      spray(q.x, q.y, q.z, Math.random() < 0.5 ? 0xfff080 : 0xff8020, 2, 3, { life: 0.22, w: 0.04 });
      if (often(0.3, 1)) {
        smoke(q.x, q.y + 0.2, q.z, 0x4a4440, { size: 0.5, life: 0.6, alpha: 0.5 });
      }
    }
  } else if (t.spec) {
    if (often(10, dt)) {
      smoke(p.x + rnd(-0.35, 0.35), rnd(0.15, 0.7), p.z + rnd(-0.35, 0.35), 0x4a3a90, {
        size: rnd(0.6, 1),
        life: 0.7,
        vy: -0.2,
        alpha: 0.45,
      });
    }
    if (often(7, dt)) {
      glow(p.x + rnd(-0.5, 0.5), rnd(0.3, 1.8), p.z + rnd(-0.5, 0.5), 0x90c0ff, { vy: 0.9, size: 0.22, life: 0.7 });
    }
  } else if (t.slime) {
    if (p.y > 0.4 && often(30, dt)) {
      glow(p.x + rnd(-0.5, 0.5), p.y + rnd(0, 0.5), p.z + rnd(-0.5, 0.5), 0x60e050, {
        grav: 14,
        size: rnd(0.25, 0.45),
        life: 0.45,
      });
    }
    if (often(4, dt)) {
      glow(p.x + rnd(-0.6, 0.6), rnd(0.2, 1), p.z + rnd(-0.6, 0.6), 0xb0ff80, { vy: 0.5, size: 0.18, life: 0.6 });
    }
  } else if (t.scorp) {
    if (often(2.5, dt)) {
      glow(p.x - s * 0.05, 1.65, p.z - c * 0.05, 0xa0ff30, { grav: 9, size: 0.2, life: 0.5, grow: -0.2 });
    }
  } else if (t.shade) {
    if (often(5, dt)) {
      smoke(p.x + rnd(-0.35, 0.35), 0.25, p.z + rnd(-0.35, 0.35), 0x2a1048, {
        size: 0.9,
        life: 0.8,
        vy: 0.1,
        alpha: 0.5,
      });
    }
  }
  // Wind-up of the sapper's fuse and the scorpion's sting.
  const aim = e.ws == 1 || (e.tel && e.tel[0]);
  if (aim && t.bomb && often(14, dt)) {
    glow(p.x, 1.3, p.z, 0xff6020, { size: rnd(1.2, 2), life: 0.14, alpha: 0.55 });
    smoke(p.x, 1.8, p.z, 0x302820, { size: 0.8, life: 0.55 });
  }
  if (aim && t.scorp && often(18, dt)) {
    implode(V(p.x, 0, p.z), 0xa0ff30, 1, 1.2);
  }
  if (aim && t.shade && often(20, dt)) {
    implode(V(p.x + s * 0.5, 0, p.z + c * 0.5), 0xb060ff, 2, 1.6);
  }
}
const _mv = V();

// --- Deaths ---
function monDeathFx(e) {
  const p = e.g.position,
    t = e.t,
    x = p.x,
    z = p.z;
  if (t.crate) {
    chunks(x, 0.6, z, [0x9a6a3a, 0x5a3a1a, 0x86592e], 16, 7, 0.2);
    dustRing(x, z, 1.4, 0xb8986c, 7);
  } else if (t.o.skel) {
    chunks(x, 1, z, [0xd9cfb2, 0xeae2c8, 0x9a8c6c], 14, 6, 0.15);
    dustRing(x, z, 1.1, 0xc8bc98, 6);
    for (let i = 0; i < 4; i++) {
      glow(x + rnd(-0.3, 0.3), 1.4, z + rnd(-0.3, 0.3), 0x60d8ff, { vy: rnd(1, 2.5), size: 0.5, life: 0.7 });
    }
  } else if (t.slime) {
    splash(x, 0.7, z, 0x70f060, 0x1e6a28, 34, 8, 2.2);
    chunks(x, 0.8, z, [0x4aba50, 0x2e8a3c, 0xd8d0a8], 10, 6, 0.18);
  } else if (t.spec || t.shade) {
    const c = t.spec ? 0x90b0ff : 0xb060ff;
    implode(V(x, 0, z), c, 20, 2);
    for (let i = 0; i < 8; i++) {
      smoke(x + rnd(-0.5, 0.5), rnd(0.4, 1.6), z + rnd(-0.5, 0.5), 0x34206a, { size: 1.3, life: 0.9, vy: 1.6 });
    }
    pillar(x, z, c, { r: 0.5, h: 5, life: 0.55, alpha: 0.6 });
  } else if (t.scorp) {
    splash(x, 0.7, z, 0xa0e830, 0x3a5a10, 18, 6, 1.7);
    chunks(x, 0.7, z, [0xc0a030, 0x6a5818, 0x9a8026], 14, 7, 0.19);
  } else {
    const big = !!(t.brute || t.mino);
    splash(x, 1, z, 0xb01408, 0x3c0804, big ? 26 : 12, big ? 7 : 5, big ? 2.4 : 1.1);
    if (big) {
      dustRing(x, z, 2.6, 0xa8885c, 12);
      decal('crack', x, z, 2.2, 0x1c1008, { life: 3, alpha: 0.7 });
      quake(x, z, 0.25);
    }
    if (t.bomb) {
      smoke(x, 0.9, z, 0x403830, { size: 1.4, life: 0.7 });
    }
  }
}

// --- Special abilities (replace the basic versions in vfxplay.js; same names and arguments) ---
Object.assign(VX, {
  // Slime leap landing: crater, crown of acid and a lingering pool.
  splat(x, z) {
    const r = NPC_ABILITIES.slimeJump.radius;
    decal('wave', x, z, r + 0.3, 0x90ff80, { from: 0.15, life: 0.45, alpha: 1 });
    decal('crack', x, z, r * 0.9, 0x102408, { life: 4, alpha: 0.7, from: 0.5 });
    decal('splat', x, z, r * 0.95, 0x28903a, { life: 5, alpha: 0.8, from: 0.4 });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * PI * 2,
        v = r * 2.2;
      glow(x + Math.cos(a), 0.3, z + Math.sin(a), i % 2 ? 0x70ff60 : 0x30c040, {
        vx: Math.cos(a) * v,
        vz: Math.sin(a) * v,
        vy: rnd(5, 8),
        grav: 22,
        drag: 1,
        size: rnd(0.4, 0.7),
        life: rnd(0.45, 0.65),
        grow: -0.4,
      });
    }
    splash(x, 0.5, z, 0xb0ff80, 0, 22, 9, 0);
    chunks(x, 0.3, z, [0x4aba50, 0x2e8a3c, 0x6a5a48], 14, 8, 0.18);
    for (let i = 0; i < 7; i++) {
      smoke(x + rnd(-r, r) * 0.6, 0.4, z + rnd(-r, r) * 0.6, 0x70c050, { size: 1.3, life: 1.1, alpha: 0.4 });
    }
    quake(x, z, 0.32);
  },
  // Sapper blast: white flash, rolling fireball, mushroom of smoke, shrapnel and a smouldering crater.
  bomb(x, z) {
    const r = NPC_ABILITIES.bombExplosion.radius;
    explosion(x, z, r, 0xff4a10, 0xffe060);
    glow(x, 1.5, z, 0xffffff, { size: r * 2.2, life: 0.12, grow: 0.5 });
    pillar(x, z, 0xff8020, { r: 1.4, h: 7, life: 0.5 });
    decal('crack', x, z, r * 0.95, 0x0c0602, { life: 6, alpha: 0.9, from: 0.5 });
    decal('scorch', x, z, r * 0.9, 0x140a04, { life: 6, alpha: 0.8 });
    decal('glow', x, z, r * 0.55, 0xff5a10, { life: 2, alpha: 0.7 });
    for (let i = 0; i < 26; i++) {
      glow(x + rnd(-1, 1), rnd(0.4, 1.4), z + rnd(-1, 1), i % 3 ? 0xff6a10 : 0xffd040, {
        vx: rnd(-3, 3),
        vz: rnd(-3, 3),
        vy: rnd(1, 6),
        drag: 2.5,
        size: rnd(1, 2),
        life: rnd(0.3, 0.65),
        grow: 0.3,
      });
    }
    dustRing(x, z, r, 0x8a6a48, 14);
    for (let i = 0; i < 9; i++) {
      smoke(x + rnd(-0.5, 0.5), 0.8 + i * 0.32, z + rnd(-0.5, 0.5), i < 3 ? 0x5a3820 : 0x241e1a, {
        size: i > 6 ? rnd(2.8, 3.6) : rnd(1.4, 2.2),
        life: rnd(1, 1.6),
        vy: 1.4 + i * 0.18,
        alpha: 0.85,
      });
    }
    chunks(x, 0.6, z, [0x2c2a30, 0x7a5a30, 0x8a7050, 0xff7a20], 24, 10, 0.18);
    for (let i = 0; i < 14; i++) {
      const a = rnd(0, PI * 2),
        v = rnd(6, 13);
      streak(x, 1, z, 0xffb040, Math.cos(a) * v, rnd(4, 11), Math.sin(a) * v, {
        life: 0.7,
        len: 0.08,
        w: 0.1,
        grav: 20,
      });
    }
    quake(x, z, 0.6);
  },
  // Wraith blink: the soul is sucked away in a vortex and erupts at the destination.
  warp(x0, z0, x1, z1) {
    const r = NPC_ABILITIES.ghostTeleport.radius;
    implode(V(x0, 0, z0), 0x90a0ff, 20, 2.2);
    for (let i = 0; i < 5; i++) {
      smoke(x0 + rnd(-0.4, 0.4), rnd(0.4, 1.6), z0 + rnd(-0.4, 0.4), 0x34206a, { size: 1.2, life: 0.7, vy: 0.4 });
    }
    for (let i = 1; i < 12; i++) {
      const u = i / 12;
      smoke(x0 + (x1 - x0) * u, 1, z0 + (z1 - z0) * u, 0x6a50c0, {
        size: 0.9,
        life: 0.25 + u * 0.3,
        vy: 0.2,
        alpha: 0.55,
      });
      glow(x0 + (x1 - x0) * u, 1 + Math.sin(u * PI * 3) * 0.4, z0 + (z1 - z0) * u, 0xa0d0ff, {
        size: 0.5,
        life: 0.2 + u * 0.2,
      });
    }
    pillar(x1, z1, 0x8060e0, { r: 1.1, h: 5.5, life: 0.5 });
    decal('rune', x1, z1, r, 0xa080ff, { life: 0.7, spin: -8 });
    decal('crack', x1, z1, r * 0.8, 0x180830, { life: 2.5, alpha: 0.7 });
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * PI * 2;
      glow(x1 + Math.cos(a) * 0.5, rnd(0.3, 1), z1 + Math.sin(a) * 0.5, i % 3 ? 0x8060ff : 0xd8f8ff, {
        vx: Math.cos(a) * r * 2.4 - Math.sin(a) * 4,
        vz: Math.sin(a) * r * 2.4 + Math.cos(a) * 4,
        vy: rnd(0, 2),
        drag: 2.8,
        size: rnd(0.35, 0.65),
        life: 0.45,
      });
    }
    rise(x1, z1, 1.6, 0xc0e0ff, 14);
  },
  // Scorpion sting: tail whip and a lance of venom.
  sting(x, z, ax, az) {
    const a = Math.atan2(ax, az),
      p = V(x, 0, z);
    crescent(p, a, 60, 2.4, 0xc8ff40, { y: 1.5, life: 0.22 });
    glow(x + ax, 1.2, z + az, 0xd0ff40, { size: 2, life: 0.18 });
    for (let i = 0; i < 16; i++) {
      const v = rnd(7, 20);
      glow(x + ax, 1.2, z + az, i % 3 ? 0x90e020 : 0xe0ff80, {
        vx: ax * v + rnd(-2, 2),
        vz: az * v + rnd(-2, 2),
        vy: rnd(-0.5, 2),
        grav: 8,
        drag: 2,
        size: rnd(0.2, 0.42),
        life: rnd(0.2, 0.4),
      });
    }
    for (let i = 1; i < 5; i++) {
      smoke(x + ax * i * 0.8, 1, z + az * i * 0.8, 0x78b820, {
        size: 0.7 + i * 0.12,
        life: 0.4 + i * 0.08,
        vy: 0.3,
        alpha: 0.5,
      });
    }
    decal('splat', x + ax * 1.4, z + az * 1.4, 0.9, 0x4a7010, { life: 2.5, alpha: 0.6 });
  },
  // Shadow beam: black core wrapped in two violet helixes, with a burning trench under it.
  shadowray(x, z, ax, az) {
    const L = NPC_ABILITIES.shadowRay.len,
      w = NPC_ABILITIES.shadowRay.width / 2;
    for (let d = 0.8; d < L; d += 0.55) {
      const px = x + ax * d,
        pz = z + az * d;
      glow(px, 1, pz, 0x8030e0, { size: w * 2.3, life: 0.34, alpha: 0.8 });
      glow(px, 1, pz, 0x12001c, { size: w * 0.9, life: 0.28, alpha: 0.95, grow: -0.3 });
      for (const s of [0, PI]) {
        const q = d * 1.9 + s,
          o = Math.cos(q) * w * 0.9;
        glow(px + az * o, 1 + Math.sin(q) * w * 0.9, pz - ax * o, 0xe8b0ff, {
          size: 0.34,
          life: 0.28 + (d / L) * 0.18,
        });
      }
    }
    for (let d = 1.5; d < L; d += 2) {
      const px = x + ax * d,
        pz = z + az * d;
      smoke(px, 0.6, pz, 0x2a0c48, { size: w * 2.2, life: 0.85, vy: 1.2, alpha: 0.6 });
      decal('crack', px, pz, w + 0.7, 0x14042a, { life: 2.5, alpha: 0.8, from: 0.6 });
      rise(px, pz, w, 0xb060ff, 3);
    }
    bolt(x, 1, z, x + ax * L, 1, z + az * L, 0xf0d8ff, { n: 16, jit: 0.5, w: 0.12, life: 0.25 });
    bolt(x, 1.3, z, x + ax * L, 1, z + az * L, 0x9040ff, { n: 12, jit: 0.8, w: 0.09, life: 0.34 });
    glow(x + ax, 1.2, z + az, 0xd090ff, { size: 3, life: 0.2 });
    pillar(x + ax * L, z + az * L, 0x9040ff, { r: 0.7, h: 3.5, life: 0.4 });
    quake(x + (ax * L) / 2, z + (az * L) / 2, 0.28);
  },
  shadowboom(x, z, r) {
    explosion(x, z, r, 0x7a20d0, 0xd8a0ff);
    decal('crack', x, z, r * 0.85, 0x14042a, { life: 3, alpha: 0.85, from: 0.5 });
    decal('rune', x, z, r * 0.9, 0xb060ff, { life: 0.55, spin: 9, from: 0.2 });
    glow(x, 1, z, 0x10001a, { size: r * 1.2, life: 0.28, alpha: 0.95, grow: 0.5 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * PI * 2;
      smoke(x + Math.cos(a) * 0.4, 0.7, z + Math.sin(a) * 0.4, 0x2a0c48, {
        vx: Math.cos(a) * r * 0.7,
        vz: Math.sin(a) * r * 0.7,
        size: 1.3,
        life: 0.75,
        vy: 1,
      });
    }
    quake(x, z, 0.18);
  },
});
