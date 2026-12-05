// Hero level-up animation, in the spirit of Warcraft 3: golden ribbons spiralling up the orc, rising halos, a
// column of light and sparks. Cosmetic only, real seconds; played by VX.lvl on every client.
const LEVEL_UP_FX = {
  duration: 2.2, // seconds of the whole animation
  ribbons: 3, // spiral ribbons, evenly spaced around the orc
  ribbonTime: 1.5, // seconds a ribbon takes to climb
  halos: 3, // horizontal rings that climb one after another
  haloDelay: 0.1, // seconds before the first ring
  haloGap: 0.28, // seconds between rings
  haloTime: 0.8, // seconds a ring takes to climb
  sparkFrom: 0.25, // seconds when sparks start
  sparkTo: 1.7, // seconds when sparks stop
  sparkRate: 65, // sparks per second
  crownAt: 1.35, // seconds of the final burst above the head
  ownGain: 0.8, // volume when the local orc levels up
  allyGain: 0.28, // volume when a nearby orc levels up
  allyRange: 22, // how far another orc's level-up is heard
};
const LEVEL_UP_GOLD = 0xffb814, // ribbon and ground color
  LEVEL_UP_LIGHT = 0xffe680, // halos and sparks
  LEVEL_UP_WHITE = 0xfff8d8; // flashes and ribbon cores
const levelUpActive = new WeakMap(); // player -> its running animation
const levelUpSoundAt = { own: -10, ally: -10 }; // last time each level-up sound played, in seconds

