// Player physics: acceleration, braking, steering against the curve, the
// off-road penalty, and the bump when the player clips a rival. All of it
// runs on the fixed step so a replay of the same inputs is identical.
import { CONFIG } from './config.js';
import { clamp } from './random.js';
import { findSegment } from './track.js';

const SEG = CONFIG.segmentLength;

export function speedRatio(state) {
  return state.speed / CONFIG.maxSpeed;
}

// How fast the car may go through this bend: tight corners reward braking
// early, and the limit is visible in the speed the car actually holds.
export function cornerLimit(segment) {
  const bend = Math.abs(segment.curve);
  if (bend < 0.5) return 1;
  if (bend < 2.5) return 0.86;
  if (bend < 4) return 0.68;
  return 0.52;
}

export function updatePlayer(state, input, dt) {
  const segment = findSegment(state.track, state.position + CONFIG.playerZ);
  const ratio = speedRatio(state);
  const limit = cornerLimit(segment);

  if (input.up) {
    state.speed += CONFIG.accel * dt;
  } else if (input.down) {
    state.speed += CONFIG.braking * dt;
  } else {
    state.speed += CONFIG.decel * dt;
  }
  // The bend itself scrubs speed when the driver stays flat out.
  if (ratio > limit) {
    state.speed += CONFIG.braking * 0.55 * dt * (ratio - limit) * 3;
  }
  state.offRoad = Math.abs(state.playerX) > 1;
  if (state.offRoad) {
    if (state.speed > CONFIG.offRoadLimit) {
      state.speed += CONFIG.offRoadDecel * dt;
    }
    state.shake = Math.max(state.shake, 0.35);
    if (state.speed > 800 && state.time - (state.lastDust || 0) > 70) {
      state.lastDust = state.time;
      spawnDust(state);
    }
  }
  state.speed = clamp(state.speed, 0, CONFIG.maxSpeed);

  // Steering: sharper at low speed, the curve shoving the car outwards.
  const dx = dt * 2.1 * ratio;
  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  state.playerX += dx * steer;
  state.playerX -= dx * ratio * segment.curve * CONFIG.centrifugal;
  state.playerX = clamp(state.playerX, -2.4, 2.4);
  state.steerVisual = state.steerVisual * 0.8 + steer * 0.2;
  state.braking = input.down || (input.up && ratio > limit + 0.08);

  // Skid dust when the driver brakes hard into a bend.
  if (state.braking && ratio > 0.55 && state.time - (state.lastSkid || 0) > 90) {
    state.lastSkid = state.time;
    spawnSkid(state);
  }

  // dist is the player's unwrapped lap distance; position is the camera's
  // looped z, one playerZ behind the player, which is what the renderer walks.
  state.dist += state.speed * dt;
  state.position = (((state.dist - CONFIG.playerZ) % state.track.length) + state.track.length) % state.track.length;

  // Collisions with the traffic ahead. Distances wrap around the loop, so
  // the gap is measured the short way around.
  for (const car of state.cars) {
    if (car.finished) continue;
    const raw = car.dist - state.dist;
    const half = state.track.length / 2;
    const dz = ((raw + half) % state.track.length + state.track.length) % state.track.length - half;
    if (Math.abs(dz) < 190 && Math.abs(car.offset - state.playerX) < 0.42) {
      if (state.speed > car.speed) {
        state.speed = car.speed * 0.55;
        state.shake = 1;
        state.playerX += (state.playerX < car.offset ? -1 : 1) * 0.22;
        spawnSparks(state);
        state.bumpCooldown = 500;
      }
    }
  }
  if (state.bumpCooldown > 0) state.bumpCooldown -= dt * 1000;
}

function spawnDust(state) {
  const rng = state.rng;
  for (let i = 0; i < 3; i += 1) {
    state.particles.push({
      x: 640 + (state.playerX * 300 + (rng() - 0.5) * 160),
      y: 690 - rng() * 20,
      vx: (rng() - 0.5) * 30,
      vy: -30 - rng() * 50,
      size: 5 + rng() * 9,
      color: '#d9c49a',
      life: 500 + rng() * 300,
      maxLife: 800,
      alpha: 0.6,
    });
  }
}

function spawnSkid(state) {
  const rng = state.rng;
  state.particles.push({
    x: 640 + state.playerX * 300 - 130,
    y: 692,
    vx: -20,
    vy: -12,
    size: 4 + rng() * 4,
    color: '#8d8578',
    life: 350,
    maxLife: 350,
    alpha: 0.7,
  });
  state.particles.push({
    x: 640 + state.playerX * 300 + 130,
    y: 692,
    vx: 20,
    vy: -12,
    size: 4 + rng() * 4,
    color: '#8d8578',
    life: 350,
    maxLife: 350,
    alpha: 0.7,
  });
}

function spawnSparks(state) {
  const rng = state.rng;
  for (let i = 0; i < 14; i += 1) {
    state.particles.push({
      x: 640 + (rng() - 0.5) * 260,
      y: 560 + rng() * 90,
      vx: (rng() - 0.5) * 260,
      vy: -60 - rng() * 160,
      size: 2 + rng() * 3,
      color: rng() > 0.5 ? '#ffd23e' : '#ff7a1a',
      life: 300 + rng() * 250,
      maxLife: 550,
      alpha: 1,
    });
  }
}

export function updateParticles(state, dt) {
  const step = dt * 1000;
  for (const p of state.particles) {
    p.life -= step;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 60 * dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.4);
}
