// Minimap. Drawn in a fixed 170-unit space and scaled to the real pixel size of the canvas.
const MMC = $('mm'),
  MMX = MMC.getContext('2d'),
  MMS = document.createElement('canvas');
const MM_SIZE = 170,
  MM_CENTER = MM_SIZE / 2,
  MM_RADIUS = 83, // map circle, in minimap units
  MM_MAX_DPR = 2,
  MM_ARENA_MARGIN = 2, // world units shown beyond the arena ring
  MM_ISO = 0.7071, // the camera looks at the map rotated 45 degrees
  MM_OUTLINE = '#0d0a07',
  MM_WALL_GAP = 1.95, // wall blocks closer than this, in world units, are joined
  MM_BIG_MOBS = ['mob_brute', 'mob_minotaur'];
let mmDirty = true,
  mmLayerKey = '';

// World radius covered by the minimap: the whole map, or just the ring in the arena.
function mmViewRadius() {
  if (ARENA.on) {
    return ARENA.R + MM_ARENA_MARGIN;
  }
  return AR;
}

// Minimap units per world unit.
function mmScale() {
  return MM_RADIUS / mmViewRadius();
}

// World position (x, z) to minimap position [x, y].
function mmP(x, z) {
  const scale = mmScale();
  return [MM_CENTER + (x - z) * MM_ISO * scale, MM_CENTER + (x + z) * MM_ISO * scale];
}

// 0xrrggbb number to a CSS color; white when there is none (e.g. the spectator body has team -1).
function mmCss(color) {
  if (color == null) {
    return '#fff';
  }
  return '#' + color.toString(16).padStart(6, '0');
}

// Asks for the terrain layer to be redrawn (walls changed).
function mmBuild() {
  mmDirty = true;
}

// Fills a list of obstacles as one merged shape; "grow" widens every circle, in minimap units.
function mmBlobs(g, list, color, grow) {
  const scale = mmScale();
  g.fillStyle = color;
  g.beginPath();
  for (const o of list) {
    const [x, y] = mmP(o.x, o.z),
      radius = Math.max(1.2, o.r * scale) + grow;
    g.moveTo(x + radius, y);
    g.arc(x, y, radius, 0, PI * 2);
  }
  g.fill();
}

// Joins neighbouring wall blocks so a wall reads as a continuous line; "grow" widens it, in minimap units.
function mmWallLinks(g, color, grow) {
  const scale = mmScale();
  g.strokeStyle = color;
  g.lineCap = 'round';
  for (let i = 1; i < WL.length; i++) {
    const wall = WL[i],
      previous = WL[i - 1];
    if (Math.hypot(wall.x - previous.x, wall.z - previous.z) > MM_WALL_GAP) {
      continue;
    }
    g.lineWidth = (Math.max(1.2, wall.r * scale) + grow) * 2;
    g.beginPath();
    g.moveTo(...mmP(previous.x, previous.z));
    g.lineTo(...mmP(wall.x, wall.z));
    g.stroke();
  }
}

// Draws the ground, the obstacles, the gates and the arena ring into the cached layer.
function mmDrawTerrain(pixels) {
  MMS.width = MMS.height = pixels;
  const g = MMS.getContext('2d');
  g.setTransform(pixels / MM_SIZE, 0, 0, pixels / MM_SIZE, 0, 0);
  g.save();
  g.beginPath();
  g.arc(MM_CENTER, MM_CENTER, MM_RADIUS, 0, PI * 2);
  g.clip();
  const ground = g.createRadialGradient(MM_CENTER, MM_CENTER, 0, MM_CENTER, MM_CENTER, MM_RADIUS);
  ground.addColorStop(0, '#3b3022');
  ground.addColorStop(1, '#221b13');
  g.fillStyle = ground;
  g.fillRect(0, 0, MM_SIZE, MM_SIZE);
  const terrain = [
    [WT, '#2f6f8f'], // water
    [OB, '#77736b'], // ruins
  ];
  for (const [list, color] of terrain) {
    mmBlobs(g, list, MM_OUTLINE, 1);
    mmBlobs(g, list, color, 0);
  }
  const wallColor = '#b39a6c';
  mmBlobs(g, WL, MM_OUTLINE, 1);
  mmWallLinks(g, MM_OUTLINE, 1);
  mmBlobs(g, WL, wallColor, 0);
  mmWallLinks(g, wallColor, 0);
  g.restore();
  if (ARENA.on) {
    const [x, y] = mmP(0, 0);
    g.strokeStyle = '#c88a30';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, y, ARENA.R * mmScale(), 0, PI * 2);
    g.stroke();
    return;
  }
  mmDrawGates(g);
}

// Marks each enemy gate as a red notch on the rim.
function mmDrawGates(g) {
  g.strokeStyle = '#a8402a';
  g.lineWidth = 5;
  for (const [gateX, gateZ] of GATES) {
    const [x, y] = mmP(gateX, gateZ),
      angle = Math.atan2(y - MM_CENTER, x - MM_CENTER);
    g.beginPath();
    g.arc(MM_CENTER, MM_CENTER, MM_RADIUS - 2.5, angle - 0.11, angle + 0.11);
    g.stroke();
  }
}

// Fills the current path and gives it a border.
function mmPaint(g, fill, border, borderWidth) {
  g.fillStyle = fill;
  g.strokeStyle = border;
  g.lineWidth = borderWidth;
  g.stroke();
  g.fill();
}

// A crate: a small dull square.
function mmCrate(g, x, y) {
  g.beginPath();
  g.rect(x - 1.8, y - 1.8, 3.6, 3.6);
  mmPaint(g, '#9c7c46', MM_OUTLINE, 1.5);
}

