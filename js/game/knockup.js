// Knock-up ("airborne") crowd control: the target is thrown into the air and can't move or act until it lands.
// By design no CC resistance (defCcResist) shortens it, and its stun is re-asserted every frame so a cleanse can't end it early.
// Classes call applyKnockUp(e, seconds, onLand); onLand(e) runs as the caster when the target lands.
const KNOCKUP_HEIGHT = 2.2; // peak height of the lifted body, in units

// Keeps e stunned for at least its remaining knock-up time (arena proxies skip the CC resistance on purpose).
function knockUpHold(e) {
  if (e.pvp) {
    e._st = Math.max(e._st, e.kup);
    return;
  }
  e.stun = Math.max(e.stun || 0, e.kup);
  e.ap = 0;
}

// Throws enemy or rival proxy e into the air for seconds; onLand(e) runs as the current player P when it lands.
function applyKnockUp(e, seconds, onLand) {
  if (e.dead || e.t.crate || !(seconds > 0)) {
    return;
  }
  e.kup = Math.max(e.kup || 0, seconds * TS);
  e.kupLand = onLand || null;
  e.kupOwner = P;
  if (e.pvp) {
    ccForce(e);
  }
  knockUpHold(e);
  const bodyKind = e.pvp ? 1 : 0;
  const bodyId = e.pvp ? PL.indexOf(e.pl) : e.id;
  V_('knockup', bodyKind, bodyId, seconds);
}

// Per-frame countdown (statusTick); calls the landing callback once the time is up.
function knockUpTick(e, dt) {
  if (!(e.kup > 0)) {
    return;
  }
  e.kup -= dt;
  if (e.kup > 0) {
    knockUpHold(e);
    return;
  }
  e.kup = 0;
  const onLand = e.kupLand;
  const owner = e.kupOwner;
  e.kupLand = null;
  e.kupOwner = null;
  if (onLand && owner && !owner.gone) {
    withP(owner, () => {
      if (!e.dead) {
        onLand(e);
      }
    });
  }
}
defStatus({
  fields: { kup: 0, kupLand: null, kupOwner: null },
  tick: knockUpTick,
});

// --- Visual: the body rises and falls back (host, guests and replays play it from the 'knockup' event) ---
const KNOCKUP_LIFTS = [];
// Starts the lift of body kind/id (see kbBody) for seconds.
function knockUpFx(bodyKind, bodyId, seconds) {
  const figure = kbBody(bodyKind, bodyId);
  if (!figure) {
    return;
  }
  for (let i = KNOCKUP_LIFTS.length - 1; i >= 0; i--) {
    if (KNOCKUP_LIFTS[i].figure === figure) {
      KNOCKUP_LIFTS.splice(i, 1);
    }
  }
  KNOCKUP_LIFTS.push({ figure, t: 0, dur: seconds * TS });
  const p = figure.position;
  decal('wave', p.x, p.z, 1.6, 0xe0f4ff, { from: 0.2, life: 0.35 });
  puff(p.x, p.z, 0.8, 0x9a8868, 8);
}
VX.knockup = knockUpFx;

// Moves every lifted body along its arc: fast rise, hang time near the top, fast fall.
function knockUpLiftTick(dt) {
  for (let i = KNOCKUP_LIFTS.length - 1; i >= 0; i--) {
    const lift = KNOCKUP_LIFTS[i];
    lift.t += dt;
    const progress = Math.min(1, lift.t / lift.dur);
    lift.figure.position.y = KNOCKUP_HEIGHT * Math.pow(Math.sin(progress * PI), 0.6);
    if (progress < 1) {
      continue;
    }
    lift.figure.position.y = 0;
    const p = lift.figure.position;
    decal('wave', p.x, p.z, 1.4, 0xfff0c0, { from: 0.2, life: 0.3 });
    puff(p.x, p.z, 0.7, 0x9a8868, 10);
    KNOCKUP_LIFTS.splice(i, 1);
  }
}

// Puts every lifted body back on the ground (new game or arena round).
function knockUpReset() {
  for (const lift of KNOCKUP_LIFTS) {
    lift.figure.position.y = 0;
  }
  KNOCKUP_LIFTS.length = 0;
}
classHooks({ fxTick: knockUpLiftTick, reset: knockUpReset });
