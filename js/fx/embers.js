// Ambient embers and ash drifting around the arena.
const EMN = 220,
  EP = new Float32Array(EMN * 3);
for (let i = 0; i < EMN; i++) {
  EP[i * 3] = rnd(-18, 18);
  EP[i * 3 + 1] = rnd(0, 8);
  EP[i * 3 + 2] = rnd(-18, 18);
}
const EG = new THREE.BufferGeometry();
EG.setAttribute('position', new THREE.BufferAttribute(EP, 3));
// Every third particle is grey ash, the rest glowing embers.
const EC = new Float32Array(EMN * 3);
for (let i = 0; i < EMN; i++) {
  const a = i % 3 == 0;
  EC[i * 3] = a ? 0.55 : 1;
  EC[i * 3 + 1] = a ? 0.52 : 0.55 + rnd(0, 0.2);
  EC[i * 3 + 2] = a ? 0.5 : 0.18;
}
EG.setAttribute('color', new THREE.BufferAttribute(EC, 3));
const EM = new THREE.Points(
  EG,
  new THREE.PointsMaterial({
    vertexColors: true,
    size: 2.5,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  })
);
EM.frustumCulled = false;
S.add(EM);
