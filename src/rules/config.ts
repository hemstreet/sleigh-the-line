// Every number in the game. Units are metres and seconds.
// x runs across the road, 0 in the middle. d is how far ahead of the squad something is.

export const ROAD = { half: 4.5, farthest: 46 };

export const SQUAD = {
  /** No more than this fit on the road. Whoever is left over cheers, which makes the rest work faster. */
  most: 80,
  columns: 9,
  spacing: 0.5,
  /** Metres a second sideways. */
  speed: 13,
  /** Firepower is headcount to this power, so twice the elves is a bit less than twice the damage. */
  power: 0.78,
  /** Shots side by side, at most. */
  streams: 7,
  damage: 10,
  /** How far a shot flies. */
  range: 32,
  /** Volleys a second. */
  rate: 4,
  /** In one second no more than this share of the squad is lost, so one bad moment never ends a shift. */
  lossShare: 0.35,
  lossLeast: 3,
  /** Each spare elf adds this much to the rate, up to the most. */
  cheer: 0.01,
  cheerMost: 0.5,
  /** Agency workers sent along after two losses in a row, and after each further one. */
  help: 4,
  helpMost: 12,
};

export type Tool = {
  name: string;
  /** What it does, in a few words. */
  does: string;
  rate: number;
  damage: number;
  speed: number;
  /** Toys one shot goes through. */
  pierce: number;
  /** Metres of blast. */
  blast: number;
  /** Chill for each hit. At 1 the toy freezes. */
  chill: number;
  /** Radians of random spread. */
  spread: number;
  /** Damage added for each level after the first. */
  perLevel: number;
};

export const SNOWBALL = 0;
export const STAPLER = 1;
export const CANE = 2;
export const FREEZER = 3;
export const BOMB = 4;
export const TOOL_LEVELS = 3;

export const TOOLS: Tool[] = [
  {
    name: 'Snowballs',
    does: 'Company issue',
    rate: 1,
    damage: 1,
    speed: 38,
    pierce: 1,
    blast: 0,
    chill: 0,
    spread: 0.01,
    perLevel: 0.3,
  },
  {
    name: 'Staplers',
    does: 'Very fast',
    rate: 2.4,
    damage: 0.7,
    speed: 46,
    pierce: 1,
    blast: 0,
    chill: 0,
    spread: 0.045,
    perLevel: 0.35,
  },
  {
    name: 'Canes',
    does: 'Go through rows',
    rate: 0.85,
    damage: 1.15,
    speed: 34,
    pierce: 4,
    blast: 0,
    chill: 0,
    spread: 0,
    perLevel: 0.35,
  },
  {
    name: 'Freezers',
    does: 'Freeze them solid',
    rate: 1.3,
    damage: 0.85,
    speed: 32,
    pierce: 2,
    blast: 0,
    chill: 0.3,
    spread: 0.03,
    perLevel: 0.35,
  },
  {
    name: 'Baubles',
    does: 'Clear a crowd',
    rate: 0.42,
    damage: 1.35,
    speed: 26,
    pierce: 1,
    blast: 1.7,
    chill: 0,
    spread: 0.02,
    perLevel: 0.35,
  },
];

export const FROZEN = { seconds: 1.4, damage: 2, again: 1.7 };

export const GATES = {
  speed: 6.2,
  /** How far away the first pair of a shift is. */
  first: 27,
  /** Rate added by one "Coffee". */
  coffee: 0.22,
  /** Seconds of full fire that take a gate from its lowest number to its highest. */
  climb: 2.6,
};

export const CARTS = {
  most: 2,
  cannon: { every: 0.8, share: 0.35, least: 30, blast: 1.2, range: 30 },
  blower: { reach: 13, slow: 0.4 },
};

export const GINGER = 0;
export const SOLDIER = 1;
export const GIANT = 2;
export const SLED = 3;
export const CRATE = 4;
export const BOSS = 5;

export type Foe = {
  health: number;
  speed: number;
  radius: number;
  /** Elves it takes with it. */
  takes: number;
  /** How well cold works on it. */
  cold: number;
};

