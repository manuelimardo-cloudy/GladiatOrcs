// Bow skills, per-frame ability ticks and DoT/HoT effects.
const GD = [],
  PA = [],
  ZN = [],
  RD = [],
  FLS = [],
  cdm = (i) => {
    const c = CD_LV[P.w][i];
    return c[skLv(i) - 1] / c[0];
  },
  dec = (x) => String(+x.toFixed(1)).replace('.', I18N.dec),
  rt = (x) => x.toFixed(1).replace('.', I18N.dec),
  nr = Math.round;
// Unrounded mana cost of a skill at a level, straight from the balance table.
function mcBase(w, skillIndex, level) {
  return MC_LV[w][skillIndex][lvClamp(level) - 1];
}

// Rounded skill cost; the class cost() hook overrides the table.
function mcost(w, skillIndex, level = 0) {
  const costHook = classApi(w).cost;
  const override = costHook ? costHook(skillIndex, level) : null;
  if (override != null) {
    return override;
  }
  return Math.round(mcBase(w, skillIndex, level));
}

// Cost label for HUD/tooltips: hidden (noCost), replaced (costText), or the cost plus a heart for health skills.
function mtxt(w, skillIndex, level = 0) {
  if (classHidesCost(w, skillIndex)) {
    return '—';
  }
  const costText = classApi(w).costText;
  const customLabel = costText ? costText(skillIndex, level) : null;
  if (customLabel != null) {
    return customLabel;
  }
  return mcost(w, skillIndex, level) + (payHpOf(w, skillIndex) ? ' ♥' : '');
}

// True when the player cannot pay the skill now (health for health-paying skills, mana otherwise).
function cannotPaySkill(player, skillIndex) {
  const cost = mcost(player.w, skillIndex, player.up[skillIndex]);
  if (payHpOf(player.w, skillIndex)) {
    return player.hp <= cost;
  }
  return player.mp < cost;
}
// rainMark: sc scales the circle relative to the level-1 radius (guests get it from the snapshot).

// i18n skill keys, one row per class in weapon-index order: [skill 1, skill 2, skill 3].
const SK_KEYS = [
    ['whirlwind', 'war_trance', 'shout'],
    ['fire_totem', 'healing_totem', 'stone_claw_totem'],
    ['arrow_rain', 'piercing_arrow', 'poisoned_arrows'],
    ['entangling_roots', 'rejuvenate', 'stoneskin'],
    ['bloodthirst', 'rip', 'piercing_strike'],
    ['shield_bash', 'defensive_circle', 'defensive_stance'],
    ['fireball', 'conflagrate', 'flaming_feet'],
    ['healing_potion', 'stun_potion', 'war_potion'],
    ['electric_stomp', 'mace_strike', 'rupture'],
    ['lunge_attack', 'multi_thrust', 'lancer_charge'],
    ['cold_wave', 'blizzard', 'ice_cube'],
    ['bone_shield', 'summon_skeletons', 'shadow_hook'],
    ['evil_blade', 'stealth', 'stab_slash'],
    ['soulmate', 'shooting_star', 'magic_nova'],
    ['blood_ball', 'detonate_marks', 'fear_leap'],
    ['cut_clone', 'wind_cuts', 'wind_leap'],
    ['magic_song', 'war_drums', 'musical_leap'],
    ['holy_orb', 'power_shield', 'holy_novas'],
    ['mud_exposure', 'dirt_charge', 'mud_tide'],
  ],
  SS = SK_KEYS.map((r) => r.map((k) => tl('skill_short.' + k))),
  SN = SK_KEYS.map((r) => r.map((k) => tl('skill.' + k)));
