// Dusk Rush — every number that tunes the game lives here, so a balance
// change is one edit and the track itself reads like a race director's notes.
export const CONFIG = {
  canvasWidth: 1280,
  canvasHeight: 720,
  segmentLength: 200,
  rumbleLength: 3,
  lanes: 3,
  roadWidth: 2300,
  cameraHeight: 1080,
  fieldOfView: 100,
  cameraDepth: 1 / Math.tan(((100 / 2) * Math.PI) / 180),
  drawDistance: 210,
  playerZ: 1080,
  totalLaps: 3,
  fogDensity: 5,
  maxSpeed: 200 * 58,
  accel: (200 * 58) / 4.2,
  braking: -(200 * 58) * 0.9,
  decel: -(200 * 58) / 6,
  offRoadDecel: -(200 * 58) / 1.1,
  offRoadLimit: (200 * 58) / 4.5,
  centrifugal: 0.32,
  playerWidth: 800,
  trafficWidth: 800,
  step: 1 / 60,
};

// Amber Coast Circuit, driven clockwise. Each section is
// [enter, hold, leave, curve, hill] in segments; curve is signed (right is
// positive), hill is the elevation change per segment while climbing.
// The circuit hugs a sunset coast: a long sea-side straight, a hairpin cut
// through the palms, and a final chicane back onto the main straight.
export const TRACK_SECTIONS = [
  { name: 'main straight', enter: 25, hold: 25, leave: 0, curve: 0, hill: 0, zone: 'grandstand' },
  { name: 'sunset sweeper', enter: 25, hold: 35, leave: 25, curve: 2, hill: 0, zone: 'coast' },
  { name: 'palm straight', enter: 15, hold: 15, leave: 0, curve: 0, hill: 0, zone: 'coast' },
  { name: 'hairpin', enter: 20, hold: 30, leave: 20, curve: -5, hill: 0, zone: 'palms' },
  { name: 'sea straight', enter: 20, hold: 20, leave: 0, curve: 0, hill: 0, zone: 'coast' },
  { name: 'coast esses', enter: 15, hold: 15, leave: 15, curve: 3, hill: 0, zone: 'coast' },
  { name: 'coast esses', enter: 15, hold: 15, leave: 15, curve: -3, hill: 0, zone: 'coast' },
  { name: 'cliff climb', enter: 20, hold: 30, leave: 20, curve: 0, hill: 22, zone: 'cliff' },
  { name: 'ridge sweeper', enter: 30, hold: 40, leave: 30, curve: 2, hill: -14, zone: 'cliff' },
  { name: 'back straight', enter: 25, hold: 25, leave: 0, curve: 0, hill: 0, zone: 'palms' },
  { name: 'chicane', enter: 10, hold: 10, leave: 10, curve: -2, hill: 0, zone: 'grandstand' },
  { name: 'chicane', enter: 10, hold: 10, leave: 10, curve: 2, hill: 0, zone: 'grandstand' },
  { name: 'home straight', enter: 20, hold: 20, leave: 0, curve: 0, hill: 0, zone: 'grandstand' },
];

// The eight-car field. The player is the amber #7 "Dusk"; every rival has
// its own colour, silhouette and temperament, so the field reads at a glance
// and no two cars drive the same line.
export const ROSTER = [
  { number: 7, name: 'DUSK', body: '#ff7a1a', trim: '#ffd23e', shape: 'coupe', topSpeed: 1.0, accel: 1.0, skill: 1.0, player: true },
  { number: 44, name: 'VELOCE', body: '#e63946', trim: '#ffffff', shape: 'coupe', topSpeed: 0.985, accel: 0.99, skill: 0.97, player: false },
  { number: 12, name: 'MISTRAL', body: '#2ec4b6', trim: '#e0fbfc', shape: 'hatch', topSpeed: 0.97, accel: 1.02, skill: 0.94, player: false },
  { number: 23, name: 'KESTREL', body: '#4361ee', trim: '#b8c0ff', shape: 'openwheel', topSpeed: 1.0, accel: 0.96, skill: 0.98, player: false },
  { number: 88, name: 'BRAMBLE', body: '#f4a261', trim: '#2b2d42', shape: 'truck', topSpeed: 0.94, accel: 0.94, skill: 0.9, player: false },
  { number: 5, name: 'LUMEN', body: '#f72585', trim: '#ffc6ff', shape: 'coupe', topSpeed: 0.975, accel: 1.0, skill: 0.95, player: false },
  { number: 31, name: 'ORION', body: '#80ed99', trim: '#22577a', shape: 'hatch', topSpeed: 0.96, accel: 0.98, skill: 0.92, player: false },
  { number: 66, name: 'SABLE', body: '#6c757d', trim: '#ffbe0b', shape: 'openwheel', topSpeed: 0.99, accel: 0.97, skill: 0.96, player: false },
];

// Dusk palette: the whole game is graded one sunset, so the road, grass and
// sky never fight each other.
export const PALETTE = {
  skyTop: '#2b1055',
  skyMid: '#7597de',
  skyLow: '#ff9e5e',
  sunCore: '#fff3b0',
  sunGlow: '#ff8c42',
  sea: '#2a6f97',
  seaGlint: '#ffc46b',
  mountainFar: '#5b4a8a',
  mountainNear: '#3d2b63',
  grassLight: '#7a9e4b',
  grassDark: '#6b8f3e',
  sandLight: '#e8c07d',
  sandDark: '#d9ae66',
  roadLight: '#5a5566',
  roadDark: '#514c5e',
  rumbleLight: '#f5f0e6',
  rumbleDark: '#c0392b',
  lane: '#f5f0e6',
  hudInk: '#fff7e8',
  hudDim: '#ffd9a0',
  hudAccent: '#ff7a1a',
};
