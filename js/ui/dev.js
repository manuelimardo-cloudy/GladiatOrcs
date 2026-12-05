// Dev tools: the dev menu (toggled from the pause menu); the FPS/ping overlay and perf panel live in
// dev/perf.js. Cheats act on the player who used them. Guests send them to the host (t:'dev'), who runs them
// and announces them to everyone.
const DEV_SAVED = (() => {
  try {
    return JSON.parse(localStorage.getItem('gcsDev')) || {};
  } catch (_) {
    return {};
  }
})();
const DEV = {
  god: !!DEV_SAVED.god, // invulnerable
  noCd: !!DEV_SAVED.noCd, // no cooldowns
  mana: !!DEV_SAVED.mana, // infinite mana
  passive: !!DEV_SAVED.passive, // monsters don't attack
  healClick: false, // clicking a target in the arena heals it (local only)
  dummySpawn: false, // clicking the arena places a training dummy (local only)
  dummyRemove: false, // clicking a training dummy removes it (local only)
  spd: 1, // game speed multiplier
  prof: false, // performance panel open
  perf: new URLSearchParams(location.search).get('debug') == '1', // FPS/ping overlay (?debug=1)
};
const devCan = () => !!LP && state != 'menu';
let devEl = null;

// Per-frame cheat effects, run after the simulation step.
function devTick() {
  if (state == 'menu') {
    return;
  }
  for (const pl of PL) {
    const d = pl.dv;
    if (!d) {
      continue;
    }
    if (d.noCd) {
      pl.cd.fill(0);
      pl.dc = 0;
      pl.st = pl.sm;
    }
    if (d.mana) {
      pl.mp = pl.mmp;
    }
  }
}

// Puts a player down through the normal damage path (bypasses god/dash/shield).
function devDown(pl) {
  if (state != 'play' && state != 'shop') {
    return devNote(tl('dev.only_in_match'));
  }
  if (pl.down) {
    return devNote(tl('dev.already_down'));
  }
  withP(pl, () => {
    P.inv = 0;
    P.dash = 0;
    P.cube = 0;
    P.sh = 0;
    const magicResist = P.mr;
    P.mr = 0;
    const dv = P.dv,
      g = dv && dv.god;
    if (dv) {
      dv.god = false;
    }
    hurtP(P.hp / (1 - (P.dmgReduce || 0)) + 1, undefined, 'AP', true);
    if (dv) {
      dv.god = g;
    }
    P.mr = magicResist;
  });
}
function devNote(t) {
  showMsg('🛠 ' + t, 1100);
}
function devKillAll() {
  for (const e of E.slice()) {
    if (!e.dead && !e.t.crate) {
      withP(LP, () => hurt(e, e.hp + 1, true));
    }
  }
}
function devClearField() {
  for (const e of E) {
    removeEnemy(e);
  }
  E = [];
  Q = [];
}
function devGoWave(n) {
  n = Math.max(1, Math.min(TOTAL_WAVES, n | 0));
  if (state == 'over') {
    return devNote(tl('dev.match_over'));
  }
  if (state == 'shop') {
    wave = n - 1;
    closeShop();
  } else {
    devClearField();
    wave = n - 1;
    nextWave();
  }
}
const DEV_CLICK_RADIUS = 2; // world units around the click that count as hitting a target

// Finds the closest player or enemy within DEV_CLICK_RADIUS of the world point v = {x, z}.
// Returns {player} or {enemy}, or null when nothing is there.
function devTargetAt(v) {
  let best = null;
  let bestDist = DEV_CLICK_RADIUS;
  const consider = (position, target) => {
    const distance = Math.hypot(position.x - v.x, position.z - v.z);
    if (distance < bestDist) {
      bestDist = distance;
      best = target;
    }
  };
  for (const player of PL) {
    if (!player.gone) {
      consider(player.p, { player });
    }
  }
  for (const enemy of E) {
    const isHealable = !enemy.dead && !enemy.tot && !enemy.pvp && enemy.max > 0;
    if (isHealable) {
      consider(enemy.g.position, { enemy });
    }
  }
  return best;
}

