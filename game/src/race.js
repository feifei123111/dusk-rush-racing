// Race direction: the countdown, the three laps, the seven rivals and the
// standings. Positions are plain distance along the loop, so the field
// order is one sort and the finish is one comparison.
import { CONFIG, ROSTER } from './config.js';
import { clamp, mulberry32, range, pick } from './random.js';
import { findSegment } from './track.js';
import { cornerLimit } from './physics.js';

const SEG = CONFIG.segmentLength;

export function createRace(seed) {
  const rng = mulberry32(seed);
  const cars = [];
  // Grid: four rows of two, front row 100 units short of the line, the
  // player at the back in the amber #7. Rows are 300 apart, lanes ±0.55.
  const gridRows = [0, 1, 2, 3];
  let rivalIndex = 0;
  for (const row of gridRows) {
    for (const lane of [-0.55, 0.55]) {
      const isPlayerSlot = row === 3 && lane === 0.55;
      if (isPlayerSlot) continue;
      const spec = ROSTER[1 + rivalIndex];
      rivalIndex += 1;
      cars.push(makeRival(spec, -100 - row * 300, lane, rng));
    }
  }
  return cars;
}

function makeRival(spec, dist, lane, rng) {
  return {
    spec,
    dist,
    offset: lane,
    targetOffset: lane,
    speed: 0,
    lapFloor: -1,
    lapsDone: 0,
    finished: false,
    finishTime: 0,
    braking: false,
    reaction: range(rng, 0.08, 0.45),
    wanderAt: range(rng, 2, 6),
    rng,
  };
}

// The standings, by distance along the loop. The player is a pseudo-car in
// the same sort, so the rank is honest at every instant.
export function standings(state) {
  const entries = state.cars.map((car) => ({ name: car.spec.name, number: car.spec.number, dist: car.dist, car }));
  entries.push({ name: 'YOU', number: 7, dist: state.dist, car: null });
  entries.sort((a, b) => b.dist - a.dist);
  return entries;
}

export function playerRank(state) {
  const order = standings(state);
  return order.findIndex((entry) => entry.car === null) + 1;
}

function updateRival(state, car, dt) {
  if (car.finished) {
    car.speed = Math.max(0, car.speed - CONFIG.maxSpeed * 0.3 * dt);
    car.dist += car.speed * dt;
    return;
  }
  if (state.phase === 'countdown') return;
  if (state.phase === 'racing' && state.raceTime < car.reaction) return;
  if (state.phase !== 'racing' && state.phase !== 'finished') return;
  const z = (((car.dist % state.track.length) + state.track.length) % state.track.length);
  const segment = findSegment(state.track, z);
  let target = CONFIG.maxSpeed * car.spec.topSpeed * cornerLimit(segment);
  // Rubber banding: the field stays close for a whole race.
  const gap = car.dist - state.dist;
  if (gap > state.track.length * 0.35) target *= 0.965;
  if (gap < -state.track.length * 0.35) target *= 1.035;
  // Do not run into the car ahead: lift and pick another lane.
  for (const other of state.cars) {
    if (other === car || other.finished) continue;
    const dz = other.dist - car.dist;
    if (dz > 0 && dz < 420 && Math.abs(other.offset - car.offset) < 0.45) {
      target = Math.min(target, other.speed * 0.97);
      if (car.wanderAt <= state.raceTime) {
        car.targetOffset = pick(car.rng, [-0.6, 0, 0.6].filter((lane) => Math.abs(lane - other.offset) > 0.4));
        car.wanderAt = state.raceTime + range(car.rng, 3, 7);
      }
    }
  }
  // Wander between lanes, and drift to the inside of bends.
  if (state.raceTime > car.wanderAt) {
    const inside = -Math.sign(segment.curve) * 0.55;
    car.targetOffset = pick(car.rng, [-0.6, 0, 0.6, inside]);
    car.wanderAt = state.raceTime + range(car.rng, 3, 8);
  }
  car.offset += (car.targetOffset - car.offset) * Math.min(1, dt * 1.4);
  const accelRate = CONFIG.accel * car.spec.accel;
  if (car.speed < target) car.speed = Math.min(target, car.speed + accelRate * dt);
  else car.speed = Math.max(target, car.speed + CONFIG.braking * 0.5 * dt);
  car.braking = car.speed > target + 400;
  car.dist += car.speed * dt;
  const floor = car.dist < 0 ? -1 : Math.floor(car.dist / state.track.length);
  if (floor > car.lapFloor) {
    if (car.lapFloor >= 0) car.lapsDone += 1;
    car.lapFloor = floor;
    if (car.lapsDone >= CONFIG.totalLaps) {
      car.finished = true;
      car.finishTime = state.raceTime;
    }
  }
}

