// Surrender / remake / back-to-lobby votes (arena, online co-op). Every connected human must say yes; any "no" or
// 20 s without an answer cancels it. Solo: just a confirm.
// Guests send {t:'vote',a:'sur'|'rem'|'lob'|'y'|'n'} to the host, which owns the tally and broadcasts it:
// {t:'vote',k,by,y,n,tm,tg} while open, {t:'vote',k:'',r,msg} when done (msg = kind that passed; clients show VT_DONE).
// Kick vote: guests send {t:'vote',a:'kick',s:targetSlot}; it passes with a strict majority of the humans other than
// the target (the target may also be a bot) (a "no" only cancels it from the starter), and the host then drops the target (see voteKickApply).
const VOTE = { on: 0, k: '', by: '', yes: new Set(), no: new Set(), target: -1, t0: 0, iv: 0, view: null };
// i18n keys per vote kind (VT_NAME also lists the valid kinds): prompt / result.
const VT_NAME = {
    sur: 'skill.vote_to_surrender',
    rem: 'skill.vote_to_restart',
    lob: 'skill.vote_to_lobby',
    kick: 'vote.kick_prompt',
  },
  VT_DONE = {
    sur: 'vote.surrendered',
    rem: 'vote.restart_passed',
    lob: 'vote.back_to_lobby_passed',
    kick: 'vote.kick_passed',
  };
const voteKickTargetIsBot = (slot) => PL.some((p) => p.slot == slot && p.bot && !p.gone);
// A kick target is a connected human or a bot still in the match.
const voteKickTargetAlive = (slot) => voteSlots().includes(slot) || voteKickTargetIsBot(slot);
// Humans need two other voters (so it is a real vote); a bot only needs one human to vote.
const voteKickMinVoters = (slot) => (voteKickTargetIsBot(slot) ? 1 : 2);
// True if `targetSlot` can be put to a kick vote right now (never the host or yourself).
function voteKickAllowed(targetSlot) {
  if (!Number.isInteger(targetSlot) || targetSlot <= 0 || targetSlot == NET.slot) {
    return false;
  }
  const voterCount = voteSlots().filter((slot) => slot != targetSlot).length;
  return voteKickTargetAlive(targetSlot) && voterCount >= voteKickMinVoters(targetSlot);
}
// Kick vote limits (host-side): one per player per minute (as starter and as target), and a pause between votes.
const VOTE_KICK = {
  playerCooldownMs: 60000, // a slot may start one kick vote, and be the target of one, per this time
  gapMs: 10000, // pause after a kick vote ends before the next one can start
  lastEnd: -Infinity, // when the last kick vote ended
  startedAt: new Map(), // 'starter:<slot>' / 'target:<slot>' -> when that slot last took part in a kick vote
};
// Reason keys sent to the starter when their kick vote is refused (text: tl(VOTE_KICK_WHY[why], [seconds])).
const VOTE_KICK_WHY = {
  gap: 'vote.kick_wait_gap',
  starter: 'vote.kick_wait_starter',
  target: 'vote.kick_wait_target',
};
function voteKickReset() {
  VOTE_KICK.lastEnd = -Infinity;
  VOTE_KICK.startedAt.clear();
}
// Returns {why, secs} if this kick vote may not start yet, or null if it may.
function voteKickBlocked(starterSlot, targetSlot) {
  const now = performance.now();
  const gapLeftMs = VOTE_KICK.lastEnd + VOTE_KICK.gapMs - now;
  if (gapLeftMs > 0) {
    return { why: 'gap', secs: Math.ceil(gapLeftMs / 1000) };
  }
  const limits = [
    ['starter', 'starter:' + starterSlot],
    ['target', 'target:' + targetSlot],
  ];
  for (const [why, key] of limits) {
    const startedAt = VOTE_KICK.startedAt.get(key);
    const leftMs = startedAt == null ? 0 : startedAt + VOTE_KICK.playerCooldownMs - now;
    if (leftMs > 0) {
      return { why, secs: Math.ceil(leftMs / 1000) };
    }
  }
  return null;
}
// Host: tells the starter (host: shows locally) why their kick vote was refused.
function voteKickRefuse(starterSlot, blocked) {
  if (starterSlot == NET.slot) {
    showMsg(tl(VOTE_KICK_WHY[blocked.why], [blocked.secs]), 2500);
    return;
  }
  netSend(NET.conns.get(starterSlot), { t: 'vote', k: '', r: 0, msg: '', why: blocked.why, secs: blocked.secs });
}
// Slots allowed to answer the open vote (the kick target never votes on their own kick).
const voteVoters = () => voteSlots(VOTE.team).filter((slot) => slot != VOTE.target);
// Strict majority of `voterCount`.
const voteMajority = (voterCount) => Math.floor(voterCount / 2) + 1;
const voteSlots = (tm) =>
  PL.filter((p) => !p.bot && !p.gone && (tm == null || tm < 0 || p.team === tm)).map((p) => p.slot);
