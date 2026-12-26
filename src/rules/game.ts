// The rules of one shift. Nothing here knows about the screen, so bots can play thousands of shifts,
// and the same seed with the same thumb always gives the same shift.
import {
  BOMB,
  BOSS,
  CARTS,
  CHASE,
  CRATE,
  FOES,
  FROZEN,
  GATES,
  GIANT,
  GINGER,
  NUTCRACKER,
  ROAD,
  SHIFTS,
  SLED,
  SLEDS,
  SNOWBALL,
  SOLDIER,
  SQUAD,
  TOOLS,
  TOOL_LEVELS,
  type Beat,
  type Offer,
} from './config.ts';
import { overtimeRound, overtimeTough } from './overtime.ts';

export const STEP = 1 / 60;
export const MOST_FOES = 420;
export const MOST_SHOTS = 500;
const MOST_EVENTS = 512;
const ROWS = ROAD.farthest + 6;
const GONE = -1e9;

/** What happened in a step. Read by the page after every step. */
export const EVENT = {
  volley: 1,
  hit: 2,
  death: 3,
  blast: 4,
  freeze: 5,
  /** Elves lost: x, d, how many. */
  lost: 6,
  joined: 7,
  tool: 8,
  coffee: 9,
  cart: 10,
  climb: 11,
  climbed: 12,
  sledWarning: 13,
  sledHit: 14,
  crateOpen: 15,
  mark: 16,
  slam: 17,
  bump: 18,
  bossHere: 19,
  won: 20,
  lostShift: 21,
  cannon: 22,
  cheer: 23,
  gates: 24,
} as const;

export type Event = { kind: number; x: number; d: number; a: number; b: number };
export type Outcome = 'playing' | 'won' | 'lost';
export type Cart = { kind: 'cannon' | 'blower'; wait: number };

/** Row by row, wide and tight. Also where each elf stands in the picture. */
export function shape(count: number): { columns: number; rows: number; half: number } {
  const columns = Math.min(SQUAD.columns, Math.max(1, Math.ceil(Math.sqrt(count * 1.25))));
  const rows = Math.max(1, Math.ceil(count / columns));
  return { columns, rows, half: ((columns - 1) / 2) * SQUAD.spacing + 0.3 };
}

export const OVERTIME = SHIFTS.length;

const OVERTIME_BOSS = 0.22;

export type Options = {
  shift: number;
  seed: number;
  /** Elves sent along by the agency. */
  help?: number;
  /** For measuring the speed: as full as it can get. */
  stress?: boolean;
};

export class Game {
  readonly shift: number;
  readonly stress: boolean;
  outcome: Outcome = 'playing';
  time = 0;
  squad: number;
  most: number;
  x = 0;
  /** Where the thumb wants the squad. */
  wantX = 0;
  tool = SNOWBALL;
  level = 1;
  coffees = 0;
  cheers = 0;
  carts: Cart[] = [];
  killed = 0;
  lost = 0;

  // Foes: number i is foeX[i], foeD[i] and so on. The last one moves into the place of one that is gone.
  foes = 0;
  foeId = new Int32Array(MOST_FOES);
  foeKind = new Uint8Array(MOST_FOES);
  foeX = new Float32Array(MOST_FOES);
  foeD = new Float32Array(MOST_FOES);
  foeWasX = new Float32Array(MOST_FOES);
  foeWasD = new Float32Array(MOST_FOES);
  foeHealth = new Float32Array(MOST_FOES);
  foeFull = new Float32Array(MOST_FOES);
  foeFlash = new Float32Array(MOST_FOES);
  foeChill = new Float32Array(MOST_FOES);
  foeStill = new Float32Array(MOST_FOES);
  foeFreezes = new Uint8Array(MOST_FOES);
  /** Which part of the squad it runs for, -1 to 1. For a crate: how many are inside. */
  foeAim = new Float32Array(MOST_FOES);
  boss = -1;

  shots = 0;
  shotX = new Float32Array(MOST_SHOTS);
  shotD = new Float32Array(MOST_SHOTS);
  shotSide = new Float32Array(MOST_SHOTS);
  shotSpeed = new Float32Array(MOST_SHOTS);
  shotDamage = new Float32Array(MOST_SHOTS);
  shotTool = new Uint8Array(MOST_SHOTS);
  shotPierce = new Uint8Array(MOST_SHOTS);
  shotLast = new Int32Array(MOST_SHOTS);
  /** Which share of a volley it is, for the gates that climb. */
  shotShare = new Float32Array(MOST_SHOTS);

