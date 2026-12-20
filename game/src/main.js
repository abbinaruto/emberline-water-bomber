// Emberline entry: canvas sizing, the fixed-step loop, screen flow
// (title, help, pause, debrief), and wiring input, audio and events.
// Screenshot scenes (?shot=drop|scoop|canyon|end|title&seed=N) freeze a
// staged sortie so the hand-in pictures are real frames of this code.
import { STEP, VIEW } from './config.js';
import { EVENT, stepFlight } from './flight.js';
import { SCREEN, drawEnd, drawHelp, drawHud, drawPause, drawTitle } from './hud.js';
import { bindInput, readStick } from './input.js';
import { drawScene } from './render.js';
import { stageShot } from './shots.js';
import {
  playClick,
  playFireOut,
  playStallHorn,
  playThud,
  toggleMute,
  unlockAudio,
  updateAudio,
} from './audio.js';
import { createSortie } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 7;
const shot = params.get('shot');

let state;
let screen;
let selected = 0;
let best = 0;
let sortieSeed = seed;

if (shot) {
  const staged = stageShot(shot, seed);
  state = staged.state;
  screen = staged.screen;
  selected = staged.selected;
  best = state.score;
} else {
  state = createSortie(0, sortieSeed);
  screen = SCREEN.TITLE;
}

function startSortie(missionIndex) {
  sortieSeed += 1;
  state = createSortie(missionIndex, sortieSeed);
  selected = missionIndex;
  screen = SCREEN.PLAY;
  status.textContent = `${state.mission.name}. ${state.mission.brief}`;
  playClick();
}

function handleKey(key) {
  unlockAudio();
  if (shot) return;
  if (screen === SCREEN.TITLE) {
    if (key === '1' || key === '2' || key === '3') {
      selected = Number(key) - 1;
      state = createSortie(selected, sortieSeed);
      playClick();
    } else if (key === 'enter' || key === ' ') {
      startSortie(selected);
    } else if (key === 'h') {
      screen = SCREEN.HELP;
    }
    return;
  }
  if (screen === SCREEN.HELP) {
    if (key === 'h' || key === 'enter' || key === 'escape') screen = state.finished ? SCREEN.END : SCREEN.TITLE;
    return;
  }
  if (key === 'm') {
    toggleMute();
    return;
  }
  if (screen === SCREEN.PLAY) {
    if (key === 'p') screen = SCREEN.PAUSE;
    else if (key === 'h') screen = SCREEN.HELP;
    else if (key === 't') startSortie(state.missionIndex);
    else if (key === 'escape') screen = SCREEN.TITLE;
    return;
  }
  if (screen === SCREEN.PAUSE) {
    if (key === 'p' || key === 'enter') screen = SCREEN.PLAY;
    else if (key === 't') startSortie(state.missionIndex);
    else if (key === 'h') screen = SCREEN.HELP;
    else if (key === 'escape') screen = SCREEN.TITLE;
    return;
  }
  if (screen === SCREEN.END) {
    if (key === 'enter') {
      const next = state.won ? Math.min(state.missionIndex + 1, 2) : state.missionIndex;
      startSortie(next);
    } else if (key === 't') {
      startSortie(state.missionIndex);
    } else if (key === 'escape') {
      screen = SCREEN.TITLE;
    }
  }
}
bindInput(canvas, handleKey);

function announceEvents(events) {
  if (events & EVENT.FIRE_OUT) {
    playFireOut();
    status.textContent = state.message;
  }
  if (events & EVENT.STALL) playStallHorn();
  if (events & (EVENT.LANDED | EVENT.CRASHED)) {
    playThud();
    best = Math.max(best, state.score);
    screen = SCREEN.END;
    status.textContent = state.message;
  }
}

let accumulator = 0;
let lastTime = performance.now();
function frame(now) {
  const elapsed = Math.min((now - lastTime) / 1000, 0.25);
  lastTime = now;
  if (!shot && screen === SCREEN.PLAY) {
    accumulator += elapsed;
    const stick = readStick();
    while (accumulator >= STEP) {
      const events = stepFlight(state, stick, STEP);
      announceEvents(events);
      accumulator -= STEP;
      if (screen !== SCREEN.PLAY) break;
    }
  }
  drawScene(ctx, state, screen === SCREEN.PLAY || screen === SCREEN.PAUSE);
  drawHud(ctx, state, screen);
  if (screen === SCREEN.TITLE) drawTitle(ctx, state, selected);
  else if (screen === SCREEN.HELP) drawHelp(ctx);
  else if (screen === SCREEN.PAUSE) drawPause(ctx);
  else if (screen === SCREEN.END) drawEnd(ctx, state, best);
  updateAudio(state.plane, screen === SCREEN.PLAY && !shot);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
