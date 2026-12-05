// Player death, downed state and revive.
const DVG = document.createElement('div');
DVG.style.cssText =
  'position:fixed;inset:0;pointer-events:none;opacity:0;background:radial-gradient(ellipse at center,rgba(120,0,0,0) 38%,rgba(150,0,0,.5) 75%,rgba(40,0,0,.88) 100%)';
R.domElement.after(DVG);
let slowT = 0,
  shk = 0,
  camZ = 1;
function deathView(on) {
  DVG.style.transition = on ? 'opacity .12s' : 'opacity .7s';
  DVG.style.opacity = on ? 1 : 0;
  if (on) {
    setTimeout(() => {
      if (LP && LP.down) {
        ((DVG.style.transition = 'opacity 1.2s'), (DVG.style.opacity = 0.7));
      }
    }, 350);
  }
  R.domElement.style.transition = 'filter 1.4s';
  R.domElement.style.filter = on ? 'grayscale(.8) contrast(1.1) brightness(.72)' : '';
}
// Red corner warning while your own hero is alive under 15% health.
const LOWHP = 0.15;
function lowHpFx() {
  $('lowhp').classList.toggle('on', !!LP && !LP.down && state != 'menu' && state != 'over' && LP.hp < LP.max * LOWHP);
}
function pDeath() {
  const g = P.g,
    me = P === LP;
  if (g.userData.lance) {
    spearDrop(g.userData);
  }
  if (g.userData.guitar) {
    guitarRelease(g.userData);
  }
  P.dT = 0;
  P.revK = 0;
  P.dBn = 0;
  P.dHb = 0;
  P.dRoll = rnd(-0.35, 0.35);
  P.dHead = rnd(-0.7, 0.7);
  g.rotation.order = 'YXZ';
  P.dMat = own(VL.clone());
  g.traverse((m) => {
    if (m.material === VL) {
      m.material = P.dMat;
    }
  });
  burst(P.p, 0xa01010, 16);
  burst(P.p, 0x5a0808, 8);
  burst(P.p, 0xffd070, 5);
  ring(P.p.x, P.p.z, 2.6, 0xff2020);
  SFX.pdie(me ? 1 : 0.55);
  if (me) {
    slowT = 0.9;
    shk = 0.6;
    deathView(true);
  }
}
// Downed player P: death flash, the fall (death clip, or the procedural fall below), the thud and the heartbeat.
function downAnim(dt) {
  const g = P.g;
  const realStep = dt / TS;
  P.dT = (P.dT || 0) + realStep;
  const secondsDown = P.dT;
  if (P.dMat) {
    const flash = Math.max(0, 1 - secondsDown / 0.45);
    P.dMat.emissive.setRGB(0.8 * flash, 0, 0);
    if (flash <= 0) {
      endDeathFlash();
    }
  }
  const deathClip = animDeathClip(g);
  const impactAt = deathClip ? animMarker(deathClip, 'impact', 0.6) : 0.72;
  if (deathClip) {
    animDeathPose(g, secondsDown);
  } else {
    downFallPose(realStep, secondsDown);
  }
  if (secondsDown >= impactAt) {
    downImpact(realStep);
  }
}

// Thud and dust when the body hits the ground (once), then the heartbeat of the local player while down.
function downImpact(realStep) {
  if (!P.dBn) {
    P.dBn = 1;
    SFX.thud(P === LP ? 1 : 0.55);
    burst(P.p, 0xc8a878, 14);
    burst(P.p, 0x8a7050, 8);
    ring(P.p.x, P.p.z, 1.8, 0xc8a878);
    if (P === LP) {
      shk = Math.max(shk, 0.45);
    }
  }
  if (P === LP && state != 'over') {
    P.dHb -= realStep;
    if (P.dHb <= 0) {
      P.dHb = 1.05;
      SFX.beat();
    }
  }
}

