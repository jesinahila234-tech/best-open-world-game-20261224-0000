// minimap.js — the corner minimap, the full vale map overlay (M) and the
// compass strip. Terrain is pre-rendered once so the map matches the world.
import { TILE, WORLD_W, WORLD_H, tileIndex } from './world.js';

const MAP_COLORS = {
  meadow: '#7ec850', forest: '#3f7d3c', desert: '#e8c87e', snow: '#eef4fb',
  peak: '#8b99ad', sand: '#f2dc9e', water: '#2e8fc7',
};

export function buildMapCanvas(world) {
  const c = document.createElement('canvas');
  c.width = WORLD_W * 4; c.height = WORLD_H * 4;
  const g = c.getContext('2d');
  for (let ty = 0; ty < WORLD_H; ty++) {
    for (let tx = 0; tx < WORLD_W; tx++) {
      const t = world.tiles[tileIndex(tx, ty)];
      g.fillStyle = t.bridge ? '#9a6b42' : t.road ? '#e6cd94' : MAP_COLORS[t.type];
      g.fillRect(tx * 4, ty * 4, 4, 4);
    }
  }
  return c;
}

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = 'rgba(20,28,44,0.78)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.stroke();
}

export function drawMinimap(ctx, state, w) {
  const size = 196, x = w - size - 18, y = 18;
  panel(ctx, x - 6, y - 6, size + 12, size + 12);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, size, size, 10); ctx.clip();
  ctx.drawImage(state.mapCanvas, x, y, size, size);
  const sx = (wx) => x + (wx / (WORLD_W * TILE)) * size;
  const sy = (wy) => y + (wy / (WORLD_H * TILE)) * size;
  if (state.route) {
    ctx.strokeStyle = '#ffb84d'; ctx.lineWidth = 2.4; ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(sx(state.route[0].x), sy(state.route[0].y));
    for (const p of state.route) ctx.lineTo(sx(p.x), sy(p.y));
    ctx.stroke(); ctx.setLineDash([]);
  }
  for (const lm of state.world.landmarks) {
    ctx.fillStyle = lm.color;
    ctx.beginPath(); ctx.arc(sx((lm.tx + 0.5) * TILE), sy((lm.ty + 0.5) * TILE), 4.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#18202e'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  if (state.waypoint) {
    ctx.fillStyle = '#4dc3ff';
    ctx.beginPath(); ctx.arc(sx(state.waypoint.x), sy(state.waypoint.y), 4, 0, Math.PI * 2); ctx.fill();
  }
  // Courier arrow.
  const px = sx(state.player.x), py = sy(state.player.y);
  ctx.save(); ctx.translate(px, py); ctx.rotate(state.player.facing + Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(0, 2.6); ctx.lineTo(-5.5, 6); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#18202e'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = '#ffd97a';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('N', x + size / 2 - 4, y + 16);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillText('EMBERWICK VALE · M map', x + 2, y + size + 24 - 6);
}

export function drawFullMap(ctx, state, w, h) {
  ctx.fillStyle = 'rgba(12,18,32,0.72)';
  ctx.fillRect(0, 0, w, h);
  const size = Math.min(w, h) - 130;
  const x = (w - size) / 2, y = (h - size) / 2 + 16;
  panel(ctx, x - 14, y - 52, size + 28, size + 86, 18);
  ctx.fillStyle = '#ffd97a';
  ctx.font = '800 27px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Map of Emberwick Vale', w / 2, y - 18);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, size, size, 12); ctx.clip();
  ctx.drawImage(state.mapCanvas, x, y, size, size);
  const sx = (wx) => x + (wx / (WORLD_W * TILE)) * size;
  const sy = (wy) => y + (wy / (WORLD_H * TILE)) * size;
  if (state.route) {
    ctx.strokeStyle = '#ff9d2e'; ctx.lineWidth = 4; ctx.setLineDash([10, 8]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx(state.route[0].x), sy(state.route[0].y));
    for (const p of state.route) ctx.lineTo(sx(p.x), sy(p.y));
    ctx.stroke(); ctx.setLineDash([]);
  }
  for (const s of state.world.shards) {
    if (s.taken) continue;
    ctx.fillStyle = 'rgba(255,233,122,0.9)';
    ctx.beginPath(); ctx.arc(sx(s.x), sy(s.y), 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  for (const lm of state.world.landmarks) {
    const lx = sx((lm.tx + 0.5) * TILE), ly = sy((lm.ty + 0.5) * TILE);
    ctx.fillStyle = lm.color;
    ctx.beginPath(); ctx.arc(lx, ly, 8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#18202e'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(12,18,32,0.85)'; ctx.lineWidth = 4;
    ctx.strokeText(lm.name, lx, ly - 15);
    ctx.fillText(lm.name, lx, ly - 15);
  }
  const px = sx(state.player.x), py = sy(state.player.y);
  ctx.save(); ctx.translate(px, py); ctx.rotate(state.player.facing + Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 10); ctx.lineTo(0, 4); ctx.lineTo(-9, 10); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#18202e'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(12,18,32,0.85)'; ctx.lineWidth = 4;
  ctx.strokeText('YOU', px, py + 30);
  ctx.fillText('YOU', px, py + 30);
  if (state.waypoint) {
    ctx.fillStyle = '#4dc3ff';
    ctx.beginPath(); ctx.arc(sx(state.waypoint.x), sy(state.waypoint.y), 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('Dashed amber line = courier route · gold dots = star shards · click map to pin a waypoint · M / Esc to close', w / 2, y + size + 30);
  return { x, y, size };
}

export function drawCompass(ctx, state, w) {
  const cw = 340, x = (w - cw) / 2, y = 16;
  panel(ctx, x, y, cw, 34, 17);
  const heading = ((state.player.facing * 180 / Math.PI) + 90 + 360) % 360;
  const points = [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SW'], [270, 'W'], [315, 'NW']];
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 6, y + 3, cw - 12, 28, 14); ctx.clip();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let rep = -1; rep <= 1; rep++) {
    for (const [deg, label] of points) {
      let rel = deg + rep * 360 - heading;
      if (rel > 180) rel -= 360;
      if (rel < -180) rel += 360;
      if (Math.abs(rel) > 95) continue;
      const px = w / 2 + rel * 1.72;
      ctx.fillStyle = label === 'N' ? '#ff8a7a' : 'rgba(255,255,255,0.92)';
      ctx.font = label.length === 1 ? '800 17px system-ui, sans-serif' : '700 13px system-ui, sans-serif';
      ctx.fillText(label, px, y + 18);
    }
    for (let deg = 0; deg < 360; deg += 15) {
      let rel = deg + rep * 360 - heading;
      if (rel > 180) rel -= 360;
      if (rel < -180) rel += 360;
      if (Math.abs(rel) > 95 || deg % 45 === 0) continue;
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(w / 2 + rel * 1.72 - 1, y + 24, 2, 6);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath();
  ctx.moveTo(w / 2 - 7, y + 2); ctx.lineTo(w / 2 + 7, y + 2); ctx.lineTo(w / 2, y + 11);
  ctx.closePath(); ctx.fill();
}
