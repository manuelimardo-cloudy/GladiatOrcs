// Shop catalog (built from shop.js), item effects, inventory and item tooltips.
// Items are edited in shop.js; this file translates and validates that table.
const shopError = (m) => {
  if (typeof gameError == 'function') {
    gameError('shop.js: ' + m);
  } else {
    console.error('shop.js: ' + m);
  }
};
const ITEM_STATS = {
  damage: 'dmg',
  power: 'ap',
  strength: 'str',
  agility: 'agi',
  intelligence: 'int',
  defense: 'def',
  health: 'max',
  mana: 'mmp',
  moveSpeed: 'msB',
  attackSpeed: 'as',
  healthPerSecond: 'hpR',
  manaPerSecond: 'mpR',
  regenMana: 'mpRp',
  experience: 'xpB',
  block: 'block',
  manaPerStrike: 'manaHit',
  stealHealthAura: 'vamp',
  damageAura: 'banner',
};
// Per shop.js type: [key in ACTIVES, {shop.js field: internal name}, required fields].
const ITEM_ACTS = {
  potion: ['potion', { health: 'hp', mana: 'mp' }, []],
  regeneration: ['regen', { duration: 't', health: 'hp', mana: 'mp' }, ['duration']],
  charges: ['charges', { manaPerCharge: 'per', chargesMax: 'max' }, ['manaPerCharge', 'chargesMax']],
  heal: ['heal', { percent: 'pct' }, ['percent']],
  roll: ['roll', { duration: 't' }, ['duration']],
  flash: ['flash', { distance: 'dist' }, ['distance']],
};
const isNum = (v) => typeof v == 'number' && isFinite(v);
// Translated shop text by key, falling back to the shop.js text (English).
const tlOr = (k, fb) => {
  const s = tl(k);
  return s === k ? fb : s;
};
// Replaces {field} and {field%} in the texts with the item numbers.
const itemText = (s, o, id) =>
  String(s || '').replace(/\{(\w+)(%?)\}/g, (all, k, p) => {
    const v = o.active?.[k] ?? o.stats?.[k] ?? (k == 'BLOCK_REDUCE' ? BLOCK_REDUCE : undefined);
    if (!isNum(v)) {
      shopError(id + ': the text uses ' + all + ' but that number does not exist');
      return all;
    }
    return String(p ? Math.round(v * 1000) / 10 : v).replace('.', I18N.dec) + p;
  });
function buildItem(o) {
  const it = { id: o.id, ic: o.icon || '', n: tlOr('item.' + o.id + '.name', o.name || o.id), p: o.price };
  if (!isNum(it.p) || it.p < 0) {
    shopError(o.id + ': "price" is missing or is not a number');
    it.p = 9999;
  }
  for (const k in o.stats || {}) {
    const v = o.stats[k];
    if (!ITEM_STATS[k]) {
      shopError(o.id + ': there is no stat "' + k + '"');
    } else if (!isNum(v)) {
      shopError(o.id + ': "' + k + '" is not a number');
    } else {
      (it.m || (it.m = {}))[ITEM_STATS[k]] = v;
    }
  }
  if (o.text) {
    it.x = itemText(tlOr('item.' + o.id + '.text', o.text), o, o.id);
  }
  const a = o.active;
  if (a) {
    const def = ITEM_ACTS[a.type];
    if (!def) {
      shopError(o.id + ': there is no active type "' + a.type + '"');
    } else {
      const [k, names, req] = def,
        act = { k, cd: a.cooldown, d: itemText(a.text && tlOr('item.' + o.id + '.active', a.text), o, o.id) };
      let ok = isNum(a.cooldown);
      if (k == 'regen') {
        act.hp = act.mp = 0;
      }
      for (const f in a) {
        if (f == 'type' || f == 'cooldown' || f == 'text') {
          continue;
        }
        if (!names[f]) {
          shopError(o.id + ': the active "' + a.type + '" does not use "' + f + '"');
        } else if (!isNum(a[f])) {
          ok = false;
        } else {
          act[names[f]] = a[f];
        }
      }
      if (ok && req.every((f) => isNum(a[f]))) {
        it.act = act;
      } else {
        shopError(o.id + ': numbers missing in "active" (it was disabled)');
      }
    }
  }
  if (o.consumable) {
    it.rep = true;
    if (!it.act || it.m) {
      shopError(o.id + ': a consumable needs "active" and cannot have "stats"');
    }
  }
  return it;
}
if (SHOP.length != 5) {
  shopError('there must be exactly 5 categories (one per vendor)');
}
const SHOP_CATS = SHOP.map((c) => ({
  id: c.id,
  name: tlOr('shop_cat.' + c.id, c.name),
  items: c.items.map(buildItem),
}));
const INV_MAX = 6,
  SELL_PCT = SHOP_SETTINGS.sale,
  AURA_R = SHOP_SETTINGS.radiusAura,
  ITEM_BY_ID = {};
