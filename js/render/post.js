// Lightweight post-processing: one scene render into a colour+depth target, then small passes reusing that depth.
//   AO (half res) + 1px depth outlines + bloom (quarter res bright-pass + blur) + FXAA + vignette, composited in one pass.
// POST.cfg(step) takes the flags of the current QLAD step (renderer.js): ao, bl (bloom), ed (edges), po (post on).
// ?fx=ao,outline,bloom,shadows picks effects; ?fx=0 disables everything.
const POST = (() => {
  const on = (k) => FXON(k),
    can = R.capabilities.isWebGL2 || R.extensions.has('WEBGL_depth_texture');
  const F = { ao: on('ao'), edge: on('outline'), bloom: on('bloom') },
    ready = can && (F.ao || F.edge || F.bloom);
  const V2 = THREE.Vector2,
    sz = new V2();
  const cur = { on: 1, ao: 1, bl: 1, ed: 1 };
  let rtS = null,
    rtA = null,
    rtB1 = null,
    rtB2 = null,
    w = 0,
    h = 0;
  const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const mk = (frag, u) =>
    new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: frag,
      uniforms: u,
      depthTest: false,
      depthWrite: false,
    });
  const T = (v) => ({ value: v });
  const LIN = 'float lin(vec2 uv){return uNear+texture2D(tDepth,uv).x*(uFar-uNear);}';
  // Horizon-style AO: taps are compared to the local tangent plane (from neighbouring depths), so only creases darken.
  const mAO = mk(
    `uniform sampler2D tDepth;
  uniform vec2 uTexel;
  uniform float uNear,uFar,uPx,uRad,uStr;
  varying vec2 vUv;
  ${LIN}
  float ign(vec2 p){
   return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));
  }
  vec2 snap(vec2 uv){
   return(floor(uv/uTexel)+.5)*uTexel;
  }
  void main(){
   vec2 c0=snap(vUv);
   if(texture2D(tDepth,c0).x>=.9999){
    gl_FragColor=vec4(1.);
    return;
   }
   float dc=lin(c0),s=2.,ws=s/uPx;
   vec2 st=uTexel*s;
   float dR=lin(c0+vec2(st.x,0.)),dL=lin(c0-vec2(st.x,0.)),dU=lin(c0+vec2(0.,st.y)),dD=lin(c0-vec2(0.,st.y));
   // Tangent plane: central difference when both neighbours lie on the same plane (flat or tilted ground), else the smaller one-sided difference.
   float gx=abs(dR+dL-2.*dc)<.04?(dR-dL)*.5:(abs(dR-dc)<abs(dc-dL)?dR-dc:dc-dL);
   float gy=abs(dU+dD-2.*dc)<.04?(dU-dD)*.5:(abs(dU-dc)<abs(dc-dD)?dU-dc:dc-dD);
   vec2 g=vec2(gx,gy)/ws;
   float rot=ign(gl_FragCoord.xy)*6.2831853,occ=0.;
   for(int i=0;i<8;i++){
    float a=rot+float(i)*2.3999632,r=sqrt((float(i)+.5)/8.);
    vec2 o=vec2(cos(a),sin(a))*r*uRad;
    float ds=lin(snap(c0+o*uPx*uTexel)),diff=dc+dot(o,g)-ds;
    occ+=smoothstep(.12,.5,diff)*(1.-smoothstep(1.2,2.4,diff));
   }
   gl_FragColor=vec4(1.-clamp(occ/8.*uStr,0.,1.),0.,0.,1.);
  }`,
    { tDepth: T(null), uTexel: T(new V2()), uNear: T(0.1), uFar: T(200), uPx: T(50), uRad: T(0.8), uStr: T(1.3) }
  );
  const mBright = mk(
    `uniform sampler2D tScene;
  uniform vec2 uTexel;
  uniform float uThr;
  varying vec2 vUv;
  vec3 br(vec2 uv){
   vec3 c=texture2D(tScene,uv).rgb;
   float m=max(c.r,max(c.g,c.b));
   return c*smoothstep(uThr,uThr+.25,m);
  }
  void main(){
   vec2 t=uTexel;
   gl_FragColor=vec4((br(vUv+t*vec2(-1.,-1.))+br(vUv+t*vec2(1.,-1.))+br(vUv+t*vec2(-1.,1.))+br(vUv+t*vec2(1.,1.)))*.25,1.);
  }`,
    { tScene: T(null), uTexel: T(new V2()), uThr: T(0.7) }
  );
  const mBlur = mk(
    `uniform sampler2D tSrc;
  uniform vec2 uDir;
  varying vec2 vUv;
  void main(){
   vec3 c=texture2D(tSrc,vUv).rgb*.2270270;
   c+=(texture2D(tSrc,vUv+uDir*1.3846).rgb+texture2D(tSrc,vUv-uDir*1.3846).rgb)*.3162162;
   c+=(texture2D(tSrc,vUv+uDir*3.2308).rgb+texture2D(tSrc,vUv-uDir*3.2308).rgb)*.0702703;
   gl_FragColor=vec4(c,1.);
  }`,
    { tSrc: T(null), uDir: T(new V2()) }
  );
  const mComp = mk(
    `uniform sampler2D tScene,tDepth,tAO,tBloom;
  uniform vec2 uTexel,uAOTexel;
  uniform float uNear,uFar,uAOOn,uEdgeOn,uBloomK,uVig,uFxaa;
  uniform vec3 uEdgeCol;
  varying vec2 vUv;
  ${LIN}
  vec3 tex(vec2 uv){
   return texture2D(tScene,uv).rgb;
  }
  float luma(vec3 c){
   return dot(c,vec3(.299,.587,.114));
  }
  vec3 fxaa(vec2 uv){
   vec2 t=uTexel;
   vec3 nw=tex(uv+vec2(-1.,-1.)*t),ne=tex(uv+vec2(1.,-1.)*t),sw=tex(uv+vec2(-1.,1.)*t),se=tex(uv+vec2(1.,1.)*t),m=tex(uv);
   float lnw=luma(nw),lne=luma(ne),lsw=luma(sw),lse=luma(se),lm=luma(m);
   float lmin=min(lm,min(min(lnw,lne),min(lsw,lse))),lmax=max(lm,max(max(lnw,lne),max(lsw,lse)));
   vec2 d=vec2(-((lnw+lne)-(lsw+lse)),(lnw+lsw)-(lne+lse));
   float dr=max((lnw+lne+lsw+lse)*.03125,.0078125),rc=1./(min(abs(d.x),abs(d.y))+dr);
   d=clamp(d*rc,-8.,8.)*t;
   vec3 a=.5*(tex(uv+d*(1./3.-.5))+tex(uv+d*(2./3.-.5))),b=a*.5+.25*(tex(uv-d*.5)+tex(uv+d*.5));
   float lb=luma(b);
   return(lb<lmin||lb>lmax)?a:b;
  }
  void main(){
   vec3 c=uFxaa>.5?fxaa(vUv):tex(vUv);
   if(uAOOn>.5){
    vec2 o=uAOTexel*.75;
    float ao=texture2D(tAO,vUv+vec2(o.x,o.y)).r;
    ao+=texture2D(tAO,vUv+vec2(-o.x,o.y)).r;
    ao+=texture2D(tAO,vUv+vec2(o.x,-o.y)).r;
    ao+=texture2D(tAO,vUv+vec2(-o.x,-o.y)).r;
    ao*=.25;
    c*=mix(1.,ao,.9);
   }
   if(uEdgeOn>.5&&texture2D(tDepth,vUv).x<.9999){
    float dc=lin(vUv);
    float e=4.*dc-lin(vUv+vec2(uTexel.x,0.))-lin(vUv-vec2(uTexel.x,0.))-lin(vUv+vec2(0.,uTexel.y))-lin(vUv-vec2(0.,uTexel.y));
    c=mix(c,uEdgeCol,smoothstep(.45,1.1,e)*.8);
   }
   c+=texture2D(tBloom,vUv).rgb*uBloomK;
   vec2 q=vUv-.5;
   c*=1.-uVig*dot(q,q)*2.;
   gl_FragColor=vec4(c,1.);
  }`,
    {
      tScene: T(null),
      tDepth: T(null),
      tAO: T(null),
      tBloom: T(null),
      uTexel: T(new V2()),
      uAOTexel: T(new V2()),
      uNear: T(0.1),
      uFar: T(200),
      uAOOn: T(1),
      uEdgeOn: T(1),
      uBloomK: T(0.6),
      uVig: T(0.35),
      uFxaa: T(1),
      uEdgeCol: T(new THREE.Color(0x07070a)),
    }
  );
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mAO);
  quad.frustumCulled = false;
  const ps = new THREE.Scene();
  ps.add(quad);
  const pc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mkRT = (W, H, depth) => {
    const r = new THREE.WebGLRenderTarget(W, H, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: !!depth,
      stencilBuffer: false,
    });
    if (depth) {
      r.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    }
    return r;
  };
  const free = () => {
    for (const r of [rtS, rtA, rtB1, rtB2]) {
      if (r) {
        if (r.depthTexture) {
          r.depthTexture.dispose();
        }
        r.dispose();
      }
    }
    rtS = rtA = rtB1 = rtB2 = null;
  };
  function fit() {
    R.getDrawingBufferSize(sz);
    if (rtS && sz.x === w && sz.y === h) {
      return;
    }
    w = sz.x;
    h = sz.y;
    free();
    rtS = mkRT(w, h, true);
    rtA = mkRT(Math.max(2, w >> 1), Math.max(2, h >> 1));
    rtB1 = mkRT(Math.max(2, w >> 2), Math.max(2, h >> 2));
    rtB2 = mkRT(Math.max(2, w >> 2), Math.max(2, h >> 2));
  }
  // Passes use the original R.render so the dev profiler (which wraps R.render) counts only the scene render.
  const RAW = R.render.bind(R),
    pass = (m, to) => {
      quad.material = m;
      R.setRenderTarget(to);
      RAW(ps, pc);
    };
  const api = {
    F,
    // Called by applyQ() (renderer.js) with the current quality step.
    cfg(q) {
      cur.on = !!q.po;
      cur.ao = !!q.ao;
      cur.bl = !!q.bl;
      cur.ed = !!q.ed;
    },
    active() {
      return ready && !!cur.on;
    },
    // One full-quality frame so shaders are compiled and render targets exist before they are needed mid-game.
    warm(scene, camera) {
      if (!ready) {
        return;
      }
      const k = { ...cur };
      cur.on = cur.ao = cur.bl = cur.ed = 1;
      try {
        api.render(scene, camera);
      } finally {
        Object.assign(cur, k);
      }
    },
    render(scene, camera) {
      if (!ready || !cur.on) {
        R.render(scene, camera);
        return;
      }
      const ao = F.ao && cur.ao,
        bl = F.bloom && cur.bl,
        ed = F.edge && cur.ed;
      fit();
      R.setRenderTarget(rtS);
      R.render(scene, camera);
      const u = mComp.uniforms,
        pxu = h / (camera.top - camera.bottom);
      if (ao) {
        const a = mAO.uniforms;
        a.tDepth.value = rtS.depthTexture;
        a.uTexel.value.set(1 / w, 1 / h);
        a.uNear.value = camera.near;
        a.uFar.value = camera.far;
        a.uPx.value = pxu;
        pass(mAO, rtA);
      }
      if (bl) {
        mBright.uniforms.tScene.value = rtS.texture;
        mBright.uniforms.uTexel.value.set(1 / w, 1 / h);
        pass(mBright, rtB1);
        mBlur.uniforms.tSrc.value = rtB1.texture;
        mBlur.uniforms.uDir.value.set(1 / rtB1.width, 0);
        pass(mBlur, rtB2);
        mBlur.uniforms.tSrc.value = rtB2.texture;
        mBlur.uniforms.uDir.value.set(0, 1 / rtB1.height);
        pass(mBlur, rtB1);
      }
      u.tScene.value = rtS.texture;
      u.tDepth.value = rtS.depthTexture;
      u.tAO.value = rtA.texture;
      u.tBloom.value = rtB1.texture;
      u.uTexel.value.set(1 / w, 1 / h);
      u.uAOTexel.value.set(1 / rtA.width, 1 / rtA.height);
      u.uNear.value = camera.near;
      u.uFar.value = camera.far;
      u.uAOOn.value = ao ? 1 : 0;
      u.uEdgeOn.value = ed ? 1 : 0;
      u.uBloomK.value = bl ? 0.6 : 0;
      pass(mComp, null);
    },
  };
  return api;
})();
