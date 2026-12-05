// Necromancer staff (weapon 11): bone bolt, bone shield, skeletons and spectral hook.
// Times are in seconds (x TS when used); ability damage = abilityDmg(damage, ap) = skill-level damage + AP x ap.
// passive: deadly touch (strikes, pct, minExtra, markDur), see necroHit.
// Balance table NECRO lives in constants/class_stats/necro.js. shield.lowBonus applies below `low` health; skel.spd is a multiple of
// the necromancer's speed; hook.w is the hitbox half-width. The bolt stops on the first target.
// NSK: skeletons, NHK: hooks in flight, NECRO_DRAGGED: enemies being dragged (host/solo only).
const NSK = [];
const NHK = [];
const NECRO_DRAGGED = [];
const NECRO_BOLT_KIND = 15; // projectile look and snapshot code of the bone bolt
let nextSkeletonId = 0;
// SKHIT: set while a skeleton strikes, so that hit counts as melee and doesn't move the necromancer's focus.
let SKHIT = false;

// --- Basic attack ---
// Builds the bone bolt mesh at (x, y, z): a shaft with a cone tip and a crossguard.
function boneBolt(x, y, z) {
  const group = new THREE.Group();
  const tip = mesh(geo('Cone', 0.12, 0.5, 5), 0xf0e8d0, 0, 0, 0.5);
  tip.rotation.x = PI / 2;
  group.add(B(0.09, 0.09, 0.7, 0xd8cca8, 0, 0, 0), tip, B(0.22, 0.1, 0.1, 0xd8cca8, 0, 0, -0.38));
  group.position.set(x, y, z);
  return group;
}
// Mana spent by one bone bolt (also shown in the tooltip).
const necroCost = () => P.mmp * NECRO.bolt.mp;
// Basic attack: pays mana and fires a bone bolt. Travels with the arrows (PA): no pierce, so it stops on the first target.
function necroAttack() {
  P.mp = Math.max(0, P.mp - necroCost());
  const boltRow = NECRO.bolt;
  const facingAngle = P.g.rotation.y;
  const boltObject = boneBolt(P.p.x, 1.4, P.p.z);
  boltObject.rotation.y = facingAngle;
  S.add(boltObject);
  PA.push({
    m: boltObject,
    k: NECRO_BOLT_KIND,
    v: V(Math.sin(facingAngle) * boltRow.sp, 0, Math.cos(facingAngle) * boltRow.sp),
    life: boltRow.rng / boltRow.sp,
    d: atkDmg(),
    pierce: 0, // 0: stops on the first target
    slow: 0, // no slow
    bas: 0, // not a basic arrow
    pen: 0, // not a piercing arrow
    h: [], // targets already hit
    ow: P, // owner
  });
  SFX.boneshot();
}
// Every NECRO.passive.strikes-th consecutive bolt on a target adds max(minExtra, pct x target max health). Runs as P.
// The count lives on the target (e.nm = {n,t,ow}) so everyone sees it; it expires after markDur seconds without a hit.
function necroHit(enemy) {
  const passiveRow = NECRO.passive;
  const strikeCount = enemy.nm && enemy.nm.ow === P ? enemy.nm.n + 1 : 1;
  if (strikeCount < passiveRow.strikes) {
    enemy.nm = { n: strikeCount, t: passiveRow.markDur * TS, ow: P };
    return;
  }
  enemy.nm = null;
  {
    const enemyPosition = enemy.g.position;
    const markHeight = enemy.pvp ? 1.4 : 1.3 * enemy.t.s;
    for (let circleIndex = 0; circleIndex < passiveRow.strikes; circleIndex++) {
      const [circleX, circleY, circleZ] = markPosition(enemyPosition, circleIndex, markHeight);
      glow(circleX, circleY, circleZ, 0xfff4d8, { size: 1, life: 0.25, grow: 1.2, alpha: 0.9 });
      burst({ x: circleX, z: circleZ }, MARK_COLOR, 6);
    }
  }
  if (enemy.dead && !enemy.pvp) {
    return;
  }
  const extraDamage = Math.max(passiveRow.minExtra, passiveRow.pct * (enemy.max || enemy.hp || 0));
  hurt(enemy, extraDamage, true);
  SFX.necropop();
  const enemyPosition = enemy.g.position;
  burst(enemyPosition, 0xe8dcc0, 12);
  pop(enemyPosition, lk('float.death_touch'), '#f0e8d0');
}
// Host/solo: expires marks and clears those of dead targets (an arena proxy's "dead" is read as the mark owner).
function necroMarkTick(dt) {
  for (const enemy of E) {
    const mark = enemy.nm;
    if (!mark) {
      continue;
    }
    mark.t -= dt;
    if (mark.t <= 0 || mark.ow.down || mark.ow.gone || withP(mark.ow, () => enemy.dead)) {
      enemy.nm = null;
    }
  }
}
// Every client: three slowly orbiting circles around the target; each hit fills one, the 3rd pops (see necroHit).
const MARK_COLOR = 0xe8dcc0;
const MARK_ORBIT_RADIUS = 0.8; // distance of the orbiting circles from the target
const MARK_CIRCLE_RADIUS = 0.26; // radius of each circle
// Position [x, y, z] of mark circle `circleIndex` orbiting around `center` at height `height`.
const markPosition = (center, circleIndex, height) => {
  const angle = (T / TS) * 1.6 + (circleIndex * PI * 2) / NECRO.passive.strikes;
  return [center.x + Math.cos(angle) * MARK_ORBIT_RADIUS, height, center.z + Math.sin(angle) * MARK_ORBIT_RADIUS];
};
// Draws the passive's mark circles on every enemy and rival orc (filled circles = hits counted so far).
function necroMarkFx() {
  // Draws all circles around `center`; the first `filledCount` are lit.
  const drawMarks = (center, filledCount, height) => {
    if (!filledCount) {
      return;
    }
    for (let circleIndex = 0; circleIndex < NECRO.passive.strikes; circleIndex++) {
      const [circleX, circleY, circleZ] = markPosition(center, circleIndex, height);
      const isFilled = circleIndex < filledCount;
      const dotCount = LOWFX ? 4 : 7;
      for (let dotIndex = 0; dotIndex < dotCount; dotIndex++) {
        const dotAngle = (dotIndex / dotCount) * PI * 2;
        glow(
          circleX + Math.cos(dotAngle) * MARK_CIRCLE_RADIUS,
          circleY + Math.sin(dotAngle) * MARK_CIRCLE_RADIUS,
          circleZ,
          isFilled ? MARK_COLOR : 0x8a8068,
          {
            size: isFilled ? 0.2 : 0.13,
            alpha: isFilled ? 0.95 : 0.35,
            life: 0.1,
            grow: 0,
          }
        );
      }
      if (isFilled) {
        glow(circleX, circleY, circleZ, 0xfff4d8, { size: 0.34, alpha: 0.6, life: 0.1, grow: 0 });
      }
    }
  };
  const isGuest = NET.role == 'guest';
  for (const enemy of E) {
    if (!enemy.dead && !enemy.pvp && enemy.g.visible) {
      let filledCount = 0;
      if (isGuest) {
        filledCount = enemy.nmN | 0;
      } else if (enemy.nm) {
        filledCount = enemy.nm.n;
      }
      drawMarks(enemy.g.position, filledCount, 1.3 * enemy.t.s);
    }
  }
  for (const pl of PL) {
    if (!pl.down && !pl.gone) {
      let filledCount = 0;
      if (isGuest) {
        filledCount = pl.necroN | 0;
      } else if (pl.pvpE && pl.pvpE.nm) {
        filledCount = pl.pvpE.nm.n;
      }
      drawMarks(pl.p, filledCount, 1.4);
    }
  }
}

