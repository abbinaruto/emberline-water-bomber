// Screenshot scenes behind ?shot=drop|scoop|canyon|end|title. Each one
// places the real sortie and then plays the real flight model forward
// with a fixed stick, so the frame is what the game really looks like —
// spray, smoke, gauges and all — and the same seed gives the same frame.
import { STEP, WORLD } from './config.js';
import { stepFlight } from './flight.js';
import { SCREEN } from './hud.js';
import { createSortie } from './world.js';

const LEVEL = { pitch: 0, roll: 0, throttleDelta: 0, action: false };

function fly(state, stick, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) stepFlight(state, stick, STEP);
}

/** Cover: mid-drop over a burning bench, ring and smoke ahead. */
function stageDrop(seed) {
  const state = createSortie(0, seed);
  const fire = state.fires[0];
  const p = state.plane;
  state.time = 74;
  p.x = fire.x - 40;
  p.y = fire.y - 1080;
  p.alt = 118;
  p.heading = 0.07;
  p.speed = 57;
  p.throttle = 0.68;
  p.water = 86;
  state.scoops = 1;
  state.message = 'Water away — lead the flame, not the smoke.';
  state.messageTime = 9;
  fly(state, { ...LEVEL, pitch: -0.08, action: true }, 0.85);
  return { state, screen: SCREEN.PLAY, selected: 0 };
}

/** Low on the step at Mirror Lake, tank filling, rooster tail flying. */
function stageScoop(seed) {
  const state = createSortie(0, seed);
  const p = state.plane;
  state.time = 38;
  p.x = WORLD.lake.x - 60;
  p.y = WORLD.lake.y - 210;
  p.alt = 17;
  p.heading = 0.12;
  p.speed = 49;
  p.throttle = 0.82;
  p.water = 38;
  state.message = 'Scooping — hold her steady on the step…';
  state.messageTime = 9;
  fly(state, { ...LEVEL, pitch: 0.05, action: true }, 0.7);
  return { state, screen: SCREEN.PLAY, selected: 0 };
}

/** Sortie 2 at dusk: banked hard in canyon wind, next fire in the ring. */
function stageCanyon(seed) {
  const state = createSortie(1, seed);
  const fire = state.fires[1] ?? state.fires[0];
  const p = state.plane;
  p.x = fire.x - 640;
  p.y = fire.y - 1240;
  p.alt = 172;
  p.heading = Math.atan2(fire.x - p.x, fire.y - p.y) - 0.3;
  p.speed = 71;
  p.throttle = 0.78;
  p.water = 100;
  p.fuel = 64;
  state.firesOut = 2;
  state.fires[0].out = true;
  state.fires[0].counted = true;
  if (state.fires[2]) {
    state.fires[2].out = true;
    state.fires[2].counted = true;
  }
  state.score = 1240;
  state.time = 168;
  state.message = 'Canyon wind — crab into the gust, then drop.';
  state.messageTime = 9;
  fly(state, { ...LEVEL, pitch: 0.14, roll: 0.52 }, 1.1);
  return { state, screen: SCREEN.PLAY, selected: 1 };
}

/** Debrief on Cinder Strip: every fire out, hull and score accounted. */
function stageEnd(seed) {
  const state = createSortie(0, seed);
  const p = state.plane;
  p.x = WORLD.runway.x;
  p.y = WORLD.runway.y - 60;
  p.alt = 0;
  p.heading = 0;
  p.speed = 0;
  p.throttle = 0;
  p.water = 0;
  p.fuel = 41;
  p.hull = 86;
  p.landed = true;
  for (const fire of state.fires) {
    fire.out = true;
    fire.counted = true;
    fire.intensity = 0;
  }
  state.firesOut = state.fires.length;
  state.scoops = 3;
  state.drops = 3;
  state.dropHits = 118;
  state.time = 196;
  state.score = 2845;
  state.finished = true;
  state.won = true;
  state.message = 'Touchdown at Cinder Strip. The canyon breathes again.';
  state.messageTime = 9;
  return { state, screen: SCREEN.END, selected: 0 };
}

function stageTitle(seed) {
  const state = createSortie(0, seed);
  const p = state.plane;
  p.y = -900;
  p.alt = 240;
  p.water = 100;
  fly(state, { ...LEVEL, pitch: 0.1, roll: -0.35 }, 1.2);
  return { state, screen: SCREEN.TITLE, selected: 0 };
}

/** Set up the named scene; unknown names fall back to the title. */
export function stageShot(name, seed) {
  if (name === 'drop') return stageDrop(seed);
  if (name === 'scoop') return stageScoop(seed);
  if (name === 'canyon') return stageCanyon(seed);
  if (name === 'end') return stageEnd(seed);
  return stageTitle(seed);
}