// Procedural fall of a downed P (no death clip): stagger back, topple, then lie with a slow breath.
function downFallPose(rs, s) {
  const g = P.g;
  const u = g.userData;
  const L = (a, b, k) => a + (b - a) * Math.min(1, k);
  // Elbows and knees go limp.
  if (u.fL) {
    for (const [j, v] of [
      [u.fL, -0.45], // joint, target rotation.x
      [u.fR, -0.3],
      [u.sL, 0.2],
      [u.sR, 0.55],
    ]) {
      j.rotation.x = L(j.rotation.x, v, rs * 8);
    }
    u.lL.position.y = u.lR.position.y = 0.72;
  }
  let tilt,
    lift = 0;
  if (s < 0.28) {
    const q = s / 0.28;
    tilt = -0.12 * q;
    u.up.rotation.x = L(u.up.rotation.x, -0.55, rs * 14);
    u.hd.rotation.x = L(u.hd.rotation.x, -0.7, rs * 14);
    u.aL.rotation.x = L(u.aL.rotation.x, -2.2, rs * 12);
    u.aL.rotation.z = L(u.aL.rotation.z, -1.1, rs * 12);
    u.wp.rotation.x = L(u.wp.rotation.x, -2, rs * 12);
    u.wp.rotation.z = L(u.wp.rotation.z, 1, rs * 12);
    u.lL.rotation.x = L(u.lL.rotation.x, 0.6, rs * 10);
    u.lR.rotation.x = L(u.lR.rotation.x, -0.25, rs * 10);
    u.up.position.y = 0.75 - 0.12 * q;
  } else if (s < 0.72) {
    const q = (s - 0.28) / 0.44;
    tilt = -0.12 - (PI / 2 - 0.04) * q * q;
    lift = q * q;
    g.rotation.z = L(g.rotation.z, P.dRoll, rs * 5);
    u.aL.rotation.z = L(u.aL.rotation.z, -1.5, rs * 6);
    u.wp.rotation.z = L(u.wp.rotation.z, 1.3, rs * 6);
    u.aL.rotation.x = L(u.aL.rotation.x, -2.6, rs * 6);
    u.wp.rotation.x = L(u.wp.rotation.x, -2.4, rs * 6);
    u.lL.rotation.x = L(u.lL.rotation.x, 0.2, rs * 6);
    u.lR.rotation.x = L(u.lR.rotation.x, -0.5, rs * 6);
    u.hd.rotation.x = L(u.hd.rotation.x, -0.2, rs * 6);
  } else {
    const b = s - 0.72;
    tilt = -(PI / 2 - 0.04) - 0.12 + Math.abs(Math.sin(b * 14)) * Math.exp(-b * 7) * 0.22;
    lift = 1;
    u.aL.rotation.z = L(u.aL.rotation.z, -1.35, rs * 4);
    u.wp.rotation.z = L(u.wp.rotation.z, 1.15, rs * 4);
    u.aL.rotation.x = L(u.aL.rotation.x, -2.9, rs * 4);
    u.wp.rotation.x = L(u.wp.rotation.x, -2.7, rs * 4);
    u.lL.rotation.x = L(u.lL.rotation.x, 0, rs * 4);
    u.lR.rotation.x = L(u.lR.rotation.x, -0.15, rs * 4);
    u.lL.rotation.z = L(u.lL.rotation.z, -0.25, rs * 4);
    u.lR.rotation.z = L(u.lR.rotation.z, 0.3, rs * 4);
    u.up.rotation.x = L(u.up.rotation.x, 0, rs * 4);
    u.hd.rotation.x = L(u.hd.rotation.x, -0.15, rs * 4);
    u.hd.rotation.y = L(u.hd.rotation.y, P.dHead, rs * 3);
    const br = state == 'over' && b > 1.5 ? 0 : Math.sin(T * 3.2) * 0.03;
    u.up.position.y = 0.63 + br;
    u.up.scale.set(1, 1, 1 + br * 0.6);
  }
  g.rotation.x = tilt;
  g.position.y = 0.26 * g.scale.x * lift;
}
function unDown() {
  const g = P.g,
    u = g.userData;
  g.rotation.set(0, g.rotation.y, 0);
  g.position.y = 0;
  u.lL.rotation.z = u.lR.rotation.z = 0;
  u.hd.rotation.set(0, 0, 0);
  u.up.scale.set(1, 1, 1);
  endDeathFlash();
  animPlay(g, 'get_up');
  if (P === LP) {
    deathView(false);
  }
}
function endDeathFlash() {
  const m = P.dMat;
  if (!m) {
    return;
  }
  P.g.traverse((o) => {
    if (o.material === m) {
      o.material = VL;
    }
  });
  m.dispose();
  P.dMat = null;
}
// Seconds an ally must stand next to a downed player to revive them.
const REVIVE_S = 3;
function downTick(dt) {
  downAnim(dt);
  P.g.userData.sel.material.color.setHex(0xff3030);
  const al =
    !ARENA.on && PL.find((o) => o !== P && !o.down && !(o.cube > 0) && Math.hypot(o.p.x - P.p.x, o.p.z - P.p.z) < 2.4);
  if (al) {
    al.rvT = 0.2 * TS;
    al.rvTo = P;
    P.rev += dt;
    if (Math.random() < (dt * 20) / TS) {
      burst(P.p, 0xffd24a, 1);
    }
    if (P.rev >= REVIVE_S * TS) {
      tmOf(al).revives++;
      P.down = false;
      P.rev = 0;
      P.hp = P.max * 0.3;
      healShow(P, P.hp);
      unDown();
      SFX.lvl();
      P.g.userData.sel.material.color.setHex(P.col);
      V_('revive', pid());
      ring(P.p.x, P.p.z, 2, 0xffd24a);
      pop(P.p, lk('float.revived'), '#ffd24a');
    }
  } else {
    P.rev = 0;
  }
  P.revK = P.rev / (REVIVE_S * TS);
}
// Revive feedback: gold progress bar over the downed ally, light stream from the reviver, HUD cast bar.
const RVB = document.createElement('div');
RVB.style.cssText =
  'position:fixed;left:50%;bottom:200px;transform:translateX(-50%);width:240px;pointer-events:none;z-index:3;display:none;font:bold 14px var(--fb);color:#ffe9b0;text-shadow:0 1px 4px #000;text-align:center';