SHOP_CATS.forEach((c) =>
  c.items.forEach((i) => {
    if (ITEM_BY_ID[i.id]) {
      shopError('there are two items with the id "' + i.id + '"');
    }
    ITEM_BY_ID[i.id] = i;
  })
);
const sellPrice = (it) => Math.round(it.p * SELL_PCT);
function inv(pl = P) {
  return Array.isArray(pl.items) ? pl.items : (pl.items = []);
}
const hasItem = (pl, id) => inv(pl).includes(id);
// Sum of one item stat over everything the player owns (for effects not stored on the player).
const itemSum = (pl, key) => inv(pl).reduce((a, id) => a + (ITEM_BY_ID[id]?.m?.[key] || 0), 0);

// --- Auras (they do not stack between players). Guests receive the result in pl.au. ---
function auraVal(pl, key) {
  if (NET.role == 'guest') {
    return pl.au ? pl.au[key == 'banner' ? 0 : 1] : 0;
  }
  let v = 0;
  for (const o of PL) {
    if (o.down || o.gone || !ally(o, pl) || (key == 'vamp' && dist(o.p, pl.p) > AURA_R)) {
      continue;
    }
    v = Math.max(v, itemSum(o, key));
  }
  return v;
}

// --- Actives. They return false if they could not be used (no cooldown spent). ---
const noMove = () => {
  if (state == 'play' || state == 'rest') {
    return false;
  }
  if (P === LP) {
    pop(P.p, lk('item.combat_only'), '#e07050');
  }
  return true;
};
const ACTIVES = {
  potion(a) {
    if (a.hp) {
      if (P.hp >= P.max) {
        return false;
      }
      const h = Math.min(a.hp, P.max - P.hp);
      P.hp += h;
      healShow(P, h);
    }
    if (a.mp) {
      if (P.mp >= P.mmp) {
        return false;
      }
      P.mp = Math.min(P.mmp, P.mp + a.mp);
      pop(P.p, lk('item.plus_mana', [a.mp]), '#7fb0ff');
    }
    burst(P.p, a.hp ? 0x6fe07a : 0x7fb0ff, 10);
    V_('drink', pid(), a.hp ? 1 : 0);
    ifx(a.hp && a.mp ? 'regen' : a.hp ? 'hp' : 'mp', P.p.x, P.p.z);
    SFX.potion();
    return true;
  },
  regen(a, it) {
    P.regs = (P.regs || []).filter((r) => r.id != it.id);
    P.regs.push({ id: it.id, t: a.t * TS, hp: a.hp, mp: a.mp });
    ring(P.p.x, P.p.z, 2, a.hp ? 0x6fe07a : 0x7fb0ff);
    V_('regen', pid(), a.hp ? 1 : 0);
    ifx(a.hp ? 'regen' : 'regenmp', P.p.x, P.p.z);
    SFX.regen();
    return true;
  },
  charges(a) {
    const n = P.chrg || 0;
    if (!n || P.mp >= P.mmp) {
      return false;
    }
    P.mp = Math.min(P.mmp, P.mp + n * a.per);
    P.chrg = 0;
    pop(P.p, lk('item.plus_mana', [n * a.per]), '#7fb0ff');
    ring(P.p.x, P.p.z, 2, 0x7fb0ff);
    V_('charge', pid());
    ifx('charges', P.p.x, P.p.z, n);
    SFX.charges();
    return true;
  },
  heal(a) {
    let tg = P;
    if (cursorAim()) {
      let bd = 2.5;
      for (const o of PL) {
        if (o === P || o.down || o.gone || !ally(o, P)) {
          continue;
        }
        const q = Math.hypot(o.p.x - CUR.x, o.p.z - CUR.z);
        if (q < bd) {
          bd = q;
          tg = o;
        }
      }
    }
    if (tg.hp >= tg.max) {
      return false;
    }
    const h = Math.round(tg.max * a.pct);
    {
      const n = Math.min(h, tg.max - tg.hp);
      tg.hp += n;
      healShow(tg, n);
    }
    ring(tg.p.x, tg.p.z, 2.5, 0x9cff7a);
    V_('mend', pid(tg));
    ifx('heal', tg.p.x, tg.p.z);
    if (tg !== P) {
      ifx('link', P.p.x, P.p.z, tg.p.x, tg.p.z);
    }
    SFX.heal();
    return true;
  },
  roll(a) {
    if (noMove()) {
      return false;
    }
    aimCur(0.2);
    const d = aimPoint(6, 6),
      v = V(d.x - P.p.x, 0, d.z - P.p.z);
    P.dashV = v.lengthSq() > 0.01 ? v.normalize() : V(Math.sin(P.g.rotation.y), 0, Math.cos(P.g.rotation.y));
    P.dash = 0.18;
    P.inv = P.unt = a.t * TS;
    P.dest = null;
    ring(P.p.x, P.p.z, 1.6, 0xc8b090);
    V_('roll', pid());
    ifx('roll', P.p.x, P.p.z);
    SFX.roll();
    return true;
  },
  flash(a) {
    if (noMove()) {
      return false;
    }
    aimCur(0.2);
    const t = aimPoint(a.dist, a.dist),
      dx = t.x - P.p.x,
      dz = t.z - P.p.z,
      d = Math.hypot(dx, dz);
    if (d < 0.5) {
      return false;
    }
    // Destination occupied: step back along the line to the first free spot.
    for (let k = d; k > 0.5; k -= 0.5) {
      const x = P.p.x + (dx / d) * k,
        z = P.p.z + (dz / d) * k;
      if (Math.hypot(x, z) > AR - 1 || !ptFree(x, z, PCR)) {
        continue;
      }
      V_('blink', P.p.x, P.p.z, x, z);
      ifx('flash', P.p.x, P.p.z, x, z);
      burst(P.p, 0xffe040, 14);
      ring(P.p.x, P.p.z, 1.5, 0xffe040);
      P.p.x = x;
      P.p.z = z;
      P.dest = null;
      burst(P.p, 0xffe040, 14);
      ring(x, z, 1.5, 0xffe040);
      SFX.flash();
      return true;
    }
    return false;
  },
};
const itemCd = (pl, id) => (pl.icd && pl.icd[id]) || 0;
function useItem(idx) {
  if (NET.role == 'guest' || !canAct() || P.down || P.cube > 0 || windBusy(P)) {
    return;
  }
  const L = inv(),
    id = L[idx],
    it = ITEM_BY_ID[id];
  if (!it || !it.act || itemCd(P, id) > 0) {
    return;
  }
  if (!ACTIVES[it.act.k](it.act, it)) {
    return;
  }
  (P.icd || (P.icd = {}))[id] = it.act.cd * TS;
  if (it.rep) {
    L.splice(idx, 1);
  }
  if (P === LP) {
    hideTip();
    renderInv();
  }
}
// Item cooldowns and regeneration, per player and per frame.
function itemTick(dt) {
  const s = dt / TS;
  if (P.icd) {
    for (const k in P.icd) {
      P.icd[k] -= dt;
      if (P.icd[k] <= 0) {
        delete P.icd[k];
      }
    }
  }
  if (P.unt > 0) {
    P.unt -= dt;
  }
  let hp = P.hpR || 0,
    mp = 0;
  if (P.regs && P.regs.length) {
    for (const r of P.regs) {
      const k = Math.min(dt, r.t) / dt;
      hp += r.hp * k;
      mp += r.mp * k;
      r.t -= dt;
    }
    P.regs = P.regs.filter((r) => r.t > 0);
  }
  // Only timed regen items pop healing numbers, not passive regen (P.hpR).
  const h = Math.min(P.max, P.hp + hp * s) - P.hp,
    timed = hp - (P.hpR || 0);
  P.hp += h;
  if (timed > 0 && !P.down) {
    healShow(P, (h * timed) / hp);
  }
  P.mp = Math.min(P.mmp, P.mp + mp * s);
}
// Mana per second: class base scaled by mpRp plus flat item bonus, then raised by class mana buffs (Bard aura, Priest buff).
const baseManaRegen = (pl) => (pl.mpBase || 0) * (1 + (pl.mpRp || 0)) + (pl.mpR || 0);
const manaRegen = (pl) => baseManaRegen(pl) * (1 + (pl.brMpK || 0) + (pl.prMp || 0));
// Regeneration per second broken down as [source, value]: read by the health and mana bars and their tooltip.
const stanceRegen = (pl) => (pl.dstT > 0 ? pl.dstH * arHeal() : 0),
  potionRegen = (pl, k) => (pl.regs || []).reduce((a, r) => a + (r[k] || 0), 0);
