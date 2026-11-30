// Renderer, scene, camera and adaptive resolution.
const R=new THREE.WebGLRenderer({antialias:false,stencil:false,powerPreference:'high-performance'});R.setPixelRatio(1);document.body.prepend(R.domElement);
const S=new THREE.Scene();S.background=new THREE.Color(0x10140c);S.fog=new THREE.Fog(0x10140c,70,130);
const cam=new THREE.OrthographicCamera(-1,1,1,-1,.1,200);
let dirty=true;
function rs(){const w=innerWidth,h=innerHeight,a=w/h,hh=a<1?9/a:9;R.setSize(w,h);cam.left=-hh*a;cam.right=hh*a;cam.top=hh;cam.bottom=-hh;cam.updateProjectionMatrix();dirty=true}
addEventListener('resize',rs);rs();
let resScale=1,fpsT=0,fpsN=0,fpsGood=0;
function autoRes(ms){if(ms>250)return;fpsT+=ms;if(++fpsN<60)return;const avg=fpsT/fpsN;fpsT=fpsN=0;fpsGood=avg<18?fpsGood+1:0;
 const s=avg>22?Math.max(.6,resScale-.1):fpsGood>=5?Math.min(1,resScale+.1):resScale;if(s!==resScale){resScale=s;fpsGood=0;R.setPixelRatio(s)}}
S.add(new THREE.HemisphereLight(0xd0dcff,0x4a3826,.78));
{const sun=new THREE.DirectionalLight(0xffe2b0,1.2);sun.position.set(-3,20,14);S.add(sun)}