let CID = 0;
function drop(p) {
  const m = mesh(geo('Cylinder', 0.22, 0.22, 0.07, 8), 0, p.x, 0.4, p.z, M(0xffd23a, 0x886600));
  m.rotation.order = 'YXZ';
  m.rotation.x = PI / 2;
  m.ph = rnd(0, 6);
  m.nid = ++CID;
  S.add(m);
  GD.push(m);
}
function tickPoison(e, dt) {
  e.pt -= dt;
  let s = 0;
  e.pz = e.pz.filter((p) => {
    const x = Math.min(dt, p.t);
    p.t -= x;
    s += p.r * x;
    tmPa(e, p.ow || P, 's2', p.r * x);
    return p.t > 0;
  });
  e.pa += s;
  if (e.pt <= 0 && e.pa > 0) {
    tmPaRun(e, () => hurt(e, e.pa, true));
    e.pa = 0;
    e.pt = 0.5;
  }
}
function tick(dt) {
  rdTick(dt);
  flsTick(dt);
  rootTick(dt);
  dzTick(dt);
  classTick(dt);
  for (let i = GD.length - 1; i >= 0; i--) {
    const c = GD[i];
    const np = nearest(PL, c.position, posP) || LP,
      dx = np.p.x - c.position.x,
      dz = np.p.z - c.position.z,
      d = Math.hypot(dx, dz);
    c.rotation.y += dt * 4;
    c.position.y = 0.4 + Math.sin(T * 3 + c.ph) * 0.1;
    if (collectT > 0) {
      const k = Math.min(1, dt * 7);
      c.position.x += dx * k;
      c.position.z += dz * k;
    } else if (d < 2.5) {
      c.position.x += dx * dt * 4;
      c.position.z += dz * dt * 4;
    }
    if (d < 1) {
      S.remove(c);
      GD.splice(i, 1);
      for (const pl of PL) {
        addGold(1, pl);
      }
      SFX.coin();
    }
  }
  for (let i = PA.length - 1; i >= 0; i--) {
    const a = PA[i],
      p = a.m.position;
    withPS(a.ow || LP, a.src, () => {
      p.addScaledVector(a.v, dt);
      a.life -= dt;
      const ip = inPillar(p);
      let x = a.life <= 0 || (!a.pen && ip);
      if (a.pen) {
        trail(p);
        if (ip && !a.thru) {
          a.thru = 1;
          a.d *= BOW.piercing.pillarMult;
        }
      } // piercing arrow passes through pillars, weakened
      if (!x) {
        for (const e of E) {
          if (e.dead || a.h.includes(e)) {
            continue;
          }
          const ex = e.g.position.x - p.x,
            ez = e.g.position.z - p.z,
            st = Math.max(-dt, Math.min(0, (ex * a.v.x + ez * a.v.z) / a.v.lengthSq())); // swept over this frame's path so fast arrows can't skip enemies
          if (Math.hypot(a.v.x * st - ex, a.v.z * st - ez) < 0.25 + e.cr) {
            a.h.push(e);
            let d = a.d * rnd(0.85, 1.15),
              pb = 0;
            if ((a.bas || a.pen) && P.pois > 0) {
              pb = venomHit();
              d += pb;
              e.pz.push(venomDot());
            }
            tmSplit(pb ? [['s2', pb / d]] : null, () => (a.bas || a.k == 15 ? basicHurt(e, d) : hurt(e, d)));
            if (a.k == 15) {
              necroHit(e);
            }
            knock(e, p, 0.4);
            if (a.slow) {
              e.slow = BOW.arrow.slowDur * TS;
            }
            if (!a.pierce) {
              x = true;
              break;
            }
          }
        }
      }
      if (x) {
        S.remove(a.m);
        PA.splice(i, 1);
      }
    });
  }
  for (let i = ZN.length - 1; i >= 0; i--) {
    const z = ZN[i];
    withP(z.ow || LP, () => {
      z.t -= dt;
      z.sn = (z.sn || 0) - dt;
      if (z.sn <= 0) {
        z.sn = 0.16 * TS;
        SFX.rain();
      }
      for (const e of E) {
        if (!e.dead && Math.hypot(e.g.position.x - z.x, e.g.position.z - z.z) < z.r) {
          e.pa += z.rate * dt;
          tmPa(e, P, 's0', z.rate * dt);
          if (P.pois > 0 && Math.random() < dt * 4) {
            e.pz.push(venomDot());
          }
        }
      }
      z.sp += (dt * 150) / z.dur;
      while (z.sp >= 1) {
        z.sp--;
        const a = rnd(0, PI * 2),
          r = z.r * Math.sqrt(Math.random());
        RAIN.add(
          particle(z.x + Math.cos(a) * r, 9, z.z + Math.sin(a) * r, P.pois > 0 ? 0x8be04a : 0xfff0c0, { vy: -24 })
        );
      }
      if (z.t <= 0) {
        kill(z.m);
        ZN.splice(i, 1);
      }
    });
  }
}
function rejTick(dt) {
  const heals = P.rjs;
  if (!heals || !heals.length || state == 'over' || P.down) {
    return;
  }
  for (const heal of heals) {
    heal.t -= dt;
    while (heal.t <= 0 && heal.n > 0) {
      heal.n--;
      heal.t += heal.iv;
      rejuvenatePulseCooldown(P, heal.ow);
      const healed = Math.min(heal.per * sustainMult(P), P.max - P.hp);
      P.hp += healed;
      tmHealed(P, healed, 's1', heal.ow);
    }
  }
  P.rjs = heals.filter((heal) => heal.n > 0);
}
function dotTick(e, dt) {
  if (!e.dots.length) {
    return;
  }
  if (Math.random() < (dt * 6) / TS) {
    burst(e.g.position, 0x7a5a2a, 1);
  }
  for (const o of e.dots) {
    o.t -= dt;
    while (o.t <= 0 && o.n > 0) {
      o.n--;
      o.t += o.iv;
      const stackCount = o.st || 1; // stacking DoTs (Firestarter) deal per x stacks on each tick
      const tickHit = () => hurt(e, o.per * stackCount, true);
      const typedHit = o.damageSlot ? () => withDamageType(damageTypeOf(o.ow.w, o.damageSlot), tickHit) : tickHit;
      const applyTick = () => tmRun(o.src, o.ow, typedHit);
      if (o.fs) {
        withSilentHurt(applyTick);
      } else {
        applyTick();
      }
      if (e.dead) {
        return;
      }
    }
  }
  e.dots = e.dots.filter((o) => o.n > 0);
}
