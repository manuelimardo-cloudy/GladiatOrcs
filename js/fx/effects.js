// Camera, messages, damage pops, rings and particles.
let CDM = [6, 14, 11];
const camF = V(),
  off = V(22, 22, 22);
function showMsg(h, ms, big) {
  const m = $('msg');
  m.innerHTML = h;
  m.classList.toggle('big', !!big);
  m.classList.remove('hint');
  m.style.opacity = 1;
  clearTimeout(mt);
  if (ms) {
    mt = setTimeout(() => (m.style.opacity = 0), ms);
  }
}
let pops = 0;
const popV = V();
// Index of the concealed player whose own position vector is p, or -1.
const concealedAt = (p) => PL.findIndex((pl) => pl.p === p && isConcealed(pl));
// Floating text over p. concealedOwner (see concealedAt) hides it from that player's enemies.
function pop(p, t, c, k, concealedOwner = concealedAt(p)) {
  const owner = PL[concealedOwner];
  if (owner && !ally(owner, viewPl())) {
    return;
  }
  if (pops >= (LOWFX ? 16 : 40)) {
    return;
  }
  pops++;
  const v = popV.copy(p);
  v.y += 2;
  v.project(cam);
  const d = document.createElement('div');
  d.className = k ? 'pop ' + k : 'pop';
  d.textContent = t;
  d.style.color = c;
  d.style.left = ((v.x + 1) / 2) * innerWidth + 'px';
  d.style.top = ((1 - v.y) / 2) * innerHeight + 'px';
  document.body.appendChild(d);
  setTimeout(() => {
    d.remove();
    pops--;
  }, 800);
}
// Heal numbers: always HEAL_COL, a bit above damage numbers. healShow collects heals, healTick pops them:
// at once for a single heal, every HEAL_EVERY s for continuous ones; sub-1 amounts wait HEAL_WAIT s without a new heal.
// Host/solo only (guests get the pops as events).
const HEAL_COL = '#b8ffb0', // number color
  HEAL_EVERY = 0.5, // s between pops for continuous heals
  HEAL_WAIT = 0.6, // s of quiet before a sub-1 amount pops
  popAt = V();
function popHeal(p, n) {
  popAt.copy(p).y += 1.1;
  pop(
    popAt,
    '+' + String(n < 9.95 ? n.toFixed(1).replace(/\.0$/, '') : Math.round(n)).replace('.', I18N.dec),
    HEAL_COL,
    '',
    concealedAt(p)
  );
}
function healShow(pl, a) {
  if (!(a > 0)) {
    return;
  }
  pl.hnA = (pl.hnA || 0) + a;
  pl.hnQ = 0;
}
function healTick(dt) {
  for (const pl of PL) {
    if (pl.hnT > 0) {
      pl.hnT -= dt;
    }
    if (!pl.hnA) {
      continue;
    }
    pl.hnQ += dt;
    if (pl.hnT > 0 || (pl.hnA < 0.95 && pl.hnQ <= HEAL_WAIT * TS)) {
      continue;
    }
    if (pl.hnA >= 0.05 && !pl.gone) {
      popHeal(pl.p, pl.hnA);
    }
    pl.hnA = 0;
    pl.hnT = HEAL_EVERY * TS;
  }
}
function ring(x, z, r, c) {
  const m = flat(geo('Ring', 0.88, 1, 40), fx(c), x, 0.1, z);
  S.add(m);
  FX.push({ m, t: 0, r });
  shockFx(x, z, r, c);
}
const PSYS = []; // live particle lists, for the perf panel
function particles(g, mat, max) {
  const im = new THREE.InstancedMesh(g, mat, max),
    col = new THREE.Color(),
    o3 = new THREE.Object3D(),
    L = [];
  im.setColorAt(0, col);
  im.count = 0;
  im.frustumCulled = false;
  S.add(im);
  let skip = 0;
  PSYS.push(L);
  // LOWFX keeps every other particle.
  return {
    add(q) {
      if (LOWFX && ++skip & 1) {
        return;
      }
      if (L.length >= max) {
        L.shift();
      }
      L.push(q);
    },
    clear() {
      L.length = 0;
      im.count = 0;
    },
    tick(dt) {
      let n = 0;
      for (const q of L) {
        q.life -= dt * q.fade;
        if (q.life <= 0) {
          continue;
        }
        q.vy -= q.grav * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.z += q.vz * dt;
        q.rot += q.spin * dt;
        if (q.grav && q.y < 0.1) {
          q.y = 0.1;
          q.vx = q.vy = q.vz = 0;
        }
        o3.position.set(q.x, q.y, q.z);
        o3.rotation.y = q.rot;
        o3.scale.setScalar(q.size * Math.max(0.01, q.life / q.life0));
        o3.updateMatrix();
        im.setMatrixAt(n, o3.matrix);
        im.setColorAt(n, col.setHex(q.c));
        L[n++] = q;
      }
      L.length = n;
      im.count = n;
      if (n) {
        im.instanceMatrix.needsUpdate = true;
        im.instanceColor.needsUpdate = true;
      }
    },
  };
}
const BITS = particles(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshLambertMaterial(), 400),
  RAIN = particles(geo('Box', 0.11, 1.3, 0.11), new THREE.MeshLambertMaterial(), 160),
  SPARKS = particles(
    new THREE.OctahedronGeometry(0.13, 0),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85 }),
    300
  );
