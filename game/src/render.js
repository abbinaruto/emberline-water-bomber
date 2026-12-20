// Chase-view rendering on a 2D canvas: a projected canyon (sky, ridges,
// ground, Mirror Lake, Cinder Strip, pines and red rock), fires with
// smoke columns, the objective ring, and the water bomber herself —
// pontoons, prop blur, nav lights and spray. The world rolls gently
// against the bank so the camera never fights the pilot.
import { VIEW, WORLD } from './config.js';
import { cellHash, clamp, lerp } from './random.js';
import { currentObjective, terrainFeatures } from './world.js';

const TAU = Math.PI * 2;

function mixColor(a, b, t) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  const c = pa.map((v, i) => Math.round(lerp(v, pb[i], clamp(t, 0, 1))));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** Project a world point to screen; null when behind the camera. */
export function project(state, x, y, alt = 0) {
  const p = state.plane;
  const dx = x - p.x;
  const dy = y - p.y;
  const sin = Math.sin(p.heading);
  const cos = Math.cos(p.heading);
  const forward = dx * sin + dy * cos;
  if (forward < 14) return null;
  const right = dx * cos - dy * sin;
  const scale = VIEW.focal / forward;
  const horizonY = VIEW.horizon + p.pitch * 58;
  return {
    x: VIEW.width / 2 + right * scale,
    y: horizonY + (p.alt + 16 - alt) * scale * 0.92,
    scale,
    forward,
  };
}

function ridgeHeight(bearing, layer) {
  const a = bearing * (layer === 0 ? 3.1 : 5.3) + layer * 9.7;
  return (
    Math.abs(Math.sin(a)) * 0.55 +
    Math.abs(Math.sin(a * 2.7 + 1.3)) * 0.3 +
    Math.abs(Math.sin(a * 6.1 + 4.1)) * 0.15
  );
}

