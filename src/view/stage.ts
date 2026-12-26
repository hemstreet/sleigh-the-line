// Puts the picture together: camera, light, road, squad, horde and gates, and what every event looks like.
import * as THREE from 'three';
import { BOSS, CRATE, GATES, GIANT, NUTCRACKER, SLED, SOLDIER, TOOLS } from '../rules/config.ts';
import { EVENT, OVERTIME, type Event, type Game } from '../rules/game.ts';
import { Effects } from './effects.ts';
import { Gates } from './gates.ts';
import { Horde } from './horde.ts';
import { lit, rolled, surroundings } from './materials.ts';
import { TOOL_COLORS } from './models.ts';
import { Road } from './road.ts';
import { Squad } from './squad.ts';

const DOUGH = ['#8a4316', '#a8582a', '#fff2dc', '#6d3210'];
const EYE = new THREE.Vector3(0, 12.5, 12.5);
/** Half the road and a bit of the verge, always in the picture at the squad. */
const HALF_WIDE = 5.5;

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly effects: Effects;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(60, 0.5, 0.5, 160);
  private road: Road;
  private squad: Squad;
  private horde: Horde;
  private gates: Gates;
  private moon: THREE.DirectionalLight;
  private march = 1;
  private spot = new THREE.Vector3();
  private wide = 1;
  private high = 1;
  private sharp = 2;
  private isCalm = false;
  private hasShadows = true;
  private puffs = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = true;
    this.scene.fog = new THREE.Fog('#382c66', 28, 80);
    this.scene.environment = surroundings(this.renderer);
    this.scene.environmentIntensity = 0.5;
    this.scene.add(new THREE.HemisphereLight('#b9c8ff', '#8a7ab0', 1.1));
    this.moon = new THREE.DirectionalLight('#dfe6ff', 2.1);
    this.moon.position.set(-9, 17, 4);
    this.moon.target.position.set(0, 0, -10);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(1024, 1024);
    this.moon.shadow.bias = -0.0015;
    this.moon.shadow.normalBias = 0.03;
    Object.assign(this.moon.shadow.camera, {
      left: -20,
      right: 20,
      top: 17,
      bottom: -17,
      near: 1,
      far: 60,
    });
    this.scene.add(this.moon, this.moon.target);
    const many = lit({ isMany: true, rim: 0.5 });
    this.road = new Road(this.scene);
    this.squad = new Squad(this.scene, many);
    this.horde = new Horde(this.scene, many);
    this.gates = new Gates(this.scene, lit({ rim: 0.2 }));
    this.effects = new Effects(this.scene);
  }

  /** quality: 2 is everything, 0 is for slow phones. */
  setQuality(quality: number, isCalm: boolean): void {
    this.sharp = [1.1, 1.5, 2][quality];
    this.hasShadows = quality > 0;
    this.moon.castShadow = this.hasShadows;
    this.isCalm = isCalm;
    this.effects.amount = (quality === 0 ? 0.5 : 1) * (isCalm ? 0.4 : 1);
    this.resize(this.wide, this.high);
  }

  resize(wide: number, high: number): void {
    this.wide = wide;
    this.high = high;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.sharp));
    this.renderer.setSize(wide, high, false);
    const { camera } = this;
    camera.aspect = wide / high;
    const half = Math.max(
      Math.atan(HALF_WIDE / EYE.length() / camera.aspect),
      (24 * Math.PI) / 180,
    );
    camera.fov = (half * 360) / Math.PI;
    camera.position.copy(EYE);
    // The last row of a full squad stands just above the bottom edge.
    camera.rotation.set(half - (59 * Math.PI) / 180, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  /** Where a spot on the road is on the screen, in pixels. */
  project(x: number, y: number, z: number): { x: number; y: number } {
    this.spot.set(x, y, z).project(this.camera);
    return { x: ((this.spot.x + 1) / 2) * this.wide, y: ((1 - this.spot.y) / 2) * this.high };
  }
  /** Metres across the road for each pixel, at the squad. */
  get metresPerPixel(): number {
    return 9 / (this.project(4.5, 0, 0).x - this.project(-4.5, 0, 0).x);
  }

  reset(game: Game): void {
    this.effects.clear();
    this.squad.reset(game);
    this.horde.reset();
    this.gates.reset();
  }
  cheer(): void {
    this.squad.isCheering = true;
  }

  /** What it looks like when something happens. */
  show(event: Event, game: Game): void {
    const { kind, x, d, a } = event;
    const z = -d;
    const { effects } = this;
    if (kind === EVENT.volley) this.squad.volley();
    else if (kind === EVENT.hit) {
      if (Math.random() < 0.35) effects.burst(x, 0.8, z, 2, hitColors(a), 0.1, 3, -1.5);
    } else if (kind === EVENT.death) this.showDeath(x, z, a);
    else if (kind === EVENT.blast) {
      effects.ring(x, z, a, 0.32, '#ffd9a0');
      effects.burst(x, 0.5, z, 7, ['#c050e8', '#ffd24a', '#ffffff'], 0.15, 6);
      effects.puff(x, 0.6, z, a * 0.45, 0.3, '#ffe9c8');
    } else if (kind === EVENT.freeze) {
      effects.burst(x, 0.8, z, 5, ['#bfeaff', '#ffffff'], 0.13, 3.5);
    } else if (kind === EVENT.lost) {
      this.squad.lose(a, x, z, game.tool, effects);
    } else if (kind === EVENT.joined || kind === EVENT.crateOpen) {
      this.squad.welcome(game);
      effects.ring(game.x, 0.6, game.half + 1.4, 0.5, '#8fd0ff');
      if (kind === EVENT.crateOpen) {
        effects.burst(x, 0.9, z, 22, ['#a8743c', '#7c4f24', '#c89858'], 0.3, 7);
      }
    } else if (kind === EVENT.tool || kind === EVENT.coffee || kind === EVENT.cart) {
      this.squad.newTool();
      const color = kind === EVENT.tool ? TOOL_COLORS[a] : '#ffb84a';
      effects.ring(game.x, 0.6, game.half + 1.8, 0.55, color);
      effects.burst(game.x, 1, 0.6, 18, [color, '#ffffff'], 0.15, 7);
    } else if (kind === EVENT.climbed) {
      effects.burst(x, 1.5, z, 18, ['#8fd0ff', '#ffffff', '#ffd84a'], 0.16, 7);
    } else if (kind === EVENT.sledHit) {
      effects.burst(x, 0.8, z, 26, ['#c8283c', '#1f86e8', '#ffd84a', '#1f9d55'], 0.28, 9, 4);
    } else if (kind === EVENT.slam) {
      this.horde.slammed(x);
      effects.ring(x, 0, 3.2, 0.5, '#ffb0a0');
      effects.burst(x, 0.3, 0, 26, ['#eef4ff', '#ffffff'], 0.2, 8);
      for (let i = 0; i < 6; i++) effects.puff(x + (i - 2.5) * 0.7, 0.4, 0, 0.6, 0.5, '#dfe9ff');
    } else if (kind === EVENT.bump) {
      effects.ring(x, 0, 4, 0.5, '#ff8a7a');
    } else if (kind === EVENT.cannon) {
      const from = game.cartX(a);
      this.squad.cannon(a, x, d, from);
      effects.puff(from, 1.1, -0.8, 0.45, 0.35, '#fff2dc');
      effects.burst(x, 0.5, z, 6, ['#d62f45', '#ffffff'], 0.16, 6);
    }
  }

  private showDeath(x: number, z: number, kind: number): void {
    const { effects } = this;
    if (kind === BOSS) {
      effects.burst(x, 3, z, 70, ['#b81d33', '#e8b83c', '#15151f', '#fff6ea'], 0.42, 13);
      effects.ring(x, z, 9, 0.9, '#ffe08a');
    } else if (kind === GIANT) {
      effects.burst(x, 2, z, 34, DOUGH, 0.42, 9);
      effects.ring(x, z, 3.4, 0.5, '#ffd9a0');
      for (let i = 0; i < 3; i++) effects.head(x + i - 1, z);
    } else if (kind === SOLDIER) {
      effects.burst(x, 0.9, z, 12, ['#b3202f', '#e8b83c', '#3f63a8', '#15151f'], 0.2, 6);
    } else if (kind === SLED) {
      effects.burst(x, 0.7, z, 18, ['#c8283c', '#1f86e8', '#ffd84a'], 0.26, 8);
    } else if (kind !== CRATE) {
      effects.burst(x, 0.7, z, 6, DOUGH, 0.17, 4.5);
      if (Math.random() < 0.22) effects.head(x, z);
    }
  }

  draw(game: Game, wasX: number, between: number, seconds: number, isMarching: boolean): void {
    // The road stops for the boss, but not before the last gates are out of the picture. Overtime never stops.
    const isReview =
      game.shift !== OVERTIME &&
      game.boss >= 0 &&
      game.foeD[game.boss] < NUTCRACKER.arrives + 1 &&
      !this.gates.isVisible;
    const goal = isMarching && !isReview ? 1 : 0;
    this.march += (goal - this.march) * (1 - Math.exp(-seconds * 5));
    const rollBy = GATES.speed * this.march * seconds;
    rolled.value += rollBy;
    const x = wasX + (game.x - wasX) * between;
    this.road.draw(seconds, rollBy);
    this.gates.draw(game, seconds, rollBy, between);
    this.horde.draw(game, between, seconds, x, this.hasShadows);
    this.squad.draw(game, x, seconds, this.march > 0.3, this.isCalm);
    this.puffs += seconds;
    if (this.puffs > 0.05) {
      this.puffs = 0;
      for (const spot of this.squad.blowerSpots(game, x)) {
        this.effects.puff(spot, 0.9, -0.6, 0.32, 0.8, '#dff0ff', -13);
      }
    }
    this.effects.draw(seconds, rollBy);
    this.renderer.render(this.scene, this.camera);
  }
}

const hitColors = (tool: number): string[] =>
  TOOLS[tool].chill
    ? ['#bfeaff', '#ffffff']
    : tool === 1
      ? ['#ffe08a', '#ffffff']
      : ['#ffffff', '#c98a5a'];