// [source label, health per second] for each regen source.
const hpRegenParts = (pl) => [
  [tl('item.regen_base'), pl.hpR || 0],
  [tl('passive.potions'), potionRegen(pl, 'hp')],
  [tl('skill.defensive_stance'), stanceRegen(pl)],
  [tl('skill.power_shield'), pl.prRegT > 0 ? pl.prRegHp : 0],
];
// [source label, mana per second] for each regen source.
const mpRegenParts = (pl) => [
  [tl('item.regen_base'), baseManaRegen(pl)],
  [tl('passive.musical_sonata'), baseManaRegen(pl) * (pl.brMpK || 0)],
  [tl('passive.priest_consecrate'), baseManaRegen(pl) * (pl.prMp || 0)],
  [tl('passive.potions'), potionRegen(pl, 'mp')],
  [tl('item.regen_song_flow'), druidMana(pl)],
  [tl('skill.power_shield'), pl.prRegT > 0 ? pl.prRegMp : 0],
];
const regenSum = (L) => L.reduce((a, r) => a + r[1], 0);
// Amulet charges when casting a spell.
function onCast() {
  if (!hasItem(P, 'mana_amulet')) {
    return;
  }
  P.chrg = Math.min(ITEM_BY_ID.mana_amulet.act?.max || 0, (P.chrg || 0) + 1);
}

