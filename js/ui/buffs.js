// Buff (top right) and debuff (top left) indicators.
const BF = {};
let bfHover = null;
function buffList() {
  const L = [],
    s = (x) => dec(x / TS),
    f1 = rt;
  for (const b of BUFFS) {
    b.fn(L, s, f1);
  }
  L.push(...debuffList(s));
  return L;
}
// State every player can carry, whatever their class.
defBuffs(14, (L, s, f1) => {
  if (P.sh >= 1) {
    L.push({
      id: 'sh',
      ic: '🛡',
      n: tl('buff.shield'),
      v: '' + nr(P.sh),
      t: null,
      c: '#6ab0ff',
      tip: tl('buff.shield_absorbs_the_next_damage_lasts', [nr(P.sh)]),
    });
  }
});
defBuffs(58, (L, s, f1) => {
  for (const r of P.regs || []) {
    const it = ITEM_BY_ID[r.id];
    L.push({
      id: 'it_' + r.id,
      ic: it.ic,
      n: it.n,
      v: '',
      t: r.t,
      T: it.act.t * TS,
      c: '#7fd0ff',
      tip: tl('buff.mana_per_second_remaining_s', [it.n, r.hp ? tl('buff.health_and', [r.hp]) : '', r.mp, s(r.t)]),
    });
  }
  if (P.unt > 0) {
    L.push({
      id: 'unt',
      ic: '💨',
      n: tl('buff.untargetable'),
      v: '',
      t: P.unt,
      T: (ITEM_BY_ID.light_leather?.act?.t || 1.5) * TS,
      c: '#c8b090',
      tip: tl('buff.untargetable_enemies_can_t_target_or', [s(P.unt)]),
    });
  }
});
// Debuffs any class can inflict.
defDebuff({
  id: 'stun',
  read: (proxy) => (proxy._st > 0 ? [proxy._st] : null),
  view: (values, formatSeconds, timeLeft) => ({
    ic: '💫',
    n: tl('debuff.stun_name'),
    v: '',
    c: '#ffd84a',
    tip: tl('debuff.stun', [formatSeconds(timeLeft)]),
  }),
});
defDebuff({
  id: 'root',
  read: (proxy) => (proxy._rt > 0 ? [proxy._rt] : null),
  view: (values, formatSeconds, timeLeft) => ({
    ic: '⛓️',
    n: tl('debuff.root_name'),
    v: '',
    c: '#c8a060',
    tip: tl('debuff.root', [formatSeconds(timeLeft)]),
  }),
});
// Total movement slow from every source, after the player's slow resistance.
defDebuff({
  id: 'slow',
  read: (proxy, pl) => {
    if (!isSlowed(proxy)) {
      return null;
    }
    const lost = 1 - slowResisted(pl, moveSlow(proxy));
    if (lost <= 0) {
      return null;
    }
    const timerFields = ['slow', 'slow2', ...STATUS.flatMap((status) => status.holds || [])];
    const timeLeft = Math.max(0, ...timerFields.map((field) => proxy[field] || 0));
    return [timeLeft, lost];
  },
  view: ([lost], formatSeconds, timeLeft) => ({
    ic: '🐌',
    n: tl('debuff.slow_name'),
    v: '−' + nr(lost * 100) + '%',
    c: '#70b8ff',
    tip: tl('debuff.slow', [nr(lost * 100), formatSeconds(timeLeft)]),
  }),
});
defDebuff({
  id: 'poison',
  read: (proxy) => (proxy.pz.length ? [Math.max(...proxy.pz.map((poison) => poison.t))] : null),
  view: (values, formatSeconds, timeLeft) => ({
    ic: '🧪',
    n: tl('debuff.poison_name'),
    v: '',
    c: '#6fe04a',
    tip: tl('debuff.poison', [formatSeconds(timeLeft)]),
  }),
});
// Damage over time other than the fire burn, which has its own icon.
defDebuff({
  id: 'dot',
  read: (proxy) => {
    const dots = proxy.dots.filter((dot) => !dot.fs && dot.n > 0);
    if (!dots.length) {
      return null;
    }
    return [Math.max(...dots.map((dot) => (dot.n - 1) * dot.iv + dot.t))];
  },
  view: (values, formatSeconds, timeLeft) => ({
    ic: '🩸',
    n: tl('debuff.dot_name'),
    v: '',
    c: '#d05040',
    tip: tl('debuff.dot', [formatSeconds(timeLeft)]),
  }),
});
// Longest time seen for each active debuff: the full length of its timer bar.
const DEBUFF_FULL = {};
// Buff entries of the registered debuffs of the viewed player; formatSeconds formats a time left.
function debuffList(formatSeconds) {
  // Only the host has the arena target; guests and replays use the rows received in the snapshot.
  const rows = P.pvpE && NET.role != 'guest' ? readDebuffs(P) : P.debuffs || [];
  const entries = [];
  for (const [id, timeLeft, ...values] of rows) {
    const debuff = DEBUFFS.find((candidate) => candidate.id === id);
    if (!debuff) {
      continue;
    }
    const previous = DEBUFF_FULL[id];
    const isRenewed = !previous || timeLeft > previous.last;
    const full = isRenewed ? timeLeft : previous.full;
    DEBUFF_FULL[id] = { full, last: timeLeft };
    entries.push({
      ...debuff.view(values, formatSeconds, timeLeft),
      id: 'db_' + id,
      t: timeLeft,
      T: full,
      debuff: true,
    });
  }
  return entries;
}
// Draws every entry of buffList into its column.
function renderBuffs() {
  const L = buffList(),
    seen = {};
  for (const b of L) {
    seen[b.id] = 1;
    let el = BF[b.id];
    if (!el) {
      el = document.createElement('div');
      el.className = 'bf';
      el.innerHTML = '<b></b><span></span><em></em><i></i>';
      const id = b.id;
      el.addEventListener('pointerenter', (e) => {
        if (e.pointerType == 'mouse') {
          bfHover = id;
        }
      });
      el.addEventListener('pointerleave', (e) => {
        if (e.pointerType != 'mouse') {
          return;
        }
        bfHover = null;
        TP.style.display = 'none';
      });
      $(b.debuff ? 'debuffs' : 'buffs').appendChild(el);
      BF[id] = el;
    }
    const c = el.children;
    txt(c[0], b.ic);
    txt(c[1], b.n + (b.v ? ' ' + b.v : ''));
    txt(c[2], b.t != null ? Math.ceil(b.t / TS) + 's' : '');
    css(c[3], 'width', (b.t != null ? Math.max(0, Math.min(1, b.t / b.T)) * 100 : 100).toFixed(1) + '%');
    css(c[3], 'background', b.c);
    if (bfHover == b.id) {
      TP.innerHTML = b.tip;
      TP.style.display = 'block';
      const r = el.getBoundingClientRect();
      TP.style.bottom = 'auto';
      TP.style.top = r.bottom + 6 + 'px';
      TP.style.left = Math.min(innerWidth - 140, r.left + r.width / 2) + 'px';
    }
  }
  for (const id in BF) {
    if (!seen[id]) {
      if (bfHover == id) {
        bfHover = null;
        TP.style.display = 'none';
      }
      BF[id].remove();
      delete BF[id];
    }
  }
}
