// Instruments and screens: compass tape, big ALT / SPD / HDG readouts,
// lit round gauges (airspeed, artificial horizon, altimeter), fuel /
// water / hull / throttle bars, a canyon map, warnings, and the title,
// help, pause and debrief panels. Drawn unrotated over the chase view.
import { MISSIONS, PLANE, VIEW, WORLD } from './config.js';
import { headingDegrees } from './flight.js';
import { clamp } from './random.js';
import { currentObjective } from './world.js';

export const SCREEN = { TITLE: 'title', PLAY: 'play', HELP: 'help', PAUSE: 'pause', END: 'end' };

const INK = '#f6efdd';
const AMBER = '#ffb03a';
const PANEL = 'rgba(16,20,30,0.72)';

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(255,200,130,0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, value, x, y, size = 16, colour = INK, align = 'left', weight = 600) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(value, x, y);
}

function compassTape(ctx, state) {
  const heading = headingDegrees(state.plane);
  const cx = VIEW.width / 2 + 96;
  panel(ctx, cx - 205, 14, 410, 46, 10);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - 205, 14, 410, 46, 10);
  ctx.clip();
  const pxPerDeg = 4.2;
  for (let deg = Math.floor((heading - 58) / 5) * 5; deg <= heading + 58; deg += 5) {
    const wrapped = ((deg % 360) + 360) % 360;
    const x = cx + (deg - heading) * pxPerDeg;
    const major = wrapped % 30 === 0;
    ctx.strokeStyle = major ? INK : 'rgba(246,239,221,0.45)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, 44);
    ctx.lineTo(x, major ? 30 : 37);
    ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[wrapped] ?? String(wrapped / 10).padStart(2, '0');
      text(ctx, label, x, 27, label.length === 1 ? 17 : 13, label.length === 1 ? AMBER : INK, 'center', 800);
    }
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(cx - 8, 60);
  ctx.lineTo(cx + 8, 60);
  ctx.lineTo(cx, 48);
  ctx.closePath();
  ctx.fill();
}

function bigReadouts(ctx, state) {
  const p = state.plane;
  const altFt = Math.round(p.alt * 3.281);
  const spdKt = Math.round(p.speed * 1.944);
  const hdg = String(Math.round(headingDegrees(p)) % 360).padStart(3, '0');
  const items = [
    ['ALT', `${altFt.toLocaleString('en-US')} ft`],
    ['SPD', `${spdKt} kt`],
    ['HDG', `${hdg}°`],
  ];
  items.forEach(([label, value], i) => {
    const x = 22 + i * 158;
    panel(ctx, x, 14, 146, 58, 10);
    text(ctx, label, x + 14, 36, 13, AMBER, 'left', 800);
    text(ctx, value, x + 14, 62, 23, INK, 'left', 800);
  });
}

function bar(ctx, x, y, w, label, fraction, colour, valueText) {
  text(ctx, label, x, y + 4, 13, AMBER, 'left', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(x + 62, y - 9, w, 15, 7);
  ctx.fill();
  ctx.fillStyle = colour;
  if (fraction > 0.01) {
    ctx.beginPath();
    ctx.roundRect(x + 62, y - 9, Math.max(10, w * clamp(fraction, 0, 1)), 15, 7);
    ctx.fill();
  }
  text(ctx, valueText, x + 72 + w, y + 4, 14, INK, 'left', 700);
}

function statusBars(ctx, state) {
  const p = state.plane;
  panel(ctx, 22, VIEW.height - 148, 330, 126, 12);
  bar(ctx, 40, VIEW.height - 118, 150, 'THR', p.throttle, '#ffd23e', `${Math.round(p.throttle * 100)}%`);
  bar(ctx, 40, VIEW.height - 88, 150, 'FUEL', p.fuel / PLANE.fuelCapacity, p.fuel < 22 ? '#ff5a4a' : '#e8a33d', `${Math.round(p.fuel)}`);
  bar(ctx, 40, VIEW.height - 58, 150, 'WATER', p.water / PLANE.tankCapacity, '#4fc3e8', `${Math.round(p.water)}`);
  bar(ctx, 40, VIEW.height - 28, 150, 'HULL', p.hull / PLANE.hullCapacity, p.hull < 35 ? '#ff5a4a' : '#9fe870', `${Math.round(p.hull)}`);
}

function gauge(ctx, cx, cy, radius, label) {
  const grad = ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.3, 4, cx, cy, radius);
  grad.addColorStop(0, '#2c3648');
  grad.addColorStop(1, '#121826');
  ctx.fillStyle = grad;
  ctx.strokeStyle = 'rgba(255,200,130,0.65)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  text(ctx, label, cx, cy + radius - 9, 11, AMBER, 'center', 800);
}

