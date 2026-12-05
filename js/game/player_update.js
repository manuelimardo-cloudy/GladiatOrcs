// Unit collisions and per-player update.
function collide() {
  const L = [];
  if (state == 'play') {
    for (const pl of PL) {
      if (!(pl.inv > 0) && !(pl.stl > 0) && !(pl.brPassT > 0) && !pl.down && !windBusy(pl) && !pl.mudRoll && !classPhasing(pl)) {
        L.push({ p: pl.p, r: PCR, m: pl.cube > 0 ? 1e6 : 1000 });
      }
    }
  }
  for (const e of E) {
    if (!e.pvp && !e.dead && e.ls != 2 && !(e.t.mino && e.ws == 2)) {
      L.push({ p: e.g.position, r: e.cr, m: e.t.crate ? 1e6 : 1 });
    }
  }
  for (let it = 0; it < 3; it++) {
    for (let i = 0; i < L.length; i++) {
      const a = L[i];
      for (let j = i + 1; j < L.length; j++) {
        const b = L[j],
          dx = b.p.x - a.p.x,
          dz = b.p.z - a.p.z,
          rr = a.r + b.r;
        if (Math.abs(dx) > rr || Math.abs(dz) > rr) {
          continue;
        }
        const d = Math.hypot(dx, dz) || 0.01,
          ov = rr - d;
        if (ov > 0) {
          const nx = dx / d,
            nz = dz / d,
            wa = b.m / (a.m + b.m),
            wb = 1 - wa;
          a.p.x -= nx * ov * wa;
          a.p.z -= nz * ov * wa;
          b.p.x += nx * ov * wb;
          b.p.z += nz * ov * wb;
        }
      }
    }
  }
  for (const o of L) {
    solid(o.p, o.r);
    const r = Math.hypot(o.p.x, o.p.z);
    if (r > AR - 1) {
      o.p.x *= (AR - 1) / r;
      o.p.z *= (AR - 1) / r;
    }
  }
}
// CC that changes the pose in anim(): asleep when stunned, arms up when feared (guests read it from the snapshot).
const orcCC = (pl) =>
  NET.role == 'guest'
    ? { zz: !!pl.stunFx, fear: !!(pl.wlkE & 8) }
    : { zz: !!(pl.pvpE && pl.pvpE.stun > 0), fear: feared(pl) };