function drawSky(ctx, state) {
  const dusk = state.mission.dusk;
  const horizonY = VIEW.horizon + state.plane.pitch * 58;
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 60);
  sky.addColorStop(0, mixColor('#2e6da8', '#1b2340', dusk));
  sky.addColorStop(0.55, mixColor('#7fb2d9', '#4a3a63', dusk));
  sky.addColorStop(0.85, mixColor('#f6c177', '#c65b39', dusk));
  sky.addColorStop(1, mixColor('#ffd9a0', '#e07b45', dusk));
  ctx.fillStyle = sky;
  ctx.fillRect(-80, -80, VIEW.width + 160, horizonY + 140);

  // Sun low in the west; its bearing slides as the nose swings.
  const sunBearing = -Math.PI / 2 - state.plane.heading;
  const sunX = VIEW.width / 2 + Math.tan(clamp(sunBearing, -1.2, 1.2)) * VIEW.focal * 0.62;
  const sunY = horizonY - 46 - dusk * 10;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255,236,190,0.8)');
  glow.addColorStop(0.25, 'rgba(255,190,110,0.32)');
  glow.addColorStop(1, 'rgba(255,160,90,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, TAU);
  ctx.fill();

  if (dusk > 0.45) {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 90; i += 1) {
      const sx = cellHash(i, 7, 11) * VIEW.width;
      const sy = cellHash(i, 7, 12) * horizonY * 0.55;
      const tw = 0.4 + cellHash(i, 7, 13) * 1.3;
      ctx.globalAlpha = (dusk - 0.4) * (0.35 + cellHash(i, 7, 14) * 0.65);
      ctx.fillRect(sx, sy, tw, tw);
    }
    ctx.globalAlpha = 1;
  }

  // Drifting cloud bands, parallax against heading.
  ctx.fillStyle = mixColor('#ffffff', '#8a6a86', dusk);
  for (let i = 0; i < 9; i += 1) {
    const drift = ((cellHash(i, 3, 21) * 1600 - state.plane.heading * 180 - state.time * 3) % 1600 + 1600) % 1600 - 160;
    const cy = 42 + cellHash(i, 3, 22) * 150;
    const w = 130 + cellHash(i, 3, 23) * 220;
    ctx.globalAlpha = 0.16 + cellHash(i, 3, 24) * 0.2;
    for (let puff = 0; puff < 4; puff += 1) {
      ctx.beginPath();
      ctx.ellipse(drift + puff * w * 0.22, cy + Math.sin(puff * 1.7 + i) * 7, w * 0.3, 13 + puff * 2, 0, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // Two ridge lines: far blue mesas, near red-rock walls.
  const layers = [
    { base: 118, amp: 128, day: '#5d7fa6', duskC: '#33355c' },
    { base: 44, amp: 92, day: '#9c5a44', duskC: '#4c3049' },
  ];
  layers.forEach((layer, index) => {
    ctx.fillStyle = mixColor(layer.day, layer.duskC, dusk);
    ctx.beginPath();
    ctx.moveTo(-80, horizonY + 4);
    for (let sx = -80; sx <= VIEW.width + 80; sx += 16) {
      const bearing = state.plane.heading + Math.atan2(sx - VIEW.width / 2, VIEW.focal);
      const h = layer.base + ridgeHeight(bearing, index) * layer.amp;
      ctx.lineTo(sx, horizonY - h + 26);
    }
    ctx.lineTo(VIEW.width + 80, horizonY + 4);
    ctx.closePath();
    ctx.fill();
  });
}

/**
 * Fill a ground polygon given in world coordinates, clipped against the
 * camera plane first — so Mirror Lake still fills the frame while you
 * skim it and the runway still shows under the wheels at touchdown,
 * instead of vanishing when a corner slips behind the camera.
 */
function polygonWorld(ctx, state, worldPoints, fill) {
  const p = state.plane;
  const sin = Math.sin(p.heading);
  const cos = Math.cos(p.heading);
  let cam = worldPoints.map(([x, y]) => {
    const dx = x - p.x;
    const dy = y - p.y;
    return { right: dx * cos - dy * sin, forward: dx * sin + dy * cos };
  });
  const NEAR = 18;
  const clipped = [];
  for (let i = 0; i < cam.length; i += 1) {
    const a = cam[i];
    const b = cam[(i + 1) % cam.length];
    if (a.forward >= NEAR) clipped.push(a);
    if ((a.forward >= NEAR) !== (b.forward >= NEAR)) {
      const t = (NEAR - a.forward) / (b.forward - a.forward);
      clipped.push({ right: a.right + (b.right - a.right) * t, forward: NEAR });
    }
  }
  cam = clipped;
  if (cam.length < 3) return false;
  const horizonY = VIEW.horizon + p.pitch * 58;
  ctx.fillStyle = fill;
  ctx.beginPath();
  cam.forEach((pt, i) => {
    const scale = VIEW.focal / pt.forward;
    const sx = VIEW.width / 2 + pt.right * scale;
    const sy = horizonY + (p.alt + 16) * scale * 0.92;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
  ctx.fill();
  return true;
}

function drawGround(ctx, state) {
  const dusk = state.mission.dusk;
  const horizonY = VIEW.horizon + state.plane.pitch * 58;
  const ground = ctx.createLinearGradient(0, horizonY, 0, VIEW.height);
  ground.addColorStop(0, mixColor('#b98a5a', '#5d4054', dusk));
  ground.addColorStop(0.35, mixColor('#8a6a44', '#4a3348', dusk));
  ground.addColorStop(1, mixColor('#5f4a30', '#33263c', dusk));
  ctx.fillStyle = ground;
  ctx.fillRect(-80, horizonY, VIEW.width + 160, VIEW.height - horizonY + 80);

  // Dry wash bands sweeping past give the speed its read.
  ctx.strokeStyle = mixColor('#d9b47c', '#7a5570', dusk);
  for (let band = 0; band < 7; band += 1) {
    const dist = 160 + band * 260 + ((state.plane.y % 260) + 260) % 260;
    const left = project(state, state.plane.x - 2400, state.plane.y + dist * Math.cos(state.plane.heading));
    const right = project(state, state.plane.x + 2400, state.plane.y + dist * Math.cos(state.plane.heading));
    if (left && right) {
      ctx.globalAlpha = 0.1;
      ctx.lineWidth = Math.max(1, 900 / dist);
      ctx.beginPath();
      ctx.moveTo(left.x, left.y);
      ctx.lineTo(right.x, right.y);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;

  // Mirror Lake: a bright ellipse with a sun glint path.
  const lakePts = [];
  for (let i = 0; i < 28; i += 1) {
    const a = (i / 28) * TAU;
    lakePts.push([WORLD.lake.x + Math.cos(a) * WORLD.lake.rx, WORLD.lake.y + Math.sin(a) * WORLD.lake.ry]);
  }
  if (polygonWorld(ctx, state, lakePts, mixColor('#3f8fb5', '#2c4a72', dusk))) {
    const centre = project(state, WORLD.lake.x, WORLD.lake.y);
    if (centre) {
      const glint = ctx.createRadialGradient(centre.x, centre.y, 2, centre.x, centre.y, Math.max(30, centre.scale * 260));
      glint.addColorStop(0, 'rgba(255,230,180,0.55)');
      glint.addColorStop(1, 'rgba(255,230,180,0)');
      ctx.fillStyle = glint;
      ctx.beginPath();
      ctx.ellipse(centre.x, centre.y, Math.max(24, centre.scale * 300), Math.max(8, centre.scale * 90), 0, 0, TAU);
      ctx.fill();
    }
  }

  drawRunway(ctx, state);
}

function drawRunway(ctx, state) {
  const r = WORLD.runway;
  const hw = r.width / 2;
  const hl = r.length / 2;
  const corners = [
    [r.x - hw, r.y - hl],
    [r.x + hw, r.y - hl],
    [r.x + hw, r.y + hl],
    [r.x - hw, r.y + hl],
  ];
  if (!polygonWorld(ctx, state, corners, '#3c4148')) return;
  // Centreline dashes and threshold bars.
  for (let d = -hl + 40; d < hl - 30; d += 74) {
    polygonWorld(ctx, state, [
      [r.x - 2.4, r.y + d],
      [r.x + 2.4, r.y + d],
      [r.x + 2.4, r.y + d + 34],
      [r.x - 2.4, r.y + d + 34],
    ], '#f2ead8');
  }
  for (let i = -2; i <= 2; i += 1) {
    polygonWorld(ctx, state, [
      [r.x + i * 11 - 3, r.y - hl + 12],
      [r.x + i * 11 + 3, r.y - hl + 12],
      [r.x + i * 11 + 3, r.y - hl + 62],
      [r.x + i * 11 - 3, r.y - hl + 62],
    ], '#ffffff');
  }
  // Edge lights, lit amber for the dusk sorties.
  for (let d = -hl; d <= hl; d += 78) {
    for (const side of [-1, 1]) {
      const pt = project(state, r.x + side * (hw + 7), r.y + d);
      if (!pt) continue;
      const rad = clamp(pt.scale * 2.2, 1.2, 7);
      ctx.fillStyle = 'rgba(255,190,90,0.35)';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, rad * 2.6, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, rad, 0, TAU);
      ctx.fill();
    }
  }
  // Hangar and windsock beside the strip.
  const hangar = project(state, r.x + 150, r.y - 120);
  if (hangar && hangar.forward < 2400) {
    const w = hangar.scale * 92;
    const h = hangar.scale * 34;
    ctx.fillStyle = '#7a4a3a';
    ctx.fillRect(hangar.x - w / 2, hangar.y - h, w, h);
    ctx.fillStyle = '#a86a4c';
    ctx.beginPath();
    ctx.moveTo(hangar.x - w / 2 - 4, hangar.y - h);
    ctx.lineTo(hangar.x, hangar.y - h * 1.55);
    ctx.lineTo(hangar.x + w / 2 + 4, hangar.y - h);
    ctx.closePath();
    ctx.fill();
  }
}

function drawFeatures(ctx, state) {
  const p = state.plane;
  const features = terrainFeatures(p.x, p.y, 2300)
    .map((f) => ({ f, pt: project(state, f.x, f.y) }))
    .filter((item) => item.pt && item.pt.forward < WORLD.viewDistance && item.pt.x > -160 && item.pt.x < VIEW.width + 160)
    .sort((a, b) => b.pt.forward - a.pt.forward);
  const dusk = state.mission.dusk;
  for (const { f, pt } of features) {
    const size = f.size * pt.scale;
    if (size < 1.4) continue;
    if (f.kind === 'pine') {
      ctx.fillStyle = mixColor('#4a3421', '#2c2130', dusk);
      ctx.fillRect(pt.x - size * 0.05, pt.y - size * 0.35, size * 0.1, size * 0.35);
      ctx.fillStyle = mixColor(f.shade > 0.5 ? '#2e5d3a' : '#38684a', '#22384a', dusk);
      for (let tier = 0; tier < 3; tier += 1) {
        const w = size * (0.62 - tier * 0.16);
        const baseY = pt.y - size * (0.28 + tier * 0.3);
        ctx.beginPath();
        ctx.moveTo(pt.x - w / 2, baseY);
        ctx.lineTo(pt.x, baseY - size * 0.52);
        ctx.lineTo(pt.x + w / 2, baseY);
        ctx.closePath();
        ctx.fill();
      }
    } else if (f.kind === 'rock') {
      ctx.fillStyle = mixColor(f.shade > 0.5 ? '#a55f42' : '#8f4f38', '#50334c', dusk);
      ctx.beginPath();
      ctx.moveTo(pt.x - size * 0.7, pt.y);
      ctx.lineTo(pt.x - size * 0.25, pt.y - size * 0.85);
      ctx.lineTo(pt.x + size * 0.3, pt.y - size * 0.6);
      ctx.lineTo(pt.x + size * 0.72, pt.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,220,190,0.25)';
      ctx.beginPath();
      ctx.moveTo(pt.x - size * 0.25, pt.y - size * 0.85);
      ctx.lineTo(pt.x + size * 0.3, pt.y - size * 0.6);
      ctx.lineTo(pt.x, pt.y);
      ctx.lineTo(pt.x - size * 0.4, pt.y);
      ctx.closePath();
      ctx.fill();
    } else if (f.kind === 'cabin') {
      const w = size * 1.5;
      const h = size * 0.8;
      ctx.fillStyle = mixColor('#8a6844', '#4c3850', dusk);
      ctx.fillRect(pt.x - w / 2, pt.y - h, w, h);
      ctx.fillStyle = mixColor('#6b3f30', '#3c2a42', dusk);
      ctx.beginPath();
      ctx.moveTo(pt.x - w / 2 - 3, pt.y - h);
      ctx.lineTo(pt.x, pt.y - h * 1.7);
      ctx.lineTo(pt.x + w / 2 + 3, pt.y - h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd98a';
      ctx.fillRect(pt.x - size * 0.12, pt.y - h * 0.62, size * 0.24, size * 0.3);
    } else {
      ctx.fillStyle = mixColor('#6d7a3f', '#3a3f52', dusk);
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y - size * 0.16, size * 0.55, size * 0.3, 0, 0, TAU);
      ctx.fill();
    }
  }
}

function drawFires(ctx, state) {
  const sorted = [...state.fires]
    .map((fire) => ({ fire, pt: project(state, fire.x, fire.y) }))
    .filter((item) => item.pt && item.pt.forward < 3400)
    .sort((a, b) => b.pt.forward - a.pt.forward);
  for (const { fire, pt } of sorted) {
    const scale = pt.scale;
    const baseW = fire.radius * scale * 0.72;
    if (fire.out) {
      ctx.fillStyle = 'rgba(40,36,38,0.75)';
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y, baseW, baseW * 0.24, 0, 0, TAU);
      ctx.fill();
      continue;
    }
    const strength = fire.intensity / 100;
    // Scorched ground and glow.
    ctx.fillStyle = 'rgba(30,22,20,0.8)';
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y, baseW * 1.15, baseW * 0.28, 0, 0, TAU);
    ctx.fill();
    const glow = ctx.createRadialGradient(pt.x, pt.y, 2, pt.x, pt.y, baseW * 2.1);
    glow.addColorStop(0, `rgba(255,140,50,${0.5 * strength})`);
    glow.addColorStop(1, 'rgba(255,90,30,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y - baseW * 0.3, baseW * 2.1, baseW * 1.1, 0, 0, TAU);
    ctx.fill();
    // Flame tongues, flicker from the clock and the fire's own seed.
    const tongues = 7;
    for (let i = 0; i < tongues; i += 1) {
      const fx = pt.x + (cellHash(fire.seed, i, 31) - 0.5) * baseW * 1.5;
      const flicker = 0.75 + 0.35 * Math.sin(state.time * 9 + i * 2.4 + fire.seed % 7);
      const fh = baseW * (0.5 + cellHash(fire.seed, i, 32) * 0.55) * strength * flicker;
      const fw = baseW * 0.3;
      const flame = ctx.createLinearGradient(0, pt.y, 0, pt.y - fh);
      flame.addColorStop(0, '#ff5a1f');
      flame.addColorStop(0.55, '#ff9426');
      flame.addColorStop(1, '#ffd23e');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(fx - fw / 2, pt.y);
      ctx.quadraticCurveTo(fx - fw * 0.2, pt.y - fh * 0.6, fx + Math.sin(state.time * 6 + i) * fw * 0.3, pt.y - fh);
      ctx.quadraticCurveTo(fx + fw * 0.25, pt.y - fh * 0.55, fx + fw / 2, pt.y);
      ctx.closePath();
      ctx.fill();
    }
    // Smoke column leaning with the wind, embers riding it.
    for (let i = 0; i < 9; i += 1) {
      const rise = ((state.time * 0.14 + i / 9 + (fire.seed % 13) / 40) % 1);
      const sx = pt.x + rise * baseW * (0.7 + state.mission.wind * 0.14) + Math.sin(rise * 9 + i) * baseW * 0.12;
      const sy = pt.y - baseW * 0.55 - rise * baseW * 2.1;
      const sr = baseW * (0.22 + rise * 0.5);
      ctx.fillStyle = `rgba(52,46,52,${0.26 * (1 - rise) * strength + 0.04})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#ffb03a';
    for (let i = 0; i < 12; i += 1) {
      const rise = ((state.time * 0.35 + cellHash(fire.seed, i, 41)) % 1);
      const ex = pt.x + (cellHash(fire.seed, i, 42) - 0.5) * baseW * 1.4 + rise * baseW * 0.8;
      const ey = pt.y - rise * baseW * 2.2;
      ctx.globalAlpha = (1 - rise) * strength;
      ctx.fillRect(ex, ey, Math.max(1.4, scale * 2.4), Math.max(1.4, scale * 2.4));
    }
    ctx.globalAlpha = 1;
  }
}

/** The objective ring ahead, plus a bearing chevron when it is off-screen. */
function drawObjective(ctx, state) {
  const objective = currentObjective(state);
  const alt = objective.kind === 'fire' ? 60 : 26;
  const pt = project(state, objective.x, objective.y, alt);
  const p = state.plane;
  const dist = Math.hypot(objective.x - p.x, objective.y - p.y);
  const colour = objective.kind === 'fire' ? '#ffb03a' : objective.kind === 'lake' ? '#6fd3e7' : '#9fe870';
  ctx.save();
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineWidth = 3;
  ctx.shadowColor = colour;
  ctx.shadowBlur = 12;
  if (pt && pt.x > -60 && pt.x < VIEW.width + 60 && pt.y > -60 && pt.y < VIEW.height + 60) {
    const radius = clamp(pt.scale * 78, 26, 150) * (1 + Math.sin(state.time * 3.2) * 0.05);
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -state.time * 40;
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y, radius, radius * 0.82, 0, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${objective.label} · ${Math.round(dist)} m`, pt.x, pt.y - radius * 0.82 - 14);
  } else {
    const bearing = Math.atan2(objective.x - p.x, objective.y - p.y);
    let delta = bearing - p.heading;
    while (delta > Math.PI) delta -= TAU;
    while (delta < -Math.PI) delta += TAU;
    const cx = clamp(VIEW.width / 2 + clamp(Math.sin(delta), -1, 1) * (VIEW.width / 2 - 90), 560, 980);
    const cy = 166;
    ctx.translate(cx, cy);
    ctx.rotate(clamp(delta, -1.4, 1.4));
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(15, 12);
    ctx.lineTo(0, 4);
    ctx.lineTo(-15, 12);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(-clamp(delta, -1.4, 1.4));
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${objective.label} · ${Math.round(dist)} m`, 0, 38);
  }
  ctx.restore();
}

/** The water bomber from chase view: wings, pontoons, prop, spray. */
function drawAircraft(ctx, state) {
  const p = state.plane;
  const bob = Math.sin(state.time * 2.1) * 3;
  const cx = VIEW.width / 2 - p.roll * 46;
  const cy = VIEW.height * 0.68 - p.pitch * 26 + bob;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.roll * 0.62);
  const wing = 235; // half-span in pixels

  // Spray first, behind the airframe: drop curtain or scoop rooster tail.
  if (p.dropping) {
    for (let i = 0; i < 46; i += 1) {
      const t = (state.time * 1.7 + cellHash(i, 5, 51)) % 1;
      const sx = (cellHash(i, 5, 52) - 0.5) * 150 * (0.4 + t);
      const sy = 34 + t * 190;
      ctx.fillStyle = `rgba(170,225,245,${0.75 * (1 - t)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 3 + t * 13, 0, TAU);
      ctx.fill();
    }
  }
  if (p.scooping) {
    for (let i = 0; i < 40; i += 1) {
      const t = (state.time * 2.3 + cellHash(i, 6, 53)) % 1;
      const side = i % 2 === 0 ? -1 : 1;
      const sx = side * (58 + t * 120);
      const sy = 62 + t * 66 - Math.sin(t * Math.PI) * 34;
      ctx.fillStyle = `rgba(220,245,255,${0.85 * (1 - t)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.5 + t * 9, 0, TAU);
      ctx.fill();
    }
  }

  // Tailplane and fin.
  ctx.fillStyle = '#c94f2e';
  ctx.beginPath();
  ctx.moveTo(-96, 58);
  ctx.lineTo(0, 40);
  ctx.lineTo(96, 58);
  ctx.lineTo(88, 72);
  ctx.lineTo(-88, 72);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8e2d4';
  ctx.beginPath();
  ctx.moveTo(-7, 58);
  ctx.lineTo(0, -6);
  ctx.lineTo(10, 58);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c94f2e';
  ctx.beginPath();
  ctx.moveTo(-4, 30);
  ctx.lineTo(1, -2);
  ctx.lineTo(7, 30);
  ctx.closePath();
  ctx.fill();

  // Main wing with dihedral and aileron shading.
  const dihedral = 16 + Math.abs(p.roll) * 10;
  const wingGrad = ctx.createLinearGradient(-wing, 0, wing, 0);
  wingGrad.addColorStop(0, '#b8431f');
  wingGrad.addColorStop(0.5, '#f3ead8');
  wingGrad.addColorStop(1, '#b8431f');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-wing, -dihedral);
  ctx.lineTo(-34, -12);
  ctx.lineTo(34, -12);
  ctx.lineTo(wing, -dihedral);
  ctx.lineTo(wing - 12, 8 - dihedral * 0.4);
  ctx.lineTo(30, 16);
  ctx.lineTo(-30, 16);
  ctx.lineTo(-wing + 12, 8 - dihedral * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(70,40,30,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-wing + 34, -dihedral + 3);
  ctx.lineTo(-70, 8);
  ctx.moveTo(wing - 34, -dihedral + 3);
  ctx.lineTo(70, 8);
  ctx.stroke();
  // Roundels.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#274b73';
    ctx.beginPath();
    ctx.ellipse(side * 168, -dihedral + 4, 21, 8, side * 0.06, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#f3ead8';
    ctx.beginPath();
    ctx.ellipse(side * 168, -dihedral + 4, 12, 4.6, side * 0.06, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#c94f2e';
    ctx.beginPath();
    ctx.ellipse(side * 168, -dihedral + 4, 5.5, 2.2, side * 0.06, 0, TAU);
    ctx.fill();
  }
  // Nav lights: red left, green right, strobe blink.
  const blink = state.time % 1.1 < 0.08;
  ctx.fillStyle = '#ff4a4a';
  ctx.beginPath();
  ctx.arc(-wing + 4, -dihedral + 2, blink ? 6 : 4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#51ff7a';
  ctx.beginPath();
  ctx.arc(wing - 4, -dihedral + 2, blink ? 6 : 4, 0, TAU);
  ctx.fill();

  // Fuselage, belly tank doors, canopy glint.
  const bodyGrad = ctx.createLinearGradient(-34, 0, 34, 0);
  bodyGrad.addColorStop(0, '#cfc4ae');
  bodyGrad.addColorStop(0.5, '#fbf6ea');
  bodyGrad.addColorStop(1, '#c4b699');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 18, 35, 58, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#c94f2e';
  ctx.beginPath();
  ctx.ellipse(0, 44, 27, 30, 0, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,30,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.lineTo(0, 72);
  ctx.stroke();
  ctx.fillStyle = '#20384f';
  ctx.beginPath();
  ctx.ellipse(0, -16, 19, 26, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(190,230,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(-6, -24, 7, 13, -0.35, 0, TAU);
  ctx.fill();

  // Struts and pontoons.
  ctx.strokeStyle = '#5a4a3a';
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 22, 34);
    ctx.lineTo(side * 62, 66);
    ctx.moveTo(side * 90, 2);
    ctx.lineTo(side * 62, 66);
    ctx.stroke();
    const pontoon = ctx.createLinearGradient(side * 40, 0, side * 84, 0);
    pontoon.addColorStop(0, '#a83e20');
    pontoon.addColorStop(0.5, '#e8e2d4');
    pontoon.addColorStop(1, '#a83e20');
    ctx.fillStyle = pontoon;
    ctx.beginPath();
    ctx.ellipse(side * 62, 76, 17, 34, side * 0.1, 0, TAU);
    ctx.fill();
  }

  // Propeller blur disc ahead of the nose.
  const propSpeed = 6 + p.throttle * 30;
  ctx.fillStyle = 'rgba(40,36,34,0.16)';
  ctx.beginPath();
  ctx.ellipse(0, -34, 74, 30, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,28,28,0.5)';
  ctx.lineWidth = 5;
  for (let blade = 0; blade < 3; blade += 1) {
    const a = state.time * propSpeed + (blade * TAU) / 3;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(Math.cos(a) * 72, -34 + Math.sin(a) * 28);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a3320';
  ctx.beginPath();
  ctx.arc(0, -34, 9, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Draw the whole world and aircraft; HUD and screens live in hud.js. */
export function drawScene(ctx, state, showObjective = true) {
  ctx.save();
  ctx.translate(VIEW.width / 2, VIEW.height * 0.55);
  ctx.rotate(-state.plane.roll * 0.16);
  ctx.translate(-VIEW.width / 2, -VIEW.height * 0.55);
  drawSky(ctx, state);
  drawGround(ctx, state);
  drawFeatures(ctx, state);
  drawFires(ctx, state);
  if (showObjective && !state.finished) drawObjective(ctx, state);
  ctx.restore();
  drawAircraft(ctx, state);
  // Vignette to seat the instruments.
  const vig = ctx.createRadialGradient(640, 360, 420, 640, 360, 860);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(10,8,18,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}
