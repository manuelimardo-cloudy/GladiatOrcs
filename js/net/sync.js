// Host builds 20 Hz snapshots; guests apply and interpolate them without simulating.
// Wire format: see the field comments in buildSnap.
const SYNC_HZ = 20, // snapshots per second
  INTERP_MS = 100, // guest interpolation delay, ms
  STC = ['play', 'rest', 'shop', 'over']; // state names, by snapshot index
let snapSeq = 0,
  snapT = 0;
const GSK = new Map(), // guest views by network id: skeletons
  GM = new Map(), // monsters
  GS = { q: 0, wave: 0 }, // last applied snapshot state
  GPR = new Map(), // projectiles
  GTO = new Map(), // totems
  GZN = new Map(), // ground zones
  GGD = new Map(); // coins
// Cosmetic events queued by the host, flushed with each snapshot. emit(kind,args,slot?): slot targets one
// guest.
const EVQ = [];
let evLocal = 0,
  PID = 0;
function emit(k, a, to) {
  if (evLocal) {
    return;
  }
  if (NET.role == 'host' && EVQ.length < 80) {
    EVQ.push([k, a, to == null ? -1 : to]);
  }
  if (REC.on && NET.role != 'guest' && REC.ev.length < 160 && (to == null || (LP && to == LP.slot))) {
    REC.ev.push([k, a]);
  }
}
function localOnly(fn) {
  evLocal++;
  try {
    fn();
  } finally {
    evLocal--;
  }
}
// Localized specs (lk, js/core/update.js) travel as-is so each guest translates them. Guests wait for the
// host to restart; replays drop the "tap to..." line.
const LK_GUEST = { 'msg.tap_to_continue': 'msg.waiting_for_host' },
  LK_REPLAY = { 'msg.tap_to_continue': '', 'msg.tap_to_retry': '', 'msg.tap_to_play_again': '' };