export const FOES: Foe[] = [
  { health: 20, speed: 4.4, radius: 0.42, takes: 1, cold: 1 },
  { health: 130, speed: 3, radius: 0.6, takes: 3, cold: 0.5 },
  { health: 900, speed: 2.3, radius: 1.25, takes: 10, cold: 0.25 },
  { health: 160, speed: 15, radius: 0.85, takes: 0, cold: 0.3 },
  { health: 260, speed: 6.2, radius: 0.95, takes: 3, cold: 0 },
  { health: 8000, speed: 0.42, radius: 1.7, takes: 0, cold: 0.1 },
];

export const SLEDS = { warning: 1.7, share: 0.22, least: 3 };

/** From here on they turn towards the squad, this fast. */
export const CHASE = { from: 8, sideways: 2, beside: 6 };

export const NUTCRACKER = {
  arrives: 24,
  /** Seconds between two reviews, and how long the marked lane is shown first. */
  every: 5.2,
  warning: 1.6,
  lane: 1.65,
  share: 0.24,
  least: 3,
  /** If he walks into the squad he takes this share and is thrown back. */
  bumpShare: 0.5,
  bumpBack: 14,
  helpers: 7,
};

/** What a gate can offer. */
export type Offer =
  | { kind: 'add'; count: number }
  | { kind: 'times'; count: number }
  /** Starts low and climbs while it is shot at. */
  | { kind: 'climb'; count: number; most: number }
  | { kind: 'tool'; tool: number }
  | { kind: 'coffee' }
  | { kind: 'cannon' }
  | { kind: 'blower' };

const add = (count: number): Offer => ({ kind: 'add', count });
const times = (count: number): Offer => ({ kind: 'times', count });
const climb = (count: number, most: number): Offer => ({ kind: 'climb', count, most });
const tool = (which: number): Offer => ({ kind: 'tool', tool: which });
const coffee: Offer = { kind: 'coffee' };
const cannon: Offer = { kind: 'cannon' };
const blower: Offer = { kind: 'blower' };

/** Seconds, then what comes. Which of a pair stands left or right changes with every try. */
export type Beat =
  | { at: number; gates: [Offer, Offer] }
  /** A crowd of gingerbread: how many, and how wide. Side -1, 0 or 1; mirrored on half of all tries. */
  | { at: number; crowd: number; side: number; wide: number }
  | { at: number; soldiers: number; side: number }
  | { at: number; giant: number }
  | { at: number; sled: number }
  /** Elves locked in a crate: how many, and where it stands. */
  | { at: number; crate: number; side: number }
  | { at: number; boss: true };

export type Shift = {
  name: string;
  memo: string;
  start: number;
  /** Health of everybody, at the start and at the end. */
  tough: [number, number];
  /** Elves still there at the end for the second and the third star. */
  stars: [number, number];
  beats: Beat[];
};

const gates = (at: number, one: Offer, other: Offer): Beat => ({ at, gates: [one, other] });
const crowd = (at: number, count: number, side = 0, wide = 1.7): Beat => ({
  at,
  crowd: count,
  side,
  wide,
});
const soldiers = (at: number, count: number, side = 0): Beat => ({ at, soldiers: count, side });
const giant = (at: number, side = 0): Beat => ({ at, giant: side });
const sled = (at: number, side = 0): Beat => ({ at, sled: side });
const crate = (at: number, count: number, side: number): Beat => ({ at, crate: count, side });

