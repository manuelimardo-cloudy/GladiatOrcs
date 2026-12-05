// Enemy models, spawning and removal.
function blobFig(g, y, body, extra) {
  g.scale.setScalar(y.s);
  g.userData = { lL: new THREE.Group(), lR: new THREE.Group(), wp: new THREE.Group(), body, ...extra };
  return g;
}
function enemyView(t, x, z) {
  const y = TY[t],
    cr = CRS[t],
    g = monsterModel(t, y);

  g.position.set(x, 0, z);
  S.add(g);
  {
    const c = y.crate ? 0xc8a060 : 0xff3a2a,
      sel = flat(
        geo('Ring', (cr - 0.08) / y.s, cr / y.s, 28),
        memo(
          'sel' + c,
          () => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.6, side: 2, depthWrite: false })
        ),
        0,
        0.05 / y.s,
        0
      );
    g.add(sel);
    g.userData.sel = sel;
  }
  const bar = makeBar(1.1, 0.14, 0.55, 1.1, [[0.1, 0xd83a2a, 0]]),
    lit = [];
  g.traverse((o) => {
    if (o.material && o.material.emissive) {
      lit.push(o);
    }
  });
  return { g, t: y, bar, lit, cr };
}
let EID = 0;
function spawn(t, px, pz) {
  const y = TY[t],
    sp = px != null ? { x: px, z: pz } : spawnPt(),
    v = enemyView(t, sp.x, sp.z);
  const u = y.crate ? 0 : extraUsers(),
    pw = 1 + BAL.damagePerHumanExtra * u,
    hp =
      y.hp *
      (1 + (y.crate ? BAL.healthBoxPerWave : BAL.healthPerWave) * (wave - 1)) *
      (1 + BAL.healthPerHumanExtra * u);
  E.push({
    ...v,
    id: ++EID,
    ti: t,
    hp,
    max: hp,
    dmg: y.dmg * (1 + BAL.damagePerWave * (wave - 1)) * pw,
    pw,
    cdk: 1 + BAL.abilitiesPerHumanExtra * u,
    atk: rnd(0, 1),
    side: Math.random() < 0.5 ? 1 : -1,
    stun: 0,
    slow: 0,
    pz: [],
    pa: 0,
    pt: 0,
    ls: 0,
    lc: rnd(1, 3),
    ph: rnd(0, 6),
    fl: 0,
    sw: 0,
    dead: 0,
    dots: [],
    ws: 0,
    wc: rnd(1.5, 3) * TS,
    ms: MASS[t],
    ap: 0,
  });
}
// Picks the material for a flash state: flash first, then rage, then the normal one.
function pickLitMaterial(isFlashing, isRaging, flashMaterial, rageMaterial, normalMaterial) {
  if (isFlashing) {
    return flashMaterial;
  }
  if (isRaging) {
    return rageMaterial;
  }
  return normalMaterial;
}
function setFlash(e, on) {
  const hot = !!e.rage;
  if (e.flash === on && !!e.hot === hot) {
    return;
  }
  e.flash = on;
  e.hot = hot;
  for (const o of e.lit) {
    if (o.material === MPT || o.material === MPF || o.material === MPR) {
      o.material = pickLitMaterial(on, hot, MPF, MPR, MPT);
    } else if (o.material === VC || o.material === VCF || o.material === VCR) {
      o.material = pickLitMaterial(on, hot, VCF, VCR, VC);
    } else if (o.material === VL || o.material === VF) {
      o.material = on ? VF : VL;
    } else {
      o.material.emissive.setHex(on ? HIT_FLASH : o.material.userData.em || 0);
    }
  }
}
function removeEnemy(e, keepBody) {
  if (!keepBody) {
    kill(e.g);
  }
  S.remove(e.bar);
  dummyReadoutRemove(e);
  if (e.ind) {
    kill(e.ind);
    e.ind = null;
  }
}
// Berserk look and sound, derived from health so host and guests each play it locally.
function rageTick(e, dt) {
  if (!enraged(e)) {
    return;
  }
  const p = e.g.position;
  if (!e.rage) {
    e.rage = 1;
    setFlash(e, !!e.flash);
    localOnly(() => SFX.rage());
    for (let i = 0; i < 14; i++) {
      bubble(p, e.cr);
    }
  }
  if (Math.random() < (dt / TS) * 14) {
    bubble(p, e.cr);
  }
}