RVB.innerHTML =
  '<div></div><div style="margin-top:5px;height:11px;border:1px solid #8a6a2a;background:rgba(20,14,8,.85);border-radius:3px;overflow:hidden;box-shadow:0 0 8px rgba(255,210,74,.35)"><i style="display:block;height:100%;width:0;background:linear-gradient(90deg,#c88a18,#ffe48a)"></i></div>';
document.body.appendChild(RVB);
const RVT = RVB.firstChild,
  RVF = RVB.querySelector('i');
let rvShown = '';
const revving = (pl) => !pl.down && !pl.gone && (NET.role == 'guest' ? (pl.fl | 0) & 128 : pl.rvT > 0);
function revTarget(pl) {
  if (NET.role != 'guest') {
    return pl.rvTo && pl.rvTo.down ? pl.rvTo : null;
  }
  return PL.find((o) => o.down && !o.gone && Math.hypot(o.p.x - pl.p.x, o.p.z - pl.p.z) < 2.6) || null;
}
function revFx(dt) {
  const k = P.down && !P.gone && state != 'over' ? Math.min(1, P.revK || 0) : 0;
  if (k > 0 && !P.rvBar) {
    P.rvBar = makeBar(1.5, 0.16, 0.71, 1.42, [[0.1, 0xffd24a, 0]]);
  }
  if (P.rvBar) {
    P.rvBar.visible = k > 0;
    if (k > 0) {
      placeBar(P.rvBar, P.p, 3.25);
      setBar(P.rvBar, P.rvBar.fg, k);
    }
  }
  if (k > 0 && Math.random() < (dt * 9) / TS) {
    const a = rnd(0, PI * 2),
      r = rnd(0.2, 1.1),
      l = rnd(0.9, 1.3) * TS;
    PLUS.add(
      particle(
        P.p.x + Math.cos(a) * r,
        rnd(0.3, 0.9),
        P.p.z + Math.sin(a) * r,
        Math.random() < 0.6 ? 0xffd24a : 0xfff2a8,
        { size: rnd(0.45, 0.8), vy: rnd(1, 1.6) / TS, grav: 0, rot: PI / 4, life: l, life0: l }
      )
    );
  }
  const tg = state != 'over' && revving(P) ? revTarget(P) : null;
  if (tg && Math.random() < (dt * 28) / TS) {
    const ry = P.g.rotation.y,
      hx = P.p.x + Math.sin(ry) * 0.6,
      hz = P.p.z + Math.cos(ry) * 0.6,
      l = 0.45;
    BITS.add(
      particle(hx + rnd(-0.15, 0.15), 0.9, hz + rnd(-0.15, 0.15), Math.random() < 0.5 ? 0xffd24a : 0xfff0b0, {
        size: rnd(0.04, 0.08),
        vx: (tg.p.x - hx) / l,
        vy: -0.9 / l,
        vz: (tg.p.z - hz) / l,
        grav: 0,
        life: l,
        life0: l,
      })
    );
  }
  if (P !== LP) {
    return;
  }
  let txt = '',
    kk = 0;
  if (tg) {
    txt = tl('death.reviving', [tg.name || tl('death.ally')]);
    kk = Math.min(1, tg.revK || 0);
  } else if (k > 0) {
    txt = tl('death.being_revived');
    kk = k;
  }
  if (!txt || state == 'over') {
    if (rvShown) {
      RVB.style.display = 'none';
      rvShown = '';
    }
    return;
  }
  const s = txt + '|' + Math.round(kk * 100);
  if (s === rvShown) {
    return;
  }
  rvShown = s;
  RVB.style.display = 'block';
  RVT.textContent = txt + ' · ' + ((1 - kk) * REVIVE_S).toFixed(1).replace('.', I18N.dec) + 's';
  RVF.style.width = (kk * 100).toFixed(1) + '%';
}
// Spectate: while downed, click cycles the camera through living teammates.
let SPEC = null;
const SPL = document.createElement('div');
SPL.style.cssText =
  'position:fixed;left:50%;bottom:158px;transform:translateX(-50%);pointer-events:none;font:bold 15px var(--fb);color:#f0e0c0;text-shadow:0 1px 4px #000;z-index:3;display:none;text-align:center';
