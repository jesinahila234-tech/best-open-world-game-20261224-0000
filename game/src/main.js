// main.js — Emberwick Vale entry point: game state, keyboard/mouse input,
// the main loop, weather and day cycle, and deterministic ?shot= scenes.
import { generateWorld, TILE, tileAt, findRoute } from './world.js';
import { drawScene } from './render.js';
import {
  makePlayer, updateCourier, updateCart, updateBoat, updateParticles,
  updateCamera, nearestVehicle, exitVehicle,
} from './player.js';
import {
  QUEST_CHAIN, VILLAGER_LINES, startQuest, updateQuests, refreshRoute,
  makeVillagers, updateVillagers, landmarkPos,
} from './quests.js';
import { buildMapCanvas, drawMinimap, drawFullMap, drawCompass } from './minimap.js';
import {
  drawQuestTracker, drawStatusBar, drawPrompt, drawToast,
  drawTitleScreen, drawHelpOverlay, drawPauseOverlay, drawWinScreen,
} from './hud.js';
import { initAudio, sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let viewW = 1280, viewH = 720;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  viewW = window.innerWidth; viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  canvas.style.width = `${viewW}px`;
  canvas.style.height = `${viewH}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function freshState() {
  const world = generateWorld(20261224);
  const state = {
    world,
    mapCanvas: buildMapCanvas(world),
    player: makePlayer(world.spawn),
    cart: { ...world.cart, speed: 0, vx: 0, vy: 0 },
    boat: { ...world.boat, speed: 0, vx: 0, vy: 0 },
    npcs: makeVillagers(world),
    cam: { x: world.spawn.x, y: world.spawn.y - 26, zoom: 1 },
    mode: 'foot',
    screen: 'title', // title | play | map | help | pause | win
    time: 0,
    dayT: 0.34, // mid-morning
    weather: 'clear',
    weatherT: 40,
    questIndex: 0, questStage: 'pickup', carrying: false, delivered: 0,
    route: null, waypoint: null,
    shardsCollected: 0,
    particles: [],
    prompt: null, toast: null,
    sprinting: false,
    routeT: 0,
    talkIndex: 0,
    frozen: false,
  };
  startQuest(state, 0);
  return state;
}

let state = freshState();
const keys = new Set();
let mapRect = null;

function toast(text, seconds = 4.5) {
  state.toast = { text, until: state.time + seconds };
}

function readInput() {
  const ax = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
  const ay = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
  const len = Math.hypot(ax, ay) || 1;
  return { ax: ax / len, ay: ay / len, sprint: keys.has('shift') };
}

function interact() {
  if (state.mode !== 'foot') {
    exitVehicle(state);
    sfx('mount');
    toast('You step off. The road is yours again.', 2.2);
    return;
  }
  const vehicle = nearestVehicle(state);
  if (vehicle) {
    state.mode = vehicle;
    sfx('mount');
    toast(vehicle === 'cart'
      ? 'You take the reins. W/S drive, A/D steer, E to hop off. Roads are fastest!'
      : 'You cast off. W/S sail, A/D steer, E to step ashore.', 3.6);
    return;
  }
  const npc = state.npcs.find((n) => Math.hypot(n.x - state.player.x, n.y - state.player.y) < 78);
  if (npc) {
    sfx('talk');
    toast(`${npc.label}: “${VILLAGER_LINES[state.talkIndex % VILLAGER_LINES.length]}”`, 5);
    state.talkIndex += 1;
  }
}

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  keys.add(key);
  initAudio();
  if (state.screen === 'title' && (key === 'enter' || key === ' ')) {
    state.screen = 'play';
    toast('Welcome to Lantern Village, courier. Pick up the lantern oil by the windmill!', 5);
    return;
  }
  if (state.screen === 'win' && key === 'enter') { state.screen = 'play'; return; }
  if (key === 'm' && (state.screen === 'play' || state.screen === 'map')) {
    state.screen = state.screen === 'map' ? 'play' : 'map';
    sfx('click');
  } else if (key === 'h') {
    state.screen = state.screen === 'help' ? 'play' : 'help';
  } else if (key === 'p' && (state.screen === 'play' || state.screen === 'pause')) {
    state.screen = state.screen === 'pause' ? 'play' : 'pause';
  } else if (key === 'escape') {
    if (['map', 'help', 'pause'].includes(state.screen)) state.screen = 'play';
  } else if (key === 'n') {
    toast(toggleMute() ? 'Sound off.' : 'Sound on.', 1.6);
  } else if (key === 'r') {
    const screen = state.screen === 'title' ? 'title' : 'play';
    state = freshState();
    state.screen = screen;
    toast('A new day of rounds begins in Emberwick Vale.', 3);
  } else if (key === 'e' && state.screen === 'play') {
    interact();
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

canvas.addEventListener('pointerdown', (e) => {
  initAudio();
  if (state.screen === 'title') { state.screen = 'play'; return; }
  if (state.screen === 'map' && mapRect) {
    const { x, y, size } = mapRect;
    if (e.clientX >= x && e.clientX <= x + size && e.clientY >= y && e.clientY <= y + size) {
      state.waypoint = {
        x: ((e.clientX - x) / size) * 160 * TILE,
        y: ((e.clientY - y) / size) * 160 * TILE,
      };
      sfx('click');
      toast('Waypoint pinned. Follow the blue marker on your minimap.', 2.6);
    }
    return;
  }
  if (state.screen !== 'play') return;
  const wx = state.cam.x + (e.clientX - viewW / 2) / state.cam.zoom;
  const wy = state.cam.y + (e.clientY - viewH / 2) / state.cam.zoom;
  state.waypoint = { x: wx, y: wy };
  sfx('click');
});

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  state.cam.zoom = Math.min(1.5, Math.max(0.55, state.cam.zoom * (e.deltaY < 0 ? 1.09 : 0.92)));
}, { passive: false });

function updateWeather(dt) {
  state.weatherT -= dt;
  const tile = tileAt(state.world, state.player.x, state.player.y);
  if (tile && (tile.type === 'snow' || tile.type === 'peak')) { state.weather = 'snow'; return; }
  if (state.weatherT <= 0) {
    state.weatherT = 34 + Math.random() * 40;
    state.weather = Math.random() < 0.3 ? 'rain' : 'clear';
    if (state.weather === 'rain') toast('Rain sweeps over the vale. Lanterns burn on.', 3);
  }
  if (state.weather === 'snow') state.weather = 'clear';
}

function update(dt) {
  state.time += dt;
  if (state.screen !== 'play' && state.screen !== 'map') return;
  if (!state.frozen) state.dayT = (state.dayT + dt / 420) % 1; // a 7-minute day
  updateWeather(dt);
  updateVillagers(state, dt);
  updateParticles(state, dt);
  if (state.screen === 'map') return;
  const input = readInput();
  if (state.mode === 'foot') updateCourier(state, input, dt);
  else if (state.mode === 'cart') updateCart(state, input, dt);
  else updateBoat(state, input, dt);
  updateCamera(state, dt);
  // Keep the courier route fresh as the player moves.
  state.routeT -= dt;
  if (state.routeT <= 0) { state.routeT = 2.2; refreshRoute(state); }
  // Quest arrivals.
  const event = updateQuests(state);
  if (event === 'pickup') {
    sfx('pickup');
    const q = QUEST_CHAIN[state.questIndex];
    toast(`Picked up ${q.parcel}. ${q.brief}`, 5.5);
  } else if (event === 'delivered') {
    sfx('deliver');
    toast(`${QUEST_CHAIN[state.questIndex - 1].done} Next delivery waits nearby.`, 5.5);
  } else if (event === 'chain-complete') {
    sfx('win');
    state.screen = 'win';
  }
  // Star shards.
  for (const shard of state.world.shards) {
    if (!shard.taken && Math.hypot(shard.x - state.player.x, shard.y - state.player.y) < 42) {
      shard.taken = true;
      state.shardsCollected += 1;
      sfx('shard');
      toast(`Star shard recovered! ${state.shardsCollected} of 24 now shine in your satchel.`, 3.4);
    }
  }
  if (state.waypoint && Math.hypot(state.waypoint.x - state.player.x, state.waypoint.y - state.player.y) < 40) {
    state.waypoint = null;
    toast('Waypoint reached.', 1.8);
  }
  // Context prompt.
  if (state.mode === 'cart') state.prompt = 'E — hop off the cart';
  else if (state.mode === 'boat') state.prompt = 'E — step ashore';
  else {
    const vehicle = nearestVehicle(state);
    const npc = state.npcs.find((n) => Math.hypot(n.x - state.player.x, n.y - state.player.y) < 78);
    state.prompt = vehicle === 'cart' ? 'E — drive the pony cart'
      : vehicle === 'boat' ? 'E — sail the boat'
      : npc ? `E — talk to ${npc.label}` : null;
  }
}

function render() {
  drawScene(ctx, state, viewW, viewH);
  if (state.screen === 'title') { drawTitleScreen(ctx, state, viewW, viewH); return; }
  drawQuestTracker(ctx, state);
  drawCompass(ctx, state, viewW);
  drawMinimap(ctx, state, viewW);
  drawStatusBar(ctx, state, viewW, viewH);
  drawPrompt(ctx, state, viewW, viewH);
  drawToast(ctx, state, viewW);
  if (state.screen === 'map') mapRect = drawFullMap(ctx, state, viewW, viewH);
  else if (state.screen === 'help') drawHelpOverlay(ctx, state, viewW, viewH);
  else if (state.screen === 'pause') drawPauseOverlay(ctx, viewW, viewH);
  else if (state.screen === 'win') drawWinScreen(ctx, state, viewW, viewH);
}

// ---- Deterministic screenshot scenes (?shot=cover|map|vehicle|night) ----
function placeAt(lmId, dxTiles, dyTiles, facing) {
  const { x, y } = landmarkPos(state.world, lmId);
  state.player.x = x + dxTiles * TILE;
  state.player.y = y + dyTiles * TILE;
  state.player.facing = facing;
  state.player.vx = 0; state.player.vy = 0;
  state.cam.x = state.player.x;
  state.cam.y = state.player.y - 30;
}

function applyShot(name) {
  state.frozen = true;
  state.screen = 'play';
  if (name === 'cover') {
    // Golden morning in Lantern Village: courier, pony cart, windmill,
    // houses, lanterns and the amber route south to the harbor.
    state.dayT = 0.30; state.weather = 'clear';
    state.questIndex = 0; state.questStage = 'deliver'; state.carrying = true;
    placeAt('village', 1.2, 3.4, Math.PI / 2.6);
    state.cart.x = state.player.x + 120; state.cart.y = state.player.y + 26; state.cart.angle = 0.45;
    state.cam.zoom = 0.94;
    state.cam.y = state.player.y - 92;
    refreshRoute(state);
  } else if (name === 'map') {
    state.dayT = 0.32; state.weather = 'clear';
    state.questIndex = 1; state.questStage = 'deliver'; state.carrying = true; state.delivered = 1;
    state.shardsCollected = 5;
    placeAt('harbor', 2, 1, 0.2);
    refreshRoute(state);
    state.screen = 'map';
  } else if (name === 'vehicle') {
    // Driving the pony cart over the river bridge toward the observatory.
    state.dayT = 0.36; state.weather = 'clear';
    state.questIndex = 2; state.questStage = 'deliver'; state.carrying = true; state.delivered = 2;
    state.shardsCollected = 9;
    const bridge = state.world.roadTiles
      .map(([tx, ty]) => ({ tx, ty, t: state.world.tiles[ty * 160 + tx] }))
      .filter((c) => c.t.bridge)
      .sort((a, b) => Math.abs(a.ty - 62) - Math.abs(b.ty - 62))[0];
    const bx = (bridge.tx + 0.5) * TILE, by = (bridge.ty + 0.5) * TILE;
    state.mode = 'cart';
    state.cart.x = bx; state.cart.y = by; state.cart.angle = -0.42; state.cart.speed = 330;
    state.player.x = bx; state.player.y = by; state.player.facing = -0.42;
    state.player.vx = Math.cos(-0.42) * 200; state.player.vy = Math.sin(-0.42) * 200;
    state.cam.x = bx + 60; state.cam.y = by - 40; state.cam.zoom = 0.88;
    refreshRoute(state);
    for (let i = 0; i < 14; i++) {
      state.particles.push({
        x: bx - 40 - i * 9, y: by + 16 + (i % 3) * 5, r: 5 + i * 0.8,
        life: 0.5, maxLife: 0.55, color: '#e8dcc0', vx: -30, vy: -12,
      });
    }
  } else if (name === 'night') {
    // Night at Brinewick Harbor: lanterns lit, boats bobbing, route glowing.
    state.dayT = 0.82; state.weather = 'clear';
    state.questIndex = 1; state.questStage = 'deliver'; state.carrying = true; state.delivered = 1;
    state.shardsCollected = 7;
    placeAt('harbor', -0.6, 2.6, 0.5);
    state.cart.x = state.player.x - 150; state.cart.y = state.player.y + 30; state.cart.angle = 2.9;
    state.cam.zoom = 0.94;
    state.cam.y = state.player.y - 84;
    refreshRoute(state);
  }
  state.time = 12.5;
  // Settle villagers and particles into a lively frozen tableau.
  for (let i = 0; i < 30; i++) updateVillagers(state, 0.12);
}

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) applyShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  else state.time += dt * 0.25; // gentle life in shot scenes, world stays put
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for local validation only; harmless in play.
window.__emberwick = { get state() { return state; }, findRoute };
