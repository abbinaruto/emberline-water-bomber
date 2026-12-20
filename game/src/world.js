// Cinder Canyon: Mirror Lake to the north-west, Cinder Strip runway to
// the south, pine benches and red-rock walls between. Fires are placed by
// the mission seed on the benches; terrain features grow from a hash so
// the canyon is the same every flight and costs no memory.
import { MISSIONS, PLANE, WORLD } from './config.js';
import { cellHash, clamp, makeRng } from './random.js';

/** A fresh sortie: plane on final northbound, fires lit, tanks as briefed. */
export function createSortie(missionIndex, seed) {
  const mission = MISSIONS[missionIndex];
  const rng = makeRng(seed * 7919 + missionIndex * 104729 + 17);
  const fires = [];
  let guard = 0;
  while (fires.length < mission.fires && guard < 400) {
    guard += 1;
    const angle = rng() * Math.PI * 2;
    const radius = 700 + rng() * 1500;
    const x = Math.sin(angle) * radius + (rng() - 0.5) * 300;
    const y = Math.cos(angle) * radius * 0.8 + 500;
    if (overLake(x, y, 1.25)) continue;
    if (Math.hypot(x - WORLD.runway.x, y - WORLD.runway.y) < 650) continue;
    if (fires.some((f) => Math.hypot(f.x - x, f.y - y) < 520)) continue;
    fires.push({
      x,
      y,
      intensity: 62 + rng() * 38, // 0..100; a full tank kills about two
      radius: 95 + rng() * 45,
      seed: Math.floor(rng() * 1e9),
      out: false,
    });
  }
  return {
    missionIndex,
    mission,
    seed,
    time: 0,
    plane: {
      x: 0,
      y: -2350,
      alt: 210,
      heading: 0, // radians, 0 = north (+y), clockwise
      speed: PLANE.cruiseSpeed,
      throttle: 0.72,
      pitch: 0, // -1 dive .. 1 climb, eased toward the stick
      roll: 0, // -1 left bank .. 1 right bank, eased
      verticalSpeed: 0,
      water: 0,
      fuel: missionIndex === 2 ? 78 : PLANE.fuelCapacity,
      hull: PLANE.hullCapacity,
      landed: false,
      crashed: false,
      stalled: false,
      scooping: false,
      dropping: false,
    },
    fires,
    firesOut: 0,
    drops: 0,
    dropHits: 0,
    scoops: 0,
    score: 0,
    message: mission.brief,
    messageTime: 6,
    finished: false,
    won: false,
    windPhase: rng() * Math.PI * 2,
  };
}

export function overLake(x, y, grow = 1) {
  const dx = (x - WORLD.lake.x) / (WORLD.lake.rx * grow);
  const dy = (y - WORLD.lake.y) / (WORLD.lake.ry * grow);
  return dx * dx + dy * dy < 1;
}

/** Distance to the nearest lit fire, or Infinity when all are out. */
export function nearestFire(state) {
  const p = state.plane;
  let best = null;
  let bestDist = Infinity;
  for (const fire of state.fires) {
    if (fire.out) continue;
    const d = Math.hypot(fire.x - p.x, fire.y - p.y);
    if (d < bestDist) {
      bestDist = d;
      best = fire;
    }
  }
  return { fire: best, distance: bestDist };
}

/** What the pilot should chase next: water, flame, or the runway home. */
export function currentObjective(state) {
  const p = state.plane;
  if (state.firesOut >= state.fires.length) {
    return { kind: 'runway', x: WORLD.runway.x, y: WORLD.runway.y, label: 'LAND · CINDER STRIP' };
  }
  if (p.water < 18) {
    return { kind: 'lake', x: WORLD.lake.x, y: WORLD.lake.y, label: 'SCOOP · MIRROR LAKE' };
  }
  const { fire } = nearestFire(state);
  return { kind: 'fire', x: fire.x, y: fire.y, label: 'DOUSE THE FIRE' };
}

/**
 * Terrain features near a point, far cell ring included: pines, red rocks,
 * scrub and the odd lookout cabin, each with a ground position and size.
 * The lake and runway stay clear.
 */
export function terrainFeatures(cx, cy, radius) {
  const features = [];
  const cell = WORLD.cell;
  const x0 = Math.floor((cx - radius) / cell);
  const x1 = Math.floor((cx + radius) / cell);
  const y0 = Math.floor((cy - radius) / cell);
  const y1 = Math.floor((cy + radius) / cell);
  for (let gx = x0; gx <= x1; gx += 1) {
    for (let gy = y0; gy <= y1; gy += 1) {
      const roll = cellHash(gx, gy, 1);
      if (roll > 0.46) continue;
      const x = (gx + 0.15 + cellHash(gx, gy, 2) * 0.7) * cell;
      const y = (gy + 0.15 + cellHash(gx, gy, 3) * 0.7) * cell;
      if (overLake(x, y, 1.08)) continue;
      if (Math.abs(x - WORLD.runway.x) < 130 && Math.abs(y - WORLD.runway.y) < 430) continue;
      const kind = roll < 0.26 ? 'pine' : roll < 0.38 ? 'rock' : roll < 0.45 ? 'scrub' : 'cabin';
      features.push({
        kind,
        x,
        y,
        size: 14 + cellHash(gx, gy, 4) * 26,
        shade: cellHash(gx, gy, 5),
      });
    }
  }
  return features;
}

/** Gusting crosswind for the sortie, metres per second sideways. */
export function windAt(state) {
  const base = state.mission.wind;
  if (!base) return 0;
  const t = state.time;
  return base * (0.55 * Math.sin(t * 0.23 + state.windPhase) + 0.45 * Math.sin(t * 0.71));
}

/** Fire growth and smoke damage bookkeeping, once per step. */
export function tendFires(state, dt) {
  const spread = state.mission.spread;
  for (const fire of state.fires) {
    if (fire.out) continue;
    if (spread) fire.intensity = clamp(fire.intensity + spread * dt * 60 * 0.16, 0, 100);
    if (fire.intensity <= 0) {
      fire.out = true;
      state.firesOut += 1;
    }
  }
}
