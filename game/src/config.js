// Nova Drift Pinball: every tuning number, colour and table measurement in one
// place. The playfield is a fixed 1280x800 logical area; the renderer scales it
// to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 800 };

export const STEP = 1 / 120;

export const TABLE = {
  x: 28,
  y: 18,
  width: 564,
  height: 764,
  centerX: 310,
  ballRadius: 9,
  gravity: 1500,
  airDrag: 0.12,
  maxSpeed: 2600,
  wallBounce: 0.42,
  flipperPower: 2350,
  plungerMax: 1650,
};

export const BALLS_PER_GAME = 3;
export const BALL_SAVE_SECONDS = 12;
export const NOVA_MODE_SECONDS = 30;

export const POINTS = {
  bumper: 100,
  sling: 50,
  target: 250,
  targetBank: 2500,
  lane: 500,
  novaLetter: 250,
  spinner: 100,
  ramp: 1000,
  orbit: 750,
  kickout: 1500,
  skillshot: 5000,
  lock: 2000,
  multiballJackpot: 10000,
};

export const PALETTE = {
  backdrop: '#070a18',
  table: '#0d1230',
  tableEdge: '#1c2450',
  rail: '#39d5ff',
  railHot: '#ff4fd8',
  gold: '#ffc93c',
  bumperA: '#ff4fd8',
  bumperB: '#39d5ff',
  bumperC: '#7C5CFF',
  flipper: '#ffd166',
  flipperEdge: '#ff9f1c',
  ball: '#f4f7ff',
  ballGlow: '#9fd8ff',
  text: '#eef2ff',
  muted: '#8b93b8',
  panel: '#10142e',
  panelEdge: '#232a55',
  green: '#3dff9e',
  red: '#ff5a6e',
  orange: '#ff9f1c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const BEST_KEY = 'nova-drift-pinball.best';

// The table's fixed outer walls as segments, in table space (x and y relative
// to TABLE.x / TABLE.y). The top is an arc, centre (282, 282) radius 282, so
// it runs from the left wall (0, 282) over the top (282, 0) to the right wall
// (564, 282). The plunger lane is the channel between the divider at x = 530
// and the right wall at x = 564. The bottom edge is open in the middle: that
// is the drain, between the flippers.
export function outlineSegments() {
  const segments = [];
  const add = function (ax, ay, bx, by) {
    segments.push({ ax: ax, ay: ay, bx: bx, by: by, bounce: TABLE.wallBounce });
  };
  const cx = 282;
  const cy = 282;
  const r = 282;
  let prevX = cx - r;
  let prevY = cy;
  for (let a = Math.PI + Math.PI / 32; a <= Math.PI * 2; a += Math.PI / 32) {
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    add(prevX, prevY, x, y);
    prevX = x;
    prevY = y;
  }
  add(prevX, prevY, cx + r, cy);
  // Left wall, from the arc down to the outlane guides.
  add(0, 282, 0, 560);
  // Right wall, from the arc down to the bottom of the plunger lane.
  add(564, 282, 564, 764);
  // Plunger lane divider, from below the top arc down to the bottom; it
  // stops at y = 200 so a ball riding the arc over the top passes above its
  // end (the ball's centre passes x = 530 at y = 168). The lane floor keeps
  // a resting ball in the lane.
  add(530, 200, 530, 700);
  add(530, 700, 548, 736);
  add(548, 736, 564, 764);
  // No floor across the bottom: the middle is the drain, and a ball in an
  // outlane falls straight through it. The inlane guides in lowerWalls feed
  // the flippers instead.
  return segments;
}

// Where a fresh ball rests in the plunger lane, in table space.
export function plungerRest() {
  return { x: 547, y: 742 };
}

// Static wall segments of the lower table: outlanes, inlanes and the guides
// that feed the flippers. Each wall is {ax, ay, bx, by, bounce}.
export function lowerWalls() {
  const walls = [];
  const add = function (ax, ay, bx, by, bounce) {
    walls.push({ ax: ax, ay: ay, bx: bx, by: by, bounce: bounce || TABLE.wallBounce });
  };
  // Left outlane: outer wall and the divider that splits outlane from inlane.
  add(8, 560, 52, 640);
  add(52, 640, 52, 690);
  add(86, 560, 96, 648);
  add(96, 648, 110, 690);
  // Right outlane: the divider that splits outlane from inlane. (The lane
  // divider at x = 530 is the outlane's outer wall, so no segment may poke
  // into the plunger lane: a ball launched up the lane must pass y = 560
  // cleanly.)
  add(512, 640, 512, 690);
  add(478, 560, 468, 648);
  add(468, 648, 452, 690);
  // Guides from the inlane dividers down to the flipper pivots.
  add(110, 690, 196, 716);
  add(452, 690, 368, 716);
  // Left and right side walls below the slingshots.
  add(8, 470, 8, 560);
  add(556, 470, 556, 560);
  return walls;
}

// The three pop bumpers, in table space.
export function bumperDefs() {
  return [
    { x: 236, y: 238, r: 26, color: PALETTE.bumperA, label: 'N' },
    { x: 330, y: 196, r: 26, color: PALETTE.bumperB, label: 'O' },
    { x: 424, y: 238, r: 26, color: PALETTE.bumperC, label: 'V' },
  ];
}

// The NOVA rollover lanes across the top of the table.
export function laneDefs() {
  const lanes = [];
  const letters = ['N', 'O', 'V', 'A'];
  for (let i = 0; i < 4; i++) {
    lanes.push({
      letter: letters[i],
      x: 150 + i * 62,
      y: 118,
      r: 15,
    });
  }
  return lanes;
}

// The bank of three drop targets on the left side.
export function targetDefs() {
  const targets = [];
  for (let i = 0; i < 3; i++) {
    targets.push({
      x: 66,
      y: 392 + i * 44,
      w: 26,
      h: 34,
      down: false,
      flash: 0,
    });
  }
  return targets;
}

// The spinner sits in the right mid lane.
export function spinnerDef() {
  return { x: 512, y: 400, len: 34, angle: 0, spin: 0 };
}

// The kickout hole ("Nova Hole") that locks balls for multiball.
export function kickoutDef() {
  return { x: 150, y: 306, r: 20 };
}

// The ramp: a raised track the ball rides when it enters fast enough from
// the left. The path is a list of table-space points the ball follows.
export function rampPath() {
  return [
    { x: 96, y: 520 },
    { x: 90, y: 420 },
    { x: 110, y: 320 },
    { x: 160, y: 220 },
    { x: 250, y: 150 },
    { x: 350, y: 128 },
    { x: 450, y: 160 },
    { x: 500, y: 230 },
    { x: 508, y: 320 },
    { x: 500, y: 400 },
  ];
}

// Ramp entrance: the ball must be inside this circle and moving up.
export function rampEntrance() {
  return { x: 96, y: 520, r: 26 };
}

// Slingshot triangles above the flippers.
export function slingDefs() {
  return [
    {
      side: 'left',
      points: [
        { x: 96, y: 596 },
        { x: 150, y: 560 },
        { x: 150, y: 640 },
      ],
    },
    {
      side: 'right',
      points: [
        { x: 468, y: 596 },
        { x: 414, y: 560 },
        { x: 414, y: 640 },
      ],
    },
  ];
}

// Flipper pivots and rest / up angles, in table space.
export function flipperDefs() {
  return {
    left: { x: 196, y: 716, length: 88, rest: 0.62, up: -0.52 },
    right: { x: 368, y: 716, length: 88, rest: Math.PI - 0.62, up: Math.PI + 0.52 },
  };
}
