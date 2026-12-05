// Death ragdolls.
// Death-fall style: 3 for spectral / shade, 1 for slimes, scorpions and crates, 0 for the rest.
function ragdollKind(type) {
  if (type.spec || type.shade) {
    return 3;
  }
  if (type.slime || type.scorp || type.crate) {
    return 1;
  }
  return 0;
}
function ragdoll(e, from = P.p) {
  emit('rd', [e.id, from.x, from.z]);
  const g = e.g,
    p = g.position,
    dx = p.x - from.x,
    dz = p.z - from.z,
    d = Math.hypot(dx, dz) || 1,
    w = 1 / Math.sqrt(e.t.s),
    kb = rnd(5, 8) * w;
  setFlash(e, false);
  hitReset(e);
  g.visible = true;
  g.userData.sel.visible = false;
  {
    const c = e.t.c || 0xd8d0c0;
    pillar(p.x, p.z, c, { r: e.cr * 0.8, h: 3, life: 0.4, alpha: 0.5 });
    decal('wave', p.x, p.z, e.cr + 1.4, c, { from: 0.2, life: 0.35 });
    decal('scorch', p.x, p.z, e.cr + 0.5, 0x3a0c08, { life: 4, alpha: 0.55 });
    rise(p.x, p.z, e.cr, c, 10, { v: 1.6 });
  }
  const c0 = g.children.find((c) => c.material === SHADOW_MAT);
  if (c0) {
    c0.visible = false;
  }
  const k = ragdollKind(e.t);
  monDeathFx(e);
  g.rotation.order = 'YXZ';
  g.rotation.set(0, k == 0 ? Math.atan2(-dx, -dz) + rnd(-0.4, 0.4) : g.rotation.y, 0);
  RD.push({
    g,
    u: g.userData,
    v: V((dx / d) * kb, k == 3 ? 0 : rnd(4, 6.5) * w, (dz / d) * kb),
    t: 0,
    s: g.scale.x,
    k,
    tilt: 0,
    roll: rnd(-0.5, 0.5),
    lr: [rnd(-1.8, 0.6), rnd(-0.6, 1.8), rnd(-2.4, -0.8), rnd(0.8, 2.4)],
    fd: 0,
  });
}
function fadeG(r, o) {
  o = Math.max(0, Math.min(1, o));
  if (!r.fd) {
    r.fd = 1;
    r.g.traverse((m) => {
      if (m.material) {
        const c = own(m.material.clone());
        c.onBeforeCompile = m.material.onBeforeCompile;
        c.customProgramCacheKey = m.material.customProgramCacheKey;
        c.transparent = true;
        c.depthWrite = false;
        if (m.material.userData.own) {
          m.material.dispose();
        }
        m.material = c;
      }
    });
  }
  r.g.traverse((m) => {
    if (m.material) {
      m.material.opacity = o;
    }
  });
}
function rdTick(dt) {
  const rs = dt / TS;
  for (let i = RD.length - 1; i >= 0; i--) {
    const r = RD[i],
      g = r.g,
      p = g.position,
      u = r.u;
    r.t += rs;
    if (r.k == 3) {
      p.y += rs * 1.4;
      p.x += r.v.x * rs * 0.15;
      p.z += r.v.z * rs * 0.15;
      g.rotation.y += rs * 4;
      g.scale.setScalar(r.s * (1 + r.t * 0.7));
      fadeG(r, 0.7 * (1 - r.t / 1.2));
      if (r.t > 1.2) {
        kill(g);
        RD.splice(i, 1);
      }
      continue;
    }
    if (r.t < 2) {
      r.v.y -= 30 * rs;
      p.addScaledVector(r.v, rs);
      if (p.y <= 0) {
        p.y = 0;
        if (r.v.y < -3) {
          r.v.y *= -0.28;
          r.v.x *= 0.55;
          r.v.z *= 0.55;
        } else {
          r.v.y = 0;
        }
        const fr = Math.pow(0.004, rs);
        r.v.x *= fr;
        r.v.z *= fr;
      }
      solid(p, 0.4 * r.s);
      if (state != 'shop') {
        clampArena(p, 0.6);
      }
    } else {
      p.y -= rs * 1.1;
      fadeG(r, 1 - (r.t - 2));
      if (r.t > 3) {
        kill(g);
        RD.splice(i, 1);
        continue;
      }
    }
    if (r.k == 0) {
      const a = Math.min(1, rs * 8),
        wob = Math.sin(r.t * 22) * Math.exp(-r.t * 4) * 0.6;
      r.tilt += (-PI / 2 - r.tilt) * Math.min(1, rs * 6);
      g.rotation.x = r.tilt;
      g.rotation.z += (r.roll - g.rotation.z) * Math.min(1, rs * 4);
      u.lL.rotation.x += (r.lr[0] + wob - u.lL.rotation.x) * a;
      u.lR.rotation.x += (r.lr[1] - wob - u.lR.rotation.x) * a;
      if (u.aL) {
        u.aL.rotation.z += (r.lr[2] + wob - u.aL.rotation.z) * a;
      }
      u.wp.rotation.x += (-0.3 - u.wp.rotation.x) * a;
      u.wp.rotation.z += (r.lr[3] - wob - u.wp.rotation.z) * a;
      // Limp joints: knees and elbows fold a little as the body flops.
      if (u.fL) {
        u.fL.rotation.x += (-0.6 - wob - u.fL.rotation.x) * a;
        u.fR.rotation.x += (-0.4 + wob - u.fR.rotation.x) * a;
        u.sL.rotation.x += (0.5 + wob - u.sL.rotation.x) * a;
        u.sR.rotation.x += (0.25 - wob - u.sR.rotation.x) * a;
      }
    } else {
      const q = Math.min(1, r.t * 4),
        j = Math.sin(r.t * 30) * Math.exp(-r.t * 6) * 0.15;
      g.scale.set(r.s * (1 + 0.7 * q + j), r.s * Math.max(0.12, 1 - 0.85 * q - j), r.s * (1 + 0.7 * q + j));
    }
  }
}