  /** The pair of gates on the road, left and right. */
  gates: [Offer, Offer] | null = null;
  gateD = 0;
  gatesTaken = 0;
  sledX: number[] = [];
  sledWait: number[] = [];
  /** The lane the boss is about to hit, and in how many seconds. */
  markX = 0;
  markWait = 0;

  events: Event[] = [];

  private beats: Beat[];
  private nextBeat = 0;
  private round = 0;
  private mirror: number;
  private random: () => number;
  private ids = 1;
  private fire = 0;
  private lossTime = 0;
  private lossLeft = 0;
  private bossWait = 0;
  private heads = new Int16Array(ROWS);
  private nexts = new Int16Array(MOST_FOES);

  constructor(options: Options) {
    this.shift = options.shift;
    this.stress = options.stress ?? false;
    this.random = dice(options.seed);
    this.mirror = this.random() < 0.5 ? -1 : 1;
    const plan = SHIFTS[this.shift];
    this.beats = plan ? plan.beats : overtimeRound(0, this.random);
    this.squad = Math.min(SQUAD.most, (plan?.start ?? 5) + (options.help ?? 0));
    if (this.stress) {
      this.squad = SQUAD.most;
      this.tool = 1;
      this.carts = [
        { kind: 'cannon', wait: 0 },
        { kind: 'cannon', wait: 0 },
      ];
    }
    this.most = this.squad;
  }

  /** How far along the shift is, 0 to 1. */
  get progress(): number {
    if (this.shift === OVERTIME) return 0;
    return Math.min(1, this.time / (this.beats[this.beats.length - 1].at + 9));
  }

  get half(): number {
    return shape(this.squad).half;
  }

  /** Volleys a second. */
  get rate(): number {
    const cheer = Math.min(SQUAD.cheerMost, this.cheers * SQUAD.cheer);
    return SQUAD.rate * TOOLS[this.tool].rate * (1 + this.coffees * GATES.coffee + cheer);
  }

  /** Damage of a whole volley. */
  get volley(): number {
    const tool = TOOLS[this.tool];
    const level = 1 + (this.level - 1) * tool.perLevel;
    return SQUAD.damage * tool.damage * level * this.squad ** SQUAD.power;
  }

  get tough(): number {
    const plan = SHIFTS[this.shift];
    if (!plan) return overtimeTough(this.time);
    return plan.tough[0] + (plan.tough[1] - plan.tough[0]) * this.progress;
  }

  step(): void {
    this.events.length = 0;
    if (this.outcome !== 'playing') return;
    this.time += STEP;
    this.moveSquad();
    if (this.stress) this.fillRoad();
    else this.follow();
    this.moveGates();
    this.moveFoes();
    if (this.boss >= 0) this.review();
    this.sortFoes();
    this.shootAll();
    this.moveCarts();
    this.moveShots();
    this.clean();
    this.judge();
  }

  private emit(kind: number, x = 0, d = 0, a = 0, b = 0): void {
    if (this.events.length < MOST_EVENTS) this.events.push({ kind, x, d, a, b });
  }

  // ---- the squad ----

  private moveSquad(): void {
    const edge = ROAD.half - Math.min(this.half, 1.4);
    this.wantX = Math.max(-edge, Math.min(edge, this.wantX));
    const reach = SQUAD.speed * STEP;
    this.x += Math.max(-reach, Math.min(reach, this.wantX - this.x));
    this.lossTime -= STEP;
    if (this.lossTime <= 0) {
      this.lossTime = 1;
      this.lossLeft = Math.max(SQUAD.lossLeast, Math.ceil(this.squad * SQUAD.lossShare));
    }
  }

  private join(count: number): void {
    const room = SQUAD.most - this.squad;
    const spare = Math.max(0, count - room);
    this.squad += count - spare;
    this.most = Math.max(this.most, this.squad);
    if (spare) {
      this.cheers += spare;
      this.emit(EVENT.cheer, this.x, 0, spare);
    }
  }

