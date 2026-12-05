// Match replays. Every client records the snapshot stream it builds (solo/host) or receives (guest) at 10 Hz
// and plays it back through the guest renderer (applySnap + gUpd): no simulation, no extra renderer. File
// (.orcrep): "ORCR" + repeated [u32 LE length][gzip segment]. Decompressed, the segments are lines: a JSON
// header, then one "tMs|snapshotJSON" line per frame. Segments (~30 s) are compressed while playing, so RAM
// holds compressed bytes.
const REPLAY_VER = 1, // file format version
  REC_MS = 100, // ms between recorded frames
  REC_SEG = 300, // frames per gzip segment
  REC_MAX_MS = 90 * 60e3, // max recording length, ms
  REC_MAX_B = 60e6; // max compressed bytes
const REC = {
  on: false, // recording
  pending: false, // waiting for the match to start
  me: null, // recorder's player info
  ev: [], // events carried over from skipped snapshots
  tb: null, // last scoreboard block carried over
  lines: [], // uncompressed lines of the open segment
  segs: [], // gzip segments
  bytes: 0, // compressed bytes so far
  chain: Promise.resolve(), // serializes segment compression
  t: 0, // recording clock, ms
  last: 0, // performance.now() of the last frame
  overT: 0, // when the match ended (recording stops 3 s later)
  frames: 0, // frames recorded
  date: 0, // match start time
};
const REPLAY = {
  on: false, // replay playing
  now: 0, // time of the applied frame, ms
  clock: 0, // playback clock, ms
  i: 0, // next frame to apply
  ts: null, // frame timestamps
  lines: null, // frame lines (JSON)
  hd: null, // file header
  dur: 0, // total length, ms
  spd: 1, // playback speed
  pause: false, // paused
  fol: null, // player the camera follows
  marks: [], // wave / round marks for the timeline
  amb: false, // main-menu showcase playback
  cz: 1, // camera zoom (showcase)
};
const recOk = typeof CompressionStream == 'function' && typeof DecompressionStream == 'function';
const gzBytes = (t) =>
  new Response(new Blob([t]).stream().pipeThrough(new CompressionStream('gzip')))
    .arrayBuffer()
    .then((b) => new Uint8Array(b));
const gunzText = (u) => new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).text();

