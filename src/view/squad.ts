// The squad: every elf has its own place, hurries after it, hops in at a gate and leaves a hat behind.
import * as THREE from 'three';
import { CARTS, SQUAD, TOOLS } from '../rules/config.ts';
import { shape, type Game } from '../rules/game.ts';
import { Batch } from './batch.ts';
import type { Effects } from './effects.ts';
import { TOOL_COLORS, blowerBody, blowerFan, cannonBarrel, cart, elf } from './models.ts';

const SIZE = 0.56;
/** Seconds from popping up to full size. */
const GROW = 0.32;

type Elf = {
  x: number;
  z: number;
  goX: number;
  age: number;
  phase: number;
  flash: number;
  offX: number;
  offZ: number;
};

export class Squad {
  private elves: Elf[] = [];
  private bodies: Batch[];
  private carts: Batch;
  private barrels: Batch;
  private blowers: Batch;
  private fans: Batch;
  private aims = [0, 0];
  private kicks = [0, 0];
  private kick = 0;
  private time = 0;
  /** Everybody jumps for joy. */
  isCheering = false;

  constructor(scene: THREE.Scene, material: THREE.Material) {
    const shadow = { shadow: true };
    this.bodies = TOOLS.map((_, i) => new Batch(scene, elf(i), material, SQUAD.most, shadow));
    this.carts = new Batch(scene, cart(), material, CARTS.most, shadow);
    this.barrels = new Batch(scene, cannonBarrel(), material, CARTS.most, shadow);
    this.blowers = new Batch(scene, blowerBody(), material, CARTS.most, shadow);
    this.fans = new Batch(scene, blowerFan(), material, CARTS.most, shadow);
  }

  reset(game: Game): void {
    this.elves.length = 0;
    this.isCheering = false;
    for (let i = 0; i < game.squad; i++) this.join(game, GROW);
  }

  /** Where number i stands, from the middle of the front row. */
  private place(i: number, count: number): [number, number] {
    const { columns } = shape(count);
    const row = Math.floor(i / columns);
    const inRow = Math.min(columns, count - row * columns);
    const nudge = row % 2 && inRow === columns ? 0.12 : 0;
    const x = ((i % columns) - (inRow - 1) / 2) * SQUAD.spacing + nudge;
    return [x, row * SQUAD.spacing + 0.1];
  }

  private join(game: Game, age: number): void {
    const [x, z] = this.place(this.elves.length, Math.max(game.squad, this.elves.length + 1));
    const phase = Math.random() * 6.28;
    // Nobody stands quite where they should.
    const offX = (Math.random() - 0.5) * 0.2;
    const offZ = (Math.random() - 0.5) * 0.2;
    this.elves.push({ x: game.x + x, z, goX: 0, age, phase, flash: 0, offX, offZ });
  }

  /** New elves pop up one after the other, front to back. */
  welcome(game: Game): void {
    const missing = game.squad - this.elves.length;
    for (let i = 0; i < missing; i++) this.join(game, -i * Math.min(0.03, 0.5 / missing));
  }

  /** The ones closest to the trouble go. */
  lose(count: number, x: number, z: number, tool: number, effects: Effects): void {
    for (let i = 0; i < count && this.elves.length; i++) {
      let nearest = 0;
      let best = Infinity;
      this.elves.forEach((one, k) => {
        const away = Math.hypot(one.x - x, one.z - z);
        if (away < best) [best, nearest] = [away, k];
      });
      const gone = this.elves[nearest];
      // The last in line takes over the gap.
      const last = this.elves.pop()!;
      if (last !== gone) this.elves[nearest] = last;
      effects.hat(gone.x, gone.z, TOOL_COLORS[tool]);
      if (i < 6) effects.burst(gone.x, 0.7, gone.z, 5, [TOOL_COLORS[tool], '#ffffff'], 0.13, 4, 2);
    }
  }

  newTool(): void {
    this.elves.forEach((one, i) => {
      one.flash = 1 + i * 0.012;
      one.age = Math.min(one.age, GROW * 0.45 - i * 0.004);
    });
  }

