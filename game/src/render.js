// Dusk Rush renderer: a pseudo-3D road drawn with plain Canvas 2D. The
// camera sits behind the player's car; every frame projects the next few
// hundred segments of the ribbon, paints the sunset around them, then draws
// the roadside, the traffic and the player car back to front.
import { CONFIG, PALETTE } from './config.js';
import { clamp, lerp } from './random.js';
import { findSegment } from './track.js';

const W = CONFIG.canvasWidth;
const H = CONFIG.canvasHeight;
const SEG = CONFIG.segmentLength;

// Fog grows with distance so the far road melts into the sunset.
function fogFactor(n) {
  const t = n / CONFIG.drawDistance;
  return 1 / (Math.exp(t * t * CONFIG.fogDensity));
}

function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CONFIG.cameraDepth / p.camera.z;
  p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * (W / 2));
  p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * (H / 2));
  p.screen.w = Math.round(p.screen.scale * CONFIG.roadWidth * (W / 2));
}

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

// The sun hangs low over the sea and the mountains march past with the
// curves, so the sky itself tells the driver the road is turning.
export function drawSky(ctx, skyOffset, sunDip) {
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.45, PALETTE.skyMid);
  grad.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, Math.ceil(H * 0.62) + 1);

  const sunX = W * 0.68 - skyOffset * 60;
  const sunY = H * 0.30 + sunDip;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  glow.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
  glow.addColorStop(0.35, 'rgba(255, 140, 66, 0.55)');
  glow.addColorStop(1, 'rgba(255, 140, 66, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = PALETTE.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fill();

  // Thin dusk clouds.
  ctx.fillStyle = 'rgba(255, 190, 150, 0.35)';
  for (let i = 0; i < 5; i += 1) {
    const cx = ((i * 317 + 120 - skyOffset * 22) % (W + 320) + W + 320) % (W + 320) - 160;
    const cy = 66 + i * 26;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 120 + i * 14, 10 + i, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sea glint band on the horizon.
  const sea = ctx.createLinearGradient(0, H * 0.52, 0, H * 0.62);
  sea.addColorStop(0, PALETTE.seaGlint);
  sea.addColorStop(0.4, PALETTE.sea);
  sea.addColorStop(1, '#1d4e6b');
  ctx.fillStyle = sea;
  ctx.fillRect(0, Math.round(H * 0.52), W, Math.round(H * 0.10) + 1);

  // Two mountain ridges, parallaxed by the accumulated curve.
  drawRidge(ctx, skyOffset * 0.35, H * 0.52, 150, PALETTE.mountainFar, 0.9);
  drawRidge(ctx, skyOffset * 0.7, H * 0.55, 96, PALETTE.mountainNear, 1.25);
}

function drawRidge(ctx, offset, baseY, height, color, jag) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-40, baseY + 2);
  for (let x = -40; x <= W + 40; x += 90) {
    const peak = baseY - height * (0.45 + 0.55 * Math.abs(Math.sin((x + offset * 400) * 0.011) * jag % 1));
    ctx.lineTo(x + 45, peak);
    ctx.lineTo(x + 90, baseY + 2);
  }
  ctx.lineTo(W + 40, baseY + 2);
  ctx.closePath();
  ctx.fill();
}

function drawGrass(ctx, x1, y1, x2, y2, segment, alt) {
  const sand = segment.sand;
  const light = sand ? PALETTE.sandLight : PALETTE.grassLight;
  const dark = sand ? PALETTE.sandDark : PALETTE.grassDark;
  const color = alt ? light : dark;
  rect(ctx, 0, y2, W, y1 - y2, color);
}

