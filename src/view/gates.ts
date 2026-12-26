// The pair of gates: candy-cane posts, a coloured pane, big words, and the thing itself hanging in it.
import * as THREE from 'three';
import { TOOLS, type Offer } from '../rules/config.ts';
import type { Game } from '../rules/game.ts';
import { ICING, SNOW } from './materials.ts';
import { ball, blowerOnly, cannonOnly, join, mug, part, toolOnly, tube } from './models.ts';

const WIDE = 4.3;
const HIGH = 2.7;
const GOOD = '#2f9bff';
const KIT = '#ffab1f';
const BAD = '#e6304a';

function posts(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const striped = (x: number) => {
    for (let i = 0; i < 9; i++) {
      parts.push(
        part(
          tube(0.13, 0.13, 0.34, 9),
          i % 2 ? '#fff6f0' : '#d8263f',
          x,
          0.17 + i * 0.34,
          0,
          ICING,
        ),
      );
    }
    parts.push(part(ball(0.24, 10, 7), '#eef4ff', x, 3.12, 0, SNOW));
  };
  striped(-4.45);
  striped(0);
  striped(4.45);
  for (let i = 0; i < 26; i++) {
    const x = -4.45 + (i + 0.5) * (8.9 / 26);
    const bar = tube(0.1, 0.1, 0.36, 8).rotateZ(Math.PI / 2);
    parts.push(part(bar, i % 2 ? '#fff6f0' : '#d8263f', x, 2.92, 0, ICING));
  }
  return join(...parts);
}

export type Words = { big: string; small: string; color: string };

/** What a gate says. */
export function wordsFor(offer: Offer, game: Game): Words {
  if (offer.kind === 'add') return { big: `+${offer.count}`, small: '', color: GOOD };
  if (offer.kind === 'times') return { big: `×${offer.count}`, small: '', color: GOOD };
  if (offer.kind === 'climb') {
    const count = Math.round(offer.count);
    const isFull = offer.count >= offer.most;
    return {
      big: count < 0 ? `−${-count}` : `+${count}`,
      small: isFull ? 'Full!' : 'Shoot to raise',
      color: count < 0 ? BAD : GOOD,
    };
  }
  if (offer.kind === 'tool') {
    const { name, does } = TOOLS[offer.tool];
    const isSame = offer.tool === game.tool;
    const level = game.levelAfter(offer.tool);
    const isTop = isSame && level === game.level;
    return {
      big: name,
      small: isTop ? 'Already the best' : isSame ? `Upgrade to level ${level}` : does,
      color: KIT,
    };
  }
  if (offer.kind === 'coffee') return { big: 'Coffee', small: 'All fire faster', color: KIT };
  if (offer.kind === 'cannon') return { big: 'Cannon', small: 'Rolls along', color: KIT };
  return { big: 'Snow blower', small: 'Slows them down', color: KIT };
}

class Pane {
  readonly group = new THREE.Group();
  private pen: CanvasRenderingContext2D;
  private texture: THREE.CanvasTexture;
  private pane: THREE.MeshBasicMaterial;
  private words: THREE.Mesh;
  private written = '';
  private bump = 0;
  private thing: THREE.Mesh | null = null;

