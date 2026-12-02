// Everything drawn on top of the road: the title card, the countdown
// lights, the race HUD with its minimap, and the results sheet. The HUD
// stays on the frame edges and never covers the road ahead.
import { CONFIG, PALETTE, ROSTER } from './config.js';
import { clamp } from './random.js';
import { trackOutline } from './track.js';
import { standings, playerRank } from './race.js';

const W = CONFIG.canvasWidth;
const H = CONFIG.canvasHeight;

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(20, 12, 40, ${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 210, 62, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 'bold') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function shadowText(ctx, str, x, y, size, color, align = 'center', weight = 'bold') {
  ctx.fillStyle = 'rgba(10, 6, 24, 0.6)';
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x + 2, y + 3);
  text(ctx, str, x, y, size, color, align, weight);
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(26, 11, 46, 0.45)';
  ctx.fillRect(0, 0, W, H);
  shadowText(ctx, 'DUSK RUSH', W / 2, H * 0.30, 96, PALETTE.hudInk);
  shadowText(ctx, 'AMBER COAST GRAND PRIX', W / 2, H * 0.30 + 62, 30, PALETTE.hudAccent);
  text(ctx, '3 laps · 8 cars · one sunset', W / 2, H * 0.30 + 104, 20, PALETTE.hudDim, 'center', 'normal');
  panel(ctx, W / 2 - 300, H * 0.52, 600, 132);
  text(ctx, '↑ / W  accelerate      ↓ / S  brake', W / 2, H * 0.52 + 30, 21, PALETTE.hudInk);
  text(ctx, '← → / A D  steer      R  restart      M  mute', W / 2, H * 0.52 + 66, 21, PALETTE.hudInk);
  text(ctx, 'First across the line after 3 laps wins.', W / 2, H * 0.52 + 102, 18, PALETTE.hudDim, 'center', 'normal');
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 0.004);
  ctx.globalAlpha = pulse;
  shadowText(ctx, 'PRESS ENTER OR CLICK TO RACE', W / 2, H * 0.76, 30, '#ffd23e');
  ctx.globalAlpha = 1;
  text(ctx, 'A complete original racing game — no network, no files beyond this folder.', W / 2, H - 26, 15, 'rgba(255, 247, 232, 0.6)', 'center', 'normal');
}

