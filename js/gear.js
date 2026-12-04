// Visible gear: every permanent item bought adds 3D pieces to the buyer's orc, hung from its bones to follow the animation.
// Over the network it travels as a per-player bitmask in the snapshot.
const GEAR_IDS = SHOP_CATS.flatMap((c) => c.items)
  .filter((i) => !i.rep)
  .map((i) => i.id);
const GOLD = 0xc9a24a, // gold
  IRON = 0x8c8f96, // iron
  DIRON = 0x5a5e66, // dark iron
  LEATH = 0x6a4426; // leather
function gearMask(pl) {
  if (NET.role == 'guest') {
    return pl.gm | 0;
  }
  let m = 0;
  for (const id of inv(pl)) {
    const i = GEAR_IDS.indexOf(id);
    if (i >= 0) {
      m |= 1 << i;
    }
  }
  return m;
}
const hasG = (m, id) => (m >> GEAR_IDS.indexOf(id)) & 1;
// Marks animated (unmerged) pieces; k = animation type.
const dynG = (m, k, o) => {
  m.traverse((c) => (c.userData.dyn = 1));
  m.userData.gk = { k, ...o };
  return m;
};
// Builds the gear groups per bone, in each bone's local coordinates.
function gearBuild(pl, mask) {
  const fem = pl.fem,
    f = fem ? 0.84 : 1,
    th = fem ? 0.88 : 1,
    cy = fem ? 0.78 : 0.8,
    cz = fem ? 0.04 : 0.07,
    cr = fem ? 0.43 : 0.52,
    shaman = classIsShaman(pl.w);
  const G = {
    up: new THREE.Group(),
    hd: new THREE.Group(),
    aL: new THREE.Group(),
    wp: new THREE.Group(),
    lL: new THREE.Group(),
    lR: new THREE.Group(),
  };
  const up = G.up,
    hd = G.hd,
    arms = [G.aL, G.wp],
    legs = [
      [G.lL, -1],
      [G.lR, 1],
    ];
  // --- Armor ---
  if (hasG(mask, 'light_leather')) {
    // leather vest: torso, crossed straps and buckle
    up.add(TC(0.4 * f, 0.45 * f, 0.44, LEATH, 0, 0.34, 0, 8, [1, 1, 0.74]));
    for (const sx of [-1, 1]) {
      up.add(
        B(0.1, 0.62, 0.045, 0x4e3018, sx * 0.17 * f, 0.78, cz + cr * 0.62 + 0.02)
          .rotateX(0.22)
          .rotateZ(sx * 0.32)
      );
    }
    up.add(B(0.1, 0.08, 0.05, GOLD, 0, 0.6, cz + cr * 0.6 + 0.04));
  }
  if (hasG(mask, 'health_stone')) {
    for (const [l] of legs) // knee guards with a green gem (stamina)
    {
      l.add(
        SP(0.11, IRON, 0, -0.36, 0.1, [1.15, 1, 0.65]),
        mesh(geo('Sphere', 0.045, 6, 4), 0, 0, -0.36, 0.17, MB(0x50ff80))
      );
    }
  }
  if (hasG(mask, 'heavy_mail')) {
    // iron breastplate: cuirass over the chest, abdomen plates and rivets
    up.add(
      SP(cr * 1.07, IRON, 0, cy, cz + 0.02, [1.05, 0.6, 0.66], [0.22, 0, 0]),
      B(0.06, 0.36, 0.05, GOLD, 0, cy - 0.02, cz + cr * 0.7 + 0.04).rotateX(0.22)
    );
    for (let r = 0; r < 2; r++) {
      up.add(TC((0.41 - r * 0.02) * f, (0.43 - r * 0.02) * f, 0.1, DIRON, 0, 0.22 + r * 0.14, 0, 8, [1, 1, 0.74]));
    }
    for (const sx of [-1, 1]) {
      up.add(SP(0.035, GOLD, sx * 0.3 * f, cy + 0.12, cz + cr * 0.55));
    }
  }
  if (hasG(mask, 'fighter_chestplate')) {
    // champion armor: golden helm with horns and plume (crown on the shaman) and golden pauldrons
    if (shaman) {
      hd.add(TC(0.3, 0.3, 0.08, GOLD, 0, 0.12, -0.01, 9));
      for (let i = -1; i <= 1; i++) {
        hd.add(
          CN(0.05, 0.16, 4, GOLD, i * 0.12, 0.22, 0.26 - Math.abs(i) * 0.04),
          mesh(geo('Sphere', 0.035, 6, 4), 0, i * 0.12, 0.13, 0.29 - Math.abs(i) * 0.04, MB(0xff3030))
        );
      }
    } else {
      hd.add(
        HS(0.31, GOLD, 0, 0.1, -0.02, [1.05, 1, 1.06]),
        TC(0.32, 0.32, 0.05, 0xa8822e, 0, 0.1, -0.02, 9),
        B(0.05, 0.2, 0.05, GOLD, 0, 0.0, 0.29)
      );
      for (const sx of [-1, 1]) {
        hd.add(CN(0.07, 0.36, 5, 0xf0e8d0, sx * 0.3, 0.26, 0).rotateZ(-sx * 0.9));
      }
      for (let i = 0; i < 4; i++) {
        hd.add(SP(0.5, 0xc02020, 0, 0.42 - i * 0.03, -0.06 - i * 0.1, [0.05, 0.12, 0.12]));
      }
    }
    for (const sx of [-1, 1]) {
      up.add(
        HS(0.315, GOLD, sx * 0.64, 0.97, 0, [1.15, 1, 1.1], [0, 0, -sx * 0.35]),
        TC(0.33, 0.35, 0.06, 0xa8822e, sx * 0.62, 0.95, 0, 8, [1.1, 1, 1.05], [0, 0, -sx * 0.35])
      );
    }
  }
  // --- Weapons ---
  if (hasG(mask, 'voodoo_head')) {
    // sheathed dagger on the left hip
    const d = new THREE.Group();
    d.position.set(-0.45 * f, -0.02, 0.12);
    d.rotation.set(0.15, 0, 0.4);
    d.add(
      TC(0.05, 0.035, 0.36, 0x3a2414, 0, -0.15, 0, 6),
      CN(0.04, 0.08, 6, IRON, 0, -0.37, 0).rotateZ(PI),
      B(0.16, 0.04, 0.06, IRON, 0, 0.05, 0),
      TC(0.025, 0.025, 0.12, 0x5a3a20, 0, 0.12, 0, 5),
      SP(0.035, GOLD, 0, 0.19, 0)
    );
    up.add(d);
  }
  if (hasG(mask, 'strength_bracelet')) {
    for (const a of arms) {
      // strength bracelets: iron rings with golden studs
      a.add(
        TC(0.155 * th, 0.155 * th, 0.05, IRON, 0, -0.39, 0, 8),
        TC(0.19 * th, 0.19 * th, 0.06, IRON, 0, -0.57, 0, 8)
      );
      for (const q of [0, 2.1, -2.1]) {
        a.add(SP(0.032, GOLD, Math.sin(q) * 0.17 * th, -0.48, Math.cos(q) * 0.17 * th));
      }
    }
  }
  if (hasG(mask, 'skirmisher_belt')) {
    // combat rune: belt plate with a pulsing glyph
    up.add(B(0.2, 0.2, 0.04, 0x4a4a52, 0, 0.06, 0.3));
    const gm = fx(0xff8030, 1),
      gl = new THREE.Group();
    gl.position.set(0, 0.06, 0.325);
    gl.add(
      mesh(geo('Box', 0.03, 0.14, 0.02), 0, 0, 0, 0, gm),
      mesh(geo('Box', 0.03, 0.09, 0.02), 0, -0.035, 0.02, 0, gm).rotateZ(0.7),
      mesh(geo('Box', 0.03, 0.09, 0.02), 0, 0.035, 0.02, 0, gm).rotateZ(-0.7)
    );
    up.add(dynG(gl, 'pulse', { mat: gm, sp: 4 }));
  }
  if (hasG(mask, 'victory_banner')) {
    // gladiator fury: red cape, war paint and glowing eyes
    up.add(B(0.6 * f, 1, 0.035, 0x8a1a1a, 0, 0.5, -0.43).rotateX(0.12), B(0.68 * f, 0.07, 0.05, GOLD, 0, 1, -0.36));
    for (const sx of [-1, 1]) {
      hd.add(
        B(0.035, 0.11, 0.03, 0xb01818, sx * 0.11, -0.04, 0.25),
        mesh(geo('Box', 0.11, 0.065, 0.055), 0, sx * 0.11, 0.05, 0.252, MB(0xff3020))
      );
    }
    up.add(dynG(new THREE.Group(), 'embers', { c: 0xff5020 }));
  }
  // --- Magic items ---
  if (hasG(mask, 'regen_ring')) {
    // arcane crystal: orbits around the torso
    const c = mesh(geo('Octahedron', 0.11, 0), 0, 0, 0, 0, MB(0x7fe8ff));
    c.scale.y = 1.6;
    up.add(dynG(c, 'orbit', { r: 0.85, y: 1.15, sp: 2.2, ph: 0 }));
  }
  if (hasG(mask, 'sustain_gem')) {
    // power orb: floats over the right shoulder, with a halo
    const o = new THREE.Group();
    o.add(
      mesh(geo('Sphere', 0.1, 8, 6), 0, 0, 0, 0, MB(0xb060ff)),
      mesh(geo('Sphere', 0.17, 8, 6), 0, 0, 0, 0, fx(0xd090ff, 0.3, { depthWrite: false }))
    );
    up.add(dynG(o, 'bob', { x: 0.78 * f, y: 1.55, z: -0.12, sp: 2.6 }));
  }
  if (hasG(mask, 'healing_scepter')) {
    // magic tome hanging from the right hip
    const b = new THREE.Group();
    b.position.set(0.47 * f, -0.04, 0.06);
    b.rotation.z = -0.22;
    b.add(
      B(0.09, 0.26, 0.22, 0x6a1a3a, 0, 0, 0),
      B(0.07, 0.23, 0.235, 0xf0e8d0, 0, 0, 0),
      B(0.1, 0.04, 0.03, GOLD, 0, 0, 0.115),
      TC(0.015, 0.015, 0.16, IRON, 0, 0.2, 0, 4),
      mesh(geo('Box', 0.012, 0.08, 0.08), 0, 0.05, 0, 0, MB(0xc080ff))
    );
    up.add(b);
  }
  if (hasG(mask, 'tiara')) {
    // eternal core: golden halo spinning behind the head
    const h = new THREE.Group();
    h.position.set(0, 0.22, -0.32);
    h.add(mesh(geo('Torus', 0.3, 0.025, 5, 20), 0, 0, 0, 0, MB(0xffd860)));
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3;
      h.add(mesh(geo('Cone', 0.03, 0.1, 4), 0, Math.sin(a) * 0.36, Math.cos(a) * 0.36, 0, MB(0xfff0a0)).rotateZ(-a));
    }
    hd.add(dynG(h, 'spin', { sp: 1.4 }));
  }
  if (hasG(mask, 'crude_shield')) {
    // crude shield: wooden buckler on the left forearm
    G.aL.add(SP(0.22, LEATH, -0.18, -0.46, 0, [0.28, 1, 1]), SP(0.07, IRON, -0.25, -0.46, 0));
  }
  if (hasG(mask, 'orc_gauntlet')) {
    for (const a of arms) {
      a.add(TC(0.17 * th, 0.17 * th, 0.1, 0x5a3a2a, 0, -0.66, 0, 8));
    }
  }
  if (hasG(mask, 'caster_gauntlet')) {
    G.wp.add(
      TC(0.175 * th, 0.175 * th, 0.08, 0x2a4a9a, 0, -0.5, 0, 8),
      mesh(geo('Sphere', 0.045, 6, 4), 0, 0, -0.5, 0.18, MB(0x70b0ff))
    );
  }
  if (hasG(mask, 'mana_amulet')) {
    up.add(
      SP(0.07, GOLD, 0, cy + 0.18, cz + cr * 0.75),
      mesh(geo('Octahedron', 0.05, 0), 0, 0, cy + 0.18, cz + cr * 0.75 + 0.07, MB(0x60a0ff))
    );
  }
  if (hasG(mask, 'life_gem')) {
    const g = mesh(geo('Octahedron', 0.1, 0), 0, 0, 0, 0, MB(0xff4060));
    up.add(dynG(g, 'orbit', { r: 0.8, y: 0.9, sp: 1.8, ph: PI }));
  }
  // --- Footwear: the first pair of boots in the inventory is shown ---
  const boot = [
    ['torn_boots', 0x7a6a50],
    ['worn_boots', 0x8a5a30],
    ['learner_boots', 0x6a3a8a],
    ['regen_boots', 0x3a8ad0],
    ['escapist_boots', 0xd0b020],
    ['defender_boots', IRON],
    ['shooter_boots', 0x6a3a22],
  ].find((b) => hasG(mask, b[0]));
  if (boot) {
    for (const [l] of legs) {
      l.add(TC(0.185, 0.185, 0.09, boot[1], 0, -0.5, 0, 8), SP(0.105, boot[1], 0, -0.63, 0.25, [1.15, 0.62, 1]));
    }
  }
  return G;
}
// Removes old gear, builds new, merges it per bone (few draw calls) and hangs it on the orc.
function gearApply(pl, mask) {
  const u = pl.g.userData;
  if (pl._gg) {
    for (const k in pl._gg) {
      const g = pl._gg[k];
      if (g.parent) {
        g.parent.remove(g);
      }
      g.traverse((m) => {
        if (m.material && m.material.userData.own) {
          m.material.dispose();
        }
      });
    }
  }
  pl._gg = null;
  pl._gd = [];
  pl._gm = mask;
  if (!mask) {
    return;
  }
  const G = gearBuild(pl, mask),
    hold = new THREE.Group();
  // Pieces below the elbow/knee hang from the forearm/shin bones so they follow the joint.
  for (const [k, j, J] of [
    ['aL', 'fL', ELBOW],
    ['wp', 'fR', ELBOW],
    ['lL', 'sL', KNEE],
    ['lR', 'sR', KNEE],
  ]) {
    if (u[j]) {
      G[j] = joint(G[k], J, new THREE.Group());
      G[j].position.y = 0;
    }
  }
  for (const k in G) {
    G[k].userData.bone = 1;
    hold.add(G[k]);
  }
  monBake(hold, 'gear' + mask + (pl.fem ? 'f' : 'm') + (classIsShaman(pl.w) ? 's' : ''));
  for (const k in G) {
    hold.remove(G[k]);
    u[k].add(G[k]);
    G[k].traverse((m) => {
      if (m.userData.gk) {
        pl._gd.push(m);
      }
    });
  }
  pl._gg = G;
}
// Every frame: rebuilds if the equipment changed and animates the magic pieces.
function gearTick(dt) {
  for (const pl of PL) {
    if (!pl.g || pl.gone) {
      continue;
    }
    const m = gearMask(pl);
    if (m !== (pl._gm | 0)) {
      const gained = m & ~(pl._gm | 0);
      gearApply(pl, m);
      if (gained) {
        for (let i = 0; i < 14; i++) {
          BITS.add(
            particle(pl.p.x + rnd(-0.5, 0.5), rnd(0.3, 2), pl.p.z + rnd(-0.5, 0.5), i % 2 ? 0xffd860 : 0xfff4c0, {
              size: rnd(0.08, 0.16),
              vx: rnd(-1.5, 1.5),
              vy: rnd(2, 5),
              vz: rnd(-1.5, 1.5),
            })
          );
        }
      }
    }
    if (!pl._gd || !pl._gd.length) {
      continue;
    }
    for (const o of pl._gd) {
      const d = o.userData.gk;
      switch (d.k) {
        case 'orbit': {
          const a = T * d.sp + d.ph;
          o.position.set(Math.sin(a) * d.r, d.y + Math.sin(T * 3) * 0.08, Math.cos(a) * d.r);
          o.rotation.y = T * 3;
          break;
        }
        case 'bob':
          o.position.set(d.x, d.y + Math.sin(T * d.sp) * 0.08, d.z);
          break;
        case 'spin':
          o.rotation.z = T * d.sp;
          break;
        case 'pulse':
          d.mat.opacity = 0.55 + 0.45 * Math.sin(T * d.sp);
          break;
        case 'embers':
          if (!pl.down && Math.random() < dt * 5) {
            BITS.add(
              particle(pl.p.x + rnd(-0.4, 0.4), rnd(0.6, 1.6), pl.p.z + rnd(-0.4, 0.4), d.c, {
                size: rnd(0.05, 0.1),
                vx: rnd(-0.4, 0.4),
                vy: rnd(0.8, 1.6),
                vz: rnd(-0.4, 0.4),
                grav: -1,
              })
            );
          }
          break;
        case 'sparks': {
          const mv = Math.hypot(pl.p.x - (d.px ?? pl.p.x), pl.p.z - (d.pz ?? pl.p.z)) > dt * 0.5;
          d.px = pl.p.x;
          d.pz = pl.p.z;
          if (!pl.down && Math.random() < dt * (mv ? 10 : 1.5)) {
            const ry = pl.g.rotation.y,
              s = Math.random() < 0.5 ? -1 : 1;
            BITS.add(
              particle(pl.p.x + s * 0.22 * Math.cos(ry), 0.12, pl.p.z - s * 0.22 * Math.sin(ry), d.c, {
                size: rnd(0.04, 0.08),
                vx: rnd(-1, 1),
                vy: rnd(1, 2.5),
                vz: rnd(-1, 1),
                life: 0.4,
                life0: 0.4,
              })
            );
          }
          break;
        }
      }
    }
  }
}