  constructor(x: number) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 320;
    this.pen = canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.pane = new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), this.pane);
    pane.position.y = HIGH / 2 + 0.05;
    pane.renderOrder = 3;
    this.words = new THREE.Mesh(
      new THREE.PlaneGeometry(WIDE, HIGH),
      new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthTest: false }),
    );
    this.words.position.set(0, HIGH / 2 + 0.05, 0.1);
    this.words.renderOrder = 7;
    this.group.add(pane, this.words);
    this.group.position.x = x;
  }

  hang(thing: THREE.Mesh | null): void {
    if (this.thing) this.group.remove(this.thing);
    this.thing = thing;
    if (thing) this.group.add(thing);
  }

  write(words: Words, isQuiet = false): void {
    const text = `${words.big}|${words.small}|${words.color}`;
    if (text === this.written) return;
    if (this.written && !isQuiet) this.bump = 1;
    this.written = text;
    const { pen } = this;
    pen.clearRect(0, 0, 512, 320);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.lineJoin = 'round';
    const hasThing = this.thing !== null;
    const line = (what: string, size: number, y: number) => {
      pen.font = `900 ${size}px ui-rounded, "SF Pro Rounded", system-ui, sans-serif`;
      const wide = pen.measureText(what).width;
      if (wide > 470)
        pen.font = pen.font.replace(`${size}px`, `${Math.floor((size * 470) / wide)}px`);
      pen.strokeStyle = 'rgba(12, 10, 40, .85)';
      pen.lineWidth = size * 0.2;
      pen.strokeText(what, 256, y);
      pen.fillStyle = '#fff';
      pen.fillText(what, 256, y);
    };
    if (hasThing) line(words.big, 84, 210);
    else line(words.big, 190, words.small ? 130 : 165);
    if (words.small) line(words.small, 46, 278);
    this.pane.color.set(words.color);
    this.texture.needsUpdate = true;
  }

  /** chosen: the squad is lined up with this one. gone: seconds since it was walked through. */
  draw(seconds: number, time: number, isChosen: boolean, gone: number, wasTaken: boolean): void {
    this.bump = Math.max(0, this.bump - seconds * 9);
    const fade = gone < 0 ? 1 : Math.max(0, 1 - gone * (wasTaken ? 3.5 : 5));
    this.pane.opacity = (isChosen ? 0.62 + 0.08 * Math.sin(time * 8) : 0.3) * fade;
    const words = this.words.material as THREE.MeshBasicMaterial;
    words.opacity = (isChosen ? 1 : 0.72) * fade;
    const grow = gone >= 0 && wasTaken ? 1 + gone * 1.6 : 1;
    this.words.scale.setScalar((isChosen ? 1.06 : 0.92) * grow + this.bump * 0.06);
    if (this.thing) {
      this.thing.rotation.y = time * 1.6;
      this.thing.position.y = 2.05 + Math.sin(time * 3) * 0.06;
      this.thing.visible = gone < 0;
    }
  }
}

export class Gates {
  private group = new THREE.Group();
  private panes = [new Pane(-2.22), new Pane(2.22)];
  private things = new Map<string, THREE.Mesh[]>();
  private make: Record<string, () => THREE.BufferGeometry> = {
    coffee: mug,
    cannon: cannonOnly,
    blower: blowerOnly,
  };
  private material: THREE.Material;
  private shown = -1;
  private gone = -1;
  private taken = 0;
  private time = 0;

  constructor(scene: THREE.Scene, material: THREE.Material) {
    this.material = material;
    this.group.add(new THREE.Mesh(posts(), material), ...this.panes.map(({ group }) => group));
    this.group.visible = false;
    scene.add(this.group);
  }

  get isVisible(): boolean {
    return this.group.visible;
  }

  reset(): void {
    this.shown = -1;
    this.gone = -1;
    this.group.visible = false;
  }

  private thingFor(offer: Offer, side: number): THREE.Mesh | null {
    if (offer.kind === 'add' || offer.kind === 'times' || offer.kind === 'climb') return null;
    const name = offer.kind === 'tool' ? `tool${offer.tool}` : offer.kind;
    let pair = this.things.get(name);
    if (!pair) {
      const shape = offer.kind === 'tool' ? toolOnly(offer.tool) : this.make[offer.kind]();
      pair = [0, 1].map(() => new THREE.Mesh(shape, this.material));
      const size = offer.kind === 'tool' ? 1.05 : offer.kind === 'coffee' ? 1 : 0.62;
      for (const one of pair) one.scale.setScalar(size);
      this.things.set(name, pair);
    }
    return pair[side];
  }

  draw(game: Game, seconds: number, rollBy: number, between: number): void {
    this.time += seconds;
    if (game.gates) {
      const isNew = this.shown !== game.gatesTaken;
      this.group.visible = true;
      this.group.position.z = -game.gateD + (1 - between) * -0.1;
      this.taken = game.x < 0 ? 0 : 1;
      this.gone = -1;
      game.gates.forEach((offer, side) => {
        if (isNew) this.panes[side].hang(this.thingFor(offer, side));
        this.panes[side].write(wordsFor(offer, game), isNew);
      });
      this.shown = game.gatesTaken;
    } else if (this.group.visible) {
      this.gone = Math.max(0, this.gone) + seconds;
      this.group.position.z += rollBy;
      if (this.gone > 1.6) this.group.visible = false;
    }
    if (!this.group.visible) return;
    this.panes.forEach((pane, side) => {
      pane.draw(seconds, this.time, side === this.taken, this.gone, side === this.taken);
    });
  }
}
