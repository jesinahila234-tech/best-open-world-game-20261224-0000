// audio.js — all sound is synthesized with WebAudio: a wandering
// pentatonic music loop, wind/water ambience and small courier SFX.
let ctx = null;
let master = null;
let musicTimer = null;
let step = 0;
export let muted = false;

const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
const MELODY = [0, 2, 4, 5, 4, 2, 1, 2, 0, 2, 4, 7, 5, 4, 2, 1];

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { return; }
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startAmbience();
  musicTimer = setInterval(playStep, 430);
}

function tone(freq, dur, type = 'sine', vol = 0.16, when = 0, slideTo = null) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(master);
  osc.start(t); osc.stop(t + dur + 0.05);
}

function playStep() {
  if (!ctx || muted) return;
  const note = MELODY[step % MELODY.length];
  tone(SCALE[note], 0.9, 'triangle', 0.11);
  if (step % 4 === 0) tone(SCALE[note] / 2, 1.7, 'sine', 0.09);
  if (step % 8 === 6) tone(SCALE[(note + 2) % SCALE.length] * 2, 0.5, 'sine', 0.035);
  step += 1;
}

function startAmbience() {
  // Filtered noise as soft wind over the vale.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 420;
  const gain = ctx.createGain(); gain.gain.value = 0.05;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(gain.gain);
  src.connect(filter).connect(gain).connect(master);
  src.start(); lfo.start();
}

export function sfx(name) {
  if (!ctx || muted) return;
  if (name === 'pickup') { tone(659.25, 0.25, 'triangle', 0.16); tone(987.77, 0.4, 'triangle', 0.14, 0.09); }
  else if (name === 'deliver') { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.55, 'triangle', 0.15, i * 0.1)); }
  else if (name === 'shard') { tone(1318.5, 0.35, 'sine', 0.14); tone(1760, 0.5, 'sine', 0.1, 0.07); }
  else if (name === 'mount') { tone(392, 0.2, 'square', 0.05); tone(587.33, 0.3, 'square', 0.05, 0.08); }
  else if (name === 'talk') { tone(880, 0.12, 'sine', 0.08); tone(1174.66, 0.18, 'sine', 0.07, 0.07); }
  else if (name === 'win') { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, 0.9, 'triangle', 0.16, i * 0.14)); }
  else if (name === 'click') tone(740, 0.08, 'sine', 0.06);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
