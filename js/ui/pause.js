// Visual effects tick, pause menu and skill tooltip text.
function vfx(dt) {
  for (let i = FX.length - 1; i >= 0; i--) {
    const f = FX[i];
    f.t += dt * 2.2;
    f.m.scale.setScalar(0.5 + f.t * f.r);
    f.m.material.opacity = Math.max(0, 1 - f.t);
    if (f.t >= 1) {
      kill(f.m);
      FX.splice(i, 1);
    }
  }
  BITS.tick(dt);
  RAIN.tick(dt);
  BUBBLES.tick(dt);
  WARBALLS.tick(dt);
  PLUS.tick(dt);
  ibeamTick(dt);
  vfxAll(dt);
}
const pmDevBtns = () => tl('skill.dev_tools');
function pmShow(c) {
  const b = $('pmb');
  const ff = ONLINE() && voteFFA(),
    tmv = ONLINE() && voteTeamed('sur'),
    mp = ONLINE() && voteSlots().length > 1,
    vs = mp ? tl('skill.everyone_votes') : '',
    svs = ff ? '' : tmv ? tl('skill.your_team_votes') : vs;
  if (!c && isSpectator()) {
    // A spectating host restarts or leaves the match without a vote.
    $('pmt').textContent = tl('skill.paused');
    b.innerHTML = tl('spectator.host_menu', [MUSIC.btn(), pmDevBtns()]);
  } else if (!c) {
    $('pmt').textContent = tl('skill.paused');
    b.innerHTML = tl('skill.resume_or_press_p_back_to', [
      MUSIC.btn(),
      mp && !ff ? tl('skill.vote_to_surrender') : tl('skill.surrender'),
      svs,
      mp ? tl('skill.vote_to_restart') : tl('skill.restart_match'),
      vs,
      pmDevBtns(),
      ONLINE() ? tl('skill.lobby_button', [mp ? tl('skill.vote_to_lobby') : tl('skill.back_to_lobby'), vs]) : '',
    ]);
  } else {
    $('pmt').textContent = tl('skill.back_to_main_menu');
    b.innerHTML = tl('skill.yes_leave_current_progress_will_be', [ONLINE() ? tl('skill.and_room_closes') : '']);
  }
}
// Spectating host: restarts the match ('srem') or returns everyone to the lobby ('slob') after a confirmation.
function spectatorHostAction(action) {
  const isRestart = action == 'srem';
  if (!confirm(tl(isRestart ? 'vote.confirm_restart' : 'vote.confirm_lobby'))) {
    return;
  }
  voteEnd(false);
  if (paused) {
    pause();
  }
  if (isRestart) {
    remakeNow();
  } else {
    backToRoom();
  }
}
$('pmb').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('button');
  if (!b) {
    return;
  }
  const a = b.dataset.a;
  if (a == 'dev') {
    devToggle();
  } else if (a == 'mus') {
    MUSIC.toggle(b);
  } else if (a == 'sur' || a == 'rem' || a == 'lob') {
    if (NET.role == 'guest') {
      $('pm').classList.add('h');
    } else if (paused || hostMenuOpen) {
      pause();
    }
    voteRequest(a);
  } else if (a == 'srem' || a == 'slob') {
    spectatorHostAction(a);
  } else if (a == 'r') {
    pause();
  } else if (a == 'n') {
    pmShow(1);
  } else if (a == 'c') {
    pmShow(0);
  } else if (a == 'y') {
    showMenu();
  }
});
// Inline SVG icons for the two scaling stats (AD: golden helm with red trim, AP: blue flame).
const STAT_ICON_SVG = {
  AD: '<svg class="stat-ico" viewBox="0 0 24 24" aria-label="AD"><path fill="#c0392b" d="M3 17c4 4 12 4 18-2-3 6-12 8-18 2z"/><path fill="#e0b34a" d="M5 16c-1-5 3-9 9-8l3 5c-4 3-8 4-12 3z"/><path stroke="#f5dc8a" stroke-width="2.4" stroke-linecap="round" fill="none" d="M7 9l11-6"/></svg>',
  TRUE: '<svg class="stat-ico" viewBox="0 0 24 24" aria-label="TRUE"><path fill="#f4f4f4" stroke="#9a9a9a" stroke-width="1.5" d="M12 2l9 10-9 10-9-10z"/></svg>',
  AP: '<svg class="stat-ico" viewBox="0 0 24 24" aria-label="AP"><path fill="#3f8fe8" d="M21 3C12 3 5 8 4 17c2-3 5-5 9-5-3 2-5 5-5 9 8-1 13-8 13-18z"/><path fill="#8cc8ff" d="M17 7c-5 1-8 4-9 8 3-3 6-4 9-4z"/></svg>',
};
// Scaling ratios in tooltips: AP in violet (.tip-ap), AD in red (.tip-ad); empty while the ratio is 0. k = effective
// fraction of the stat (skill level never changes it). apTxt names the stat the damage of source scales with.
const statIcon = (stat) => STAT_ICON_SVG[stat],
  scaleStatLabel = (source = TSRC) => damageScalingOf(P.w, source),
  // Wraps a ratio text in parentheses, colored by the stat it scales with ('AP' or 'AD').
  apSpan = (t, stat = 'AP') => ` <span class="${stat == 'AD' ? 'tip-ad' : 'tip-ap'}">(${t})</span>`,
  apTxt = (k, source = TSRC) => (k ? apSpan(`+${dec(100 * k)}% ${statIcon(scaleStatLabel(source))}`, scaleStatLabel(source)) : ''),
  // Ratio of a heal or shield, named after the stat the heals and shields of source scale with.
  supportTxt = (k, source = TSRC) => {
    const stat = supportScalingOf(P.w, source);
    return k ? apSpan(`+${dec(100 * k)}% ${statIcon(stat)}`, stat) : '';
  },
  // Ratios that add to a percentage (apSteal, apBlock...): percentage points per point of AP.
  apPt = (k) => (k ? apSpan(tl('skill.per_ap_point', [String(+(100 * k).toFixed(3)).replace('.', I18N.dec)])) : '');