export function drawCountdown(ctx, state) {
  const cx = W / 2;
  const cy = H * 0.30;
  const lit = clamp(Math.floor(state.countdownT) + 1, 0, 3);
  for (let i = 0; i < 3; i += 1) {
    const x = cx + (i - 1) * 92;
    ctx.fillStyle = 'rgba(20, 12, 40, 0.8)';
    ctx.beginPath();
    ctx.arc(x, cy, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 247, 232, 0.5)';
    ctx.lineWidth = 3;
    ctx.stroke();
    if (i < lit) {
      ctx.fillStyle = '#ff2a1a';
      ctx.beginPath();
      ctx.arc(x, cy, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 120, 90, 0.5)';
      ctx.beginPath();
      ctx.arc(x, cy, 32, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (state.countdownT >= 0.2) {
    const n = 3 - Math.floor(state.countdownT);
    if (n > 0) shadowText(ctx, String(n), cx, cy + 92, 54, PALETTE.hudInk);
  }
}

export function drawMessage(ctx, state) {
  if (state.messageT <= 0 || !state.message) return;
  const alpha = clamp(state.messageT / 500, 0, 1);
  ctx.globalAlpha = alpha;
  shadowText(ctx, state.message, W / 2, H * 0.42, 64, '#ffd23e');
  ctx.globalAlpha = 1;
}

let outlineCache = null;
function minimap(ctx, state) {
  if (!outlineCache) outlineCache = trackOutline(state.track);
  const mw = 210;
  const mh = 132;
  const mx = W - mw - 18;
  const my = H - mh - 18;
  panel(ctx, mx - 8, my - 8, mw + 16, mh + 16, 0.66);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const p of outlineCache) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minZ = Math.min(minZ, p.z);
    maxZ = Math.max(maxZ, p.z);
  }
  const scale = Math.min(mw / (maxX - minX), mh / (maxZ - minZ)) * 0.92;
  const ox = mx + mw / 2 - ((minX + maxX) / 2) * scale;
  const oy = my + mh / 2 - ((minZ + maxZ) / 2) * scale;
  ctx.strokeStyle = 'rgba(255, 247, 232, 0.85)';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  outlineCache.forEach((p, i) => {
    const x = ox + p.x * scale;
    const y = oy + p.z * scale;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  // Start line tick.
  ctx.strokeStyle = PALETTE.hudAccent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  const s0 = outlineCache[0];
  ctx.moveTo(ox + s0.x * scale - 6, oy + s0.z * scale);
  ctx.lineTo(ox + s0.x * scale + 6, oy + s0.z * scale);
  ctx.stroke();
  // Dots: rivals pale, the player amber and bigger.
  const order = standings(state);
  for (const entry of order) {
    const progress = (((entry.dist % state.track.length) + state.track.length) % state.track.length) / state.track.length;
    const idx = Math.floor(progress * (outlineCache.length - 1));
    const p = outlineCache[idx];
    const x = ox + p.x * scale;
    const y = oy + p.z * scale;
    ctx.fillStyle = entry.car === null ? '#ff7a1a' : 'rgba(255, 247, 232, 0.9)';
    ctx.beginPath();
    ctx.arc(x, y, entry.car === null ? 6 : 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, 'AMBER COAST', mx + mw / 2, my - 20, 13, PALETTE.hudDim, 'center', 'normal');
}

export function drawHUD(ctx, state) {
  const rank = playerRank(state);
  const kmh = Math.round((state.speed / CONFIG.maxSpeed) * 322);
  // Top-left: position.
  panel(ctx, 16, 14, 150, 64, 0.72);
  text(ctx, `P${rank}/8`, 91, 40, 34, rank <= 3 ? '#ffd23e' : PALETTE.hudInk);
  text(ctx, ROSTER[0].name, 91, 64, 13, PALETTE.hudDim, 'center', 'normal');
  // Top-centre: lap.
  panel(ctx, W / 2 - 90, 14, 180, 64, 0.72);
  text(ctx, `LAP ${state.lap}/${CONFIG.totalLaps}`, W / 2, 40, 30, PALETTE.hudInk);
  const lapProgress = clamp((((state.dist % state.track.length) + state.track.length) % state.track.length) / state.track.length, 0, 1);
  ctx.fillStyle = 'rgba(255, 247, 232, 0.25)';
  ctx.fillRect(W / 2 - 74, 62, 148, 6);
  ctx.fillStyle = PALETTE.hudAccent;
  ctx.fillRect(W / 2 - 74, 62, 148 * lapProgress, 6);
  // Top-right: times.
  panel(ctx, W - 216, 14, 200, 64, 0.72);
  text(ctx, formatTime(state.raceTime), W - 116, 36, 26, PALETTE.hudInk);
  text(ctx, `BEST ${formatTime(state.bestLap)}`, W - 116, 62, 14, PALETTE.hudDim, 'center', 'normal');
  // Bottom-left: speed.
  shadowText(ctx, String(kmh), 24, H - 78, 72, PALETTE.hudInk, 'left');
  text(ctx, 'km/h', 24, H - 26, 18, PALETTE.hudDim, 'left', 'normal');
  if (state.offRoad) {
    shadowText(ctx, 'OFF TRACK', W / 2, H - 120, 26, '#ff9e5e');
  }
  minimap(ctx, state);
  drawMessage(ctx, state);
  if (state.audio && state.audio.muted) {
    text(ctx, 'MUTED', W - 24, H - 168, 14, PALETTE.hudDim, 'right', 'normal');
  }
}

export function drawResults(ctx, state) {
  ctx.fillStyle = 'rgba(26, 11, 46, 0.55)';
  ctx.fillRect(0, 0, W, H);
  const order = standings(state);
  const px = W / 2 - 320;
  const py = H * 0.13;
  panel(ctx, px, py, 640, 480);
  shadowText(ctx, state.finishRank === 1 ? 'YOU WIN!' : 'FINISH!', W / 2, py + 52, 56, '#ffd23e');
  text(ctx, `You finished P${state.finishRank} of 8 — ${formatTime(state.totalTime)}`, W / 2, py + 100, 24, PALETTE.hudInk, 'center', 'normal');
  text(ctx, `Best lap ${formatTime(state.bestLap)}`, W / 2, py + 132, 19, PALETTE.hudDim, 'center', 'normal');
  let y = py + 178;
  order.forEach((entry, i) => {
    const isPlayer = entry.car === null;
    const label = `P${i + 1}   #${entry.number}  ${entry.name}`;
    text(ctx, label, W / 2 - 220, y, 21, isPlayer ? '#ff7a1a' : PALETTE.hudInk, 'left');
    const gap = entry.dist - state.dist;
    const gapSeconds = gap / (CONFIG.maxSpeed * 0.75);
    const gapText = isPlayer ? 'YOU' : gap > 0 ? `+${gapSeconds.toFixed(2)}s` : `${gapSeconds.toFixed(2)}s`;
    text(ctx, gapText, W / 2 + 220, y, 19, isPlayer ? '#ff7a1a' : PALETTE.hudDim, 'right', 'normal');
    y += 30;
  });
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 0.004);
  ctx.globalAlpha = pulse;
  shadowText(ctx, 'PRESS ENTER TO RACE AGAIN', W / 2, py + 440, 24, '#ffd23e');
  ctx.globalAlpha = 1;
}
