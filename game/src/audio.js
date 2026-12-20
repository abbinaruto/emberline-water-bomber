// Procedural sound, no audio files: a radial-engine hum that follows the
// throttle, water noise for scoop and drop, a fire-out chime and a stall
// horn. Everything starts on the first user gesture; M mutes.

let ctx = null;
let engineOsc = null;
let engineGain = null;
let noiseGain = null;
let muted = false;

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
  engineOsc.start();

  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = 'bandpass';
  noiseFilter.frequency.value = 900;
  noiseGain = ctx.createGain();
  noiseGain.gain.value = 0;
  noise.connect(noiseFilter).connect(noiseGain).connect(ctx.destination);
  noise.start();
  return ctx;
}

export function unlockAudio() {
  const c = ensureContext();
  if (c && c.state === 'suspended') c.resume();
}

export function toggleMute() {
  muted = !muted;
  if (muted && engineGain) engineGain.gain.value = 0;
  if (muted && noiseGain) noiseGain.gain.value = 0;
  return muted;
}

/** Called each frame with the plane so the hum tracks the flight. */
export function updateAudio(plane, flying) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const rpm = flying ? 52 + plane.throttle * 68 + plane.speed * 0.35 : 0;
  engineOsc.frequency.setTargetAtTime(Math.max(rpm, 1), t, 0.08);
  engineGain.gain.setTargetAtTime(flying ? 0.035 + plane.throttle * 0.05 : 0, t, 0.1);
  const water = plane.scooping || plane.dropping ? 0.16 : 0;
  noiseGain.gain.setTargetAtTime(water, t, 0.06);
}

function blip(freq, seconds, type = 'sine', gain = 0.12, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(g).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.02);
}

export function playFireOut() {
  blip(660, 0.18);
  blip(880, 0.24, 'sine', 0.12, 0.12);
  blip(1320, 0.3, 'sine', 0.08, 0.24);
}

export function playStallHorn() {
  blip(196, 0.22, 'square', 0.05);
}

export function playThud() {
  blip(58, 0.5, 'sine', 0.3);
  blip(41, 0.7, 'triangle', 0.25, 0.05);
}

export function playClick() {
  blip(520, 0.07, 'triangle', 0.08);
}