// Arena surrender: FFA needs no vote (just a confirm); in teams only the surrendering player's team votes.
const voteFFA = () => ARENA.on && ARENA.mode == 1,
  voteTeamed = (k) => k == 'sur' && ARENA.on && ARENA.mode != 1;
// Online FFA with exactly two players (a duel): surrendering ends the match for both, back to the lobby.
const voteIsDuel = () => ONLINE() && voteFFA() && PL.filter((p) => !p.gone).length == 2;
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
function voteDraw(k, by, yes, n, target = -1) {
  const d = voteUI();
  if (!k) {
    VOTE.shownKind = '';
    d.style.display = 'none';
    return;
  }
  VOTE.shownKind = k;
  const mine = yes.includes(NET.slot),
    isTarget = k == 'kick' && NET.slot == target,
    targetName = plName(PL.find((p) => p.slot == target)),
    t = d.querySelector('.vt-t'),
    b = d.querySelector('.vt-b');
  t.innerHTML =
    '🗳 <b>' + tl(VT_NAME[k], [targetName]) + '</b><br><small>' + tl('vote.votes_in_favor', [yes.length, n]) + '</small>';
  if (isTarget) {
    b.innerHTML = '';
  } else if (mine) {
    b.innerHTML = '<button data-a="n">' + tl('lobby.cancel') + '</button>';
  } else {
    b.innerHTML = '<button data-a="y">' + tl('vote.yes') + '</button><button data-a="n">' + tl('vote.no') + '</button>';
  }
  d.style.display = '';
}
// Host
function voteSync() {
  const y = [...VOTE.yes],
    n = voteVoters().length;
  netBroadcast({ t: 'vote', k: VOTE.k, by: VOTE.by, y, n, tm: VOTE.team, tg: VOTE.target });
  voteDraw(VOTE.k, VOTE.by, y, n, VOTE.target);
}
// Host: kicks a guest out of the room (tells them, frees the slot, bans their name until the room closes);
// a bot is just removed from the match and the room.
function voteKickApply(targetSlot) {
  if (voteKickTargetIsBot(targetSlot)) {
    dropPlayer(targetSlot, true);
    lobbyDropBot(targetSlot);
    return;
  }
  const conn = NET.conns.get(targetSlot);
  const targetPlayer = PL.find((p) => p.slot == targetSlot);
  if (!conn) {
    return;
  }
  if (targetPlayer && targetPlayer.name) {
    NET.kickedNames.add(String(targetPlayer.name).trim().toLowerCase());
  }
  netSend(conn, { t: 'kick' });
  NET.conns.delete(targetSlot);
  NET.on.leave(targetSlot);
  setTimeout(() => {
    try {
      conn.close();
    } catch (e) {}
  }, 300);
}
function voteEnd(ok, why) {
  if (!VOTE.on) {
    return;
  }
  const k = VOTE.k;
  const kickTarget = VOTE.target;
  clearInterval(VOTE.iv);
  VOTE.on = 0;
  VOTE.k = '';
  VOTE.target = -1;
  if (k == 'kick') {
    VOTE_KICK.lastEnd = performance.now();
  }
  netBroadcast({ t: 'vote', k: '', r: ok ? 1 : 0, msg: ok ? k : '' });
  voteDraw('');
  if (!ok || !voteCan()) {
    return;
  }
  showMsg(lk(VT_DONE[k]), 1800);
  if (k == 'kick') {
    voteKickApply(kickTarget);
  } else if (k == 'sur' || k == 'lob') {
    backToRoom();
  } else {
    remakeNow();
  }
}
function voteCheck() {
  if (!VOTE.on) {
    return;
  }
  const s = voteVoters();
  if (!voteCan()) {
    return voteEnd(0, 'canceled');
  }
  if (!s.includes(VOTE.starter)) {
    return voteEnd(0, 'canceled');
  }
  if (VOTE.k == 'kick') {
    const yesCount = s.filter((x) => VOTE.yes.has(x)).length;
    const noCount = s.filter((x) => VOTE.no.has(x)).length;
    const needed = voteMajority(s.length);
    if (!voteKickTargetAlive(VOTE.target) || s.length < voteKickMinVoters(VOTE.target)) {
      return voteEnd(0, 'canceled');
    }
    if (yesCount >= needed) {
      return voteEnd(1);
    }
    if (noCount > s.length - needed) {
      return voteEnd(0, 'rejected');
    }
  } else if (s.length && s.every((x) => VOTE.yes.has(x))) {
    voteEnd(1);
    return;
  }
  if (performance.now() - VOTE.t0 > 20000) {
    voteEnd(0, 'expired');
  }
}
// Opens a vote; if one of the same kind is already open, the request counts as a yes from that player.
// For a kick, `target` is the slot to expel (a human guest or a bot, never the starter; see voteKickAllowed).
function voteOpen(k, slot, target = -1) {
  if (VOTE.on && VOTE.k == k) {
    const sameTarget = k != 'kick' || VOTE.target == target;
    if (sameTarget) {
      voteCast(slot, true);
    }
    return;
  }
  if (VOTE.on || !VT_NAME[k] || !voteCan() || !voteSlots().includes(slot)) {
    return;
  }
  if (k == 'kick') {
    if (target == slot || !voteKickAllowed(target)) {
      return;
    }
    const isOnlyHuman = voteSlots().length == 1;
    if (voteKickTargetIsBot(target) && isOnlyHuman) {
      // Bots vs a single player: nobody to vote, so it is instant and skips the cooldowns.
      voteKickApply(target);
      showMsg(lk(VT_DONE.kick), 1800);
      return;
    }
    const blocked = voteKickBlocked(slot, target);
    if (blocked) {
      voteKickRefuse(slot, blocked);
      return;
    }
    const now = performance.now();
    VOTE_KICK.startedAt.set('starter:' + slot, now);
    VOTE_KICK.startedAt.set('target:' + target, now);
  }
  const pl = PL.find((o) => o.slot == slot);
  VOTE.team = voteTeamed(k) ? pl.team : -1;
  VOTE.on = 1;
  VOTE.k = k;
  VOTE.target = k == 'kick' ? target : -1;
  VOTE.no = new Set();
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
  if (!VOTE.on || !voteVoters().includes(slot)) {
    return;
  }
  if (!yes && VOTE.k == 'kick' && slot != VOTE.starter) {
    VOTE.yes.delete(slot);
    VOTE.no.add(slot);
    voteSync();
    voteCheck();
    return;
  }
  if (!yes) {
    return voteEnd(0);
  }
  VOTE.no.delete(slot);
  VOTE.yes.add(slot);
  voteSync();
  voteCheck();
}
function voteHostRecv(slot, m) {
  if (!rl(slot, 'vote', 2, 3)) {
    return;
  }
  if (m.a == 'sur' && voteFFA() && !voteIsDuel() && voteCan() && voteSlots().includes(slot)) {
    // FFA with 3+ players: only the surrendering guest leaves, for the lobby
    surrenderToRoom(slot);
  } else if (m.a == 'sur' && voteIsDuel() && voteCan() && voteSlots().includes(slot)) {
    // Duel surrender needs no vote
    showMsg(lk(VT_DONE.sur), 1800);
    backToRoom();
  } else if (m.a == 'sur' || m.a == 'rem' || m.a == 'lob') {
    voteOpen(m.a, slot);
  } else if (m.a == 'kick') {
    voteOpen('kick', slot, m.s);
  } else if (m.a == 'y' || m.a == 'n') {
    voteCast(slot, m.a == 'y');
  }
}
// Guest: tally from the host
function voteGuestRecv(m) {
  if (Object.hasOwn(VOTE_KICK_WHY, m.why)) {
    showMsg(tl(VOTE_KICK_WHY[m.why], [m.secs | 0]), 2500);
    return;
  }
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
      m.n | 0,
      Number.isInteger(m.tg) ? m.tg : -1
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
    if (ONLINE()) {
      if (!confirm(tl('vote.confirm_surrender_lobby'))) {
        return;
      }
      if (NET.role != 'host') {
        netSend(NET.conn, { t: 'vote', a: 'sur' });
        return;
      }
      // The host owns the match: its surrender ends it for everyone
      showMsg(lk(VT_DONE.sur), 1800);
      backToRoom();
      return;
    }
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
// Local player asks to kick a guest (the host counts the votes).
function voteRequestKick(targetSlot) {
  if (!voteCan() || !ONLINE()) {
    return;
  }
  const guestSeesVote = NET.role == 'guest' && VOTE.view && VOTE.view.style.display != 'none';
  if (VOTE.on || guestSeesVote) {
    showMsg(lk('vote.already_in_progress'), 1800);
    return;
  }
  if (NET.role == 'host') {
    voteOpen('kick', NET.slot, targetSlot);
  } else {
    netSend(NET.conn, { t: 'vote', a: 'kick', s: targetSlot });
  }
}