// Tooltip value helpers: every number a tooltip shows goes through one of these, so the i18n texts hold no markup.
// tipNum: relevant number in bold.
const tipNum = (value) => `<b>${value}</b>`;
// tipDmg: damage (rounded) in bold, followed by its colored scaling ratio (see apTxt).
const tipDmg = (amount, ratio, source = TSRC) => `<b>${Math.round(amount)}</b>${apTxt(ratio, source)}`;
// tipPct: offensive-stat percentage in bold, colored by its stat ('AD' red, 'AP' violet); sign is '+' for bonuses.
const tipPct = (percent, stat = 'AD', sign = '+') => {
  const colorClass = stat == 'AD' ? 'tip-ad' : 'tip-ap';
  return `<b class="${colorClass}">${sign}${dec(percent)}%</b>`;
};
// tipApPer100: AP ratio that grows a value by percent of itself per 100 AP, as a colored "(+3% per 100 AP)".
const tipApPer100 = (percent) => apSpan(tl('skill.pct_per_100_ap', [dec(percent), statIcon('AP')]), 'AP');
// Icon after the skill name for the damage type it deals (AD physical, AP magic); '' for sources that deal no damage.
function damageTypeBadge(w, source) {
  const type = damageEntry(w, source).type;
  if (!type) {
    return '';
  }
  const badgeKeys = { AD: 'skill.physical_damage', AP: 'skill.magic_damage', TRUE: 'skill.true_damage' };
  const key = badgeKeys[type] || badgeKeys.AP;
  return ` <span class="tip-dmgtype" title="${tl(key)}">${statIcon(type)}</span>`;
}
// Every description is built with the skill blocks resolved at the skill's current level (params shadow the
// balance tables).
function tipS2(i) {
  const alternateTip = tmRun('s' + i, null, () => classAlternateTip(P.w, i));
  if (alternateTip) {
    return alternateTip;
  }
  const w = P.w,
    lv = skLv(i),
    L = (o) => lvAt(o, lv),
    D = abilityDmg,
    CL = nv(ILLUSION.clone, 0),
    sk = skillDmgMult(),
    sd = sk * druidBonus(P),
    f = (x) => String(+x.toFixed(1)).replace('.', I18N.dec),
    // Extra points a heal or shield gets from its scaling stat; empty while its ratio is 0.
    apx = (k, mul = 1) => (k ? ` + <b>${f(supportAdd(k) * mul)}</b>${supportTxt(k * mul)}` : ''),
    A = (() => {
      const c = { w, lv, L, D, CL, sk, sd, f, apx, i },
        T = Object.fromEntries(Object.entries(BALANCE_TABLES).map(([name, entry]) => [name, entry.table]));
      for (const k in T) {
        c[k] = L(T[k]);
      }
      return tmRun('s' + i, null, () => CLASS_API[w].tips(c)[i]);
    })();
  const title = `<b class="tip-t">${A[0]}${damageTypeBadge(w, 's' + i)}</b>`;
  let costLabel = tl('skill.mana');
  let costColor = '#8fc0ff';
  if (classUsesEnergy(w)) {
    costLabel = tl('skill.energy');
    costColor = '#ffe14d';
  }
  if (payHpOf(w, i)) {
    costLabel = tl('skill.health');
  }
  let costText = `${costLabel}: <b style="color:${costColor}">${mtxt(w, i, P.up[i])}</b> · `;
  if (classHidesCost(w, i)) {
    costText = '';
  }
  const cooldownText = `${tl('skill.cooldown')}: ${rt((CDM[i] * cdm(i)) / TS)} s`;
  const levelText = `${tl('skill.level')} ${P.up[i]} / ${SK_MAX}`;
  return `${title}${A[1]}<br><span class="tip-gap"></span>${costText}${cooldownText} · ${levelText}`;
}
