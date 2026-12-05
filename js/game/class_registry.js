// Class registry: the only place where the engine learns about classes. Class files register at the bottom with
// defClass(w,{...}), classHooks({...}), defBuffs(...); the engine only loops these lists and never names a class.
// Related registries: charge.js (hold-to-cast), damage_mods.js (damage/speed), shields.js, status.js (slows/CC).
//
// classHooks lifecycle kinds (a value is one function or an array; hooks run in script load order):
//   end(pl)         drop the player's class state (death, respawn, new arena round)
//   down(pl)        extra work when the player goes down (runs after end)
//   interrupt(pl)   a stun landed: cancel whatever skill the class has in progress (runs with P = pl)
//   cc(pl)          any crowd control (stun, root, fear, silence, knock-up) landed on pl: cancel what CC breaks (P = attacker)
//   reset()         wipe the class's world objects (new game, new arena round)
//   tick(dt)        per-frame world update, early phase
//   fxTick(dt)      visual-only per-frame update; also runs on guests (which don't simulate)
//   lateTick(dt)    per-frame world update, after enemies/collisions
//   playerTick(dt)  per-frame update of the current player P (alive only)
//
// defClass(w, {...}) hooks (w = weapon index; calls for the same w merge):
//   skill(i)       casts skill i (after the common checks and payment)
//   pose[3]        cast animation per skill: 'raise' | 'shout' | 'bow' | 0
//   early(i)       runs before the silence check; return true to swallow the key press
//   guard(i)       return true to refuse starting skill i (and pop its own message)
//   payHp(i)       skill i is paid in health instead of mana
//   cost(i,lv)     cost of skill i at level lv; null/undefined = use the table
//   costText(i,lv) label shown instead of the cost; noCost(i): the skill shows no cost at all
//   dim(i)         greys out the skill button for a class-specific reason (besides cooldown/mana)
//   glow(i)        CSS box-shadow of skill button i while active ('' = none)
//   altKit(pl)     'skill_short.*' keys replacing the three skill labels while pl has an alternate button set (null = normal)
//   aim(i)         aim preview spec of skill i (see aimSpec in js/input/aim.js) or null; runs with P = local player
//   basicAim()     aim spec of the basic attack when it lands on the cursor (touch controls)
//   tipAlt(i)      replacement tooltip of skill i while it works differently (alternate button set, recast); null = normal
//   dashRedirect(direction)  on dash key: return true if the class used the press for something else (no dash)
//   holdAt()       hit-stop 'at' of this class's melee hits (default HIT_FX.hold.at); arenaHit(A,e): A hits e in the arena
//   noMana         no mana bar (pays in health); noRepeat(i): holding the key must not re-cast skill i (it toggles)
//   energyBar      the mana resource is shown as a yellow energy bar (graphics, name and popup)
//   statAtkMul(snap) attack-interval multiplier for the stats panel (same as atkInterval, from a stat snapshot)
//   bot(me,tg,td)  replaces the generic bot skill logic; botSkip(me,i,tg): true = generic bot holds skill i back
//   cdFree(i)      skill i can be pressed while its cooldown runs
//   castInChannel(i)  skill i can be cast while P is channeling, without cancelling the channel
//   busy(i)        state that blocks skill i, basic attacks and dashing (no i) (rolling, leaping, ice cube...)
//   noDash() / noAttack()  reasons the player cannot dash / basic-attack now
//   moveLocked(pl) true while pl cannot steer; phasing(pl): true while pl goes through walls, pillars and units
//   animState(pl)  extra figure animation flags that change over time, merged over anim
//   attack()       the basic attack (omit for the plain arc swing); attackCost(): mana per attack; atkInterval(): cooldown multiplier
//   onSwing()      extra effect of the plain arc swing; swingSfx: its SFX name; onSwingHit(): that swing hit an enemy
//   onBasicHit(enemy)  a basic-attack hit (melee or ranged) of the acting player P landed on enemy
//   holdLifesteal(pl, amount)  lifesteal pl just earned; return true to keep it and heal pl later
//   damageStyle    the <CLASS>_DAMAGE balance table: per damage source ('b', 's0'..'s2', 'p') its type ('AD' is reduced by
//                  armor, 'AP' by magic resist), the stat it scales with and supportScaling (heals and shields); weapon
//                  classes add apRatio to scaling entries
//   basicAp()      caster classes: AP ratio of their basic attack when it scales with AP
//   onDash()       clean-up when the player dashes
// Figure hooks:
//   mesh           weapon model id in ORC_WEAPONS; mount(model): group holding the model instead of the hand (saved in userData[mountKey])
//   offhand        model also held in the other hand; weaponScale: model size; look: fig() flags (pad, hair, punk, shaman)
//   forearmGear(o) [{mount, model, scale, hand}] strapped to the off forearm (hand: true = the weapon forearm) at
//                  GEAR_MOUNTS[mount] (js/anim/gear_mounts.js)
//   dress(o,up)    adds gear before CLASS_GEAR; coat(g,o,parts): paints the figure before baking
//   bakeTint(vertex,normal,color,mesh)  tints vertices while baking (also gives userData.skin = the baked meshes)
//   onMake(g) / figureDone(g,o,leather)  run when the orc figure is made / finished
//   anim           flags passed to anim() (dual, bow, shield)
//   twoHanded      holds the weapon with both hands in its idle and walk clips (the female gait keeps the arms)
//   animSet        weapon family of the animation clips (heavy, shield, dual, bow, spear, caster; see js/anim/clip_registry.js)
const CLASS_API = [];
function defClass(w, d) {
  CLASS_API[w] = Object.assign(CLASS_API[w] || {}, d);
}