  /** Takes elves away. What a crowd takes is limited for each second; a sled or the boss is not. */
  private lose(count: number, x: number, d: number, isCrowd: boolean): number {
    const taken = Math.min(this.squad, isCrowd ? Math.min(count, this.lossLeft) : count);
    if (isCrowd) this.lossLeft -= taken;
    this.squad -= taken;
    this.lost += taken;
    this.emit(EVENT.lost, x, d, taken);
    return taken;
  }

  // ---- what comes down the road ----

  private follow(): void {
    if (this.shift === OVERTIME && this.nextBeat >= this.beats.length) {
      this.round++;
      this.beats = overtimeRound(this.round, this.random);
      this.nextBeat = 0;
    }
    while (this.nextBeat < this.beats.length && this.time >= this.beats[this.nextBeat].at) {
      this.start(this.beats[this.nextBeat++]);
    }
    for (let i = this.sledX.length - 1; i >= 0; i--) {
      this.sledWait[i] -= STEP;
      if (this.sledWait[i] > 0) continue;
      this.add(SLED, this.sledX[i], ROAD.farthest);
      this.sledX.splice(i, 1);
      this.sledWait.splice(i, 1);
    }
  }

  private start(beat: Beat): void {
    const far = ROAD.farthest;
    if ('gates' in beat) {
      const [one, other] = beat.gates;
      const pair: [Offer, Offer] = this.random() < 0.5 ? [one, other] : [other, one];
      this.gates = [{ ...pair[0] }, { ...pair[1] }];
      // Nobody waits for the very first pair.
      this.gateD = this.time < 1 ? GATES.first : far;
      this.emit(EVENT.gates, 0, far);
    } else if ('crowd' in beat) {
      const middle = beat.side * this.mirror * 2.2;
      // A bigger crowd is also a longer one.
      const deep = Math.max(3, beat.crowd / (beat.wide * 1.6));
      for (let i = 0; i < beat.crowd; i++) {
        const x = middle + (this.random() * 2 - 1) * beat.wide;
        this.add(GINGER, x, far + this.random() * deep);
      }
    } else if ('soldiers' in beat) {
      const middle = beat.side * this.mirror * 2;
      for (let i = 0; i < beat.soldiers; i++) {
        const column = (i % 4) - (Math.min(4, beat.soldiers) - 1) / 2;
        this.add(SOLDIER, middle + column * 1.35, far + Math.floor(i / 4) * 1.6);
      }
    } else if ('giant' in beat) {
      this.add(GIANT, beat.giant * this.mirror * 2.4, far);
    } else if ('sled' in beat) {
      const x = Math.max(-3.4, Math.min(3.4, this.x + (this.random() * 2 - 1) * 1.2));
      this.sledX.push(x);
      this.sledWait.push(SLEDS.warning);
      this.emit(EVENT.sledWarning, x);
    } else if ('crate' in beat) {
      const i = this.add(CRATE, beat.side * this.mirror * 2.6, far);
      if (i >= 0) this.foeAim[i] = beat.crate;
    } else if (this.boss < 0) {
      this.boss = this.add(BOSS, 0, far);
      // In overtime everybody is much tougher by now. He would never leave.
      if (this.shift === OVERTIME && this.boss >= 0) {
        this.foeHealth[this.boss] *= OVERTIME_BOSS;
        this.foeFull[this.boss] *= OVERTIME_BOSS;
      }
      this.bossWait = NUTCRACKER.every;
      this.emit(EVENT.bossHere);
    }
  }

  private add(kind: number, x: number, d: number): number {
    if (this.foes >= MOST_FOES) return -1;
    const i = this.foes++;
    const edge = ROAD.half - FOES[kind].radius * 0.8;
    this.foeId[i] = this.ids++;
    this.foeKind[i] = kind;
    this.foeX[i] = this.foeWasX[i] = Math.max(-edge, Math.min(edge, x));
    this.foeD[i] = this.foeWasD[i] = d;
    this.foeHealth[i] = this.foeFull[i] = FOES[kind].health * this.tough;
    this.foeFlash[i] = this.foeChill[i] = this.foeStill[i] = this.foeFreezes[i] = 0;
    this.foeAim[i] = this.random() * 2 - 1;
    return i;
  }

