// PeerJS transport. Data flows P2P over WebRTC; the PeerServer is only used for discovery.
const NET_VER = 22, // protocol version; a guest with another value is rejected
  NET_MAXP = 8, // max players in a match
  NET_MAX_SPECTATORS = 4, // max voluntary spectators of a room
  NET_SLOTS = NET_MAXP + NET_MAX_SPECTATORS, // member ids of a room (players and spectators), 0..NET_SLOTS-1
  NET_ID = 'orcg-v1-', // peer id prefix of rooms
  NET_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // room code alphabet (no look-alikes)
// Override with window.ORCG_ICE = [{urls, username, credential}] before loading this file.
const ICE_SERVERS =
  typeof ORCG_ICE != 'undefined' && Array.isArray(ORCG_ICE)
    ? ORCG_ICE
    : [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }];
const NET_TIMEOUT = 10000; // ms of silence before a connection counts as lost
const NET_TYPES = new Set([
  'hello', // guest -> host: join request {v,name}
  'welcome', // host -> guest: accepted {slot,code}
  'reject', // host -> guest: refused {why}
  'lobby', // host -> guests: room state (players, mode, map...)
  'pick', // guest -> host: class/gender/ready choice
  'spec', // guest -> host: become spectator / player again {on}
  'start', // host -> guests: match roster
  'in', // guest -> host: movement and aim input
  'cmd', // guest -> host: action command {c}
  'snap', // host -> guests: state snapshot
  'end', // match end
  'bye', // leaving the room (clean close)
  'ping', // RTT probe {n}
  'pong', // RTT reply {n}
  'pause', // host -> guests: pause on/off
  'lobbyback', // host -> guests: return to the waiting room
  'chat', // room chat line
  'vote', // vote tally / answer
  'dev', // guest -> host: dev cheat
  'dvn', // host -> guests: cheat announcement
  'bal', // host -> guests: live class balance change
  'succ', // host -> guests: host-migration order
  'kick', // host -> guest: you were voted out of the room
]);
const NET = {
  role: 'solo', // 'solo' | 'host' | 'guest'
  code: '', // room code
  slot: 0, // own slot (host is 0)
  cap: 4, // max players of this room
  peer: null, // PeerJS peer
  conn: null, // guest: connection to the host
  conns: new Map(), // host: slot -> guest connection
  succ: [], // takeover order (slots) when the host is lost
  kickedNames: new Set(), // host: lowercase names of kicked players, refused until the room closes
  gen: 0, // host-migration generation
  alias: null, // peer retrying to reclaim the room's original id
  started: false, // a match is running
  rtt: 0, // ping to the host, ms
  bIn: 0, // bytes received (cumulative)
  bOut: 0, // bytes sent (cumulative)
  nIn: 0, // messages received (cumulative)
  nOut: 0, // messages sent (cumulative)
  // ?lag=ms: simulated outgoing delay (dev)
  lag: Math.max(0, Math.min(2000, +new URLSearchParams(location.search).get('lag') || 0)),
  on: { msg() {}, join() {}, leave() {}, closed() {} }, // callbacks set by lobby.js
};
const NET_HOSTKEY = 'gcsHost',
  netForget = () => {
    try {
      sessionStorage.removeItem(NET_HOSTKEY);
    } catch (e) {}
  };
// Room code length (shared by the lobby inputs, the URL parser and share/worker.js).
const NET_CODE_LEN = 3;
const netCode = () =>
  Array.from({ length: NET_CODE_LEN }, () => NET_CHARS[(Math.random() * NET_CHARS.length) | 0]).join('');
const netCleanCode = (s) =>
  String(s || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, NET_CODE_LEN);
