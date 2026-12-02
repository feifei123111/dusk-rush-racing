// Amber Coast Circuit: turns the section list into the segment ribbon the
// renderer walks, and plants every roadside object with the seeded RNG so
// the circuit is identical for every player and every screenshot.
import { CONFIG, TRACK_SECTIONS } from './config.js';
import { mulberry32, range, pick } from './random.js';

const SEG = CONFIG.segmentLength;

function easeIn(a, b, t) {
  return a + (b - a) * t * t;
}
function easeOut(a, b, t) {
  return a + (b - a) * (1 - (1 - t) * (1 - t));
}
function easeInOut(a, b, t) {
  return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { x: 0, y, z: n * SEG }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEG }, camera: {}, screen: {} },
    sprites: [],
    cars: [],
    fog: 0,
    clip: 0,
    zone: 'coast',
    sand: false,
  });
}

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addRoad(segments, enter, hold, leave, curve, hill) {
  const startY = lastY(segments);
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, easeIn(0, curve, n / enter), easeInOut(startY, startY + hill, n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve, easeInOut(startY, startY + hill, (enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, startY + hill, (enter + hold + n) / total));
  }
}

// Roadside dressing. Coast zones get palms and sea-side billboards, the
// grandstand zone gets stands and flags, the cliff zone gets pines and
// rocks; every placement is seeded so screenshots are reproducible.
function decorate(segments, seed) {
  const rng = mulberry32(seed);
  const BILLBOARDS = ['DUSK RUSH', 'AMBER COAST', 'SUNSET GP', 'TURBO PALM', 'COAST COLA', 'LAP 3'];
  segments.forEach((seg, i) => {
    const zone = seg.zone;
    const roll = rng();
    if (zone === 'grandstand') {
      if (i % 4 === 0) seg.sprites.push({ kind: 'stand', offset: -2.4, variant: Math.floor(rng() * 2) });
      if (i % 4 === 2) seg.sprites.push({ kind: 'stand', offset: 2.4, variant: Math.floor(rng() * 2) });
      if (i % 6 === 0) seg.sprites.push({ kind: 'flag', offset: -1.7, variant: Math.floor(rng() * 3) });
      if (i % 6 === 3) seg.sprites.push({ kind: 'flag', offset: 1.7, variant: Math.floor(rng() * 3) });
    } else if (zone === 'coast') {
      if (roll < 0.32) seg.sprites.push({ kind: 'palm', offset: range(rng, -3.4, -2.1), variant: Math.floor(rng() * 3) });
      if (roll > 0.72) seg.sprites.push({ kind: 'palm', offset: range(rng, 2.1, 3.4), variant: Math.floor(rng() * 3) });
      if (i % 24 === 12) seg.sprites.push({ kind: 'billboard', offset: -2.8, text: pick(rng, BILLBOARDS) });
      if (i % 30 === 20) seg.sprites.push({ kind: 'billboard', offset: 2.8, text: pick(rng, BILLBOARDS) });
      seg.sand = true;
    } else if (zone === 'palms') {
      if (roll < 0.45) seg.sprites.push({ kind: 'palm', offset: range(rng, -3.6, -2.0), variant: Math.floor(rng() * 3) });
      if (roll > 0.55) seg.sprites.push({ kind: 'palm', offset: range(rng, 2.0, 3.6), variant: Math.floor(rng() * 3) });
      if (i % 18 === 9) seg.sprites.push({ kind: 'billboard', offset: range(rng, -3.0, 3.0) > 0 ? 2.9 : -2.9, text: pick(rng, BILLBOARDS) });
    } else if (zone === 'cliff') {
      if (roll < 0.4) seg.sprites.push({ kind: 'pine', offset: range(rng, -3.8, -2.2), variant: Math.floor(rng() * 2) });
      if (roll > 0.62) seg.sprites.push({ kind: 'pine', offset: range(rng, 2.2, 3.8), variant: Math.floor(rng() * 2) });
      if (roll > 0.86) seg.sprites.push({ kind: 'rock', offset: range(rng, -4.2, 4.2), variant: 0 });
    }
  });
  // The start gantry straddles the finish line on segment 2.
  segments[2].sprites.push({ kind: 'gantry', offset: 0, variant: 0 });
}

export function buildTrack(seed) {
  const segments = [];
  for (const section of TRACK_SECTIONS) {
    addRoad(segments, section.enter, section.hold, section.leave, section.curve, section.hill);
  }
  // Tag each segment with its section's zone.
  let cursor = 0;
  for (const section of TRACK_SECTIONS) {
    const count = section.enter + section.hold + section.leave;
    for (let i = 0; i < count; i += 1) {
      if (segments[cursor]) segments[cursor].zone = section.zone;
      cursor += 1;
    }
  }
  decorate(segments, seed);
  return {
    segments,
    length: segments.length * SEG,
    count: segments.length,
  };
}

export function findSegment(track, z) {
  const n = Math.floor(z / SEG) % track.count;
  return track.segments[(n + track.count) % track.count];
}

// Plan-view outline of the circuit for the minimap: walk the segments,
// integrating the curve into a heading, and record the path.
export function trackOutline(track) {
  const points = [];
  let x = 0;
  let z = 0;
  let heading = 0;
  for (const seg of track.segments) {
    heading += seg.curve * 0.012;
    x += Math.sin(heading) * SEG * 0.02;
    z += Math.cos(heading) * SEG * 0.02;
    points.push({ x, z });
  }
  return points;
}