document.body.appendChild(SPL);
// Whether the camera may follow a player; spectators also stay on downed ones when nobody is standing.
function specOk(o) {
  if (!o || o === LP || o.gone) {
    return false;
  }
  if (!o.down) {
    return true;
  }
  return isSpectator() && PL.every((other) => other.down || other.gone);
}
// Player whose HUD is on screen: the spectated teammate, or yourself.
const viewPl = () => (SPEC && PL.includes(SPEC) ? SPEC : LP);
function specCycle() {
  const al = PL.filter(specOk);
  if (!al.length) {
    SPEC = null;
    return;
  }
  const i = al.indexOf(SPEC);
  SPEC = al[(i + 1) % al.length];
}
function camFocus() {
  if (!LP || !LP.down || state == 'over' || state == 'menu') {
    SPEC = null;
  } else if (SPEC ? !specOk(SPEC) : isSpectator()) {
    specCycle();
  }
  const n = LP && LP.down && state != 'over' && state != 'menu' ? PL.filter(specOk).length : 0;
  if (SPEC) {
    SPL.innerHTML =
      tl('death.spectating', [
        '<span style="color:#' +
          (PCOL[SPEC.slot] || 0xffffff).toString(16).padStart(6, '0') +
          '">' +
          (SPEC.name || tl('death.ally_cap')) +
          '</span>',
      ]) + (n > 1 ? '<br><small style="opacity:.7">' + tl('death.click_to_switch') + '</small>' : '');
    SPL.style.display = 'block';
  } else if (n) {
    SPL.innerHTML = '<small style="opacity:.8">' + tl('death.click_to_follow_ally') + '</small>';
    SPL.style.display = 'block';
  } else {
    SPL.style.display = 'none';
  }
  if (isSpectator()) {
    R.domElement.style.filter = '';
    DVG.style.opacity = 0;
    return SPEC ? SPEC.p : LP.p;
  }
  R.domElement.style.filter =
    LP && LP.down && state != 'menu'
      ? SPEC
        ? 'grayscale(.35) brightness(.9)'
        : 'grayscale(.8) contrast(1.1) brightness(.72)'
      : R.domElement.style.filter;
  if (LP && LP.down) {
    DVG.style.opacity = SPEC ? 0.25 : LP.dT > 0.35 ? 0.7 : DVG.style.opacity;
  }
  return SPEC ? SPEC.p : LP.p;
}
