// Shared geometries, materials, primitives and mesh merging.
const CACHE = new Map(),
  memo = (k, make) => {
    let v = CACHE.get(k);
    if (!v) {
      CACHE.set(k, (v = make()));
    }
    return v;
  };
const geo = (type, ...a) => memo(type + ':' + a, () => new THREE[type + 'Geometry'](...a));
const M = (c, e = 0) => memo('L' + c + '_' + e, () => new THREE.MeshLambertMaterial({ color: c, emissive: e }));
const MB = (c) => memo('B' + c, () => new THREE.MeshBasicMaterial({ color: c }));
const own = (m) => ((m.userData.own = 1), m);
const fx = (color, opacity = 1, extra) =>
  own(new THREE.MeshBasicMaterial({ color, opacity, transparent: true, side: 2, ...extra }));
const ghost = (color, opacity) => own(new THREE.MeshLambertMaterial({ color, opacity, transparent: true }));
function kill(o) {
  S.remove(o);
  o.traverse((m) => {
    if (m.material && m.material.userData.own) {
      m.material.dispose();
    }
  });
}
function wipe(list, get = (o) => o) {
  for (const o of list) {
    kill(get(o));
  }
  list.length = 0;
}
const mesh = (g, c, x = 0, y = 0, z = 0, mat = M(c)) => {
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  return m;
};
const B = (w, h, d, c, x, y, z) => mesh(geo('Box', w, h, d), c, x, y, z);
const I = (r, c, x, y, z) => mesh(geo('Icosahedron', r, 0), c, x, y, z);
const CN = (r, h, s, c, x, y, z, mat) => mesh(geo('Cone', r, h, s), c, x, y, z, mat);
const CY = (rt, rb, h, s, c, x, y, z) => mesh(geo('Cylinder', rt, rb, h, s), c, x, y, z);
const shp = (m, sc, rot) => {
  if (sc) {
    m.scale.set(...sc);
  }
  if (rot) {
    m.rotation.set(...rot);
  }
  return m;
};
const SP = (r, c, x, y, z, sc, rot) => shp(mesh(geo('Sphere', r, 12, 9), c, x, y, z), sc, rot);
const HS = (r, c, x, y, z, sc, rot) => shp(mesh(geo('Sphere', r, 12, 5, 0, PI * 2, 0, PI / 2), c, x, y, z), sc, rot);
// Smooth silhouettes: round bodies get ~1.5x radial segments (3-4 sided blades/spikes stay sharp); costs triangles only.
const smooth = (s) => (s < 5 ? s : Math.min(14, Math.round(s * 1.5)));
const TC = (rt, rb, h, c, x, y, z, seg = 7, sc, rot) =>
  shp(mesh(geo('Cylinder', rt, rb, h, smooth(seg)), c, x, y, z), sc, rot);
const ARC = (r, t, a0, a, c, x, y, z, sc, rot) =>
  shp(mesh(geo('Cylinder', r, r, t, 12, 1, false, a0, a), c, x, y, z), sc, rot);
const flat = (g, mat, x = 0, y = 0, z = 0) => {
  const m = mesh(g, 0, x, y, z, mat);
  m.rotation.x = -PI / 2;
  return m;
};
// Soft contact shadow: radial falloff texture, stretched away from the sun and offset to the lee side.
const SHADOW_TEX = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'),
    r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  r.addColorStop(0, 'rgba(0,0,0,.95)');
  r.addColorStop(0.45, 'rgba(0,0,0,.6)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const SHADOW_MAT = new THREE.MeshBasicMaterial({
  color: 0,
  map: SHADOW_TEX,
  transparent: true,
  opacity: 0.7,
  depthWrite: false,
});
const casts = (m) => ((m.castShadow = true), m);
const blob = (r) => {
  const m = flat(geo('Circle', r * 1.5, 16), SHADOW_MAT, r * 0.22, 0.03, -r * 0.3);
  m.scale.y = 1.3;
  return m;
};
function marker(x, z, r, w, c, ringOp, fillOp, seg = 36) {
  const m = flat(geo('Ring', r - w, r, seg), fx(c, ringOp), x, 0.1, z);
  m.add(mesh(geo('Circle', r - w, seg), 0, 0, 0, 0, fx(c, fillOp)));
  S.add(m);
  return m;
}
function lInd(p, ax, az, L, c = 0xffe040, op = 0.2) {
  const g = new THREE.Group(),
    m = flat(geo('Plane', 1, 1), fx(c, op), 0, 0, L / 2);
  m.scale.y = L;
  g.add(m);
  g.position.set(p.x, 0.1, p.z);
  g.rotation.y = Math.atan2(ax, az);
  S.add(g);
  return g;
}
// Emissive tint of a model that has just been hit.
const HIT_FLASH = 0xad5c46;
const VL = new THREE.MeshLambertMaterial({ vertexColors: true }),
  VB = new THREE.MeshBasicMaterial({ vertexColors: true }),
  VF = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: HIT_FLASH });
