// Renderer, scene, camera, view culling and adaptive quality.
const R=new THREE.WebGLRenderer({antialias:false,stencil:false,powerPreference:'high-performance'});R.setPixelRatio(1);document.body.prepend(R.domElement);
const S=new THREE.Scene();S.background=new THREE.Color(0x10140c);S.fog=new THREE.Fog(0x10140c,70,130);
const cam=new THREE.OrthographicCamera(-1,1,1,-1,.1,200);
let dirty=true;
function rs(){const w=innerWidth,h=innerHeight,a=w/h,hh=a<1?9/a:9;R.setSize(w,h);cam.left=-hh*a;cam.right=hh*a;cam.top=hh;cam.bottom=-hh;cam.updateProjectionMatrix();dirty=true}
addEventListener('resize',rs);rs();
// View frustum, refreshed once per frame after the camera moves (see view()). onScreen(p,r): is a sphere of radius r at p visible?
const FRU=new THREE.Frustum(),_fm=new THREE.Matrix4(),_fs=new THREE.Sphere();
function camCull(){cam.updateMatrixWorld();_fm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);FRU.setFromProjectionMatrix(_fm)}
const onScreen=(p,r=2)=>{_fs.center.set(p.x,(p.y||0)+1,p.z);_fs.radius=r;return FRU.intersectsSphere(_fs)};
// Hidden groups skip their (and their children's) matrix updates; they catch up on the frame they become visible again.
const _umw=THREE.Object3D.prototype.updateMatrixWorld;
function cullable(g){g.updateMatrixWorld=function(f){if(this.visible)_umw.call(this,f)};return g}
// Adaptive quality: drop resolution first; when already at the floor, LOWFX also thins particles, embers and damage numbers.
// QUAL.force: null = automatic, true/false = forced from the dev performance panel.
const QUAL={force:null};let resScale=1,fpsT=0,fpsN=0,fpsGood=0,LOWFX=false;
function setLowFx(on){if(QUAL.force!=null)on=QUAL.force;if(on===LOWFX)return;LOWFX=on;if(typeof EM!='undefined')EM.visible=!on}
function autoRes(ms){if(ms>250)return;fpsT+=ms;if(++fpsN<60)return;const avg=fpsT/fpsN;fpsT=fpsN=0;fpsGood=avg<18?fpsGood+1:0;
 const s=avg>22?Math.max(.5,resScale-.1):fpsGood>=5?Math.min(1,resScale+.1):resScale;if(s!==resScale){resScale=s;fpsGood=0;R.setPixelRatio(s)}
 setLowFx(resScale<=.7&&(avg>22||LOWFX))}
S.add(new THREE.HemisphereLight(0xd0dcff,0x4a3826,.78));
{const sun=new THREE.DirectionalLight(0xffe2b0,1.2);sun.position.set(-3,20,14);S.add(sun)}
