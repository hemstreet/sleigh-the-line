// Everybody who comes down the road, and everything that is thrown at them.
import * as THREE from 'three';
import { BOSS, CRATE, GIANT, GINGER, NUTCRACKER, SLED, SOLDIER, TOOLS } from '../rules/config.ts';
import { MOST_FOES, MOST_SHOTS, type Game } from '../rules/game.ts';
import { Batch } from './batch.ts';
import {
  clipboard,
  crate,
  gingerBody,
  gingerHead,
  nutcracker,
  shotShapes,
  sled,
  soldier,
} from './models.ts';

/** Closer than this they get faces and icing. */
const NEAR = 15;
const GINGER_SIZE = 0.86;
const GIANT_SIZE = 2.5;
const BOSS_SIZE = 1.35;

export class Horde {
  private bodies: Batch[];
  private heads: Batch[];
  private soldiers: Batch;
  private sleds: Batch;
  private crates: Batch;
  private bosses: Batch;
  private boards: Batch;
  private bars: Batch;
  private spots: Batch;
  private shots: Batch[];
  private lanes: Batch;
  private all: Batch[];
  private time = 0;
  /** 1 right after a slam, then down to 0. */
  private slam = 0;
  private slamX = 0;

  constructor(scene: THREE.Scene, material: THREE.Material) {
    const shadow = { shadow: true };
    const pair = [true, false];
    this.bodies = pair.map(
      (isNear) => new Batch(scene, gingerBody(isNear), material, MOST_FOES, shadow),
    );
    this.heads = pair.map(
      (isNear) => new Batch(scene, gingerHead(isNear), material, MOST_FOES, shadow),
    );
    this.soldiers = new Batch(scene, soldier(), material, 80, shadow);
    this.sleds = new Batch(scene, sled(), material, 8, shadow);
    this.crates = new Batch(scene, crate(), material, 6, shadow);
    this.bosses = new Batch(scene, nutcracker(), material, 1, shadow);
    this.boards = new Batch(scene, clipboard(), material, 2, shadow);
    this.shots = shotShapes.map((make) => new Batch(scene, make(), material, MOST_SHOTS));
    const flat = (opacity: number) =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        opacity,
        depthWrite: false,
        toneMapped: false,
      });
    this.bars = new Batch(scene, new THREE.PlaneGeometry(1, 1), flat(0.95), 40, { order: 6 });
    this.spots = new Batch(
      scene,
      new THREE.CircleGeometry(1, 16).rotateX(-Math.PI / 2),
      flat(0.32),
      560,
      { order: 1 },
    );
    this.lanes = new Batch(
      scene,
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      flat(0.45),
      24,
      { order: 1 },
    );
    this.all = [
      ...this.bodies,
      ...this.heads,
      ...this.shots,
      this.soldiers,
      this.sleds,
      this.crates,
      this.bosses,
      this.boards,
      this.bars,
      this.spots,
      this.lanes,
    ];
  }

  reset(): void {
    this.slam = 0;
  }
  slammed(x: number): void {
    this.slam = 1;
    this.slamX = x;
  }

  /** between: how far the picture is from the last step to this one, 0 to 1. */
  draw(game: Game, between: number, seconds: number, squadX: number, hasShadows: boolean): void {
    this.time += seconds;
    this.slam = Math.max(0, this.slam - seconds * 1.6);
    for (const batch of this.all) batch.begin();
    const spot = (x: number, z: number, size: number) => {
      if (hasShadows) return;
      this.spots.add(x, 0.03, z, size);
      this.spots.color(0.05, 0.05, 0.16);
    };
    if (!hasShadows) {
      const rows = Math.ceil(game.squad / 9);
      spot(squadX, rows * 0.25, game.half + 0.3);
    }
    for (let i = 0; i < game.foes; i++) {
      const x = game.foeWasX[i] + (game.foeX[i] - game.foeWasX[i]) * between;
      const d = game.foeWasD[i] + (game.foeD[i] - game.foeWasD[i]) * between;
      this.drawFoe(game, i, x, -d, spot);
    }
    this.drawShots(game, between);
    this.drawWarnings(game);
    for (const batch of this.all) batch.end();
  }

  private drawFoe(
    game: Game,
    i: number,
    x: number,
    z: number,
    spot: (x: number, z: number, size: number) => void,
  ): void {
    const kind = game.foeKind[i];
    const id = game.foeId[i];
    const hit = Math.min(1, game.foeFlash[i] * 9);
    // Under constant fire the big ones would only ever be white.
    const flash = kind === GIANT || kind === CRATE ? hit * 0.22 : hit * 0.75;
    const still = game.foeStill[i] > 0;
    const frozen = still ? 1 : Math.min(0.6, game.foeChill[i] * 0.6);
    const beat = still ? id : this.time * (kind === GIANT ? 5 : 10) + id * 1.7;
    // They turn towards where they are going.
    const turn = Math.max(-0.7, Math.min(0.7, (game.foeX[i] - game.foeWasX[i]) * 14));

    if (kind === GINGER || kind === GIANT) {
      const size = kind === GIANT ? GIANT_SIZE : GINGER_SIZE * (0.94 + ((id * 7) % 10) * 0.014);
      const which = -z < NEAR || kind === GIANT ? 0 : 1;
      const hop = Math.abs(Math.sin(beat)) * 0.1 * size;
      const sway = Math.sin(beat) * 0.13;
      const squash = 1 - hit * 0.08;
      this.bodies[which].add(x, hop, z, size, size * squash, size, 0.06, turn, sway);
      this.bodies[which].extra(0, 0, flash, frozen);
      const top = 1.22 * size * squash;
      const nod = Math.sin(beat * 0.5) * 0.12;
      const headX = x - Math.sin(sway) * top;
      this.heads[which].add(
        headX,
        hop + Math.cos(sway) * top,
        z,
        size,
        size,
        size,
        nod,
        turn,
        sway * 0.4,
      );
      this.heads[which].extra(0, 0, flash, frozen);
      spot(x, z, size * 0.5);
      if (kind === GIANT) this.bar(x, 3.95, z, 2.1, game.foeHealth[i] / game.foeFull[i]);
    } else if (kind === SOLDIER) {
      this.soldiers.add(
        x,
        Math.abs(Math.sin(beat)) * 0.05,
        z,
        0.85,
        0.85,
        0.85,
        0,
        turn,
        Math.sin(beat) * 0.05,
      );
      this.soldiers.extra(0, 0, hit * 0.7, frozen);
      spot(x, z, 0.5);
    } else if (kind === SLED) {
      this.sleds.add(
        x,
        0.03,
        z,
        1.05,
        1.05,
        1.05,
        Math.sin(beat) * 0.03,
        0,
        Math.sin(beat * 0.7) * 0.04,
      );
      this.sleds.extra(0, 0, hit * 0.6, 0);
      spot(x, z, 0.9);
    } else if (kind === CRATE) {
      // Somebody inside is knocking.
      const knock = Math.max(0, Math.sin(this.time * 9 + id)) ** 6 * 0.05;
      this.crates.add(x, knock, z, 1, 1, 1, 0, 0.12 * Math.sin(id), knock);
      this.crates.extra(0, 0, flash, 0);
      spot(x, z, 1.1);
      this.bar(x, 2.2, z, 1.5, game.foeHealth[i] / game.foeFull[i]);
    } else if (kind === BOSS) {
      this.drawBoss(game, x, z, hit, frozen);
      spot(x, z, 1.5);
    }
  }

  private drawBoss(game: Game, x: number, z: number, hit: number, frozen: number): void {
    const isWalking = game.foeD[game.boss] > NUTCRACKER.arrives;
    const beat = this.time * (isWalking ? 7 : 2.4);
    const sway = Math.sin(beat) * (isWalking ? 0.06 : 0.025);
    const winding = game.markWait > 0 ? 1 - game.markWait / NUTCRACKER.warning : 0;
    const hop = isWalking ? Math.abs(Math.sin(beat)) * 0.15 : 0;
    const lean = winding * -0.16 + this.slam * 0.22;
    this.bosses.add(x, hop, z, BOSS_SIZE, BOSS_SIZE, BOSS_SIZE, lean, 0, sway);
    this.bosses.extra(0, 0, hit * 0.14, frozen);
    // The clipboard: in his hand, up in the air while he picks a lane, and then on the lane.
    if (winding > 0) {
      const up = Math.min(1, winding * 1.5);
      const over = Math.max(0, (winding - 0.86) / 0.14);
      const from = { x: x + 1.5, y: 3 + up * 5, z: z + 0.5 };
      const toX = from.x + (game.markX - from.x) * over;
      const y = from.y + (0.4 - from.y) * over;
      const size = 1 + up * 0.7 + over * 0.5;
      this.boards.add(toX, y, from.z * (1 - over), size, size, size, -over * 1.4, up * Math.PI * 2);
    } else if (this.slam > 0.45) {
      this.boards.add(this.slamX, 0.15, 0, 2.2, 2.2, 2.2, -1.5);
    } else {
      this.boards.add(x + 1.6, 2.7 + hop, z + 0.9, 0.72, 0.72, 0.72, -0.2, -0.2);
    }
  }

  private bar(x: number, y: number, z: number, wide: number, share: number): void {
    if (share >= 0.999) return;
    this.bars.add(x, y, z, wide, 0.2, 1, -0.6);
    this.bars.color(0.06, 0.05, 0.16);
    const full = Math.max(0, share) * (wide - 0.1);
    this.bars.add(x - (wide - 0.1 - full) / 2, y, z + 0.02, full, 0.12, 1, -0.6);
    this.bars.color(1, 0.62, 0.2);
  }

  private drawShots(game: Game, between: number): void {
    const back = (1 - between) / 60;
    for (let s = 0; s < game.shots; s++) {
      const tool = game.shotTool[s];
      const d = game.shotD[s] - game.shotSpeed[s] * back;
      // A bauble is lobbed.
      const high = tool === 4 ? 0.7 + Math.sin(Math.min(1, d / 24) * Math.PI) * 1.1 : 0.62;
      const spin = tool === 2 ? d * 1.4 : 0;
      const turn = Math.atan2(-game.shotSide[s], TOOLS[tool].speed);
      const size = 1 + (game.level - 1) * 0.16;
      this.shots[tool].add(game.shotX[s], high, -d, size, size, size, 0, turn + spin, 0);
    }
  }

  /** Red lanes: a sled is coming, or a clipboard. */
  private drawWarnings(game: Game): void {
    const blink = 0.72 + 0.28 * Math.sin(this.time * 16);
    const lane = (x: number, wide: number, far: number, light: number) => {
      this.lanes.add(x, 0.05, -far / 2 + 2.5, wide, 1, far + 5);
      this.lanes.color(1 * light, 0.12 * light, 0.16 * light);
    };
    for (const x of game.sledX) lane(x, 1.9, 44, blink);
    for (let i = 0; i < game.foes; i++) {
      if (game.foeKind[i] === SLED && game.foeD[i] > 0) lane(game.foeX[i], 1.9, game.foeD[i], 0.8);
    }
    if (game.markWait > 0) lane(game.markX, NUTCRACKER.lane * 2, 20, blink);
  }
}