// Traffic counters are cumulative; readers diff against their own last value. Outgoing sizes cost a
// JSON.stringify, so they are measured only while a perf overlay is open; incoming sizes come free from the
// size guard.
const netDbg = () => typeof DEV != 'undefined' && (DEV.perf || DEV.prof);
function netSend(c, m) {
  if (!c) {
    return;
  }
  const go = () => {
    try {
      if (c.open) {
        c.send(m);
        NET.nOut++;
        if (netDbg()) {
          NET.bOut += JSON.stringify(m).length;
        }
      }
    } catch (e) {}
  };
  NET.lag ? setTimeout(go, NET.lag) : go();
}
function netBroadcast(m) {
  for (const c of NET.conns.values()) {
    netSend(c, m);
  }
}
function netParse(d) {
  if (!d || typeof d != 'object' || typeof d.t != 'string' || !NET_TYPES.has(d.t)) {
    return null;
  }
  let n;
  try {
    n = JSON.stringify(d).length;
  } catch (e) {
    return null;
  }
  if (n > 60000) {
    return null;
  }
  NET.bIn += n;
  NET.nIn++;
  return d;
}
const netOpts = () => ({ config: { iceServers: ICE_SERVERS } });
const netErr = (e) =>
  e &&
  (e.type == 'network' ||
    e.type == 'server-error' ||
    e.type == 'socket-error' ||
    e.type == 'socket-closed' ||
    e.type == 'browser-incompatible')
    ? 'offline'
    : 'error';
function netCommon(m, from, c) {
  if (c) {
    c._seen = performance.now();
  }
  if (m.t == 'ping') {
    if (c && m.r > 0) {
      c._rtt = Math.min(9999, m.r | 0);
    }
    netSend(c, { t: 'pong', n: m.n });
    return true;
  }
  if (m.t == 'pong') {
    if (typeof m.n == 'number') {
      NET.rtt = Math.round(performance.now() - m.n);
    }
    return true;
  }
  return false;
}

// want: reopen this exact code (a refreshed host); its old id may take a while to be released, so retry ~12 s.
function netHost(cb, want) {
  if (typeof Peer == 'undefined') {
    return cb('offline');
  }
  let tries = 0,
    done = false;
  const open = () => {
    const code = want || netCode(),
      peer = new Peer(NET_ID + code, netOpts());
    peer.on('open', () => {
      done = true;
      NET.role = 'host';
      NET.peer = peer;
      NET.code = code;
      NET.slot = 0;
      NET.started = false;
      netStartWatch();
      cb(null, code);
    });
    peer.on('error', (e) => {
      if (!done && e.type == 'unavailable-id' && tries++ < (want ? 12 : 5)) {
        try {
          peer.destroy();
        } catch (x) {}
        want ? setTimeout(open, 1000) : open();
        return;
      }
      if (!done) {
        done = true;
        try {
          peer.destroy();
        } catch (x) {}
        cb(netErr(e));
      }
    }); // once open, per-connection/signaling errors are not fatal: conn 'close' + watchdog drop the player
    peer.on('disconnected', () => {
      if (done && !peer.destroyed) {
        try {
          peer.reconnect();
        } catch (e) {}
      }
    });
    peer.on('connection', hostAccept);
  };
  open();
}
function hostAccept(conn) {
  let slot = 0;
  const reject = (why) => {
    netSend(conn, { t: 'reject', why });
    setTimeout(() => {
      try {
        conn.close();
      } catch (e) {}
    }, 300);
  };
  const wait = setTimeout(() => {
    if (!slot) {
      try {
        conn.close();
      } catch (e) {}
    }
  }, 8000);
  conn.on('data', (d) => {
    conn._seen = performance.now();
    const m = netParse(d);
    if (!m) {
      return;
    }
    if (!slot) {
      if (m.t != 'hello') {
        return;
      }
      clearTimeout(wait);
      if (m.v !== NET_VER) {
        return reject('version');
      }
      // Joining mid-match is allowed: the newcomer watches until it ends. The lobby picks the slot and the seat.
      const seat = NET.admit();
      if (!seat) {
        return reject('full');
      }
      if (NET.kickedNames.has(String(m.name || '').trim().toLowerCase())) {
        return reject('kicked');
      }
      if (NET.nameTaken && NET.nameTaken(m.name)) {
        return reject('name');
      }
      slot = seat.slot;
      NET.conns.set(slot, conn);
      conn._slot = slot;
      netSend(conn, { t: 'welcome', slot, code: NET.code });
      NET.on.join(slot, m, seat.spec);
      return;
    }
    if (netCommon(m, slot, conn)) {
      return;
    }
    if (m.t == 'bye') {
      if (NET.conns.get(slot) === conn) {
        NET.conns.delete(slot);
        NET.on.leave(slot);
      }
      setTimeout(() => {
        try {
          conn.close();
        } catch (e) {}
      }, 50);
      return;
    }
    NET.on.msg(slot, m);
  });
  conn.on('close', () => {
    clearTimeout(wait);
    if (slot && NET.conns.get(slot) === conn) {
      NET.conns.delete(slot);
      NET.on.leave(slot);
    }
  });
  conn.on('error', () => {});
}

