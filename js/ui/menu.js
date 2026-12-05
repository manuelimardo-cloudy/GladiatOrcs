// True while the multiplayer host's menu is open without freezing the match.
let hostMenuOpen = false;
// Pause and main menu. fromEscape: the multiplayer host gets the menu without pausing the match for everyone.
function pause(fromEscape) {
  aimOff();
  if (state == 'menu' || state == 'over' || chooseOn) {
    return;
  }
  const opensLiveMenu = fromEscape && !paused && NET.role == 'host' && ONLINE();
  if (hostMenuOpen || opensLiveMenu) {
    hostMenuOpen = !hostMenuOpen;
    if (hostMenuOpen) {
      pmShow(0);
      $('pmt').textContent = tl('ui.menu');
      $('pm').classList.remove('h');
    } else {
      $('pm').classList.add('h');
    }
    return;
  }
  if (NET.role == 'guest') {
    if (GS.hostPaused) {
      // Escape while the host has paused: toggle the leave button under the "paused" title.
      const leaveButton = $('pmb').querySelector('[data-a="y"]');
      if (leaveButton) {
        leaveButton.remove();
      } else {
        $('pmb').insertAdjacentHTML(
          'beforeend',
          '<button data-a="y">' + tl('menu.leave_match') + '<small>' + tl('menu.back_to_main_menu') + '</small></button>',
        );
      }
      return;
    }
    const pm = $('pm');
    if (pm.classList.contains('h') && isSpectator()) {
      $('pmt').textContent = tl('ui.menu');
      $('pmb').innerHTML = tl('spectator.guest_menu', [MUSIC.btn()]);
      pm.classList.remove('h');
    } else if (pm.classList.contains('h')) {
      $('pmt').textContent = tl('ui.menu');
      $('pmb').innerHTML =
        '<button data-a="r">' +
        tl('menu.resume') +
        '<small>' +
        tl('menu.match_goes_on') +
        '</small></button>' +
        MUSIC.btn() +
        '<button data-a="sur">' +
        tl('skill.surrender') +
        (voteFFA() ? '' : tl(voteTeamed('sur') ? 'skill.your_team_votes' : 'skill.everyone_votes')) +
        '</button><button data-a="rem">' +
        tl('skill.restart_match') +
        tl('skill.everyone_votes') +
        '</button>' +
        '<button data-a="y">' +
        tl('menu.leave_match') +
        '<small>' +
        tl('menu.back_to_main_menu') +
        '</small></button>' +
        pmDevBtns();
      pm.classList.remove('h');
    } else {
      pm.classList.add('h');
    }
    return;
  }
  paused = !paused;
  if (paused) {
    pmShow(0);
    $('pm').classList.remove('h');
  } else {
    $('pm').classList.add('h');
  }
  if (NET.role == 'host') {
    netBroadcast({ t: 'pause', on: paused ? 1 : 0 });
  }
}
function showMenu(keepNet) {
  tmEnd('quit');
  if (NET.role != 'solo' && !keepNet) {
    netClose();
  } else if (!keepNet) {
    balanceDiscard();
  }
  exitMarket();
  state = 'menu';
  document.body.classList.remove('spectating');
  dirty = true;
  paused = chooseOn = hostMenuOpen = false;
  lvlWait = 0;
  $('up').classList.add('h');
  $('pm').classList.add('h');
  $('msg').style.opacity = 0;
  $('menu').classList.add('h');
  $('lowhp').classList.remove('on');
  $('main').classList.remove('h');
}
function soloMenu() {
  const wl = $('wlist');
  if (!wl.children.length) {
    const ci = clsInfo();
    WN.forEach((n, i) => {
      const b = document.createElement('button'),
        s = document.createElement('small');
      b.append((typeof TB_WN != 'undefined' ? TB_WN[i][0] + ' ' : '') + n, s);
      s.textContent = ci[i][0];
      b.addEventListener('pointerdown', () => {
        $('menu').classList.add('h');
        reset(i);
      });
      wl.appendChild(b);
    });
  }
  $('main').classList.add('h');
  $('menu').classList.remove('h');
}
$('m-back').addEventListener('pointerdown', () => {
  $('menu').classList.add('h');
  $('main').classList.remove('h');
});
let GENDER = 'm';
document.querySelectorAll('#gsel [data-g]').forEach((b) =>
  b.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    GENDER = b.dataset.g;
    document.querySelectorAll('#gsel [data-g]').forEach((x) => x.classList.toggle('on', x === b));
  })
);