// --- Skills ---
// Casts skill `skillIndex` (0 bone shield, 1 skeletons, 2 spectral hook) for P.
function necroSkill(skillIndex) {
  const position = P.p;
  if (skillIndex == 0) {
    const shieldHp = boneAmount(P.hp < P.max * nv(NECRO.shield, 0).low) * sustainMult(P);
    P.bone = nv(NECRO.shield, 0).dur * TS;
    P.boneSh = shieldHp;
    tmShield(P, shieldHp, 's0');
    ring(position.x, position.z, 2, 0xe8dcc0);
    burst(position, 0xe8dcc0, 54);
    pop(position, lk('float.bone_shield'), '#f0e8d0');
  }
  if (skillIndex == 1) {
    summonSkels(nv(NECRO.skel, 1).amount);
  }
  if (skillIndex == 2) {
    const hookRow = nv(NECRO.hook, 2);
    const facingAngle = P.g.rotation.y;
    const hookObject = hookMesh(position.x, 1.2, position.z);
    hookObject.rotation.y = facingAngle;
    S.add(hookObject);
    NHK.push({
      m: hookObject,
      x: position.x,
      z: position.z,
      sx: Math.sin(facingAngle),
      sz: Math.cos(facingAngle),
      s: 0,
      d: abilityDmg(hookRow.damage, hookRow.ap) * skillDmgMult(),
      c: hookRow,
      ow: P,
    });
  }
}

