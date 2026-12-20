// The flight model: throttle, pitch and bank with weight and drag, a
// stall that bites sooner with a full tank, scooping that drags the hull
// through Mirror Lake, drops that fall short or long with speed, smoke
// that hurts, and a landing you have to earn. Input arrives as
// { pitch, roll, throttleDelta, action } with each axis in -1..1.
import { PLANE, SCORE, WORLD } from './config.js';
import { angleDelta, clamp } from './random.js';
import { currentObjective, overLake, tendFires, windAt } from './world.js';

export const EVENT = {
  SCOOP_START: 1,
  SCOOP_FULL: 2,
  DROP: 4,
  FIRE_OUT: 8,
  LANDED: 16,
  CRASHED: 32,
  STALL: 64,
  HURT: 128,
};

function say(state, text, seconds = 3.5) {
  state.message = text;
  state.messageTime = seconds;
}

/** Advance the sortie one fixed step; returns an EVENT bitmask. */
export function stepFlight(state, input, dt) {
  const p = state.plane;
  let events = 0;
  if (state.finished) return events;
  state.time += dt;
  if (state.messageTime > 0) state.messageTime -= dt;

  // Stick easing: the aircraft answers, but with weight.
  p.pitch += (clamp(input.pitch, -1, 1) - p.pitch) * Math.min(1, dt * 3.2);
  p.roll += (clamp(input.roll, -1, 1) - p.roll) * Math.min(1, dt * 2.6);
  p.throttle = clamp(p.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  if (p.fuel <= 0) p.throttle = 0;

  const load = p.water / PLANE.tankCapacity; // 0..1, heavy when full
  const stallSpeed = PLANE.stallSpeed + load * 9;
  p.stalled = p.speed < stallSpeed && !p.landed;
  // Horn chirps twice a second while stalled, off the sortie clock so a
  // seeded flight (and every screenshot scene) stays reproducible.
  if (p.stalled && Math.floor(state.time * 2) !== Math.floor((state.time - dt) * 2)) {
    events |= EVENT.STALL;
  }

  // Speed: thrust against drag, gravity along the pitch, scoop drag.
  const thrust = p.throttle * 15;
  const drag = 0.0038 * p.speed * p.speed * (0.75 + load * 0.55);
  const gravity = -p.pitch * 11;
  p.speed = clamp(p.speed + (thrust - drag + gravity) * dt, PLANE.minSpeed * 0.55, PLANE.maxSpeed);

  // Turn: bank turns the nose, slower and wider when heavy or slow.
  const turnAuthority = clamp(p.speed / PLANE.cruiseSpeed, 0.45, 1.25) * (1 - load * 0.18);
  p.heading += p.roll * PLANE.turnRate * turnAuthority * dt;

  // Climb: pitch and power against the stall's dropped nose.
  const powerClimb = (p.throttle - 0.42) * 9;
  let vertical = p.pitch * PLANE.climbRate * clamp(p.speed / PLANE.cruiseSpeed, 0.4, 1.2) + powerClimb;
  if (p.stalled) vertical = Math.min(vertical, -13 - load * 5);
  if (p.fuel <= 0) vertical = Math.min(vertical, -4.5); // a glide, not a fall
  p.verticalSpeed = vertical;
  p.alt += vertical * dt;

  // Ground track plus the canyon's sideways shove.
  const wind = windAt(state);
  p.x += (Math.sin(p.heading) * p.speed + Math.cos(p.heading) * wind * 0.35) * dt;
  p.y += (Math.cos(p.heading) * p.speed - Math.sin(p.heading) * wind * 0.35) * dt;

  // Fuel burns with throttle; smoke and flame chew the hull.
  p.fuel = clamp(p.fuel - dt * (0.35 + p.throttle * 1.15), 0, PLANE.fuelCapacity);
  for (const fire of state.fires) {
    if (fire.out) continue;
    const d = Math.hypot(fire.x - p.x, fire.y - p.y);
    if (d < fire.radius * 1.5 && p.alt < 150) {
      p.hull = clamp(p.hull - dt * (26 - p.alt * 0.12), 0, PLANE.hullCapacity);
      events |= EVENT.HURT;
      if (state.messageTime <= 0) say(state, 'Smoke and flame — climb out of it!', 2);
    }
  }
  if (p.hull <= 0) return crash(state, events, 'The hull gave out over the fire line.');

  events |= handleAction(state, input, dt);
  tendFires(state, dt);
  for (const fire of state.fires) {
    if (fire.out && !fire.counted) {
      fire.counted = true;
      state.score += SCORE.perFire;
      events |= EVENT.FIRE_OUT;
      const left = state.fires.length - state.firesOut;
      say(state, left > 0 ? `Fire out! ${left} still burning.` : 'All fires out — land at Cinder Strip!');
    }
  }

  if (p.alt <= 0) events |= touchGround(state);
  return events;
}

/** Space held: scoop low over the lake, or drop over anything else. */
function handleAction(state, input, dt) {
  const p = state.plane;
  let events = 0;
  const wasScooping = p.scooping;
  p.scooping = false;
  p.dropping = false;
  if (!input.action) return events;

  if (overLake(p.x, p.y) && p.alt < 42 && p.water < PLANE.tankCapacity) {
    p.scooping = true;
    if (!wasScooping) {
      state.scoops += 1;
      events |= EVENT.SCOOP_START;
      say(state, 'Scooping — hold her steady on the step…', 2);
    }
    p.water = clamp(p.water + dt * 34, 0, PLANE.tankCapacity);
    p.speed = Math.max(p.speed - dt * 7.5, PLANE.stallSpeed + 4); // hull drag
    p.alt = Math.max(p.alt, 6);
    if (p.water >= PLANE.tankCapacity) {
      events |= EVENT.SCOOP_FULL;
      say(state, 'Tank full — climb out and turn for the smoke.');
    }
    return events;
  }

  if (p.water > 0 && p.alt > 26) {
    p.dropping = true;
    if (!state.dropInProgress) {
      state.dropInProgress = true;
      state.drops += 1;
      events |= EVENT.DROP;
    }
    const released = Math.min(p.water, dt * 46);
    p.water -= released;
    // Water lands ahead of the plane by fall time; lead the fire.
    const fallTime = Math.sqrt((2 * Math.max(p.alt, 1)) / 9.8);
    const lead = p.speed * fallTime * 0.82;
    const hitX = p.x + Math.sin(p.heading) * lead;
    const hitY = p.y + Math.cos(p.heading) * lead;
    let best = null;
    let bestDist = Infinity;
    for (const fire of state.fires) {
      if (fire.out) continue;
      const d = Math.hypot(fire.x - hitX, fire.y - hitY);
      if (d < bestDist) {
        bestDist = d;
        best = fire;
      }
    }
    if (best && bestDist < best.radius * 1.35) {
      const accuracy = clamp(1 - bestDist / (best.radius * 1.35), 0, 1);
      best.intensity -= released * (0.55 + accuracy * 0.75);
      state.dropHits += released * accuracy;
      state.score += Math.round(released * accuracy * SCORE.perAccuracy * 0.12);
    }
    if (p.water <= 0) state.dropInProgress = false;
  }
  return events;
}

/** Altitude reached zero: runway, lake skim, or the canyon floor. */
function touchGround(state) {
  const p = state.plane;
  const runway = WORLD.runway;
  const along = Math.abs(p.y - runway.y) < runway.length / 2;
  const across = Math.abs(p.x - runway.x) < runway.width / 2 + 14;
  const aligned = Math.abs(angleDelta(p.heading, runway.heading)) < 0.32 ||
    Math.abs(angleDelta(p.heading, runway.heading + Math.PI)) < 0.32;
  if (along && across && aligned && p.speed < 58 && p.verticalSpeed > -11) {
    p.alt = 0;
    p.landed = true;
    state.finished = true;
    const objective = currentObjective(state);
    state.won = objective.kind === 'runway';
    if (state.won) {
      state.score += SCORE.landingBonus + Math.round(p.hull * SCORE.hullBonus);
      const underPar = Math.max(0, state.mission.parSeconds - state.time);
      state.score += Math.round(underPar * SCORE.timeBonus);
      say(state, 'Touchdown at Cinder Strip. The canyon breathes again.', 8);
    } else {
      say(state, 'Down safe — but fires still burn out there.', 8);
    }
    return EVENT.LANDED;
  }
  if (overLake(p.x, p.y) && p.verticalSpeed > -9 && p.speed > PLANE.stallSpeed) {
    p.alt = 5; // a hard skim; the pontoons forgive once
    p.hull = clamp(p.hull - 6, 0, PLANE.hullCapacity);
    say(state, 'Pontoons slapped the lake — climb!', 2.5);
    return EVENT.HURT;
  }
  return crash(state, 0, p.speed >= 58 && along && across
    ? 'Too fast for the strip — she ran out of runway.'
    : 'She met the canyon floor. The fires win this one.');
}

function crash(state, events, text) {
  const p = state.plane;
  p.alt = Math.max(p.alt, 0);
  p.crashed = true;
  state.finished = true;
  state.won = false;
  say(state, text, 9);
  return events | EVENT.CRASHED;
}

/** Heading in compass degrees, 0 north, for the HUD. */
export function headingDegrees(plane) {
  const deg = (plane.heading * 180) / Math.PI;
  return ((deg % 360) + 360) % 360;
}
