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
// Scaling ratios in tooltips: AP in violet (.tip-ap), AD in red (.tip-ad); empty while the ratio is 0. k = effective
// fraction of the stat (skill level never changes it). apTxt names the stat the damage of source scales with.
const scaleStatLabel = (source = TSRC) => damageScalingOf(P.w, source),
  // Wraps a ratio text in parentheses, colored by the stat it scales with ('AP' or 'AD').
  apSpan = (t, stat = 'AP') => ` <span class="${stat == 'AD' ? 'tip-ad' : 'tip-ap'}">(${t})</span>`,
  apTxt = (k, source = TSRC) => (k ? apSpan(`+${dec(100 * k)}% ${scaleStatLabel(source)}`, scaleStatLabel(source)) : ''),
  // Ratio of a heal or shield, named after the stat the heals and shields of source scale with.
  supportTxt = (k, source = TSRC) => {
    const stat = supportScalingOf(P.w, source);
    return k ? apSpan(`+${dec(100 * k)}% ${stat}`, stat) : '';
  },
  // Ratios that add to a percentage (apSteal, apBlock...): percentage points per point of AP.
  apPt = (k) => (k ? apSpan(tl('skill.per_ap_point', [String(+(100 * k).toFixed(3)).replace('.', I18N.dec)])) : '');
// Tooltip line naming the damage type of a source; '' for sources that deal no damage.
function damageTypeLine(w, source) {
  const type = damageEntry(w, source).type;
  if (!type) {
    return '';
  }
  const key = type === 'AD' ? 'skill.physical_damage' : 'skill.magic_damage';
  return `<br><i>${tl(key)}</i>`;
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
  const typeLine = damageTypeLine(w, 's' + i);
  return `<b class="tip-t">${A[0]}</b>${A[1]}${typeLine}<br><span class="tip-gap"></span>${classHidesCost(w, i) ? '' : (payHpOf(w, i) ? tl('skill.health') : tl('skill.mana')) + ': <b style="color:#8fc0ff">' + mtxt(w, i, P.up[i]) + '</b> · '}${tl('skill.cooldown')}: ${rt((CDM[i] * cdm(i)) / TS)} s · ${tl('skill.level')} ${P.up[i]} / ${SK_MAX}`;
}