  private fillRoad(): void {
    this.squad = SQUAD.most;
    while (this.foes < 300) {
      const kind = this.random() < 0.12 ? SOLDIER : GINGER;
      const i = this.add(kind, (this.random() * 2 - 1) * 4.2, 8 + this.random() * 38);
      this.foeHealth[i] = 400;
    }
  }

  // ---- gates ----

  private moveGates(): void {
    if (!this.gates) return;
    this.gateD -= GATES.speed * STEP;
    if (this.gateD > 0) return;
    const offer = this.gates[this.x < 0 ? 0 : 1];
    this.gates = null;
    this.gatesTaken++;
    this.take(offer);
  }

  private take(offer: Offer): void {
    const x = this.x;
    if (offer.kind === 'add' || offer.kind === 'climb') {
      const count = Math.round(offer.count);
      if (count >= 0) {
        this.join(count);
        this.emit(EVENT.joined, x, 0, count);
      } else {
        // A gate can hurt, but never ends a shift.
        const gone = Math.min(this.squad - 1, -count);
        this.squad -= gone;
        this.lost += gone;
        this.emit(EVENT.lost, x, 0, gone, 1);
      }
    } else if (offer.kind === 'times') {
      const count = this.squad * (offer.count - 1);
      this.join(count);
      this.emit(EVENT.joined, x, 0, count, offer.count);
    } else if (offer.kind === 'tool') {
      const isSame = this.tool === offer.tool;
      this.level = isSame ? Math.min(TOOL_LEVELS, this.level + 1) : Math.max(1, this.level - 1);
      this.tool = offer.tool;
      this.emit(EVENT.tool, x, 0, offer.tool, this.level);
    } else if (offer.kind === 'coffee') {
      this.coffees++;
      this.emit(EVENT.coffee, x);
    } else {
      this.carts.push({ kind: offer.kind, wait: 0 });
      if (this.carts.length > CARTS.most) this.carts.shift();
      this.emit(EVENT.cart, x, 0, offer.kind === 'cannon' ? 0 : 1);
    }
  }

  /** What a second meeting with the same tool would give, for the words on the gate. */
  levelAfter(tool: number): number {
    if (tool !== this.tool) return Math.max(1, this.level - 1);
    return Math.min(TOOL_LEVELS, this.level + 1);
  }

  // ---- foes ----

  private moveFoes(): void {
    const blowers = this.carts.filter(({ kind }) => kind === 'blower').length;
    const half = this.half;
    const depth = shape(this.squad).rows * SQUAD.spacing;
    for (let i = 0; i < this.foes; i++) {
      const kind = this.foeKind[i];
      const foe = FOES[kind];
      this.foeWasX[i] = this.foeX[i];
      this.foeWasD[i] = this.foeD[i];
      this.foeFlash[i] = Math.max(0, this.foeFlash[i] - STEP);
      if (this.foeStill[i] > 0) {
        this.foeStill[i] -= STEP;
        continue;
      }
      let speed = foe.speed;
      if (this.foeD[i] < CARTS.blower.reach) speed *= 1 - blowers * CARTS.blower.slow * foe.cold;
      if (this.foeChill[i] > 0) speed *= 1 - 0.3 * Math.min(1, this.foeChill[i]);
      if (kind === BOSS && this.foeD[i] > NUTCRACKER.arrives) speed = 5;
      if (this.stress && this.foeD[i] < 6) this.foeD[i] = this.foeWasD[i] = ROAD.farthest;

      const isHunting = kind === GINGER || kind === SOLDIER || kind === GIANT;
      // Whoever gets past the front turns round and comes in from the side.
      if (isHunting && this.foeD[i] <= -depth / 2) speed = 0;
      this.foeD[i] -= speed * STEP;
      if (isHunting && this.foeD[i] < CHASE.from) {
        const goal = this.x + this.foeAim[i] * half * 0.8;
        const quick = this.foeD[i] < 1 ? CHASE.beside : CHASE.sideways;
        const reach = quick * STEP * Math.min(1, speed / foe.speed || 1);
        this.foeX[i] += Math.max(-reach, Math.min(reach, goal - this.foeX[i]));
      }
      if (kind === BOSS) this.foeX[i] = Math.sin(this.time * 0.5) * 1.6;
      if (this.foeD[i] < foe.radius + 0.3) this.touch(i, half, depth);
      if (this.foeD[i] < -9) this.foeHealth[i] = GONE;
    }
  }