// The hooks registered for class w; an empty object when the class has none, so callers never check for undefined.
function classApi(w) {
  return CLASS_API[w] || {};
}

// True when skill `skillIndex` of class w is paid with health instead of mana.
function payHpOf(w, skillIndex) {
  const payHp = classApi(w).payHp;
  return Boolean(payHp && payHp(skillIndex));
}

// True when the skill shows no cost at all (neither on its button nor in its tooltip).
function classHidesCost(w, skillIndex) {
  const noCost = classApi(w).noCost;
  return Boolean(noCost && noCost(skillIndex));
}

// True when the class has no mana bar because it pays with health.
function classHasNoMana(w) {
  return Boolean(classApi(w).noMana);
}

// True when class w shows its mana as an energy bar.
function classUsesEnergy(w) {
  return Boolean(classApi(w).energyBar);
}

// Text key of the popup shown when class w cannot pay a cost with its resource.
function noResourceKey(w) {
  if (classUsesEnergy(w)) {
    return 'passive.no_energy';
  }
  return 'passive.no_mana';
}

// True when holding the key of skill `skillIndex` must not re-cast it (the skill toggles or channels).
function classBlocksKeyRepeat(w, skillIndex) {
  const noRepeat = classApi(w).noRepeat;
  return Boolean(noRepeat && noRepeat(skillIndex));
}

// Damage style entry of one source of class w; an empty object when the class declares none.
function damageEntry(w, source) {
  const style = classApi(w).damageStyle;
  return (style && style[source]) || {};
}

// 'AD', 'AP' or 'TRUE' (no resistance): which resistance reduces the damage of a source of class w (no source = basic attack).
function damageTypeOf(w, source) {
  return damageEntry(w, source || 'b').type || 'AP';
}

// 'AD' or 'AP': the stat the damage of a source of class w scales with.
function damageScalingOf(w, source) {
  return damageEntry(w, source).scaling || 'AP';
}

// 'AD' or 'AP': the stat the heals and shields of a source of class w scale with.
function supportScalingOf(w, source) {
  return damageEntry(w, source).supportScaling || 'AP';
}

// Damage type of the hit being applied by a player of class w: the forced type, else the one of the current source.
function hitDamageType(w) {
  return forcedDamageType || damageTypeOf(w, TSRC);
}

let forcedDamageType = null;

// Runs applyDamage with its hits typed as damageType, for damage whose type differs from its telemetry source.
function withDamageType(damageType, applyDamage) {
  const previousType = forcedDamageType;
  forcedDamageType = damageType;
  try {
    return applyDamage();
  } finally {
    forcedDamageType = previousType;
  }
}