const TAUNT_SECONDS = 2.5; // how long a taunt lasts, real seconds
// Starts P's taunt emote (key T); refused while busy, down or after the match.
function startTaunt() {
  const isBusy = P.down || P.gone || P.sw > 0 || P.cast || P.dash > 0 || state == 'over' || state == 'menu';
  if (isBusy) {
    return;
  }
  P.emote = 'taunt';
  P.emoteT = TAUNT_SECONDS * TS;
}
// Ends P's taunt when it runs out or P moves, attacks, casts, dashes or is hit. The victory pose is not touched.
function emoteTick(dt, moving) {
  if (P.emote != 'taunt') {
    return;
  }
  P.emoteT -= dt;
  const interrupted = moving || P.sw > 0 || P.cast || P.dash > 0 || P.hit > 0;
  if (interrupted || P.emoteT <= 0) {
    P.emote = null;
  }
}
// Victory pose for the players still standing on the winning team (team id), or for everyone standing when null.
function celebrateWin(winnerTeam) {
  for (const pl of PL) {
    const isWinner = winnerTeam == null || pl.team === winnerTeam;
    if (isWinner && !pl.down && !pl.gone) {
      pl.emote = 'victory';
    }
  }
}
function updPlayer(dt) {
  if (P.gone) {
    return;
  }
  for (let i = 0; i < P.cd.length; i++) {
    P.cd[i] = Math.max(0, P.cd[i] - dt);
  }
  P.atk -= dt;
  P.sw = Math.max(0, P.sw - dt);
  P.rgSw = Math.max(0, (P.rgSw || 0) - dt);
  if (P.cast) {
    P.cast.t -= dt;
    if (P.cast.t <= 0) {
      P.cast = null;
    }
  }
  P.hit = Math.max(0, (P.hit || 0) - dt);
  if (P.bone > 0) {
    P.bone -= dt;
    if (P.bone <= 0) {
      P.boneSh = 0;
    }
  }
  rejTick(dt);
  P.mp = Math.min(P.mmp, P.mp + ((manaRegen(P) + druidMana(P)) * dt) / TS);
  if (P.dpT > 0) {
    P.dpT -= dt;
  }
  if (P.bnT > 0) {
    P.bnT -= dt;
  }
  P.rvT = (P.rvT || 0) - dt;
  pbar(dt);
  skinTick(dt);
  soulTick(dt);
  let mov = false;
  // Feared (arena): P runs from the caster on its own, slowed, and can't act.
  const fe = feared(P) ? P.pvpE.fearSrc : null;
  P.fearT = fe ? P.pvpE._fear : 0;
  if (P.down) {
    P.chan = null;
    classEnd(P);
    downTick(dt);
    return;
  }
  classPlayerTick(dt);
  itemTick(dt);
  if (P.cube > 0) {
    tmRun('s2', null, () => cubeTick(dt));
  }
  if (P.bot) {
    if (fe || DEV.passive) {
      P.inp.mv.set(0, 0, 0);
      P.inp.atk = false;
    } else {
      botThink(dt);
    }
  }
  if (P.inp.atk && !fe && (state == 'play' || state == 'rest') && P.atk <= 0 && P.spin <= 0) {
    P.g.rotation.y = Math.atan2(CUR.x - P.p.x, CUR.z - P.p.z);
    attack();
  }
  if (P.spin > 0) {
    P.spin -= dt;
    P.spinA = (P.spinA || 0) + dt * 18;
    tmRun('s0', null, () => whirlTick(dt));
  }
  {
    let tgt = null;
    if (P.tg && P.tg.dead) {
      P.tg = null;
    }
    const kd = P.inp.mv;
    if (kd.x || kd.z) {
      tgt = V(P.p.x + kd.x, 0, P.p.z + kd.z);
      P.dest = null;
    } else if (P.dest) {
      tgt = P.dest;
    }
    const dch = !!P.chan && (P.chan.k == 'deton' || P.chan.k == 'drums');
    const isChannelRooted = P.chan && !dch && !(P.chan.k == 'lunge' && P.chan.left <= 0);
    const isInForcedMove = P.bash || P.wj || P.mudRoll || windBusy(P) || classMoveLocked(P);
    if (isChannelRooted || isInForcedMove) {
      tgt = null;
    }
    if (fe) {
      tgt = V(2 * P.p.x - fe.p.x, 0, 2 * P.p.z - fe.p.z);
      P.dest = null;
      P.aimT = 0;
    }
    if (P.cube > 0) {
      tgt = P.dest = null;
      P.aimT = 0;
    }
    // While dashing, movement follows the dash, not the stick (a touch double-tap can dash away from the joystick).
    if (P.dash > 0 && tgt && P.dashV) {
      tgt = V(P.p.x + P.dashV.x, 0, P.p.z + P.dashV.z);
      P.dest = null;
    }
    let spd =
      CHARACTER.speed *
      (1 + (P.msB || 0)) *
      (1 + (WPN[P.w].ms || 0)) *
      (P.sw > 0 ? (CLASS_API[P.w] && CLASS_API[P.w].swingVel) || CHARACTER.velOnAttack : 1) *
      (P.chg ? P.chg.vel : 1) *
      (fe ? P.pvpE.fearK : 1);
    if (P.lzT > 0) {
      P.lzT -= dt;
    }
    if (P.rupT > 0) {
      P.rupT -= dt;
    }
    if (P.maceT > 0) {
      P.maceT -= dt;
    }
    if (P.brkT > 0) {
      P.brkT -= dt;
    }
    if (tgt) {
      const dx = tgt.x - P.p.x,
        dz = tgt.z - P.p.z,
        d = Math.hypot(dx, dz);
      if (d > 0.15) {
        spd *= moveMult(P, dx / d, dz / d);
        spd *= 1 + chargeMs(dx / d, dz / d);
        tryMove(P, P.p, PCR, (dx / d) * spd * dt, (dz / d) * spd * dt);
        P.g.rotation.y = Math.atan2(dx, dz);
        mov = true;
      } else if (!P.tg) {
        P.dest = null;
      }
    }
    if (P.aimT > 0) {
      P.aimT -= dt;
      faceCur();
    }
    if (P.spin > 0) {
      P.g.rotation.y = P.spinA;
    }
    if (P.wbW) {
      P.g.rotation.y = P.wbW.a;
    }
  }
  P.dc -= dt;
  P.inv = (P.inv || 0) - dt;
  if (P.ls > 0) {
    P.ls -= dt;
  }
  if (P.trT > 0) {
    P.trT -= dt;
  }
  if (P.warT > 0) {
    P.warT -= dt;
  }
  if (!(P.warT > 0)) {
    P.potSh = 0;
  }
  if (P.rg) {
    tmRun('s1', null, () => rendTick(dt));
  }
  if (P.chg) {
    tmRun('s' + P.chg.slot, null, () => chargeTick(dt));
  }
  if (P.chan) {
    tmRun(P.chan.k == 'lunge' ? 's0' : 's1', null, () => chanTick(dt));
  }
  if (P.flur) {
    tmRun('s1', null, () => flurryTick(dt));
  }
  P.g.visible = !(P.inv > 0 && Math.sin(T * 60) > 0);
  if (P.st < P.sm) {
    P.stt += dt;
    if (P.stt >= stRT()) {
      P.st++;
      P.stt = 0;
    }
  } else {
    P.stt = 0;
  }
  if ((P.tempDmgT || 0) > 0) {
    P.tempDmgT -= dt;
    if (P.tempDmgT <= 0) {
      P.dmg -= P.tempDmg || 0;
      P.tempDmg = 0;
      P.tempDmgT = 0;
    }
  }
  if (P.berserk > 0) {
    P.berserk -= dt;
    if (P.berserk <= 0) {
      P.dmg -= 15;
      P.berserk = 0;
    }
  }
  auraTick(dt);
  if (P.dash > 0) {
    P.dash -= dt;
    P.p.x += P.dashV.x * CHARACTER.dashSpeed * dt;
    P.p.z += P.dashV.z * CHARACTER.dashSpeed * dt;
    P.g.rotation.y = Math.atan2(P.dashV.x, P.dashV.z);
    mov = true;
  }
  if (P.wj) {
    tmRun('s2', null, () => wlkLeapTick(dt));
    mov = true;
  }
  if (P.wbd) {
    tmRun('s0', null, () => windDashTick(dt));
    mov = true;
  }
  if (P.wbj) {
    tmRun('s2', null, () => windJumpTick(dt));
  }
  if (P.brj) {
    tmRun('s2', null, () => bardLeapTick(dt));
  }
  if (P.emb > 0) {
    tmRun('s2', null, () => spearEmberTick(dt, mov || !!(P.chan && P.chan.left > 0)));
  }
  if (!airborne(P) && !classPhasing(P)) {
    solid(P.p, 0.5);
  }
  if (state != 'shop') {
    clampArena(P.p, 1);
  }
  const rv = P.rvT > 0 && !mov && !P.chan && P.rvTo && P.rvTo.down;
  if (rv && !(P.sw > 0)) {
    P.g.rotation.y = Math.atan2(P.rvTo.p.x - P.p.x, P.rvTo.p.z - P.p.z);
  }
  emoteTick(dt, mov);
  animOrc(P.g, mov, poseSwing(P, Math.max(P.sw, P.rgSw || 0)), {
    ...orcCC(P),
    ...classAnimFlags(P),
    rev: rv,
    cast: P.cast,
    wind: lungeW(P),
    dash: P.dash,
    hit: P.hit,
    emote: P.emote || null,
    spin: P.spin,
    chgOn: chargePose(P),
    chg: chargeK(P),
  });
}
function pbar(dt = 0) {
  const b = P.bar;
  b.visible = state != 'menu';
  placeBar(b, P.p, 2.9);
  {
    const sh = shieldOf(P),
      den = Math.max(P.max, P.hp + sh),
      a = Math.max(0, P.hp) / den,
      k = sh / den;
    setBar(b, b.fg, a);
    b.sg.visible = sh >= 1;
    if (sh >= 1) {
      b.sg.scale.x = Math.max(0.001, k);
      b.sg.position.x = (2 * a + k - 1) * b.half;
    }
  }
  setBar(b, b.mg, P.mmp ? Math.max(0, P.mp / P.mmp) : 0);
  b.mg.visible = !classHasNoMana(P.w);
  if (P === LP) {
    stPips(b, P);
  }
  revFx(dt);
  itemFx(dt);
}