// id: peer id to dial instead of the room's own (host migration reconnects to the successor).
function netJoin(code, name, cb, id, timeout = 12000) {
  if (typeof Peer == 'undefined') {
    return cb('offline');
  }
  let done = false,
    timer = 0;
  const fin = (err, slot) => {
    if (done) {
      return;
    }
    done = true;
    clearTimeout(timer);
    if (err) {
      netClose();
      cb(err);
    } else {
      cb(null, slot);
    }
  };
  const peer = new Peer(netOpts());
  NET.peer = peer;
  timer = setTimeout(() => fin('offline'), timeout);
  peer.on('error', (e) => {
    if (!done) {
      fin(e.type == 'peer-unavailable' ? 'notfound' : netErr(e));
    }
  }); // after joining, conn 'close' + watchdog detect a lost host
  peer.on('open', () => {
    const conn = peer.connect(id || NET_ID + code, { reliable: true, serialization: 'json' });
    NET.conn = conn;
    conn.on('open', () => netSend(conn, { t: 'hello', v: NET_VER, name }));
    conn.on('data', (d) => {
      conn._seen = performance.now();
      const m = netParse(d);
      if (!m) {
        return;
      }
      if (!done) {
        if (m.t == 'welcome' && Number.isInteger(m.slot) && m.slot > 0 && m.slot < NET_SLOTS) {
          NET.role = 'guest';
          NET.code = code;
          NET.slot = m.slot;
          netStartPing();
          netStartWatch();
          fin(null, m.slot);
        } else if (m.t == 'reject') {
          fin(typeof m.why == 'string' ? m.why : 'error');
        }
        return;
      }
      if (netCommon(m, 0, conn)) {
        return;
      }
      if (m.t == 'succ') {
        if (Number.isInteger(m.g) && Array.isArray(m.o)) {
          NET.gen = m.g;
          NET.succ = m.o.filter((x) => Number.isInteger(x) && x > 0 && x < NET_SLOTS).slice(0, NET_SLOTS);
        }
        return;
      }
      NET.on.msg(0, m);
    });
    conn.on('close', () => {
      if (!done) {
        fin('offline');
      } else if (NET.role == 'guest') {
        NET.on.closed('host');
      }
    });
    conn.on('error', () => {});
  });
}
let netPingT = 0;
function netStartPing() {
  clearInterval(netPingT);
  netPingT = setInterval(() => {
    if (NET.conn) {
      netSend(NET.conn, { t: 'ping', n: performance.now(), r: NET.rtt });
    }
  }, 2000);
}

