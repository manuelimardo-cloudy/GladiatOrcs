// Totem models and behavior.
const TOTEM_MODEL = [];
// Model and hitbox sizes come from TOTEMS.size (constants/orc_stats.js).
function totemModel(k) {
  if (TOTEM_MODEL[k]) {
    return TOTEM_MODEL[k];
  }
  const g = new THREE.Group(),
    shape = new THREE.Group(),
    body = new THREE.Group(),
    top = new THREE.Group(),
    add = (...m) => body.add(...m),
    tilt = (m, x, y, z) => shp(m, null, [x, y, z]);
  top.name = 'top';
  top.userData.bone = 1;
  body.rotation.y = PI / 4;
  shape.scale.set(TOTEMS.size.width, TOTEMS.size.height, TOTEMS.size.width);
  shape.add(body, top);
  g.add(shape);
  if (k == 0) {
    for (let j = 0; j < 6; j++) {
      const a = (j * PI) / 3;
      add(I(0.2, j % 2 ? 0x4a3a34 : 0x2e2420, Math.cos(a) * 0.55, 0.1, Math.sin(a) * 0.55));
    }
    add(
      TC(0.3, 0.4, 1.3, 0x4a2418, 0, 0.65, 0, 6),
      TC(0.43, 0.43, 0.12, 0x2a2a30, 0, 0.28, 0, 6),
      TC(0.37, 0.37, 0.12, 0x2a2a30, 0, 1.02, 0, 6),
      B(0.62, 0.5, 0.16, 0x8a2e14, 0, 0.68, 0.31),
      B(0.7, 0.1, 0.22, 0x3a140c, 0, 0.9, 0.34),
      mesh(geo('Box', 0.15, 0.09, 0.05), 0, -0.15, 0.77, 0.41, MB(0xffe060)),
      mesh(geo('Box', 0.15, 0.09, 0.05), 0, 0.15, 0.77, 0.41, MB(0xffe060)),
      mesh(geo('Box', 0.34, 0.12, 0.05), 0, 0, 0.55, 0.41, MB(0xff7a20)),
      B(0.06, 0.12, 0.07, 0x3a140c, -0.07, 0.55, 0.42),
      B(0.06, 0.12, 0.07, 0x3a140c, 0.07, 0.55, 0.42),
      TC(0.56, 0.3, 0.34, 0x3a3a42, 0, 1.42, 0, 8),
      TC(0.6, 0.6, 0.07, 0x6a5a48, 0, 1.6, 0, 8)
    );
    for (const s of [-1, 1]) {
      add(tilt(CN(0.12, 0.55, 5, 0xd8c8a0, s * 0.5, 1.12, 0), 0, 0, -s * 0.9));
    }
    top.add(
      CN(0.34, 0.85, 6, 0, 0, 2.02, 0, MB(0xff5a10)),
      CN(0.2, 0.62, 5, 0, 0.1, 1.96, 0.12, MB(0xffa020)),
      CN(0.18, 0.5, 5, 0, -0.18, 1.88, -0.08, MB(0xff8010)),
      CN(0.12, 0.42, 5, 0, 0, 1.9, 0.2, MB(0xffe870))
    );
  } else if (k == 1) {
    add(
      TC(0.52, 0.62, 0.18, 0x7a8a6a, 0, 0.09, 0, 10),
      TC(0.22, 0.3, 1.35, 0xc89a5a, 0, 0.8, 0, 8),
      TC(0.34, 0.34, 0.1, 0x40e0c0, 0, 0.42, 0, 8),
      TC(0.4, 0.2, 0.22, 0xe0c080, 0, 1.55, 0, 8),
      B(0.34, 0.34, 0.1, 0xe8cc90, 0, 1.05, 0.24),
      B(0.07, 0.04, 0.03, 0x1a5a2a, -0.08, 1.1, 0.3),
      B(0.07, 0.04, 0.03, 0x1a5a2a, 0.08, 1.1, 0.3),
      B(0.14, 0.03, 0.03, 0x7a4a2a, 0, 0.97, 0.3)
    );
    for (let j = 0; j < 14; j++) {
      const a = j * 1.15,
        y = 0.2 + j * 0.095,
        r = 0.31 - j * 0.004;
      add(SP(0.075, 0x3a8a30, Math.cos(a) * r, y, Math.sin(a) * r));
      if (j % 2) {
        add(
          SP(
            0.15,
            j % 4 == 1 ? 0x58c040 : 0x8ae050,
            Math.cos(a) * (r + 0.08),
            y,
            Math.sin(a) * (r + 0.08),
            [1, 0.35, 0.7],
            [0.3, -a, 0.5]
          )
        );
      }
    }
    for (const s of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        add(
          tilt(
            B(0.55 - j * 0.1, 0.13, 0.08, [0x40b0a0, 0xe8d8a0, 0x58c040][j], s * (0.45 - j * 0.03), 1.34 - j * 0.16, 0),
            0,
            0,
            s * (0.5 - j * 0.12)
          )
        );
      }
    }
    const orb = M(0x9affb0, 0x30b050),
      cross = MB(0xffffff);
    top.add(
      mesh(geo('Sphere', 0.27, 10, 8), 0, 0, 2.05, 0, orb),
      mesh(geo('Box', 0.34, 0.11, 0.11), 0, 0, 2.6, 0, cross),
      mesh(geo('Box', 0.11, 0.34, 0.11), 0, 0, 2.6, 0, cross),
      mesh(geo('Box', 0.11, 0.11, 0.34), 0, 0, 2.6, 0, cross)
    );
    for (let j = 0; j < 4; j++) {
      const a = (j * PI) / 2;
      top.add(mesh(geo('Icosahedron', 0.08, 0), 0, Math.cos(a) * 0.55, 1.95 + (j % 2) * 0.2, Math.sin(a) * 0.55, orb));
    }
  } else {
    for (let j = 0; j < 5; j++) {
      const a = (j * PI * 2) / 5 + 0.3;
      add(
        tilt(
          CN(0.17, 0.55, 4, 0x8a8e96, Math.cos(a) * 0.7, 0.22, Math.sin(a) * 0.7),
          Math.sin(a) * 0.5,
          0,
          -Math.cos(a) * 0.5
        )
      );
    }
    add(
      shp(I(0.58, 0x6a6e76, 0, 0.34, 0), [1.1, 0.75, 1.05], [0, 0.4, 0]),
      shp(I(0.45, 0x8a8e98, 0, 0.86, 0), [1.05, 0.85, 1], [0.2, 1.1, 0]),
      shp(I(0.36, 0x72767e, 0, 1.3, 0), [1.15, 0.8, 1.05], [0, 0.2, 0.15]),
      B(0.5, 0.11, 0.2, 0x45484e, 0, 1.02, 0.4),
      B(0.34, 0.09, 0.1, 0x45484e, 0, 0.7, 0.45),
      mesh(geo('Box', 0.11, 0.07, 0.05), 0, -0.13, 0.92, 0.47, MB(0xbfefff)),
      mesh(geo('Box', 0.11, 0.07, 0.05), 0, 0.13, 0.92, 0.47, MB(0xbfefff))
    );
    for (let j = 0; j < 4; j++) {
      const claw = new THREE.Group();
      claw.rotation.y = (j * PI) / 2 + PI / 4;
      claw.add(
        tilt(TC(0.11, 0.16, 0.55, 0xa8a8a0, 0.44, 1.5, 0, 5), 0, 0, -0.45),
        tilt(CN(0.11, 0.6, 5, 0xe8e0c8, 0.43, 1.98, 0), 0, 0, 0.5)
      );
      add(claw);
    }
    top.add(shp(mesh(geo('Icosahedron', 0.24, 0), 0, 0, 1.92, 0, M(0xcfe8ff, 0x507090)), [0.8, 1.5, 0.8]));
  }
  // Tribal dressing shared by all totems: bone spikes, two skulls, rags and dark rubble.
  {
    const BONE = 0xcfc5a8;
    for (let j = 0; j < 6; j++) {
      const a = (j * PI) / 3 + 0.25;
      add(
        tilt(
          CN(0.07, 0.55, 4, BONE, Math.cos(a) * 0.86, 0.28, Math.sin(a) * 0.86),
          Math.sin(a) * 0.55,
          0,
          -Math.cos(a) * 0.55
        )
      );
    }
    for (let j = 0; j < 5; j++) {
      const a = (j * PI * 2) / 5 + 1;
      add(
        shp(
          I(0.26, j % 2 ? 0x3a3632 : 0x2a2724, Math.cos(a) * 0.98, 0.12, Math.sin(a) * 0.98),
          [1, 0.6, 1],
          [a, a * 2, 0]
        )
      );
    }
    for (const s of [-1, 1]) {
      add(
        SP(0.16, BONE, s * 0.62, 0.2, 0.48, [1, 1.05, 1.05]),
        B(0.17, 0.09, 0.14, 0xb8ad90, s * 0.62, 0.07, 0.55),
        SP(0.045, 0x0a0604, s * 0.57, 0.23, 0.62),
        SP(0.045, 0x0a0604, s * 0.67, 0.23, 0.62)
      );
      for (let j = 0; j < 3; j++) {
        add(
          B(
            0.05,
            0.5 + j * 0.12,
            0.02,
            j % 2 ? 0x4a1414 : 0x2a2018,
            s * (0.34 + j * 0.07),
            0.95 - j * 0.04,
            0.32 + j * 0.01
          )
        );
      }
    }
  }
  bake(g, 'totem' + k);
  return (TOTEM_MODEL[k] = g);
}
function totemAnim(t) {
  const top = t.top,
    a = T / TS + t.x,
    cr = t.cr !== undefined ? t.cr : (t.cr = t.g.getObjectByName('crown') || null);
  if (cr) {
    cr.rotation.y = -a * 1.3;
    cr.position.y = Math.sin(a * 2) * 0.12;
  }
  if (t.k == 0) {
    const f = Math.sin(a * 17) * 0.12 + Math.sin(a * 29) * 0.07;
    top.scale.set(1 - f * 0.5, 1 + f, 1 - f * 0.5);
    top.position.y = -1.6 * f;
    top.rotation.y = a * 2.5;
  } else {
    top.rotation.y = a * (t.k == 1 ? 1.6 : 0.9);
    top.position.y = Math.sin(a * 2.5) * 0.09;
  }
}
const TOTC = [0xff6a20, 0x4cd964, 0x9aa0a8];
// Empowered totems (Totemic fury): same model, bigger, with a spinning shard crown and a golden base ring.
const TOTEM_EM = { gold: 0xffd860, shard: [0xffa020, 0x80ffa0, 0xd8f0ff] };
function totemCrown(k) {
  const c = new THREE.Group();
  c.name = 'crown';
  for (let j = 0; j < 8; j++) {
    const a = (j * PI) / 4,
      big = !(j % 2),
      m = mesh(
        geo('Icosahedron', big ? 0.2 : 0.12, 0),
        0,
        Math.cos(a) * 1.15,
        big ? 3.35 : 3.05,
        Math.sin(a) * 1.15,
        MB(big ? TOTEM_EM.gold : TOTEM_EM.shard[k])
      );
    m.scale.y = 2.1;
    c.add(m);
  }
  // Shard positions above assume an empowered scale of 1.3; k2 rescales them to the configured one.
  const z = TOTEMS.size,
    k2 = z.empowered.scale / 1.3;
  c.scale.set(z.width * k2, z.height * k2, z.width * k2);
  return c;
}
// Height over the ground of the point at height y of the unscaled model, for a normal or empowered totem.
const totemY = (y, em) => y * TOTEMS.size.height * (em ? TOTEMS.size.empowered.scale : 1);
// Ring color of totem kind k: kind 0 is orange for allies and red for foes, the rest use their own color.
function totemRingColor(k, isAlly) {
  if (k != 0) {
    return TOTC[k];
  }
  return isAlly ? 0xff9a30 : 0xff2a20;
}
// Bar color of a totem: its owner's team / slot color, or the kind color when it has no owner.
function totemBarColor(k, pl) {
  if (!pl) {
    return TOTC[k];
  }
  return ARENA.on ? teamCol(pl.team) : PCOL[pl.slot];
}
// Pip class: 'done' before the current step, 'next' on it, empty after.
function totemPipClass(i, n) {
  if (i < n) {
    return 'done';
  }
  return i == n ? 'next' : '';
}
function totemFig(k, rad, tx, tz, oi, em) {
  let g = totemModel(k).clone();
  if (em) {
    const m = g,
      z = TOTEMS.size,
      rw = (z.width * z.empowered.scale) / 1.3;
    m.scale.setScalar(z.empowered.scale);
    g = new THREE.Group();
    g.add(m, totemCrown(k), flat(geo('Ring', 1.3 * rw, 1.55 * rw, 32), fx(TOTEM_EM.gold, 0.85), 0, 0.09, 0));
    g.userData.hpBar = null;
  }
  g.position.set(tx, 0, tz);
  const pl = PL[oi];
  if (rad) {
    g.add(
      flat(
        geo('Ring', rad - 0.15, rad, 24),
        fx(totemRingColor(k, ally(LP, pl)), k == 0 ? 0.7 : 0.5),
        0,
        0.06,
        0
      )
    );
  }
  S.add(g);
  const col = totemBarColor(k, pl),
    bar = (g.userData.hpBar = makeBar(0.8, 0.12, 0.4, 0.8, [[0.08, col, 0]]));
  g.userData.hpY = totemY(em ? 3.23 : 3.3, em);
  bar.visible = false;
  g.add(bar);
  return g;
}
// Health bar (host and guests): shown only while hurt; child of the totem (never rotates), so it dies with it.
function totemBar(g, k) {
  const b = g.userData.hpBar,
    on = k < 1 && k > 0;
  b.visible = on;
  if (on) {
    b.position.set(0, g.userData.hpY, 0);
    b.quaternion.copy(cam.quaternion);
    setBar(b, b.fg, k);
  }
}
// Basic-attack hits a totem (c = its block) takes to break in the arena; em = empowered.
const totemHits = (c, em) => (em ? c.empowered.hits : c.hits);
const totemBlock = (i) => [TOTEMS.fire, TOTEMS.healer, TOTEMS.stone][i];
// --- Totemic fury (shaman passive, TOTEMS.passive). pl.tfN: totems counted towards the next empowered one,
// pl.tfS: speed stacks, pl.tfL: time left of the stacks of totems already gone.
const totemNext = (pl) => (pl.tfN | 0) >= TOTEMS.passive.every - 1;
const totemMs = (pl) => (pl.tfS | 0) * TOTEMS.passive.speed;
function totemEnd(pl) {
  pl.tfN = pl.tfS = 0;
  pl.tfL = [];
}
// The owner died: their totems only last TOTEMS.deathDelay s more (never longer than they already had).
function totemOrphan(pl) {
  const l = TOTEMS.deathDelay * TS;
  for (const t of TO) {
    if (t.ow === pl) {
      t.life = Math.min(t.life, l);
    }
  }
}
// A totem that goes away during play: its owner keeps the stack for a while.
function totemGone(t) {
  kill(t.g);
  if (t.ow) {
    (t.ow.tfL || (t.ow.tfL = [])).push(TOTEMS.passive.speedDur * TS);
  }
}
function totemStacksTick(dt) {
  const c = TOTEMS.passive;
  for (const pl of PL) {
    if (pl.tfL && pl.tfL.length) {
      pl.tfL = pl.tfL.map((x) => x - dt).filter((x) => x > 0);
    }
    pl.tfS =
      pl.down || pl.w != 1
        ? 0
        : Math.min(c.maxStacks, TO.reduce((n, t) => n + (t.ow === pl), 0) + (pl.tfL ? pl.tfL.length : 0));
  }
}
// Numbers of a placed totem, shared by game, tooltips and buff chips. c = level block, em = empowered.
const fireTotemDmg = (c, em) => abilityDmg(c.damage, c.ap, 's0') * (em ? 1 + c.empowered.damage : 1);
const fireTotemRate = (c, em) => c.every / (em ? 1 + c.empowered.speed : 1);
const healTotemRate = (c, em, pl, ow = P) =>
  (pl.max * c.heal + supportAdd(c.apHeal, 's1', ow)) * (em ? 1 + c.empowered.boost : 1);
