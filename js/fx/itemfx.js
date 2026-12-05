// Item active visuals: a one-shot effect on use (sent to guests as 'ifx') and an aura while a timed active
// lasts.
const IFXB = [],
  IFX_HP = [0x6fe07a, 0xb8ffb0, 0xffffff], // heal colors
  IFX_MP = [0x7fb0ff, 0xc0dcff, 0xffffff], // mana colors
  IFX_DUST = [0xc8b090, 0xa89070, 0xe0d0b0]; // dust colors
const IFX_BM = geo('Cylinder', 1, 1, 1, 16, 1, true);
// Light column that rises from the ground and fades.
function ibeam(x, z, c, r, d = 0.55) {
  const m = mesh(IFX_BM, 0, x, 0, z, fx(c, 0.5, { depthWrite: false, blending: THREE.AdditiveBlending }));
  S.add(m);
  IFXB.push({ m, t: 0, d, r });
}
function ibeamTick(dt) {
  for (let i = IFXB.length - 1; i >= 0; i--) {
    const b = IFXB[i];
    b.t += dt / (b.d * TS);
    const k = Math.min(1, b.t),
      h = 0.5 + k * 4.5,
      w = b.r * (1 - k * 0.6);
    b.m.scale.set(w, h, w);
    b.m.position.y = h / 2;
    b.m.material.opacity = 0.5 * Math.min(1, (1 - k) * 2.5);
    if (k >= 1) {
      kill(b.m);
      IFXB.splice(i, 1);
    }
  }
}
const icross = (x, z, cs, n, r = 1) => {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, PI * 2),
      d = rnd(0.2, r),
      l = rnd(0.7, 1.1) * TS;
    PLUS.add(
      particle(x + Math.cos(a) * d, rnd(0.2, 1.2), z + Math.sin(a) * d, cs[i % cs.length], {
        size: rnd(0.3, 0.55),
        vy: rnd(2, 3.4) / TS,
        grav: 0,
        rot: PI / 4,
        life: l,
        life0: l,
      })
    );
  }
};
const ispiral = (x, z, cs, n, r = 1) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2,
      d = rnd(0.4, r),
      l = rnd(0.6, 1) * TS;
    SPARKS.add(
      particle(x + Math.cos(a) * d, rnd(0.1, 0.8), z + Math.sin(a) * d, cs[i % cs.length], {
        vx: (-Math.cos(a) * d * 0.8) / TS,
        vz: (-Math.sin(a) * d * 0.8) / TS,
        vy: rnd(2.5, 4) / TS,
        grav: 0,
        spin: 6 / TS,
        fade: 1,
        life: l,
        life0: l,
      })
    );
  }
};
const idust = (x, z, n) => {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, PI * 2),
      s = rnd(2, 5);
    BITS.add(
      particle(x, 0.3, z, IFX_DUST[i % 3], {
        size: rnd(0.1, 0.22),
        vx: Math.cos(a) * s,
        vy: rnd(1, 3),
        vz: Math.sin(a) * s,
      })
    );
  }
};
// Spark streak from (x,z) to (a,b).
const itrail = (x, z, a, b, c) => {
  const n = Math.min(24, Math.ceil(Math.hypot(a - x, b - z) * 3));
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    spark(
      x + (a - x) * u + rnd(-0.15, 0.15),
      rnd(0.6, 1.4),
      z + (b - z) * u + rnd(-0.15, 0.15),
      i % 3 ? c : 0xffffff,
      rnd(-0.2, 0.4),
      rnd(0.4, 0.7)
    );
  }
};
// By kind: hp|mp|hpmp (heal/mana), regen|regenmp (timed regen start), roll, flash/link (x,z -> a,b).
const IFXK = {
  hp(x, z) {
    ibeam(x, z, 0x6fe07a, 1.1);
    icross(x, z, IFX_HP, 12);
  },
  mp(x, z) {
    ibeam(x, z, 0x7fb0ff, 1.1);
    ispiral(x, z, IFX_MP, 18);
  },
  heal(x, z) {
    ibeam(x, z, 0x9cff7a, 1.4, 0.7);
    ibeam(x, z, 0xfff2a8, 0.6, 0.5);
    icross(x, z, [0x9cff7a, 0xffd24a, 0xffffff], 18, 1.3);
  },
  charges(x, z, n) {
    ibeam(x, z, 0x7fb0ff, 1);
    ispiral(x, z, IFX_MP, Math.min(30, 8 + n * 3), 1.6);
  },
  regen(x, z) {
    ibeam(x, z, 0x6fe07a, 1.2, 0.7);
    ibeam(x, z, 0x7fb0ff, 0.7, 0.6);
    icross(x, z, IFX_HP, 8);
    ispiral(x, z, IFX_MP, 10);
  },
  regenmp(x, z) {
    ibeam(x, z, 0x7fb0ff, 1.1, 0.7);
    ispiral(x, z, IFX_MP, 16);
  },
  roll(x, z) {
    idust(x, z, 14);
  },
  flash(x, z, a, b) {
    itrail(x, z, a, b, 0xffe040);
    ibeam(a, b, 0xffe040, 0.8, 0.35);
  },
  link(x, z, a, b) {
    itrail(x, z, a, b, 0x9cff7a);
  },
};
function ifx(k, x, z, a = 0, b = 0) {
  if (!IFXK[k]) {
    return;
  }
  IFXK[k](x, z, a, b);
  emit('ifx', [k, r2(x), r2(z), r2(a), r2(b)]);
}