// --- Inventory ---
// Moves the item from slot a to slot b: if b holds an item they swap, if it is empty it goes to the end.
function moveItem(a, b) {
  const L = inv();
  if (a == b || a < 0 || a >= L.length || b < 0 || b >= INV_MAX) {
    return;
  }
  if (b < L.length) {
    [L[a], L[b]] = [L[b], L[a]];
  } else {
    L.push(L.splice(a, 1)[0]);
  }
  if (P === LP) {
    renderInv();
  }
}
// Extra keys (Q/E) bound to active items (hover + key); stored by item id in localStorage.
const BIND_K = ['q', 'e'];
let invHover = -1,
  BIND = {};
try {
  BIND = JSON.parse(localStorage.getItem('gcsBind') || '{}') || {};
} catch (_) {}
const bindOf = (id) => BIND_K.find((k) => BIND[k] == id);
function bindKey(k) {
  if (invHover < 0 || !LP || SPEC) {
    return false;
  }
  const id = inv(LP)[invHover],
    it = ITEM_BY_ID[id];
  if (!it || !it.act) {
    return false;
  }
  const had = BIND[k] == id;
  for (const q of BIND_K) {
    if (BIND[q] == id) {
      delete BIND[q];
    }
  }
  if (!had) {
    BIND[k] = id;
  }
  try {
    localStorage.setItem('gcsBind', JSON.stringify(BIND));
  } catch (_) {}
  renderInv();
  const el = $('inv-slots').children[invHover];
  if (el) {
    showTipAt(el, itemTip(it, false));
  }
  SFX.coin();
  return true;
}
// Inventory index of the item bound to key k, or -1.
const boundIdx = (k) => (BIND[k] && LP ? inv(LP).indexOf(BIND[k]) : -1);
function renderInv() {
  const box = $('inv-slots');
  if (!box || !LP) {
    return;
  }
  const L = inv(viewPl());
  let h = '';
  for (let i = 0; i < INV_MAX; i++) {
    const it = L[i] && ITEM_BY_ID[L[i]],
      bk = it && bindOf(it.id);
    h += it
      ? '<div class="isl on' +
        (it.act ? ' act' : '') +
        '" data-i="' +
        i +
        '">' +
        it.ic +
        (it.act
          ? '<small>' + (i + 4) + (bk ? ' <b>' + bk.toUpperCase() + '</b>' : '') + '</small><em></em><u></u>'
          : '') +
        '</div>'
      : '<div class="isl"></div>';
  }
  if (box._h !== h) {
    box.innerHTML = h;
    box._h = h;
  }
  $('inv-cnt').textContent = L.length + '/' + INV_MAX;
  invTick();
}
// Updates cooldown and charges without rebuilding the slots.
function invTick() {
  const box = $('inv-slots');
  if (!box || !LP) {
    return;
  }
  const who = viewPl(),
    L = inv(who);
  for (const el of box.children) {
    const it = ITEM_BY_ID[L[el.dataset.i]];
    if (!it || !it.act) {
      continue;
    }
    const cd = itemCd(who, it.id),
      u = el.querySelector('u'),
      em = el.querySelector('em');
    if (!u) {
      continue;
    }
    css(u, 'height', (Math.max(0, Math.min(1, cd / (it.act.cd * TS))) * 100).toFixed(0) + '%');
    txt(em, cd > TS ? '' + Math.ceil(cd / TS) : it.act.k == 'charges' ? '×' + (who.chrg || 0) : '');
  }
}
function skillDmgMult() {
  return P.skillDmg || 1;
}
// Dash bars available, counting the partial one being recharged.
const dashBars = (pl = P) => pl.st + (pl.st < pl.sm ? pl.stt / stRT(pl) : 0);
// Takes a share of bars (it may be a fraction) from the acting player.
function spendDash(n) {
  const left = Math.max(0, dashBars() - n),
    full = Math.floor(left + 1e-9);
  P.stt = Math.max(0, left - full) * stRT();
  P.st = full;
}
function stRT(pl = P) {
  return (CHARACTER.dashCooldown * (pl.w == 18 ? MUD.dash.cooldownMult : 1) * TS) / (1 + (pl.stR || 0));
}