  /** A foe has reached the front of the squad. */
  private touch(i: number, half: number, depth: number): void {
    const kind = this.foeKind[i];
    const foe = FOES[kind];
    const d = this.foeD[i];
    const isInside = Math.abs(this.foeX[i] - this.x) < half + foe.radius * 0.8 && d > -depth;
    if (!isInside || this.foeHealth[i] <= 0) return;
    if (kind === BOSS) {
      this.lose(Math.max(3, Math.ceil(this.squad * NUTCRACKER.bumpShare)), this.x, 0, false);
      this.foeD[i] = this.foeWasD[i] = NUTCRACKER.bumpBack;
      this.emit(EVENT.bump, this.x);
      return;
    }
    if (kind === SLED) {
      const count = Math.max(SLEDS.least, Math.ceil(this.squad * SLEDS.share));
      this.lose(count, this.foeX[i], d, false);
      this.emit(EVENT.sledHit, this.foeX[i], d);
    } else {
      const share = kind === GIANT ? this.foeHealth[i] / this.foeFull[i] : 1;
      this.lose(Math.ceil(foe.takes * share), this.foeX[i], d, true);
    }
    this.emit(EVENT.death, this.foeX[i], d, kind, 1);
    this.foeHealth[i] = GONE;
  }

  /** The Nutcracker marks a lane, and a moment later his clipboard comes down on it. */
  private review(): void {
    const { every, warning, lane, share, least, helpers } = NUTCRACKER;
    if (this.foeD[this.boss] > NUTCRACKER.arrives + 1) return;
    if (this.markWait > 0) {
      this.markWait -= STEP;
      if (this.markWait > 0) return;
      const isHit = Math.abs(this.x - this.markX) < lane + this.half * 0.5;
      this.emit(EVENT.slam, this.markX, 0, isHit ? 1 : 0);
      if (isHit) this.lose(Math.max(least, Math.ceil(this.squad * share)), this.x, 0, false);
      for (let i = 0; i < helpers * 2; i++) {
        this.add(GINGER, (this.random() * 2 - 1) * 4, ROAD.farthest - 12 + this.random() * 5);
      }
      return;
    }
    this.bossWait -= STEP;
    if (this.bossWait > 0) return;
    this.bossWait = every;
    this.markX = Math.max(-2.8, Math.min(2.8, this.x));
    this.markWait = warning;
    this.emit(EVENT.mark, this.markX);
  }

  /** Lists of who is in which metre of road, so a shot only looks at its neighbours. */
  private sortFoes(): void {
    this.heads.fill(-1);
    for (let i = 0; i < this.foes; i++) {
      const row = Math.max(0, Math.min(ROWS - 1, Math.floor(this.foeD[i])));
      this.nexts[i] = this.heads[row];
      this.heads[row] = i;
    }
  }

  // ---- shooting ----

  private shootAll(): void {
    this.fire += this.rate * STEP;
    if (this.fire < 1) return;
    this.fire -= 1;
    const tool = TOOLS[this.tool];
    const streams = Math.min(SQUAD.streams, shape(this.squad).columns);
    const half = Math.max(0, this.half - 0.3);
    const damage = this.volley / streams;
    for (let i = 0; i < streams; i++) {
      const across = streams === 1 ? 0 : (i / (streams - 1)) * 2 - 1;
      const angle = (this.random() * 2 - 1) * tool.spread;
      this.shoot(this.x + across * half, 0.4, angle * tool.speed, damage, this.tool, 1 / streams);
    }
    this.emit(EVENT.volley, this.x, 0, this.tool, streams);
  }

  private shoot(
    x: number,
    d: number,
    side: number,
    damage: number,
    tool: number,
    share: number,
  ): void {
    if (this.shots >= MOST_SHOTS) return;
    const s = this.shots++;
    this.shotX[s] = x;
    this.shotD[s] = d;
    this.shotSide[s] = side;
    this.shotSpeed[s] = TOOLS[tool].speed;
    this.shotDamage[s] = damage;
    this.shotTool[s] = tool;
    this.shotPierce[s] = TOOLS[tool].pierce + (tool === 2 ? this.level - 1 : 0);
    this.shotLast[s] = 0;
    this.shotShare[s] = share;
  }