// Dev click modes: a click in the arena heals, places a dummy or removes a dummy instead of attacking.
// Returns the cheat id of the active click mode, or null when none is on.
function devClickAction() {
  if (DEV.healClick) {
    return 'healAt';
  }
  if (DEV.dummySpawn) {
    return 'dummyAt';
  }
  if (DEV.dummyRemove) {
    return 'dummyDel';
  }
  return null;
}
R.domElement.addEventListener(
  'pointerdown',
  (ev) => {
    const action = devClickAction();
    if (!action || !devCan()) {
      return;
    }
    ev.stopImmediatePropagation();
    mv.set((ev.clientX / innerWidth) * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
    rc.setFromCamera(mv, cam);
    const point = V();
    if (rc.ray.intersectPlane(pl, point)) {
      devRun(action, { x: point.x, z: point.z });
    }
  },
  true
);

// i18n key of each cheat's label (panel and announcement).
const DEV_LBL = {
  shop: 'dev.go_to_shop',
  leave: 'dev.leave_shop',
  next: 'dev.next_wave',
  wave: 'dev.go_to_wave',
  kill: 'dev.kill_enemies',
  gold: 'dev.set_gold',
  gold1k: 'dev.gold_1000',
  heal: 'dev.heal_revive',
  healAt: 'dev.heal_click',
  dummyAt: 'dev.dummy_spawn',
  dummyDel: 'dev.dummy_remove',
  lvl: 'dev.level_up',
  spawn: 'dev.spawn_enemies',
  die: 'dev.go_down',
  downAlly: 'dev.down_ally',
  god: 'dev.invulnerable',
  noCd: 'dev.no_cooldowns',
  mana: 'dev.infinite_mana',
  passive: 'dev.passive_mobs',
  spd: 'dev.speed',
};
const DEV_ACT = {
  shop() {
    if (state == 'shop') {
      return devNote(tl('dev.already_in_market'));
    }
    if (state != 'play') {
      return;
    }
    devClearField();
    openShop();
  },
  leave() {
    if (state == 'shop') {
      closeShop();
    } else {
      devNote(tl('dev.not_in_market'));
    }
  },
  next() {
    devGoWave(wave + 1);
  },
  wave(pl, v) {
    devGoWave(v);
  },
  kill() {
    devKillAll();
  },
  gold(pl, v) {
    const n = Math.max(0, Math.floor(+v || 0));
    pl.gold = n;
    if (pl === LP) {
      goldHud();
      refreshVendor();
    }
  },
  gold1k(pl) {
    addGold(1000, pl);
    if (pl === LP) {
      refreshVendor();
    }
  },
  heal(pl) {
    withP(pl, () => {
      if (P.down && !P.gone && state != 'over') {
        P.down = false;
        P.rev = 0;
        unDown();
      }
      P.hp = P.max;
      P.mp = P.mmp;
      P.st = P.sm;
    });
  },
  // Heals whatever player or enemy is under the world point v = {x, z}.
  healAt(pl, v) {
    const target = devTargetAt(v);
    if (!target) {
      return;
    }
    if (target.player) {
      DEV_ACT.heal(target.player);
    } else {
      target.enemy.hp = target.enemy.max;
    }
  },
  // Places a training dummy at the world point v = {x, z}.
  dummyAt(pl, v) {
    if (state != 'play' && state != 'shop') {
      return devNote(tl('dev.only_in_match'));
    }
    const dummyType = TY.findIndex((type) => type.dummy);
    spawn(dummyType, v.x, v.z);
  },
  // Removes the training dummy closest to the world point v = {x, z}, if one is within click range.
  dummyDel(pl, v) {
    let closest = null;
    let closestDist = DEV_CLICK_RADIUS;
    for (const enemy of E) {
      if (!enemy.t.dummy || enemy.dead) {
        continue;
      }
      const distance = Math.hypot(enemy.g.position.x - v.x, enemy.g.position.z - v.z);
      if (distance < closestDist) {
        closestDist = distance;
        closest = enemy;
      }
    }
    if (closest) {
      closest.dead = 1;
      removeEnemy(closest);
    }
  },
  lvl(pl) {
    withP(pl, () => gain1(P.nx - P.xp));
  },
  spawn(pl, v) {
    const t = v && v.t | 0,
      n = Math.max(1, Math.min(50, v && v.n | 0));
    if (state != 'play' || !TY[t]) {
      return devNote(tl('dev.only_in_combat'));
    }
    for (let i = 0; i < n; i++) {
      spawn(t);
    }
  },
  die(pl) {
    if (!PL.some((o) => o !== pl && !o.down && !o.gone)) {
      devNote(tl('dev.no_allies_would_lose'));
    } else {
      devDown(pl);
    }
  },
  downAlly(pl) {
    const al = PL.filter((o) => o !== pl && !o.down && !o.gone);
    if (!al.length) {
      return devNote(tl('dev.no_allies_alive'));
    }
    const t = pl === LP && specOk(SPEC) ? SPEC : al[(Math.random() * al.length) | 0];
    devDown(t);
    devNote(tl('dev.ally_went_down', [t.name || tl('dev.ally')]));
  },
  // Toggles receive the desired state (v) so they stay in sync with the persisted DEV flags.
  god(pl, v) {
    pl.dv.god = !!v;
  },
  noCd(pl, v) {
    pl.dv.noCd = !!v;
  },
  mana(pl, v) {
    pl.dv.mana = !!v;
  },
  // Global (the host simulates enemies and bots): freezes every enemy and bot in place, no attacks.
  passive(pl, v) {
    DEV.passive = !!v;
  },
  spd(pl, v) {
    DEV.spd = [0.25, 0.5, 1, 2, 4].includes(+v) ? +v : 1;
  },
};
const DEV_LOCAL = {
  healClick() {
    DEV.healClick = !DEV.healClick;
    DEV.dummySpawn = DEV.dummyRemove = false;
  },
  dummySpawn() {
    DEV.dummySpawn = !DEV.dummySpawn;
    DEV.healClick = DEV.dummyRemove = false;
  },
  dummyRemove() {
    DEV.dummyRemove = !DEV.dummyRemove;
    DEV.healClick = DEV.dummySpawn = false;
  },
  perf() {
    devPerfShow(!DEV.perf);
  },
  prof() {
    profToggle();
  },
  lang() {
    setLang(I18N.lang == 'es' ? 'en' : 'es');
  },
  balance() {
    balanceToggle();
  },
  sounds() {
    soundMixToggle();
  },
  animLab() {
    animLabOpen();
  },
};
const DEV_TOG = ['god', 'noCd', 'mana', 'passive'];

// Small stacked notice seen by everyone; its timer only runs while unpaused, so a pause never hides it.
function devAnnounce(t, slot) {
  let box = $('dvn');
  if (!box) {
    box = document.createElement('div');
    box.id = 'dvn';
    document.body.appendChild(box);
  }
  const el = document.createElement('div');
  el.textContent = '🛠 ' + t;
  el.dataset.t = 4500;
  box.appendChild(el);
  while (box.children.length > 4) {
    box.firstChild.remove();
  }
}
setInterval(() => {
  const box = $('dvn');
  if (!box || (typeof paused != 'undefined' && paused) || (typeof GS != 'undefined' && GS.hostPaused)) {
    return;
  }
  for (const el of [...box.children]) {
    el.dataset.t -= 250;
    if (el.dataset.t <= 0) {
      el.remove();
    } else if (el.dataset.t < 500) {
      el.style.opacity = el.dataset.t / 500;
    }
  }
}, 250);

// Announcement text, built by each client in its own language: name (may be empty), cheat id, value, toggle
// state.
function devAnnText(name, a, v, on) {
  const n =
    String(name || '')
      .replace(/[\u0000-\u001f<>]/g, '')
      .slice(0, 16) || tl('dev.player');
  return tl('dev.used', [
    n,
    tl(DEV_LBL[a]) +
      (a == 'wave' ? ' ' + (+v || '') : a == 'spd' ? ' ×' + (+v || '') : '') +
      (DEV_TOG.includes(a) ? (on ? ' (on)' : ' (off)') : ''),
  ]);
}
// Guest side of the host's t:'dvn' announcement ({n: name, a: cheat id, v: value, o: toggle state, s: slot}).
function devAnnRecv(m) {
  if (typeof m.a != 'string' || !Object.hasOwn(DEV_LBL, m.a)) {
    return;
  }
  devAnnounce(devAnnText(m.n, m.a, typeof m.v == 'number' ? m.v : 0, !!m.o), m.s);
}
// Runs a cheat for pl (host / solo only), announcing it to everyone in online games.
function devExec(pl, a, v) {
  if (!DEV_ACT[a] || !pl || state == 'menu') {
    return;
  }
  if (!pl.dv) {
    pl.dv = {};
  }
  DEV_ACT[a](pl, v);
  if (NET.role) {
    const on = DEV_TOG.includes(a) && !!pl.dv[a],
      nv = typeof v == 'number' ? v : 0;
    devAnnounce(devAnnText(pl.name, a, nv, on), pl.slot);
    if (NET.role == 'host') {
      netBroadcast({ t: 'dvn', n: String(pl.name || '').slice(0, 16), a, v: nv, o: on ? 1 : 0, s: pl.slot });
    }
  }
}
// Entry point of the dev menu: local on solo/host, over the net on guests.
function devRun(a, v) {
  if (DEV_LOCAL[a]) {
    return DEV_LOCAL[a]();
  }
  if (DEV_TOG.includes(a)) {
    DEV[a] = !DEV[a];
    v = DEV[a] ? 1 : 0;
    try {
      const savedToggles = { god: DEV.god, noCd: DEV.noCd, mana: DEV.mana, passive: DEV.passive };
      localStorage.setItem('gcsDev', JSON.stringify(savedToggles));
    } catch (_) {}
  }
  if (NET.role == 'guest') {
    netSend(NET.conn, { t: 'dev', a, v });
  } else {
    devExec(LP, a, v);
  }
}
function devRecv(slot, m) {
  const pl = PL.find((o) => o.slot == slot);
  if (!pl || pl.bot || pl.gone || !NET.started || typeof m.a != 'string' || !rl(slot, 'dev', 4, 6)) {
    return;
  }
  const a = m.a;
  if (!Object.hasOwn(DEV_ACT, a)) {
    return;
  }
  let v = m.v;
  if (a == 'healAt' || a == 'dummyAt' || a == 'dummyDel') {
    const isPoint = v && Number.isFinite(v.x) && Number.isFinite(v.z);
    if (!isPoint) {
      return;
    }
    v = { x: +v.x, z: +v.z };
  } else if (a == 'spawn') {
    v = v && typeof v == 'object' ? { t: v.t | 0, n: v.n | 0 } : null;
  } else if (typeof v != 'number') {
    v = 0;
  }
  devExec(pl, a, v);
}

const devArg = (a) =>
  a == 'gold'
    ? +$('dev-gold').value || 0
    : a == 'wave'
      ? +$('dev-wave').value
      : a == 'spawn'
        ? { t: +$('dev-ety').value, n: +$('dev-ecnt').value }
        : 0;
function devBuild() {
  devEl = document.createElement('div');
  devEl.id = 'dev';
  const b = (a, l) => '<button data-a="' + a + '">' + l + '</button>';
  devEl.innerHTML =
    '<h4>🛠 Dev <button data-a="close">✕</button></h4><div id="dev-st"></div>' +
    '<fieldset><legend>' +
    tl('dev.toggles') +
    '</legend>' +
    b('god', tl('dev.invulnerable')) +
    b('noCd', tl('dev.no_cooldowns_btn')) +
    b('mana', tl('dev.infinite_mana')) +
    b('passive', tl('dev.passive_mobs')) +
    b('healClick', tl('dev.heal_click')) +
    b('perf', 'FPS / ping') +
    b('prof', tl('dev.performance')) +
    b('lang', tl('dev.language')) +
    b('balance', tl('balance.title')) +
    b('sounds', tl('sound_mix.title')) +
    b('animLab', tl('dev.anim_lab')) +
    '</fieldset>' +
    '<fieldset><legend>' +
    tl('dev.flow') +
    '</legend>' +
    b('shop', tl('dev.go_to_shop')) +
    b('leave', tl('dev.leave_shop')) +
    b('next', tl('dev.next_wave')) +
    b('kill', tl('dev.kill_enemies')) +
    '<label>' +
    tl('dev.wave') +
    ' <input id="dev-wave" type="number" min="1" max="' +
    TOTAL_WAVES +
    '" value="1">' +
    b('wave', tl('dev.go')) +
    '</label></fieldset>' +
    '<fieldset><legend>' +
    tl('dev.player') +
    '</legend><label>' +
    tl('dev.gold') +
    ' <input id="dev-gold" type="number" min="0" step="50">' +
    b('gold', tl('dev.set')) +
    b('gold1k', '+1000') +
    '</label>' +
    b('heal', tl('dev.heal_revive')) +
    b('lvl', tl('dev.level_up')) +
    '</fieldset>' +
    '<fieldset><legend>' +
    tl('dev.spectator') +
    '</legend>' +
    b('die', tl('dev.go_down')) +
    b('downAlly', tl('dev.down_ally')) +
    b('heal', tl('dev.revive')) +
    '</fieldset>' +
    '<fieldset><legend>' +
    tl('dev.enemies') +
    '</legend><label><select id="dev-ety">' +
    TY.map((t, i) => (t.dummy ? '' : '<option value="' + i + '">' + mobName(t) + '</option>')).join('') +
    '</select> × <input id="dev-ecnt" type="number" min="1" max="50" value="1">' +
    b('spawn', tl('dev.spawn')) +
    '</label></fieldset>' +
    '<fieldset><legend>' +
    tl('dev.dummy') +
    '</legend>' +
    b('dummySpawn', tl('dev.dummy_spawn')) +
    b('dummyRemove', tl('dev.dummy_remove')) +
    '<div>' +
    tl('dev.dummy_help') +
    '</div></fieldset>' +
    '<fieldset><legend>' +
    tl('dev.ai_coop_room') +
    '</legend>' +
    b('botAdd', tl('dev.add_ai')) +
    b('botDel', tl('dev.remove_ai')) +
    '<div id="dev-bn"></div><div id="dev-bots"></div></fieldset>' +
    '<fieldset><legend>' +
    tl('dev.speed') +
    '</legend>' +
    [0.25, 0.5, 1, 2, 4].map((s) => '<button data-spd="' + s + '">×' + s + '</button>').join('') +
    '</fieldset>';
  document.body.appendChild(devEl);
  devEl.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const el = e.target.closest('button');
    if (!el) {
      return;
    }
    if (el.dataset.spd) {
      if (devCan()) {
        devRun('spd', +el.dataset.spd);
      }
      DEV.spd = +el.dataset.spd;
    } else if (el.dataset.a == 'botAdd' || el.dataset.a == 'botDel') {
      $('dev-bn').textContent = lobbyBot(el.dataset.a == 'botAdd');
    } else if (el.dataset.a == 'close') {
      devToggle();
    } else if (DEV_LOCAL[el.dataset.a]) {
      devRun(el.dataset.a);
    } else if (!devCan()) {
      return devNote(tl('dev.start_a_match'));
    } else {
      devRun(el.dataset.a, devArg(el.dataset.a));
    }
    devSync();
  });
  devEl.addEventListener('keydown', (e) => {
    if (e.key == 'Enter' && e.target.id) {
      const a = { 'dev-gold': 'gold', 'dev-wave': 'wave', 'dev-ecnt': 'spawn' }[e.target.id];
      if (a && devCan()) {
        devRun(a, devArg(a));
        devSync();
      }
    }
  });
}