const VC = rimMat(new THREE.MeshLambertMaterial({ vertexColors: true })),
  VCF = rimMat(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: HIT_FLASH }));
const VCR = rimMat(new THREE.MeshLambertMaterial({ vertexColors: true, color: 0xff6a5a, emissive: 0x550800 }));
const figTint = (v, n, c) => {
  sat(c, 0.85);
  c.multiplyScalar((0.9 + hsh((v.x * 97) | 0, (v.y * 131 + v.z * 71) | 0) * 0.2) * (n.y < -0.5 ? 0.72 : 1));
};
function merge(parts, tint, uvFn) {
  const pos = [],
    nor = [],
    col = [],
    idx = [],
    uv = [],
    t2 = { x: 0, y: 0 },
    v = V(),
    n = V(),
    nm = new THREE.Matrix3(),
    c = new THREE.Color(),
    dye = parts.some(([m]) => m.userData.dye) ? [] : null; // per-vertex dye zone (see priestDyeMarks)
  for (const [m, mx] of parts) {
    const g = m.geometry,
      p = g.attributes.position,
      q = g.attributes.normal,
      base = pos.length / 3;
    nm.getNormalMatrix(mx);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(mx);
      n.fromBufferAttribute(q, i).applyMatrix3(nm).normalize();
      c.copy(m.material.color);
      if (tint) {
        tint(v, n, c, m);
      }
      if (uvFn) {
        uvFn(v, t2);
        uv.push(t2.x, t2.y);
      }
      pos.push(v.x, v.y, v.z);
      nor.push(n.x, n.y, n.z);
      col.push(c.r, c.g, c.b);
      if (dye) {
        dye.push(m.userData.dye || 0);
      }
    }
    if (g.index) {
      for (const k of g.index.array) {
        idx.push(base + k);
      }
    } else {
      for (let i = 0; i < p.count; i++) {
        idx.push(base + i);
      }
    }
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  G.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (uvFn) {
    G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  }
  if (dye) {
    G.setAttribute('dye', new THREE.Float32BufferAttribute(dye, 1));
  }
  G.setIndex(idx);
  return G;
}
const bakeable = (m) =>
  m.isMesh && !m.userData.dyn && !m.material.transparent && !(m.material.emissive && m.material.emissive.getHex());
function bake(root, key) {
  const bones = [root];
  root.traverse((o) => {
    if (o.userData.bone) {
      bones.push(o);
    }
  });
  bones.forEach((bone, bi) => {
    const lit = [],
      unlit = [];
    (function walk(o, mx) {
      for (const ch of o.children) {
        if (ch.userData.bone) {
          continue;
        }
        ch.updateMatrix();
        const m = mx.clone().multiply(ch.matrix);
        if (bakeable(ch)) {
          (ch.material.isMeshBasicMaterial ? unlit : lit).push([ch, m]);
        }
        walk(ch, m);
      }
    })(bone, new THREE.Matrix4());
    for (const [parts, mat] of [
      [lit, VC],
      [unlit, VB],
    ]) {
      if (!parts.length) {
        continue;
      }
      const G = memo('bake' + key + '_' + bi + mat.type, () => merge(parts, mat === VC ? figTint : null));
      for (const [m] of parts) {
        m.parent.remove(m);
      }
      bone.add(casts(new THREE.Mesh(G, mat)));
    }
  });
}
