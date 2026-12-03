// Pointer tracking.
const CUR=V();let ptype='mouse';
// 'stick' = touch HUD (js/input/touch.js): CUR is set by the touch controls (auto-target, drag-aim), never by raycasting the finger.
const cursorAim=()=>ptype=='mouse'||ptype=='stick';
// mv, rc and pl are declared in input.js, which loads later: ignore the pointer until then.
function track(ev){if(typeof mv=='undefined')return;if(ev.pointerType!='mouse'&&TOUCH()){ptype='stick';return}ptype=ev.pointerType;mv.set(ev.clientX/innerWidth*2-1,-(ev.clientY/innerHeight)*2+1);rc.setFromCamera(mv,cam);rc.ray.intersectPlane(pl,CUR);if(LP)LP.cur.copy(CUR)}
addEventListener('pointermove',track);addEventListener('pointerdown',track,true);
