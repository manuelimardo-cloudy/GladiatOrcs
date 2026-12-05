// Network-safe localized text: lk('key',[args]) makes a {k,a} spec each client (and replays) renders with lkTxt.
// Args: numbers (decimals localized), strings, nested specs, or arrays of those (joined with " · ").
// showMsg and pop accept a string or a spec; sync.js sends the spec to guests. Lives here because main.js shows messages during load.
const lk = (k, a) => (a ? { k, a } : { k }),
  lkOk = (x) => !!x && typeof x == 'object' && typeof x.k == 'string';
// esc: HTML-escape string args (showMsg). swap: {key:otherKey}; '' drops that piece (guest/replay message variants).
function lkTxt(s, esc, swap, d = 0) {
  if (!s || typeof s != 'object') {
    return s == null ? '' : String(s);
  }
  let k = s.k;
  if (d > 4 || typeof k != 'string' || !Object.hasOwn(I18N.dict.en, k)) {
    return '';
  }
  if (swap && Object.hasOwn(swap, k) && !(k = swap[k])) {
    return '';
  }
  const arg = (x, l) =>
    Array.isArray(x)
      ? l
        ? ''
        : x
            .slice(0, 16)
            .map((y) => arg(y, 1))
            .join(' · ')
      : x && typeof x == 'object'
        ? lkTxt(x, esc, swap, d + 1)
        : typeof x == 'number'
          ? String(x).replace('.', I18N.dec)
          : esc
            ? String(x ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
            : String(x ?? '');
  return tl(k, Array.isArray(s.a) ? s.a.slice(0, 10).map((x) => arg(x)) : null);
}
{
  const _m = showMsg;
  showMsg = (h, ms, big) => _m(lkOk(h) ? lkTxt(h, 1) : h, ms, big);
  const _p = pop;
  pop = (p, t, c, k, concealedOwner) => _p(p, lkOk(t) ? lkTxt(t) : t, c, k, concealedOwner);
}

// Per-frame view and simulation update.
// Ranged enemy retreat (NPC_ABILITIES.retreat in constants/mob_stats.js).
function kite(e, d, canBack, dt) {
  const c = NPC_ABILITIES.retreat;
  e.kc = (e.kc || 0) - dt;
  if (e.kr > 0) {
    e.kr -= dt;
    if (canBack && d < c.far && e.kr > 0) {
      return true;
    }
    e.kr = 0;
    e.kc = c.rest * TS;
    return false;
  }
  if (!canBack || d >= c.near || e.kc > 0) {
    e.kd = 0;
    return false;
  }
  e.kd = (e.kd || 0) + dt;
  if (e.kd < c.reaction * TS) {
    return false;
  }
  e.kd = 0;
  e.kr = c.duration * TS;
  return true;
}
function slTick(dt) {
  for (let i = SL.length - 1; i >= 0; i--) {
    const s = SL[i];
    s.t += dt / 0.22;
    const op = (s.ow || LP).p;
    for (const o of [s.f, s.c]) {
      o.g.position.copy(op);
      o.g.position.y = 0.12;
    }
    s.f.g.rotation.y = s.a - PI / 2;
    s.c.g.rotation.y = s.a - PI / 2 + (s.t - 0.5) * s.ar;
    s.c.m.material.opacity = 0.8 * (1 - s.t);
    s.f.m.material.opacity = 0.25 * (1 - s.t);
    if (s.t >= 1) {
      kill(s.f.g);
      kill(s.c.g);
      SL.splice(i, 1);
    }
  }
}
const _ntV = V();
function nameTags() {
  for (const pl of PL) {
    if (!pl.name) {
      continue;
    }
    let el = pl.nt;
    if (!el) {
      el = pl.nt = document.createElement('div');
      el.className = 'nt';
      el.textContent = pl.name;
      el.style.color = '#' + ((ARENA.on ? teamCol(pl.team) : PCOL[pl.slot]) || 0xffffff).toString(16).padStart(6, '0');
      document.body.appendChild(el);
    }
    const v = _ntV.set(pl.p.x, 3.5, pl.p.z).project(cam);
    css(el, 'display', state == 'menu' || v.z > 1 || pl.gone ? 'none' : 'block');
    css(el, 'left', (((v.x + 1) / 2) * innerWidth).toFixed(0) + 'px');
    css(el, 'top', (((1 - v.y) / 2) * innerHeight).toFixed(0) + 'px');
    chatBubble(pl, el);
  }
}
// Overhead chat: only the player's latest message, for a few seconds, fading out.
function chatBubble(pl, el) {
  const h = typeof chatHead != 'undefined' && chatHead[pl.slot],
    age = h ? performance.now() - h.t : 1e9;
  let b = el.cb;
  if (age > 6000) {
    if (b) {
      b.style.display = 'none';
    }
    return;
  }
  if (!b) {
    b = el.cb = document.createElement('span');
    b.className = 'cb';
    el.appendChild(b);
  }
  if (b._h !== h) {
    b.textContent = h.x;
    b._h = h;
  }
  b.style.display = '';
  b.style.opacity = age > 5400 ? ((6000 - age) / 600).toFixed(2) : '1';
}
function view(dt) {
  nameTags();
  lvlSync();
  lowHpFx();
  const FP = camFocus();
  if (EM.visible) {
    for (let i = 0; i < EMN; i++) {
      EP[i * 3 + 1] += dt * (0.6 + (i % 5) * 0.15);
      EP[i * 3] += Math.sin(T + i) * dt * 0.4;
      if (EP[i * 3 + 1] > 8 || Math.abs(EP[i * 3] - FP.x) > 20 || Math.abs(EP[i * 3 + 2] - FP.z) > 20) {
        EP[i * 3 + 1] = 0;
        EP[i * 3] = FP.x + rnd(-18, 18);
        EP[i * 3 + 2] = FP.z + rnd(-18, 18);
      }
    }
  }
  EG.attributes.position.needsUpdate = true;
  WATER_TIME.value = T;
  vfx(dt);
  // The market is framed wider and higher so all five shops fit.
  const inShop = state == 'shop',
    zm = inShop ? 0.8 : 1;
  if (cam.zoom !== zm) {
    cam.zoom = zm;
    cam.updateProjectionMatrix();
  }
  camF.lerp(inShop ? V(FP.x - 1.1, FP.y, FP.z - 1.1) : V(FP.x, 0, FP.z), 1 - Math.pow(0.0005, dt));
  let camZTarget = 1;
  if (REPLAY.amb) {
    camZTarget = REPLAY.cz;
  } else if (LP.down && !SPEC) {
    camZTarget = state == 'over' ? 0.58 : 0.78;
  }
  camZ += (camZTarget - camZ) * Math.min(1, dt * 1.6);
  cam.position.copy(camF).addScaledVector(off, camZ);
  cam.lookAt(camF);
  if (shk > 0) {
    shk -= dt;
    const a = shk * 0.55;
    cam.position.x += rnd(-a, a);
    cam.position.y += rnd(-a, a) * 0.5;
    cam.position.z += rnd(-a, a);
  }
  hitKick();
  camCull();
  // Dummy readouts are placed last so they follow the final camera position.
  for (const enemy of E) {
    if (enemy.t.dummy) {
      dummyReadoutPlace(enemy);
    }
  }
}
function upd(dt) {
  reflectTick();
  tick(dt);
  tmTick(dt);
  flTick(dt);
  view(dt);
  if (NET.role == 'host') {
    syncHost();
  } else {
    recSolo();
  }
  if (state == 'over') {
    for (const pl of PL) {
      if (pl.down) {
        withP(pl, () => downAnim(dt));
      }
      withP(pl, () => {
        revFx(dt);
        itemFx(dt);
      });
    }
    lungeFx();
    lanceFx();
    return;
  }
  localInput();
  for (const pl of PL) {
    withP(pl, () => updPlayer(dt));
  }
  gearTick(dt);
  guardFx();
  lungeFx();
  lanceFx();
  for (const o of ORBS) {
    const oa = T * 7;
    o.position.set(Math.cos(oa) * 0.32, -0.65 + Math.sin(oa) * 0.32, 1.25);
  }
  rjTick(dt);
  SPARKS.tick(dt);
  slTick(dt);
  totemsTick(dt);
  projTick(dt);
  if (state == 'shop') {
    marketTick();
  }
  enemiesTick(dt);
  collide();
  kbTick(dt);
  wallTick(dt);
  classLateTick(dt);
  waveTick(dt);
  healTick(dt);
  hud();
}
// Enemy arrows hitting players, then totem fireballs and orbs hitting enemies.
function projTick(dt) {
  for (let i = AW.length - 1; i >= 0; i--) {
    const a = AW[i],
      p = a.m.position;
    if (a.back) {
      if (backShot(a, dt)) {
        kill(a.m);
        AW.splice(i, 1);
      }
      continue;
    }
    p.addScaledVector(a.v, dt);
    a.life -= dt;
    let x = a.life <= 0 || inPillar(p);
    if (!x) {
      for (const pl of PL) {
        if (pl.down || pl.inv > 0 || pl.cube > 0 || airborne(pl)) {
          continue;
        }
        if (dist(p, pl.p) < PCR) {
          if (!a.r) {
            withP(pl, () => {
              necroFocus(a.src);
              hurtP(a.d * consDmg(a.src), 'proj', a.damageType || monsterAttackType(a.src));
            });
          }
          x = true;
          break;
        }
      }
    }
    if (!x) {
      for (const s of NSK) {
        if (s.hp > 0 && dist(p, s.g.position) < s.c.rad) {
          if (!a.r) {
            skelDamage(s, a.d * consDmg(a.src), DAMAGE_COLORS[a.damageType || monsterAttackType(a.src)]);
          }
          x = true;
          break;
        }
      }
    }
    if (x) {
      if (a.r) {
        shadeBoom(a);
      }
      kill(a.m);
      AW.splice(i, 1);
    }
  }
  for (let i = FB.length - 1; i >= 0; i--) {
    const f = FB[i];
    withPS(f.ow || LP, f.src, () => {
      const p = f.m.position,
        n = Math.ceil((f.v.length() * dt) / 0.4);
      let x = false;
      f.life -= dt;
      if (f.tg) {
        if (f.tg.dead) {
          f.tg = null;
          f.life = Math.min(f.life, 0.3);
        } else {
          const hx = f.tg.g.position.x - p.x,
            hz = f.tg.g.position.z - p.z,
            hl = Math.hypot(hx, hz);
          if (hl > 0.01) {
            f.v.set((hx / hl) * f.sp, 0, (hz / hl) * f.sp);
          }
        }
      }
      for (let s = 0; s < n && !x; s++) {
        p.addScaledVector(f.v, dt / n);
        if (!f.tot && inPillar(p)) {
          x = f.nat ? 2 : true;
          break;
        }
        for (const e of E) {
          if (!e.dead && Math.hypot(p.x - e.g.position.x, p.z - e.g.position.z) < (f.nat ? 0.6 : 0.2) + e.cr) {
            if (f.nat) {
              x = 2;
              break;
            }
            hurt(e, f.d);
            knock(e, p, 0.4);
            x = true;
            break;
          }
        }
      }
      if (f.life <= 0) {
        x = true;
      }
      if (x) {
        if (x === 2) {
          natBoom(p, f.d);
        }
        S.remove(f.m);
        FB.splice(i, 1);
      }
    });
  }
}
// Totems: fire shoots the nearest enemy; healing and stone claw buff players inside the radius.
function totemsTick(dt) {
  if (E.some((e) => e.tot && !TO.includes(e.tot))) {
    E = E.filter((e) => !e.tot || TO.includes(e.tot));
  }
  for (const pl of PL) {
    pl.inHeal = pl.inStone = null;
  }
  for (let i = TO.length - 1; i >= 0; i--) {
    const t = TO[i];
    withP(t.ow || LP, () => {
      const em = t.em;
      t.life -= dt;
      totemAnim(t);
      totemBar(t.g, t.hp / t.hpm);
      if (Math.random() < dt * 3) {
        burst(V(t.x, 0.25, t.z), [0xff7a2a, 0x4cd964, 0x9aa0a8][t.k], 1);
      }
      if (t.k == 0) {
        t.f -= dt;
        if (t.f <= 0) {
          const b = nearest(E, t, (e) => (posE(e) && !blocked(t, e.g.position) ? e.g.position : null), t.c.range);
          if (b) {
            t.f = fireTotemRate(t.c, em) * TS;
            SFX.fire();
            const v = V(b.g.position.x - t.x, 0, b.g.position.z - t.z).normalize(),
              m = mesh(geo('Icosahedron', 0.275, 0), 0, t.x, totemY(2, em), t.z, M(0xff7a2a, 0xff4400));
            S.add(m);
            FB.push({
              m,
              v: v.multiplyScalar(70),
              sp: 70,
              tg: b,
              tot: 1,
              life: 1.5,
              d: fireTotemDmg(t.c, em),
              ow: P,
              src: 's0',
            });
          }
        }
      } else if (state == 'play') {
        for (const pl of PL) {
          if (pl.down || !ally(pl, P) || Math.hypot(pl.p.x - t.x, pl.p.z - t.z) >= t.r) {
            continue;
          }
          if (t.k == 1) {
            tmHeal(pl, (healTotemRate(t.c, em, pl) * dt) / TS, 's1', P);
            pl.inHeal = t;
          } else if (t.k == 2) {
            const shieldGain = (((t.c.shield + apAdd(t.c.apShield)) * dt) / t.life_total) * sustainMult(pl);
            pl.sh += shieldGain;
            tmShield(P, shieldGain, 's2');
            pl.inStone = t;
          }
        }
      }
      if (t.life <= 0) {
        totemGone(t);
        TO.splice(i, 1);
      }
    });
  }
  totemStacksTick(dt);
}
function enemiesTick(dt) {
  let dead = false;
  for (const e of E) {
    if (e.pvp) {
      continue;
    }
    if (e.dead) {
      dead = true;
      continue;
    }
    if (!e.t.crate) {
      e.rt = (e.rt || 0) - dt;
      if (e.rt <= 0 || !e.tgt || e.tgt.down || e.tgt.unt > 0 || e.tgt.cube > 0 || airborne(e.tgt) || e.tgt.stl > 0) {
        e.rt = 0.5 * TS;
        e.tgt = nearest(PL, e.g.position, (pl) =>
          pl.unt > 0 || pl.cube > 0 || airborne(pl) || pl.stl > 0 ? null : posP(pl)
        );
      }
    }
    withP(e.tgt || LP, () => enemyStep(e, dt));
    if (e.dead) {
      dead = true;
    }
  }
  if (dead) {
    E = E.filter((e) => e.pvp || !e.dead);
  }
}
// Enemy health bar: only while hurt and on screen (saves two draw calls per healthy enemy).
function enemyBar(e, p, vis) {
  const b = e.bar,
    on = vis && e.hp < e.max && e.hp > 0;
  b.visible = on;
  if (on) {
    placeBar(b, p, e.t.crate ? 1.6 : 2.5 * e.t.s + 0.3);
    setBar(b, b.fg, e.hp / e.max);
  }
}
// Off-screen enemies are hidden: no animation, matrix updates or culling tests.
function enemyVis(e, p) {
  const v = onScreen(p, 2.6 * e.t.s + 0.6);
  if (e.g.visible !== v) {
    if (!e.g._cull) {
      cullable(e.g)._cull = 1;
    }
    e.g.visible = v;
  }
  return v;
}
// Target hidden (stealth, ice cube): keep moving; drift to mid range of the nearest player, then circle.
function blindMove(e, dt) {
  const ep = e.g.position,
    o = nearest(PL, ep, (pl) => (pl.down ? null : pl.p));
  if (!o || e.root > 0) {
    return false;
  }
  const dx = o.p.x - ep.x,
    dz = o.p.z - ep.z,
    d = Math.hypot(dx, dz) || 0.01,
    want = e.t.rg ? 9 : 4;
  e.bsT = (e.bsT || 0) - dt;
  if (e.bsT <= 0) {
    e.bsT = rnd(1, 3);
    e.bs = Math.random() < 0.5 ? -1 : 1;
  }
  let mx = dx / d,
    mz = dz / d;
  if (d <= want + 1.5) {
    const k = d < want - 1.5 && e.t.rg ? -1 : 0;
    mx = k ? mx * k : (-dz / d) * e.bs;
    mz = k ? mz * k : (dx / d) * e.bs;
  }
  const sf = moveSlow(e) * 0.7;
  e.g.rotation.y = Math.atan2(mx, mz);
  const a = avoid(e, ep, e.cr, mx, mz, e.bs, d, o),
    u = steer(e, a.x, a.z);
  return tryMove(e, ep, e.cr, u.x * e.t.sp * dt * sf, u.z * e.t.sp * dt * sf);
}
// One enemy's simulation step, run as its target player (P).
function enemyStep(e, dt) {
  const ep = e.g.position;
  e.fl -= dt;
  e.atk -= dt;
  e.slow -= dt;
  e.dz = Math.max(0, Math.min(e.dz || 0, e.stun) - dt);
  e.slow2 = (e.slow2 || 0) - dt;
  e.root = (e.root || 0) - dt;
  statusTick(e, dt);
  tickPoison(e, dt);
  dotTick(e, dt);
  if (e.dead) {
    return;
  }
  e.sw = Math.max(0, e.sw - dt);
  rageTick(e, dt);
  setFlash(e, e.fl > 0);
  hitSquash(e);
  if (e.t.crate || DEV.passive) {
    e.stun = e.dz = 0;
    enemyBar(e, ep, enemyVis(e, ep));
    if (e.t.dummy) {
      dummyReadoutTick(e, dt);
    }
    return;
  }
  // A started melee swing always lands (apT) even if the target left range; stun, stealth and dash still avoid it.
  if (e.ap > 0) {
    e.ap -= dt;
    if (e.ap <= 0) {
      e.atk = NPC_ABILITIES.melee.every * TS;
      const o = e.apT;
      if (PL.includes(o)) {
        withP(o, () => {
          if (!(P.stl > 0) && !P.down) {
            necroFocus(e);
            hurtP(e.dmg * consDmg(e), 'melee', monsterAttackType(e));
          }
        });
      } else if (o) {
        skelDamage(o, e.dmg * consDmg(e), DAMAGE_COLORS[monsterAttackType(e)]);
      }
      e.apT = null;
    }
  }
  let mov = false;
  const blind = P.stl > 0 || (!e.tgt && PL.some((o) => o.stl > 0));
  // Roots pin the enemy in place: it keeps attacking but can't leap.
  if (e.root > 0 && e.ls == 1) {
    endLeap(e, NPC_ABILITIES.slimeJump.cooldownInterrupted * TS);
  }
  // Silence: special attacks are dropped and can't start; walking and plain attacks continue.
  if (e.sil > 0) {
    if (e.ws) {
      if (e.t.mino) {
        minoEnd(e);
      } else {
        cancelW(e);
      }
    }
    if (e.ls == 1) {
      endLeap(e, NPC_ABILITIES.slimeJump.cooldownInterrupted * TS);
    }
  }
  const busy =
    !e.kb &&
    !(e.sil > 0) &&
    (e.t.bomb || e.t.spec || e.t.scorp || e.t.shade || e.t.mino) &&
    (!blind || e.ws) &&
    !(e.fear > 0)
      ? specialAI(e, dt)
      : false;
  if (e.dead) {
    return;
  }
  if (e.kb) {
    e.ap = 0;
    if (e.stun > 0) {
      e.stun -= dt;
    }
  } else if (busy) {
  } else if (e.t.slime && e.ls == 2) {
    leapStep(e, dt);
  } else if (e.stun > 0) {
    e.stun -= dt;
    e.ap = 0;
    if (e.ls == 1) {
      endLeap(e, NPC_ABILITIES.slimeJump.cooldownInterrupted * TS);
    }
  } else if (e.fear > 0) {
    e.ap = 0;
    mov = wlkFlee(e, dt);
  } else if (e.ls == 1) {
    leapStep(e, dt);
  } else if (blind) {
    mov = blindMove(e, dt);
  } else {
    const dx = P.p.x - ep.x,
      dz = P.p.z - ep.z,
      d = Math.hypot(dx, dz);
    e.g.rotation.y = Math.atan2(dx, dz);
    if (e.t.slime) {
      e.lc -= dt;
      if (
        !e.ls &&
        e.lc <= 0 &&
        !(e.sil > 0) &&
        d < NPC_ABILITIES.slimeJump.distMax &&
        d > NPC_ABILITIES.slimeJump.distMin &&
        !(e.root > 0)
      ) {
        startLeap(e);
      }
    }
    let mx = dx / d,
      mz = dz / d;
    const sf = moveSlow(e) * (e.root > 0 ? 0 : 1) * (enraged(e) ? NPC_ABILITIES.bruteFury.vel : 1),
      reach = e.cr + PCR + 0.25;
    const nv = navDir(e, ep, P.p.x, P.p.z, d, dt),
      hold = nv === NAV_HOLD;
    if (nv && !hold) {
      mx = nv.x;
      mz = nv.z;
      e.g.rotation.y = Math.atan2(mx, mz);
    }
    let w = 1;
    if (e.t.rg) {
      const rr0 = Math.hypot(ep.x, ep.z);
      w = blocked(ep, P.p)
        ? 1
        : d > NPC_ABILITIES.retreat.approach
          ? 1
          : kite(e, d, rr0 < AR - 2, dt)
            ? -NPC_ABILITIES.retreat.speed
            : 0;
    }
    const want = sf > 0 && !hold && (e.t.rg ? w != 0 : d > reach && !(e.ap > 0));
    if (want) {
      let a = { x: mx, z: mz };
      if (w > 0) {
        a = avoid(e, ep, e.cr, mx, mz, e.side, d, P);
        a = stuckDir(e, ep, dt, a.x, a.z, e.t.sp * sf);
      }
      const u = steer(e, a.x, a.z);
      mov = tryMove(e, ep, e.cr, u.x * e.t.sp * dt * w * sf, u.z * e.t.sp * dt * w * sf);
    }
    if (e.t.rg) {
      const c = e.t.shade
        ? NPC_ABILITIES.sorcerer
        : e.t.n == 'mob_archer'
          ? NPC_ABILITIES.archer
          : NPC_ABILITIES.dartThrower;
      if (e.atk <= 0 && d < c.range) {
        e.atk = c.every * TS;
        e.sw = 0.3;
        if (e.t.shade) {
          shadeOrb(e, P.p);
        } else {
          shoot(ep, P.p, e.dmg, e, c.vel, c.flight);
        }
      }
    } else if (e.atk <= 0 && !(e.ap > 0)) {
      const o = d <= reach ? P : skelNear(e, 0.25);
      if (o) {
        e.apT = o;
        e.ap = NPC_ABILITIES.melee.charge * TS;
        e.sw = 0.3;
      }
    }
  }
  if (e.t.mino && e.ws == 2) {
    mov = true;
  }
  solid(ep, e.cr);
  clampArena(ep, 0.6);
  const vis = enemyVis(e, ep);
  if (vis) {
    anim(e.g, mov, e.sw, e.dz > 0 || e.stun > 0 ? { dz: 1, ph: e.ph } : null);
    if (e.t.slime && !e.ls) {
      e.g.userData.body.scale.set(1.15, 0.8 + Math.sin(T * 5 + e.ph) * 0.05, 1.15);
    }
    monAnim(e, mov);
  }
  enemyBar(e, ep, vis);
}
// Wave flow: flow-field refresh, gate spawning, victory, opening the market, shop countdown.
function waveTick(dt) {
  if (ARENA.on) {
    return arenaTick(dt);
  }
  if (state == 'play') {
    ftT -= dt;
    if (ftT <= 0) {
      ftT = 0.25 * TS;
      flow();
    }
    spawnT -= dt;
    if (Q.length && spawnT <= 0 && E.length < BAL.maxEnemiesAlive) {
      const gp = gatePt();
      if (gp) {
        spawn(Q.pop(), gp.x, gp.z);
        spawnT = BAL.secondsBetweenEnemies * TS;
      }
    }
    if (!Q.length && !E.some((e) => !e.t.crate) && state == 'play') {
      if (wave >= TOTAL_WAVES) {
        state = 'over';
        overT = T;
        celebrateWin(null);
        tmEnd('win');
        showMsg(
          lk('msg.victory', [TOTAL_WAVES, kills, lk(ONLINE() ? 'msg.tap_to_continue' : 'msg.tap_to_play_again')]),
          0,
          1
        );
      } else {
        if (collectT <= 0) {
          collectT = 1.6 * TS;
        }
        collectT -= dt;
        if (!GD.length || collectT <= 0) {
          collectT = 0;
          openShop();
        }
      }
    }
  } else if (state == 'shop') {
    shopT -= dt;
    if (shopT <= 0) {
      closeShop();
    }
  }
}