// Persistent auras. Host reads player state; guests read snapshot flags (256 hp regen, 512 mana regen, 1024
// untarg.).
const IRUNE = (() => {
  const g = new THREE.Group(),
    r = flat(geo('Ring', 0.95, 1.05, 32), fx(0xffffff, 0.7, { depthWrite: false })),
    q = flat(geo('Ring', 0.55, 0.6, 6), fx(0xffffff, 0.5, { depthWrite: false }));
  g.add(r, q);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * PI * 2,
      d = flat(
        geo('Circle', 0.08, 4),
        fx(0xffffff, 0.8, { depthWrite: false }),
        Math.cos(a) * 0.8,
        0,
        Math.sin(a) * 0.8
      );
    g.add(d);
  }
  return g;
})();
// Rune color: green for health, blue for mana (alternating when both), cream otherwise.
function runeColor(s) {
  if (s.hp && s.mp) {
    return Math.sin(T * 3) > 0 ? 0x6fe07a : 0x7fb0ff;
  }
  if (s.hp) {
    return 0x6fe07a;
  }
  return s.mp ? 0x7fb0ff : 0xf4eedc;
}
function itemState(pl) {
  if (NET.role == 'guest') {
    const f = pl.fl | 0;
    return { hp: !!(f & 256), mp: !!(f & 512), unt: !!(f & 1024) };
  }
  const R = pl.regs || [];
  return { hp: R.some((r) => r.hp > 0), mp: R.some((r) => r.mp > 0), unt: pl.unt > 0 };
}
const itemFlags = (pl) => {
  const s = itemState(pl);
  return (s.hp ? 256 : 0) | (s.mp ? 512 : 0) | (s.unt ? 1024 : 0);
};
function itemFx(dt) {
  const s = P.down || P.gone || state == 'menu' || state == 'over' ? {} : itemState(P),
    on = s.hp || s.mp || s.unt,
    rs = dt / TS,
    x = P.p.x,
    z = P.p.z;
  if (on && !P.irune) {
    P.irune = IRUNE.clone();
    P.irune.traverse((m) => {
      if (m.material) {
        m.material = m.material.clone();
      }
    });
    S.add(P.irune);
  }
  if (P.irune) {
    P.irune.visible = !!on;
    if (on) {
      const g = P.irune,
        c = runeColor(s),
        pu = 1 + Math.sin(T * 6) * 0.06;
      g.position.set(x, 0.06, z);
      g.rotation.y = T * (s.unt && !s.hp && !s.mp ? -6 : 1.5);
      g.scale.setScalar(1.1 * pu);
      g.children.forEach((m, i) => {
        m.material.color.setHex(c);
        if (i == 1) {
          m.rotation.z = -T * 3;
        }
      });
      if (s.hp && Math.random() < rs * 7) {
        const a = rnd(0, PI * 2),
          d = rnd(0.3, 0.9),
          l = rnd(0.8, 1.1) * TS;
        PLUS.add(
          particle(x + Math.cos(a) * d, rnd(0.2, 0.8), z + Math.sin(a) * d, IFX_HP[(Math.random() * 2) | 0], {
            size: rnd(0.22, 0.38),
            vy: rnd(1.2, 1.8) / TS,
            grav: 0,
            rot: PI / 4,
            life: l,
            life0: l,
          })
        );
      }
      if (s.mp && Math.random() < rs * 14) {
        const a = T * 5 + rnd(-0.3, 0.3) + (Math.random() < 0.5 ? PI : 0),
          d = 0.75;
        spark(
          x + Math.cos(a) * d,
          rnd(0.1, 0.4),
          z + Math.sin(a) * d,
          IFX_MP[(Math.random() * 2) | 0],
          rnd(1.2, 2),
          0.9
        );
      }
    }
  }
  if (s.unt) {
    if (Math.random() < rs * 30) {
      const a = rnd(0, PI * 2),
        d = rnd(0.2, 0.8);
      BUBBLES.add(
        particle(x + Math.cos(a) * d, rnd(0.2, 1.8), z + Math.sin(a) * d, Math.random() < 0.6 ? 0xf0ece0 : 0xb8b0a0, {
          size: rnd(0.18, 0.36),
          vy: rnd(0.6, 1.2) / TS,
          grav: 0,
          fade: 1 / TS,
          life: 0.8,
          life0: 0.8,
        })
      );
    }
    if (Math.random() < rs * 20) {
      const a = T * 9 + rnd(0, 0.4),
        d = rnd(0.7, 0.9);
      spark(x + Math.cos(a) * d, rnd(0.4, 1.6), z + Math.sin(a) * d, 0xf0ead8, 0.2, 0.5);
    }
    if (NET.role == 'guest') {
      P.g.visible = Math.sin(T * 30) > -0.3;
      P.iuntV = 1;
    }
  } else if (P.iuntV) {
    P.iuntV = 0;
    if (!P.gone) {
      P.g.visible = true;
    }
  }
}