// --- Bone shield ---
// P.bone = time left, P.boneSh = shield points left. Casting it again replaces the shield.
// Points of a new shield; low: cast below NECRO.shield.low health. Shared with the tooltip.
const boneAmount = (low) => {
  const shieldRow = nv(NECRO.shield, 0);
  return (shieldRow.shield + supportAdd(shieldRow.apShield, 's0')) * (low ? 1 + shieldRow.lowBonus : 1);
};
// The shield was destroyed by damage (running as its owner, inside hurtP): the nova goes off on the next necroTick,
// so nobody is hurt from inside another hit, and it still happens if that same hit kills the necromancer.
const BONE_BREAK_QUEUE = [];
// Shield broke: clears it and queues the nova at P's position.
function boneBreak() {
  P.bone = 0;
  P.boneSh = 0;
  BONE_BREAK_QUEUE.push({ ow: P, x: P.p.x, z: P.p.z });
}
// Bone nova at (x, z): damages and roots every enemy in the radius.
function boneNova(x, z) {
  const shieldRow = nv(NECRO.shield, 0);
  const damage = abilityDmg(shieldRow.damage, shieldRow.ap) * skillDmgMult();
  const hitEnemies = [];
  V_('bonenova', x, z, shieldRow.r);
  SFX.necropop();
  eachE(x, z, shieldRow.r, (enemy) => hitEnemies.push(enemy), true);
  for (const enemy of hitEnemies) {
    if (enemy.dead) {
      continue;
    }
    hurt(enemy, damage * rnd(0.95, 1.05));
    if (enemy.dead || enemy.t.crate) {
      continue;
    }
    enemy.root = Math.max(enemy.root || 0, shieldRow.root * TS);
    enemy.ap = 0;
    if (enemy.ls) {
      endLeap(enemy, 3 * TS);
    }
    if (enemy.t.mino) {
      minoEnd(enemy);
    }
    rootEnemy(enemy, shieldRow.root * TS, 'bone');
    pop(enemy.g.position, lk('fx.rooted'), '#f0e8d0');
  }
}
// The enemy the skeletons go after when nothing is near them: the last one P hit or was hit by.
function necroFocus(enemy) {
  if (P.w == 11 && enemy && !enemy.t.crate) {
    P.nfoc = enemy;
  }
}
// Player `pl` fell: clears its shield, focus and the marks it placed.
function necroEnd(pl) {
  pl.bone = 0;
  pl.boneSh = 0;
  pl.nfoc = null;
  for (const enemy of E) {
    if (enemy.nm && enemy.nm.ow === pl) {
      enemy.nm = null;
    }
  }
}

