// Game reset, wave order and wave spawning.
function reset(w = 0, ros) {
  tmEnd('quit');
  classReset();
  vfxClear();
  slowT = shk = 0;
  camZ = 1;
  deathView(false);
  wipe(SL.flatMap((s) => [s.f.g, s.c.g]));
  SL.length = 0;
  wipe(TO, (t) => t.g);
  wipe(FB, (f) => f.m);
  wipe(GD);
  wipe(PA, (a) => a.m);
  wipe(ZN, (z) => z.m);
  wipe(AW, (a) => a.m);
  for (const e of E) {
    removeEnemy(e);
  }
  E = [];
  Q = [];
  // The spectator's hidden body lives outside PL but owns the same kind of scene objects.
  const oldPlayers = isSpectator() ? [...PL, LP] : PL;
  for (const pl of oldPlayers) {
    if (pl.nt) {
      pl.nt.remove();
    }
    kill(pl.g);
    S.remove(pl.bar);
    if (pl.rvBar) {
      S.remove(pl.rvBar);
    }
    if (pl.bsk) {
      S.remove(pl.bsk);
    }
    if (pl.gcm) {
      kill(pl.gcm);
    }
    if (pl.skm) {
      kill(pl.skm);
    }
    if (pl.irune) {
      kill(pl.irune);
    }
  }
  PL.length = 0;
  exitMarket();
  wipe(RD, (r) => r.g);
  wipe(FX, (f) => f.m);
  wipe(IFXB, (b) => b.m);
  wipe(FLS, (f) => f.m);
  wipe(ROOTS, (r) => r.g);
  RTP.length = 0;
  wipe(RJB, (b) => b.g);
  for (const r of RJS) {
    wipe(r.ms);
  }
  RJS.length = 0;
  BITS.clear();
  RAIN.clear();
  SPARKS.clear();
  BUBBLES.clear();
  WARBALLS.clear();
  PLUS.clear();
  ORBS.length = 0;
  let nm = '';
  try {
    nm = String(localStorage.getItem('gcsName') || '')
      .replace(/[\u0000-\u001f<>]/g, '')
      .trim()
      .slice(0, 16);
  } catch (_) {}
  const roster = ros || [{ w, fem: GENDER == 'f', local: 1, name: nm }];
  roster.forEach((o, i) => addPlayer(o, i));
  const isViewer = NET.role != 'solo' && !roster.some((o) => o.local);
  if (isViewer) {
    LP = makeSpectatorBody();
  }
  document.body.classList.toggle('spectating', isViewer);
  P = LP;
  gI = 0;
  wave = 0;
  kills = 0;
  collectT = 0;
  state = 'play';
  setKit(LP.w);
  LP.CDM = CDM;
  renderInv();
  goldHud();
  EID = 0;
  tmStart();
  if (NET.role != 'guest' && !ARENA.on) {
    nextWave();
  }
}
// True while this client only watches the match.
function isSpectator() {
  return !!(LP && LP.spec);
}
// Hidden stand-in for LP when this client has no player: down and gone, never added to PL.
function makeSpectatorBody() {
  const body = makeOrc(0, false, PCLOTH[0], false);
  body.spec = 1;
  body.down = true;
  body.gone = 1;
  body.pend = 0;
  body.id = -1;
  body.team = -1;
  body.slot = NET.slot;
  body.name = '';
  body.g.visible = false;
  body.bar.visible = false;
  return body;
}
// Builds one player from a roster entry and appends it to PL (also used to add late joiners mid-match).
function addPlayer(o, i) {
  const pl = makeOrc(o.w, !!o.fem, PCLOTH[i], !!o.local, ARENA.on ? teamCol(o.team | 0) : PCOL[i]);
  pl.id = i;
  pl.team = o.team | 0;
  pl.slot = o.slot != null ? o.slot : i;
  pl.name = o.name || '';
  if (o.bot) {
    pl.bot = 1;
    pl.ptype = 'bot';
    if (o.lv != null) {
      pl.sk = BOT_SKL[o.lv | 0] ?? BOT_SK0;
    }
    pl.up[(Math.random() * 3) | 0]++;
    pl.pend = 0;
  }
  if (i) {
    pl.p.set(i * 2.5, 0, 0);
  }
  PL.push(pl);
  if (o.local) {
    LP = pl;
  }
  return pl;
}
// Enemy gate [x,z] positions on the four arena sides.
const GATES = [
  [0, -(AR - 3)],
  [0, AR - 3],
  [-(AR - 3), 0],
  [AR - 3, 0],
];
let gI = 0;
function gatePt() {
  for (let k = 0; k < GATES.length; k++) {
    const g = GATES[(gI + k) % GATES.length];
    if (!E.some((e) => !e.dead && Math.hypot(e.g.position.x - g[0], e.g.position.z - g[1]) < 2.6)) {
      gI = (gI + k + 1) % GATES.length;
      return { x: g[0] + rnd(-0.5, 0.5), z: g[1] + rnd(-0.5, 0.5) };
    }
  }
  return null;
}
// Human players beyond the first (enemy stats scale with them).
const extraUsers = () => Math.max(0, PL.filter((p) => !p.bot && !p.gone).length - 1);
function nextWave() {
  wave++;
  const w = buildWave(wave, PL.filter((p) => !p.gone).length);
  Q = w.list;
  for (let i = 0; i < 5 + Math.floor(wave / 2); i++) {
    const c = cratePt();
    if (c) {
      spawn(7, c.x, c.z);
    }
  }
  spawnT = 1;
  SFX.wave();
  showMsg(lk(w.peak ? 'msg.wave_peak' : 'msg.wave', [wave, waveSummaryLk(w.list)]), 2600);
}
// waveSummary as lk specs (js/net/sync.js) so guests read monster names in their own language.
function waveSummaryLk(list) {
  const c = new Map();
  for (const i of list) {
    c.set(i, (c.get(i) || 0) + 1);
  }
  return [...c].sort((a, b) => b[1] - a[1]).map(([i, k]) => lk('msg.mob_count', [lk('mob.' + TY[i].n.slice(4)), k]));
}