// ---------- Recorder ----------
function recFlush() {
  if (!REC.lines.length) {
    return REC.chain;
  }
  const txt = REC.lines.join('\n') + '\n',
    segs = REC.segs;
  REC.lines = [];
  REC.chain = REC.chain
    .then(() => gzBytes(txt))
    .then((u) => {
      segs.push(u);
      if (segs === REC.segs) {
        REC.bytes += u.length;
      }
    })
    .catch((e) => console.warn('replay', e));
  return REC.chain;
}
function recStart() {
  // Viewers have no player of their own to record from.
  if (isSpectator()) {
    REC.pending = false;
    return;
  }
  Object.assign(REC, {
    on: true,
    pending: false,
    ev: [],
    tb: null,
    lines: [],
    segs: [],
    bytes: 0,
    chain: Promise.resolve(),
    t: 0,
    last: performance.now(),
    overT: 0,
    frames: 0,
    date: Date.now(),
    me: { name: (LP && LP.name) || '', w: LP ? LP.w | 0 : 0 },
  });
  REC.lines.push(
    JSON.stringify({
      rv: REPLAY_VER, // replay format version
      nv: NET_VER, // net protocol version
      mode: ARENA.on ? ARENA.mode : 0, // 0 co-op, else arena mode
      win: ARENA.WIN, // rounds to win
      map: ARENA.map | 0, // map index
      rec: LP ? LP.slot : 0, // recorder's slot
      date: REC.date, // match start time
      // players
      roster: PL.map((p) => ({
        slot: p.slot, // slot
        w: p.w, // class (weapon index)
        fem: p.fem ? 1 : 0, // female
        name: p.name || '', // name
        bot: p.bot ? 1 : 0, // is a bot
        team: p.team | 0, // team
      })),
    })
  );
}
function recStop() {
  if (!REC.on) {
    return;
  }
  REC.on = false;
  recFlush();
  rsSave();
}
// Called with every snapshot built or received; keeps one per REC_MS and carries events/scoreboard of skipped
// ones.
function recSnap(m) {
  if (REPLAY.on) {
    return;
  }
  if (REC.pending && state != 'menu') {
    recStart();
  }
  if (!REC.on) {
    return;
  }
  const now = performance.now(),
    gap = now - REC.last;
  if (m.tb) {
    REC.tb = m.tb;
  }
  if (NET.role == 'guest' && Array.isArray(m.ev)) {
    for (const e of m.ev) {
      if (REC.ev.length < 160) {
        REC.ev.push(e);
      }
    }
  }
  if (gap < REC_MS - 8) {
    return;
  }
  REC.last = now;
  REC.t += gap > 400 ? REC_MS : gap; // pauses and hidden tabs don't leave dead time in the replay
  const f = { ...m, ev: REC.ev };
  REC.ev = [];
  if (REC.tb) {
    f.tb = REC.tb;
    REC.tb = null;
  }
  if (NET.role != 'guest' && LP) {
    f.me = meBlock(LP);
    if (PL.length > 1 && REC.frames % 2 == 0) {
      f.al = PL.filter((o) => o !== LP).map((o) => [o.id, meBlock(o)]);
    }
  }
  REC.lines.push(Math.round(REC.t) + '|' + JSON.stringify(f));
  REC.frames++;
  if (REC.lines.length >= REC_SEG) {
    recFlush();
  }
  if (state == 'over') {
    if (!REC.overT) {
      REC.overT = now;
    } else if (now - REC.overT > 3000) {
      recStop();
    }
  }
  if (REC.t > REC_MAX_MS || REC.bytes > REC_MAX_B) {
    recStop();
    localOnly(() => showMsg(tl('replay.limit_reached'), 2500));
  }
}
// Solo has no network snapshots: build one only when the recorder wants a frame.
function recSolo() {
  if (REPLAY.on || !(REC.on || REC.pending) || (REC.on && performance.now() - REC.last < REC_MS - 8)) {
    return;
  }
  recSnap(buildSnap());
}
// File name: "{orc name}-DD-MM-YYYY-HH-MM.orcrep" (match start time).
function rpFileName(name, date) {
  const d = new Date(date || Date.now()),
    p = (n) => String(n).padStart(2, '0'),
    n =
      String(name || '')
        .trim()
        .replace(/[\\/:*?"<>|\s]+/g, '_') || tl('replay.default_name').toLowerCase();
  return `${n}-${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}-${p(d.getHours())}-${p(d.getMinutes())}.orcrep`;
}
function rpSaveBlob(b, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
{
  const _r = reset;
  reset = function (w, ros) {
    _r(w, ros);
    if (REPLAY.on) {
      return;
    }
    recStop();
    REC.frames = 0;
    REC.segs = [];
    REC.lines = [];
    REC.pending = recOk;
  };
}
{
  const _m = showMenu;
  showMenu = function (k) {
    REC.pending = false;
    recStop();
    _m(k);
    rpMenuSync();
  };
}

// ---------- Player ----------
// Reads an .orcrep (File / Blob) into {hd, lines, ts}; throws on a bad file.
async function rpParse(file) {
  const buf = new Uint8Array(await file.arrayBuffer());
  if (String.fromCharCode(...buf.subarray(0, 4)) != 'ORCR') {
    throw Error('bad format');
  }
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let o = 4,
    txt = '';
  while (o + 4 <= buf.length) {
    const n = dv.getUint32(o, true);
    o += 4;
    if (o + n > buf.length) {
      break;
    }
    txt += await gunzText(buf.subarray(o, o + n));
    o += n;
  }
  const L = txt.split('\n').filter(Boolean),
    hd = JSON.parse(L.shift()),
    ts = new Float64Array(L.length);
  for (let i = 0; i < L.length; i++) {
    ts[i] = parseInt(L[i], 10);
  }
  if (!L.length || !Array.isArray(hd.roster) || !hd.roster.length) {
    throw Error('empty');
  }
  return { hd, lines: L, ts };
}
async function replayLoad(file) {
  if (!recOk) {
    return alert(tl('replay.unsupported'));
  }
  let hd, lines, ts;
  try {
    ({ hd, lines, ts } = await rpParse(file));
  } catch (e) {
    console.warn('replay', e);
    alert(tl('replay.open_error'));
    return;
  }
  if ((hd.rv !== REPLAY_VER || hd.nv !== NET_VER) && !confirm(tl('replay.version_mismatch'))) {
    return;
  }
  REPLAY.blob = file;
  replayStart(hd, lines, ts);
}
// Wave / round marks for the timeline (top-level "w" is the 3rd key of every snapshot; "ar" starts with the
// round).
function rpMarks(lines, ts, arena) {
  const out = [];
  let last = -1;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    let v;
    if (arena) {
      const k = l.indexOf('"ar":[');
      if (k < 0) {
        continue;
      }
      v = parseInt(l.slice(k + 6), 10);
    } else {
      const r = /"w":(\d+)/.exec(l.slice(0, 60));
      if (!r) {
        continue;
      }
      v = +r[1];
    }
    if (v !== last && v > 0) {
      out.push({ t: ts[i], l: tl(arena ? 'replay.round_mark' : 'replay.wave_mark', [v]) });
    }
    last = v;
  }
  return out;
}
function replayStart(hd, lines, ts) {
  if (REPLAY.amb) {
    ambStop();
  }
  recStop();
  REC.pending = false;
  Object.assign(REPLAY, {
    on: true,
    hd,
    lines,
    ts,
    i: 0,
    clock: ts[0],
    now: ts[0],
    dur: ts[ts.length - 1],
    spd: 1,
    pause: false,
    fol: null,
    marks: rpMarks(lines, ts, (hd.mode | 0) > 0),
  });
  NET.role = 'guest';
  NET.slot = hd.rec | 0;
  NET.conn = null;
  $('main').classList.add('h');
  $('menu').classList.add('h');
  $('msg').style.opacity = 0;
  beginOnline(
    hd.roster.map((r) => ({
      slot: r.slot | 0,
      w: r.w | 0,
      fem: !!r.fem,
      name: String(r.name || '').slice(0, 16),
      bot: r.bot ? 1 : 0,
      team: r.team | 0,
    })),
    hd.mode | 0,
    hd.win || 3,
    hd.map | 0
  );
  REPLAY.fol = LP;
  document.body.classList.add('rp');
  rpBuildBar();
  rpSync(true);
}
function rpApply(i, ev) {
  const l = REPLAY.lines[i],
    k = l.indexOf('|');
  let m;
  try {
    m = JSON.parse(l.slice(k + 1));
  } catch (e) {
    return;
  }
  if (!ev) {
    delete m.ev;
  }
  REPLAY.now = REPLAY.ts[i];
  applySnap(m);
}
// Called from step() instead of gUpd while a replay is on. gdt: game dt; rdt: real seconds.
function replayTick(gdt, rdt) {
  const RP = REPLAY;
  if (!RP.pause) {
    RP.clock += rdt * 1000 * RP.spd;
    if (RP.clock >= RP.dur) {
      RP.clock = RP.dur;
      RP.pause = true;
    }
  }
  while (RP.i < RP.lines.length && RP.ts[RP.i] <= RP.clock) {
    rpApply(RP.i++, true);
  }
  RP.now = RP.clock;
  gUpd(RP.pause ? 0 : gdt * RP.spd);
  rpSync();
}
// Removes everything the snapshots built so a seek can rebuild the world from the target frame.
function rpClear() {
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
  for (const e of GM.values()) {
    e.dead = 1;
    removeEnemy(e);
  }
  E = E.filter((e) => !e.dead);
  for (const c of GGD.values()) {
    S.remove(c);
    const i = GD.indexOf(c);
    if (i >= 0) {
      GD.splice(i, 1);
    }
  }
  GSK.clear();
  GM.clear();
  GPR.clear();
  GTO.clear();
  GZN.clear();
  GGD.clear();
  GS.q = 0;
  for (const pl of PL) {
    pl.smp = null;
  }
  try {
    vfxClear();
    wipe(FX, (f) => f.m);
    wipe(RD, (r) => r.g);
    wipe(FLS, (f) => f.m);
    wipe(ROOTS, (r) => r.g);
    BITS.clear();
    RAIN.clear();
    SPARKS.clear();
  } catch (e) {}
}
// Seek: rebuild from the frames of the second before t (so the 2 Hz scoreboard/HUD data are in), without
// replaying events.
function rpSeek(t) {
  const RP = REPLAY,
    ts = RP.ts;
  t = Math.max(ts[0], Math.min(RP.dur, t));
  rpClear();
  let lo = 0,
    hi = ts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ts[mid] <= t) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  let a = lo;
  while (a > 0 && ts[a - 1] >= t - 1100) {
    a--;
  }
  for (let i = a; i <= lo; i++) {
    rpApply(i, false);
  }
  RP.i = lo + 1;
  RP.clock = RP.now = t;
  rpSync(true);
}
function rpToggle() {
  const RP = REPLAY;
  if (RP.pause && RP.clock >= RP.dur) {
    rpSeek(RP.ts[0]);
  }
  RP.pause = !RP.pause;
  rpSync(true);
}
function rpCycle() {
  const al = PL.filter((o) => !o.gone);
  if (!al.length) {
    return;
  }
  REPLAY.fol = al[(al.indexOf(REPLAY.fol) + 1) % al.length];
  rpSync(true);
}
function replayExit() {
  if (!REPLAY.on) {
    return;
  }
  rpClear();
  REPLAY.on = false;
  REPLAY.lines = REPLAY.ts = null;
  SPEC = null;
  R.domElement.style.filter = '';
  DVG.style.opacity = 0;
  document.body.classList.remove('rp');
  if (rpBar) {
    rpBar.hidden = true;
  }
  showMenu();
}
// Camera and HUD follow REPLAY.fol (reuses the spectator: viewPl() returns SPEC).
{
  const _cf = camFocus;
  camFocus = function () {
    if (!REPLAY.on) {
      return _cf();
    }
    if (REPLAY.amb) {
      return ambFocus();
    }
    let f = REPLAY.fol;
    if (!f || !PL.includes(f)) {
      f = REPLAY.fol = LP;
    }
    SPEC = f === LP ? null : f;
    SPL.style.display = 'none';
    R.domElement.style.filter = f.down ? 'grayscale(.6) brightness(.85)' : '';
    DVG.style.opacity = f.down ? 0.35 : 0;
    return f.p;
  };
}
{
  const _p = pause;
  pause = function () {
    if (REPLAY.on) {
      return REPLAY.amb || rpToggle();
    }
    _p();
  };
}
addEventListener(
  'keydown',
  (e) => {
    if (!REPLAY.on || REPLAY.amb || e.target.tagName == 'INPUT') {
      return;
    }
    const k = e.key.toLowerCase();
    if (k == 'tab' || k == 'm') {
      return;
    }
    e.stopImmediatePropagation();
    e.preventDefault();
    if (k == ' ' || k == 'p' || k == 'escape') {
      rpToggle();
    } else if (k == 'arrowright') {
      rpSeek(REPLAY.clock + 5000);
    } else if (k == 'arrowleft') {
      rpSeek(REPLAY.clock - 5000);
    } else if (k == 'c') {
      rpCycle();
    }
  },
  true
);
addEventListener(
  'pointerdown',
  (e) => {
    if (REPLAY.on && !REPLAY.amb && e.target === R.domElement) {
      e.stopImmediatePropagation();
      rpCycle();
    }
  },
  true
);

// ---------- UI ----------
let rpBar = null,
  rpDrag = false,
  rpLast = 0;
const rpFmt = (ms) => {
  const s = Math.max(0, (ms / 1000) | 0);
  return ((s / 60) | 0) + ':' + String(s % 60).padStart(2, '0');
};
const rpEsc = (s) => String(s).replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
function rpBuildBar() {
  if (!rpBar) {
    rpBar = document.createElement('div');
    rpBar.id = 'rpbar';
    document.body.appendChild(rpBar);
    rpBar.innerHTML =
      '<button data-r="play"></button><span class="rp-sp">' +
      [0.5, 1, 2, 4]
        .map((s) => '<button data-s="' + s + '">' + String(s).replace('.', I18N.dec) + 'x</button>')
        .join('') +
      '</span>' +
      '<div class="rp-tl"><div class="rp-mk"></div><input type="range" min="0" step="100"></div><span class="rp-t"></span><button data-r="fol" class="rp-fol" title="' +
      tl('replay.follow_tip') +
      '"></button><button data-r="dl">' +
      tl('replay.download') +
      '</button><button data-r="exit">' +
      tl('replay.exit') +
      '</button>';
    rpBar.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      const b = e.target.closest('button');
      if (!b) {
        return;
      }
      if (b.dataset.s) {
        REPLAY.spd = +b.dataset.s;
        rpSync(true);
      } else if (b.dataset.r == 'play') {
        rpToggle();
      } else if (b.dataset.r == 'fol') {
        rpCycle();
      } else if (b.dataset.r == 'dl') {
        rpDownload();
      } else if (b.dataset.r == 'exit') {
        replayExit();
      }
    });
    const rg = rpBar.querySelector('input');
    rg.addEventListener('pointerdown', () => (rpDrag = true));
    rg.addEventListener('input', () => rpSeek(REPLAY.ts[0] + +rg.value));
    rg.addEventListener('change', () => {
      rpDrag = false;
      rg.blur();
    });
  }
  const RP = REPLAY,
    span = Math.max(1, RP.dur - RP.ts[0]);
  rpBar.querySelector('input').max = span;
  rpBar.querySelector('.rp-mk').innerHTML = RP.marks
    .map((m) => '<i style="left:' + (((m.t - RP.ts[0]) / span) * 100).toFixed(2) + '%" title="' + m.l + '"></i>')
    .join('');
  rpBar.hidden = false;
}
function rpSync(force) {
  if (!rpBar || !REPLAY.on) {
    return;
  }
  const now = performance.now();
  if (!force && now - rpLast < 200) {
    return;
  }
  rpLast = now;
  const RP = REPLAY,
    t0 = RP.ts[0];
  rpBar.querySelector('[data-r=play]').textContent = RP.pause ? '▶' : '⏸';
  for (const b of rpBar.querySelectorAll('[data-s]')) {
    b.classList.toggle('on', +b.dataset.s == RP.spd);
  }
  if (!rpDrag) {
    rpBar.querySelector('input').value = RP.clock - t0;
  }
  rpBar.querySelector('.rp-t').textContent = rpFmt(RP.clock - t0) + ' / ' + rpFmt(RP.dur - t0);
  const f = RP.fol;
  rpBar.querySelector('.rp-fol').innerHTML =
    '👁 <span style="color:#' +
    ((ARENA.on ? teamCol(f ? f.team : 0) : PCOL[f ? f.slot : 0]) || 0xffffff).toString(16).padStart(6, '0') +
    '">' +
    rpEsc((f && f.name) || tl('replay.player')) +
    '</span>';
}