export function updateRace(state, input, dt) {
  if (state.phase === 'title') {
    if (input.confirm) {
      state.phase = 'countdown';
      state.countdownT = 0;
      state.audio?.countdown();
    }
    return;
  }
  if (state.phase === 'countdown') {
    state.countdownT += dt;
    const light = Math.floor(state.countdownT);
    if (light !== state.countdownLight) {
      state.countdownLight = light;
      state.audio?.beep(light >= 3 ? 880 : 440);
    }
    if (state.countdownT >= 3) {
      state.phase = 'racing';
      state.raceTime = 0;
      state.lapStart = 0;
      state.message = 'GO!';
      state.messageT = 1200;
      state.audio?.beep(880);
    }
    // Rivals creep on the grid as the lights go out.
    for (const car of state.cars) updateRival(state, car, dt);
    return;
  }
  if (state.phase === 'racing') {
    state.raceTime += dt;
    for (const car of state.cars) updateRival(state, car, dt);
    // Lap bookkeeping for the player.
    const floor = state.dist < 0 ? -1 : Math.floor(state.dist / state.track.length);
    if (floor > state.lapFloor) {
      if (state.lapFloor >= 0) {
        const lapTime = state.raceTime - state.lapStart;
        state.lapTimes.push(lapTime);
        state.bestLap = Math.min(state.bestLap, lapTime);
        state.lapStart = state.raceTime;
        state.audio?.chime();
        if (state.lap === CONFIG.totalLaps) {
          state.message = 'FINAL LAP';
          state.messageT = 1800;
        }
      }
      state.lapFloor = floor;
      state.lap = clamp(floor + 1, 1, CONFIG.totalLaps);
    }
    if (floor >= CONFIG.totalLaps) {
      state.phase = 'finished';
      state.finishRank = playerRank(state);
      state.totalTime = state.raceTime;
      state.audio?.fanfare();
      for (let i = 0; i < 90; i += 1) {
        state.particles.push({
          x: 120 + state.rng() * 1040,
          y: -20 - state.rng() * 120,
          vx: (state.rng() - 0.5) * 60,
          vy: 90 + state.rng() * 120,
          size: 3 + state.rng() * 5,
          color: pick(state.rng, ['#ff7a1a', '#ffd23e', '#2ec4b6', '#f72585', '#fff7e8']),
          life: 1600 + state.rng() * 900,
          maxLife: 2500,
          alpha: 1,
        });
      }
    }
    return;
  }
  if (state.phase === 'finished') {
    for (const car of state.cars) updateRival(state, car, dt);
    if (input.confirm) {
      resetRace(state);
    }
  }
}

export function resetRace(state) {
  const seed = state.seed;
  state.cars = createRace(seed);
  state.dist = -1000;
  state.position = (((state.dist - CONFIG.playerZ) % state.track.length) + state.track.length) % state.track.length;
  state.playerX = 0.55;
  state.speed = 0;
  state.phase = 'countdown';
  state.countdownT = 0;
  state.countdownLight = -1;
  state.raceTime = 0;
  state.lapStart = 0;
  state.lap = 1;
  state.lapFloor = -1;
  state.lapTimes = [];
  state.bestLap = Infinity;
  state.particles = [];
  state.message = '';
  state.messageT = 0;
}
