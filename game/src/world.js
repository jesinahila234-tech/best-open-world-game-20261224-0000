// world.js — deterministic generation of Emberwick Vale: biomes, river,
// roads, bridge, landmarks, decorations, shards and route finding.
export const TILE = 48;
export const WORLD_W = 160;
export const WORLD_H = 160;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2(x, y, seed = 7) {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function makeNoise(rng, cells) {
  const grid = new Float32Array((cells + 1) * (cells + 1));
  for (let i = 0; i < grid.length; i++) grid[i] = rng();
  return (x, y) => {
    const gx = Math.min(cells - 0.001, Math.max(0, x * cells));
    const gy = Math.min(cells - 0.001, Math.max(0, y * cells));
    const ix = Math.floor(gx), iy = Math.floor(gy);
    const fx = gx - ix, fy = gy - iy;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const at = (a, b) => grid[b * (cells + 1) + a];
    const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * sx;
    const bot = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * sx;
    return top + (bot - top) * sy;
  };
}

function fbm(noises, x, y) {
  return noises[0](x, y) * 0.55 + noises[1](x, y) * 0.3 + noises[2](x, y) * 0.15;
}

export const LANDMARKS = [
  { id: 'village', name: 'Lantern Village', sub: 'Windmill of the Vale', tx: 36, ty: 94, color: '#ffb84d' },
  { id: 'harbor', name: 'Brinewick Harbor', sub: 'Salt & Sail Quay', tx: 74, ty: 136, color: '#4dc3ff' },
  { id: 'lighthouse', name: 'Glimmerpoint Light', sub: 'The Keeper’s Tower', tx: 132, ty: 124, color: '#ffe97a' },
  { id: 'observatory', name: 'Aurel Observatory', sub: 'Starwatch Dome', tx: 120, ty: 32, color: '#c39bff' },
  { id: 'shrine', name: 'Shrine of First Ember', sub: 'Old Pine Sanctuary', tx: 28, ty: 30, color: '#ff7a59' },
];

const ROAD_LINKS = [
  ['village', 'harbor'], ['village', 'shrine'], ['village', 'observatory'],
  ['harbor', 'lighthouse'], ['observatory', 'lighthouse'], ['shrine', 'observatory'],
];

export function tileIndex(tx, ty) { return ty * WORLD_W + tx; }
export function inWorld(tx, ty) { return tx >= 0 && ty >= 0 && tx < WORLD_W && ty < WORLD_H; }

export function generateWorld(seed = 20261224) {
  const rng = mulberry32(seed);
  const hN = [makeNoise(rng, 6), makeNoise(rng, 14), makeNoise(rng, 34)];
  const mN = [makeNoise(rng, 5), makeNoise(rng, 12), makeNoise(rng, 30)];
  const tiles = new Array(WORLD_W * WORLD_H);
  const riverX = (ty) => 86 + Math.sin(ty * 0.055) * 9 + Math.sin(ty * 0.013 + 2) * 6;

  for (let ty = 0; ty < WORLD_H; ty++) {
    for (let tx = 0; tx < WORLD_W; tx++) {
      const nx = tx / WORLD_W, ny = ty / WORLD_H;
      let h = fbm(hN, nx, ny);
      // Raise the north-east into snowy peaks, sink the southern coast.
      const peak = Math.max(0, (nx - 0.48)) * Math.max(0, (0.5 - ny)) * 2.9;
      h += peak;
      h -= Math.max(0, ny - 0.86) * 1.5;               // southern sea
      h -= Math.max(0, 0.05 - nx) * 1.2;               // western shore
      const moist = fbm(mN, nx, ny);
      const riverDist = Math.abs(tx - riverX(ty));
      let type;
      if (riverDist < 2.1 && ty > 6 && ty < 146) type = 'water';
      else if (h < 0.30) type = 'water';
      else if (h < 0.345) type = 'sand';
      else if (h > 0.88) type = 'peak';
      else if (h > 0.66 && ny < 0.46) type = 'snow';
      else if (ny < 0.3 && nx > 0.6 && h > 0.56) type = 'snow';
      else if (moist < 0.44 && nx < 0.4 && ny > 0.4 && ny < 0.82) type = 'desert';
      else if (nx < 0.2 && ny > 0.46 && ny < 0.76 && moist < 0.56) type = 'desert';
      else if (moist > 0.55) type = 'forest';
      else type = 'meadow';
      tiles[tileIndex(tx, ty)] = { type, h, moist, road: false, bridge: false, v: hash2(tx, ty, seed) };
    }
  }

  // Flatten a welcoming clearing around every landmark.
  for (const lm of LANDMARKS) {
    for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
      const tx = lm.tx + dx, ty = lm.ty + dy;
      if (!inWorld(tx, ty)) continue;
      const d = Math.hypot(dx, dy);
      if (d > 6.5) continue;
      const t = tiles[tileIndex(tx, ty)];
      if (t.type === 'water' || t.type === 'peak') continue;
      if (lm.id === 'observatory') t.type = 'snow';
      else if (lm.id === 'harbor' || lm.id === 'lighthouse') t.type = d < 4 ? 'sand' : t.type;
      else t.type = 'meadow';
    }
  }

  // Carve roads between landmarks; water crossings become bridges.
  const byId = Object.fromEntries(LANDMARKS.map((l) => [l.id, l]));
  const roadTiles = [];
  for (const [aId, bId] of ROAD_LINKS) {
    const a = byId[aId], b = byId[bId];
    const steps = Math.ceil(Math.hypot(b.tx - a.tx, b.ty - a.ty) * 2.2);
    let px = a.tx, py = a.ty;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const bend = Math.sin(t * Math.PI) * 7;
      const dx = b.tx - a.tx, dy = b.ty - a.ty;
      const len = Math.hypot(dx, dy) || 1;
      const cx = a.tx + dx * t + (-dy / len) * bend * Math.sin(t * 5.1 + a.tx);
      const cy = a.ty + dy * t + (dx / len) * bend * Math.sin(t * 5.1 + a.tx);
      const tx = Math.round(cx), ty = Math.round(cy);
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        if (Math.abs(ox) + Math.abs(oy) > 1) continue;
        const x = tx + ox, y = ty + oy;
        if (!inWorld(x, y)) continue;
        const tile = tiles[tileIndex(x, y)];
        if (!tile.road) { tile.road = true; roadTiles.push([x, y]); }
        if (tile.type === 'water') tile.bridge = true;
        if (tile.type === 'peak') tile.type = 'snow';
      }
      px = tx; py = ty;
    }
    void px; void py;
  }

  // Decorations, placed by biome with seeded jitter.
  const decor = [];
  const blocked = [];
  const addDecor = (kind, tx, ty, extra = {}) => {
    const d = { kind, x: (tx + 0.5 + (rng() - 0.5) * 0.7) * TILE, y: (ty + 0.5 + (rng() - 0.5) * 0.7) * TILE,
      s: 0.8 + rng() * 0.55, seed: rng() * 1000, ...extra };
    decor.push(d);
    if (['pine', 'oak', 'rock', 'cactus', 'house', 'stall'].includes(kind)) blocked.push({ x: d.x, y: d.y + 6, r: kind === 'house' ? 40 : 15 });
    return d;
  };
  for (let ty = 2; ty < WORLD_H - 2; ty++) {
    for (let tx = 2; tx < WORLD_W - 2; tx++) {
      const tile = tiles[tileIndex(tx, ty)];
      if (tile.road) continue;
      const nearLm = LANDMARKS.some((l) => Math.hypot(l.tx - tx, l.ty - ty) < 4.2);
      if (nearLm) continue;
      const r = rng();
      if (tile.type === 'forest' && r < 0.30) addDecor(rng() < 0.6 ? 'pine' : 'oak', tx, ty);
      else if (tile.type === 'meadow' && r < 0.045) addDecor('oak', tx, ty);
      else if (tile.type === 'meadow' && r < 0.16) addDecor('flowers', tx, ty);
      else if (tile.type === 'meadow' && r < 0.20) addDecor('bush', tx, ty);
      else if (tile.type === 'desert' && r < 0.07) addDecor('cactus', tx, ty);
      else if (tile.type === 'desert' && r < 0.11) addDecor('rock', tx, ty);
      else if (tile.type === 'snow' && r < 0.16) addDecor('pine', tx, ty);
      else if (tile.type === 'snow' && r < 0.20) addDecor('rock', tx, ty);
      else if (tile.type === 'peak' && r < 0.10) addDecor('rock', tx, ty);
      else if (tile.type === 'sand' && r < 0.05) addDecor('shell', tx, ty);
      else if (tile.type === 'forest' && r < 0.36) addDecor('bush', tx, ty);
    }
  }

  // Houses cluster at the village and harbor; market stalls line the quay.
  const houseSpots = [
    [31, 90], [41, 89], [30, 98], [42, 99], [33, 87], [40, 103], [29, 94],
    [69, 132], [79, 131], [68, 140], [80, 140], [71, 128],
  ];
  for (const [tx, ty] of houseSpots) {
    const tile = tiles[tileIndex(tx, ty)];
    tile.road = false;
    addDecor('house', tx, ty, { hue: rng() });
  }
  for (const [tx, ty] of [[71, 137], [77, 137], [74, 141]]) addDecor('stall', tx, ty, { hue: rng() });

  // Lantern posts along the roads so routes glow after dark.
  const lamps = [];
  for (let i = 0; i < roadTiles.length; i += 26) {
    const [tx, ty] = roadTiles[i];
    lamps.push({ x: (tx + 0.9) * TILE, y: (ty + 0.15) * TILE, seed: rng() * 10 });
  }
  for (const lm of LANDMARKS) {
    lamps.push({ x: (lm.tx - 2.4) * TILE, y: (lm.ty + 1.6) * TILE, seed: rng() * 10 });
    lamps.push({ x: (lm.tx + 3.4) * TILE, y: (lm.ty + 1.6) * TILE, seed: rng() * 10 });
  }

  // Star shards hide off the beaten path to reward exploring.
  const shards = [];
  let guard = 0;
  while (shards.length < 24 && guard++ < 4000) {
    const tx = 4 + Math.floor(rng() * (WORLD_W - 8));
    const ty = 4 + Math.floor(rng() * (WORLD_H - 8));
    const tile = tiles[tileIndex(tx, ty)];
    if (tile.type === 'water' || tile.road) continue;
    shards.push({ x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE, taken: false, seed: rng() * 10 });
  }

  const spawn = { x: (LANDMARKS[0].tx + 0.5) * TILE, y: (LANDMARKS[0].ty + 3.2) * TILE };
  const cart = { x: (LANDMARKS[0].tx + 3.4) * TILE, y: (LANDMARKS[0].ty + 3.0) * TILE, angle: 0.5 };
  // Moor the boat in the first open water south of the harbor quay.
  let boatTy = byId.harbor.ty + 12;
  for (let ty = byId.harbor.ty + 4; ty < WORLD_H - 2; ty++) {
    if (tiles[tileIndex(byId.harbor.tx, ty)].type === 'water') { boatTy = ty + 1; break; }
  }
  const boat = { x: (byId.harbor.tx + 0.5) * TILE, y: (boatTy + 0.5) * TILE, angle: -Math.PI / 2 };

  return { seed, tiles, decor, blocked, lamps, shards, landmarks: LANDMARKS, spawn, cart, boat, roadTiles };
}

