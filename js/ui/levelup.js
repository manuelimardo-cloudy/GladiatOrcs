// Level-up panel and skill tooltips. One button of the level-up panel; a maxed skill is shown disabled. Cost
// part of a level-up button. A learned skill shows the cooldown and cost change (old -> new); a class can
// hide the cost (noCost). Health-paying skills are labelled "health", the rest "mana".
function levelUpCostText(player, skillIndex, level, cooldownAt) {
  const cooldownChange = level ? tl('levelup.cooldown_change', [cooldownAt(level), cooldownAt(level + 1)]) + '<br>' : '';
  const newCost = mtxt(player.w, skillIndex, level + 1);
  if (classHidesCost(player.w, skillIndex)) {
    return cooldownChange + newCost;
  }
  const resource = payHpOf(player.w, skillIndex) ? tl('levelup.health') : tl('levelup.mana');
  if (!level) {
    return resource + newCost;
  }
  const oldCost = mtxt(player.w, skillIndex, level);
  return cooldownChange + resource + oldCost + ' → ' + newCost;
}

// One level-up button for skill skillIndex of a player. Returns its HTML.
const lvBtn = (player, title, skillIndex) => {
  const level = player.up[skillIndex];
  const isMaxed = level >= SK_MAX;
  const cooldownAt = (atLevel) => rt(CD_LV[player.w][skillIndex][lvClamp(atLevel) - 1]);
  const openTag = tl('levelup.button_data_i') + skillIndex + '"';
  const disabledAttributes = isMaxed ? tl('levelup.disabled_style_opacity_45_cursor_default') : '';
  let details;
  if (isMaxed) {
    details = tl('levelup.lv_max', [level]);
  } else {
    const levelChange = tl('levelup.lv_next', [level, level + 1]);
    details = levelChange + '<br>' + levelUpCostText(player, skillIndex, level, cooldownAt);
  }
  return openTag + disabledAttributes + '>' + title + '<small>' + details + '</small></button>';
};
// Touch HUD: no modal, the level-up arrows over the skill buttons (js/input/touch.js) spend the points.
function levelUp() {
  if (ONLINE() || TOUCH()) {
    return;
  }
  capPend(P);
  if (!P.pend) {
    return;
  }
  paused = chooseOn = true;
  $('upb').innerHTML = SN[P.w].map((t, i) => lvBtn(P, t, i)).join('');
  lvlWait = 1;
  ring(P.p.x, P.p.z, 6, 0xffd24a);
  showMsg(
    P.up.every((u) => !u)
      ? tl('levelup.choose_your_first_ability')
      : tl('levelup.level', [P.lvl - P.pend + 1, lvlGainTxt()]),
    0
  );
}
function applyLvl(i) {
  if (P.pend <= 0 || !(i >= 0 && i < 3) || P.up[i] >= SK_MAX) {
    return;
  }
  P.up[i]++;
  P.pend--;
  capPend(P);
  if (P === LP && !ONLINE() && !TOUCH()) {
    $('up').classList.add('h');
    hideTip();
    $('msg').style.opacity = 0;
    paused = chooseOn = false;
    if (P.pend > 0) {
      levelUp();
    }
  }
}
function lvlSync() {
  if (!ONLINE() || !LP || REPLAY.on || TOUCH()) {
    if (REPLAY.on || TOUCH()) {
      $('up').classList.add('h');
    }
    return;
  }
  const up = $('up'),
    pickTimer = $('upt'),
    shown = !up.classList.contains('h'),
    on = LP.pend > 0 && state != 'over' && state != 'menu';
  const pickSeconds = ARENA.on ? Math.ceil(ARENA.pickLeft || 0) : 0;
  pickTimer.textContent = pickSeconds > 0 ? pickSeconds : '';
  if (on) {
    const sg = LP.up.join() + LP.pend;
    if (!shown || up._sg != sg) {
      up._sg = sg;
      $('upb').innerHTML = SN[LP.w].map((t, i) => lvBtn(LP, t, i)).join('');
      up.classList.add('np');
      up.classList.remove('h');
    }
  } else if (shown && up.classList.contains('np')) {
    up.classList.add('h');
    hideTip();
  }
}
$('upb').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) {
    return;
  }
  hideTip();
  command(LP, 'lvl', +b.dataset.i);
});
// Level-up hover tooltip: the skill's tooltip at its next level (maxed: what it does now). For a learned
// skill every changing number shows its delta like the stats preview ("30 (+5)"): green if better, red if
// worse (mana, cooldowns, "every X s").
function tipUp(i) {
  const lv = P.up[i],
    cur = tipS2(i);
  if (lv >= SK_MAX) {
    return tl('levelup.max_level', [cur]);
  }
  P.up[i]++;
  let nx;
  try {
    nx = tipS2(i);
  } finally {
    P.up[i]--;
  }
  const head =
    '<i style="color:#f5d58a">' +
    (lv ? tl('levelup.upgrade_level') + lv + ' → ' + (lv + 1) : tl('levelup.new_ability')) +
    '</i><br>';
  if (!lv) {
    return head + nx;
  }
  const R = /\d+(?:,\d+)?/g,
    ta = cur.split(R),
    tb = nx.split(R),
    na = cur.match(R) || [],
    nb = nx.match(R) || [];
  if (ta.length != tb.length || ta.some((t, k) => t !== tb[k])) {
    return head + nx;
  }
  const num = (x) => +x.replace(',', '.'),
    dp = (x) => (x.split(',')[1] || '').length;
  let pre = '';
  return (
    head +
    ta
      .map((t, k) => {
        pre += t;
        if (k >= na.length) {
          return t;
        }
        const a = na[k],
          d = +(num(nb[k]) - num(a)).toFixed(3),
          lb = /((?:Maná|Vida): <b[^>]*>|Recarga: |cada )$/.test(pre);
        pre += a;
        if (!d) {
          return t + a;
        }
        const u = ta[k + 1][0] == '%' ? '%' : '';
        if (u) {
          ta[k + 1] = ta[k + 1].slice(1);
        }
        return t + a + u + deltaTag(d, Math.max(dp(a), dp(nb[k])), u, lb);
      })
      .join('')
  );
}
$('upb').addEventListener('pointerover', (e) => {
  if (e.pointerType != 'mouse') {
    return;
  }
  const b = e.target.closest('button');
  if (!b || !LP) {
    return;
  }
  withP(LP, () => showTipAt(b, tipUp(+b.dataset.i)));
});
$('upb').addEventListener('pointerleave', hideTip);
function tipB() {
  const w = WPN[P.w],
    cl = CLASS_API[P.w];
  return tl('levelup.basic_attack_attack_damage_ad_ability', [
    tl(cl.weaponName),
    nr(atkDmg() * (cl.atkMul ? cl.atkMul() : 1)),
    nr(P.ap || 0),
    cl.basicTip
      ? cl.basicTip()
      : tl('levelup.arc_strike_of_toward_the_cursor', [
          w.arc,
          String(w.rng).replace('.', I18N.dec),
          cl.basicPassive ? cl.basicPassive() : '',
          cl.basicExtra ? cl.basicExtra() : '',
        ]),
    (w.cd / (1 + (P.as || 0)) / TS).toFixed(2).replace('.', I18N.dec),
  ]);
}
function tipD() {
  const a = CLASS_API[P.w].passive;
  return a
    ? `<b class="tip-pt">${tl('passive.passive')} · ${a.n}</b>${typeof a.d == 'function' ? a.d() : a.d}`
    : tl('levelup.passive_this_character_has_no_passive', [rt(CHARACTER.dashCooldown / (1 + (P.stR || 0)))]);
}
const TP = $('tip');
[0, 1, 2, 3, 4].forEach((i) => {
  const b = $('s' + i);
  b.addEventListener('pointerenter', (e) => {
    if (e.pointerType == 'mouse') {
      withP(viewPl(), () => showTipAt(b, i == 4 ? tipB() : i == 3 ? tipD() : tipS2(i)));
    }
  });
  b.addEventListener('pointerleave', (e) => {
    if (e.pointerType == 'mouse') {
      hideTip();
    }
  });
});