let netWatchT = 0;
function netStartWatch() {
  clearInterval(netWatchT);
  netWatchT = setInterval(() => {
    const now = performance.now();
    if (NET.role == 'host') {
      for (const [slot, c] of [...NET.conns]) {
        if (now - (c._seen || now) > NET_TIMEOUT) {
          NET.conns.delete(slot);
          try {
            c.close();
          } catch (e) {}
          NET.on.leave(slot);
        }
      }
      netBroadcast({ t: 'succ', g: NET.gen, o: netOrder() });
    } else if (NET.role == 'guest' && NET.conn && now - (NET.conn._seen || now) > NET_TIMEOUT) {
      NET.on.closed('timeout');
    }
  }, 2000);
}
function netClose() {
  NET.kickedNames.clear();
  voteKickReset();
  balanceDiscard();
  netForget();
  regSet(null);
  {
    const a = NET.alias;
    NET.alias = null;
    if (a) {
      try {
        a.destroy();
      } catch (e) {}
    }
  }
  try {
    if (location.search) {
      history.replaceState(null, '', location.pathname);
      shareMeta();
    }
  } catch (e) {}
  clearInterval(netPingT);
  clearInterval(netWatchT);
  const c = NET.conn;
  if (c) {
    try {
      netSend(c, { t: 'bye' });
      setTimeout(() => {
        try {
          c.close();
        } catch (e) {}
      }, 50);
    } catch (e) {}
  }
  for (const k of NET.conns.values()) {
    try {
      netSend(k, { t: 'bye' });
      setTimeout(() => {
        try {
          k.close();
        } catch (e) {}
      }, 50);
    } catch (e) {}
  }
  const p = NET.peer;
  if (p) {
    setTimeout(() => {
      try {
        p.destroy();
      } catch (e) {}
    }, 100);
  }
  NET.role = 'solo';
  NET.code = '';
  NET.slot = 0;
  NET.peer = NET.conn = null;
  NET.conns = new Map();
  NET.started = false;
  NET.rtt = 0;
  NET.cap = 4;
  NET.succ = [];
  NET.gen = 0;
}

// Room directory (no server): the first client to claim a peer id (REG_P+slot) holds the room list in memory.
// Public hosts report to it over a data connection; "Browse games" asks it for the list. If the holder
// leaves, clients reconnect after a random delay and one takes over. A holder can be unreachable (dead tab)
// and its id can't be taken back, so there are REG_N slots: try the next. localhost uses its own ids so dev
// tabs never block the real site. Every client pings the holder every 5 s; it drops rooms silent for
// REG_STALE ms (a host that vanished without a clean close leaves a half-open connection), and a room
// re-published under the same code replaces the older entry. REG_STALE is long because a host often leaves
// the tab to share the code (hidden tabs can't ping); it re-pings on return. A hidden tab never holds a slot:
// a frozen background tab (phones) keeps its peer id but never answers, and once every slot was held that way
// nobody could list rooms (v1 ids got stuck like that, hence v2).
const REG_P = /^(localhost|127\.)/.test(location.hostname) ? 'orcg-dev-reg' : 'orcg-v2-reg',
  REG_N = 3, // directory holder slots
  REG_JOIN_TIMEOUT = 3000, // ms to wait for a holder slot to answer before trying the next
  REG_STALE = 120000, // ms without a ping before the holder drops a room
  REG = {
    peer: null, // directory peer
    conn: null, // connection to the holder
    isReg: false, // this client holds the directory
    rooms: new Map(), // holder: code -> room info
    mine: null, // room this client publishes
    want: 0, // viewer wants the list
    cb: null, // viewer callback with the room list
    rtt: -1, // ms to the holder (-1 unknown)
    pt: 0, // ping interval id
    st: 0, // holder sweep interval id
    ping: null, // ping function (null until connected)
  };