const healTotemNova = (m) => m.novaHeal + supportAdd(m.apNova, 's1');
// The effect an empowered totem has when it lands (runs as its owner, inside the skill).
function totemFury(t) {
  const m = t.c.empowered,
    { x, z } = t,
    r = m.novaRadius;
  V_('totemFury', t.k, x, z, r);
  SFX['fury' + t.k]();
  pop(V(x, totemY(3.7, 1), z), lk('fx.totemic_fury'), '#ffd860');
  if (t.k == 0) {
    fireNova(x, z, abilityDmg(m.novaDamage, m.apNova), r, (e) => {
      if (!e.t.crate) {
        e.slowF = m.slowDur * TS;
        e.slowFk = 1 - m.slow;
      }
    });
  } else if (t.k == 1) {
    ring(x, z, r, 0x50ff80);
    for (const pl of PL) {
      if (!pl.down && !pl.gone && ally(pl, P) && Math.hypot(pl.p.x - x, pl.p.z - z) < r) {
        tmHeal(pl, healTotemNova(m), 's1', P);
        burst(pl.p, 0x80ffa0, 6);
      }
    }
  } else {
    ring(x, z, r, 0xd8e8ff);
    burst(V(x, 1, z), 0xc8ccd4, 11);
    const d = abilityDmg(m.damage, m.ap);
    eachE(x, z, r, (e) => {
      if (blocked({ x, z }, e.g.position)) {
        return;
      }
      if (!e.t.crate) {
        e.stun = Math.max(e.stun || 0, m.stun * TS);
        e.dz = e.stun;
        e.ap = 0;
      }
      hurt(e, d);
    });
  }
}
function totem(i) {
  const c = nv(totemBlock(i), i),
    dConf = { c: TOTC[i], l: c.dur * TS, r: i ? c.radius : c.range },
    place = nv(TOTEMS.place, i),
    { x: tx, z: tz } = aimPoint(place.def, place.max),
    em = totemNext(P) ? 1 : 0;
  P.tfN = em ? 0 : (P.tfN | 0) + 1;
  const g = totemFig(i, dConf.r, tx, tz, PL.indexOf(P), em),
    hp = totemHits(c, em);
  V_('totem', i, tx, tz);
  const t = {
    g, // model group
    top: g.getObjectByName('top'), // animated top piece (flame / crystal)
    k: i, // totem kind (0 fire, 1 healer, 2 stone)
    em, // 1 if empowered
    life: dConf.l, // seconds left
    life_total: dConf.l, // seconds at placement
    x: tx, // placement
    z: tz,
    r: dConf.r, // effect radius (range for the fire totem)
    f: 0, // fire totem: cooldown to the next shot
    c, // level block
    ow: P, // owner
    hp, // basic-attack hits left
    hpm: hp, // basic-attack hits at placement
  };
  TO.push(t);
  if (ARENA.on && NET.role != 'guest') {
    E.push(totProxy(t));
  }
  burst(V(tx, 0.5, tz), dConf.c, 5);
  if (em) {
    totemFury(t);
  }
}
// HUD (left edge, like the Windblade's): pips to the next empowered totem and speed stacks (own or watched player).
function totemHud() {
  const box = $('shhud'),
    on = P.w == 1 && !P.down;
  css(box, 'display', on ? '' : 'none');
  if (!on) {
    return;
  }
  const c = TOTEMS.passive,
    n = P.tfN | 0,
    next = totemNext(P),
    pips = box.querySelector('div'),
    s = P.tfS | 0;
  if (pips.children.length != c.every) {
    pips.innerHTML = Array.from({ length: c.every }, (_, i) => '<b>' + (i < c.every - 1 ? i + 1 : '⚡') + '</b>').join(
      ''
    );
  }
  [...pips.children].forEach((el, i) => {
    const k = totemPipClass(i, n);
    if (el.className !== k) {
      el.className = k;
    }
  });
  const cls = next ? 'on' : '';
  if (box.className !== cls) {
    box.className = cls;
  }
  txt(box.querySelector('span'), next ? tl('hud.next_totem_empowered') : tl('hud.empowered_in_totems', [c.every - n]));
  txt(box.querySelector('p span'), tl('hud.totem_speed', [dec(100 * totemMs(P)), s, c.maxStacks]));
  css(box.querySelector('i'), 'width', (100 * Math.min(1, s / c.maxStacks)).toFixed(1) + '%');
}
// Arena totems are breakable by basic attacks only: a proxy in E lets weapons hit it through hurt().
// It reads as dead to the owner's team and to skills (TSRC s0-s2), so those pass through it;
// totHurt also drops damage over time and passives (q). Crate flag: no knockback, stun or lifesteal.
// Totems have no health: every basic-attack hit removes one hit, whatever its damage.
function totProxy(t) {
  return {
    tot: t,
    pvp: 1,
    id: -100 - (t.nid || (t.nid = ++PID)),
    ti: -1,
    g: t.g,
    cr: t.em ? TOTEMS.size.empowered.hitbox : TOTEMS.size.hitbox,
    t: { s: 1, pvp: 1, crate: 1 },
    pz: [],
    pa: 0,
    pt: 0,
    dots: [],
    side: 1,
    ph: 0,
    fl: 0,
    sw: 0,
    ms: 1,
    ap: 0,
    slow: 0,
    slow2: 0,
    stun: 0,
    root: 0,
    dz: 0,
    src: null,
    get gone() {
      return !TO.includes(t) || t.hp <= 0 || !ARENA.on || state != 'play';
    },
    get dead() {
      return this.gone || !P || ally(P, t.ow) || /^s\d/.test(TSRC || '');
    },
    set dead(v) {},
    get hp() {
      return t.hp;
    },
    set hp(v) {},
    get max() {
      return t.hpm;
    },
    set max(v) {},
  };
}
function totHurt(e, d, crit, q, hk) {
  const t = e.tot;
  if (q || e.dead || ARENA.frz > 0) {
    return;
  }
  t.hp -= 1;
  t.fl = 0.1;
  burst(V(t.x, 1, t.z), 0xffd070, 3);
  if (hk) {
    hitFx(e, hk, crit === true, t.hp <= 0);
  } else {
    SFX.hit();
  }
  if (t.hp <= 0) {
    t.life = 0;
    burst(V(t.x, 1, t.z), TOTC[t.k], 18);
    SFX.die();
  }
}

