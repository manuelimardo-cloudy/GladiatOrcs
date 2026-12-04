// Surrender / remake / back-to-lobby votes (arena, online co-op). Every connected human must say yes; any "no" or
// 20 s without an answer cancels it. Solo: just a confirm.
// Guests send {t:'vote',a:'sur'|'rem'|'lob'|'y'|'n'} to the host, which owns the tally and broadcasts it:
// {t:'vote',k,by,y,n,tm} while open, {t:'vote',k:'',r,msg} when done (msg = kind that passed; clients show VT_DONE).
const VOTE = { on: 0, k: '', by: '', yes: new Set(), t0: 0, iv: 0, view: null };
// i18n keys per vote kind (VT_NAME also lists the valid kinds): prompt / result.
const VT_NAME = { sur: 'skill.vote_to_surrender', rem: 'skill.vote_to_restart', lob: 'skill.vote_to_lobby' },
  VT_DONE = { sur: 'vote.surrendered', rem: 'vote.restart_passed', lob: 'vote.back_to_lobby_passed' };
const voteSlots = (tm) =>
  PL.filter((p) => !p.bot && !p.gone && (tm == null || tm < 0 || p.team === tm)).map((p) => p.slot);
// Arena surrender: FFA needs no vote (just a confirm); in teams only the surrendering player's team votes.
const voteFFA = () => ARENA.on && ARENA.mode == 1,
  voteTeamed = (k) => k == 'sur' && ARENA.on && ARENA.mode != 1;
