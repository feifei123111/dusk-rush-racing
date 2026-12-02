// Dusk Rush — bootstrap and the fixed-step game loop. The loop advances the
// race in 1/60s steps, renders the road, and draws the HUD for the phase
// the race is in. With ?shot=<name> it stages one deterministic scene,
// renders it once, and raises window.__shotReady for the screenshot driver.
import { CONFIG, ROSTER } from './config.js';
import { mulberry32, clamp } from './random.js';
import { buildTrack, findSegment } from './track.js';
import { renderRoad, drawParticles } from './render.js';
import { updatePlayer, updateParticles } from './physics.js';
import { createRace, updateRace, resetRace } from './race.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { drawTitle, drawCountdown, drawHUD, drawResults } from './hud.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;
const shotName = params.get('shot') || null;

const track = buildTrack(seed);
const audio = createAudio();
const input = createInput(canvas);

const state = {
  track,
  seed,
  rng: mulberry32(seed),
  dist: -1000,
  position: 0,
  playerX: 0.55,
  speed: 0,
  steerVisual: 0,
  braking: false,
  offRoad: false,
  shake: 0,
  bumpCooldown: 0,
  particles: [],
  lastDust: 0,
  lastSkid: 0,
  time: 0,
  phase: 'title',
  countdownT: 0,
  countdownLight: -1,
  raceTime: 0,
  lapStart: 0,
  lap: 1,
  lapFloor: -1,
  lapTimes: [],
  bestLap: Infinity,
  cars: createRace(seed),
  playerSpec: ROSTER[0],
  skyOffset: 0.4,
  sunPhase: 0,
  message: '',
  messageT: 0,
  finishRank: 0,
  totalTime: 0,
  audio,
  shotMode: false,
};
state.position = (((state.dist - CONFIG.playerZ) % track.length) + track.length) % track.length;

window.addEventListener('error', (event) => {
  window.__shotError = String(event.message || event.error || 'unknown error');
});

function assignCarsToSegments() {
  for (const segment of track.segments) segment.cars.length = 0;
  for (const car of state.cars) {
    const z = (((car.dist % track.length) + track.length) % track.length);
    findSegment(track, z).cars.push(car);
  }
}

function render() {
  ctx.save();
  if (state.shake > 0.01) {
    const mag = state.shake * 9;
    ctx.translate((state.rng() - 0.5) * mag, (state.rng() - 0.5) * mag);
  }
  renderRoad(ctx, state, state.time);
  drawParticles(ctx, state.particles);
  ctx.restore();
  if (state.phase === 'title') drawTitle(ctx, state);
  else if (state.phase === 'countdown') {
    drawCountdown(ctx, state);
    drawHUD(ctx, state);
  } else if (state.phase === 'racing') drawHUD(ctx, state);
  else if (state.phase === 'finished') drawResults(ctx, state);
}

function update(dt) {
  const edges = input.consumeEdges();
  if (edges.mute) audio.toggleMute();
  if (edges.confirm) audio.ensure();
  if (edges.restart && (state.phase === 'racing' || state.phase === 'finished' || state.phase === 'countdown')) {
    resetRace(state);
  }
  state.time += dt * 1000;
  if (state.messageT > 0) state.messageT -= dt * 1000;

  if (state.phase === 'title') {
    // Attract mode: the camera cruises the circuit behind the grid.
    state.speed = CONFIG.maxSpeed * 0.22;
    state.dist += state.speed * dt;
    state.position = (((state.dist - CONFIG.playerZ) % track.length) + track.length) % track.length;
    state.skyOffset += 0.004 * dt;
    state.sunPhase += dt * 0.01;
    updateRace(state, edges, dt);
    return;
  }
  if (state.phase === 'racing') {
    updatePlayer(state, input, dt);
  } else if (state.phase === 'finished') {
    // Coast to a stop past the line.
    state.speed = Math.max(0, state.speed - CONFIG.maxSpeed * 0.25 * dt);
    state.dist += state.speed * dt;
    state.position = (((state.dist - CONFIG.playerZ) % track.length) + track.length) % track.length;
  }
  updateRace(state, edges, dt);
  updateParticles(state, dt);
  const segment = findSegment(track, state.position + CONFIG.playerZ);
  state.skyOffset += segment.curve * clamp(state.speed / CONFIG.maxSpeed, 0, 1) * dt * 0.55;
  state.sunPhase += dt * 0.01;
  const ratio = clamp(state.speed / CONFIG.maxSpeed, 0, 1);
  audio.setEngine(ratio, input.up && state.phase === 'racing', state.braking && ratio > 0.5);
}

// A staged screenshot renders once and freezes: the frame the driver
// captures is byte-identical on every run with the same seed.
if (shotName) {
  const ok = stageShot(state, shotName);
  if (!ok) {
    window.__shotError = `unknown shot: ${shotName}`;
  } else {
    assignCarsToSegments();
    render();
    window.__shotReady = true;
  }
} else {
  let last = performance.now();
  let accumulator = 0;
  const step = CONFIG.step;
  function frame(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    let guard = 0;
    while (accumulator >= step && guard < 5) {
      update(step);
      accumulator -= step;
      guard += 1;
    }
    assignCarsToSegments();
    render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