function needle(ctx, cx, cy, radius, angle, colour = '#ffd23e') {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(angle) * radius * 0.18, cy - Math.sin(angle) * radius * 0.18);
  ctx.lineTo(cx + Math.cos(angle) * radius * 0.78, cy + Math.sin(angle) * radius * 0.78);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
}

function roundGauges(ctx, state) {
  const p = state.plane;
  const cy = VIEW.height - 86;
  // Airspeed with the stall arc painted red.
  const ax = VIEW.width - 330;
  gauge(ctx, ax, cy, 64, 'KNOTS');
  for (let kt = 0; kt <= 180; kt += 20) {
    const a = Math.PI * 0.75 + (kt / 180) * Math.PI * 1.5;
    const x1 = ax + Math.cos(a) * 50;
    const y1 = cy + Math.sin(a) * 50;
    ctx.strokeStyle = kt < 70 ? '#ff5a4a' : INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(ax + Math.cos(a) * 58, cy + Math.sin(a) * 58);
    ctx.stroke();
    if (kt % 40 === 0) text(ctx, String(kt), ax + Math.cos(a) * 38, cy + Math.sin(a) * 38 + 4, 11, INK, 'center', 700);
  }
  needle(ctx, ax, cy, 64, Math.PI * 0.75 + clamp((p.speed * 1.944) / 180, 0, 1) * Math.PI * 1.5);

  // Artificial horizon: sky, ground, fixed wings.
  const hx = VIEW.width - 196;
  gauge(ctx, hx, cy, 64, 'HORIZON');
  ctx.save();
  ctx.beginPath();
  ctx.arc(hx, cy, 58, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(hx, cy + p.pitch * 26);
  ctx.rotate(-p.roll * 0.62);
  ctx.fillStyle = '#3f7fb5';
  ctx.fillRect(-90, -90, 180, 90);
  ctx.fillStyle = '#8a5a38';
  ctx.fillRect(-90, 0, 180, 90);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-90, 0);
  ctx.lineTo(90, 0);
  ctx.stroke();
  ctx.restore();
  text(ctx, 'HORIZON', hx, cy + 55, 11, AMBER, 'center', 800);
  ctx.strokeStyle = '#ffd23e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hx - 34, cy);
  ctx.lineTo(hx - 10, cy);
  ctx.lineTo(hx, cy + 8);
  ctx.lineTo(hx + 10, cy);
  ctx.lineTo(hx + 34, cy);
  ctx.stroke();

  // Altimeter, hundreds needle over a thousands drum.
  const lx = VIEW.width - 62;
  gauge(ctx, lx, cy, 64, 'ALT FT');
  const altFt = p.alt * 3.281;
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    text(ctx, String(i), lx + Math.cos(a) * 44, cy + Math.sin(a) * 44 + 4, 12, INK, 'center', 700);
  }
  needle(ctx, lx, cy, 64, -Math.PI / 2 + ((altFt % 1000) / 1000) * Math.PI * 2);
  text(ctx, `${Math.floor(altFt / 1000)}k`, lx, cy + 26, 13, AMBER, 'center', 800);
}