(() => {
  const v = (p) => [r2(p.x), r2(p.y || 0), r2(p.z)];
  const _ring = ring;
  ring = (x, z, r, c) => {
    _ring(x, z, r, c);
    emit('ring', [r2(x), r2(z), r2(r), c]);
  };
  const _burst = burst;
  burst = (p, c, n) => {
    _burst(p, c, n);
    emit('burst', [...v(p), c, n == null ? 7 : n]);
  };
  const _pop = pop;
  pop = (p, t, c, k, concealedOwner = concealedAt(p)) => {
    _pop(p, t, c, k, concealedOwner);
    emit('pop', [...v(p), lkOk(t) ? t : String(t).slice(0, 24), c, k, concealedOwner]);
  };
  const _slash = slash;
  slash = (w) => {
    _slash(w);
    emit('slash', [w.arc, w.rng, P.id]);
  };
  const _msg = showMsg;
  showMsg = (h, ms, big) => {
    _msg(h, ms, big);
    emit('msg', [h, ms, big ? 1 : 0]);
  };
  for (const k of Object.keys(SFX)) {
    const f = SFX[k];
    if (typeof f != 'function') {
      continue;
    }
    const pers = k == 'hurt' || k == 'lvl' || k == 'lvlUp';
    SFX[k] = (...a) => {
      f(...a);
      emit('sfx', [k, ...a.filter((x) => typeof x == 'number')], pers ? P.slot : null);
    };
  }
})();
const safeH = (h) =>
  String(h)
    .slice(0, 400)
    .split(/(<br>|<small>|<\/small>)/)
    .map((t, i) => (i % 2 ? t : t.replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')))
    .join('');
const okCol = (c) => typeof c == 'string' && /^#[0-9a-f]{3,6}$/i.test(c);
function evPlay(ev) {
  if (!Array.isArray(ev) || typeof ev[0] != 'string' || !Array.isArray(ev[1])) {
    return;
  }
  const k = ev[0],
    a = ev[1],
    nums = (n) => a.length >= n && a.slice(0, n).every(fin);
  switch (k) {
    case 'ring':
      if (nums(4)) {
        ring(a[0], a[1], a[2], a[3]);
      }
      break;
    case 'burst':
      if (nums(5)) {
        burst(V(a[0], a[1], a[2]), a[3], Math.min(30, a[4]));
      }
      break;
    case 'pop':
      if (nums(3) && (typeof a[3] == 'string' || lkOk(a[3])) && okCol(a[4])) {
        const kind = a[5] === 'crit' || a[5] === 'dot' ? a[5] : '';
        const concealedOwner = Number.isInteger(a[6]) ? a[6] : -1;
        pop(V(a[0], a[1], a[2]), a[3], a[4], kind, concealedOwner);
      }
      break;
    case 'hit':
      if (nums(8)) {
        playHit(hitBody(a[0]), ...a.slice(1, 8));
      }
      break;
    case 'slash':
      if (nums(3)) {
        const pl = PL[a[2]];
        if (pl) {
          withP(pl, () => slash({ arc: a[0], rng: a[1] }));
        }
      }
      break;
    case 'sfx':
      if (typeof a[0] == 'string' && typeof SFX[a[0]] == 'function') {
        SFX[a[0]](...a.slice(1).filter(fin));
      }
      break;
    // Plain strings: texts from older code/replays (their Spanish "tap to..." line is stripped); specs are
    // translated here.
    case 'msg':
      if (typeof a[0] == 'string') {
        showMsg(
          REPLAY.on ? safeH(a[0]).replace(/(<br>)?Toca para [^<]*/g, '') : safeH(a[0]),
          fin(a[1]) ? a[1] : 0,
          a[2] === 1
        );
      } else if (lkOk(a[0])) {
        showMsg(lkTxt(a[0], 1, REPLAY.on ? LK_REPLAY : LK_GUEST), fin(a[1]) ? a[1] : 0, a[2] === 1);
      }
      break;
    case 'kill':
      if (nums(2)) {
        killShow(a[0], a[1]);
      }
      break;
    case 'rjb':
      if (nums(3)) {
        const pl = PL[a[2]];
        if (pl) {
          rjBolt(V(a[0], 0, a[1]), pl);
        }
      }
      break;
    case 'ifx':
      if (typeof a[0] == 'string' && Object.hasOwn(IFXK, a[0]) && a.slice(1, 5).every(fin)) {
        IFXK[a[0]](a[1], a[2], a[3], a[4]);
      }
      break;
    case 'rjs':
      if (nums(1)) {
        const pl = PL[a[0]];
        if (pl) {
          rjSpiral(pl);
        }
      }
      break;
    case 'fls':
      if (nums(6)) {
        FLS.push({ m: lInd(V(a[0], 0, a[1]), a[2], a[3], a[4], a[5], 0.8), t: 0 });
      }
      break;
    case 'burn':
      if (nums(4)) {
        burnFx(a[0], a[1], Math.min(20, a[2]), Math.min(20, a[3]));
      }
      break;
    case 'smoke':
      if (nums(4)) {
        smokeFx(a[0], a[1], Math.min(20, a[2]), Math.min(20, a[3]));
      }
      break;
    case 'vx':
      if (
        typeof a[0] == 'string' &&
        Object.prototype.hasOwnProperty.call(VX, a[0]) &&
        a.slice(1).every((v) => fin(v) && Math.abs(v) < 400)
      ) {
        VX[a[0]](...a.slice(1, 8));
      }
      break;
    case 'roots':
      if (Array.isArray(a[0]) && fin(a[1])) {
        for (const id of a[0].slice(0, 80)) {
          if (fin(id)) {
            rootEnemy(id > 0 ? GM.get(id) : rootTarget(id), Math.min(a[1], 30), a[2] === 1 ? 'bone' : undefined);
          }
        }
      }
      break;
    case 'kb':
      if (nums(5)) {
        kbFx(a[0], a[1], a[2], a[3], Math.min(1, a[4]));
      }
      break;
    case 'slam':
      if (nums(4)) {
        slamFx(a[0], a[1], a[2], a[3]);
      }
      break;
    case 'rd':
      if (nums(3) && a[0] < 0) {
        const o = GSK.get(-a[0]);
        if (o) {
          GSK.delete(-a[0]);
          skelCorpse(o.g, V(a[1], 0, a[2]));
        }
      } else if (nums(3)) {
        const e = GM.get(a[0]);
        if (e && !e.dead) {
          e.dead = 1;
          GM.delete(a[0]);
          setFlash(e, false);
          ragdoll(e, V(a[1], 0, a[2]));
          removeEnemy(e, true);
        }
      }
      break;
  }
}
// Body named by a 'hit' event: a monster id, a skeleton's -nid, or 0 for none.
const hitBody = (id) => (id > 0 ? GM.get(id) || null : id < 0 && GSK.has(-id) ? GSK.get(-id).g.userData.view : null);
const r2 = (v) => Math.round(v * 100) / 100,
  fin = (v) => typeof v == 'number' && isFinite(v);

function beginOnline(roster, mode = 0, win = 3, map = 0) {
  if (typeof lobbyClose == 'function') {
    lobbyClose();
  }
  for (const o of GPR.values()) {
    S.remove(o.m);
  }
  for (const o of GTO.values()) {
    kill(o.g);
  }
  for (const o of GZN.values()) {
    kill(o.m);
  }
  for (const o of GSK.values()) {
    skelKill(o.g);
  }
  GSK.clear();
  GM.clear();
  GPR.clear();
  GTO.clear();
  GZN.clear();
  GGD.clear();
  GS.q = 0;
  GS.wave = 0;
  GS.hostPaused = false;
  NET.started = true;
  $('pm').classList.add('h');
  $('up').classList.add('h');
  $('up').classList.remove('np');
  ARENA.on = mode > 0;
  ARENA.mode = mode;
  ARENA.WIN = win;
  ARENA.map = mode > 0 && map == 1 ? 1 : 0;
  reset(
    0,
    roster.map((r) => ({
      slot: r.slot,
      w: r.w,
      fem: r.fem,
      name: r.name,
      bot: r.bot,
      team: r.team | 0,
      local: !r.bot && r.slot == NET.slot,
    }))
  );
  paused = false;
  camF.copy(LP.p);
  dirty = true;
}

addEventListener('beforeunload', (e) => {
  if (NET.role == 'host' && ONLINE() && NET.conns.size) {
    e.preventDefault();
    e.returnValue = '';
  }
});
function syncHost() {
  const now = performance.now();
  if (now - snapT < 1000 / SYNC_HZ) {
    return;
  }
  snapT = now;
  const m = buildSnap();
  recSnap(m);
  for (const pl of PL) {
    if (pl.slot && pl.lastIn && now - pl.lastIn > 1000) {
      pl.inp.mv.set(0, 0, 0);
      pl.inp.atk = false;
    }
  }
  syncSend(m);
}
// Shared part of a snapshot (no per-guest fields). Also used by the replay recorder in solo.
function buildSnap(fullData = false) {
  const m = {
    t: 'snap', // message type
    q: ++snapSeq, // sequence number
    w: wave, // wave
    s: Math.max(0, STC.indexOf(state)), // state index in STC
    k: kills, // kills
    p: PL.map((p) => // players
      [
        p.id, // player id
        r2(p.p.x), // x
        r2(p.p.z), // z
        r2(p.g.rotation.y), // rotation
        Math.round(p.hp), // hp
        p.max, // max hp
        Math.round(Math.max(0, p.sw, p.rgSw || 0) * 100), // swing x100
        (p.down ? 1 : 0) | // flags: 1 down, 2 dash, 4 spin, 8 charge, 16-32 cast kind, 64 gone, 128 reviving, 256-1024 item flags, 2048 bow draw
          (p.gone ? 64 : 0) |
          (p.dash > 0 ? 2 : 0) |
          (p.spin > 0 ? 4 : 0) |
          (chargePose(p) ? 8 : 0) |
          (p.rvT > 0 && !p.down ? 128 : 0) |
          itemFlags(p) |
          castFlags(p),
        // revive % or cast %
        p.down ? Math.round(Math.min(1, p.revK || 0) * 100) : p.cast ? Math.round(Math.max(0, p.cast.t) * 100) : 0,
        // claws stab charge x100
        p.chg ? Math.round(Math.min(1, p.chg.t / (nv(CLAWS.stab, 2, p).charge * TS)) * 100) : 0,
      ].concat(
        gearMask(p), // gear mask
        r2(p.gcR || 0), // gear param (gcR)
        p.skinOn ? 1 : 0, // stoneskin on
        buffBits(p), // FXB buff bits
        Math.round(lungeW(p) * 100), // lunge weight x100
        p.clOn ? 1 : 0, // illusion clone on
        r2(p.clx || 0), // clone x
        r2(p.clz || 0), // clone z
        r2(p.clr || 0), // clone rotation
        p.nvT > 0 ? 1 : 0, // illusion nova active
        p.pvpE && p.pvpE.starT > 0 ? p.pvpE.starN : 0, // illusion star stacks on this player
        p.pvpE ? enemyBits(p.pvpE) >> 10 : 0, // warlock status code (enemy bits >> 10)
        wlkStateOf(p), // warlock state
        windSnap(p), // windblade state
        p.pvpE && p.pvpE.nm ? p.pvpE.nm.n : 0, // necro mark count
        druidStacks(p), // druid passive stacks
        // druid passive time left x100
        druidStacks(p) ? Math.round(Math.min(1, p.dpT / (DRUID.passive.dur * TS)) * 100) : 0,
        druidPower(p), // druid power stacks
        // druid power time left x100
        druidPower(p) ? Math.round(Math.min(1, p.bnT / (DRUID.passive.dur * TS)) * 100) : 0,
        animBits(p), // animation bits: 1 hit flinch, emote index << 1 (PL_EMOTES)
        p.cast && p.cast.d > 0 ? Math.round(p.cast.d * 100) : 0, // cast duration x100
        spearStacks(p), // spear stacks
        p.soul ? Math.ceil(p.soul.hp) : 0, // soul twin hp
        p.boneSh > 0 ? Math.ceil(p.boneSh) : 0, // bone shield
        p.potSh > 0 ? Math.ceil(p.potSh) : 0, // potion shield
        p.pvpE && p.pvpE.stun > 0 ? 1 : 0, // stunned
        bardSnap(p), // bard state
        p.brSh > 0 ? Math.ceil(p.brSh) : 0, // bard shield
        priestSnap(p), // priest state
        p.prSh > 0 ? Math.ceil(p.prSh) : 0, // priest shield
        p.mudN | 0, // mud count
        p.mudSh > 0 ? Math.ceil(p.mudSh) : 0, // mud shield
        r2(p.mudRing || 0), // mud charge ring radius
        p.mudRolling ? 1 : 0, // mud rolling
        r2(p.mudCn || 0), // mud tide cone range
        ...PLAYER_SYNC.map((field) => field.write(p)) // class-registered fields (defPlayerSync)
      )
    ),
    e: E.filter((e) => !e.pvp && !e.dead).map((e) => [
      e.id, // monster id
      e.ti, // type index (TY)
      r2(e.g.position.x), // x
      r2(e.g.position.z), // z
      r2(e.g.rotation.y), // rotation
      Math.round(e.hp), // hp
      Math.round(e.max), // max hp
      Math.round(Math.max(0, e.sw) * 100), // swing x100
      r2(e.g.position.y), // y
      telOf(e), // attack telegraph [kind,x,z,progress] or 0
      enemyBits(e), // status bit mask
      e.dz > 0 || e.stun > 0 ? 1 : 0, // stunned
      e.nm ? e.nm.n : 0, // necro mark count
      ...ENEMY_SYNC.map((field) => field.write(e)), // class-registered fields (defEnemySync)
    ]),
    r: [
      ...PA.map((a) => prj(a, a.k || (a.pen ? 2 : 1))),
      ...NHK.map((a) => prj(a, 16)),
      ...FB.map((a) => prj(a, a.nat ? 5 : 4)),
      ...AW.map((a) => prj(a, a.r ? 18 : a.k ? 7 : a.dart ? 19 : 6)),
      ...FBL.map((a) => prj(a, a.big ? 9 : 8)),
      ...PTL.map((a) => prj(a, 10 + a.k)),
      ...IBL.map((a) => prj(a, a.wave ? 20 : 14)),
      ...DKN.map((a) => prj(a, 17)),
      ...ISS.map((a) => prj(a, 21)),
      ...BRB.map((a) => prj(a, a.k)),
      ...WBS.map((a) => prj(a, a.k)),
      ...WBK.map((a) => prj(a, 26)),
      ...WBG.map((a) => prj(a, 26)),
      ...BDW.map((a) => prj(a, a.k)),
      ...PRB.map((a) => prj(a, a.k)),
      ...PRH.map((a) => prj(a, a.k)),
    ],
    sk: NSK.map((s) => [
      s.nid, // skeleton id
      r2(s.g.position.x), // x
      r2(s.g.position.y), // y
      r2(s.g.position.z), // z
      r2(s.g.rotation.y), // rotation
      Math.round(Math.max(0, s.sw) * 100), // swing x100
      s.oi, // owner index
      Math.round(s.hp), // hp
      s.g.userData.view.fl > 0 ? 1 : 0, // hit flash
    ]),
    to: TO.map((t) => [
      t.nid || (t.nid = ++PID), // totem id
      t.k, // totem kind
      r2(t.x), // x
      r2(t.z), // z
      r2(t.r), // radius
      r2(Math.max(0, t.life)), // life left
      r2(t.life_total), // total life
      PL.indexOf(t.ow), // owner index
      r2(Math.max(0, t.hp / t.hpm)), // hp fraction
      t.em ? 1 : 0, // empowered
    ]),
    z: ZN.map((z) => [
      z.nid || (z.nid = ++PID), // zone id
      r2(z.x), // x
      r2(z.z), // z
      r2(z.r / BOW.rain.radius), // radius / arrow rain radius
      r2(Math.max(0, z.t)), // time left
      r2(z.dur), // duration
    ]),
    g: GD.slice(0, 200).map((c) => [c.nid, r2(c.position.x), r2(c.position.z)]), // coins [id,x,z]
    sh: Math.round(shopT), // shop time left
    rd: RDY, // ready flags
  };
  if (ARENA.on) {
    m.ar = [ARENA.round, ...ARENA.score]; // arena round, scores
    m.az = Math.round((ARENA.pickLeft || 0) * 10) / 10; // arena pick time left
  }
  if (fullData || snapSeq % 5 == 0) {
    m.tb = PL.map((p) => [
      p.id, // player id
      p.lvl, // level
      Math.round(p.xp), // xp
      p.nx, // xp to next level
      Math.round(p.mp), // mana
      p.mmp, // max mana
      p.kills || 0, // kills
      Math.round(p.dd || 0), // damage dealt
      p.downs || 0, // downs
      p.gold || 0, // gold
      Math.round(p.sh || 0), // shield
      inv(p).join(','), // items
      (p.up || []).join(''), // skill levels
    ]);
  }
  return m;
}
// Private HUD data of the players matching the filter, as [id, data] pairs.
const hudBlocks = (filter) => PL.filter(filter).map((o) => [o.id, meBlock(o)]);
// Host: one full snapshot for a viewer who just joined, so it renders even while the match is paused.
function syncWelcome(conn) {
  const al = hudBlocks((o) => !o.gone);
  netSend(conn, { ...buildSnap(true), al, ev: [] });
}
function syncSend(m) {
  // Downed guests and spectators also get the players' private HUD data (10 Hz) to follow them.
  const al = snapSeq % 2 ? undefined : hudBlocks((o) => !o.gone);
  for (const c of NET.conns.values()) {
    const dc = c.dataChannel;
    if (dc && dc.bufferedAmount > 65536) {
      continue;
    }
    const pl = PL.find((o) => o.slot == c._slot),
      ev = EVQ.filter((x) => x[2] < 0 || x[2] == c._slot).map((x) => [x[0], x[1]]);
    if (pl) {
      netSend(c, { ...m, me: meBlock(pl), al: pl.down ? al : undefined, ev });
    } else {
      netSend(c, { ...m, al, ev });
    }
  }
  EVQ.length = 0;
}
const CASTK = ['raise', 'drink', 'shout']; // cast kind, by index in the flags (1-3 in bits 4-5)
const CAST_DRAW_FLAG = 2048; // bow draw has its own bit: 4 << 4 would be 64, the 'gone' flag
// Flag bits of the cast pose of player pl (see the flags comment in buildSnap).
function castFlags(pl) {
  if (!pl.cast) {
    return 0;
  }
  if (pl.cast.k == 'draw') {
    return CAST_DRAW_FLAG;
  }
  return (1 + CASTK.indexOf(pl.cast.k)) << 4;
}
// Cast kind encoded in flags f, or undefined when there is no cast.
function castKindOfFlags(f) {
  if (f & CAST_DRAW_FLAG) {
    return 'draw';
  }
  return CASTK[((f >> 4) & 3) - 1];
}
const PL_EMOTES = [null, 'victory', 'taunt']; // emote, by index in the animation bits
// Animation bits of a player for guests: 1 while flinching from a hit, plus the emote index << 1.
function animBits(pl) {
  const hitBit = pl.hit > 0 ? 1 : 0;
  const emoteIndex = Math.max(0, PL_EMOTES.indexOf(pl.emote || null));
  return hitBit | (emoteIndex << 1);
}
// projectile: [kind,id,x,y,z,rotation]
const prj = (a, k) => [
  k,
  a.nid || (a.nid = ++PID),
  r2(a.m.position.x),
  r2(a.m.position.y),
  r2(a.m.position.z),
  r2(a.m.rotation.y),
];
function telOf(e) {
  const k = (w) => r2(1 - Math.max(0, w));
  if (e.t.slime && e.ls == 1) {
    return [1, r2(e.lx), r2(e.lz), k(e.lt / (NPC_ABILITIES.slimeJump.charge * TS))];
  }
  if (e.t.mino && e.ws) {
    return [6, r2(e.ax), r2(e.az), e.ws == 2 ? 1 : Math.min(0.99, k(e.wt / e.wm))];
  }
  if (e.ws == 1 && e.wm) {
    const q = k(e.wt / e.wm);
    if (e.t.bomb) {
      return [2, r2(e.ind ? e.ind.position.x : e.g.position.x), r2(e.ind ? e.ind.position.z : e.g.position.z), q];
    }
    if (e.t.spec) {
      return [3, r2(e.tx), r2(e.tz), q];
    }
    if (e.t.scorp) {
      return [4, r2(e.ax), r2(e.az), q];
    }
    if (e.t.shade) {
      return [5, r2(e.ax), r2(e.az), q];
    }
  }
  return 0;
}
// fields of the private HUD block (meBlock), in order
const ME_N = [
    'hp',
    'max',
    'mp',
    'mmp',
    'sh',
    'st',
    'sm',
    'stt',
    'pend',
    'lvl',
    'xp',
    'nx',
    'dmg',
    'ap',
    'atk',
    'dc',
    'berserk',
    'tempDmg',
    'tempDmgT',
    'ls',
    'lsr',
    'stR',
    'msB',
    'skillDmg',
    'dmgReduce',
    'killHeal',
    'gold',
    'dstT',
    'dstH',
    'armor',
    'mr',
    'crit',
    'as',
    'hpR',
    'mpR',
    'mpBase',
    'chrg',
    'unt',
    'trT',
    'trD',
    'warT',
    'warD',
    'warL',
    'potSh',
    'potMs',
    'ffOn',
    'emb',
    'lzS',
    'lzT',
    'rupT',
    'maceT',
    'brkT',
    'hmS',
    'cube',
    'bone',
    'boneSh',
    'stl',
    'stlH',
    'stlHr',
    'mnT',
    'mnR',
    'ambAtk',
    'ambSk',
    'mvB',
    'noStl',
    'mkT',
    'mkDmg',
    'nvT',
    'nvSw',
    'fearT',
    'wbN',
    'wbBT',
    'wbC',
    'wbT',
    'wbR',
    'wbDef',
    'wbB',
    'wbsT',
    'wbsK',
    'wbsD',
    'wbsDK',
    'dpS',
    'dpT',
    'bnS',
    'bnT',
    'tfN',
    'tfS',
    'brSong',
    'brC',
    'brT',
    'brPS',
    'brPT',
    'brDance',
    'brDanceT',
    'brSpdT',
    'brSpdK',
    'brBoostT',
    'brBoostK',
    'brResT',
    'brResK',
    'brCalmT',
    'brCalmK',
    'brRedT',
    'brRedK',
    'brMpK',
    'brPassT',
    'brSh',
    'brShT',
    'brHotT',
    'brHotL',
    'brA',
    'brAT',
    'brAK',
    'brVulD',
    'brVulK',
    'mudN',
    'mudSh',
    'mudShT',
    'mudShD',
    'prSh',
    'prShT',
    'prShEmp',
    'prRegT',
    'prRegHp',
    'prRegMp',
    'prCN',
    'prCK',
    'prCT',
    'prMp',
    'prSilD',
    'prEmpN',
    'prEmpT',
  ],
  ME_A = ['cd', 'cmx', 'CDM', 'up'];
function meBlock(pl) {
  const o = {};
  for (const k of ME_N) {
    o[k] = r2(pl[k] || 0);
  }
  for (const k of ME_A) {
    o[k] = (pl[k] || []).map(r2);
  }
  o.sr = pl.shopReady ? 1 : 0;
  o.us = pl.sold && pl.sold.length ? pl.sold[pl.sold.length - 1] : 0;
  o.items = pl.items ? pl.items.slice() : [];
  o.rj = (pl.rjs || []).map((r) => [r.per, r.n, r.iv, r.t]);
  o.hl = pl.inHeal ? [r2(pl.inHeal.life), r2(pl.inHeal.life_total || 0), pl.inHeal.em ? 1 : 0] : 0;
  o.sn = pl.inStone ? [r2(pl.inStone.life), r2(pl.inStone.life_total || 0)] : 0;
  o.ch = pl.chg ? 1 + pl.chg.slot : 0;
  const s = pl.skin;
  o.ss = s ? [r2(s.hp), r2(s.max), r2(s.t), r2(s.dur)] : 0;
  const u = pl.soul;
  o.al = u ? [r2(u.hp), r2(u.max), r2(u.t), r2(u.dur)] : 0;
  o.icd = { ...pl.icd };
  o.db = readDebuffs(pl);
  o.rg2 = (pl.regs || []).map((r) => [r.id, r2(r.t), r.hp, r.mp]);
  return o;
}

const RL = {};
function rl(slot, kind, rate, burst) {
  const k = slot + kind,
    now = performance.now(),
    b = RL[k] || (RL[k] = { t: burst, at: now });
  b.t = Math.min(burst, b.t + ((now - b.at) * rate) / 1000);
  b.at = now;
  if (b.t < 1) {
    return false;
  }
  b.t--;
  return true;
}
const okPt = (a) =>
  Array.isArray(a) && a.length == 2 && fin(a[0]) && fin(a[1]) && Math.abs(a[0]) < 300 && Math.abs(a[1]) < 300;
function hostRecv(slot, m) {
  const pl = PL.find((o) => o.slot == slot);
  if (!pl || pl.bot || pl.gone || !NET.started) {
    return;
  }
  if (m.t == 'in') {
    if (!rl(slot, 'in', 40, 10) || !okPt(m.mv)) {
      return;
    }
    let x = m.mv[0],
      z = m.mv[1];
    const l = Math.hypot(x, z);
    if (l > 1) {
      x /= l;
      z /= l;
    }
    pl.inp.mv.set(x, 0, z);
    pl.inp.atk = m.atk == 1;
    if (okPt(m.a)) {
      pl.cur.set(m.a[0], 0, m.a[1]);
    }
    pl.lastIn = performance.now();
    return;
  }
  if (m.t != 'cmd' || !rl(slot, 'cmd', 30, 20)) {
    return;
  }
  const aim = okPt(m.a) ? V(m.a[0], 0, m.a[1]) : null;
  if (aim) {
    pl.cur.copy(aim);
  }
  switch (m.c) {
    case 'attack':
      command(pl, 'attack', { aim });
      break;
    case 'skill':
      if (Number.isInteger(m.i) && m.i >= 0 && m.i < 3) {
        command(pl, 'skill', { i: m.i, btn: m.b == 1 });
      }
      break;
    case 'release':
      command(pl, 'release', { btn: m.b == 1, i: Number.isInteger(m.i) && m.i >= 0 && m.i < 3 ? m.i : null });
      break;
    case 'dash':
      command(pl, 'dash', {
        dir: okPt(m.d) && Math.hypot(m.d[0], m.d[1]) > 0.01 ? V(m.d[0], 0, m.d[1]).normalize() : null,
      });
      break;
    case 'buy': {
      const it = typeof m.id == 'string' ? ITEM_BY_ID[m.id] : null;
      if (it && state == 'shop' && MKT_POS.some((q) => Math.hypot(pl.p.x - MX - q.x, pl.p.z - q.z) < 4)) {
        command(pl, 'buy', it);
      }
      break;
    }
    case 'lvl':
      if (Number.isInteger(m.i)) {
        command(pl, 'lvl', m.i);
      }
      break;
    case 'sell':
      if (Number.isInteger(m.i) && m.i >= 0 && m.i < INV_MAX) {
        command(pl, 'sell', m.i);
      }
      break;
    case 'undo':
      if (state == 'shop') {
        command(pl, 'undo');
      }
      break;
    case 'move':
      if ([m.i, m.j].every((v) => Number.isInteger(v) && v >= 0 && v < INV_MAX)) {
        command(pl, 'move', { a: m.i, b: m.j });
      }
      break;
    case 'ready':
      if (state == 'shop') {
        command(pl, 'ready');
      }
      break;
    case 'taunt':
      command(pl, 'taunt');
      break;
    case 'use':
      if (Number.isInteger(m.i) && m.i >= 0 && m.i < INV_MAX) {
        command(pl, 'use', { i: m.i, aim });
      }
      break;
  }
}

let inT = 0,
  inLast = '',
  atkT = 0;
function sendInput() {
  tcTick();
  const now = performance.now();
  if (now - inT < 33 || !NET.conn || isSpectator()) {
    return;
  }
  const k = moveDir(),
    a = [r2(CUR.x), r2(CUR.z)],
    atk = (down && ptype == 'mouse') || TOUCH_IN.atk ? 1 : 0,
    key = r2(k.x) + ',' + r2(k.z) + ',' + atk + ',' + a;
  if (key == inLast && now - inT < 250) {
    return;
  }
  inT = now;
  inLast = key;
  netSend(NET.conn, { t: 'in', mv: [r2(k.x), r2(k.z)], a, atk });
}
function guestCmd(type, d) {
  const m = { t: 'cmd', c: type },
    a = [r2(CUR.x), r2(CUR.z)];
  if (type == 'attack') {
    const now = performance.now();
    if (now - atkT < 100) {
      return;
    }
    atkT = now;
    m.a = d && d.aim ? [r2(d.aim.x), r2(d.aim.z)] : a;
  } else if (type == 'skill') {
    m.i = d.i;
    m.b = d.btn ? 1 : 0;
    m.a = a;
  } else if (type == 'release') {
    if (!LP.chgOn) {
      return;
    }
    m.b = d && d.btn ? 1 : 0;
    if (d && d.i != null) {
      m.i = d.i;
    }
  } else if (type == 'buy') {
    m.id = d.id;
  } else if (type == 'lvl') {
    m.i = d;
  } else if (type == 'sell') {
    m.i = d;
  } else if (type == 'move') {
    m.i = d.a;
    m.j = d.b;
  } else if (type == 'use') {
    m.i = d.i;
    m.a = a;
  } else if (type == 'ready' || type == 'undo' || type == 'taunt') {
  } else if (type == 'dash') {
    if (d && d.dir) {
      m.d = [r2(d.dir.x), r2(d.dir.z)];
    }
  } else {
    return;
  }
  netSend(NET.conn, m);
}

// Replays drive the guest renderer off their own clock (frame time while applying, playback time while
// drawing).
const gNow = () => (REPLAY.on ? REPLAY.now : performance.now());
const addSmp = (o, x, z, ry) => {
  (o.smp || (o.smp = [])).push({ t: gNow(), x, z, ry });
  if (o.smp.length > 6) {
    o.smp.shift();
  }
};
function applySnap(m) {
  if (!Number.isInteger(m.q) || m.q <= GS.q || !Array.isArray(m.p) || !Array.isArray(m.e)) {
    return;
  }
  GS.q = m.q;
  if (fin(m.k)) {
    kills = m.k;
  }
  const st = STC[m.s];
  if (st && st != state) {
    const was = state;
    state = st;
    dirty = true;
    if (st == 'over') {
      overT = T;
    }
    if (st == 'shop') {
      $('shopbar').classList.remove('h');
      nearVendor = vDismiss = -1;
    } else if (was == 'shop') {
      exitMarket();
    }
    GS.cam = 1;
  }
  if (fin(m.sh)) {
    shopT = m.sh;
  }
  if (Array.isArray(m.rd) && m.rd.every(fin)) {
    RDY = m.rd;
  }
  if (Number.isInteger(m.w)) {
    wave = m.w;
  }
  if (Array.isArray(m.ar) && m.ar.length == NET_SLOTS + 1 && m.ar.every(Number.isInteger)) {
    ARENA.round = m.ar[0];
    ARENA.score = m.ar.slice(1);
  }
  if (fin(m.az)) {
    ARENA.pickLeft = Math.max(0, Math.min(m.az, ARENA_SETTINGS.pickTime));
  }
  if (m.me) {
    applyMe(m.me);
  }
  if (Array.isArray(m.al)) {
    for (const a of m.al.slice(0, 8)) {
      if (!Array.isArray(a) || !a[1] || typeof a[1] != 'object') {
        continue;
      }
      const pl = PL.find((o) => o.id == a[0]);
      if (pl && pl !== LP) {
        applyPl(pl, a[1]);
      }
    }
  }
  if (Array.isArray(m.tb)) {
    for (const a of m.tb.slice(0, 8)) {
      if (!Array.isArray(a) || a.length < 12 || !a.slice(0, 11).every(fin)) {
        continue;
      }
      const pl = PL.find((o) => o.id == a[0]);
      if (!pl) {
        continue;
      }
      pl.kills = a[6];
      pl.dd = a[7];
      pl.downs = a[8];
      if (pl !== LP) {
        [pl.lvl, pl.xp, pl.nx, pl.mp, pl.mmp] = a.slice(1, 6);
        pl.gold = a[9];
        pl.sh = a[10];
        if (typeof a[12] == 'string' && a[12].length == 3) {
          pl.up = [...a[12]].map(Number);
        }
        if (typeof a[11] == 'string') {
          pl.items = a[11]
            ? a[11]
                .split(',')
                .filter((id) => ITEM_BY_ID[id])
                .slice(0, INV_MAX)
            : [];
        }
      }
    }
  }
  for (const a of m.p) {
    if (!Array.isArray(a) || a.length < 10 || !a.every(fin)) {
      continue;
    }
    const pl = PL.find((o) => o.id == a[0]);
    if (!pl) {
      continue;
    }
    addSmp(pl, a[1], a[2], a[3]);
    pl.hp = a[4];
    pl.max = a[5] || pl.max;
    pl.sw = a[6] / 100;
    pl.fl = a[7];
    if (pl !== LP) {
      pl.chgOn = !!(a[7] & 8);
    }
    pl.castT = a[8] / 100;
    pl.revK = pl.fl & 1 ? a[8] / 100 : 0;
    pl.chgK = a[9] / 100;
    if (Number.isInteger(a[10]) && a[10] >= 0) {
      pl.gm = a[10];
    }
    pl.gcR = a[11] || 0;
    pl.skinOn = a[12] == 1;
    pl.fxb = a[13] | 0;
    pl.lgW = (a[14] | 0) / 100;
    pl.clOn = a[15] == 1 ? 1 : 0;
    pl.clx = a[16] || 0;
    pl.clz = a[17] || 0;
    pl.clr = a[18] || 0;
    pl.nvOn = a[19] == 1 ? 1 : 0;
    pl.starFx = a[20] | 0;
    pl.wlkE = a[21] | 0;
    pl.wlkSt = a[22] | 0;
    pl.wbSt = a[23] | 0;
    pl.necroN = a[24] | 0;
    pl.dpK = a[25] | 0;
    pl.dpF = (a[26] | 0) / 100;
    pl.bnK = a[27] | 0;
    pl.bnF = (a[28] | 0) / 100;
    const hitBitBefore = (pl.animBits | 0) & 1;
    pl.animBits = a[29] | 0;
    if (pl.animBits & 1 && !hitBitBefore) {
      pl.hitFx = 0.15; // the flinch starts; gUpd() lets it decay like the host's P.hit
    }
    pl.castD = (a[30] | 0) / 100;
    pl.lzK = a[31] | 0;
    pl.stunFx = a[35] | 0;
    pl.brSt = a[36] | 0;
    pl.prSt = a[38] | 0;
    if (pl !== LP) {
      pl.mudN = a[40] | 0;
      pl.mudSh = a[41] || 0;
    }
    pl.mudRing = a[42] || 0;
    pl.mudRolling = a[43] | 0;
    pl.mudCn = a[44] || 0;
    const FIRST_REGISTERED_FIELD = 45; // index of the first defPlayerSync field
    PLAYER_SYNC.forEach((field, fieldIndex) => {
      field.read(pl, a[FIRST_REGISTERED_FIELD + fieldIndex] || 0);
    });
    if (pl !== LP) {
      pl.prSh = a[39] || 0;
      pl.prCN = (pl.prSt >> 9) & 7;
      pl.prCT = pl.prCN ? PRIEST.passive.dur * TS : 0;
    }
    if (pl !== LP) {
      pl.brSh = a[37] || 0;
      pl.brSong = pl.brSt & 1024 ? 1 : 0;
      pl.brPS = bardSnapStacks(pl.brSt);
      pl.brPT = pl.brPS ? BARD.passive.dur * TS : 0;
    }
    if (pl !== LP) {
      pl.soul = a[32] > 0 ? { hp: a[32] } : null;
      pl.boneSh = a[33] || 0;
      pl.potSh = a[34] || 0;
    }
  }
  if (Array.isArray(m.ev)) {
    for (const ev of m.ev.slice(0, 120)) {
      try {
        evPlay(ev);
      } catch (e) {}
    }
  }
  const seen = new Set();
  for (const a of m.e) {
    if (!Array.isArray(a) || a.length < 10 || !a.slice(0, 9).every(fin) || !TY[a[1]]) {
      continue;
    }
    let e = GM.get(a[0]);
    if (!e) {
      e = { ...enemyView(a[1], a[2], a[3]), id: a[0], ti: a[1], dead: 0, sw: 0, ph: rnd(0, 6), ls: 0 };
      GM.set(a[0], e);
      E.push(e);
    }
    addSmp(e, a[2], a[3], a[4]);
    e.hp = a[5];
    e.max = a[6] || 1;
    e.sw = a[7] / 100;
    e.y = a[8];
    e.vst = a[10] | 0;
    e.tel = Array.isArray(a[9]) && a[9].length == 4 && a[9].every(fin) ? a[9] : 0;
    e.dz = a[11] === 1 ? 1 : 0;
    e.nmN = a[12] | 0;
    const FIRST_REGISTERED_ENEMY_FIELD = 13; // index of the first defEnemySync field
    ENEMY_SYNC.forEach((field, fieldIndex) => {
      field.read(e, a[FIRST_REGISTERED_ENEMY_FIELD + fieldIndex] || 0);
    });
    seen.add(a[0]);
  }
  for (const [id, e] of GM) {
    if (!seen.has(id)) {
      GM.delete(id);
      e.dead = 1;
      removeEnemy(e);
    }
  }
  E = E.filter((e) => !e.dead);
  syncList(
    GPR,
    m.r,
    6,
    (a) => {
      const k = a[0],
        x = a[2],
        y = a[3],
        z = a[4],
        mk = [
          null,
          () => B(0.08, 0.08, 0.9, 0xe8d8a8, x, y, z),
          () => mesh(geo('Box', 0.16, 0.16, 1.5), 0, x, y, z, M(0x7fe8ff, 0x2a8aaa)),
          null,
          () => mesh(geo('Icosahedron', 0.275, 0), 0, x, y, z, M(0xff7a2a, 0xff4400)),
          () => mesh(geo('Icosahedron', 0.42, 0), 0, x, y, z, M(0x40e060, 0x20a030)),
          () => arrowMesh(x, y, z),
          () => stingMesh(x, y, z),
          () => fireMesh(0, x, y, z),
          () => fireMesh(1, x, y, z),
          ...[0, 1, 2, 3].map((j) => () => potionMesh(j, x, y, z)),
          () => iceMesh(x, y, z),
          () => boneBolt(x, y, z),
          () => hookMesh(x, y, z),
          () => knifeMesh(x, y, z),
          () => shadeOrbMesh(x, y, z),
          () => dartMesh(x, y, z),
          () => waveMesh(x, y, z),
          () => starMesh(x, y, z),
          () => bloodMesh(x, y, z, 0),
          () => bloodMesh(x, y, z, 1),
          () => windCutMesh(x, y, z, 0),
          () => windCutMesh(x, y, z, 1),
          () => windCloneFig(x, z, 0),
          ...[27, 28, 29].map((j) => () => bardWaveMesh(j, x, y, z)),
          ...[30, 31, 32].map((j) => () => priestMesh(j, x, y, z)),
        ][k];
      if (!mk) {
        return null;
      }
      const o = mk();
      S.add(o);
      return { m: o, k };
    },
    (o, a) => {
      addSmp(o, a[2], a[4], a[5]);
      if (a[0] >= 10) {
        o.m.position.y = a[3];
      }
    },
    (o) => S.remove(o.m),
    1
  );
  syncList(
    GSK,
    m.sk,
    7,
    (a) => ({ g: skelFig(a[6], a[0]) }),
    (o, a) => {
      addSmp(o, a[1], a[3], a[4]);
      o.y = a[2];
      o.sw = a[5] / 100;
      o.hp = a[7];
      if (a[8] === 1) {
        o.g.userData.view.fl = 0.1;
      }
    },
    (o) => skelKill(o.g),
    0
  );
  syncList(
    GTO,
    m.to,
    7,
    (a) => {
      const k = a[1];
      if (!(k >= 0 && k < 3)) {
        return null;
      }
      const em = a[9] ? 1 : 0,
        g = totemFig(k, a[4], a[2], a[3], a[7], em);
      return { k, em, g, top: g.getObjectByName('top'), x: a[2], r: a[4] };
    },
    (o, a) => {
      o.life = a[5];
      o.hpk = a[8];
    },
    (o) => kill(o.g),
    0
  );
  syncList(
    GZN,
    m.z,
    6,
    (a) => ({
      m: rainMark(a[1], a[2], a[3] || 1),
      x: a[1],
      z: a[2],
      r: BOW.rain.radius * (a[3] || 1),
      dur: a[5] || 1,
      sp: 0,
    }),
    () => {},
    (o) => kill(o.m),
    0
  );
  syncList(
    GGD,
    m.g,
    3,
    (a) => {
      const c = drop(V(a[1], 0, a[2]));
      return GD[GD.length - 1];
    },
    (c, a) => {
      c.tx = a[1];
      c.tz = a[2];
    },
    (c) => {
      S.remove(c);
      const i = GD.indexOf(c);
      if (i >= 0) {
        GD.splice(i, 1);
      }
    },
    0
  );
}
function syncList(map, list, len, mk, upd, del, smp) {
  if (!Array.isArray(list)) {
    return;
  }
  const seen = new Set();
  for (const a of list.slice(0, 300)) {
    if (!Array.isArray(a) || a.length < len || !a.every(fin)) {
      continue;
    }
    const id = smp ? a[1] : a[0];
    seen.add(id);
    let o = map.get(id);
    if (!o) {
      o = mk(a);
      if (!o) {
        continue;
      }
      map.set(id, o);
      if (map === GGD) {
        o.nid = id;
      }
    }
    upd(o, a);
  }
  for (const [id, o] of map) {
    if (!seen.has(id)) {
      map.delete(id);
      del(o);
    }
  }
}
function applyMe(o) {
  if (!o || typeof o != 'object' || !LP) {
    return;
  }
  const had = inv(LP).join();
  applyPl(LP, o);
  CDM = LP.CDM;
  {
    const u = o.us,
      top = LP.sold && LP.sold[LP.sold.length - 1];
    const ok = u && typeof u.id == 'string' && ITEM_BY_ID[u.id] && fin(u.g);
    if (ok ? !top || top.id != u.id || top.g != u.g : top) {
      LP.sold = ok ? [{ id: u.id, g: u.g, i: 0 }] : null;
      undoBtn();
    }
  }
  if (inv(LP).join() != had) {
    renderInv();
  }
  goldHud();
  const sg = LP.gold + '|' + LP.items.join();
  if (LP._sg !== sg) {
    LP._sg = sg;
    refreshVendor();
  }
}
// Copies a meBlock onto any player (yourself or a spectated teammate).
function applyPl(pl, o) {
  for (const k of ME_N) {
    if (fin(o[k])) {
      pl[k] = o[k];
    }
  }
  for (const k of ME_A) {
    if (Array.isArray(o[k]) && o[k].every(fin)) {
      pl[k] = o[k];
    }
  }
  if (Array.isArray(o.items) && o.items.every((x) => typeof x == 'string')) {
    pl.items = o.items;
  }
  pl.rjs = Array.isArray(o.rj)
    ? o.rj.filter((r) => Array.isArray(r) && r.every(fin)).map((r) => ({ per: r[0], n: r[1], iv: r[2], t: r[3] }))
    : [];
  pl.inHeal = Array.isArray(o.hl) ? { life: o.hl[0], life_total: o.hl[1], em: o.hl[2] } : null;
  pl.inStone = Array.isArray(o.sn) ? { life: o.sn[0], life_total: o.sn[1] } : null;
  pl.chgOn = o.ch > 0;
  pl.chgSlot = o.ch - 1;
  pl.skin = Array.isArray(o.ss) && o.ss.every(fin) ? { hp: o.ss[0], max: o.ss[1], t: o.ss[2], dur: o.ss[3] } : null;
  pl.soul = Array.isArray(o.al) && o.al.every(fin) ? { hp: o.al[0], max: o.al[1], t: o.al[2], dur: o.al[3] } : null;
  pl.icd = {};
  if (o.icd && typeof o.icd == 'object') {
    for (const k in o.icd) {
      if (ITEM_BY_ID[k] && fin(o.icd[k])) {
        pl.icd[k] = o.icd[k];
      }
    }
  }
  pl.regs = Array.isArray(o.rg2)
    ? o.rg2
        .filter((r) => Array.isArray(r) && ITEM_BY_ID[r[0]] && r.slice(1).every(fin))
        .map((r) => ({ id: r[0], t: r[1], hp: r[2], mp: r[3] }))
    : [];
  pl.shopReady = o.sr == 1;
  const isDebuffRow = (row) => Array.isArray(row) && typeof row[0] == 'string' && row.slice(1).every(fin);
  pl.debuffs = Array.isArray(o.db) ? o.db.filter(isDebuffRow) : [];
}
function onHostPause(on) {
  GS.hostPaused = !!on;
  const pm = $('pm');
  if (on) {
    $('pmt').textContent = on == 2 ? tl('net.host_left_tab') : tl('net.host_paused');
    $('pmb').innerHTML = MUSIC.btn();
    pm.classList.remove('h');
  } else {
    pm.classList.add('h');
  }
}
function smpAt(o, rt) {
  const a = o.smp;
  if (!a || !a.length) {
    return null;
  }
  if (rt <= a[0].t) {
    return a[0];
  }
  const l = a[a.length - 1];
  if (rt >= l.t) {
    return l;
  }
  for (let i = a.length - 1; i > 0; i--) {
    const s0 = a[i - 1],
      s1 = a[i];
    if (rt >= s0.t) {
      if (Math.hypot(s1.x - s0.x, s1.z - s0.z) > 6) {
        return s0;
      }
      const k = (rt - s0.t) / (s1.t - s0.t || 1);
      let d = s1.ry - s0.ry;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      return { x: s0.x + (s1.x - s0.x) * k, z: s0.z + (s1.z - s0.z) * k, ry: s0.ry + d * k };
    }
  }
  return l;
}
function gUpd(dt) {
  const rt = gNow() - (REPLAY.on ? 150 : INTERP_MS);
  for (const pl of PL) {
    const sm = smpAt(pl, rt);
    if (!sm) {
      continue;
    }
    const p = pl.p,
      dj = Math.hypot(sm.x - p.x, sm.z - p.z),
      mov = dj > 0.004;
    if (pl === LP && dj > 8) {
      GS.cam = 1;
    }
    p.x = sm.x;
    p.z = sm.z;
    pl.g.rotation.y = sm.ry;
    const f = pl.fl | 0;
    if (f & 64) {
      pl.gone = true;
      pl.g.visible = false;
      pl.bar.visible = false;
      if (pl.nt) {
        pl.nt.style.display = 'none';
      }
      continue;
    }
    withP(pl, () => {
      if (f & 1) {
        if (!pl.down) {
          pl.down = true;
          pDeath();
        }
        downAnim(dt);
      } else {
        if (pl.down) {
          pl.down = false;
          unDown();
        }
        const ck = castKindOfFlags(f);
        pl.hitFx = Math.max(0, (pl.hitFx || 0) - dt);
        animOrc(pl.g, mov, poseSwing(pl, pl.sw), {
          ...orcCC(pl),
          ...classAnimFlags(pl),
          rev: !!(f & 128) && !mov,
          dash: f & 2 ? 1 : 0,
          spin: f & 4 ? 1 : 0,
          wind: pl.lgW,
          cast: ck && pl.castT > 0 ? { k: ck, t: pl.castT, d: pl.castD || 0.38 } : null,
          hit: pl.hitFx || 0,
          emote: PL_EMOTES[pl.animBits >> 1] || null,
          chgOn: !!(f & 8),
          chg: pl.chgK || 0,
        });
      }
      pbar(dt);
    });
  }
  for (const e of E) {
    const sm = smpAt(e, rt);
    if (!sm) {
      continue;
    }
    const p = e.g.position,
      mov = Math.hypot(sm.x - p.x, sm.z - p.z) > 0.004;
    p.x = sm.x;
    p.z = sm.z;
    p.y = e.y || 0;
    e.g.rotation.y = sm.ry;
    e.fl = (e.fl || 0) - dt;
    setFlash(e, e.fl > 0);
    hitSquash(e);
    const vis = enemyVis(e, p);
    if (vis) {
      anim(e.g, mov, e.sw, e.dz > 0 || e.stun > 0 ? { dz: 1, ph: e.ph } : null);
      monAnim(e, mov);
    }
    telUpd(e);
    rageTick(e, dt);
    enemyBar(e, p, vis);
  }
  for (const o of GPR.values()) {
    const sm = smpAt(o, rt);
    if (sm) {
      o.m.position.x = sm.x;
      o.m.position.z = sm.z;
      o.m.rotation.y = sm.ry;
    }
  }
  for (const o of GSK.values()) {
    const sm = smpAt(o, rt);
    if (!sm) {
      continue;
    }
    const p = o.g.position,
      mov = Math.hypot(sm.x - p.x, sm.z - p.z) > 0.004;
    p.set(sm.x, o.y || 0, sm.z);
    o.g.rotation.y = sm.ry;
    anim(o.g, mov, o.sw);
    skelBar(o.g, o.hp);
    skelFxTick(o.g, dt);
  }
  for (const o of GTO.values()) {
    totemAnim(o);
    totemBar(o.g, o.hpk);
    if (o.k == 0 && Math.random() < dt * 3) {
      burst(V(o.g.position.x, 0.25, o.g.position.z), 0xff7a2a, 1);
    }
  }
  for (const z of GZN.values()) {
    z.sp += (dt * 150) / z.dur;
    while (z.sp >= 1) {
      z.sp--;
      const a = rnd(0, PI * 2),
        r = z.r * Math.sqrt(Math.random());
      RAIN.add(particle(z.x + Math.cos(a) * r, 9, z.z + Math.sin(a) * r, 0xfff0c0, { vy: -24 }));
    }
  }
  for (const c of GD) {
    c.rotation.y += dt * 4;
    c.position.y = 0.4 + Math.sin(T * 3 + c.ph) * 0.1;
    if (c.tx != null) {
      const k = Math.min(1, dt * 10);
      c.position.x += (c.tx - c.position.x) * k;
      c.position.z += (c.tz - c.position.z) * k;
    }
  }
  gearTick(dt);
  guardFx();
  lungeFx();
  lanceFx();
  slTick(dt);
  flsTick(dt);
  rdTick(dt);
  rootTick(dt);
  dzTick(dt);
  rjTick(dt);
  classFxTick(dt);
  SPARKS.tick(dt);
  if (state == 'shop') {
    marketUI();
  }
  if (GS.cam && LP) {
    GS.cam = 0;
    camF.copy(LP.p);
  }
  sendInput();
  view(dt);
  hud();
}
function telEnd(e) {
  if (e.ind) {
    kill(e.ind);
    e.ind = null;
  }
  const b = e.g.userData.body;
  e.telT = 0;
  if (!b) {
    return;
  }
  b.scale.setScalar(e.t.slime ? 1 : 1);
  if (e.t.slime) {
    b.scale.set(1.15, 0.8, 1.15);
  }
  if (b.material && b.material.transparent) {
    b.material.opacity = e.t.spec ? 0.7 : 0.9;
  }
  if (e.g.userData.fuse) {
    e.g.userData.fuse.material.color.setHex(0xffa040);
  }
}
function telUpd(e) {
  const tel = e.tel,
    b = e.g.userData.body;
  if (!tel) {
    if (e.telT) {
      telEnd(e);
    } else if (e.t.slime && b) {
      if (e.y > 0.2) {
        b.scale.set(0.95, 1.1, 0.95);
      } else {
        b.scale.set(1.15, 0.8 + Math.sin(T * 5 + e.ph) * 0.05, 1.15);
      }
    }
    return;
  }
  const ty = tel[0],
    k = tel[3];
  if (e.telT != ty) {
    if (e.telT) {
      telEnd(e);
    }
    e.telT = ty;
    e.ind =
      ty == 1
        ? marker(tel[1], tel[2], NPC_ABILITIES.slimeJump.radius, 0.5, 0xff3b2f, 0.8, 0.25)
        : ty == 2
          ? gInd(tel[1], tel[2], NPC_ABILITIES.bombExplosion.radius, 0xff6a10)
          : ty == 3
            ? gInd(tel[1], tel[2], NPC_ABILITIES.ghostTeleport.radius, 0xa080ff)
            : ty == 5
              ? shadeInd(e.g.position, tel[1], tel[2])
              : ty == 6
                ? minoInd(e.g.position, tel[1], tel[2])
                : lInd(e.g.position, tel[1], tel[2], NPC_ABILITIES.scorpionStinger.range);
    if (ty < 4) {
      e.ind.children[0].scale.setScalar(0.05);
    }
  }
  if (ty < 4) {
    e.ind.children[0].scale.setScalar(Math.max(0.05, k));
  } else {
    e.ind.children[0].material.opacity = 0.15 + 0.45 * k;
  }
  if (!b) {
    return;
  }
  if (ty == 1) {
    b.scale.set(1.15 + 0.3 * k, 0.8 - 0.35 * k, 1.15 + 0.3 * k);
  } else if (ty == 2) {
    b.scale.setScalar(1 + k * 0.35 + Math.sin(T * 40) * 0.06);
    if (e.g.userData.fuse) {
      e.g.userData.fuse.material.color.setHex(Math.sin(T * 30) > 0 ? 0xffffff : 0xff2200);
    }
  } else if (ty == 3 && b.material) {
    b.material.opacity = 0.7 - 0.6 * k;
  }
}
