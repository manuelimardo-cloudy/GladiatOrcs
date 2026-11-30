// Pointer tracking.
const CUR=V();let ptype='mouse';
// mv, rc y pl se declaran en input.js, que carga después: ignorar el puntero hasta entonces.
function track(ev){if(typeof mv=='undefined')return;ptype=ev.pointerType;mv.set(ev.clientX/innerWidth*2-1,-(ev.clientY/innerHeight)*2+1);rc.setFromCamera(mv,cam);rc.ray.intersectPlane(pl,CUR);if(LP)LP.cur.copy(CUR)}
addEventListener('pointermove',track);addEventListener('pointerdown',track,true);