export const SHIFTS: Shift[] = [
  {
    name: 'Orientation',
    memo: 'More elves is better. That is the whole training.',
    start: 1,
    tough: [1.7, 3.3],
    stars: [30, 44],
    beats: [
      gates(0, add(5), add(1)),
      crowd(3, 6, 0),
      crowd(6, 9, 1),
      gates(9, add(8), times(2)),
      crowd(12, 16, -1),
      crowd(15, 20, 1),
      gates(18, climb(-6, 14), add(4)),
      crowd(21, 26, -1, 2.2),
      crowd(24, 26, 1, 2.2),
      gates(28, times(2), add(9)),
      crowd(31, 45, 0, 3.6),
      crowd(35, 60, 0, 3.8),
    ],
  },
  {
    name: 'Tool training',
    memo: 'Tools are company property. So are you.',
    start: 5,
    tough: [2.5, 5.8],
    stars: [30, 44],
    beats: [
      gates(0, tool(STAPLER), tool(CANE)),
      crowd(3, 16, 1),
      crowd(6, 20, -1),
      gates(9, add(9), times(2)),
      crowd(12, 34, 0, 3.4),
      soldiers(15, 2, 1),
      gates(18, tool(BOMB), climb(-8, 18)),
      crowd(21, 40, -1, 2.4),
      crowd(24, 40, 1, 2.4),
      gates(27, tool(STAPLER), tool(CANE)),
      soldiers(30, 4, 0),
      gates(34, add(10), times(2)),
      crowd(37, 60, 0, 3.8),
      crowd(41, 75, 0, 3.8),
    ],
  },
  {
    name: 'The break room',
    memo: 'Some staff are locked in crates. Payroll calls it storage.',
    start: 6,
    tough: [2.6, 9.4],
    stars: [40, 60],
    beats: [
      gates(0, tool(FREEZER), tool(BOMB)),
      crate(3, 6, 1),
      crowd(4, 18, -1),
      soldiers(8, 2, 0),
      gates(11, climb(-8, 16), add(6)),
      crowd(14, 34, 0, 3.4),
      crate(17, 10, -1),
      soldiers(18, 3, 1),
      gates(21, coffee, times(2)),
      crowd(24, 45, 1, 2.6),
      soldiers(27, 5, -1),
      gates(31, tool(FREEZER), tool(CANE)),
      crate(34, 12, 1),
      crowd(35, 50, -1, 2.6),
      gates(40, add(12), climb(-15, 26)),
      soldiers(43, 6, 0),
      crowd(46, 90, 0, 3.8),
    ],
  },
  {
    name: 'Right of way',
    memo: 'Sleds do not brake for staff. Staff may brake for sleds.',
    start: 6,
    tough: [2.7, 7.0],
    stars: [30, 46],
    beats: [
      gates(0, cannon, add(12)),
      crowd(3, 24, 0, 3),
      sled(6),
      gates(9, tool(STAPLER), tool(FREEZER)),
      crowd(12, 40, 1, 2.6),
      sled(14),
      sled(17),
      gates(19, times(2), add(12)),
      soldiers(22, 5, -1),
      crowd(24, 45, 1, 2.6),
      sled(26),
      gates(29, blower, cannon),
      crate(32, 12, -1),
      sled(34),
      crowd(35, 60, 0, 3.8),
      gates(39, tool(STAPLER), climb(-12, 28)),
      sled(42),
      sled(44),
      soldiers(45, 6, 0),
      crowd(48, 95, 0, 3.8),
    ],
  },
  {
    name: 'Bulk order',
    memo: 'A customer asked for one big gingerbread man. We sent several.',
    start: 8,
    tough: [3.2, 7.8],
    stars: [22, 40],
    beats: [
      gates(0, tool(CANE), tool(BOMB)),
      crowd(3, 30, 0, 3.4),
      gates(8, times(2), climb(-10, 20)),
      giant(11, 0),
      crowd(13, 30, 1),
      gates(18, cannon, coffee),
      soldiers(21, 6, -1),
      sled(24),
      crowd(25, 55, 1, 2.6),
      gates(29, tool(CANE), tool(BOMB)),
      giant(32, -1),
      giant(34, 1),
      gates(40, add(16), times(2)),
      crate(43, 14, 1),
      crowd(44, 60, -1, 2.6),
      gates(49, blower, tool(STAPLER)),
      sled(51),
      giant(52, 0),
      crowd(54, 100, 0, 3.8),
    ],
  },
  {
    name: 'Performance review',
    memo: 'The Nutcracker, Regional Manager, would like a word.',
    start: 8,
    tough: [3.2, 5.7],
    stars: [40, 70],
    beats: [
      gates(0, tool(STAPLER), tool(FREEZER)),
      crowd(3, 34, 0, 3.4),
      gates(8, add(12), times(2)),
      soldiers(11, 5, 1),
      crowd(13, 40, -1, 2.6),
      gates(17, cannon, blower),
      sled(20),
      giant(21, 0),
      gates(27, tool(STAPLER), climb(-15, 30)),
      crowd(30, 65, 0, 3.8),
      gates(35, times(2), coffee),
      { at: 38, boss: true },
    ],
  },
];
