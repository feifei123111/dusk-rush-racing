// Deterministic screenshot scenes: ?shot=<name>&seed=<n> stages an exact
// race state — same seed, same frame — so the four screenshots are real
// renders of the game and reproducible on any machine.
import { CONFIG } from './config.js';
import { pick } from './random.js';

const SEG = CONFIG.segmentLength;

function placeRival(car, dist, offset, speed, trackLength) {
  car.dist = dist;
  car.offset = offset;
  car.targetOffset = offset;
  car.speed = speed;
  car.lapFloor = dist < 0 ? -1 : Math.floor(dist / trackLength);
  car.finished = false;
}

function seedConfetti(state, count) {
  for (let i = 0; i < count; i += 1) {
    state.particles.push({
      x: 120 + state.rng() * 1040,
      y: 60 + state.rng() * 420,
      vx: (state.rng() - 0.5) * 40,
      vy: 20 + state.rng() * 60,
      size: 3 + state.rng() * 5,
      color: pick(state.rng, ['#ff7a1a', '#ffd23e', '#2ec4b6', '#f72585', '#fff7e8']),
      life: 1200 + state.rng() * 800,
      maxLife: 2000,
      alpha: 1,
    });
  }
}

function seedSkid(state) {
  for (let i = 0; i < 10; i += 1) {
    state.particles.push({
      x: 640 + state.playerX * 300 - 130 + (state.rng() - 0.5) * 40,
      y: 660 + state.rng() * 30,
      vx: -10 - state.rng() * 20,
      vy: -8 - state.rng() * 14,
      size: 4 + state.rng() * 6,
      color: '#8d8578',
      life: 420,
      maxLife: 420,
      alpha: 0.75,
    });
  }
}

// The four scenes, in the order they ship as screenshots/1..4.
export const SHOT_NAMES = ['cover', 'race', 'corner', 'finish'];

export function stageShot(state, name) {
  const L = state.track.length;
  state.shotMode = true;
  state.particles = [];
  if (name === 'cover') {
    // The grid at dusk: all three lights lit, the field ahead, the gantry
    // overhead and the sun on the sea.
    state.phase = 'countdown';
    state.dist = -1000;
    state.position = (((state.dist - CONFIG.playerZ) % L) + L) % L;
    state.playerX = 0.55;
    state.speed = 0;
    state.countdownT = 2.9;
    state.countdownLight = 2;
    state.raceTime = 0;
    state.lap = 1;
    state.lapFloor = -1;
    state.lapTimes = [];
    state.bestLap = Infinity;
    state.skyOffset = 0.4;
    state.cars.forEach((car) => {
      car.speed = 0;
      car.lapFloor = -1;
    });
  } else if (name === 'race') {
    // Lap 2 on the coast esses: the player dives past two rivals at speed,
    // one more alongside, the sea glittering to the right.
    state.phase = 'racing';
    state.dist = L + Math.floor(L * 0.45);
    state.position = (((state.dist - CONFIG.playerZ) % L) + L) % L;
    state.playerX = -0.35;
    state.speed = CONFIG.maxSpeed * 0.9;
    state.steerVisual = -0.4;
    state.raceTime = 41.2;
    state.lapStart = 25.431;
    state.lap = 2;
    state.lapFloor = 1;
    state.lapTimes = [25.431];
    state.bestLap = 25.431;
    state.skyOffset = 2.1;
    const deltas = [650, 760, 500, 1500, 2600, 1200, 3400];
    const offsets = [0.35, -0.5, -0.75, 0.55, -0.2, 0.6, 0.1];
    state.cars.forEach((car, i) => {
      placeRival(car, state.dist + deltas[i], offsets[i], CONFIG.maxSpeed * (0.86 + i * 0.008), L);
    });
  } else if (name === 'corner') {
    // Deep in the hairpin: hard on the brakes, drifting wide, skid dust
    // hanging in the sunset air.
    state.phase = 'racing';
    state.dist = 200 * SEG;
    state.position = (((state.dist - CONFIG.playerZ) % L) + L) % L;
    state.playerX = 0.78;
    state.speed = CONFIG.maxSpeed * 0.5;
    state.steerVisual = 0.9;
    state.braking = true;
    state.raceTime = 58.7;
    state.lapStart = 25.431;
    state.lap = 2;
    state.lapFloor = 1;
    state.lapTimes = [25.431];
    state.bestLap = 25.431;
    state.skyOffset = 3.4;
    const deltas = [300, 900, 700, 1800, 1400, 2400, 3200];
    const offsets = [-0.4, 0.5, -0.6, 0.2, 0.55, -0.1, 0.6];
    state.cars.forEach((car, i) => {
      placeRival(car, state.dist + deltas[i], offsets[i], CONFIG.maxSpeed * (0.5 + (i % 3) * 0.08), L);
    });
    seedSkid(state);
  } else if (name === 'finish') {
    // Across the line: P2, confetti falling, the results sheet up.
    state.phase = 'finished';
    state.dist = 3 * L + 60;
    state.position = (((state.dist - CONFIG.playerZ) % L) + L) % L;
    state.playerX = 0.1;
    state.speed = CONFIG.maxSpeed * 0.35;
    state.raceTime = 76.842;
    state.totalTime = 76.842;
    state.lap = 3;
    state.lapFloor = 3;
    state.lapTimes = [25.431, 25.902, 25.509];
    state.bestLap = 25.431;
    state.finishRank = 2;
    state.skyOffset = 0.4;
    const deltas = [900, -400, -1400, -2600, -1100, -3400, -4200];
    const offsets = [0.4, -0.3, -0.55, 0.55, 0.2, -0.2, 0.5];
    state.cars.forEach((car, i) => {
      placeRival(car, state.dist + deltas[i], offsets[i], CONFIG.maxSpeed * 0.3, L);
      if (i === 0) car.finished = true;
    });
    seedConfetti(state, 70);
  } else {
    return false;
  }
  state.time = 0;
  return true;
}