  private moveShots(): void {
    for (let s = this.shots - 1; s >= 0; s--) {
      const before = this.shotD[s];
      this.shotX[s] += this.shotSide[s] * STEP;
      this.shotD[s] += this.shotSpeed[s] * STEP;
      if (this.hitsGate(s, before)) {
        this.dropShot(s);
        continue;
      }
      const foe = this.findHit(s);
      if (foe >= 0) this.strike(s, foe);
      const isOut = this.shotD[s] > SQUAD.range || Math.abs(this.shotX[s]) > ROAD.half + 1;
      if (isOut || this.shotPierce[s] === 0) this.dropShot(s);
    }
  }

  /** Shots at a gate that climbs are spent on the gate, and not on the horde behind it. */
  private hitsGate(s: number, before: number): boolean {
    if (!this.gates || this.shotD[s] < this.gateD || before > this.gateD + 0.4) return false;
    const offer = this.gates[this.shotX[s] < 0 ? 0 : 1];
    if (offer.kind !== 'climb' || offer.count >= offer.most) return false;
    const range = offer.most * 1.45;
    offer.count = Math.min(
      offer.most,
      offer.count + (range * this.shotShare[s]) / (this.rate * GATES.climb),
    );
    this.emit(EVENT.climb, this.shotX[s], this.gateD, offer.count);
    if (offer.count >= offer.most) this.emit(EVENT.climbed, this.shotX[s], this.gateD);
    return true;
  }

  private findHit(s: number): number {
    const x = this.shotX[s];
    const d = this.shotD[s];
    const half = (this.shotSpeed[s] * STEP) / 2;
    const first = Math.max(0, Math.floor(d - 2.2));
    const last = Math.min(ROWS - 1, Math.floor(d + 2.2));
    for (let row = first; row <= last; row++) {
      for (let i = this.heads[row]; i >= 0; i = this.nexts[i]) {
        if (this.foeHealth[i] <= 0 || this.foeId[i] === this.shotLast[s]) continue;
        const reach = FOES[this.foeKind[i]].radius + 0.17;
        if (Math.abs(this.foeX[i] - x) < reach && Math.abs(this.foeD[i] - d) < reach + half) {
          return i;
        }
      }
    }
    return -1;
  }

  private strike(s: number, foe: number): void {
    const tool = this.shotTool[s];
    const x = this.shotX[s];
    const d = this.shotD[s];
    this.shotLast[s] = this.foeId[foe];
    this.shotPierce[s]--;
    this.emit(EVENT.hit, x, d, tool, this.foeKind[foe]);
    if (tool === BOMB) {
      this.explode(x, d, TOOLS[BOMB].blast + (this.level - 1) * 0.3, this.shotDamage[s]);
    } else {
      this.hurt(foe, this.shotDamage[s], TOOLS[tool].chill);
    }
  }

  private explode(x: number, d: number, radius: number, damage: number): void {
    this.emit(EVENT.blast, x, d, radius);
    for (let i = 0; i < this.foes; i++) {
      const reach = radius + FOES[this.foeKind[i]].radius;
      if (this.foeHealth[i] > 0 && Math.hypot(this.foeX[i] - x, this.foeD[i] - d) < reach) {
        this.hurt(i, damage, 0);
      }
    }
  }

  private hurt(i: number, damage: number, chill: number): void {
    const isFrozen = this.foeStill[i] > 0;
    this.foeHealth[i] -= isFrozen ? damage * FROZEN.damage : damage;
    this.foeFlash[i] = 0.09;
    if (!chill || isFrozen) return;
    this.foeChill[i] += chill * FOES[this.foeKind[i]].cold;
    // Everybody gets harder to freeze each time.
    if (this.foeChill[i] < FROZEN.again ** this.foeFreezes[i]) return;
    this.foeChill[i] = 0;
    this.foeFreezes[i]++;
    this.foeStill[i] = FROZEN.seconds;
    this.emit(EVENT.freeze, this.foeX[i], this.foeD[i], this.foeKind[i]);
  }

