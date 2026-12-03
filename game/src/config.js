// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How many laps make a race. */
export const TOTAL_LAPS = 3;

/** The track ribbon: half-width of the asphalt, in pixels. */
export const TRACK_HALF_WIDTH = 52;

export const CAR = {
  /** Collision radius, in pixels. */
  radius: 19,
  /** Body length / width, in pixels. */
  length: 44,
  width: 22,
  /** Forward acceleration, px/s^2. */
  accel: 470,
  /** Braking deceleration, px/s^2. */
  brake: 760,
  /** Top speed on asphalt, px/s (about 190 km/h on the readout). */
  topSpeed: 525,
  /** Top speed in reverse, px/s. */
  reverseSpeed: 130,
  /** Steering rate at full lock, rad/s, scaled by speed in the world step. */
  steerRate: 2.9,
  /** How fast sideways slide is scrubbed off on asphalt (per second). */
  grip: 7.5,
  /** Grip on the grass (less, so the car slides). */
  grassGrip: 3.0,
  /** Top-speed factor while any part of the car is off the asphalt. */
  grassSpeedFactor: 0.45,
};

/** Rival cars: name, colour, top speed and how far off the centreline they run. */
export const RIVALS = [
  { name: 'Mara', color: '#f2b705', topSpeed: 498, offset: -18, skill: 0.97 },
  { name: 'Juno', color: '#2ec4b6', topSpeed: 488, offset: 16, skill: 0.94 },
  { name: 'Kip', color: '#e07a5f', topSpeed: 478, offset: 0, skill: 0.90 },
];

export const PALETTE = {
  grass: '#3f7a3a',
  grassDark: '#356b31',
  grassLight: '#4a8a42',
  asphalt: '#3b3f47',
  asphaltEdge: '#f5f2e8',
  kerbRed: '#d9392b',
  kerbWhite: '#f5f2e8',
  centreLine: '#e8c832',
  sand: '#c9a86a',
  tree: '#2c5e2a',
  treeLight: '#3a7a33',
  stand: '#5b6472',
  standRoof: '#c94f43',
  tyre: '#1d1f24',
  player: '#e63946',
  panel: 'rgba(12, 16, 24, 0.82)',
  text: '#f4f6f8',
  muted: '#aab3c0',
  gold: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best race time is kept between visits (this browser only). */
export const BEST_KEY = 'sunset-circuit.best-ms';