function rpDownload() {
  const hd = REPLAY.hd || {},
    me = (hd.roster || []).find((r) => (r.slot | 0) == (hd.rec | 0));
  if (REPLAY.blob) {
    rpSaveBlob(REPLAY.blob, rpFileName(me && me.name, hd.date));
  }
}
// ---------- Browser storage ----------
// Every finished recording (15 s+) is kept in IndexedDB; only the RS_MAX most recent survive. Export makes an .orcrep.
const RS_MAX = 20,
  RS_MIN_MS = 15e3;
let rsDb = null;
function rsOpen() {
  return (
    rsDb ||
    (rsDb = new Promise((ok, ko) => {
      const q = indexedDB.open('orcgladiators-replays', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('replays', { keyPath: 'id', autoIncrement: true });
      q.onsuccess = () => ok(q.result);
      q.onerror = () => ko(q.error);
    }).catch((e) => {
      rsDb = null;
      throw e;
    }))
  );
}
async function rsTx(mode, fn) {
  const db = await rsOpen();
  return new Promise((ok, ko) => {
    const tx = db.transaction('replays', mode),
      st = tx.objectStore('replays');
    let r;
    fn(st, (v) => (r = v));
    tx.oncomplete = () => ok(r);
    tx.onerror = tx.onabort = () => ko(tx.error);
  });
}
const rsList = () =>
  rsTx('readonly', (st, set) => {
    const q = st.getAll();
    q.onsuccess = () => set(q.result.sort((a, b) => b.date - a.date));
  });
// The .orcrep file of a finished recording: "ORCR" + [u32 length][gzip segment] for each segment.
async function recBlob(segs, chain) {
  await chain;
  const parts = ['ORCR'];
  for (const u of segs) {
    const n = new Uint8Array(4);
    new DataView(n.buffer).setUint32(0, u.length, true);
    parts.push(n, u);
  }
  return new Blob(parts, { type: 'application/octet-stream' });
}
async function rsSave() {
  if (!recOk || typeof indexedDB == 'undefined' || REC.t < RS_MIN_MS || !REC.frames) {
    return;
  }
  const segs = REC.segs,
    chain = REC.chain,
    rec = {
      date: REC.date, // match start time
      name: REC.me ? REC.me.name : '', // player name
      w: REC.me ? REC.me.w : 0, // player class (weapon index)
      mode: ARENA.on ? ARENA.mode | 0 : 0, // 0 co-op, else arena mode
      dur: Math.round(REC.t), // length, ms
    };
  try {
    rec.blob = await recBlob(segs, chain);
    await rsTx('readwrite', (st) => {
      st.add(rec);
      const q = st.getAll();
      q.onsuccess = () =>
        q.result
          .sort((a, b) => b.date - a.date)
          .slice(RS_MAX)
          .forEach((o) => st.delete(o.id));
    });
    rpListDraw();
  } catch (e) {
    console.warn('replay storage', e);
  }
}

// ---------- Main menu ----------
// History icon opens the stored replays (play / export) plus "open file"; files can also be dropped on the menu.
let rpList = null;
const RP_CLASS_IDS = [
  'warrior_axe',
  'shaman_mace',
  'hunter_s_bow',
  'druid_staff',
  'claws',
  'guardian_shield',
  'fire_staff',
  'alchemy_potions',
  'two_handed_hammer',
  'two_handed_spear',
  'ice_staff',
  'necromancer_rod',
  'dual_daggers',
  'illusion_orb',
  'warlock_s_book',
  'windblade_master',
  'bard_guitar',
  'priest_staff',
  'mud_cultist',
];
const rpClass = (w) => {
  const k = RP_CLASS_IDS[w | 0];
  return k ? tl('lobby.' + k).replace(/^\S+\s/, '') : '';
};
function rpDateTxt(t) {
  const d = new Date(t),
    p = (n) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} · ${p(d.getHours())}:${p(d.getMinutes())}`;
}
async function rpListDraw() {
  if (!rpList || rpList.hidden) {
    return;
  }
  const ul = rpList.querySelector('ul');
  let rs = [];
  try {
    rs = await rsList();
  } catch (e) {
    ul.innerHTML = '<li class="rs-none">' + tl('replay.storage_error') + '</li>';
    return;
  }
  rpList._rs = rs;
  ul.innerHTML = rs.length
    ? rs
        .map(
          (r, i) =>
            '<li><button class="rs-play" data-i="' +
            i +
            '" title="' +
            tl('replay.watch') +
            '"><b><span>' +
            rpEsc(r.name || tl('replay.default_name')) +
            '</span>' +
            (rpClass(r.w) ? ' · ' + rpEsc(rpClass(r.w)) : '') +
            '</b><small>' +
            rpDateTxt(r.date) +
            ' · ' +
            (r.mode ? tl('replay.mode_arena') : tl('replay.mode_waves')) +
            ' · ' +
            rpFmt(r.dur) +
            '</small></button>' +
            '<button class="rs-exp" data-i="' +
            i +
            '" title="' +
            tl('replay.export_title') +
            '" aria-label="' +
            tl('replay.export') +
            '">⬇</button></li>'
        )
        .join('')
    : '<li class="rs-none">' + tl('replay.none') + '</li>';
}
function rpListShow(on) {
  rpList.hidden = !on;
  $('m-rpl').classList.toggle('on', on);
  if (on) {
    rpListDraw();
  }
}
{
  const fi = document.createElement('input');
  fi.type = 'file';
  fi.accept = '.orcrep';
  fi.hidden = true;
  document.body.appendChild(fi);
  const rb = $('m-rpl');
  rpList = document.createElement('div');
  rpList.id = 'rplist';
  rpList.hidden = true;
  rpList.innerHTML =
    '<h3>' +
    tl('replay.saved') +
    '<small>' +
    tl('replay.keep_last', [RS_MAX]) +
    '</small></h3><ul></ul><button class="rs-open">' +
    tl('replay.open_file') +
    '</button>';
  $('main').appendChild(rpList);
  rb.addEventListener('click', (e) => {
    e.stopPropagation();
    rpListShow(rpList.hidden);
  });
  rpList.addEventListener('click', (e) => {
    e.stopPropagation();
    const b = e.target.closest('button');
    if (!b) {
      return;
    }
    if (b.classList.contains('rs-open')) {
      fi.click();
      return;
    }
    const r = rpList._rs && rpList._rs[+b.dataset.i];
    if (!r) {
      return;
    }
    if (b.classList.contains('rs-exp')) {
      rpSaveBlob(r.blob, rpFileName(r.name, r.date));
    } else {
      rpListShow(false);
      replayLoad(r.blob);
    }
  });
  addEventListener('click', () => {
    if (!rpList.hidden) {
      rpListShow(false);
    }
  });
  addEventListener('keydown', (e) => {
    if (e.key == 'Escape' && !rpList.hidden) {
      rpListShow(false);
    }
  });
  fi.addEventListener('change', () => {
    const f = fi.files[0];
    fi.value = '';
    if (f) {
      rpListShow(false);
      replayLoad(f);
    }
  });
}
function rpMenuSync() {
  if (rpList && !rpList.hidden) {
    rpListDraw();
  }
}
// While a file is dragged over the menu the history icon lights up as the drop target; dropping anywhere
// plays it.
const rpFiles = (e) => e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files'),
  rpDrop = (on) => {
    const b = $('m-rpl');
    if (b) {
      b.classList.toggle('drop', on);
    }
  };
addEventListener('dragenter', (e) => {
  if (state == 'menu' && !REPLAY.on && rpFiles(e)) {
    rpDrop(true);
  }
});
addEventListener('dragover', (e) => {
  if (state == 'menu' && !REPLAY.on) {
    e.preventDefault();
    if (rpFiles(e)) {
      rpDrop(true);
    }
  }
});
addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) {
    rpDrop(false);
  }
});
addEventListener('drop', (e) => {
  rpDrop(false);
  if (state != 'menu' || REPLAY.on) {
    return;
  }
  e.preventDefault();
  const f = e.dataTransfer && e.dataTransfer.files[0];
  if (f) {
    rpListShow(false);
    replayLoad(f);
  }
});
rpMenuSync();
