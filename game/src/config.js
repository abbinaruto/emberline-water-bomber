// Emberline tuning: one place for the numbers the flight model, the world
// and the HUD all agree on. Distances are metres, speeds metres per second
// unless a name says knots or feet (the HUD speaks pilot).

export const VIEW = { width: 1280, height: 720, horizon: 318, focal: 760 };
export const STEP = 1 / 60;

export const PLANE = {
  cruiseSpeed: 62, // m/s, about 120 kt
  minSpeed: 24,
  maxSpeed: 96,
  stallSpeed: 33, // below this the wing quits, sooner with a full tank
  turnRate: 0.62, // rad/s at full bank
  climbRate: 17, // m/s at full pitch and cruise power
  tankCapacity: 100, // water units; a full tank is heavy and draggy
  fuelCapacity: 100,
  hullCapacity: 100,
};

export const WORLD = {
  lake: { x: -620, y: 520, rx: 430, ry: 300 },
  runway: { x: 0, y: -1500, heading: 0, length: 620, width: 64 },
  cell: 110, // terrain feature grid, metres
  viewDistance: 2600,
};

// Three sorties, each a different decision: learn the scoop-and-drop loop,
// then canyon wind, then a dusk ember storm with fires that spread.
export const MISSIONS = [
  {
    name: 'Sortie 1 · First Smoke',
    brief: 'Scoop from Mirror Lake, douse 3 fires, land back at Cinder Strip.',
    fires: 3,
    wind: 0,
    spread: 0,
    dusk: 0.25,
    parSeconds: 240,
  },
  {
    name: 'Sortie 2 · Canyon Wind',
    brief: 'Gusts funnel down the canyon. Douse 5 fires and mind the smoke.',
    fires: 5,
    wind: 7,
    spread: 0.004,
    dusk: 0.55,
    parSeconds: 360,
  },
  {
    name: 'Sortie 3 · Ember Storm',
    brief: 'Dusk, spreading fires, thin fuel. Douse 7 fires and bring her home.',
    fires: 7,
    wind: 10,
    spread: 0.009,
    dusk: 0.9,
    parSeconds: 480,
  },
];

export const SCORE = {
  perFire: 400,
  perAccuracy: 6, // per percent of a drop that lands on flame
  landingBonus: 600,
  hullBonus: 4, // per hull point left at touchdown
  timeBonus: 2, // per second under par
};
