// River and pond water: one surface from the union of the water discs, with wavy shore, foam, wet mud and stones.
// Visual only: collision keeps using the WT circles (map.js). Hash-based randomness leaves the shared map stream untouched.
const WATER_DISCS = [],
  WATER_TIME = { value: 0 };
const waterDisc = (x, z, r) => WATER_DISCS.push({ x, z, r });
const WATER_CELL = 0.4, // grid spacing
  WATER_MUD = 0.95, // width of the wet bank outside the water line
  WATER_BLEND = 0.8, // how softly overlapping discs merge
  WATER_WOBBLE = 0.75; // shoreline irregularity
// Signed distance to the water line (negative = in the water).
function waterDist(x, z) {
  let d = 9;
  for (const o of WATER_DISCS) {
    const q = o.r + 4;
    if (Math.abs(x - o.x) > q || Math.abs(z - o.z) > q) {
      continue;
    }
    const e = Math.hypot(x - o.x, z - o.z) - o.r,
      h = Math.max(0, WATER_BLEND - Math.abs(d - e)) / WATER_BLEND;
    d = Math.min(d, e) - (h * h * WATER_BLEND) / 4;
  }
  return d + (fbm(x * 0.7 + 11, z * 0.7 + 5, 3) - 0.5) * WATER_WOBBLE;
}
function waterMat() {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = WATER_TIME;
    s.vertexShader =
      'attribute float aShore;' +
      'varying float vShore;' +
      'varying vec2 vWater;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvShore=aShore;\nvWater=position.xz;');
    s.fragmentShader =
      `uniform float uTime;
varying float vShore;
varying vec2 vWater;
float wHash(vec2 p){
 return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);
}
float wNoise(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(wHash(i),wHash(i+vec2(1.,0.)),f.x),mix(wHash(i+vec2(0.,1.)),wHash(i+vec2(1.,1.)),f.x),f.y);
}
` +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
 float depth=smoothstep(0.,1.5,-vShore),grain=wNoise(vWater*5.);
 vec2 flow=vec2(uTime*.22,uTime*.13);
 float n1=wNoise(vWater*1.3+flow),n2=wNoise(vWater*2.1-flow.yx*1.4+17.);
 // Shallow steel blue fading into a dark, cold centre.
 vec3 water=mix(vec3(.19,.30,.34),vec3(.045,.095,.14),depth);
 water*=.88+.24*n2;
 // Thin drifting ripple lines and rare glints.
 float ripple=1.-smoothstep(0.,.045,abs(n1-n2));
 water+=vec3(.09,.15,.18)*ripple*(.35+.4*(1.-depth));
 water+=vec3(.22,.3,.34)*smoothstep(.72,.86,wNoise(vWater*vec2(3.5,9.)+flow*3.))*smoothstep(.62,.85,n1);
 // Broken foam on the water line, plus a faint second band that laps in and out.
 float lap=sin(uTime*1.6+wNoise(vWater*.8)*6.2831);
 float foam=(1.-smoothstep(.03,.13,abs(vShore+.08+lap*.025)))*smoothstep(.25,.65,wNoise(vWater*3.2+flow*1.5));
 foam+=(1.-smoothstep(0.,.07,abs(vShore+.42+lap*.09)))*smoothstep(.55,.8,wNoise(vWater*2.4-flow*2.))*.45;
 water=mix(water,vec3(.47,.55,.56),clamp(foam,0.,1.)*.7);
 // Wet gravel bank outside the line, fading into the ground.
 vec3 bank=mix(vec3(.075,.062,.05),vec3(.17,.14,.11),smoothstep(0.,${WATER_MUD.toFixed(2)},vShore))*(.75+.5*grain);
 float wet=smoothstep(-.03,.04,vShore);
 diffuseColor.rgb*=mix(water,bank,wet);
 diffuseColor.a*=mix(.96,.92*(1.-smoothstep(.2,${WATER_MUD.toFixed(2)},vShore+(grain-.5)*.35)),wet);`
      );
  };
  m.customProgramCacheKey = () => 'water';
  return m;
}
// Meshes only the grid cells close to water, one mesh per map sector so off-screen water is culled.
function waterSurface() {
  const C = WATER_CELL,
    SECTOR = 32,
    verts = new Map(),
    sectors = new Map();
  const vert = (i, j) => {
    const k = i + ',' + j;
    let v = verts.get(k);
    if (!v) {
      verts.set(k, (v = { x: i * C, z: j * C, d: waterDist(i * C, j * C) }));
    }
    return v;
  };
  const done = new Set();
  for (const o of WATER_DISCS) {
    const q = o.r + WATER_MUD + WATER_WOBBLE;
    for (let i = Math.floor((o.x - q) / C); i <= Math.floor((o.x + q) / C); i++) {
      for (let j = Math.floor((o.z - q) / C); j <= Math.floor((o.z + q) / C); j++) {
        const k = i + ',' + j;
        if (done.has(k)) {
          continue;
        }
        done.add(k);
        const c = [vert(i, j), vert(i, j + 1), vert(i + 1, j + 1), vert(i + 1, j)];
        if (Math.min(...c.map((v) => v.d)) >= WATER_MUD) {
          continue;
        }
        const sk = Math.floor((i * C) / SECTOR) + ',' + Math.floor((j * C) / SECTOR);
        let s = sectors.get(sk);
        if (!s) {
          sectors.set(sk, (s = { ids: new Map(), pos: [], shore: [], idx: [] }));
        }
        const ids = c.map((v) => {
          let n = s.ids.get(v);
          if (n == null) {
            s.ids.set(v, (n = s.shore.length));
            s.pos.push(v.x, 0.045, v.z);
            s.shore.push(v.d);
          }
          return n;
        });
        s.idx.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
      }
    }
  }
  const mat = waterMat();
  for (const s of sectors.values()) {
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
    G.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute(
        s.shore.flatMap(() => [0, 1, 0]),
        3
      )
    );
    G.setAttribute('aShore', new THREE.Float32BufferAttribute(s.shore, 1));
    G.setIndex(s.idx);
    G.computeBoundingSphere();
    // renderOrder -1: drawn before other transparent ground decals, so telegraphs and skill areas stay on top.
    const m = new THREE.Mesh(G, mat);
    m.matrixAutoUpdate = false;
    m.receiveShadow = true;
    m.renderOrder = -1;
    S.add(m);
  }
}
// Stones and reeds along the banks, added to the static world so bakeWorld merges them. `keepClear`: bridge spots [x,z].
function waterShore(keepClear) {
  const placed = [];
  WATER_DISCS.forEach((o, k) => {
    const n = Math.ceil(o.r * 7);
    for (let i = 0; i < n; i++) {
      const h = (j) => hsh(k * 131 + i, j),
        a = ((i + h(1)) / n) * PI * 2,
        ca = Math.cos(a),
        sa = Math.sin(a);
      // Walk outwards to the real (wavy, merged) water line; points swallowed by a neighbouring disc never find it.
      let t = o.r - 0.5;
      if (waterDist(o.x + ca * t, o.z + sa * t) >= 0) {
        continue;
      }
      while (t < o.r + 1.2 && waterDist(o.x + ca * t, o.z + sa * t) < 0) {
        t += 0.1;
      }
      if (t >= o.r + 1.2) {
        continue;
      }
      const pick = h(2);
      if (pick > 0.5) {
        continue;
      }
      t += h(3) * 0.3 - 0.05;
      const x = o.x + ca * t,
        z = o.z + sa * t;
      if (
        keepClear.some(([bx, bz]) => Math.hypot(x - bx, z - bz) < 4.2) ||
        placed.some(([px, pz]) => Math.hypot(x - px, z - pz) < 0.55)
      ) {
        continue;
      }
      placed.push([x, z]);
      if (pick < 0.4) {
        const big = h(4) < 0.18,
          r = big ? 0.26 + h(5) * 0.14 : 0.09 + h(5) * 0.13,
          m = mesh(
            geo('Dodecahedron', Math.round(r * 20) / 20, 0),
            [0x5c5f60, 0x4a4e50, 0x6c6c66][(h(6) * 3) | 0],
            x,
            r * 0.3,
            z
          );
        m.rotation.set(h(7) * 3, h(8) * 3, 0);
        m.scale.y = 0.6;
        W.add(m);
      } else {
        for (let j = 0; j < 5; j++) {
          const hh = 0.55 + h(10 + j) * 0.55,
            x2 = x + (h(20 + j) - 0.5) * 0.45,
            z2 = z + (h(30 + j) - 0.5) * 0.45,
            m = CN(0.075, hh, 3, [0x56663c, 0x717446, 0x8a7c4e][j % 3], x2, hh / 2, z2);
          m.rotation.set((h(40 + j) - 0.5) * 0.5, 0, (h(50 + j) - 0.5) * 0.5);
          W.add(m);
        }
      }
    }
  });
}
function buildWater(keepClear) {
  waterShore(keepClear);
  waterSurface();
}