// AP ratio of the basic attack of caster class w; 0 for weapon classes.
function classBasicApRatio(w) {
  const basicAp = classApi(w).basicAp;
  return basicAp ? basicAp() : 0;
}

// True when the skill button is greyed out for a class-specific reason.
function classButtonDimmed(w, skillIndex) {
  const dim = classApi(w).dim;
  return Boolean(dim && dim(skillIndex));
}

// CSS box-shadow of the skill button while its effect is active; '' when there is none.
function classButtonGlow(w, skillIndex) {
  const glow = classApi(w).glow;
  return (glow && glow(skillIndex)) || '';
}

// Label keys replacing the three skill labels while the player has an alternate button set; null otherwise.
function classAltKit(player) {
  const altKit = classApi(player.w).altKit;
  return (altKit && altKit(player)) || null;
}

// Tooltip of the skill while the alternate button set shows; null when the normal tooltip applies.
function classAlternateTip(w, skillIndex) {
  const tipAlt = classApi(w).tipAlt;
  return (tipAlt && tipAlt(skillIndex)) || null;
}

// Flags the class adds to the figure animation ({dual, bow, shield}); an empty object when it has none.
function classAnimFlags(player) {
  const api = classApi(player.w);
  const state = api.animState ? api.animState(player) : null;
  return { ...api.anim, ...state };
}

// True while the class keeps player from steering.
function classMoveLocked(player) {
  const moveLocked = classApi(player.w).moveLocked;
  return Boolean(moveLocked && moveLocked(player));
}

// True while player goes through walls, pillars and units.
function classPhasing(player) {
  const phasing = classApi(player.w).phasing;
  return Boolean(phasing && phasing(player));
}

// True when the class's figure is the shaman model (affects the gear built for it).
function classIsShaman(w) {
  const look = classApi(w).look;
  return Boolean(look && look.shaman);
}

// Hit-stop 'at' value of the class's melee hits; undefined when the class uses the default.
function classHoldAt(w) {
  const holdAt = classApi(w).holdAt;
  return holdAt ? holdAt() : undefined;
}

// Lets the attacker's class react to hitting an enemy in the arena (e.g. remembering its focus target).
function classArenaHit(attacker, enemy) {
  const arenaHit = classApi(attacker.w).arenaHit;
  if (arenaHit) {
    arenaHit(attacker, enemy);
  }
}

// Attack-interval multiplier for the stats panel, from a stat snapshot; 1 when the class has none.
function classStatAttackMult(w, stats) {
  const statAtkMul = classApi(w).statAtkMul;
  return statAtkMul ? statAtkMul(stats) : 1;
}

