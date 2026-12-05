// Browser back button guard: during a match, "back" asks for confirmation instead of leaving.
// A spare history entry sits on top while a match runs; pressing back pops it (popstate) and we ask.
const BACK_GUARD = { armed: false, href: '' };

// True while a match is running (anything but the main menu / lobby screens).
function backGuardActive() {
  return state != 'menu';
}

// Pushes the spare history entry if a match is running and it isn't there yet; needs a user gesture to stick.
function backGuardArm() {
  if (!backGuardActive()) {
    return;
  }
  if (BACK_GUARD.armed) {
    BACK_GUARD.href = location.href;
    return;
  }
  try {
    history.pushState({ backGuard: 1 }, '', location.href);
    BACK_GUARD.armed = true;
    BACK_GUARD.href = location.href;
  } catch (e) {}
}

// Back pressed: the spare entry is gone. Outside a match, keep going back; inside, ask before leaving.
function backGuardPop() {
  if (!BACK_GUARD.armed) {
    return;
  }
  BACK_GUARD.armed = false;
  if (!backGuardActive()) {
    history.back();
    return;
  }
  const guardedHref = BACK_GUARD.href;
  if (confirm(tl('menu.confirm_leave_back'))) {
    showMenu();
    return;
  }
  try {
    history.pushState({ backGuard: 1 }, '', guardedHref);
    BACK_GUARD.armed = true;
  } catch (e) {}
}

addEventListener('pointerdown', backGuardArm, true);
addEventListener('keydown', backGuardArm, true);
addEventListener('popstate', backGuardPop);