// Private rooms are listed too (p:1) but never carry their code. ms = the host's RTT to the directory (-1
// unknown).
const regInfo = (r) => {
  if (!r || typeof r != 'object') {
    return null;
  }
  const p = r.p ? 1 : 0,
    code = p ? '' : netCleanCode(r.code);
  if (!p && code.length != NET_CODE_LEN) {
    return null;
  }
  const n = (x) => Math.max(0, Math.min(99, x | 0));
  return {
    code,
    p,
    ms: typeof r.ms == 'number' && r.ms >= 0 ? Math.min(9999, r.ms | 0) : -1,
    host: String(r.host || '')
      .replace(/[\u0000-\u001f<>]/g, '')
      .slice(0, 16),
    mode: n(r.mode),
    map: n(r.map),
    n: n(r.n),
    c: Math.max(2, Math.min(NET_MAXP, r.c | 0 || 4)),
    s: Math.min(NET_MAX_SPECTATORS, n(r.s)),
    live: r.live ? 1 : 0,
    v: r.v | 0,
  };
};
const regAll = () => [...REG.rooms.values()];
function regAccept(c) {
  c._seen = Date.now();
  c.on('data', (m) => {
    if (!m || typeof m != 'object') {
      return;
    }
    c._seen = Date.now();
    if (m.r == 'room') {
      const i = regInfo(m.room);
      if (i && (REG.rooms.has(c) || REG.rooms.size < 60)) {
        if (i.code) {
          for (const [k, o] of REG.rooms) {
            if (k !== c && o.code == i.code) {
              regDrop(k);
            }
          }
        }
        REG.rooms.set(c, i);
      } else {
        REG.rooms.delete(c);
      }
    } else if (m.r == 'list') {
      try {
        c.send({ r: 'rooms', rooms: regAll() });
      } catch (e) {}
    } else if (m.r == 'ping') {
      try {
        c.send({ r: 'pong', n: m.n });
      } catch (e) {}
    }
  });
  c.on('close', () => REG.rooms.delete(c));
  c.on('error', () => {});
}
function regDrop(k) {
  REG.rooms.delete(k);
  if (k !== 'self') {
    try {
      k.close();
    } catch (e) {}
  }
}
function regSweep() {
  const t = Date.now() - REG_STALE;
  for (const k of [...REG.rooms.keys()]) {
    if (k !== 'self' && !(k._seen > t)) {
      regDrop(k);
    }
  }
}
function regKill() {
  const p = REG.peer;
  clearInterval(REG.pt);
  REG.ping = null;
  clearInterval(REG.st);
  REG.peer = REG.conn = null;
  REG.isReg = false;
  REG.rtt = -1;
  REG.rooms.clear();
  if (p) {
    try {
      p.destroy();
    } catch (e) {}
  }
}
function regLost(p) {
  if (REG.peer !== p) {
    return;
  }
  regKill();
  if (REG.want || REG.mine) {
    setTimeout(regStart, 500 + Math.random() * 1500);
  }
}
function regPush() {
  const i = REG.mine && { ...REG.mine, ms: REG.rtt };
  if (REG.isReg) {
    if (i) {
      if (i.code) {
        for (const [k, o] of REG.rooms) {
          if (k !== 'self' && o.code == i.code) {
            regDrop(k);
          }
        }
      }
      REG.rooms.set('self', i);
    } else {
      REG.rooms.delete('self');
    }
  } else if (REG.conn && REG.conn.open) {
    try {
      REG.conn.send({ r: 'room', room: i });
    } catch (e) {}
  }
}
// Estimated ping to a listed host: its RTT to the directory plus ours (-1 if either is unknown).
const regPing = (r) => (r.ms < 0 || REG.rtt < 0 ? -1 : r.ms + REG.rtt);
function regAsk() {
  if (!REG.cb) {
    return;
  }
  if (REG.isReg) {
    REG.cb(regAll());
  } else if (REG.conn && REG.conn.open) {
    try {
      REG.conn.send({ r: 'list' });
    } catch (e) {}
  }
}
function regStart(i = 0) {
  if (REG.peer || typeof Peer == 'undefined' || !(REG.want || REG.mine)) {
    return;
  }
  if (document.hidden) {
    return regJoin(i);
  }
  const p = (REG.peer = new Peer(REG_P + i, netOpts()));
  let ok = 0;
  p.on('open', () => {
    ok = 1;
    REG.isReg = true;
    REG.rtt = 0;
    clearInterval(REG.st);
    REG.st = setInterval(regSweep, 5000);
    p.on('connection', regAccept);
    regPush();
    regAsk();
  });
  p.on('error', (e) => {
    if (ok) {
      return;
    }
    if (e.type == 'unavailable-id') {
      regKill();
      regJoin(i);
    } else {
      regLost(p);
    }
  });
  p.on('disconnected', () => {
    if (ok && !p.destroyed) {
      try {
        p.reconnect();
      } catch (e) {}
    }
  });
}
function regNext(p, i) {
  if (REG.peer !== p) {
    return;
  }
  if (i + 1 < REG_N) {
    regKill();
    regStart(i + 1);
  } else {
    regLost(p);
  }
}
function regJoin(i) {
  const p = (REG.peer = new Peer(netOpts()));
  // Give up on a silent holder slot quickly so a dead holder costs ~3 s per slot, not 7 s.
  setTimeout(() => {
    if (!(REG.conn && REG.conn.open)) {
      regNext(p, i);
    }
  }, REG_JOIN_TIMEOUT);
  p.on('open', () => {
    const c = (REG.conn = p.connect(REG_P + i, { reliable: true, serialization: 'json' }));
    const ping = () => {
      if (c.open) {
        try {
          c.send({ r: 'ping', n: performance.now() });
        } catch (e) {}
      }
    };
    c.on('open', () => {
      REG.ping = ping;
      ping();
      clearInterval(REG.pt);
      REG.pt = setInterval(ping, 5000);
      regPush();
      regAsk();
    });
    c.on('data', (m) => {
      if (!m) {
        return;
      }
      if (m.r == 'pong' && typeof m.n == 'number') {
        const v = Math.round(performance.now() - m.n),
          o = REG.rtt;
        REG.rtt = v;
        if (REG.mine && (o < 0 || Math.abs(v - o) >= 25)) {
          regPush();
        }
      } else if (m.r == 'rooms' && Array.isArray(m.rooms) && REG.cb) {
        REG.cb(m.rooms.map(regInfo).filter(Boolean));
      }
    });
    c.on('close', () => regLost(p));
    c.on('error', () => {});
  });
  p.on('error', (e) => {
    if (!(REG.conn && REG.conn.open)) {
      e.type == 'peer-unavailable' ? regLost(p) : regNext(p, i);
    }
  });
}
// Hidden: a holder hands its slot over (clients reconnect, one takes it) and stays on as a client.
// Visible again: ping and re-publish at once, so the holder hears from us before REG_STALE.
document.addEventListener('visibilitychange', () => {
  if (!REG.peer) {
    return;
  }
  if (document.hidden) {
    if (REG.isReg) {
      regKill();
      regStart();
    }
  } else if (REG.ping) {
    REG.ping();
    regPush();
  }
});
// Host: publish (null withdraws) this room. Viewer: regList(cb) asks for rooms (call again to refresh),
// regStop() when done.
function regSet(info) {
  const had = REG.mine;
  REG.mine = info;
  if (info) {
    regStart();
  }
  regPush();
  if (!info && had && !REG.want) {
    regKill();
  }
}
function regList(cb) {
  REG.want = 1;
  REG.cb = cb;
  if (REG.peer) {
    regAsk();
  } else {
    regStart();
  }
}
function regStop() {
  REG.want = 0;
  REG.cb = null;
  if (!REG.mine) {
    regKill();
  }
}

