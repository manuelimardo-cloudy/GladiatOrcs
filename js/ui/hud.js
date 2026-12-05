// HUD refresh.
const STAM = [...document.querySelectorAll('#st i')];
let hudN = 0,
  hudState = '',
  hudWho = null;
const htm = (el, v) => {
  if (el._t !== v) {
    el.innerHTML = el._t = v;
  }
};
// While spectating, the whole HUD shows the watched player's data.
// Opacity of a skill button: faded when not learned, dimmed when unaffordable or blocked by the class.
function skillButtonOpacity(skillIndex) {
  if (!P.up[skillIndex]) {
    return '.2';
  }
  const isDimmed = cannotPaySkill(P, skillIndex) || classButtonDimmed(P.w, skillIndex);
  return isDimmed ? '.45' : '1';
}

function hud() {
  const who = viewPl();
  if (who !== hudWho) {
    hudWho = who;
    hudN = 0;
    hideTip();
  }
  if (--hudN > 0 && state === hudState) {
    return;
  }
  hudN = 4;
  hudState = state;
  {
    const alt = classAltKit(who);
    if (shownKit !== who.w || shownAlt !== alt) {
      skillButtons(who.w, alt);
    }
  }
  renderInv();
  goldHud();
  withP(who, hudPlayer);
  chargeBarHud(who);
  withP(who, refreshSkillTip);
  renderTab();
  mmDraw();
  txt($('wave'), ARENA.on ? arenaHud() : tl('hud.wave', [wave]));
  txt($('kills'), ARENA.on ? tl('hud.takedowns', [who.kills || 0]) : tl('hud.kills', [kills]));
  tcHud(who);
}
// Charge bar above the HUD bars: fills while drawing, green at full, red briefly when cancelled early.
let chargeBarFailUntil = 0;
let chargeBarWasActive = false;
let chargeBarLastK = 0;
function chargeBarHud(who) {
  const barEl = $('chgbar');
  const fillEl = barEl.firstChild;
  const chargeDef = who.chg ? CHARGE[who.chg.kind] : null;
  const isCharging = !!(chargeDef && chargeDef.bar);
  const chargeFraction = isCharging ? chargeK(who) : 0;
  if (chargeBarWasActive && !isCharging && chargeBarLastK < 1) {
    chargeBarFailUntil = performance.now() + 450;
  }
  chargeBarWasActive = isCharging;
  chargeBarLastK = chargeFraction;
  const isFailing = performance.now() < chargeBarFailUntil;
  if (isCharging) {
    css(fillEl, 'width', (chargeFraction * 100).toFixed(1) + '%');
  } else if (!isFailing) {
    css(fillEl, 'width', '0%');
  }
  barEl.classList.toggle('on', isCharging || isFailing);
  barEl.classList.toggle('full', isCharging && chargeFraction >= 1);
  barEl.classList.toggle('fail', !isCharging && isFailing);
}
function hudPlayer() {
  const pct = (el, prop, k) => css(el, prop, (k * 100).toFixed(1) + '%'),
    under = (i) => $('s' + i).querySelector('u');
  {
    const sh0 = shieldOf(P),
      den = Math.max(P.max, P.hp + sh0);
    pct($('hp'), 'width', P.hp / den);
    css($('hps'), 'left', ((P.hp / den) * 100).toFixed(1) + '%');
    pct($('hps'), 'width', sh0 / den);
  }
  pct($('mp'), 'width', P.mmp ? P.mp / P.mmp : 0);
  css($('mp').parentNode, 'display', classHasNoMana(P.w) ? 'none' : '');
  const usesEnergy = classUsesEnergy(P.w);
  $('mp').parentNode.classList.toggle('energy', usesEnergy);
  pct($('xp'), 'width', P.xp / P.nx);
  const bp = P === LP ? barPv(P) : null,
    dt = (k) => (bp ? deltaTag(bp[k]) : ''),
    sh = Math.ceil(shieldOf(P));
  htm($('mpt'), Math.floor(P.mp) + dt('mp') + ' / ' + P.mmp + dt('mmp'));
  htm(
    $('hpt'),
    Math.ceil(P.hp) + dt('hp') + ' / ' + P.max + dt('max') + (sh > 0 || (bp && bp.sh) ? '  🛡' + sh + dt('sh') : '')
  );
  txt($('xpt'), Math.floor(P.xp) + ' / ' + P.nx);
  // Regen per second, at the empty end of each bar (with the hovered item's delta).
  for (const [id, parts, k] of [
    ['hpr', hpRegenParts, 'hpR'],
    ['mpr', mpRegenParts, 'mpR'],
  ]) {
    htm($(id), '+' + numFmt(regenSum(parts(P)), 1) + '/s' + (bp ? deltaTag(bp[k], 1) : ''));
  }
  const smN = bp ? bp.sm : P.sm;
  STAM.forEach((el, i) => {
    css(el, 'display', i < Math.max(P.sm, smN) ? '' : 'none');
    css(el, 'outline', i >= P.sm && i < smN ? '2px solid #8fe08a' : i >= smN && i < P.sm ? '2px solid #ff6a5a' : '');
    const p = Math.round(i < P.st ? 100 : i == P.st ? (P.stt / stRT()) * 100 : 0);
    css(el, 'background', 'linear-gradient(90deg,#4fc3f7 ' + p + '%,#4a4038 ' + p + '%)');
  });
  pct(under(4), 'height', Math.max(0, P.atk) / WPN[P.w].cd);
  {
    const a = CLASS_API[P.w].passive,
      s = a && a.st && a.st(P);
    pct(under(3), 'height', s ? 1 - s.f : 0);
    txt($('s3').querySelector('b'), s ? s.v : '');
    css($('s3'), 'borderColor', s ? '#f5d58a' : '');
  }
  for (let i = 0; i < 3; i++) {
    // A skill usable during its cooldown shows no cooldown shade.
    const isCooldownFree = classApi(P.w).cdFree?.(i);
    pct(under(i), 'height', isCooldownFree ? 0 : P.cd[i] / (P.cmx[i] || CDM[i]));
    txt($('s' + i).querySelector('em'), mtxt(P.w, i, P.up[i]));
    $('s' + i).classList.toggle('energy', usesEnergy);
    css($('s' + i), 'opacity', skillButtonOpacity(i));
    const lv = '' + (P.up[i] | 0),
      sb = $('s' + i);
    if (sb.dataset.lv !== lv) {
      sb.dataset.lv = lv;
    }
  }
  css($('s2'), 'boxShadow', classButtonGlow(P.w, 2));
  bardHud(P);
  renderBuffs();
  windHud();
  totemHud();
  hammerHud();
  renderStats();
  txt($('lvl'), tl('hud.level', [P.lvl]));
}