// --- Skeletons ---
// Model size = NECRO.skel.size (constants/orc_stats.js); the team ring and the health bar follow it (scaleFactor, relative to 0.75).
// figure.userData.view: the skeleton as a monster for hit feedback (flash, squash, ragdoll); its id is -skeletonId in 'hit'/'rd' events.
function skelFig(ownerIndex, skeletonId) {
  const owner = PL[ownerIndex];
  const skelRow = nv(NECRO.skel, 1, owner || null);
  const size = skelRow.size;
  const scaleFactor = size / 0.75;
  const figure = fig({ ...TY[9].o, eye: 0x60ff90, s: size });
  const teamColor = owner ? (ARENA.on ? teamCol(owner.team) : PCOL[owner.slot]) : 0x60ff90;
  const litParts = [];
  figure.traverse((node) => {
    if (node.material === MPT) {
      litParts.push(node);
    }
  });
  // The ring is a child of the scaled figure, so it grows with it.
  const teamRing = flat(geo('Ring', 0.62, 0.74, 20), fx(teamColor, 0.7, { depthWrite: false }), 0, 0.06, 0);
  figure.userData.sel = teamRing;
  figure.add(teamRing);
  S.add(figure);
  figure.userData.view = {
    g: figure,
    id: -skeletonId,
    cr: skelRow.rad,
    t: { s: size, c: 0xe3dcc8, o: { skel: 1 } },
    lit: litParts,
    fl: 0,
  };
  const healthBar = makeBar(1, 0.13, 0.5, 1, [[0.09, teamColor, 0]]);
  figure.userData.hpBar = healthBar;
  healthBar.visible = false;
  figure.userData.hpMax = skelRow.hp;
  figure.userData.hpY = 2.2 * scaleFactor;
  return figure;
}
// Host and guests, per frame: red flash and squash after a hit, as on monsters.
function skelFxTick(figure, dt) {
  const view = figure.userData.view;
  view.fl -= dt;
  setFlash(view, view.fl > 0);
  hitSquash(view);
}
// A skeleton killed by damage falls like a monster (the body is then owned by the ragdolls).
function skelCorpse(figure, from) {
  S.remove(figure.userData.hpBar);
  ragdoll(figure.userData.view, from);
}
// Health bar (host and guests), like the enemies': shown only while hurt. It lives in the scene, so removal goes through skelKill.
function skelBar(figure, hp) {
  const healthBar = figure.userData.hpBar;
  const maxHp = figure.userData.hpMax;
  const isShown = hp < maxHp && hp > 0;
  healthBar.visible = isShown;
  if (isShown) {
    placeBar(healthBar, figure.position, figure.userData.hpY + figure.position.y);
    setBar(healthBar, healthBar.fg, hp / maxHp);
  }
}
// Removes a skeleton figure and its health bar from the scene.
function skelKill(figure) {
  S.remove(figure.userData.hpBar);
  kill(figure);
}
// Replaces P's skeletons with `count` new ones placed in a fan in front of it.
function summonSkels(count) {
  const skelRow = nv(NECRO.skel, 1);
  const ownerPosition = P.p;
  const damage = abilityDmg(skelRow.damage, skelRow.ap) * skillDmgMult();
  for (let skeletonIndex = NSK.length - 1; skeletonIndex >= 0; skeletonIndex--) {
    if (NSK[skeletonIndex].ow === P) {
      skelRemove(skeletonIndex);
    }
  }
  for (let fanIndex = 0; fanIndex < count; fanIndex++) {
    const angle = P.g.rotation.y + (fanIndex - (count - 1) / 2) * 1.2;
    const skeletonId = ++nextSkeletonId;
    const figure = skelFig(pid(), skeletonId);
    figure.position.set(ownerPosition.x + Math.sin(angle) * 1.4, 0, ownerPosition.z + Math.cos(angle) * 1.4);
    solid(figure.position, skelRow.rad);
    figure.rotation.y = angle;
    const skeleton = {
      nid: skeletonId,
      g: figure,
      c: skelRow,
      ow: P, // owner
      oi: pid(), // owner index in PL
      hp: skelRow.hp, // health left
      t: skelRow.dur * TS, // lifetime left
      d: damage, // strike damage
      atk: 0, // time until the next strike
      sw: 0, // strike swing animation time left
      side: fanIndex % 2 ? 1 : -1, // side it steers around obstacles
      mark: null, // enemy marked by the hook
      boost: 0, // time left of the hook damage boost
      leap: null, // hook leap in progress
    };
    NSK.push(skeleton);
    if (ARENA.on && NET.role != 'guest') {
      skeleton.proxy = skelProxy(skeleton);
      E.push(skeleton.proxy);
    }
    V_('bonerise', figure.position.x, figure.position.z);
  }
}
// Removes skeleton number `skeletonIndex` of NSK; skeleton.from: where the killing blow came from (without it, e.g. monster hits, the body falls backwards).
function skelRemove(skeletonIndex) {
  const skeleton = NSK[skeletonIndex];
  const position = skeleton.g.position;
  if (skeleton.hp <= 0) {
    const facingAngle = skeleton.g.rotation.y;
    skelCorpse(skeleton.g, skeleton.from || { x: position.x + Math.sin(facingAngle), z: position.z + Math.cos(facingAngle) });
  } else {
    V_('bonerise', position.x, position.z);
    skelKill(skeleton.g);
  }
  NSK.splice(skeletonIndex, 1);
  if (skeleton.proxy) {
    const proxyIndex = E.indexOf(skeleton.proxy);
    if (proxyIndex >= 0) {
      E.splice(proxyIndex, 1);
    }
  }
}

// --- Skeleton health ---
// A skeleton at hp<=0 is removed by the next necroTick, so no list changes while it is being iterated.
function skelDamage(skeleton, damage, color, kind = '') {
  if (skeleton.hp <= 0) {
    return;
  }
  skeleton.hp -= damage;
  const position = skeleton.g.position;
  pop(V(position.x, 1.5, position.z), Math.round(damage), color, kind);
  if (skeleton.hp <= 0) {
    burst(V(position.x, 0.8, position.z), 0xe3dcc8, 14);
    SFX.die();
  }
}
// Waves: monsters' area attacks, and the skeleton within a monster's melee reach (extra = margin).
function skelArea(x, z, radius, damage, color) {
  for (const skeleton of NSK) {
    if (Math.hypot(skeleton.g.position.x - x, skeleton.g.position.z - z) < radius + skeleton.c.rad) {
      skelDamage(skeleton, damage, color);
    }
  }
}
// First living skeleton (not mid-leap) within `extra` of enemy's melee reach, or undefined.
const skelNear = (enemy, extra) =>
  NSK.find(
    (skeleton) =>
      skeleton.hp > 0 &&
      !skeleton.leap &&
      Math.hypot(skeleton.g.position.x - enemy.g.position.x, skeleton.g.position.z - enemy.g.position.z) <
        enemy.cr + skeleton.c.rad + extra
  );