// A comet-shaped ribbon winding upwards on a unit circle: transparent tail at the bottom, bright head on top.
function levelUpRibbonGeo() {
  return memo('lvlribbon', () => {
    const segments = 48;
    const turns = 1.15;
    const climb = 1.7;
    const positions = [];
    const colors = [];
    const indices = [];
    for (let i = 0; i <= segments; i++) {
      const along = i / segments;
      const angle = along * turns * PI * 2;
      const halfWidth = 0.04 + 0.2 * Math.sin(PI * Math.min(1, along * 0.92 + 0.04));
      const alpha = Math.pow(along, 1.4);
      const x = Math.cos(angle);
      const z = Math.sin(angle);
      const y = along * climb;
      // Three rows across the width: soft edge, solid middle, soft edge.
      positions.push(x, y - halfWidth, z, x, y, z, x, y + halfWidth, z);
      colors.push(1, 1, 1, 0, 1, 1, 1, alpha, 1, 1, 1, 0);
      if (i < segments) {
        const first = i * 3;
        for (const row of [0, 1]) {
          const a = first + row;
          indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
    geometry.setIndex(indices);
    return geometry;
  });
}

// One spiral ribbon: a golden body (normal blending, keeps its hue over sand) plus a thin additive core.
function levelUpRibbon(position, startAngle) {
  const body = new THREE.Mesh(levelUpRibbonGeo(), tintMat(LEVEL_UP_GOLD, null, { vertexColors: true }));
  const core = new THREE.Mesh(
    levelUpRibbonGeo(),
    tintMat(LEVEL_UP_WHITE, null, { vertexColors: true, blending: THREE.AdditiveBlending })
  );
  body.renderOrder = 5;
  core.renderOrder = 6;
  core.scale.set(0.99, 0.97, 0.99);
  const group = new THREE.Group();
  group.add(body, core);
  vobj(group, LEVEL_UP_FX.ribbonTime, (effect, k) => {
    const eased = 1 - (1 - k) * (1 - k);
    const radius = 1.65 - 0.9 * eased;
    const fade = Math.min(1, k * 7 + 0.2) * Math.min(1, (1 - k) * 2.6);
    // Starts below the ground so the ribbon seems to come out of it.
    group.position.set(position.x, -1.5 + 4.2 * eased, position.z);
    group.scale.set(radius, 1, radius);
    group.rotation.y = startAngle - effect.t * 7.5;
    body.material.opacity = 0.95 * fade;
    core.material.opacity = 0.7 * fade;
  });
}

// One ring of light that climbs from the feet to above the head after `delay` seconds.
function levelUpHalo(position, delay) {
  const ring = flat(geo('Plane', 2, 2), tintMat(LEVEL_UP_LIGHT, TEX.wave), position.x, 0.15, position.z);
  ring.renderOrder = 5;
  vobj(ring, delay + LEVEL_UP_FX.haloTime, (effect) => {
    const k = Math.max(0, effect.t - delay) / LEVEL_UP_FX.haloTime;
    const radius = 1.65 - 0.85 * k;
    ring.visible = effect.t >= delay;
    ring.position.set(position.x, 0.15 + 3 * k, position.z);
    ring.scale.set(radius, radius, 1);
    ring.material.opacity = 0.9 * Math.min(1, k * 6) * Math.max(0, 1 - k * k);
  });
}

// One spark floating up from around the orc.
function levelUpSpark(position) {
  const angle = rnd(0, PI * 2);
  const distance = rnd(0.5, 1.5);
  const x = position.x + Math.cos(angle) * distance;
  const z = position.z + Math.sin(angle) * distance;
  glow(x, rnd(0.1, 1.2), z, LEVEL_UP_LIGHT, {
    vy: rnd(1.2, 3.2),
    size: rnd(0.24, 0.55),
    life: rnd(0.45, 0.9),
    grow: -0.8,
  });
}

// Final twinkle above the head.
function levelUpCrown(position) {
  glow(position.x, 3, position.z, LEVEL_UP_WHITE, { size: 1.5, life: 0.35, grow: 0.5, alpha: 0.7 });
  spray(position.x, 3, position.z, LEVEL_UP_LIGHT, 22, 4.5, { grav: 7, life: 0.55, lo: -0.2, hi: 0.8 });
}

// Opening flash at the feet: body glow, ground light, shockwave and the column of light.
function levelUpFlash(position) {
  glow(position.x, 1.1, position.z, LEVEL_UP_WHITE, { size: 3, life: 0.35, grow: 0.6 });
  decal('glow', position.x, position.z, 2.6, LEVEL_UP_GOLD, { life: LEVEL_UP_FX.duration, follow: position });
  decal('wave', position.x, position.z, 4.5, LEVEL_UP_LIGHT, { from: 0.1, life: 0.65 });
  decal('wave', position.x, position.z, 1.7, LEVEL_UP_GOLD, { from: 0.5, life: 1.6, follow: position });
  pillar(position.x, position.z, LEVEL_UP_LIGHT, { r: 1.1, h: 7.5, life: 1.8, alpha: 0.7, follow: position });
}

// Plays the level-up sound for this client: loud for the local orc, soft for a nearby one.
function levelUpHearOwn() {
  levelUpSoundAt.own = performance.now() / 1000;
  levelUpSound(LEVEL_UP_FX.ownGain, true);
}

// Soft sound for another orc, skipped when this client just heard its own or another ally's.
function levelUpHearAlly(position) {
  if (!LP) {
    return;
  }
  const now = performance.now() / 1000;
  const heardRecently = now - levelUpSoundAt.own < 1 || now - levelUpSoundAt.ally < 1;
  const isFar = Math.hypot(position.x - viewPl().p.x, position.z - viewPl().p.z) > LEVEL_UP_FX.allyRange;
  if (heardRecently || isFar) {
    return;
  }
  levelUpSoundAt.ally = now;
  levelUpSound(LEVEL_UP_FX.allyGain, false);
}

// Seconds left of the animation running on a player, 0 when none.
function levelUpFxLeft(player) {
  const effect = levelUpActive.get(player);
  if (!effect || !VOB.includes(effect)) {
    return 0;
  }
  return Math.max(0, effect.life - effect.t);
}

// Starts the animation on a player and follows it. Several levels gained at once play it only once.
function levelUpFx(player) {
  if (levelUpFxLeft(player) > 0) {
    return;
  }
  const position = player.p;
  const isOwn = player === LP;
  levelUpFlash(position);
  for (let i = 0; i < LEVEL_UP_FX.ribbons; i++) {
    levelUpRibbon(position, (i * PI * 2) / LEVEL_UP_FX.ribbons);
  }
  for (let i = 0; i < LEVEL_UP_FX.halos; i++) {
    levelUpHalo(position, LEVEL_UP_FX.haloDelay + i * LEVEL_UP_FX.haloGap);
  }
  if (isOwn) {
    levelUpHearOwn();
  }
  let sparks = 0;
  let crowned = false;
  let allyChecked = isOwn;
  // Empty object that times the particle emitters.
  const timeline = vobj(new THREE.Group(), LEVEL_UP_FX.duration, (effect) => {
    const sparkTime = Math.min(effect.t, LEVEL_UP_FX.sparkTo) - LEVEL_UP_FX.sparkFrom;
    const sparksDue = Math.floor(Math.max(0, sparkTime) * LEVEL_UP_FX.sparkRate);
    for (; sparks < sparksDue; sparks++) {
      levelUpSpark(position);
    }
    if (!crowned && effect.t >= LEVEL_UP_FX.crownAt) {
      crowned = true;
      levelUpCrown(position);
    }
    // Decided one frame late so the local orc's own sound, if any, goes first.
    if (!allyChecked && effect.t > 0) {
      allyChecked = true;
      levelUpHearAlly(position);
    }
  });
  levelUpActive.set(player, timeline);
}