// An enemy: a red dot, or a larger diamond for the big ones.
function mmEnemy(g, e) {
  const [x, y] = mmP(e.g.position.x, e.g.position.z),
    radius = Math.max(2.6, e.cr * mmScale());
  if (e.t.crate) {
    mmCrate(g, x, y);
    return;
  }
  g.beginPath();
  if (MM_BIG_MOBS.includes(e.t.n)) {
    const size = radius * 1.7;
    g.moveTo(x, y - size);
    g.lineTo(x + size, y);
    g.lineTo(x, y + size);
    g.lineTo(x - size, y);
    g.closePath();
    mmPaint(g, '#ff7a1a', MM_OUTLINE, 2);
    return;
  }
  g.arc(x, y, radius, 0, PI * 2);
  mmPaint(g, '#ff3a2a', MM_OUTLINE, 2);
}

// Enemies, with the crates underneath.
function mmEnemies(g) {
  const alive = E.filter((e) => !e.dead && !e.pvp);
  for (const e of alive) {
    if (e.t.crate) {
      mmEnemy(g, e);
    }
  }
  for (const e of alive) {
    if (!e.t.crate) {
      mmEnemy(g, e);
    }
  }
}

// The color a player has in the match: team color in the arena, slot color in co-op.
function mmPlayerColor(pl) {
  if (ARENA.on) {
    return mmCss(teamCol(pl.team));
  }
  return mmCss(PCOL[pl.slot || 0]);
}

// Another player: a ringed dot, or a pulsing cross when down.
function mmAlly(g, pl) {
  const [x, y] = mmP(pl.p.x, pl.p.z),
    color = mmPlayerColor(pl);
  g.beginPath();
  if (!pl.down) {
    g.arc(x, y, 4, 0, PI * 2);
    mmPaint(g, color, '#fff', 2);
    return;
  }
  const size = 4 + Math.sin(performance.now() / 160);
  g.moveTo(x - size, y - size);
  g.lineTo(x + size, y + size);
  g.moveTo(x + size, y - size);
  g.lineTo(x - size, y + size);
  g.strokeStyle = MM_OUTLINE;
  g.lineWidth = 4.5;
  g.stroke();
  g.strokeStyle = color;
  g.lineWidth = 2.2;
  g.stroke();
}

// Corners of the area the camera is showing, centered on (x, y).
function mmCameraFrame(g, x, y) {
  const scale = mmScale(),
    halfWidth = ((cam.right - cam.left) / 2) * scale,
    halfHeight = ((cam.top - cam.bottom) / 2) * scale * 1.7, // the ground is seen tilted
    corner = Math.min(halfWidth, halfHeight) * 0.35;
  g.strokeStyle = 'rgba(255,240,200,.45)';
  g.lineWidth = 1;
  g.beginPath();
  for (const sideX of [-1, 1]) {
    for (const sideY of [-1, 1]) {
      const cornerX = x + sideX * halfWidth,
        cornerY = y + sideY * halfHeight;
      g.moveTo(cornerX - sideX * corner, cornerY);
      g.lineTo(cornerX, cornerY);
      g.lineTo(cornerX, cornerY - sideY * corner);
    }
  }
  g.stroke();
}

// The local player: an arrow pointing where the orc faces.
function mmSelf(g) {
  const [x, y] = mmP(P.p.x, P.p.z),
    facing = P.g.rotation.y,
    forwardX = Math.sin(facing),
    forwardZ = Math.cos(facing),
    dirX = (forwardX - forwardZ) * MM_ISO,
    dirY = (forwardX + forwardZ) * MM_ISO,
    point = (along, across) => [x + dirX * along - dirY * across, y + dirY * along + dirX * across];
  mmCameraFrame(g, x, y);
  g.beginPath();
  g.moveTo(...point(9, 0));
  g.lineTo(...point(-5, 6));
  g.lineTo(...point(-2, 0));
  g.lineTo(...point(-5, -6));
  g.closePath();
  g.lineJoin = 'round';
  mmPaint(g, mmPlayerColor(P), '#fff', 2.5);
}

// Redraws the minimap; hidden outside a match.
function mmDraw() {
  if (state != 'play' || REPLAY.amb) {
    MMC.style.display = 'none';
    return;
  }
  MMC.style.display = 'block';
  const ratio = Math.min(devicePixelRatio || 1, MM_MAX_DPR),
    pixels = Math.round((MMC.clientWidth || MM_SIZE) * ratio),
    layerKey = pixels + ':' + mmViewRadius();
  if (mmDirty || layerKey !== mmLayerKey) {
    MMC.width = MMC.height = pixels;
    mmDrawTerrain(pixels);
    mmDirty = false;
    mmLayerKey = layerKey;
  }
  const g = MMX;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, pixels, pixels);
  g.drawImage(MMS, 0, 0);
  g.setTransform(pixels / MM_SIZE, 0, 0, pixels / MM_SIZE, 0, 0);
  mmEnemies(g);
  for (const pl of PL) {
    if (pl === LP || pl.gone || stlHidden(pl)) {
      continue;
    }
    mmAlly(g, pl);
  }
  if (!isSpectator()) {
    mmSelf(g);
  }
}
// True when a circle of radius r fits at (x, z): inside the map and clear of obstacles and reserved zones.
function ptFree(x, z, r) {
  const reach = (o) => o.r + r;
  return (
    Math.hypot(x, z) < AR - 2 - r &&
    ![OB, WT, WL].some((l) => touches(l, x, z, reach)) &&
    !AVO.some((a) => Math.hypot(x - a[0], z - a[1]) < a[2])
  );
}