const voteCan = () => (state == 'play' || state == 'rest' || state == 'shop') && !REPLAY.on;
function voteUI() {
  if (VOTE.view) {
    return VOTE.view;
  }
  const d = document.createElement('div');
  d.id = 'vt';
  d.style.cssText =
    'position:fixed;bottom:20px;right:32px;z-index:9;background:#14110f;border:2px solid #c9a24b;border-radius:8px;padding:10px 16px;text-align:center;color:#eee;display:none;font:inherit';
  d.innerHTML =
    '<div class="vt-t"></div><div class="vt-b" style="display:flex;gap:8px;justify-content:center;margin-top:8px"></div>';
  document.body.appendChild(d);
  d.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const b = e.target.closest('button');
    if (b) {
      voteAnswer(b.dataset.a == 'y');
    }
  });
  return (VOTE.view = d);
}
function voteDraw(k, by, yes, n) {
  const d = voteUI();
  if (!k) {
    VOTE.shownKind = '';
    d.style.display = 'none';
    return;
  }
  VOTE.shownKind = k;
  const mine = yes.includes(NET.slot),
    t = d.querySelector('.vt-t'),
    b = d.querySelector('.vt-b');
  t.innerHTML = '🗳 <b>' + tl(VT_NAME[k]) + '</b><br><small>' + tl('vote.votes_in_favor', [yes.length, n]) + '</small>';
  b.innerHTML = mine
    ? '<button data-a="n">' + tl('lobby.cancel') + '</button>'
    : '<button data-a="y">' + tl('vote.yes') + '</button><button data-a="n">' + tl('vote.no') + '</button>';
  d.style.display = '';
}
// Host
function voteSync() {
  const y = [...VOTE.yes],
    n = voteSlots(VOTE.team).length;
  netBroadcast({ t: 'vote', k: VOTE.k, by: VOTE.by, y, n, tm: VOTE.team });
  voteDraw(VOTE.k, VOTE.by, y, n);
}
function voteEnd(ok, why) {
  if (!VOTE.on) {
    return;
  }
  const k = VOTE.k;
  clearInterval(VOTE.iv);
  VOTE.on = 0;
  VOTE.k = '';
  netBroadcast({ t: 'vote', k: '', r: ok ? 1 : 0, msg: ok ? k : '' });
  voteDraw('');
  if (!ok || !voteCan()) {
    return;
  }
  showMsg(lk(VT_DONE[k]), 1800);
  if (k == 'sur' || k == 'lob') {
    backToRoom();
  } else {
    remakeNow();
  }
}
function voteCheck() {
  if (!VOTE.on) {
    return;
  }
  const s = voteSlots(VOTE.team);
  if (!voteCan()) {
    return voteEnd(0, 'canceled');
  }
  if (!s.includes(VOTE.starter)) {
    return voteEnd(0, 'canceled');
  }
  if (s.length && s.every((x) => VOTE.yes.has(x))) {
    voteEnd(1);
  } else if (performance.now() - VOTE.t0 > 20000) {
    voteEnd(0, 'expired');
  }
}
// Opens a vote; if one of the same kind is already open, the request counts as a yes from that player.
function voteOpen(k, slot) {
  if (VOTE.on && VOTE.k == k) {
    voteCast(slot, true);
    return;
  }
  if (VOTE.on || !VT_NAME[k] || !voteCan() || !voteSlots().includes(slot)) {
    return;
  }
  const pl = PL.find((o) => o.slot == slot);
  VOTE.team = voteTeamed(k) ? pl.team : -1;
  VOTE.on = 1;
  VOTE.k = k;
  VOTE.starter = slot;
  VOTE.by = plName(pl);
  VOTE.yes = new Set([slot]);
  VOTE.t0 = performance.now();
  clearInterval(VOTE.iv);
  VOTE.iv = setInterval(voteCheck, 500);
  voteSync();
  voteCheck();
}
function voteCast(slot, yes) {
  if (!VOTE.on || !voteSlots(VOTE.team).includes(slot)) {
    return;
  }
  if (!yes) {
    return voteEnd(0);
  }
  VOTE.yes.add(slot);
  voteSync();
  voteCheck();
}
function voteHostRecv(slot, m) {
  if (!rl(slot, 'vote', 2, 3)) {
    return;
  }
  if (m.a == 'sur' || m.a == 'rem' || m.a == 'lob') {
    voteOpen(m.a, slot);
  } else if (m.a == 'y' || m.a == 'n') {
    voteCast(slot, m.a == 'y');
  }
}
// Guest: tally from the host
function voteGuestRecv(m) {
  if (m.k && VT_NAME[m.k] && Array.isArray(m.y)) {
    if (m.tm >= 0 && LP && LP.team !== m.tm) {
      voteDraw('');
      return;
    }
    voteDraw(
      m.k,
      String(m.by || '')
        .slice(0, 16)
        .replace(/[<>&"']/g, ''),
      m.y.filter(Number.isInteger),
      m.n | 0
    );
    return;
  }
  voteDraw('');
  if (m.r && Object.hasOwn(VT_DONE, m.msg)) {
    showMsg(tl(VT_DONE[m.msg]), 1800);
  }
}
// Local player asks for a vote / answers one.
function voteAnswer(yes) {
  if (NET.role == 'host') {
    voteCast(NET.slot, yes);
  } else if (NET.role == 'guest') {
    netSend(NET.conn, { t: 'vote', a: yes ? 'y' : 'n' });
  }
}
function voteRequest(k) {
  if (!voteCan() || (k == 'lob' && !ONLINE())) {
    return;
  }
  const guestSeesVote = NET.role == 'guest' && VOTE.view && VOTE.view.style.display != 'none';
  const sameKindOpen = VOTE.on ? VOTE.k == k : guestSeesVote && VOTE.shownKind == k;
  if (sameKindOpen && ONLINE()) {
    // Same vote requested at once: treat it as a yes
    voteAnswer(true);
    return;
  }
  if (VOTE.on || guestSeesVote) {
    return showMsg(lk('vote.already_in_progress'), 1800);
  }
  if (k == 'sur' && voteFFA()) {
    if (confirm(tl('vote.confirm_surrender'))) {
      showMenu();
    }
    return;
  }
  const tm = voteTeamed(k) && LP ? LP.team : -1,
    solo = !ONLINE() || (NET.role == 'host' && voteSlots(tm).length < 2);
  if (
    solo &&
    !confirm(tl(k == 'sur' ? 'vote.confirm_surrender' : k == 'lob' ? 'vote.confirm_lobby' : 'vote.confirm_restart'))
  ) {
    return;
  }
  if (!voteCan()) {
    return;
  }
  if (!ONLINE()) {
    if (k == 'sur') {
      showMenu();
    } else {
      reset(P.w);
    }
    return;
  }
  if (NET.role == 'host') {
    voteOpen(k, NET.slot);
  } else {
    netSend(NET.conn, { t: 'vote', a: k });
  }
}