// Arena: a proxy in E (like the totem ones) lets rivals' weapons, skills and zones hit a skeleton through hurt().
// It reads as dead to the owner's team. Crate flag: not auto-targeted, no stun, knockback or lifesteal.
function skelProxy(skeleton) {
  return {
    skel: skeleton,
    pvp: 1,
    id: -1000 - skeleton.nid,
    ti: -1,
    g: skeleton.g,
    cr: skeleton.c.rad,
    t: { s: 1, pvp: 1, crate: 1 },
    pz: [],
    pa: 0,
    pt: 0,
    dots: [],
    side: 1,
    ph: 0,
    fl: 0,
    sw: 0,
    ms: 1,
    ap: 0,
    slow: 0,
    slow2: 0,
    stun: 0,
    root: 0,
    dz: 0,
    src: null,
    get gone() {
      return !NSK.includes(skeleton) || skeleton.hp <= 0 || !ARENA.on || state != 'play';
    },
    get dead() {
      return this.gone || !P || ally(P, skeleton.ow);
    },
    set dead(value) {},
    get hp() {
      return skeleton.hp;
    },
    set hp(value) {},
    get max() {
      return skeleton.c.hp;
    },
    set max(value) {},
  };
}
// The feedback mirrors hurt() on monsters.
function skelHurt(proxy, damage, crit, isDot, hitKind) {
  if (proxy.dead || ARENA.frz > 0) {
    return;
  }
  const skeleton = proxy.skel;
  damage *= outMult(P, skeleton, isDot, true);
  const isKillingBlow = damage >= skeleton.hp;
  if (isKillingBlow) {
    skeleton.from = { x: P.p.x, z: P.p.z };
  }
  if (!isDot) {
    skeleton.g.userData.view.fl = 0.1;
    burst(skeleton.g.position, 0xffd070, 3);
    if (hitKind) {
      hitFx(proxy, hitKind, crit === true, isKillingBlow);
    } else {
      SFX.hit();
    }
  }
  let floatColor = DAMAGE_COLORS[hitDamageType(P.w)];
  let floatKind = '';
  if (isDot) {
    floatColor = '#8be04a';
    floatKind = 'dot';
  } else if (crit) {
    floatColor = '#ffd24a';
    floatKind = 'crit';
  }
  skelDamage(skeleton, damage, floatColor, floatKind);
}
// Runs as the owner (P), so proxies of teammates read as dead and damage is credited to the necromancer.
function skelStep(skeleton, dt) {
  const skelRow = skeleton.c;
  const position = skeleton.g.position;
  skeleton.atk -= dt;
  skeleton.sw = Math.max(0, skeleton.sw - dt);
  if (skeleton.boost > 0) {
    skeleton.boost -= dt;
  }
  if (skeleton.leap) {
    const leap = skeleton.leap;
    leap.t += dt;
    const progress = Math.min(1, leap.t / leap.d);
    position.x = leap.x0 + (leap.x1 - leap.x0) * progress;
    position.z = leap.z0 + (leap.z1 - leap.z0) * progress;
    position.y = Math.sin(progress * PI) * 2.4;
    if (progress >= 1) {
      skeleton.leap = null;
      position.y = 0;
      solid(position, skelRow.rad);
    }
    anim(skeleton.g, false, 0.15);
    return;
  }
  const isValidTarget = (enemy) => enemy && !enemy.dead && E.includes(enemy) && !(enemy.pvp && enemy.pl.stl > 0);
  let target = skeleton.boost > 0 && isValidTarget(skeleton.mark) ? skeleton.mark : nearest(E, position, posE, skelRow.seek);
  if (!target && isValidTarget(P.nfoc)) {
    target = P.nfoc;
  }
  const damageMultiplier = skeleton.boost > 0 && target && target === skeleton.mark ? 1 + skeleton.boostBy : 1;
  const goal = target ? target.g.position : P.p;
  const goalX = goal.x - position.x;
  const goalZ = goal.z - position.z;
  const distance = Math.hypot(goalX, goalZ) || 0.01;
  const stopDistance = target ? target.cr + skelRow.rad + skelRow.reach : 2;
  let isMoving = false;
  if (distance > stopDistance + 0.05) {
    const speed = CHARACTER.speed * (1 + (P.msB || 0)) * skelRow.spd * damageMultiplier;
    const rawDirection = stuckDir(skeleton, position, dt, goalX / distance, goalZ / distance, speed);
    const direction = steerP(position, skelRow.rad, skeleton.side, rawDirection.x, rawDirection.z);
    const stepLength = Math.min(speed * dt, distance - stopDistance);
    position.x += direction.x * stepLength;
    position.z += direction.z * stepLength;
    solid(position, skelRow.rad);
    if (state != 'shop') {
      clampArena(position, 1);
    }
    skeleton.g.rotation.y = Math.atan2(direction.x, direction.z);
    isMoving = true;
  } else {
    skeleton.g.rotation.y = Math.atan2(goalX, goalZ);
    if (target && skeleton.atk <= 0) {
      skeleton.atk = skelRow.iv * TS;
      skeleton.sw = 0.3;
      SKHIT = true;
      try {
        hurt(target, skeleton.d * damageMultiplier * rnd(0.95, 1.05));
      } finally {
        SKHIT = false;
      }
    }
  }
  anim(skeleton.g, isMoving, skeleton.sw);
}