  private dropShot(s: number): void {
    const last = --this.shots;
    if (last === s) return;
    this.shotX[s] = this.shotX[last];
    this.shotD[s] = this.shotD[last];
    this.shotSide[s] = this.shotSide[last];
    this.shotSpeed[s] = this.shotSpeed[last];
    this.shotDamage[s] = this.shotDamage[last];
    this.shotTool[s] = this.shotTool[last];
    this.shotPierce[s] = this.shotPierce[last];
    this.shotLast[s] = this.shotLast[last];
    this.shotShare[s] = this.shotShare[last];
  }

  // ---- carts ----

  /** Where a cart rolls: beside the squad, the first one on the left. */
  cartX(number: number): number {
    return this.x + (number === 0 ? -1 : 1) * (this.half + 0.8);
  }

  private moveCarts(): void {
    this.carts.forEach((cart, number) => {
      if (cart.kind !== 'cannon') return;
      cart.wait -= STEP;
      if (cart.wait > 0) return;
      const target = this.nearestTo(this.cartX(number));
      if (target < 0) return;
      cart.wait = CARTS.cannon.every;
      const { share, least, blast, every } = CARTS.cannon;
      const damage = Math.max(least, this.volley * this.rate * share * every);
      const x = this.foeX[target];
      const d = this.foeD[target];
      this.emit(EVENT.cannon, x, d, number);
      this.explode(x, d, blast, damage);
    });
  }

  private nearestTo(x: number): number {
    let best = -1;
    let bestScore = Infinity;
    for (let i = 0; i < this.foes; i++) {
      if (this.foeHealth[i] <= 0 || this.foeKind[i] === SLED) continue;
      if (this.foeD[i] > CARTS.cannon.range || this.foeD[i] < 1) continue;
      const score = this.foeD[i] + Math.abs(this.foeX[i] - x) * 1.5;
      if (score < bestScore) {
        bestScore = score;
        best = i;
      }
    }
    return best;
  }

  // ---- the end of a step ----

  private clean(): void {
    for (let i = this.foes - 1; i >= 0; i--) {
      if (this.foeHealth[i] > 0) continue;
      const kind = this.foeKind[i];
      if (this.foeHealth[i] > GONE / 2) {
        this.killed++;
        this.emit(EVENT.death, this.foeX[i], this.foeD[i], kind, 0);
        if (kind === CRATE) {
          const count = this.foeAim[i];
          this.join(count);
          this.emit(EVENT.crateOpen, this.foeX[i], this.foeD[i], count);
        }
      }
      if (i === this.boss) this.boss = -1;
      this.dropFoe(i);
    }
  }

  private dropFoe(i: number): void {
    const last = --this.foes;
    if (last === i) return;
    if (this.boss === last) this.boss = i;
    this.foeId[i] = this.foeId[last];
    this.foeKind[i] = this.foeKind[last];
    this.foeX[i] = this.foeX[last];
    this.foeD[i] = this.foeD[last];
    this.foeWasX[i] = this.foeWasX[last];
    this.foeWasD[i] = this.foeWasD[last];
    this.foeHealth[i] = this.foeHealth[last];
    this.foeFull[i] = this.foeFull[last];
    this.foeFlash[i] = this.foeFlash[last];
    this.foeChill[i] = this.foeChill[last];
    this.foeStill[i] = this.foeStill[last];
    this.foeFreezes[i] = this.foeFreezes[last];
    this.foeAim[i] = this.foeAim[last];
  }

  private judge(): void {
    if (this.stress) return;
    if (this.squad <= 0) {
      this.outcome = 'lost';
      this.emit(EVENT.lostShift);
      return;
    }
    if (this.shift === OVERTIME || this.nextBeat < this.beats.length) return;
    const isOver = this.beats.some((beat) => 'boss' in beat)
      ? this.boss < 0
      : this.foes === 0 && !this.sledX.length && !this.gates;
    if (!isOver) return;
    this.outcome = 'won';
    this.emit(EVENT.won);
  }

  /** Stars for a covered shift. */
  get stars(): number {
    const plan = SHIFTS[this.shift];
    if (this.outcome !== 'won' || !plan) return 0;
    return 1 + plan.stars.filter((count) => this.squad >= count).length;
  }
}

/** Dice that always fall the same way for the same seed. */
export function dice(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