function drawSegment(ctx, segment, x1, y1, w1, x2, y2, w2, alt) {
  const r1 = w1 / 5.2;
  const r2 = w2 / 5.2;
  const l1 = w1 / 42;
  const l2 = w2 / 42;
  // Rumble strips.
  poly(ctx, x1 - w1 - r1, y1, x1 - w1, y1, x2 - w2, y2, x2 - w2 - r2, y2, alt ? PALETTE.rumbleLight : PALETTE.rumbleDark);
  poly(ctx, x1 + w1 + r1, y1, x1 + w1, y1, x2 + w2, y2, x2 + w2 + r2, y2, alt ? PALETTE.rumbleLight : PALETTE.rumbleDark);
  // Asphalt.
  poly(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2, alt ? PALETTE.roadLight : PALETTE.roadDark);
  // Lane dividers.
  if (alt) {
    const lw1 = (w1 * 2) / CONFIG.lanes;
    const lw2 = (w2 * 2) / CONFIG.lanes;
    const lx1 = x1 - w1 + lw1;
    const lx2 = x2 - w2 + lw2;
    for (let lane = 1; lane < CONFIG.lanes; lane += 1) {
      const lx1n = lx1 + (lw1 * (lane - 1)) / 1;
      const lx2n = lx2 + (lw2 * (lane - 1)) / 1;
      poly(ctx, lx1n - l1 / 2, y1, lx1n + l1 / 2, y1, lx2n + l2 / 2, y2, lx2n - l2 / 2, y2, PALETTE.lane);
    }
  }
  // Start/finish chequer on the gantry segment.
  if (segment.index % 1000 === 2) {
    drawChequer(ctx, x1 - w1, y1, x1 + w1, y1, x2 + w2, y2, x2 - w2, y2);
  }
}

function drawChequer(ctx, x1, y1, x2, y2, x3, y3, x4, y4) {
  const cols = 14;
  for (let i = 0; i < cols; i += 1) {
    const t0 = i / cols;
    const t1 = (i + 1) / cols;
    const ax = lerp(x1, x2, t0);
    const ay = lerp(y1, y2, t0);
    const bx = lerp(x1, x2, t1);
    const by = lerp(y1, y2, t1);
    const cx = lerp(x4, x3, t1);
    const cy = lerp(y4, y3, t1);
    const dx = lerp(x4, x3, t0);
    const dy = lerp(y4, y3, t0);
    poly(ctx, ax, ay, bx, by, cx, cy, dx, dy, i % 2 === 0 ? '#111111' : '#f5f0e6');
  }
}

// Every roadside object is one small canvas drawing, so the whole world is
// vector art with no image files to ship. `unit` is pixels per world unit at
// the sprite's depth (screen scale times half the canvas height); each kind
// scales it by its own height in world units.
const SPRITE_HEIGHT = { palm: 2800, pine: 2400, rock: 600, billboard: 1500, stand: 1200, flag: 1600, gantry: 2000 };