// --- Spectral hook ---
// Builds the spectral hook mesh at (x, y, z): a crossbar, two curved prongs and a shaft.
function hookMesh(x, y, z) {
  const group = new THREE.Group();
  const material = MB(0x60ffb0);
  const addPart = (width, height, depth, offsetX, offsetZ, rotationY = 0) => {
    const part = mesh(geo('Box', width, height, depth), 0, offsetX, 0, offsetZ, material);
    part.rotation.y = rotationY;
    group.add(part);
  };
  addPart(1.5, 0.16, 0.2, 0, 0);
  for (const side of [-1, 1]) {
    addPart(0.18, 0.16, 0.8, side * 0.82, -0.28, side * 0.35);
    addPart(0.14, 0.14, 0.4, side * 0.78, -0.7, -side * 0.7);
  }
  addPart(0.16, 0.16, 0.7, 0, -0.35);
  group.position.set(x, y, z);
  return group;
}
// The hook caught `enemy`: damages and roots it, then sends every skeleton of P leaping onto it.
function hookHit(hook, enemy) {
  const hookRow = hook.c;
  const ownerPosition = P.p;
  const targetPosition = enemy.g.position;
  V_('hookhit', ownerPosition.x, ownerPosition.z, targetPosition.x, targetPosition.z);
  SFX.hookhit();
  hurt(enemy, hook.d * rnd(0.95, 1.05));
  if (enemy.dead) {
    return;
  }
  enemy.root = Math.max(enemy.root || 0, hookRow.root * TS);
  enemy.ap = 0;
  if (enemy.ls) {
    endLeap(enemy, 3 * TS);
  }
  if (enemy.t.mino) {
    minoEnd(enemy);
  }
  rootEnemy(enemy, hookRow.root * TS, 'bone');
  pop(targetPosition, lk('float.immobilized'), '#60ffb0');
  // Every skeleton of this necromancer leaps onto the rooted target.
  const landingCenterX = targetPosition.x;
  const landingCenterZ = targetPosition.z;
  const ownSkeletons = NSK.filter((skeleton) => skeleton.ow === P);
  ownSkeletons.forEach((skeleton, skeletonIndex) => {
    const landingAngle = (skeletonIndex / ownSkeletons.length) * PI * 2;
    const landingRadius = enemy.cr + skeleton.c.rad + 0.2;
    const startPosition = skeleton.g.position;
    skeleton.mark = enemy;
    skeleton.boost = hookRow.boost * TS;
    skeleton.boostBy = hookRow.boostBy;
    skeleton.leap = {
      t: 0,
      d: hookRow.leap * TS,
      x0: startPosition.x,
      z0: startPosition.z,
      x1: landingCenterX + Math.sin(landingAngle) * landingRadius,
      z1: landingCenterZ + Math.cos(landingAngle) * landingRadius,
    };
  });
}
// Advances the hook and catches the first enemy inside the strip it swept this frame. Returns true when the hook is done.
function hookStep(hook, dt) {
  const hookRow = hook.c;
  const position = hook.m.position;
  const previousDistance = hook.s;
  const wantedDistance = Math.min(hookRow.rng, previousDistance + hookRow.sp * dt);
  let hitWall = false;
  while (hook.s < wantedDistance && !hitWall) {
    hook.s = Math.min(wantedDistance, hook.s + 0.4);
    position.x = hook.x + hook.sx * hook.s;
    position.z = hook.z + hook.sz * hook.s;
    hitWall = inPillar(position);
  }
  let hitEnemy = null;
  let bestAlong = 1e9;
  for (const enemy of E) {
    if (enemy.dead || enemy.t.crate || (enemy.pl && (enemy.pl.dash > 0 || enemy.pl.inv > 0))) {
      continue;
    }
    const relativeX = enemy.g.position.x - hook.x;
    const relativeZ = enemy.g.position.z - hook.z;
    const along = relativeX * hook.sx + relativeZ * hook.sz;
    const isInSweptStrip = along > previousDistance - 0.3 && along <= hook.s + enemy.cr;
    if (isInSweptStrip && along < bestAlong && Math.abs(relativeX * hook.sz - relativeZ * hook.sx) < hookRow.w + enemy.cr) {
      hitEnemy = enemy;
      bestAlong = along;
    }
  }
  if (hitEnemy) {
    hookHit(hook, hitEnemy);
  }
  return !!hitEnemy || hitWall || hook.s >= hookRow.rng;
}