// True when the class asks the generic bot to hold skill `skillIndex` back against `target`.
function classBotSkipsSkill(bot, skillIndex, target) {
  const botSkip = classApi(bot.w).botSkip;
  return Boolean(botSkip && botSkip(bot, skillIndex, target));
}
// Applies lifesteal earned by player pl: heals now unless the class holds it back to deliver it later.
function lifestealHeal(pl, amount) {
  const holdLifesteal = classApi(pl.w).holdLifesteal;
  if (holdLifesteal && holdLifesteal(pl, amount)) {
    return;
  }
  tmHeal(pl, amount, 's0');
}
const CLASS_HOOKS = {
  end: [],
  down: [],
  interrupt: [],
  cc: [],
  reset: [],
  tick: [],
  fxTick: [],
  lateTick: [],
  playerTick: [],
};
function classHooks(h) {
  for (const k in h) {
    if (!CLASS_HOOKS[k]) {
      throw new Error('classHooks: unknown kind ' + k);
    }
    CLASS_HOOKS[k].push(...[].concat(h[k]));
  }
}
const classEnd = (pl) => {
  chargeCancel(pl);
  for (const f of CLASS_HOOKS.end) {
    f(pl);
  }
};
const classDown = (pl) => {
  classEnd(pl);
  for (const f of CLASS_HOOKS.down) {
    f(pl);
  }
};
// Cancels the class skills pl has in progress; the caller makes pl the acting player.
const classInterrupt = (pl) => {
  for (const hook of CLASS_HOOKS.interrupt) {
    hook(pl);
  }
};
// Lets every class cancel what any crowd control breaks on player pl.
const classCc = (pl) => {
  for (const hook of CLASS_HOOKS.cc) {
    hook(pl);
  }
};
const classReset = () => {
  for (const f of CLASS_HOOKS.reset) {
    f();
  }
};
const classFxTick = (dt) => {
  for (const f of CLASS_HOOKS.fxTick) {
    f(dt);
  }
};
const classTick = (dt) => {
  for (const f of CLASS_HOOKS.tick) {
    f(dt);
  }
  classFxTick(dt);
};
const classLateTick = (dt) => {
  for (const f of CLASS_HOOKS.lateTick) {
    f(dt);
  }
};
const classPlayerTick = (dt) => {
  for (const f of CLASS_HOOKS.playerTick) {
    f(dt);
  }
};
// Concealment: defConcealed(pl => bool) marks a player as unseen by enemies (their floating texts are hidden).
const CONCEALMENTS = [];
function defConcealed(check) {
  CONCEALMENTS.push(check);
}
// True while any class conceals player pl.
const isConcealed = (pl) => CONCEALMENTS.some((check) => check(pl));
// Extra per-player network fields: defPlayerSync(write(pl) -> number, read(pl, value)); the host sends them after the
// fixed player fields, in registration order, and guests read them back with read.
const PLAYER_SYNC = [];
function defPlayerSync(write, read) {
  PLAYER_SYNC.push({ write, read });
}
// Extra per-monster network fields: defEnemySync(write(enemy) -> number, read(enemy, value)); same contract as
// defPlayerSync, for the monster rows of the snapshot.
const ENEMY_SYNC = [];
function defEnemySync(write, read) {
  ENEMY_SYNC.push({ write, read });
}
const SYNCED_TIMER_PRECISION = 1000; // timers travel as integers: game units x this
// Countdown the host owns and guests must see: framesLeft(pl) gives the time left in game units on the host. Guests get
// it every snapshot and keep counting it down locally between snapshots, so it drops smoothly like a local timer.
// Returns timeLeft(pl): the time left in game units on any client (0 when over), ready for a buff's `t`.
function defPlayerTimer(name, framesLeft) {
  const field = 'syncedTimer_' + name;
  defPlayerSync(
    (pl) => Math.round(framesLeft(pl) * SYNCED_TIMER_PRECISION),
    (pl, value) => {
      pl[field] = { left: value / SYNCED_TIMER_PRECISION, at: performance.now() };
    }
  );
  return (pl) => {
    if (NET.role != 'guest') {
      return framesLeft(pl);
    }
    const synced = pl[field];
    if (!synced) {
      return 0;
    }
    const elapsedGameTime = ((performance.now() - synced.at) / 1000) * TS;
    return Math.max(0, synced.left - elapsedGameTime);
  };
}
// Buff icons: defBuffs(order, (L,s,f1)=>{...}) adds entries to list L (s formats seconds, f1 = rt).
// Every function runs for the acting player whatever the class (allies can hold each other's shields); order = on-screen order.
const BUFFS = [];
function defBuffs(order, fn) {
  BUFFS.push({ order, fn });
  BUFFS.sort((a, b) => a.order - b.order);
}
// Debuff icons (top left): defDebuff({id, read, view}).
//   read(proxy, pl)     host/solo: [timeLeft, ...numbers] while pl suffers it (proxy = its arena target), else null
//   view(values, secs)  any client: {ic, n, v, c, tip} from those numbers, in the local language (secs formats time)
const DEBUFFS = [];
function defDebuff(debuff) {
  DEBUFFS.push(debuff);
}
// Debuffs player pl suffers right now, as [id, timeLeft, ...numbers] rows that can travel over the network.
function readDebuffs(pl) {
  const proxy = pl.pvpE;
  if (!ARENA.on || !proxy || pl.down || pl.gone) {
    return [];
  }
  const rows = [];
  for (const debuff of DEBUFFS) {
    const values = debuff.read(proxy, pl);
    if (values) {
      rows.push([debuff.id, ...values]);
    }
  }
  return rows;
}
