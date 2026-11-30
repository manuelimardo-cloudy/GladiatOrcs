// Ambient embers.
const EMN=140,EP=new Float32Array(EMN*3);for(let i=0;i<EMN;i++){EP[i*3]=rnd(-18,18);EP[i*3+1]=rnd(0,8);EP[i*3+2]=rnd(-18,18)}
const EG=new THREE.BufferGeometry();EG.setAttribute('position',new THREE.BufferAttribute(EP,3));
const EM=new THREE.Points(EG,new THREE.PointsMaterial({color:0xffa040,size:3,sizeAttenuation:false,transparent:true,opacity:.75,depthWrite:false}));EM.frustumCulled=false;S.add(EM);