// --- Empowered totem warning: while the next totem is empowered, everyone sees a golden sigil on that shaman.
const FURY_WARNING = {
  ringInner: 1.15, // ground ring inner radius
  ringOuter: 1.4, // ground ring outer radius
  orbit: 0.75, // radius of the shards around the head
  height: 3.1, // height of the shards
  shards: 3, // shards in the crown
  spin: 3.5, // radians per second
  pulse: 7, // pulse speed of the ring
  sparks: 14, // rising sparks per second
};
const FURY_WARNINGS = new Map(); // player -> { group, ring, crown }
// Builds the warning of one shaman and adds it to the scene; returns its parts.
function furyWarningMake() {
  const group = new THREE.Group();
  const ringGeometry = geo('Ring', FURY_WARNING.ringInner, FURY_WARNING.ringOuter, 6);
  const ring = flat(ringGeometry, fx(TOTEM_EM.gold, 0.8, { depthWrite: false }), 0, 0.1, 0);
  const crown = new THREE.Group();
  for (let shardIndex = 0; shardIndex < FURY_WARNING.shards; shardIndex++) {
    const angle = (shardIndex * PI * 2) / FURY_WARNING.shards;
    const x = Math.cos(angle) * FURY_WARNING.orbit;
    const z = Math.sin(angle) * FURY_WARNING.orbit;
    const shard = mesh(geo('Icosahedron', 0.17, 0), 0, x, 0, z, MB(TOTEM_EM.gold));
    shard.scale.y = 2.1;
    crown.add(shard);
  }
  crown.position.y = FURY_WARNING.height;
  group.add(ring, crown);
  S.add(group);
  return { group, ring, crown };
}
// Removes the warning of player pl, if any.
function furyWarningDrop(pl) {
  const view = FURY_WARNINGS.get(pl);
  if (!view) {
    return;
  }
  kill(view.group);
  FURY_WARNINGS.delete(pl);
}
// Moves and animates one warning over its shaman; dt is in seconds.
function furyWarningAnimate(pl, view, dt) {
  const time = T / TS;
  const pulse = Math.sin(time * FURY_WARNING.pulse);
  view.group.position.set(pl.p.x, 0, pl.p.z);
  view.ring.rotation.z = time * FURY_WARNING.spin;
  view.ring.scale.setScalar(1 + pulse * 0.08);
  view.ring.material.opacity = 0.65 + pulse * 0.25;
  view.crown.rotation.y = -time * FURY_WARNING.spin;
  view.crown.position.y = FURY_WARNING.height + pulse * 0.1;
  if (often(FURY_WARNING.sparks, dt)) {
    rise(pl.p.x, pl.p.z, FURY_WARNING.ringOuter, TOTEM_EM.gold, 1);
  }
}
// fxTick hook: shows the warning on every visible shaman whose next totem is empowered. Takes the frame time.
function furyWarningTick(dtGame) {
  const dt = dtGame / TS;
  for (const pl of PL) {
    const isReady = pl.w == 1 && totemNext(pl) && !pl.down && !pl.gone && state != 'menu';
    if (!isReady) {
      furyWarningDrop(pl);
      continue;
    }
    let view = FURY_WARNINGS.get(pl);
    if (!view) {
      view = furyWarningMake();
      FURY_WARNINGS.set(pl, view);
    }
    view.group.visible = pl.g.visible;
    if (pl.g.visible) {
      furyWarningAnimate(pl, view, dt);
    }
  }
  for (const pl of FURY_WARNINGS.keys()) {
    if (!PL.includes(pl)) {
      furyWarningDrop(pl);
    }
  }
}
// Removes every warning (new game, new arena round).
function furyWarningReset() {
  for (const pl of [...FURY_WARNINGS.keys()]) {
    furyWarningDrop(pl);
  }
}
classHooks({ fxTick: furyWarningTick, reset: furyWarningReset });
classHooks({ end: totemEnd, down: totemOrphan });
defClass(1, { skill: totem, pose: ['raise', 'raise', 'raise'] });
defSpeed((pl) => 1 + totemMs(pl));
// Arena durability appended to the three totem tooltips (general totem rules are in the passive).
const totemTip = (c) => {
  if (!ARENA.on) {
    return '';
  }
  return tl('skill.arena_totem_health', [totemHits(c, 0)]);
};
// Empowered version of a totem (Totemic fury passive), c = its level block; the hit count only matters in the arena.
const furyTip = (c, text) => {
  let arenaText = '';
  if (ARENA.on) {
    arenaText = tl('skill.empowered_totem_arena', [totemHits(c, 1)]);
  }
  return tl('skill.empowered_totem', [text, arenaText]);
};
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(1, {
  tips: ({ TOTEMS, D, f, apx }) => [
    [
      tl('skill.fire_totem'),
      tl('skill.lasts_s_fires_a_projectile_every', [
        f(TOTEMS.fire.dur),
        rt(TOTEMS.fire.every),
        f(TOTEMS.fire.range),
        nr(D(TOTEMS.fire.damage, TOTEMS.fire.ap)),
        apTxt(TOTEMS.fire.ap),
        totemTip(TOTEMS.fire) +
          furyTip(
            TOTEMS.fire,
            tl('skill.empowered_fire', [
              f(TOTEMS.fire.empowered.novaRadius),
              nr(D(TOTEMS.fire.empowered.novaDamage, TOTEMS.fire.empowered.apNova)),
              apTxt(TOTEMS.fire.empowered.apNova),
              nr(100 * TOTEMS.fire.empowered.slow),
              rt(TOTEMS.fire.empowered.slowDur),
              nr(100 * TOTEMS.fire.empowered.damage),
              nr(fireTotemDmg(TOTEMS.fire, 1)),
              nr(100 * TOTEMS.fire.empowered.speed),
              dec(fireTotemRate(TOTEMS.fire, 1)),
            ])
          ),
      ]),
    ],
    [
      tl('skill.healing_totem'),
      tl('skill.lasts_s_heals_of_max_health', [
        rt(TOTEMS.healer.dur),
        f(100 * TOTEMS.healer.heal),
        apx(TOTEMS.healer.apHeal),
        f(TOTEMS.healer.radius),
        totemTip(TOTEMS.healer) +
          furyTip(
            TOTEMS.healer,
            tl('skill.empowered_healer', [
              f(healTotemNova(TOTEMS.healer.empowered)),
              supportTxt(TOTEMS.healer.empowered.apNova, 's1'),
              f(TOTEMS.healer.empowered.novaRadius),
              nr(100 * TOTEMS.healer.empowered.boost),
            ])
          ),
      ]),
    ],
    [
      tl('skill.stone_claw_totem'),
      tl('skill.lasts_s_each_ally_in_radius', [
        rt(TOTEMS.stone.dur),
        f(TOTEMS.stone.radius),
        f(TOTEMS.stone.shield + supportAdd(TOTEMS.stone.apShield, 's2')),
        supportTxt(TOTEMS.stone.apShield, 's2'),
        totemTip(TOTEMS.stone) +
          furyTip(
            TOTEMS.stone,
            tl('skill.empowered_stone', [
              f(TOTEMS.stone.empowered.novaRadius),
              rt(TOTEMS.stone.empowered.stun),
              nr(D(TOTEMS.stone.empowered.damage, TOTEMS.stone.empowered.ap)),
              apTxt(TOTEMS.stone.empowered.ap),
            ])
          ),
      ]),
    ],
  ],
});
defClass(1, { weaponName: 'levelup.shaman_mace' });
defClass(1, { animSet: 'shield' }); // weapon family of the animation clips
defClass(1, {
  // Gear strapped to the off forearm of figure options o: the shield, placed by GEAR_MOUNTS.shaman_shield.
  forearmGear: (o) => {
    if (!o.shaman) {
      return [];
    }
    return [{ mount: 'shaman_shield', model: shamanShield(), scale: SHAMAN_SHIELD_SCALE }];
  },
});
// Damage type (armor or magic resist) and scaling stat of each damage source.
defClass(1, { damageStyle: SHAMAN_DAMAGE });
// Share of pl's basic damage on enemy orcs returned as mana; 0 for other classes.
defDamage({ basicMana: (pl) => (pl.w === 1 ? TOTEMS.basic.manaFromDamage : 0) });
// Extra sentence of the basic attack tooltip; returns the translated text.
defClass(1, { basicExtra: () => tl('skill.shaman_basic_mana', [dec(100 * TOTEMS.basic.manaFromDamage)]) });