// Host/solo, after movement and collisions.
function necroTick(dt) {
  necroMarkTick(dt);
  for (const brokenShield of BONE_BREAK_QUEUE.splice(0)) {
    if (state != 'over') {
      withPS(brokenShield.ow, 's0', () => boneNova(brokenShield.x, brokenShield.z));
    }
  }
  for (let hookIndex = NHK.length - 1; hookIndex >= 0; hookIndex--) {
    const hook = NHK[hookIndex];
    withPS(hook.ow, 's2', () => {
      if (hookStep(hook, dt)) {
        kill(hook.m);
        NHK.splice(hookIndex, 1);
      }
    });
  }
  for (let dragIndex = NECRO_DRAGGED.length - 1; dragIndex >= 0; dragIndex--) {
    const drag = NECRO_DRAGGED[dragIndex];
    withP(drag.ow, () => {
      const enemy = drag.e;
      if (enemy.dead || !(drag.left > 0)) {
        NECRO_DRAGGED.splice(dragIndex, 1);
        return;
      }
      const stepLength = Math.min(drag.left, drag.v * dt);
      const enemyPosition = enemy.g.position;
      drag.left -= stepLength;
      enemyPosition.x += drag.ux * stepLength;
      enemyPosition.z += drag.uz * stepLength;
      solid(enemyPosition, enemy.cr);
    });
  }
  for (let skeletonIndex = NSK.length - 1; skeletonIndex >= 0; skeletonIndex--) {
    const skeleton = NSK[skeletonIndex];
    const owner = skeleton.ow;
    skeleton.t -= dt;
    if (skeleton.t <= 0 || skeleton.hp <= 0 || owner.down || owner.gone) {
      skelRemove(skeletonIndex);
      continue;
    }
    withPS(owner, 's1', () => skelStep(skeleton, dt));
    skelBar(skeleton.g, skeleton.hp);
    skelFxTick(skeleton.g, dt);
  }
}
// Arena reset: removes every skeleton and hook and empties the queues.
function necroReset() {
  for (const skeleton of NSK) {
    skelKill(skeleton.g);
  }
  for (const hook of NHK) {
    kill(hook.m);
  }
  NSK.length = 0;
  NHK.length = 0;
  NECRO_DRAGGED.length = 0;
  BONE_BREAK_QUEUE.length = 0;
}
classHooks({ end: necroEnd, lateTick: necroTick, reset: necroReset });
// Skills: skill(i) casts skill i; pose: cast animation per skill.
defClass(11, { skill: necroSkill, pose: ['raise', 'shout', 0] });
// Bone shield absorption slot; broke: runs when damage destroys the shield (triggers the nova).
defShield(numShield('boneSh', { order: 5, color: '#f0e8d0', broke: () => boneBreak() }));
// Basic attack and its mana cost.
defClass(11, { attack: necroAttack, attackCost: () => necroCost() });
// Skill tooltips: the tables arrive resolved at the skill's current level (see tipS2).
defClass(11, {
  tips: ({ NECRO, D, sk, f }) => [
    [
      tl('skill.bone_shield'),
      tl('skill.for_s_you_gain_a_bone_shield', [
        rt(NECRO.shield.dur),
        f(boneAmount(false)),
        supportTxt(NECRO.shield.apShield, 's0'),
        f(boneAmount(true)),
        nr(NECRO.shield.low * 100),
        f(NECRO.shield.r),
        nr(D(NECRO.shield.damage, NECRO.shield.ap) * sk),
        apTxt(NECRO.shield.ap * sk),
        rt(NECRO.shield.root),
      ]),
    ],
    [
      tl('skill.summon_skeletons'),
      tl('skill.summons_skeleton_s_for_s_replaces', [
        NECRO.skel.amount,
        rt(NECRO.skel.dur),
        f(NECRO.skel.spd),
        NECRO.skel.hp,
        rt(NECRO.skel.iv),
        nr(D(NECRO.skel.damage, NECRO.skel.ap) * sk),
        apTxt(NECRO.skel.ap * sk),
        NECRO.skel.seek,
      ]),
    ],
    [
      tl('skill.shadow_hook'),
      tl('skill.spectral_projectile_toward_the_cursor_range', [
        NECRO.hook.rng,
        NECRO.hook.w * 2,
        nr(D(NECRO.hook.damage, NECRO.hook.ap) * sk),
        apTxt(NECRO.hook.ap * sk),
        rt(NECRO.hook.root),
        nr(NECRO.hook.boostBy * 100),
        rt(NECRO.hook.boost),
      ]),
    ],
  ],
});
defClass(11, {
  basicTip: () =>
    tl('levelup.throws_a_bone_spike_in_a', [
      NECRO.bolt.rng,
      String(+(NECRO.bolt.sp / BOW.arrow.vel).toFixed(1)).replace('.', I18N.dec),
      String(NECRO.bolt.mp * 100).replace('.', I18N.dec),
      String(+necroCost().toFixed(1)).replace('.', I18N.dec),
      NECRO.passive.strikes,
      NECRO.passive.markDur,
      nr(NECRO.passive.pct * 100),
      NECRO.passive.minExtra,
    ]),
});
defClass(11, { weaponName: 'levelup.necromancer_rod' });
// Damage type and scaling of each source, and the AP ratio of the caster basic attack.
defClass(11, { damageStyle: NECRO_DAMAGE, basicAp: () => NECRO.bolt.ap });