  volley(): void {
    this.kick = 1;
  }
  cannon(number: number, x: number, d: number, from: number): void {
    this.aims[number] = Math.atan2(from - x, d);
    this.kicks[number] = 1;
  }

  draw(game: Game, squadX: number, seconds: number, isWalking: boolean, isCalm: boolean): void {
    this.time += seconds;
    this.kick = Math.max(0, this.kick - seconds * 9);
    // Whatever happened, the picture always has as many elves as the rules.
    while (this.elves.length > game.squad) this.elves.pop();
    if (this.elves.length < game.squad) this.welcome(game);

    this.bodies.forEach((batch) => batch.begin());
    const batch = this.bodies[game.tool];
    const step = isCalm ? 0.4 : 1;
    this.elves.forEach((one, i) => {
      const [offX, offZ] = this.place(i, this.elves.length);
      const row = offZ / SQUAD.spacing;
      const before = one.x;
      one.x +=
        (squadX + offX + one.offX - one.x) *
        (1 - Math.exp(-seconds * Math.max(11, 26 - row * 1.6)));
      one.z += (offZ + one.offZ - one.z) * (1 - Math.exp(-seconds * 9));
      const goX = seconds > 0 ? (one.x - before) / seconds : 0;
      one.goX += (goX - one.goX) * Math.min(1, seconds * 12);
      one.age += seconds;
      one.flash = Math.max(0, one.flash - seconds * 3.2);
      if (one.age <= 0) return;
      const grown = Math.min(1, one.age / GROW);
      // A little too big for a moment, then right.
      const size = SIZE * (grown < 1 ? 1.18 * Math.sin(grown * 1.9) + 0.06 * grown : 1);
      const beat = this.time * 11 + one.phase * 0.35 + row * 0.5;
      const hop = this.isCheering
        ? Math.abs(Math.sin(this.time * 6 + one.phase)) * 0.55
        : isWalking
          ? Math.abs(Math.sin(beat)) * 0.09 * step
          : 0;
      const arrive = Math.sin(grown * Math.PI) * 0.5;
      const lean = Math.max(-0.3, Math.min(0.3, one.goX * -0.035)) * step;
      const sway = isWalking ? Math.sin(beat) * 0.06 * step : 0;
      const back = this.kick * 0.07 * step;
      batch.add(one.x, hop + arrive, one.z + back, size, size, size, 0, 0, lean + sway);
      const trail = Math.max(-0.5, Math.min(0.5, one.goX * -0.06));
      batch.extra(trail, 0.05 + hop * 0.6, Math.min(1, one.flash) * 0.85, 0);
    });
    this.bodies.forEach((one) => one.end());
    this.drawCarts(game, squadX, seconds);
  }

  private drawCarts(game: Game, squadX: number, seconds: number): void {
    const batches = [this.carts, this.barrels, this.blowers, this.fans];
    batches.forEach((batch) => batch.begin());
    game.carts.forEach(({ kind }, number) => {
      const x = game.cartX(number) - game.x + squadX;
      const z = 0.5;
      this.kicks[number] = Math.max(0, this.kicks[number] - seconds * 4);
      this.carts.add(x, 0, z, 0.8);
      if (kind === 'cannon') {
        const back = this.kicks[number] * 0.25;
        this.barrels.add(x, 0.42, z + back, 0.85, 0.85, 0.85, 0.12, this.aims[number]);
      } else {
        this.blowers.add(x, 0.4, z, 0.8);
        this.fans.add(x, 0.9, z - 0.28, 0.8, 0.8, 0.8, 0, 0, this.time * 22);
      }
    });
    batches.forEach((batch) => batch.end());
  }

  /** A little snow from every blower, for the effects. */
  blowerSpots(game: Game, squadX: number): number[] {
    return game.carts.flatMap(({ kind }, i) =>
      kind === 'blower' ? [game.cartX(i) - game.x + squadX] : [],
    );
  }
}
