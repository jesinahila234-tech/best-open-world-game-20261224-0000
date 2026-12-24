// player.js — courier movement with weight, stamina, terrain speed,
// collision, the pony cart, the sailboat and the follow camera.
import { TILE, WORLD_W, WORLD_H, tileAt, isWaterAt } from './world.js';

const TERRAIN_SPEED = {
  meadow: 1, forest: 0.82, desert: 0.78, snow: 0.72, peak: 0.45, sand: 0.85, water: 0.4,
};

export function makePlayer(spawn) {
  return {
    x: spawn.x, y: spawn.y, vx: 0, vy: 0, facing: Math.PI / 2,
    moving: false, walkPhase: 0, stamina: 1, speedNow: 0,
  };
}

function collides(world, x, y, radius, canSwim) {
  if (x < TILE || y < TILE || x > (WORLD_W - 1) * TILE || y > (WORLD_H - 1) * TILE) return true;
  const tile = tileAt(world, x, y);
  if (!tile) return true;
  if (tile.type === 'water' && !tile.bridge && !canSwim) return true;
  if (tile.type === 'peak' && !tile.road) return true;
  for (const b of world.blocked) {
    const dx = x - b.x, dy = y - b.y;
    if (dx * dx + dy * dy < (b.r + radius) * (b.r + radius) * 0.55) return true;
  }
  for (const lm of world.landmarks) {
    const lx = (lm.tx + 0.5) * TILE, ly = (lm.ty + 0.5) * TILE + 10;
    const dx = x - lx, dy = y - ly;
    if (dx * dx + dy * dy < 34 * 34) return true;
  }
  return false;
}

function moveWithCollision(world, body, dt, radius, canSwim = false) {
  const nx = body.x + body.vx * dt;
  const ny = body.y + body.vy * dt;
  if (!collides(world, nx, body.y, radius, canSwim)) body.x = nx; else body.vx *= 0.25;
  if (!collides(world, body.x, ny, radius, canSwim)) body.y = ny; else body.vy *= 0.25;
}

export function updateCourier(state, input, dt) {
  const p = state.player;
  const tile = tileAt(state.world, p.x, p.y);
  const onRoad = tile && (tile.road || tile.bridge);
  let want = 178 * (onRoad ? 1.18 : (TERRAIN_SPEED[tile?.type] ?? 1));
  const sprinting = input.sprint && p.stamina > 0.02 && (input.ax || input.ay);
  if (sprinting) { want *= 1.62; p.stamina = Math.max(0, p.stamina - dt * 0.24); }
  else p.stamina = Math.min(1, p.stamina + dt * (input.ax || input.ay ? 0.09 : 0.2));
  state.sprinting = sprinting;
  // Acceleration with real weight: quick to start, gentle to stop.
  const accel = (input.ax || input.ay) ? 7.5 : 5.2;
  p.vx += (input.ax * want - p.vx) * Math.min(1, accel * dt);
  p.vy += (input.ay * want - p.vy) * Math.min(1, accel * dt);
  moveWithCollision(state.world, p, dt, 11);
  p.speedNow = Math.hypot(p.vx, p.vy);
  p.moving = p.speedNow > 14;
  if (p.moving) {
    p.facing = Math.atan2(p.vy, p.vx);
    p.walkPhase += dt * p.speedNow * 0.055;
    if (sprinting && Math.random() < dt * 22) spawnDust(state, p.x, p.y + 12);
  }
}