// Aim preview: the bone hook is a line. Returns null for the other skills.
function necroAimSpec(skillIndex) {
  if (skillIndex !== 2) {
    return null;
  }
  const hook = nv(NECRO.hook, 2);
  return { line: hook.rng, wide: hook.w * 2, c: 0x60ffb0 };
}

defClass(11, {
  mesh: 16,
  aim: necroAimSpec,
  // In the arena the necromancer remembers the last enemy it hit (its focus target).
  arenaHit: (attacker, enemy) => {
    attacker.nfoc = enemy;
  },
});
// Passive slot (#s3): ic icon, n name, d() description, st(p) -> {v: counter text, f: 0..1 fill} while it is active.
defClass(11, {
  passive: {
    ic: '💀',
    n: tl('passive.death_touch'),
    d: () =>
      tl('passive.every_th_spike_of_your_basic', [
        NECRO.passive.strikes,
        nr(NECRO.passive.pct * 100),
        NECRO.passive.minExtra,
        NECRO.passive.markDur,
      ]),
  },
});
// Buff icons (see buffList): added for any player carrying the state, in the order given by the first number.
defBuffs(26, (buffList, formatSeconds, formatOne) => {
  if (P.bone > 0 && P.boneSh > 0) {
    const shieldRow = nv(NECRO.shield, 0);
    const shieldPoints = Math.ceil(P.boneSh);
    buffList.push({
      id: 'bone',
      ic: '🦴',
      n: tl('skill.bone_shield'),
      v: '' + shieldPoints,
      t: P.bone,
      T: shieldRow.dur * TS,
      c: '#f0e8d0',
      tip: tl('buff.bone_shield_absorbs_next', [
        shieldPoints,
        dec(shieldRow.r),
        nr(abilityDmg(shieldRow.damage, shieldRow.ap, 's0') * skillDmgMult()),
        rt(shieldRow.root),
        formatSeconds(P.bone),
      ]),
    });
  }
});
// Debuff icon: Death Touch counter.
defDebuff({
  id: 'necro_mark',
  read: (proxy) => (proxy.nm ? [proxy.nm.t, proxy.nm.n] : null),
  view: ([count], formatSeconds, timeLeft) => ({
    ic: '💀',
    n: tl('debuff.necro_mark_name'),
    v: count + '/' + NECRO.passive.strikes,
    c: '#e8dcc0',
    tip: tl('debuff.necro_mark', [count, NECRO.passive.strikes, nr(NECRO.passive.minExtra), dec(NECRO.passive.pct * 100), formatSeconds(timeLeft)]),
  }),
});
