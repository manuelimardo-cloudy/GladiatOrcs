// Pointer tracking.
const CUR=V();let ptype='mouse';
function track(ev){ptype=ev.pointerType;mv.set(ev.clientX/innerWidth*2-1,-(ev.clientY/innerHeight)*2+1);rc.setFromCamera(mv,cam);rc.ray.intersectPlane(pl,CUR);if(LP)LP.cur.copy(CUR)}
addEventListener('pointermove',track);addEventListener('pointerdown',track,true);
