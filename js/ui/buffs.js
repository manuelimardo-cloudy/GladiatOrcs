// Buff indicator.
const BF = {};
let bfHover = null;
function buffList() {
  const L = [],
    s = (x) => dec(x / TS),
    f1 = rt;
  for (const b of BUFFS) {
    b.fn(L, s, f1);
  }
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
defBuffs(60, (L, s, f1) => {
  const bn = auraVal(P, 'banner'),
    vp = auraVal(P, 'vamp');
  if (bn) {
    L.push({
      id: 'bn',
      ic: '🚩',
      n: tl('buff.banner'),
      v: '+' + pct(bn),
      t: null,
      c: '#ffd860',
      tip: tl('buff.victory_banner_damage', [pct(bn)]),
    });
  }
  if (vp) {
    L.push({
      id: 'vd',
      ic: '🪆',
      n: tl('buff.voodoo'),
      v: '+' + pct(vp),
      t: null,
      c: '#c060e0',
      tip: tl('buff.voodoo_doll_head_you_steal_of', [pct(vp)]),
    });
  }
});
function renderBuffs() {
  const L = buffList(),
    box = $('buffs'),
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
      box.appendChild(el);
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
