// render.js — painting Emberwick Vale: sky horizon, terrain, roads, bridge,
// landmarks, villagers, the courier, vehicles, route line, weather, night.
import { TILE, WORLD_W, WORLD_H, tileIndex, hash2 } from './world.js';

const TILE_COLORS = {
  meadow: ['#7ec850', '#74bd47', '#88d25c'],
  forest: ['#4e9a4a', '#468f42', '#57a653'],
  desert: ['#e8c87e', '#dfbd70', '#f0d48e'],
  snow: ['#eef4fb', '#e2ecf7', '#f7fbff'],
  peak: ['#9aa7b8', '#8b99ad', '#aab6c6'],
  sand: ['#f2dc9e', '#ecd28c', '#f7e5ae'],
  water: ['#2e8fc7', '#2a84ba', '#379cd4'],
};

export function darknessAt(dayT) {
  // dayT 0..1, 0.30 = noon, 0.80 = midnight.
  const sun = Math.sin((dayT - 0.05) * Math.PI * 2);
  return Math.min(0.78, Math.max(0, 0.42 - sun * 0.55));
}

function drawSkyBand(ctx, state, w) {
  const { dayT, cam } = state;
  const dark = darknessAt(dayT);
  const bandH = 118;
  const grad = ctx.createLinearGradient(0, 0, 0, bandH + 40);
  const day = ['#8fd4f7', '#cdeffb'];
  const dusk = ['#3b4a8f', '#f2a65e'];
  const mix = (a, b, t) => {
    const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
    const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
    return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`;
  };
  const t = Math.min(1, dark * 1.5);
  grad.addColorStop(0, mix(day[0], dusk[0], t));
  grad.addColorStop(1, mix(day[1], dusk[1], t));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, bandH);
  // Sun or moon riding the horizon band.
  const ang = (dayT - 0.05) * Math.PI * 2;
  const sunX = w * (0.5 + Math.cos(ang) * 0.42);
  const sunY = bandH - 18 - Math.max(0, Math.sin(ang)) * 74;
  if (dark < 0.55) {
    const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 90);
    glow.addColorStop(0, 'rgba(255,236,160,0.95)');
    glow.addColorStop(1, 'rgba(255,236,160,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - 90, sunY - 90, 180, 180);
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.arc(sunX, sunY, 21, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath(); ctx.arc(w * 0.8, 42, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = mix(day[0], dusk[0], t);
    ctx.beginPath(); ctx.arc(w * 0.8 + 8, 36, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 70; i++) {
      const sx = hash2(i, 3, 99) * w, sy = hash2(i, 5, 99) * (bandH - 24);
      ctx.globalAlpha = 0.35 + hash2(i, 7, 99) * 0.65;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // Parallax mountain silhouettes + drifting clouds.
  for (const [par, col, base, amp] of [[0.12, 'rgba(90,120,170,0.55)', bandH, 62], [0.25, 'rgba(60,95,140,0.75)', bandH, 44]]) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, base);
    for (let x = 0; x <= w; x += 16) {
      const n = hash2(Math.floor((x + cam.x * par) / 90), par * 100, 5);
      const n2 = hash2(Math.floor((x + cam.x * par) / 90) + 1, par * 100, 5);
      const f = ((x + cam.x * par) % 90) / 90;
      ctx.lineTo(x, base - (n + (n2 - n) * f) * amp - 8);
    }
    ctx.lineTo(w, base);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = dark > 0.4 ? 'rgba(40,50,90,0.5)' : 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 6; i++) {
    const cx = ((hash2(i, 11, 3) * (w + 400) - cam.x * 0.06 - state.time * 4) % (w + 400) + w + 400) % (w + 400) - 200;
    const cy = 18 + hash2(i, 13, 3) * 52;
    for (const [ox, oy, r] of [[0, 0, 26], [24, 4, 19], [-24, 5, 17], [6, -9, 18]]) {
      ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawTile(ctx, world, tx, ty, sx, sy, time) {
  const tile = world.tiles[tileIndex(tx, ty)];
  const cols = TILE_COLORS[tile.type];
  ctx.fillStyle = cols[Math.floor(tile.v * 3) % 3];
  ctx.fillRect(sx, sy, TILE + 1, TILE + 1);
  const h1 = hash2(tx, ty, 21), h2 = hash2(tx, ty, 33);
  if (tile.type === 'water' && !tile.bridge) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    const wy = sy + 12 + h1 * 24 + Math.sin(time * 1.6 + tx * 0.7 + ty) * 2;
    ctx.beginPath();
    ctx.moveTo(sx + 6 + h2 * 12, wy);
    ctx.quadraticCurveTo(sx + 22, wy - 4, sx + 34 + h2 * 8, wy);
    ctx.stroke();
  } else if (tile.type === 'meadow' || tile.type === 'forest') {
    ctx.strokeStyle = tile.type === 'forest' ? 'rgba(30,90,40,0.5)' : 'rgba(60,140,50,0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const gx = sx + 8 + hash2(tx * 3 + i, ty, 41) * 32;
      const gy = sy + 14 + hash2(tx, ty * 3 + i, 43) * 28;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 7); ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 8); ctx.stroke();
    }
  } else if (tile.type === 'desert') {
    ctx.strokeStyle = 'rgba(190,150,80,0.6)';
    ctx.beginPath(); ctx.arc(sx + 24, sy + 34, 15, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  } else if (tile.type === 'snow' || tile.type === 'peak') {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.ellipse(sx + 14 + h1 * 20, sy + 16 + h2 * 18, 9, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (tile.bridge) {
    ctx.fillStyle = '#9a6b42';
    ctx.fillRect(sx - 1, sy + 4, TILE + 2, TILE - 8);
    ctx.fillStyle = '#7d5533';
    for (let i = 0; i < 4; i++) ctx.fillRect(sx + i * 12 + 2, sy + 4, 3, TILE - 8);
    ctx.fillStyle = '#6b4527';
    ctx.fillRect(sx - 1, sy + 2, TILE + 2, 5);
    ctx.fillRect(sx - 1, sy + TILE - 7, TILE + 2, 5);
  } else if (tile.road) {
    ctx.fillStyle = tile.type === 'snow' ? '#c9b18c' : tile.type === 'desert' ? '#e6cd94' : '#dcbd82';
    ctx.beginPath();
    ctx.ellipse(sx + TILE / 2, sy + TILE / 2, TILE * 0.62, TILE * 0.55, h1 * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(160,125,75,0.5)';
    ctx.beginPath(); ctx.arc(sx + 12 + h1 * 24, sy + 12 + h2 * 24, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sx + 10 + h2 * 26, sy + 30 - h1 * 14, 1.8, 0, Math.PI * 2); ctx.fill();
  }
}

function shadow(ctx, x, y, rx) {
  ctx.fillStyle = 'rgba(20,40,25,0.28)';
  ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.36, 0, 0, Math.PI * 2); ctx.fill();
}

function drawTree(ctx, d, time) {
  const sway = Math.sin(time * 1.1 + d.seed) * 1.6;
  shadow(ctx, d.x, d.y + 4, 20 * d.s);
  ctx.fillStyle = '#6b4527';
  ctx.fillRect(d.x - 3 * d.s, d.y - 16 * d.s, 6 * d.s, 18 * d.s);
  if (d.kind === 'pine') {
    const greens = ['#1f6b46', '#278355', '#2f9a63'];
    for (let i = 0; i < 3; i++) {
      const wdt = (30 - i * 7) * d.s, top = d.y - (26 + i * 17) * d.s;
      ctx.fillStyle = greens[i];
      ctx.beginPath();
      ctx.moveTo(d.x - wdt + sway * (i + 1) * 0.4, top + 24 * d.s);
      ctx.lineTo(d.x + sway * (i + 1) * 0.4, top);
      ctx.lineTo(d.x + wdt + sway * (i + 1) * 0.4, top + 24 * d.s);
      ctx.closePath(); ctx.fill();
    }
  } else {
    const greens = ['#3d9448', '#4cab55', '#5cbf67'];
    for (let i = 0; i < 5; i++) {
      const a = d.seed + i * 1.26;
      ctx.fillStyle = greens[i % 3];
      ctx.beginPath();
      ctx.arc(d.x + Math.cos(a) * 13 * d.s + sway, d.y - 34 * d.s + Math.sin(a) * 9 * d.s, (15 - i) * d.s + 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#e2554f';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(d.x + (hash2(i, d.seed, 8) - 0.5) * 34 * d.s, d.y - 30 * d.s + (hash2(i, d.seed, 9) - 0.5) * 22 * d.s, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawHouse(ctx, d, dark) {
  const w = 74 * d.s, h = 52 * d.s;
  shadow(ctx, d.x, d.y + 26 * d.s, w * 0.55);
  ctx.fillStyle = ['#f3e2c2', '#f7ecd4', '#eed9b8'][Math.floor(d.hue * 3) % 3];
  ctx.fillRect(d.x - w / 2, d.y - h / 2, w, h);
  ctx.fillStyle = '#8a6a45';
  ctx.fillRect(d.x - w / 2, d.y + h / 2 - 6, w, 6);
  const roof = ['#b6493f', '#c96a3b', '#7a5aa8', '#3f7d8c'][Math.floor(d.hue * 4) % 4];
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(d.x - w / 2 - 9, d.y - h / 2 + 4);
  ctx.lineTo(d.x, d.y - h / 2 - 34 * d.s);
  ctx.lineTo(d.x + w / 2 + 9, d.y - h / 2 + 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.moveTo(d.x, d.y - h / 2 - 34 * d.s);
  ctx.lineTo(d.x + w / 2 + 9, d.y - h / 2 + 4);
  ctx.lineTo(d.x, d.y - h / 2 + 4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6b4527';
  ctx.fillRect(d.x - 8, d.y + h / 2 - 26 * d.s, 16, 26 * d.s);
  ctx.fillStyle = dark > 0.25 ? '#ffd97a' : '#bfe3f2';
  ctx.fillRect(d.x - w / 2 + 9, d.y - 8, 13, 13);
  ctx.fillRect(d.x + w / 2 - 22, d.y - 8, 13, 13);
  ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 2;
  ctx.strokeRect(d.x - w / 2 + 9, d.y - 8, 13, 13);
  ctx.strokeRect(d.x + w / 2 - 22, d.y - 8, 13, 13);
}

function drawDecor(ctx, d, time, dark) {
  if (d.kind === 'pine' || d.kind === 'oak') return drawTree(ctx, d, time);
  if (d.kind === 'house') return drawHouse(ctx, d, dark);
  if (d.kind === 'rock') {
    shadow(ctx, d.x, d.y + 6, 17 * d.s);
    ctx.fillStyle = '#8b99ad';
    ctx.beginPath();
    ctx.moveTo(d.x - 17 * d.s, d.y + 8);
    ctx.lineTo(d.x - 9 * d.s, d.y - 13 * d.s);
    ctx.lineTo(d.x + 5 * d.s, d.y - 18 * d.s);
    ctx.lineTo(d.x + 17 * d.s, d.y + 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a7b4c6';
    ctx.beginPath();
    ctx.moveTo(d.x - 9 * d.s, d.y - 13 * d.s);
    ctx.lineTo(d.x + 5 * d.s, d.y - 18 * d.s);
    ctx.lineTo(d.x + 4 * d.s, d.y + 8);
    ctx.lineTo(d.x - 6 * d.s, d.y + 8);
    ctx.closePath(); ctx.fill();
  } else if (d.kind === 'cactus') {
    shadow(ctx, d.x, d.y + 5, 13 * d.s);
    ctx.fillStyle = '#3e9a5f';
    const r = 7 * d.s;
    ctx.beginPath(); ctx.roundRect(d.x - r, d.y - 40 * d.s, r * 2, 44 * d.s, r); ctx.fill();
    ctx.beginPath(); ctx.roundRect(d.x - r - 11 * d.s, d.y - 30 * d.s, 8 * d.s, 18 * d.s, 4 * d.s); ctx.fill();
    ctx.beginPath(); ctx.roundRect(d.x + r + 3 * d.s, d.y - 24 * d.s, 8 * d.s, 15 * d.s, 4 * d.s); ctx.fill();
    ctx.fillStyle = '#ff8fab';
    ctx.beginPath(); ctx.arc(d.x, d.y - 42 * d.s, 4, 0, Math.PI * 2); ctx.fill();
  } else if (d.kind === 'flowers') {
    const cols = ['#ff8fab', '#ffd166', '#c39bff', '#ffffff'];
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = cols[Math.floor(hash2(i, d.seed, 4) * 4)];
      ctx.beginPath();
      ctx.arc(d.x + (hash2(i, d.seed, 1) - 0.5) * 34, d.y + (hash2(i, d.seed, 2) - 0.5) * 20, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (d.kind === 'bush') {
    shadow(ctx, d.x, d.y + 4, 15 * d.s);
    ctx.fillStyle = '#3f9150';
    for (const [ox, oy, r] of [[-10, 0, 11], [0, -7, 14], [11, 0, 11]]) {
      ctx.beginPath(); ctx.arc(d.x + ox * d.s, d.y + oy * d.s, r * d.s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#57b368';
    ctx.beginPath(); ctx.arc(d.x - 3, d.y - 12 * d.s, 8 * d.s, 0, Math.PI * 2); ctx.fill();
  } else if (d.kind === 'stall') {
    shadow(ctx, d.x, d.y + 20, 34);
    ctx.fillStyle = '#a4743f';
    ctx.fillRect(d.x - 28, d.y - 2, 56, 24);
    const cols = ['#e2554f', '#f2a65e', '#4dc3ff'];
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#fff4e0' : cols[Math.floor(d.hue * 3) % 3];
      ctx.beginPath();
      ctx.moveTo(d.x - 32 + i * 11, d.y - 26);
      ctx.lineTo(d.x - 21 + i * 11, d.y - 26);
      ctx.lineTo(d.x - 17 + i * 11, d.y - 6);
      ctx.lineTo(d.x - 28 + i * 11, d.y - 6);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(d.x - 18 + i * 9, d.y + 6, 4, 0, Math.PI * 2); ctx.fill(); }
  } else if (d.kind === 'shell') {
    ctx.fillStyle = '#ffd9e8';
    ctx.beginPath(); ctx.arc(d.x, d.y, 5, Math.PI, 0); ctx.fill();
  }
}

function drawLandmark(ctx, lm, time, dark) {
  const x = (lm.tx + 0.5) * TILE, y = (lm.ty + 0.5) * TILE;
  shadow(ctx, x, y + 30, 52);
  if (lm.id === 'village') {
    // Windmill tower with slowly turning sails.
    ctx.fillStyle = '#f3e2c2';
    ctx.beginPath();
    ctx.moveTo(x - 30, y + 34); ctx.lineTo(x - 18, y - 86); ctx.lineTo(x + 18, y - 86); ctx.lineTo(x + 30, y + 34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b6493f';
    ctx.beginPath(); ctx.moveTo(x - 24, y - 84); ctx.lineTo(x, y - 118); ctx.lineTo(x + 24, y - 84); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6b4527'; ctx.fillRect(x - 9, y + 8, 18, 26);
    ctx.fillStyle = dark > 0.25 ? '#ffd97a' : '#bfe3f2';
    ctx.fillRect(x - 7, y - 58, 14, 16); ctx.fillRect(x - 7, y - 26, 14, 16);
    const a = time * 0.45;
    ctx.save(); ctx.translate(x, y - 96); ctx.rotate(a);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#fff4e0';
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(10, -16); ctx.lineTo(13, -64); ctx.lineTo(0, -64);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -66); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#6b4527'; ctx.beginPath(); ctx.arc(x, y - 96, 7, 0, Math.PI * 2); ctx.fill();
  } else if (lm.id === 'lighthouse') {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#e2554f' : '#fff8ec';
      const wBot = 30 - i * 3, wTop = 27 - i * 3, yBot = y + 34 - i * 30;
      ctx.beginPath();
      ctx.moveTo(x - wBot, yBot); ctx.lineTo(x - wTop, yBot - 30);
      ctx.lineTo(x + wTop, yBot - 30); ctx.lineTo(x + wBot, yBot);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#33415c'; ctx.fillRect(x - 17, y - 128, 34, 14);
    ctx.beginPath(); ctx.moveTo(x - 20, y - 128); ctx.lineTo(x, y - 152); ctx.lineTo(x + 20, y - 128); ctx.closePath(); ctx.fill();
    const lampGlow = dark > 0.2 ? 1 : 0.35;
    ctx.fillStyle = `rgba(255,233,122,${lampGlow})`;
    ctx.beginPath(); ctx.arc(x, y - 120, 10, 0, Math.PI * 2); ctx.fill();
    if (dark > 0.25) {
      const a = time * 0.5;
      for (const dir of [a, a + Math.PI]) {
        const grad = ctx.createLinearGradient(x, y - 120, x + Math.cos(dir) * 430, y - 120 + Math.sin(dir) * 120);
        grad.addColorStop(0, 'rgba(255,240,170,0.5)');
        grad.addColorStop(1, 'rgba(255,240,170,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(x, y - 120);
        ctx.lineTo(x + Math.cos(dir - 0.09) * 430, y - 120 + Math.sin(dir - 0.09) * 430);
        ctx.lineTo(x + Math.cos(dir + 0.09) * 430, y - 120 + Math.sin(dir + 0.09) * 430);
        ctx.closePath(); ctx.fill();
      }
    }
  } else if (lm.id === 'observatory') {
    ctx.fillStyle = '#dfe6f2';
    ctx.fillRect(x - 42, y - 30, 84, 64);
    ctx.fillStyle = '#b9c6dc'; ctx.fillRect(x - 42, y + 24, 84, 10);
    const dome = ctx.createLinearGradient(x - 44, y - 96, x + 44, y - 30);
    dome.addColorStop(0, '#7a5aa8'); dome.addColorStop(1, '#4a3a78');
    ctx.fillStyle = dome;
    ctx.beginPath(); ctx.arc(x, y - 30, 44, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#2e2a4a';
    ctx.save(); ctx.translate(x, y - 30); ctx.rotate(-0.5);
    ctx.fillRect(-7, -78, 14, 52); ctx.restore();
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath(); ctx.arc(x + 34, y - 84, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6b4527'; ctx.fillRect(x - 10, y + 4, 20, 30);
    ctx.fillStyle = dark > 0.25 ? '#ffd97a' : '#bfe3f2';
    ctx.fillRect(x - 34, y - 14, 14, 16); ctx.fillRect(x + 20, y - 14, 14, 16);
  } else if (lm.id === 'shrine') {
    // Ember gate: two vermilion pillars, curved lintels, hanging lanterns.
    ctx.fillStyle = '#c9402e';
    ctx.fillRect(x - 46, y - 78, 13, 112);
    ctx.fillRect(x + 33, y - 78, 13, 112);
    ctx.beginPath();
    ctx.moveTo(x - 66, y - 96);
    ctx.quadraticCurveTo(x, y - 78, x + 66, y - 96);
    ctx.lineTo(x + 66, y - 82);
    ctx.quadraticCurveTo(x, y - 64, x - 66, y - 82);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(x - 52, y - 58, 104, 10);
    ctx.fillStyle = '#8a2a1e'; ctx.fillRect(x - 6, y - 82, 12, 24);
    for (const ox of [-40, 0, 40]) {
      const sway = Math.sin(time * 1.4 + ox) * 3;
      ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + ox, y - 48); ctx.lineTo(x + ox + sway, y - 34); ctx.stroke();
      ctx.fillStyle = dark > 0.2 ? '#ffb84d' : '#e2554f';
      ctx.beginPath(); ctx.ellipse(x + ox + sway, y - 25, 8, 10, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#9aa7b8';
    ctx.fillRect(x - 24, y + 26, 48, 8);
    ctx.fillStyle = '#ff7a59';
    ctx.beginPath(); ctx.arc(x, y + 16, 7 + Math.sin(time * 5) * 1.5, 0, Math.PI * 2); ctx.fill();
  } else if (lm.id === 'harbor') {
    // Quay, crane and moored sailboats.
    ctx.fillStyle = '#a4743f';
    ctx.fillRect(x - 90, y + 30, 180, 16);
    ctx.fillStyle = '#7d5533';
    for (let i = 0; i < 9; i++) ctx.fillRect(x - 86 + i * 21, y + 30, 4, 16);
    ctx.strokeStyle = '#6b4527'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(x + 52, y + 32); ctx.lineTo(x + 52, y - 66); ctx.lineTo(x - 6, y - 66); ctx.stroke();
    ctx.lineWidth = 2; ctx.strokeStyle = '#4a3220';
    ctx.beginPath(); ctx.moveTo(x - 2, y - 66); ctx.lineTo(x - 2, y - 30); ctx.stroke();
    ctx.fillStyle = '#c96a3b'; ctx.fillRect(x - 16, y - 30, 28, 22);
    for (const [ox, sail] of [[-64, '#fff4e0'], [78, '#ffd9e8']]) {
      const bob = Math.sin(time * 1.3 + ox) * 2.5;
      ctx.fillStyle = '#7d4a2d';
      ctx.beginPath();
      ctx.moveTo(x + ox - 26, y + 58 + bob); ctx.lineTo(x + ox + 26, y + 58 + bob);
      ctx.lineTo(x + ox + 16, y + 72 + bob); ctx.lineTo(x + ox - 16, y + 72 + bob);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + ox, y + 58 + bob); ctx.lineTo(x + ox, y + 6 + bob); ctx.stroke();
      ctx.fillStyle = sail;
      ctx.beginPath();
      ctx.moveTo(x + ox + 2, y + 10 + bob); ctx.lineTo(x + ox + 2, y + 54 + bob); ctx.lineTo(x + ox + 24, y + 54 + bob);
      ctx.closePath(); ctx.fill();
    }
  }
  // Floating name plate so landmarks read at a glance.
  ctx.font = '700 15px system-ui, sans-serif';
  const tw = ctx.measureText(lm.name).width;
  ctx.fillStyle = 'rgba(24,32,48,0.72)';
  ctx.beginPath(); ctx.roundRect(x - tw / 2 - 10, y - 176, tw + 20, 24, 12); ctx.fill();
  ctx.fillStyle = lm.color;
  ctx.beginPath(); ctx.arc(x - tw / 2 - 1, y - 164, 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(lm.name, x - tw / 2 + 7, y - 163);
}

export function drawCharacter(ctx, p, time, opts = {}) {
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3.2 : Math.sin(time * 2 + (opts.seed || 0)) * 0.8;
  const y = p.y - bob;
  shadow(ctx, p.x, p.y + 13, 15);
  const cloak = opts.cloak || '#2e7d6b';
  const trim = opts.trim || '#ffb84d';
  // Cloak body with a fluttering hem.
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(p.x - 13, p.y + 12);
  ctx.quadraticCurveTo(p.x - 15, y - 14, p.x - 8, y - 24);
  ctx.lineTo(p.x + 8, y - 24);
  ctx.quadraticCurveTo(p.x + 15, y - 14, p.x + 13, p.y + 12);
  ctx.quadraticCurveTo(p.x + Math.sin(p.walkPhase * 2) * 3, p.y + 7, p.x - 13, p.y + 12);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = trim;
  ctx.fillRect(p.x - 13, p.y + 8, 26, 4);
  // Satchel with the parcel.
  if (opts.parcel) {
    ctx.fillStyle = '#c98d4b';
    ctx.fillRect(p.x + 8, y - 12, 13, 11);
    ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 1.6;
    ctx.strokeRect(p.x + 8, y - 12, 13, 11);
    ctx.beginPath(); ctx.moveTo(p.x + 14.5, y - 12); ctx.lineTo(p.x + 14.5, y - 1); ctx.stroke();
  }
  // Head, hood and scarf.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(p.x, y - 31, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = cloak;
  ctx.beginPath(); ctx.arc(p.x, y - 34, 11.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(p.x - 11, y - 34); ctx.lineTo(p.x - 3, y - 47); ctx.lineTo(p.x + 4, y - 36);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3a2a20';
  const lookX = Math.cos(p.facing || 0) * 2.4, lookY = Math.sin(p.facing || 0) * 1.4;
  ctx.beginPath(); ctx.arc(p.x - 3.4 + lookX, y - 30 + lookY, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + 3.4 + lookX, y - 30 + lookY, 1.7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = trim;
  ctx.beginPath(); ctx.roundRect(p.x - 9, y - 23, 18, 6, 3); ctx.fill();
  const scarfWave = Math.sin(time * 6 + p.walkPhase) * 3;
  ctx.beginPath();
  ctx.moveTo(p.x - 8, y - 20);
  ctx.quadraticCurveTo(p.x - 20, y - 14 + scarfWave, p.x - 24, y - 4 + scarfWave);
  ctx.lineTo(p.x - 15, y - 2);
  ctx.quadraticCurveTo(p.x - 13, y - 12, p.x - 6, y - 16);
  ctx.closePath(); ctx.fill();
  // Hand lantern, always lit — the courier's signature.
  const lx = p.x + 17, ly = y - 8 + Math.sin(time * 3 + p.walkPhase) * 2;
  ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(p.x + 10, y - 16); ctx.lineTo(lx, ly - 8); ctx.stroke();
  ctx.fillStyle = '#33415c'; ctx.fillRect(lx - 5, ly - 8, 10, 14);
  ctx.fillStyle = '#ffd97a'; ctx.fillRect(lx - 3, ly - 5, 6, 8);
}

function drawCart(ctx, cart, time, driving) {
  ctx.save();
  ctx.translate(cart.x, cart.y);
  shadow(ctx, 0, 18, 46);
  ctx.rotate(cart.angle);
  ctx.scale(1.18, 1.18);
  const bounce = driving ? Math.sin(time * 14) * 1.4 : 0;
  ctx.translate(0, bounce);
  // Pony.
  ctx.fillStyle = '#a4743f';
  ctx.beginPath(); ctx.ellipse(38, 0, 19, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(56, -4, 10, 7.5, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b4527';
  ctx.beginPath(); ctx.ellipse(46, -9, 11, 5, 0.7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(20, 2, 5, 10, 0.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2a20';
  ctx.beginPath(); ctx.arc(60, -6, 1.8, 0, Math.PI * 2); ctx.fill();
  const legSwing = driving ? Math.sin(time * 11) * 6 : 0;
  ctx.strokeStyle = '#8a5f33'; ctx.lineWidth = 4.5;
  for (const [ox, oy, ph] of [[28, 8, 0], [28, -8, Math.PI], [48, 8, Math.PI], [48, -8, 0]]) {
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + Math.sin(ph) * legSwing * 0.4 + legSwing * (ph ? -0.5 : 0.5), oy + (oy > 0 ? 11 : -11)); ctx.stroke();
  }
  // Shafts and cart bed with parcels and a lantern.
  ctx.strokeStyle = '#6b4527'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(24, 9); ctx.lineTo(-6, 13); ctx.moveTo(24, -9); ctx.lineTo(-6, -13); ctx.stroke();
  ctx.fillStyle = '#8a5f33';
  ctx.beginPath(); ctx.roundRect(-38, -19, 42, 38, 5); ctx.fill();
  ctx.fillStyle = '#a4743f';
  ctx.beginPath(); ctx.roundRect(-34, -15, 34, 30, 4); ctx.fill();
  ctx.fillStyle = '#c98d4b'; ctx.fillRect(-30, -12, 15, 13);
  ctx.fillStyle = '#e0aa63'; ctx.fillRect(-13, -4, 12, 11);
  ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = 1.5;
  ctx.strokeRect(-30, -12, 15, 13); ctx.strokeRect(-13, -4, 12, 11);
  for (const oy of [-21, 21]) {
    ctx.fillStyle = '#5a3a22';
    ctx.beginPath(); ctx.arc(-18, oy, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c9a15e';
    ctx.beginPath(); ctx.arc(-18, oy, 4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c9a15e'; ctx.lineWidth = 2;
    const spin = driving ? time * 6 : 0.6;
    for (let i = 0; i < 3; i++) {
      const a = spin + i * Math.PI / 3;
      ctx.beginPath();
      ctx.moveTo(-18 + Math.cos(a) * 10, oy + Math.sin(a) * 10);
      ctx.lineTo(-18 - Math.cos(a) * 10, oy - Math.sin(a) * 10);
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#33415c'; ctx.fillRect(2, -24, 8, 11);
  ctx.fillStyle = '#ffd97a'; ctx.fillRect(4, -21, 4, 6);
  ctx.restore();
}

function drawBoat(ctx, boat, time, sailing) {
  ctx.save();
  ctx.translate(boat.x, boat.y + Math.sin(time * 1.6) * 2);
  ctx.rotate(boat.angle);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2.5;
  if (sailing) {
    ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-74, 13); ctx.moveTo(-34, 0); ctx.lineTo(-74, -13); ctx.stroke();
  }
  ctx.fillStyle = '#7d4a2d';
  ctx.beginPath();
  ctx.moveTo(40, 0); ctx.quadraticCurveTo(18, 17, -30, 14);
  ctx.lineTo(-38, 0); ctx.lineTo(-30, -14); ctx.quadraticCurveTo(18, -17, 40, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a4743f';
  ctx.beginPath();
  ctx.moveTo(32, 0); ctx.quadraticCurveTo(14, 12, -26, 10);
  ctx.lineTo(-30, 0); ctx.lineTo(-26, -10); ctx.quadraticCurveTo(14, -12, 32, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(2, -52); ctx.stroke();
  ctx.fillStyle = '#fff4e0';
  ctx.beginPath();
  ctx.moveTo(4, -50); ctx.quadraticCurveTo(30, -26, 4, -4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e2554f';
  ctx.beginPath(); ctx.moveTo(2, -52); ctx.lineTo(20, -47); ctx.lineTo(2, -42); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawScene(ctx, state, w, h) {
  const { world, cam, time, dayT } = state;
  const dark = darknessAt(dayT);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  const viewW = w / cam.zoom, viewH = h / cam.zoom;
  const x0 = Math.max(0, Math.floor((cam.x - viewW / 2) / TILE) - 1);
  const x1 = Math.min(WORLD_W - 1, Math.ceil((cam.x + viewW / 2) / TILE) + 1);
  const y0 = Math.max(0, Math.floor((cam.y - viewH / 2) / TILE) - 1);
  const y1 = Math.min(WORLD_H - 1, Math.ceil((cam.y + viewH / 2) / TILE) + 1);
  ctx.fillStyle = '#2a84ba';
  ctx.fillRect(cam.x - viewW / 2 - 60, cam.y - viewH / 2 - 60, viewW + 120, viewH + 120);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) drawTile(ctx, world, tx, ty, tx * TILE, ty * TILE, time);
  }
  // Courier route: a glowing dashed ribbon toward the current task.
  if (state.route && state.route.length > 1) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,184,77,0.9)';
    ctx.lineWidth = 5;
    ctx.setLineDash([16, 13]);
    ctx.lineDashOffset = -time * 42;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(state.route[0].x, state.route[0].y);
    for (let i = 1; i < state.route.length; i++) ctx.lineTo(state.route[i].x, state.route[i].y);
    ctx.stroke();
    ctx.setLineDash([]);
    const dest = state.route[state.route.length - 1];
    const pulse = 1 + Math.sin(time * 4) * 0.16;
    ctx.strokeStyle = 'rgba(255,217,122,0.95)';
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(dest.x, dest.y + 16, 30 * pulse, 11 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    const beam = ctx.createLinearGradient(dest.x, dest.y - 190, dest.x, dest.y);
    beam.addColorStop(0, 'rgba(255,217,122,0)');
    beam.addColorStop(1, 'rgba(255,217,122,0.4)');
    ctx.fillStyle = beam;
    ctx.fillRect(dest.x - 13, dest.y - 190, 26, 200);
    ctx.fillStyle = '#ffb84d';
    ctx.save();
    ctx.translate(dest.x, dest.y - 64 + Math.sin(time * 3.2) * 7);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-11, -11, 22, 22);
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(-6, -6, 12, 12);
    ctx.restore();
    ctx.restore();
  }
  if (state.waypoint) {
    ctx.strokeStyle = '#4dc3ff'; ctx.lineWidth = 3;
    const wp = state.waypoint;
    ctx.beginPath(); ctx.ellipse(wp.x, wp.y, 17, 7, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#4dc3ff';
    ctx.beginPath();
    ctx.moveTo(wp.x, wp.y - 34 + Math.sin(time * 4) * 4);
    ctx.lineTo(wp.x - 8, wp.y - 50 + Math.sin(time * 4) * 4);
    ctx.lineTo(wp.x + 8, wp.y - 50 + Math.sin(time * 4) * 4);
    ctx.closePath(); ctx.fill();
  }
  // Star shards.
  for (const s of world.shards) {
    if (s.taken) continue;
    if (s.x < cam.x - viewW / 2 - 40 || s.x > cam.x + viewW / 2 + 40 || s.y < cam.y - viewH / 2 - 40 || s.y > cam.y + viewH / 2 + 40) continue;
    const bobY = s.y - 16 + Math.sin(time * 2.6 + s.seed) * 4;
    ctx.fillStyle = 'rgba(255,233,122,0.3)';
    ctx.beginPath(); ctx.arc(s.x, bobY, 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe97a';
    ctx.save(); ctx.translate(s.x, bobY); ctx.rotate(time * 1.8 + s.seed);
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 4.5 : 11, a = (i / 8) * Math.PI * 2;
      ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }
  // Depth-sorted world: decor, landmarks, lamps, NPCs, vehicles, courier.
  const drawables = [];
  for (const d of world.decor) {
    if (d.x > cam.x - viewW / 2 - 90 && d.x < cam.x + viewW / 2 + 90 && d.y > cam.y - viewH / 2 - 130 && d.y < cam.y + viewH / 2 + 90) {
      drawables.push({ y: d.y + 10, fn: () => drawDecor(ctx, d, time, dark) });
    }
  }
  for (const lm of world.landmarks) {
    const lx = (lm.tx + 0.5) * TILE, ly = (lm.ty + 0.5) * TILE;
    if (Math.abs(lx - cam.x) < viewW / 2 + 260 && Math.abs(ly - cam.y) < viewH / 2 + 300) {
      drawables.push({ y: ly + 34, fn: () => drawLandmark(ctx, lm, time, dark) });
    }
  }
  for (const lamp of world.lamps) {
    if (Math.abs(lamp.x - cam.x) > viewW / 2 + 60 || Math.abs(lamp.y - cam.y) > viewH / 2 + 90) continue;
    drawables.push({ y: lamp.y, fn: () => {
      ctx.strokeStyle = '#4a3a28'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(lamp.x, lamp.y); ctx.lineTo(lamp.x, lamp.y - 34); ctx.stroke();
      ctx.fillStyle = '#33415c'; ctx.fillRect(lamp.x - 6, lamp.y - 46, 12, 14);
      ctx.fillStyle = '#ffd97a'; ctx.fillRect(lamp.x - 3.5, lamp.y - 43, 7, 8);
    } });
  }
  for (const npc of state.npcs) {
    drawables.push({ y: npc.y + 12, fn: () => {
      drawCharacter(ctx, npc, time, { cloak: npc.cloak, trim: npc.trim, seed: npc.seed });
      if (npc.label && Math.hypot(npc.x - state.player.x, npc.y - state.player.y) < 230) {
        ctx.font = '600 13px system-ui, sans-serif';
        const tw = ctx.measureText(npc.label).width;
        ctx.fillStyle = 'rgba(24,32,48,0.66)';
        ctx.beginPath(); ctx.roundRect(npc.x - tw / 2 - 7, npc.y - 76, tw + 14, 20, 10); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(npc.label, npc.x, npc.y - 65);
      }
    } });
  }
  drawables.push({ y: state.cart.y + 14, fn: () => drawCart(ctx, state.cart, time, state.mode === 'cart') });
  drawables.push({ y: state.boat.y + 14, fn: () => drawBoat(ctx, state.boat, time, state.mode === 'boat') });
  if (state.mode === 'foot') {
    drawables.push({ y: state.player.y + 12, fn: () => drawCharacter(ctx, state.player, time, { parcel: state.carrying }) });
  } else {
    const v = state.mode === 'cart' ? state.cart : state.boat;
    drawables.push({ y: v.y + 15, fn: () => {
      const seat = { x: v.x - Math.cos(v.angle) * 20, y: v.y - Math.sin(v.angle) * 20 - 14, moving: false, walkPhase: 0, facing: v.angle };
      drawCharacter(ctx, seat, time, { parcel: state.carrying });
    } });
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  // Dust puffs kicked up by sprinting feet and cart wheels.
  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.55;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  drawSkyBand(ctx, state, w);

  // Day/night tint, then lantern glows punched back in additively.
  if (dark > 0.02) {
    ctx.fillStyle = `rgba(16,24,64,${dark * 0.82})`;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glowAt = (wx, wy, r, strength) => {
      const sx = (wx - cam.x) * cam.zoom + w / 2;
      const sy = (wy - cam.y) * cam.zoom + h / 2;
      if (sx < -r || sx > w + r || sy < -r || sy > h + r) return;
      const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
      g.addColorStop(0, `rgba(255,190,90,${strength})`);
      g.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = g;
      ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
    };
    for (const lamp of world.lamps) glowAt(lamp.x, lamp.y - 40, 120, 0.34 * dark + 0.1);
    glowAt(state.player.x + 17, state.player.y - 10, 150, 0.4);
    for (const lm of world.landmarks) glowAt((lm.tx + 0.5) * TILE, (lm.ty + 0.5) * TILE - 30, 150, 0.13 * dark);
    ctx.restore();
  } else if (state.dayT > 0.55 && state.dayT < 0.72) {
    ctx.fillStyle = 'rgba(255,140,60,0.13)';
    ctx.fillRect(0, 0, w, h);
  }
  // Weather: rain streaks or drifting snow, chosen by biome in main.
  if (state.weather !== 'clear') {
    ctx.save();
    if (state.weather === 'rain') {
      ctx.strokeStyle = 'rgba(180,215,255,0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 130; i++) {
        const rx = (hash2(i, 1, 77) * (w + 200) + time * 260) % (w + 200) - 100;
        const ry = (hash2(i, 2, 77) * h + time * 720) % h;
        ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 17);
      }
      ctx.stroke();
      ctx.fillStyle = 'rgba(70,90,130,0.16)';
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      for (let i = 0; i < 150; i++) {
        const rx = (hash2(i, 1, 88) * w + Math.sin(time * 1.2 + i) * 22 + time * 18) % w;
        const ry = (hash2(i, 2, 88) * h + time * 46) % h;
        ctx.beginPath(); ctx.arc(rx, ry, 1.6 + hash2(i, 3, 88) * 2.2, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }
  // Soft vignette to frame the scene.
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.78);
  vg.addColorStop(0, 'rgba(10,18,30,0)');
  vg.addColorStop(1, 'rgba(10,18,30,0.34)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
}