// Golden revive crosses: an extruded "+" whose face turns toward the fixed camera yaw.
const PLUS = (() => {
  const a = 0.12,
    b = 0.4,
    s = new THREE.Shape();
  s.moveTo(-a, b);
  [
    [a, b],
    [a, a],
    [b, a],
    [b, -a],
    [a, -a],
    [a, -b],
    [-a, -b],
    [-a, -a],
    [-b, -a],
    [-b, a],
    [-a, a],
  ].forEach(([x, y]) => s.lineTo(x, y));
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false });
  g.translate(0, 0, -0.06);
  return particles(g, new THREE.MeshBasicMaterial(), 120);
})();
const particle = (x, y, z, c, o) => ({
  x,
  y,
  z,
  c,
  vx: 0,
  vy: 0,
  vz: 0,
  grav: 14,
  spin: 0,
  rot: 0,
  size: 1,
  fade: 1,
  life: 0.8,
  life0: 0.8,
  ...o,
});
const BUBBLES = particles(
  new THREE.SphereGeometry(1, 8, 6),
  new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false }),
  240
);
// Opaque balls (war potion).
const WARBALLS = particles(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial(), 240);
function bubble(p, r) {
  const a = rnd(0, PI * 2),
    d = rnd(r * 0.3, r);
  BUBBLES.add(
    particle(p.x + Math.cos(a) * d, rnd(0.3, 2.2), p.z + Math.sin(a) * d, Math.random() < 0.5 ? 0xff3a2a : 0xff8a6a, {
      size: rnd(0.09, 0.2),
      vy: rnd(1, 2.2) / TS,
      grav: 0,
      fade: 1 / TS,
    })
  );
}
function burst(p, c, n = 7) {
  burstFx(p.x, p.z, c, n);
  for (let i = 0; i < n; i++) {
    BITS.add(particle(p.x, 1, p.z, c, { size: rnd(0.08, 0.18), vx: rnd(-3, 3), vy: rnd(3, 6), vz: rnd(-3, 3) }));
  }
}
// Player colors by member slot (NET_SLOTS entries).
const PCOL = [
    0x40ff60, 0x40a0ff, 0xffc040, 0xff60e0, 0xff8030, 0x40e8e0, 0xa070ff, 0xe8e8e8, 0xff5050, 0xc8e840, 0x8090ff,
    0xc89060,
  ],
  PCLOTH = [0x8a3b2a, 0x2a4a8a, 0x8a7a2a, 0x7a2a7a, 0x8a4a1a, 0x1a7a7a, 0x4a3a8a, 0x6a6a6a];
