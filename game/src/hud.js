// hud.js — quest tracker, stamina/shard/clock readouts, prompts, toasts
// and the title / help / pause / victory screens.
import { trackerText, QUEST_CHAIN } from './quests.js';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = 'rgba(20,28,44,0.80)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,122,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.stroke();
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = word; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

export function drawQuestTracker(ctx, state) {
  const { title, lines } = trackerText(state);
  const x = 18, y = 18, w = 372;
  ctx.font = '600 15px system-ui, sans-serif';
  const wrapped = lines.flatMap((l, i) => (i === 2 ? wrapText(ctx, l, w - 36) : [l]));
  const h = 58 + wrapped.length * 21 + 26;
  panel(ctx, x, y, w, h);
  ctx.fillStyle = '#ffb84d';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const label = state.questIndex >= QUEST_CHAIN.length
    ? 'LANTERN POST · COMPLETE'
    : `LANTERN POST · DELIVERY ${Math.min(state.questIndex + 1, QUEST_CHAIN.length)} OF ${QUEST_CHAIN.length}`;
  ctx.fillText(label, x + 18, y + 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 23px system-ui, sans-serif';
  ctx.fillText(title, x + 18, y + 54);
  let cy = y + 80;
  wrapped.forEach((line, i) => {
    ctx.fillStyle = i < 2 ? '#ffe9b8' : 'rgba(255,255,255,0.82)';
    ctx.font = i < 2 ? '700 16px system-ui, sans-serif' : '600 14.5px system-ui, sans-serif';
    ctx.fillText(line, x + 18, cy);
    cy += 21;
  });
  // Delivery pips.
  for (let i = 0; i < QUEST_CHAIN.length; i++) {
    ctx.fillStyle = i < state.delivered ? '#ffb84d' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(x + 24 + i * 22, y + h - 16, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(state.carrying ? 'Parcel in satchel' : 'Satchel empty', x + 24 + QUEST_CHAIN.length * 22 + 8, y + h - 11);
}

export function drawStatusBar(ctx, state, w, h) {
  const x = 18, y = h - 64, bw = 300;
  panel(ctx, x, y, bw + 150, 48, 12);
  // Stamina.
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(x + 14, y + 17, 150, 13, 7); ctx.fill();
  ctx.fillStyle = state.player.stamina > 0.25 ? '#7ec850' : '#e2554f';
  ctx.beginPath(); ctx.roundRect(x + 14, y + 17, Math.max(8, 150 * state.player.stamina), 13, 7); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('STAMINA', x + 14, y + 13);
  // Star shards.
  ctx.fillStyle = '#ffe97a';
  ctx.save(); ctx.translate(x + 192, y + 24); ctx.rotate(state.time * 1.6);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? 4 : 10, a = (i / 8) * Math.PI * 2;
    ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText(`${state.shardsCollected} / 24`, x + 208, y + 30);
  // Clock + weather + mode.
  const hours = Math.floor(state.dayT * 24);
  const mins = Math.floor((state.dayT * 24 - hours) * 60);
  const clock = `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  const modeLabel = state.mode === 'cart' ? 'Pony cart' : state.mode === 'boat' ? 'Sailboat' : 'On foot';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText(`${clock} · ${state.weather} · ${modeLabel}`, x + 286, y + 30);
  // Controls hint, bottom right.
  ctx.textAlign = 'right';
  ctx.font = '700 14px system-ui, sans-serif';
  const hint = 'WASD move · Shift sprint · E cart/boat/talk · M map · click waypoint · H help';
  const tw = ctx.measureText(hint).width;
  panel(ctx, w - tw - 42, h - 52, tw + 28, 36, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText(hint, w - 28, h - 29);
  ctx.textAlign = 'left';
}

export function drawPrompt(ctx, state, w, h) {
  if (!state.prompt) return;
  ctx.font = '800 17px system-ui, sans-serif';
  const tw = ctx.measureText(state.prompt).width;
  panel(ctx, (w - tw) / 2 - 18, h - 118, tw + 36, 40, 20);
  ctx.fillStyle = '#ffe9b8';
  ctx.textAlign = 'center';
  ctx.fillText(state.prompt, w / 2, h - 92);
  ctx.textAlign = 'left';
}

export function drawToast(ctx, state, w) {
  if (!state.toast || state.time > state.toast.until) return;
  ctx.font = '700 16px system-ui, sans-serif';
  const lines = wrapText(ctx, state.toast.text, 560);
  const tw = Math.max(...lines.map((l) => ctx.measureText(l).width));
  const x = (w - tw) / 2 - 20, y = 118;
  panel(ctx, x, y, tw + 40, 26 + lines.length * 22, 14);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  lines.forEach((line, i) => ctx.fillText(line, w / 2, y + 30 + i * 22));
  ctx.textAlign = 'left';
}

export function drawTitleScreen(ctx, state, w, h) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(16,26,52,0.55)');
  grad.addColorStop(0.55, 'rgba(16,26,52,0.18)');
  grad.addColorStop(1, 'rgba(16,26,52,0.66)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb84d';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText('· T H E   L A N T E R N   P O S T ·', w / 2, h * 0.20);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 84px Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 4;
  ctx.fillText('Emberwick Vale', w / 2, h * 0.20 + 82);
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText('An open-world courier adventure — five landmarks, one pony cart,', w / 2, h * 0.20 + 124);
  ctx.fillText('a sailboat, and every parcel in the vale to deliver.', w / 2, h * 0.20 + 152);
  const pulse = 0.75 + Math.sin(state.time * 3.4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to start your rounds', w / 2, h * 0.78);
  ctx.globalAlpha = 1;
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillText('WASD / arrows move · Shift sprint · E ride & talk · M map · mouse click pins a waypoint', w / 2, h * 0.78 + 36);
  ctx.textAlign = 'left';
}

export function drawHelpOverlay(ctx, state, w, h) {
  ctx.fillStyle = 'rgba(12,18,32,0.72)';
  ctx.fillRect(0, 0, w, h);
  const bw = 640, bh = 470, x = (w - bw) / 2, y = (h - bh) / 2;
  panel(ctx, x, y, bw, bh, 18);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd97a';
  ctx.font = '900 32px Georgia, serif';
  ctx.fillText('Courier’s Handbook', w / 2, y + 52);
  const rows = [
    ['Move', 'WASD or arrow keys'],
    ['Sprint', 'Hold Shift (drains stamina)'],
    ['Ride / talk / deliver', 'E near the pony cart, sailboat or a villager'],
    ['Drive & sail', 'W/S throttle · A/D steer · E step off'],
    ['World map', 'M — click the map to pin a waypoint'],
    ['Waypoint', 'Click anywhere in the world'],
    ['Zoom', 'Mouse wheel'],
    ['Pause · Mute · Restart', 'P · N · R'],
    ['Goal', 'Deliver all 5 parcels across the vale,'],
    ['', 'then hunt the 24 fallen star shards.'],
    ['Route craft', 'Roads and the bridge are fastest; forest,'],
    ['', 'desert and snow slow your feet. The river'],
    ['', 'is a highway if you take the boat.'],
  ];
  ctx.font = '600 17px system-ui, sans-serif';
  rows.forEach(([a, b], i) => {
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffb84d';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(a, x + 238, y + 96 + i * 27);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(b, x + 256, y + 96 + i * 27);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('Press H or Esc to return to the road', w / 2, y + bh - 22);
  ctx.textAlign = 'left';
}

export function drawPauseOverlay(ctx, w, h) {
  ctx.fillStyle = 'rgba(12,18,32,0.6)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 54px Georgia, serif';
  ctx.fillText('Paused', w / 2, h / 2 - 8);
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText('The lanterns wait. Press P to keep walking.', w / 2, h / 2 + 34);
  ctx.textAlign = 'left';
}

export function drawWinScreen(ctx, state, w, h) {
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(40,26,64,0.62)');
  grad.addColorStop(1, 'rgba(16,26,52,0.78)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // Confetti lanterns rising.
  for (let i = 0; i < 46; i++) {
    const cx = ((i * 173) % w) + Math.sin(state.time * 1.4 + i) * 18;
    const cy = h - ((state.time * 34 + i * 61) % (h + 80));
    ctx.fillStyle = ['#ffb84d', '#ff8fab', '#4dc3ff', '#ffe97a'][i % 4];
    ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.ellipse(cx, cy, 7, 9, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd97a';
  ctx.font = '900 62px Georgia, serif';
  ctx.fillText('Every Parcel Delivered!', w / 2, h * 0.34);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 21px system-ui, sans-serif';
  ctx.fillText(`The festival banner flies over Lantern Village. Star shards found: ${state.shardsCollected} / 24.`, w / 2, h * 0.34 + 46);
  ctx.fillText('The vale is yours to wander — or press R to run the rounds again.', w / 2, h * 0.34 + 78);
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText('Press ENTER to keep exploring', w / 2, h * 0.34 + 130);
  ctx.textAlign = 'left';
}
