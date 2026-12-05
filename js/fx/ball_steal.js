// Shared "steal" effect: balls knocked out of a unit fall to the floor, bounce, then fly back to a player.
// Cosmetic only; each class passes its own colors and sizes. Times in real seconds.
const BALL_STEAL = {
  speed: [1.5, 4], // sideways launch speed range
  lift: [3, 6.5], // upward launch speed range
  gravity: 18, // fall acceleration
  bounce: 0.35, // vertical speed kept on each floor bounce
  drag: 0.5, // sideways speed kept on each floor bounce
  launchY: 1.4, // height the balls come out of the victim
  returnAt: 0.85, // when the first ball leaves the floor
  stagger: 0.025, // delay between consecutive balls leaving
  flight: 0.45, // duration of the trip back
  arc: 1.2, // extra height at mid trip
  chestY: 1.2, // height the balls enter the player
  trailEvery: 0.04, // seconds between trail glows
};
// Returns a random value inside a [min, max] pair.
const ballStealRnd = ([min, max]) => rnd(min, max);
// Returns the seconds from the start of the effect until ball number ballIndex reaches its player.
const ballStealArrival = (ballIndex) => BALL_STEAL.returnAt + ballIndex * BALL_STEAL.stagger + BALL_STEAL.flight;
// Builds one ball sized within radiusRange at (x,z) with a random launch velocity, adds it to group and returns its state.
function ballStealBall(group, x, z, ballIndex, colors, radiusRange) {
  const color = colors[ballIndex % colors.length];
  const radius = ballStealRnd(radiusRange);
  const model = mesh(geo('Sphere', 1, 8, 6), color, x, BALL_STEAL.launchY, z, MB(color));
  model.scale.setScalar(radius);
  group.add(model);
  const angle = rnd(0, PI * 2);
  const speed = ballStealRnd(BALL_STEAL.speed);
  return {
    model, // ball mesh
    color, // trail and flash color
    radius, // ball size, also its resting height
    vx: Math.cos(angle) * speed, // velocity while falling
    vy: ballStealRnd(BALL_STEAL.lift),
    vz: Math.sin(angle) * speed,
    leaveAt: BALL_STEAL.returnAt + ballIndex * BALL_STEAL.stagger, // when it starts flying back
    from: null, // floor position it left from, set on take-off
    trailAt: 0, // next time it drops a trail glow
    done: false, // already absorbed or faded
  };
}
// Moves a loose ball for dt seconds: gravity plus damped bounces on the floor.
function ballStealFall(ball, dt) {
  const position = ball.model.position;
  ball.vy -= BALL_STEAL.gravity * dt;
  position.x += ball.vx * dt;
  position.y += ball.vy * dt;
  position.z += ball.vz * dt;
  if (position.y < ball.radius) {
    position.y = ball.radius;
    ball.vy = Math.abs(ball.vy) * BALL_STEAL.bounce;
    ball.vx *= BALL_STEAL.drag;
    ball.vz *= BALL_STEAL.drag;
  }
}
// Flies a ball toward the owner (who may be moving) at time t; flashes and hides it on arrival.
function ballStealReturn(ball, owner, t) {
  const position = ball.model.position;
  if (!ball.from) {
    ball.from = position.clone();
  }
  const progress = Math.min(1, (t - ball.leaveAt) / BALL_STEAL.flight);
  const eased = progress * progress; // starts slow, then gets sucked in
  const target = owner.p;
  position.x = ball.from.x + (target.x - ball.from.x) * eased;
  position.y = ball.from.y + (BALL_STEAL.chestY - ball.from.y) * eased + Math.sin(progress * PI) * BALL_STEAL.arc;
  position.z = ball.from.z + (target.z - ball.from.z) * eased;
  if (t >= ball.trailAt) {
    ball.trailAt = t + BALL_STEAL.trailEvery;
    glow(position.x, position.y, position.z, ball.color, { size: ball.radius * 4, life: 0.18, alpha: 0.6 });
  }
  if (progress >= 1) {
    ball.done = true;
    ball.model.visible = false;
    glow(position.x, position.y, position.z, ball.color, { size: 1.1, life: 0.2, alpha: 0.7 });
  }
}
// Shrinks a ball left on the floor because its owner is down or gone.
function ballStealFade(ball, dt) {
  ball.model.scale.multiplyScalar(Math.max(0, 1 - dt * 5));
}
// Flash and sparks where the balls are knocked out of the victim.
function ballStealPop(x, z, colors) {
  glow(x, BALL_STEAL.launchY, z, colors[0], { size: 2.6, life: 0.25, grow: 0.5 });
  for (let sparkIndex = 0; sparkIndex < 14; sparkIndex++) {
    const color = colors[sparkIndex % colors.length];
    streak(x, BALL_STEAL.launchY, z, color, rnd(-6, 6), rnd(1, 7), rnd(-6, 6), { life: 0.35 });
  }
}
// Whole effect: ballCount balls (plus style.motes small particles) knocked out at (x,z) that return to player
// number playerIndex. style: { colors, radius: [min, max], motes, moteRadius: [min, max] }.
function ballStealFx(x, z, playerIndex, ballCount, style) {
  const group = new THREE.Group();
  const balls = [];
  for (let ballIndex = 0; ballIndex < ballCount; ballIndex++) {
    balls.push(ballStealBall(group, x, z, ballIndex, style.colors, style.radius));
  }
  const moteCount = style.motes || 0;
  for (let moteIndex = 0; moteIndex < moteCount; moteIndex++) {
    const mote = ballStealBall(group, x, z, moteIndex, style.colors, style.moteRadius);
    mote.leaveAt = BALL_STEAL.returnAt + rnd(0, ballCount * BALL_STEAL.stagger);
    balls.push(mote);
  }
  ballStealPop(x, z, style.colors);
  const life = BALL_STEAL.returnAt + ballCount * BALL_STEAL.stagger + BALL_STEAL.flight + 0.1;
  let lastTime = 0;
  vobj(group, life, (effect) => {
    const dt = effect.t - lastTime;
    lastTime = effect.t;
    const owner = PL[playerIndex];
    const canAbsorb = owner && !owner.down && !owner.gone;
    for (const ball of balls) {
      if (ball.done) {
        continue;
      }
      if (effect.t < ball.leaveAt) {
        ballStealFall(ball, dt);
      } else if (canAbsorb) {
        ballStealReturn(ball, owner, effect.t);
      } else {
        ballStealFade(ball, dt);
      }
    }
  });
}