// --- Texts ---
const pct = (v) => Math.round(v * 100) + '%',
  decN = (v) => String(v).replace('.', I18N.dec);
// [stat field, i18n key, value formatter], in display order.
const STAT_TEXT = [
  ['msB', 'item.stat_move_speed', pct],
  ['dmg', 'item.stat_damage', decN],
  ['ap', 'item.stat_power', decN],
  ['str', 'item.stat_strength', decN],
  ['agi', 'item.stat_agility', decN],
  ['int', 'item.stat_intelligence', decN],
  ['def', 'item.stat_defense', decN],
  ['max', 'item.stat_max_health', decN],
  ['as', 'item.stat_attack_speed', pct],
  ['mmp', 'item.stat_max_mana', decN],
  ['hpR', 'item.stat_health_per_second', decN],
  ['mpR', 'item.stat_mana_per_second', decN],
  ['mpRp', 'item.stat_mana_regen', pct],
  ['manaHit', 'item.stat_mana_per_hit', decN],
  ['xpB', 'item.stat_experience', pct],
];
function statText(m) {
  const L = [];
  if (!m) {
    return L;
  }
  for (const [k, key, f] of STAT_TEXT) {
    if (m[k]) {
      L.push(tl(key, [f(m[k])]));
    }
  }
  return L;
}
function itemDesc(it) {
  const L = statText(it.m);
  let h = L.join(', ');
  if (h) {
    h = h[0].toUpperCase() + h.slice(1);
  }
  if (it.x) {
    h += (h ? '. ' : '') + it.x;
  }
  if (it.act) {
    h +=
      (h ? '. ' : '') +
      '<b class="act-tag">' +
      tl('item.active_tag') +
      '</b> ' +
      it.act.d +
      (it.rep ? '' : tl('item.cooldown', [decN(it.act.cd)]));
  }
  return h;
}
function itemTip(it, shop) {
  const i = shop ? -1 : inv(viewPl()).indexOf(it.id);
  return (
    '<b>' +
    it.ic +
    ' ' +
    it.n +
    '</b><br>' +
    itemDesc(it) +
    (shop ? '<br>' + tl('item.price') + ' <b style="color:#f5d58a">🪙' + it.p + '</b>' : '') +
    (it.rep ? '<br><i style="color:#b0a090">' + tl('item.consumable_tip') + '</i>' : '') +
    (it.act && !shop
      ? '<br><i style="color:#8fc0ff">' +
        tl('item.use_key', [i + 4 + (bindOf(it.id) ? ', ' + bindOf(it.id).toUpperCase() : '')]) +
        '</i><br><i style="color:#b0a090">' +
        tl('item.bind_hint') +
        '</i>'
      : '') +
    '<br>' +
    tl('item.sells_for') +
    ' <b style="color:#8fe08a">🪙' +
    sellPrice(it) +
    '</b>' +
    (shop ? '' : '<br><i style="color:#b0a090">' + tl('item.right_click_sell') + '</i>')
  );
}
function showTipAt(el, html, side) {
  const T2 = $('tip');
  T2.innerHTML = html;
  T2.style.display = 'block';
  const r = el.getBoundingClientRect();
  if (side == 'left') {
    T2.style.transform = 'none';
    T2.style.left = Math.max(8, r.left - 8 - T2.offsetWidth) + 'px';
    T2.style.top = Math.max(8, Math.min(r.top, innerHeight - T2.offsetHeight - 8)) + 'px';
    T2.style.bottom = 'auto';
  } else if (side == 'right') {
    T2.style.transform = 'none';
    T2.style.left = Math.min(r.right + 8, innerWidth - 270) + 'px';
    T2.style.top = Math.max(8, r.top) + 'px';
    T2.style.bottom = 'auto';
  } else {
    T2.style.transform = '';
    T2.style.left = Math.min(Math.max(r.left + r.width / 2, 135), innerWidth - 135) + 'px';
    T2.style.top = 'auto';
    T2.style.bottom = innerHeight - r.top + 8 + 'px';
  }
}
function invOut() {
  hideTip();
  if (statPv && statPv.k < 0) {
    setStatPv(null);
  }
}
function hideTip() {
  const T2 = $('tip');
  T2.style.display = 'none';
  T2.style.transform = '';
}
{
  const box = $('inv-slots');
  box.addEventListener('pointerover', (e) => {
    if (e.pointerType != 'mouse') {
      return;
    }
    const s2 = e.target.closest('.isl.on');
    invHover = s2 ? +s2.dataset.i : -1;
    if (drag && drag.gh) {
      return;
    }
    if (!s2 || !LP) {
      return;
    }
    const it = ITEM_BY_ID[inv(viewPl())[+s2.dataset.i]];
    if (it) {
      showTipAt(s2, itemTip(it, false));
      if (state == 'shop') {
        setStatPv(it, -1);
      }
    }
  });
  box.addEventListener('pointerleave', (e) => {
    if (e.pointerType != 'mouse') {
      return;
    }
    invHover = -1;
    invOut();
  });
  box.addEventListener('pointerout', (e) => {
    if (
      e.pointerType == 'mouse' &&
      (!e.relatedTarget || !e.relatedTarget.closest || !e.relatedTarget.closest('.isl.on'))
    ) {
      invOut();
    }
  });
  // Clicking an active item uses it; dragging it to another slot moves it (swaps if occupied).
  let drag = null;
  const dragEnd = () => {
    if (!drag) {
      return;
    }
    clearTimeout(drag.lp);
    if (drag.gh) {
      drag.gh.remove();
    }
    drag.el.classList.remove('drag');
    box.querySelectorAll('.drop').forEach((x) => x.classList.remove('drop'));
    drag = null;
  };
  const slotAt = (e) => {
    const t = document.elementFromPoint(e.clientX, e.clientY);
    return t && t.closest && t.closest('#inv-slots .isl');
  };
  box.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const s2 = e.target.closest('.isl.on');
    if (!s2 || e.button != 0 || paused || !LP || SPEC) {
      return;
    }
    dragEnd();
    drag = { el: s2, i: +s2.dataset.i, x: e.clientX, y: e.clientY, id: e.pointerId, gh: null };
    try {
      box.setPointerCapture(e.pointerId);
    } catch (_) {}
    // Touch has no right click: a long press sells the item while in the market.
    if (TOUCH() && e.pointerType != 'mouse' && state == 'shop') {
      const d = drag;
      d.lp = setTimeout(() => {
        if (drag !== d || d.gh) {
          return;
        }
        command(LP, 'sell', d.i);
        dragEnd();
      }, 450);
    }
  });
  box.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId != drag.id) {
      return;
    }
    if (!drag.gh) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) {
        return;
      }
      clearTimeout(drag.lp);
      const g = (drag.gh = document.createElement('div'));
      g.className = 'isl on inv-ghost';
      g.textContent = drag.el.firstChild.textContent;
      document.body.appendChild(g);
      drag.el.classList.add('drag');
      hideTip();
      setStatPv(null);
    }
    css(drag.gh, 'left', e.clientX + 'px');
    css(drag.gh, 'top', e.clientY + 'px');
    const t = slotAt(e);
    box.querySelectorAll('.drop').forEach((x) => {
      if (x !== t) {
        x.classList.remove('drop');
      }
    });
    if (t && t !== drag.el) {
      t.classList.add('drop');
    }
  });
  box.addEventListener('pointerup', (e) => {
    if (!drag || e.pointerId != drag.id) {
      return;
    }
    const d = drag;
    if (d.gh) {
      const t = slotAt(e),
        b = t ? [...box.children].indexOf(t) : -1;
      if (b >= 0 && b != d.i && !paused) {
        command(LP, 'move', { a: d.i, b });
      }
    } else if (d.el.classList.contains('act') && !paused) {
      if (TOUCH() && e.pointerType != 'mouse') {
        tcAutoAim(10);
      }
      command(LP, 'use', { i: d.i });
    }
    dragEnd();
  });
  box.addEventListener('pointercancel', dragEnd);
  $('inv').addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const s2 = e.target.closest('.isl.on');
    if (s2 && !paused && LP) {
      command(LP, 'sell', +s2.dataset.i);
    }
  });
}