// Refresh toggle highlights and the status line.
function devSync() {
  if (!devEl || devEl.style.display == 'none') {
    return;
  }
  for (const k of ['god', 'noCd', 'mana', 'passive', 'healClick', 'dummySpawn', 'dummyRemove', 'perf', 'prof']) {
    devEl.querySelector('[data-a="' + k + '"]').classList.toggle('on', !!DEV[k]);
  }
  devEl.querySelectorAll('[data-spd]').forEach((x) => x.classList.toggle('on', +x.dataset.spd == DEV.spd));
  devEl.querySelector('[data-a="balance"]').hidden = NET.role == 'guest';
  $('dev-st').textContent =
    tl('dev.status', [state, wave || 0, NET.role]) + (LP ? tl('dev.status_player', [LP.gold, LP.lvl]) : '');
  const bots = state != 'menu' ? PL.filter((p) => p.bot) : [];
  $('dev-bots').textContent = bots.length
    ? bots
        .map(
          (p) => '🤖 ' + (p.name || tl('dev.ai')) + ': ' + botLvl(p) + ' ' + Math.round((p.sk ?? BOT_SK0) * 100) + '%'
        )
        .join('\n')
    : tl('dev.bots_help', [BOT_LV[1][1]]);
}

// Dev side panels, shown one at a time on the left as tabs. open() returns false when it cannot open;
// available() says whether the dev menu may open it on its own.
const DEV_TABS = [
  {
    id: 'balance',
    title: () => tl('balance.title'),
    open: () => balanceShow(),
    close: () => balanceClose(),
    available: () => NET.role !== 'guest',
  },
  {
    id: 'sounds',
    title: () => tl('sound_mix.title'),
    open: () => soundMixShow(),
    close: () => soundMixClose(),
    available: () => true,
  },
];
let devTabId = 'balance'; // last tab opened