export function updateCart(state, input, dt) {
  const cart = state.cart;
  const tile = tileAt(state.world, cart.x, cart.y);
  const onRoad = tile && (tile.road || tile.bridge);
  const topSpeed = onRoad ? 395 : 215;
  const forward = input.ay < 0 ? 1 : input.ay > 0 ? -0.45 : 0;
  cart.speed = (cart.speed || 0) + (forward * topSpeed - (cart.speed || 0)) * Math.min(1, dt * (forward ? 1.5 : 2.4));
  const steer = input.ax * (cart.speed >= 0 ? 1 : -1);
  cart.angle += steer * dt * 1.85 * Math.min(1, Math.abs(cart.speed) / 130);
  cart.vx = Math.cos(cart.angle) * cart.speed;
  cart.vy = Math.sin(cart.angle) * cart.speed;
  const ox = cart.x, oy = cart.y;
  moveWithCollision(state.world, cart, dt, 16);
  if (Math.hypot(cart.x - ox, cart.y - oy) < Math.abs(cart.speed) * dt * 0.3 && Math.abs(cart.speed) > 60) {
    cart.speed *= 0.35; // bumped something solid
  }
  state.player.x = cart.x; state.player.y = cart.y;
  state.player.speedNow = Math.abs(cart.speed);
  state.player.moving = Math.abs(cart.speed) > 20;
  if (Math.abs(cart.speed) > 150 && Math.random() < dt * 26) {
    spawnDust(state, cart.x - Math.cos(cart.angle) * 30, cart.y - Math.sin(cart.angle) * 30 + 12);
  }
}

export function updateBoat(state, input, dt) {
  const boat = state.boat;
  const forward = input.ay < 0 ? 1 : input.ay > 0 ? -0.4 : 0;
  boat.speed = (boat.speed || 0) + (forward * 330 - (boat.speed || 0)) * Math.min(1, dt * 0.9);
  boat.angle += input.ax * dt * 1.5 * Math.min(1, Math.abs(boat.speed) / 110 + 0.25);
  const nx = boat.x + Math.cos(boat.angle) * boat.speed * dt;
  const ny = boat.y + Math.sin(boat.angle) * boat.speed * dt;
  if (isWaterAt(state.world, nx, ny) || isWaterAt(state.world, nx + Math.cos(boat.angle) * 30, ny + Math.sin(boat.angle) * 30)) {
    boat.x = nx; boat.y = ny;
  } else {
    boat.speed *= 0.4;
  }
  state.player.x = boat.x; state.player.y = boat.y;
  state.player.speedNow = Math.abs(boat.speed);
  state.player.moving = Math.abs(boat.speed) > 20;
}

function spawnDust(state, x, y) {
  state.particles.push({
    x: x + (Math.random() - 0.5) * 12, y, r: 4 + Math.random() * 6,
    life: 0.55, maxLife: 0.55, color: '#e8dcc0',
    vx: (Math.random() - 0.5) * 24, vy: -14 - Math.random() * 16,
  });
}

export function updateParticles(state, dt) {
  for (const p of state.particles) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 9;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

export function updateCamera(state, dt) {
  const cam = state.cam, p = state.player;
  const lookX = p.x + p.vx * 0.42, lookY = p.y + p.vy * 0.42 - 26;
  const k = Math.min(1, dt * 3.4);
  cam.x += (lookX - cam.x) * k;
  cam.y += (lookY - cam.y) * k;
  const targetZoom = state.mode === 'foot' ? 1 : 0.86;
  cam.zoom += (targetZoom - cam.zoom) * Math.min(1, dt * 2);
}

export function nearestVehicle(state) {
  const p = state.player;
  const dc = Math.hypot(state.cart.x - p.x, state.cart.y - p.y);
  const db = Math.hypot(state.boat.x - p.x, state.boat.y - p.y);
  if (dc < 86) return 'cart';
  if (db < 96) return 'boat';
  return null;
}

export function exitVehicle(state) {
  const v = state.mode === 'cart' ? state.cart : state.boat;
  state.player.x = v.x + Math.cos(v.angle + Math.PI / 2) * 46;
  state.player.y = v.y + Math.sin(v.angle + Math.PI / 2) * 46;
  if (state.mode === 'boat' && isWaterAt(state.world, state.player.x, state.player.y)) {
    // Step ashore toward the harbor side instead of into the sea.
    state.player.x = v.x; state.player.y = v.y - 58;
  }
  state.player.vx = 0; state.player.vy = 0;
  state.mode = 'foot';
}