export function tileAt(world, x, y) {
  const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  if (!inWorld(tx, ty)) return null;
  return world.tiles[tileIndex(tx, ty)];
}

export function isWaterAt(world, x, y) {
  const t = tileAt(world, x, y);
  return !!t && t.type === 'water' && !t.bridge;
}

// Breadth-first route over road tiles (plus a straight spur at each end),
// simplified into a polyline the renderer draws as the courier route.
export function findRoute(world, fromX, fromY, toX, toY) {
  const start = [Math.floor(fromX / TILE), Math.floor(fromY / TILE)];
  const goal = [Math.floor(toX / TILE), Math.floor(toY / TILE)];
  const key = (x, y) => y * WORLD_W + x;
  const prev = new Map();
  const queue = [start];
  const seen = new Set([key(start[0], start[1])]);
  const passable = (x, y) => {
    if (!inWorld(x, y)) return false;
    const t = world.tiles[tileIndex(x, y)];
    return t.road || (Math.abs(x - goal[0]) <= 2 && Math.abs(y - goal[1]) <= 2) ||
           (Math.abs(x - start[0]) <= 2 && Math.abs(y - start[1]) <= 2);
  };
  let found = null;
  while (queue.length) {
    const [x, y] = queue.shift();
    if (x === goal[0] && y === goal[1]) { found = [x, y]; break; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!passable(nx, ny) || seen.has(key(nx, ny))) continue;
      seen.add(key(nx, ny));
      prev.set(key(nx, ny), [x, y]);
      queue.push([nx, ny]);
    }
  }
  if (!found) return [{ x: fromX, y: fromY }, { x: toX, y: toY }];
  const path = [];
  let cur = found;
  while (cur) { path.push(cur); cur = prev.get(key(cur[0], cur[1])); }
  path.reverse();
  const points = [{ x: fromX, y: fromY }];
  for (let i = 2; i < path.length - 2; i += 3) {
    points.push({ x: (path[i][0] + 0.5) * TILE, y: (path[i][1] + 0.5) * TILE });
  }
  points.push({ x: toX, y: toY });
  return points;
}
