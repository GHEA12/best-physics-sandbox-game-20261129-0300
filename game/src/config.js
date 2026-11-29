// Tumbleworks: every tuning number, colour and tool definition in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 600, toolbarY: 648 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How many times constraints are relaxed per step: more passes, stiffer structures. */
export const SOLVER_PASSES = 8;

/** Substeps per fixed step: the simulation runs at twice the step rate, so
 * each substep's gravity sag is a quarter as deep and resting contacts stop
 * pumping energy into the stack. */
export const SUBSTEPS = 2;

export const PHYSICS = {
  gravity: 1500,
  gravityMin: 0,
  gravityMax: 3000,
  airDrag: 0.999,
  maxSpeed: 2400,
  // A particle this fast leaves a faint motion trail and a thud on impact.
  trailSpeed: 900,
  // Impact speed that plays a thud and puffs dust.
  thudSpeed: 420,
  // A constraint stretched past this many times its rest length snaps.
  breakStretch: 1.9,
  // Explosion impulse: radial speed handed to particles inside the blast.
  blastRadius: 170,
  blastSpeed: 1500,
};

export const PART = {
  ballRadius: 16,
  heavyRadius: 22,
  wheelRadius: 20,
  crateSize: 44,
  plankMin: 50,
  plankMax: 260,
  ropeLinks: 7,
  ropeLinkLen: 18,
  springRest: 90,
  anchorRadius: 8,
  bombRadius: 14,
};

export const PALETTE = {
  skyTop: '#7ec8ee',
  skyMid: '#bfe6f7',
  skyLow: '#f6e8c8',
  cloud: '#ffffff',
  hillFar: '#9ccb8e',
  hillNear: '#7fb874',
  ground: '#8a6b46',
  groundTop: '#5da24a',
  dirt: '#6e5236',
  wood: '#b07a3e',
  woodDark: '#8a5c28',
  woodLight: '#d29a58',
  steel: '#7d8aa0',
  steelDark: '#5a6678',
  steelLight: '#a9b6c8',
  crate: '#c98f4e',
  crateDark: '#9a6a30',
  ball: '#e5534b',
  heavy: '#3d4451',
  wheel: '#2e3440',
  wheelHub: '#d8dee9',
  bouncy: '#39c0d8',
  rope: '#d8c49a',
  spring: '#e8b23a',
  anchor: '#4a5568',
  bomb: '#22242a',
  fuse: '#f2c94c',
  goal: '#2fbf71',
  flag: '#e5534b',
  panel: '#20242e',
  panelEdge: '#3a4152',
  text: '#f4f6f8',
  muted: '#aab2c0',
  accent: '#ffd166',
  danger: '#ff6b5e',
  star: '#ffd166',
  trail: 'rgba(255,255,255,0.35)',
  dust: 'rgba(214,196,160,0.8)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'tumbleworks.best';

/**
 * The build toolbar, in order. Each tool has a key, a label, a short hint, a
 * colour and a kind the input handler understands: spawn places a part where
 * the player clicks, drag draws a part between press and release, grab moves
 * what is already there, erase removes it, boom detonates it.
 */
export const TOOLS = [
  { id: 'ball', key: '1', label: 'Ball', hint: 'Click to drop a bouncy ball', color: '#e5534b', kind: 'spawn' },
  { id: 'heavy', key: '2', label: 'Wrecker', hint: 'Click to drop a heavy wrecking ball', color: '#3d4451', kind: 'spawn' },
  { id: 'crate', key: '3', label: 'Crate', hint: 'Click to drop a wooden crate', color: '#c98f4e', kind: 'spawn' },
  { id: 'plank', key: '4', label: 'Plank', hint: 'Drag to lay a wooden plank', color: '#b07a3e', kind: 'drag' },
  { id: 'beam', key: '5', label: 'Beam', hint: 'Drag to lay a stiff steel beam', color: '#7d8aa0', kind: 'drag' },
  { id: 'wheel', key: '6', label: 'Wheel', hint: 'Click to drop a rolling wheel', color: '#2e3440', kind: 'spawn' },
  { id: 'rope', key: '7', label: 'Rope', hint: 'Drag to hang a rope between two points', color: '#d8c49a', kind: 'drag' },
  { id: 'spring', key: '8', label: 'Spring', hint: 'Drag to stretch a spring between two points', color: '#e8b23a', kind: 'drag' },
  { id: 'anchor', key: '9', label: 'Anchor', hint: 'Click to pin a fixed anchor point', color: '#4a5568', kind: 'spawn' },
  { id: 'bomb', key: '0', label: 'Bomb', hint: 'Click to plant a bomb, click it again to blow it', color: '#22242a', kind: 'spawn' },
  { id: 'grab', key: 'G', label: 'Grab', hint: 'Drag parts around, fling them', color: '#39c0d8', kind: 'grab' },
  { id: 'erase', key: 'X', label: 'Erase', hint: 'Click a part to remove it', color: '#ff6b5e', kind: 'erase' },
];

/** The three challenges, each with its own yard, goal and scoring. */
export const CHALLENGES = [
  {
    id: 'free',
    name: 'Free Play',
    tag: 'Build anything. No rules, no timer, just gravity.',
    goal: 'Build something tall, then knock it down.',
  },
  {
    id: 'tower',
    name: 'Topple the Tower',
    tag: 'The golden crate sits on top. Bring the tower down.',
    goal: 'Knock the golden crate off its perch.',
  },
  {
    id: 'bridge',
    name: 'Bridge the Gap',
    tag: 'A ball waits on the left cliff. Get it to the flag.',
    goal: 'Build a bridge, then roll the ball to the flag.',
  },
  {
    id: 'drop',
    name: 'Drop Zone',
    tag: 'Three balls, one bucket. Guide them home.',
    goal: 'Land 3 balls in the bucket.',
  },
];

export const SCORE = {
  crateOff: 250,
  ballInBucket: 150,
  bridgeCross: 400,
  partPlaced: 2,
  collapseBonus: 100,
};