// Aim preview of the totem skills: placement ring = usual reach, or nova radius (gold) if the next totem is empowered.
function totemAimSpec(skillIndex) {
  const stats = nv(totemBlock(skillIndex), skillIndex);
  const nextIsEmpowered = totemNext(LP);
  let radius = skillIndex ? stats.radius : stats.range;
  if (nextIsEmpowered) {
    radius = stats.empowered.novaRadius;
  }
  return {
    def: TOTEMS.place.def,
    max: TOTEMS.place.max,
    r: radius,
    c: nextIsEmpowered ? TOTEM_EM.gold : TOTC[skillIndex],
  };
}

defClass(1, {
  mesh: 9,
  look: { shaman: 1 },
  aim: totemAimSpec,
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while active.
defClass(1, {
  passive: {
    ic: '🗿',
    n: tl('passive.totemic_fury'),
    d: () => {
      const c = TOTEMS.passive;
      return tl('passive.every_nth_totem_comes_out_empowered', [
        c.every,
        dec(100 * c.speed),
        c.maxStacks,
        dec(100 * c.speed * c.maxStacks),
        c.speedDur,
        totemNext(P)
          ? tl('passive.the_next_totem_is_empowered')
          : tl('passive.empowered_in_totems', [c.every - (P.tfN | 0)]),
        dec(100 * totemMs(P)),
        tl('passive.totem_rules', [dec(TOTEMS.deathDelay), ARENA.on ? tl('passive.arena_totem_rules') : '']),
      ]);
    },
    st: (p) =>
      p.tfS > 0 || p.tfN > 0
        ? {
            v: (totemNext(p) ? '⚡' : '') + (p.tfS > 0 ? '×' + p.tfS : ''),
            f: ((p.tfN | 0) + 1) / TOTEMS.passive.every,
          }
        : null,
  },
});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(9, (L, s, f1) => {
  if (P.w == 1 && P.tfS > 0) {
    const c = TOTEMS.passive,
      v = dec(100 * totemMs(P));
    L.push({
      id: 'tf',
      ic: '🗿',
      n: tl('buff.totemic_fury', [P.tfS]),
      v: '+' + v + '%',
      t: null,
      c: '#ffd860',
      tip: tl('buff.totemic_fury_movement_speed_per_totem', [P.tfS, c.maxStacks, v, dec(100 * c.speed), c.speedDur]),
    });
  }
  if (P.inHeal) {
    const t = P.inHeal,
      c = t.c || nv(TOTEMS.healer, 1, t.ow || P),
      rate = healTotemRate(c, t.em, P, t.ow || P);
    L.push({
      id: 'th',
      ic: '💚',
      n: tl('skill.healing_totem') + (t.em ? ' ⚡' : ''),
      v: '+' + f1(rate) + '/s',
      t: t.life,
      T: t.life_total,
      c: '#4cd964',
      tip: tl('buff.healing_totem_you_heal_health_per', [f1(rate), nr((rate * t.life) / TS), s(t.life)]),
    });
  }
  if (P.inStone) {
    const t = P.inStone,
      c = t.c || nv(TOTEMS.stone, 2, t.ow || P),
      rate = ((c.shield + supportAdd(c.apShield, 's2', t.ow || P)) * TS) / (t.life_total || c.dur * TS);
    L.push({
      id: 'ts',
      ic: '🪨',
      n: tl('buff.stone_claw'),
      v: '+' + f1(rate) + '/s',
      t: t.life,
      T: t.life_total,
      c: '#9aa0a8',
      tip: tl('buff.stone_claw_totem_you_gain_shield', [f1(rate), nr((rate * t.life) / TS), s(t.life)]),
    });
  }
});
