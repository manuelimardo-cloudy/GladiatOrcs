// Class registry: the one place where the engine learns about classes. Every class file registers itself at the bottom with defClass(w,{...})
// (skills, basic attack, tooltips, passive), classHooks({...}) (lifecycle), defBuffs(...), and the engine only ever loops these lists, so it never
// names a class. Related registries: charge.js (hold-to-cast skills), damage_mods.js (damage and speed), shields.js, status.js (slows and CC).
// Lifecycle hooks (classHooks) kinds:
//   end(pl)         drop the player's class state (death, respawn, new arena round)
//   down(pl)        extra work only when the player goes down (runs after end)
//   reset()         wipe a class's world objects (new game, new arena round)
//   tick(dt)        per-frame world update, early phase
//   fxTick(dt)      visual-only per-frame update; also runs on guests (which do not simulate)
//   lateTick(dt)    per-frame world update, after enemies/collisions
//   playerTick(dt)  per-frame update of the current player P (alive only)
// A value can be one function or an array of them. Hooks run in script load order.
// defClass(w, {...}) registers what the engine needs to cast a class's skills (w = weapon index; calls for the same w merge):
//   skill(i)     casts skill i (after the common checks and the mana/health payment)
//   pose[3]      cast animation per skill: 'raise' | 'shout' | 'bow' | 0
//   early(i)     runs before the silence check; return true to swallow the key press (e.g. cancelling a running ability)
//   guard(i)     class-specific reasons the skill cannot start; return true to refuse (and pop its own message)
//   payHp(i)     the cost of skill i is paid in health instead of mana
//   cost(i,lv)   cost of skill i at level lv when it is not the table's mana value (return null/undefined to use the table)
//   costText(i,lv) label shown instead of the cost (e.g. a per-second drain); noCost(i): the skill shows no cost at all
//   dim(i)       the skill button is greyed out for a class-specific reason (besides cooldown/mana)
//   glow(i)      CSS box-shadow of skill button i while it is active (return a string, or '' for none)
//   altKit(pl)   keys of 'skill_short.*' replacing the three skill labels while pl has an alternate button set (null = normal); costs show as free
//   aim(i)       aim preview spec of skill i (see aimSpec in js/input/aim.js), or null; runs with P = the local player
//   basicAim()   aim spec of the basic attack when it lands on the cursor (touch controls)
// Figure: mesh = weapon model id in ORC_WEAPONS; mount(model) returns the group that holds the model instead of the hand (saved in the figure's userData[mountKey]); offhand = the model is also held in the other hand;
// weaponScale = size of the model; look = fig() flags (pad, hair, punk, shaman); dress(o,up) adds gear before CLASS_GEAR; coat(g,o,parts) paints the figure before it is baked and bakeTint(vertex,normal,color,mesh) tints its vertices while baking (a class with bakeTint also gets userData.skin, the baked meshes); onMake(g) / figureDone(g,o,leather) run when the
// orc figure is made / finished; anim = flags passed to anim() (dual, bow, shield).
//   dashRedirect(direction)  runs when the dash key is pressed: return true when the class used the press for something else (no dash)
//   holdAt()     hit-stop 'at' value of this class's melee hits (default HIT_FX.hold.at); arenaHit(A,e) runs when A (this class) hits e in the arena
//   tipAlt(i)    tooltip of skill i while the class shows its alternate button set (return null for the normal one)
//   noMana       the class has no mana bar (it pays in health); noRepeat(i) holding the key must not re-cast skill i (it toggles)
//   statAtkMul(snap) attack-interval multiplier shown in the stats panel (same effect as atkInterval, from a stat snapshot)
//   bot(me,tg,td)  replaces the generic bot skill logic for the class; botSkip(me,i,tg) true = the generic bot holds skill i back
//   cdFree(i)    skill i can be pressed even while its cooldown runs
//   busy()       the class is in a state that blocks skills, basic attacks and dashing (rolling, leaping, an ice cube...)
//   noDash()     reasons the player cannot dash
//   noAttack()   extra reasons it cannot basic-attack right now
//   attack()     the class's basic attack (omit for the plain arc swing); attackCost() mana per basic attack; atkInterval() multiplier on the attack cooldown
//   onSwing()    extra effect of the plain arc swing; swingSfx: name of its sound in SFX; onAttack(): runs on every basic attack
//   onDash()     clean-up when the player dashes; swingVel: movement multiplier while swinging (default CHARACTER.velOnAttack)
const CLASS_API=[];
function defClass(w,d){CLASS_API[w]=Object.assign(CLASS_API[w]||{},d)}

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

// True when holding the key of skill `skillIndex` must not re-cast it (the skill toggles or channels).
function classBlocksKeyRepeat(w, skillIndex) {
  const noRepeat = classApi(w).noRepeat;
  return Boolean(noRepeat && noRepeat(skillIndex));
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

// Label keys that replace the three skill labels while player has an alternate button set (the bard choosing a song); null otherwise.
function classAltKit(player) {
  const altKit = classApi(player.w).altKit;
  return (altKit && altKit(player)) || null;
}

// Tooltip of skill `skillIndex` while the alternate button set is shown; null when the normal tooltip applies.
function classAlternateTip(w, skillIndex) {
  const tipAlt = classApi(w).tipAlt;
  return (tipAlt && tipAlt(skillIndex)) || null;
}

// Flags the class adds to the figure animation ({dual, bow, shield}); an empty object when it has none.
function classAnimFlags(w) {
  return classApi(w).anim || {};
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

// Attack-interval multiplier shown in the stats panel for class w, read from a stat snapshot; 1 when the class has none.
function classStatAttackMult(w, stats) {
  const statAtkMul = classApi(w).statAtkMul;
  return statAtkMul ? statAtkMul(stats) : 1;
}

// True when the class asks the generic bot to hold skill `skillIndex` back against `target`.
function classBotSkipsSkill(bot, skillIndex, target) {
  const botSkip = classApi(bot.w).botSkip;
  return Boolean(botSkip && botSkip(bot, skillIndex, target));
}
const CLASS_HOOKS={end:[],down:[],reset:[],tick:[],fxTick:[],lateTick:[],playerTick:[]};
function classHooks(h){for(const k in h){if(!CLASS_HOOKS[k])throw new Error('classHooks: unknown kind '+k);CLASS_HOOKS[k].push(...[].concat(h[k]))}}
const classEnd=pl=>{chargeCancel(pl);for(const f of CLASS_HOOKS.end)f(pl)};
const classDown=pl=>{classEnd(pl);for(const f of CLASS_HOOKS.down)f(pl)};
const classReset=()=>{for(const f of CLASS_HOOKS.reset)f()};
const classFxTick=dt=>{for(const f of CLASS_HOOKS.fxTick)f(dt)};
const classTick=dt=>{for(const f of CLASS_HOOKS.tick)f(dt);classFxTick(dt)};
const classLateTick=dt=>{for(const f of CLASS_HOOKS.lateTick)f(dt)};
const classPlayerTick=dt=>{for(const f of CLASS_HOOKS.playerTick)f(dt)};
// Buff icons: defBuffs(order, (L,s,f1)=>{...}) adds entries to the list L (s formats seconds, f1 = rt). Every registered function runs for the
// acting player and shows what it carries, whatever the class (allies can hold each other's shields); order keeps the on-screen order.
const BUFFS=[];
function defBuffs(order,fn){BUFFS.push({order,fn});BUFFS.sort((a,b)=>a.order-b.order)}