function drawSprite(ctx, sprite, screenX, screenY, unit, time) {
  const s = unit * (SPRITE_HEIGHT[sprite.kind] || 1200);
  if (s <= 0.5) return;
  ctx.save();
  ctx.translate(screenX, screenY);
  if (sprite.kind === 'palm') {
    const sway = Math.sin(time * 0.001 + sprite.offset) * 0.05 * s;
    const topX = sway * 12;
    const topY = -s * 0.92;
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = Math.max(2, 0.11 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(sway * 6, -s * 0.5, topX, topY);
    ctx.stroke();
    // Rings on the trunk.
    ctx.strokeStyle = 'rgba(40, 24, 10, 0.5)';
    ctx.lineWidth = Math.max(1, 0.02 * s);
    for (let r = 1; r <= 3; r += 1) {
      const t = r / 4;
      const qx = (1 - t) * (1 - t) * 0 + 2 * (1 - t) * t * (sway * 6) + t * t * topX;
      const qy = (1 - t) * (1 - t) * 0 + 2 * (1 - t) * t * (-s * 0.5) + t * t * topY;
      ctx.beginPath();
      ctx.moveTo(qx - s * 0.05, qy);
      ctx.lineTo(qx + s * 0.05, qy);
      ctx.stroke();
    }
    ctx.fillStyle = '#3f7d3a';
    for (let i = 0; i < 7; i += 1) {
      const a = -Math.PI * (0.08 + i * 0.13) + sway * 0.4;
      const tipX = topX + Math.cos(a) * s * 0.62;
      const tipY = topY + Math.sin(a) * s * 0.5;
      const midX = topX + Math.cos(a) * s * 0.38;
      const midY = topY + Math.sin(a) * s * 0.3 - s * 0.06;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(midX, midY, tipX, tipY);
      ctx.quadraticCurveTo(midX + Math.cos(a + 0.5) * s * 0.1, midY + s * 0.1, topX, topY);
      ctx.fill();
    }
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath();
    ctx.arc(topX, topY + s * 0.02, Math.max(2, s * 0.055), 0, Math.PI * 2);
    ctx.fill();
  } else if (sprite.kind === 'pine') {
    ctx.fillStyle = '#2d5a2e';
    for (let tier = 0; tier < 3; tier += 1) {
      const wdt = s * (0.5 - tier * 0.13);
      const y = -s * (0.25 + tier * 0.28);
      ctx.beginPath();
      ctx.moveTo(0, y - s * 0.32);
      ctx.lineTo(-wdt, y + s * 0.2);
      ctx.lineTo(wdt, y + s * 0.2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#4a2c14';
    ctx.fillRect(-s * 0.04, -s * 0.25, s * 0.08, s * 0.25);
  } else if (sprite.kind === 'rock') {
    ctx.fillStyle = '#8d8578';
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, 0);
    ctx.lineTo(-s * 0.28, -s * 0.42);
    ctx.lineTo(s * 0.18, -s * 0.5);
    ctx.lineTo(s * 0.5, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a89f8d';
    ctx.beginPath();
    ctx.moveTo(-s * 0.28, -s * 0.42);
    ctx.lineTo(0, -s * 0.2);
    ctx.lineTo(s * 0.18, -s * 0.5);
    ctx.closePath();
    ctx.fill();
  } else if (sprite.kind === 'billboard') {
    ctx.fillStyle = '#3a3348';
    ctx.fillRect(-s * 0.04, -s * 0.55, s * 0.08, s * 0.55);
    ctx.fillStyle = '#241f33';
    ctx.fillRect(-s * 1.42, -s * 1.25, s * 2.84, s * 0.72);
    ctx.strokeStyle = PALETTE.hudAccent;
    ctx.lineWidth = Math.max(1.5, s * 0.03);
    ctx.strokeRect(-s * 1.42, -s * 1.25, s * 2.84, s * 0.72);
    ctx.fillStyle = '#ffe9c4';
    ctx.font = `bold ${Math.max(9, s * 0.3)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(sprite.text || 'DUSK RUSH', 0, -s * 0.89);
  } else if (sprite.kind === 'stand') {
    ctx.fillStyle = '#2b2d42';
    ctx.beginPath();
    ctx.moveTo(-s * 1.95, 0);
    ctx.lineTo(-s * 1.95, -s * 0.9);
    ctx.lineTo(s * 1.95, -s * 0.9);
    ctx.lineTo(s * 1.95, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = sprite.variant === 0 ? '#ff7a1a' : '#4361ee';
    ctx.fillRect(-s * 1.95, -s * 0.9, s * 3.9, s * 0.16);
    ctx.fillStyle = 'rgba(255, 247, 232, 0.85)';
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 9; c += 1) {
        if ((r * 9 + c + sprite.variant) % 3 === 0) {
          ctx.fillRect(-s * 1.8 + c * s * 0.43, -s * 0.74 + r * s * 0.2, s * 0.16, s * 0.12);
        }
      }
    }
  } else if (sprite.kind === 'flag') {
    const wave = Math.sin(time * 0.004 + sprite.offset * 3) * s * 0.12;
    ctx.strokeStyle = '#d8d3c8';
    ctx.lineWidth = Math.max(1.5, s * 0.04);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -s * 1.1);
    ctx.stroke();
    const colors = ['#ff7a1a', '#2ec4b6', '#e63946'];
    ctx.fillStyle = colors[sprite.variant % 3];
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.1);
    ctx.quadraticCurveTo(s * 0.5, -s * 1.02 + wave, s * 1.0, -s * 0.94 + wave);
    ctx.lineTo(0, -s * 0.78);
    ctx.closePath();
    ctx.fill();
  } else if (sprite.kind === 'gantry') {
    const span = s * 4.7;
    ctx.fillStyle = '#241f33';
    ctx.fillRect(-span / 2, -s * 1.5, s * 0.12, s * 1.5);
    ctx.fillRect(span / 2 - s * 0.12, -s * 1.5, s * 0.12, s * 1.5);
    ctx.fillStyle = sprite.variant === 0 ? '#ff7a1a' : '#241f33';
    ctx.fillRect(-span / 2, -s * 1.72, span, s * 0.24);
    if (sprite.variant === 0) {
      ctx.fillStyle = '#fff7e8';
      ctx.font = `bold ${Math.max(10, s * 0.17)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('AMBER COAST', 0, -s * 1.6);
    }
  }
  ctx.restore();
}

// One car, rear three-quarter view, drawn from vector shapes. The silhouette
// is the tell: coupe low and wide, hatch tall, open-wheel narrow with bare
// wheels, truck a tall box.
export function drawCar(ctx, x, y, scale, spec, opts = {}) {
  const s = scale;
  const tilt = opts.tilt || 0;
  const bounce = opts.bounce || 0;
  const brake = opts.brake || 0;
  ctx.save();
  ctx.translate(x, y + bounce);
  ctx.rotate(tilt);
  // Shadow.
  ctx.fillStyle = 'rgba(10, 6, 24, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.02, s * 0.62, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  const body = spec.body;
  const trim = spec.trim;
  if (spec.shape === 'openwheel') {
    ctx.fillStyle = '#14101f';
    ctx.fillRect(-s * 0.62, -s * 0.34, s * 0.2, s * 0.36);
    ctx.fillRect(s * 0.42, -s * 0.34, s * 0.2, s * 0.36);
    ctx.fillRect(-s * 0.56, -s * 0.78, s * 0.18, s * 0.3);
    ctx.fillRect(s * 0.38, -s * 0.78, s * 0.18, s * 0.3);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, -s * 0.1);
    ctx.lineTo(-s * 0.26, -s * 0.72);
    ctx.lineTo(s * 0.26, -s * 0.72);
    ctx.lineTo(s * 0.3, -s * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = trim;
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, -s * 0.42);
    ctx.lineTo(s * 0.5, -s * 0.42);
    ctx.lineTo(s * 0.44, -s * 0.3);
    ctx.lineTo(-s * 0.44, -s * 0.3);
    ctx.closePath();
    ctx.fill();
  } else if (spec.shape === 'truck') {
    ctx.fillStyle = '#14101f';
    ctx.fillRect(-s * 0.58, -s * 0.3, s * 0.22, s * 0.32);
    ctx.fillRect(s * 0.36, -s * 0.3, s * 0.22, s * 0.32);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-s * 0.52, -s * 0.12);
    ctx.lineTo(-s * 0.5, -s * 0.85);
    ctx.lineTo(s * 0.5, -s * 0.85);
    ctx.lineTo(s * 0.52, -s * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1b2a4a';
    ctx.fillRect(-s * 0.4, -s * 0.72, s * 0.8, s * 0.3);
    ctx.fillStyle = trim;
    ctx.fillRect(-s * 0.52, -s * 0.18, s * 1.04, s * 0.08);
  } else if (spec.shape === 'hatch') {
    ctx.fillStyle = '#14101f';
    ctx.fillRect(-s * 0.58, -s * 0.28, s * 0.2, s * 0.3);
    ctx.fillRect(s * 0.38, -s * 0.28, s * 0.2, s * 0.3);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-s * 0.56, -s * 0.14);
    ctx.quadraticCurveTo(-s * 0.58, -s * 0.62, -s * 0.34, -s * 0.78);
    ctx.lineTo(s * 0.34, -s * 0.78);
    ctx.quadraticCurveTo(s * 0.58, -s * 0.62, s * 0.56, -s * 0.14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1b2a4a';
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, -s * 0.7);
    ctx.lineTo(s * 0.3, -s * 0.7);
    ctx.lineTo(s * 0.4, -s * 0.42);
    ctx.lineTo(-s * 0.4, -s * 0.42);
    ctx.closePath();
    ctx.fill();
  } else {
    // Coupe: low, wide, spoilered.
    ctx.fillStyle = '#14101f';
    ctx.fillRect(-s * 0.6, -s * 0.26, s * 0.2, s * 0.28);
    ctx.fillRect(s * 0.4, -s * 0.26, s * 0.2, s * 0.28);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-s * 0.58, -s * 0.1);
    ctx.quadraticCurveTo(-s * 0.6, -s * 0.5, -s * 0.36, -s * 0.6);
    ctx.lineTo(-s * 0.2, -s * 0.66);
    ctx.lineTo(s * 0.2, -s * 0.66);
    ctx.lineTo(s * 0.36, -s * 0.6);
    ctx.quadraticCurveTo(s * 0.6, -s * 0.5, s * 0.58, -s * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1b2a4a';
    ctx.beginPath();
    ctx.moveTo(-s * 0.24, -s * 0.62);
    ctx.lineTo(s * 0.24, -s * 0.62);
    ctx.lineTo(s * 0.34, -s * 0.38);
    ctx.lineTo(-s * 0.34, -s * 0.38);
    ctx.closePath();
    ctx.fill();
    // Spoiler.
    ctx.fillStyle = trim;
    ctx.fillRect(-s * 0.5, -s * 0.5, s * 0.08, s * 0.12);
    ctx.fillRect(s * 0.42, -s * 0.5, s * 0.08, s * 0.12);
    ctx.fillRect(-s * 0.56, -s * 0.56, s * 1.12, s * 0.07);
  }
  // Tail lights, bright when braking.
  ctx.fillStyle = brake > 0.3 ? '#ff2a1a' : '#c1121f';
  ctx.fillRect(-s * 0.46, -s * 0.2, s * 0.2, s * 0.07);
  ctx.fillRect(s * 0.26, -s * 0.2, s * 0.2, s * 0.07);
  if (brake > 0.3) {
    ctx.fillStyle = 'rgba(255, 60, 30, 0.35)';
    ctx.beginPath();
    ctx.ellipse(-s * 0.36, -s * 0.16, s * 0.3, s * 0.12, 0, 0, Math.PI * 2);
    ctx.ellipse(s * 0.36, -s * 0.16, s * 0.3, s * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Number plate.
  ctx.fillStyle = '#f5f0e6';
  ctx.fillRect(-s * 0.16, -s * 0.16, s * 0.32, s * 0.11);
  ctx.fillStyle = '#14101f';
  ctx.font = `bold ${Math.max(8, s * 0.1)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(spec.number), 0, -s * 0.1);
  ctx.restore();
}

// The whole road, from the player's bumper to the horizon.
export function renderRoad(ctx, state, time) {
  const { track, position, playerX } = state;
  const baseSegment = findSegment(track, position);
  const basePercent = ((position % SEG) + SEG) % SEG / SEG;
  const playerSegment = findSegment(track, position + CONFIG.playerZ);
  const playerPercent = (((position + CONFIG.playerZ) % SEG) + SEG) % SEG / SEG;
  const playerY = lerp(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);
  const skyOffset = state.skyOffset;
  const sunDip = Math.sin(state.sunPhase) * 14;

  drawSky(ctx, skyOffset, sunDip);

  let maxY = H;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  const drawList = [];

  for (let n = 0; n < CONFIG.drawDistance; n += 1) {
    const segment = track.segments[(baseSegment.index + n) % track.count];
    segment.looped = segment.index < baseSegment.index;
    segment.fog = fogFactor(n);
    segment.clip = maxY;
    const cameraZ = position - (segment.looped ? track.length : 0);
    project(segment.p1, playerX * CONFIG.roadWidth - x, playerY + CONFIG.cameraHeight, cameraZ);
    project(segment.p2, playerX * CONFIG.roadWidth - x - dx, playerY + CONFIG.cameraHeight, cameraZ);
    x += dx;
    dx += segment.curve;
    if (segment.p1.camera.z <= CONFIG.cameraDepth || segment.p2.screen.y >= segment.p1.screen.y || segment.p2.screen.y >= maxY) {
      continue;
    }
    drawGrass(ctx, segment.p1.screen.x, segment.p1.screen.y, segment.p2.screen.x, segment.p2.screen.y, segment, Math.floor(segment.index / CONFIG.rumbleLength) % 2 === 0);
    drawSegment(ctx, segment, segment.p1.screen.x, segment.p1.screen.y, segment.p1.screen.w, segment.p2.screen.x, segment.p2.screen.y, segment.p2.screen.w, Math.floor(segment.index / CONFIG.rumbleLength) % 2 === 0);
    // Fog wash over the far road.
    if (segment.fog < 1) {
      ctx.fillStyle = `rgba(255, 158, 94, ${(1 - segment.fog) * 0.55})`;
      ctx.fillRect(0, segment.p2.screen.y, W, segment.p1.screen.y - segment.p2.screen.y);
    }
    maxY = segment.p2.screen.y;
    // Collect sprites and cars to draw far-to-near after the road.
    for (const sprite of segment.sprites) {
      const spriteScale = segment.p1.screen.scale;
      const spriteX = segment.p1.screen.x + (spriteScale * sprite.offset * CONFIG.roadWidth * W) / 2;
      const spriteY = segment.p1.screen.y;
      drawList.push({ kind: 'sprite', sprite, x: spriteX, y: spriteY, scale: spriteScale * (H / 2), clip: segment.clip, z: n });
    }
    for (const car of segment.cars) {
      const carScale = segment.p1.screen.scale;
      const carX = segment.p1.screen.x + (carScale * car.offset * CONFIG.roadWidth * W) / 2;
      const carY = segment.p1.screen.y;
      // A car's drawn width is 1.16 * s, so s is its world width mapped
      // through the horizontal projection (scale * W/2 per world unit).
      const carS = (carScale * CONFIG.trafficWidth * (W / 2)) / 1.16;
      drawList.push({ kind: 'car', car, x: carX, y: carY, scale: carS, clip: segment.clip, z: n });
    }
  }

  // Far to near so near objects overlap far ones.
  drawList.sort((a, b) => b.z - a.z);
  for (const item of drawList) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, item.clip);
    ctx.clip();
    if (item.kind === 'sprite') {
      drawSprite(ctx, item.sprite, item.x, item.y, item.scale, time);
    } else if (item.scale > 4) {
      drawCar(ctx, item.x, item.y, item.scale, item.car.spec, { brake: item.car.braking ? 1 : 0 });
    }
    ctx.restore();
  }

  // Player car: big, centred, tilted by steering, bouncing with speed.
  const speedRatio = state.speed / CONFIG.maxSpeed;
  const bounce = Math.sin(time * 0.03) * speedRatio * 2.2 + (state.offRoad ? Math.sin(time * 0.11) * 3 : 0);
  drawCar(ctx, W / 2 + state.steerVisual * 26, H - 26, 300, state.playerSpec, {
    tilt: -state.steerVisual * 0.045,
    bounce,
    brake: state.braking ? 1 : 0,
  });

  // Speed lines at full chat.
  if (speedRatio > 0.82 && state.phase === 'racing') {
    ctx.strokeStyle = 'rgba(255, 247, 232, 0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i += 1) {
      const yy = (i * 67 + (time * 2.4) % 67) % H;
      const edge = i % 2 === 0 ? 0 : W;
      const len = 40 + speedRatio * 90;
      ctx.beginPath();
      ctx.moveTo(edge, yy);
      ctx.lineTo(edge === 0 ? len : W - len, yy + 8);
      ctx.stroke();
    }
  }
}

// Screen-space particles: dust, sparks and finish confetti.
export function drawParticles(ctx, particles) {
  for (const p of particles) {
    const life = clamp(p.life / p.maxLife, 0, 1);
    ctx.globalAlpha = life * (p.alpha || 0.85);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(0.5, p.size * (0.4 + (1 - life) * 0.8)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export { W, H };