function canyonMap(ctx, state) {
  const x = VIEW.width - 216;
  const y = 14;
  const w = 194;
  const h = 158;
  panel(ctx, x, y, w, h, 12);
  text(ctx, 'CANYON MAP', x + 14, y + 24, 12, AMBER, 'left', 800);
  const toMap = (wx, wy) => [
    x + w / 2 + wx * 0.032,
    y + h / 2 + 8 - wy * 0.032,
  ];
  const [lakeX, lakeY] = toMap(WORLD.lake.x, WORLD.lake.y);
  ctx.fillStyle = '#3f8fb5';
  ctx.beginPath();
  ctx.ellipse(lakeX, lakeY, WORLD.lake.rx * 0.032, WORLD.lake.ry * 0.032, 0, 0, Math.PI * 2);
  ctx.fill();
  const [rwX, rwY] = toMap(WORLD.runway.x, WORLD.runway.y);
  ctx.fillStyle = '#e8e2d4';
  ctx.fillRect(rwX - 2.5, rwY - 11, 5, 22);
  for (const fire of state.fires) {
    const [rawX, rawY] = toMap(fire.x, fire.y);
    const fx = clamp(rawX, x + 10, x + w - 10);
    const fy = clamp(rawY, y + 36, y + h - 10);
    ctx.fillStyle = fire.out ? 'rgba(160,160,160,0.6)' : '#ff7a26';
    ctx.beginPath();
    ctx.arc(fx, fy, fire.out ? 3 : 5.5, 0, Math.PI * 2);
    ctx.fill();
    if (!fire.out) {
      ctx.strokeStyle = 'rgba(255,176,58,0.7)';
      ctx.beginPath();
      ctx.arc(fx, fy, 9 + Math.sin(state.time * 4) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  const [px, py] = toMap(state.plane.x, state.plane.y);
  ctx.save();
  ctx.translate(clamp(px, x + 8, x + w - 8), clamp(py, y + 32, y + h - 8));
  ctx.rotate(state.plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6, 7);
  ctx.lineTo(0, 3);
  ctx.lineTo(-6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  text(ctx, 'N ↑', x + w - 34, y + 24, 12, INK, 'left', 800);
}

function missionLine(ctx, state, screen) {
  const objective = currentObjective(state);
  const minutes = Math.floor(state.time / 60);
  const seconds = String(Math.floor(state.time % 60)).padStart(2, '0');
  panel(ctx, 22, 86, 470, 64, 10);
  text(ctx, state.mission.name.toUpperCase(), 38, 112, 15, AMBER, 'left', 800);
  text(
    ctx,
    `Fires out ${state.firesOut}/${state.fires.length} · Score ${state.score} · ${minutes}:${seconds} · V/S ${state.plane.verticalSpeed >= 0 ? '+' : ''}${Math.round(state.plane.verticalSpeed * 196.85)} fpm`,
    38,
    136,
    16,
    INK,
    'left',
    700,
  );
  const p = state.plane;
  const hint = objective.kind === 'lake'
    ? 'Skim Mirror Lake low and hold SPACE to scoop'
    : objective.kind === 'fire'
      ? 'Lead the fire, hold SPACE to drop — low and slow hits hardest'
      : 'Line up on the strip, slow below 113 kt, flare and land';
  if (screen === SCREEN.PLAY && state.messageTime > 0 && state.message) {
    panel(ctx, VIEW.width / 2 - 360, VIEW.height - 196, 720, 42, 10);
    text(ctx, state.message, VIEW.width / 2, VIEW.height - 169, 18, INK, 'center', 700);
  } else if (screen === SCREEN.PLAY && !state.finished) {
    text(ctx, hint, VIEW.width / 2, VIEW.height - 168, 15, 'rgba(246,239,221,0.85)', 'center', 600);
  }
  if (screen === SCREEN.PLAY && p.stalled && !state.finished) {
    const flash = Math.floor(state.time * 3) % 2 === 0;
    if (flash) {
      panel(ctx, VIEW.width / 2 - 130, 84, 260, 44, 10);
      text(ctx, '⚠ STALL — NOSE DOWN, POWER UP', VIEW.width / 2, 113, 17, '#ff6a55', 'center', 800);
    }
  } else if (screen === SCREEN.PLAY && p.fuel < 18 && !state.finished) {
    panel(ctx, VIEW.width / 2 - 130, 84, 260, 44, 10);
    text(ctx, '⚠ FUEL LOW — HEAD HOME', VIEW.width / 2, 113, 17, AMBER, 'center', 800);
  }
}

/** All instruments over the flying view. */
export function drawHud(ctx, state, screen = SCREEN.PLAY) {
  bigReadouts(ctx, state);
  compassTape(ctx, state);
  canyonMap(ctx, state);
  missionLine(ctx, state, screen);
  statusBars(ctx, state);
  roundGauges(ctx, state);
}

function centrePanel(ctx, w, h) {
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  ctx.fillStyle = 'rgba(8,10,18,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, x, y, w, h, 18);
  return { x, y, w, h };
}

export function drawTitle(ctx, state, selected) {
  const { x, y, w } = centrePanel(ctx, 760, 520);
  text(ctx, 'EMBERLINE', VIEW.width / 2, y + 78, 64, '#ffd23e', 'center', 900);
  text(ctx, 'Water bomber over Cinder Canyon', VIEW.width / 2, y + 114, 21, INK, 'center', 600);
  text(ctx, 'Scoop from Mirror Lake · douse the fires · land her home', VIEW.width / 2, y + 142, 16, 'rgba(246,239,221,0.8)', 'center', 600);
  MISSIONS.forEach((mission, i) => {
    const rowY = y + 176 + i * 74;
    ctx.fillStyle = i === selected ? 'rgba(255,176,58,0.22)' : 'rgba(255,255,255,0.06)';
    ctx.strokeStyle = i === selected ? AMBER : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.roundRect(x + 60, rowY, w - 120, 62, 12);
    ctx.fill();
    ctx.stroke();
    text(ctx, `${i + 1} · ${mission.name}`, x + 86, rowY + 27, 19, i === selected ? '#ffd23e' : INK, 'left', 800);
    text(ctx, mission.brief, x + 86, rowY + 50, 14.5, 'rgba(246,239,221,0.85)', 'left', 600);
  });
  text(ctx, 'Press 1–3 to pick a sortie, ENTER to fly', VIEW.width / 2, y + 438, 18, INK, 'center', 800);
  text(ctx, 'W/S pitch · A/D bank · R/F throttle · SPACE scoop & drop · mouse steers', VIEW.width / 2, y + 468, 15, 'rgba(246,239,221,0.8)', 'center', 600);
  text(ctx, 'H help · P pause · M mute · best score this visit counts', VIEW.width / 2, y + 492, 14, 'rgba(246,239,221,0.65)', 'center', 600);
  void state;
}

export function drawHelp(ctx) {
  const { x, y } = centrePanel(ctx, 720, 500);
  text(ctx, 'HOW TO FLY HER', VIEW.width / 2, y + 58, 34, '#ffd23e', 'center', 900);
  const lines = [
    ['W / ↑', 'climb — S / ↓ dives. Watch the horizon gauge.'],
    ['A D / ← →', 'bank and turn. A full tank turns wide and stalls sooner.'],
    ['R / F', 'throttle up / down. Shift also adds power.'],
    ['SPACE', 'hold low over Mirror Lake to scoop; hold over a fire to drop.'],
    ['Mouse', 'hold and offset from centre to steer.'],
    ['Landing', 'all fires out, then Cinder Strip: aligned, under 113 kt, gentle sink.'],
    ['Danger', 'smoke chews the hull, flame worse. Fuel burns with throttle.'],
    ['Scoring', 'fires, drop accuracy, a soft landing, hull left, time under par.'],
  ];
  lines.forEach(([key, line], i) => {
    text(ctx, key, x + 70, y + 112 + i * 42, 17, AMBER, 'left', 800);
    text(ctx, line, x + 210, y + 112 + i * 42, 16, INK, 'left', 600);
  });
  text(ctx, 'H or ENTER to go back', VIEW.width / 2, y + 462, 16, INK, 'center', 800);
}

export function drawPause(ctx) {
  centrePanel(ctx, 460, 220);
  text(ctx, 'PAUSED', VIEW.width / 2, VIEW.height / 2 - 24, 44, '#ffd23e', 'center', 900);
  text(ctx, 'P to resume · R is throttle, so restart is T', VIEW.width / 2, VIEW.height / 2 + 22, 16, INK, 'center', 600);
  text(ctx, 'H help · M mute', VIEW.width / 2, VIEW.height / 2 + 52, 15, 'rgba(246,239,221,0.75)', 'center', 600);
}

export function drawEnd(ctx, state, best) {
  const { x, y, w } = centrePanel(ctx, 700, 470);
  const title = state.won ? 'SORTIE COMPLETE' : state.plane.crashed ? 'SHE WENT DOWN' : 'DOWN SAFE, FIRES BURNING';
  text(ctx, title, VIEW.width / 2, y + 66, 40, state.won ? '#9fe870' : '#ff8a6a', 'center', 900);
  text(ctx, state.message, VIEW.width / 2, y + 102, 17, INK, 'center', 600);
  const minutes = Math.floor(state.time / 60);
  const seconds = String(Math.floor(state.time % 60)).padStart(2, '0');
  const accuracy = state.drops > 0 ? Math.round(clamp(state.dropHits / Math.max(1, state.drops * 55), 0, 1) * 100) : 0;
  const rows = [
    ['Fires doused', `${state.firesOut} / ${state.fires.length}`],
    ['Scoops / drops', `${state.scoops} / ${state.drops}`],
    ['Drop accuracy', `${accuracy}%`],
    ['Hull remaining', `${Math.round(state.plane.hull)}%`],
    ['Sortie time', `${minutes}:${seconds} (par ${Math.floor(state.mission.parSeconds / 60)}:${String(state.mission.parSeconds % 60).padStart(2, '0')})`],
    ['Score', `${state.score}`],
    ['Best this visit', `${Math.max(best, state.score)}`],
  ];
  rows.forEach(([label, value], i) => {
    const rowY = y + 150 + i * 36;
    text(ctx, label, x + 110, rowY, 17, 'rgba(246,239,221,0.8)', 'left', 600);
    text(ctx, value, x + w - 110, rowY, 18, INK, 'right', 800);
  });
  const next = state.won && state.missionIndex < MISSIONS.length - 1
    ? 'ENTER flies the next sortie · T reflys this one · ESC title'
    : 'ENTER or T flies again · ESC title';
  text(ctx, next, VIEW.width / 2, y + 428, 17, '#ffd23e', 'center', 800);
}
