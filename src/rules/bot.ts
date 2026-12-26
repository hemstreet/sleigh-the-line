// Computer players with a thumb like yours: they see late, aim badly and follow one thing at a time.
import {
  BOSS,
  CRATE,
  FOES,
  GATES,
  NUTCRACKER,
  ROAD,
  SLED,
  SNOWBALL,
  type Offer,
} from './config.ts';
import { dice, type Game } from './game.ts';

export type Habit =
  'sensible' | 'random' | 'left' | 'worst' | 'headcount' | 'tools' | 'times' | 'noShoot';

export type Player = {
  /** Seconds between two decisions, and from a decision to the thumb. */
  every: number;
  delay: number;
  /** Metres that the thumb is off, at most. */
  error: number;
  /** How often it takes the wrong gate or misses a warning. */
  slips: number;
  habit: Habit;
};

export const BEGINNER: Player = {
  every: 0.6,
  delay: 0.4,
  error: 0.9,
  slips: 0.25,
  habit: 'sensible',
};
export const PRACTISED: Player = {
  every: 0.25,
  delay: 0.25,
  error: 0.35,
  slips: 0.04,
  habit: 'sensible',
};

export class Bot {
  private game: Game;
  private player: Player;
  private random: () => number;
  private next = 0;
  private due = Infinity;
  private goal = 0;
  private pair = -1;
  private side = 1;
  private slipped = false;

  constructor(game: Game, player: Player, seed: number) {
    this.game = game;
    this.player = player;
    this.random = dice(seed * 7919 + 13);
  }

  /** Call once before each step. */
  think(): void {
    const { game, player } = this;
    if (game.time >= this.due) {
      game.wantX = this.goal;
      this.due = Infinity;
    }
    if (game.time < this.next || this.due !== Infinity) return;
    this.next = game.time + player.every * (0.7 + this.random() * 0.6);
    this.goal = this.choose() + (this.random() * 2 - 1) * player.error;
    this.due = game.time + player.delay;
  }

  private choose(): number {
    const { game } = this;
    const lanes = Array.from({ length: 17 }, (_, i) => -4 + i * 0.5);
    let best = game.x;
    let bestScore = -Infinity;
    for (const x of lanes) {
      const score = this.worthOf(x);
      if (score > bestScore) {
        bestScore = score;
        best = x;
      }
    }
    return best;
  }

  private worthOf(x: number): number {
    const { game, player } = this;
    const half = game.half + 0.3;
    let score = -Math.abs(x - game.x) * 0.05;
    for (let i = 0; i < game.foes; i++) {
      const kind = game.foeKind[i];
      const foe = FOES[kind];
      const off = Math.abs(game.foeX[i] - x);
      if (kind === SLED) {
        if (off < half + foe.radius && game.foeD[i] > -1) score -= 30;
      } else if (off < half + foe.radius * 0.6) {
        const soon = 1 / (0.8 + Math.max(0, game.foeD[i]) / foe.speed);
        if (kind === CRATE) score += game.foeD[i] > 5 ? 9 : -8;
        else score += kind === BOSS ? 3 : foe.takes * soon;
      }
    }
    if (!this.slipped) {
      for (const sled of game.sledX) if (Math.abs(sled - x) < half + 0.9) score -= 25;
      const isMarked = Math.abs(game.markX - x) < NUTCRACKER.lane + game.half * 0.5 + 0.2;
      if (game.markWait > 0 && isMarked) score -= 25;
    }
    if (game.gates) {
      if (this.pair !== game.gatesTaken) this.pickGate();
      const offer = game.gates[this.side < 0 ? 0 : 1];
      const isWork =
        player.habit !== 'noShoot' && offer.kind === 'climb' && offer.count < offer.most;
      const isClose = game.gateD < GATES.speed * (1 + player.delay + player.every);
      if ((isWork || isClose) && x * this.side < 0.6) score -= isClose ? 60 : 12;
    }
    if (Math.abs(x) > ROAD.half - 0.5) score -= 2;
    return score;
  }

  private pickGate(): void {
    const { game, player } = this;
    const [left, right] = game.gates!;
    this.pair = game.gatesTaken;
    this.slipped = this.random() < player.slips;
    const isLeft = this.valueOf(left) >= this.valueOf(right);
    this.side = isLeft ? -1 : 1;
    if (player.habit === 'worst') this.side = -this.side;
    if (player.habit === 'left') this.side = -1;
    const isWild = player.habit === 'random' || this.slipped;
    if (isWild) this.side = this.random() < 0.5 ? -1 : 1;
  }

  /** What an offer is worth, counted in elves. */
  private valueOf(offer: Offer): number {
    const { squad, tool, level } = this.game;
    const { habit } = this.player;
    const isCount = offer.kind === 'add' || offer.kind === 'times' || offer.kind === 'climb';
    if (habit === 'headcount' && isCount) return 100;
    if (habit === 'tools' && !isCount) return 100;
    if (habit === 'times' && offer.kind === 'times') return 100;
    if (offer.kind === 'add') return offer.count;
    if (offer.kind === 'times') return squad * (offer.count - 1);
    if (offer.kind === 'climb') return habit === 'noShoot' ? offer.count : offer.most * 0.7;
    if (offer.kind === 'tool') {
      if (offer.tool === tool) return level < 3 ? squad * 0.45 + 3 : 0;
      return tool === SNOWBALL ? squad * 0.6 + 6 : squad * 0.15 + 2;
    }
    if (offer.kind === 'coffee') return squad * 0.3 + 2;
    return squad * 0.4 + 5;
  }
}