// Host migration. The host keeps broadcasting the takeover order of guests (best ping first). When it is
// lost, every guest walks that order: the first takes over under a deterministic peer id, the rest rejoin it
// normally. The match can't continue (only the host simulates it), so the room is rebuilt and everyone lands
// in the waiting room.
// Spectators go last so a player is preferred as successor.
const netOrder = () => {
  const spectatorRank = (slot) => (NET.isSpec(slot) ? 1 : 0);
  return [...NET.conns]
    .sort(
      (a, b) =>
        spectatorRank(a[0]) - spectatorRank(b[0]) || (a[1]._rtt || 9999) - (b[1]._rtt || 9999) || a[0] - b[0]
    )
    .map(([slot]) => slot);
};
const netHostId = (code, gen, slot) => NET_ID + code + '-' + gen + '-' + slot,
  NET_MIGRATE_WAIT = 15000, // ms a guest keeps retrying a successor
  NET_GRACE = 10000, // ms guests keep dialing the original id after a host refresh
  NET_TRY = 4000; // per-attempt timeout while migrating, so a dead peer id can't stall a retry loop
// Successor: open the peer the others expect (generation gen, our old slot) and start hosting as slot 0.
function netPromote(code, gen, slot, cap, cb) {
  const peer = new Peer(netHostId(code, gen, slot), netOpts());
  let done = false;
  peer.on('open', () => {
    done = true;
    NET.role = 'host';
    NET.peer = peer;
    NET.code = code;
    NET.slot = 0;
    NET.cap = cap;
    NET.gen = gen;
    NET.started = false;
    NET.succ = [];
    netStartWatch();
    netClaim(code);
    cb(null);
  });
  peer.on('error', (e) => {
    if (!done) {
      done = true;
      try {
        peer.destroy();
      } catch (x) {}
      cb(netErr(e));
    }
  });
  peer.on('disconnected', () => {
    if (done && !peer.destroyed) {
      try {
        peer.reconnect();
      } catch (e) {}
    }
  });
  peer.on('connection', hostAccept);
}
// The new host also tries to take the room's original id back (the server releases the old one after a while)
// so the code and shared links keep working. Retried every 5 s.
function netClaim(code, tries = 0) {
  if (NET.role != 'host' || NET.code !== code || NET.alias || tries > 20) {
    return;
  }
  const p = new Peer(NET_ID + code, netOpts());
  p.on('open', () => {
    if (NET.role != 'host' || NET.code !== code || NET.alias) {
      try {
        p.destroy();
      } catch (e) {}
      return;
    }
    NET.alias = p;
    p.on('connection', hostAccept);
  });
  p.on('error', (e) => {
    if (NET.alias === p) {
      return;
    }
    try {
      p.destroy();
    } catch (x) {}
    if (e.type == 'unavailable-id') {
      setTimeout(() => netClaim(code, tries + 1), 5000);
    }
  });
  p.on('disconnected', () => {
    if (NET.alias === p && !p.destroyed) {
      try {
        p.reconnect();
      } catch (e) {}
    }
  });
}
// Guest whose host is gone. cb(err) or cb(null,'host'|'guest'). A host that only refreshed returns under the
// same code within seconds, so unless it said goodbye (left=true) guests first keep dialing the original id
// for NET_GRACE ms (cb(null,'back') when it answers), then walk the succession order.
function netMigrate(name, cb, left) {
  const order = NET.succ.slice(),
    code = NET.code,
    gen = NET.gen + 1,
    me = NET.slot,
    cap = NET.cap;
  netClose();
  const next = (i) => {
    if (i >= order.length) {
      return cb('host');
    }
    const s = order[i];
    if (s == me) {
      return netPromote(code, gen, s, cap, (er) => (er ? next(i + 1) : cb(null, 'host')));
    }
    const t0 = performance.now(),
      dial = () =>
        netJoin(
          code,
          name,
          (er) => {
            if (!er) {
              return cb(null, 'guest');
            }
            if (er == 'notfound' || er == 'offline' || er == 'error') {
              if (performance.now() - t0 < NET_MIGRATE_WAIT) {
                setTimeout(dial, 1000);
              } else {
                next(i + 1);
              }
            } else {
              cb(er);
            }
          },
          netHostId(code, gen, s),
          NET_TRY
        );
    dial();
  };
  const g0 = performance.now(),
    retry = () =>
      netJoin(
        code,
        name,
        (er) => {
          if (!er) {
            return cb(null, 'back');
          }
          if (er == 'notfound' || er == 'offline' || er == 'error') {
            if (performance.now() - g0 < NET_GRACE) {
              setTimeout(retry, 1000);
            } else {
              next(0);
            }
          } else {
            cb(er);
          }
        },
        undefined,
        NET_TRY
      );
  left ? next(0) : retry();
}