// Opens one dev tab and closes the others. Returns false (changing nothing) when that tab cannot open.
function devTabOpen(tabId) {
  const tab = DEV_TABS.find((candidate) => candidate.id === tabId);
  if (!tab.open()) {
    return false;
  }
  devTabId = tabId;
  for (const other of DEV_TABS) {
    if (other !== tab) {
      other.close();
    }
  }
  return true;
}

// Tab buttons for the header of a dev panel; activeId is the panel's own tab.
function devTabsBar(activeId) {
  const bar = document.createElement('span');
  bar.className = 'dev-tabs';
  for (const tab of DEV_TABS) {
    const button = document.createElement('button');
    button.textContent = tab.title();
    button.classList.toggle('on', tab.id === activeId);
    button.onclick = () => devTabOpen(tab.id);
    bar.appendChild(button);
  }
  return bar;
}

// Opens the last used dev tab, or the first one available when that one is not.
function devTabsShow() {
  const lastTab = DEV_TABS.find((tab) => tab.id === devTabId);
  const tab = lastTab.available() ? lastTab : DEV_TABS.find((candidate) => candidate.available());
  devTabOpen(tab.id);
}

const devOpen = () => !!devEl && devEl.style.display == 'block';
function devToggle() {
  if (!devEl) {
    devBuild();
  }
  const on = !devOpen();
  devEl.style.display = on ? 'block' : 'none';
  if (!on) {
    // Closing the panel cancels the arena click modes
    DEV.dummySpawn = false;
    DEV.dummyRemove = false;
  }
  if (on) {
    if (LP) {
      $('dev-gold').value = LP.gold;
    }
    if (wave) {
      $('dev-wave').value = Math.min(TOTAL_WAVES, wave + 1);
    }
    devTabsShow();
    devSync();
  }
}

setInterval(devSync, 500);
// Persisted toggles are re-applied once to each new match's local player (their dv is created empty every
// game).
setInterval(() => {
  if (!devCan() || LP.devInit || (NET.role == 'guest' && !NET.started)) {
    return;
  }
  LP.devInit = true;
  for (const k of DEV_TOG) {
    if (DEV[k]) {
      if (NET.role == 'guest') {
        netSend(NET.conn, { t: 'dev', a: k, v: 1 });
      } else {
        devExec(LP, k, 1);
      }
    }
  }
}, 500);
