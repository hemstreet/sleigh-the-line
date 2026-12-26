// Loose things that fly, roll and fade. They never touch the rules. When a pool is full the oldest is used again.
import * as THREE from 'three';
import { Batch } from './batch.ts';
import { lit } from './materials.ts';
import { ball, gingerHead, hatOnly, part, soft } from './models.ts';

type Bit = {
  x: number;
  y: number;
  z: number;
  goX: number;
  goY: number;
  goZ: number;
  left: number;
  life: number;
  size: number;
  color: THREE.Color;
  isSoft: boolean;
};
type Ring = { x: number; z: number; size: number; left: number; life: number; color: THREE.Color };
type Roller = {
  x: number;
  y: number;
  z: number;
  goX: number;
  goY: number;
  goZ: number;
  turn: number;
  left: number;
  color: THREE.Color;
};

const MOST_BITS = 420;
const MOST_RINGS = 20;
const MOST_ROLLERS = 40;
const GRAVITY = 21;
const chance = Math.random;
const known = new Map<string, THREE.Color>();
const colorOf = (name: string) => {
  let color = known.get(name);
  if (!color) known.set(name, (color = new THREE.Color(name)));
  return color;
};

export class Effects {
  /** Below 1 on slow phones and with reduced motion: fewer loose bits. */
  amount = 1;
  private bits: Bit[] = [];
  private rings: Ring[] = [];
  private heads: Roller[] = [];
  private hats: Roller[] = [];
  private bitAt = 0;
  private hardBatch: Batch;
  private softBatch: Batch;
  private ringBatch: Batch;
  private headBatch: Batch;
  private hatBatch: Batch;

  constructor(scene: THREE.Scene) {
    const glow = (opacity: number) =>
      new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false });
    const toys = lit({ isMany: true });
    this.hardBatch = new Batch(scene, part(soft(1, 1, 1, 0.25), '#ffffff'), toys, MOST_BITS);
    this.softBatch = new Batch(scene, ball(1, 14, 10), glow(0.4), MOST_BITS, { order: 4 });
    const ring = new THREE.RingGeometry(0.86, 1, 40).rotateX(-Math.PI / 2);
    this.ringBatch = new Batch(scene, ring, glow(0.8), MOST_RINGS, { order: 2 });
    this.headBatch = new Batch(scene, gingerHead(true), toys, MOST_ROLLERS, { shadow: true });
    this.hatBatch = new Batch(scene, hatOnly(), toys, MOST_ROLLERS, { shadow: true });
  }

  clear(): void {
    this.bits.length = 0;
    this.rings.length = 0;
    this.heads.length = 0;
    this.hats.length = 0;
  }

  private bit(bit: Bit): void {
    if (this.bits.length < MOST_BITS) this.bits.push(bit);
    else this.bits[this.bitAt++ % MOST_BITS] = bit;
  }

  /** Crumbs in all directions, pushed the way the blow went. */
  burst(
    x: number,
    y: number,
    z: number,
    count: number,
    colors: string[],
    size: number,
    speed: number,
    push = 0,
  ): void {
    const many = Math.ceil(count * this.amount);
    for (let i = 0; i < many; i++) {
      const angle = chance() * Math.PI * 2;
      const fast = speed * (0.3 + chance() * 0.7);
      const life = 0.4 + chance() * 0.4;
      this.bit({
        x,
        y,
        z,
        goX: Math.cos(angle) * fast,
        goY: speed * (0.4 + chance() * 0.8),
        goZ: Math.sin(angle) * fast + push,
        left: life,
        life,
        size: size * (0.6 + chance() * 0.8),
        color: colorOf(colors[i % colors.length]),
        isSoft: false,
      });
    }
  }

  puff(x: number, y: number, z: number, size: number, life: number, color: string, goZ = 0): void {
    if (this.amount < 1 && chance() > this.amount) return;
    this.bit({
      x,
      y,
      z,
      goX: (chance() - 0.5) * 0.8,
      goY: 0.7,
      goZ,
      left: life,
      life,
      size,
      color: colorOf(color),
      isSoft: true,
    });
  }

  ring(x: number, z: number, size: number, life: number, color: string): void {
    if (this.rings.length >= MOST_RINGS) this.rings.shift();
    this.rings.push({ x, z, size, left: life, life, color: colorOf(color) });
  }

  private roll(
    list: Roller[],
    x: number,
    z: number,
    color: string,
    up: number,
    back: number,
  ): void {
    if (list.length >= MOST_ROLLERS) list.shift();
    list.push({
      x,
      y: 1.3,
      z,
      goX: (chance() - 0.5) * 3.5,
      goY: up + chance() * 2.5,
      goZ: back + chance() * 3,
      turn: chance() * 6,
      left: 6,
      color: colorOf(color),
    });
  }
  /** Heads roll on without the rest. */
  head(x: number, z: number): void {
    this.roll(this.heads, x, z, '#c9b8ae', 5, 1);
  }
  hat(x: number, z: number, color: string): void {
    this.roll(this.hats, x, z, color, 5.5, -1);
  }

  draw(seconds: number, rollBy: number): void {
    this.drawBits(seconds, rollBy);
    this.drawRings(seconds, rollBy);
    this.drawRollers(this.heads, this.headBatch, 0.3, 0.8, seconds, rollBy);
    this.drawRollers(this.hats, this.hatBatch, 0.12, 0.66, seconds, rollBy);
  }

  private drawBits(seconds: number, rollBy: number): void {
    this.hardBatch.begin();
    this.softBatch.begin();
    for (const bit of this.bits) {
      if (bit.left <= 0) continue;
      bit.left -= seconds;
      if (!bit.isSoft) bit.goY -= GRAVITY * seconds;
      bit.x += bit.goX * seconds;
      bit.y += bit.goY * seconds;
      bit.z += bit.goZ * seconds;
      if (bit.y < 0.06 && !bit.isSoft) {
        // Crumbs hop once or twice and lie still. From then on they roll away with the road.
        bit.y = 0.06;
        bit.goY *= -0.3;
        bit.goX *= 0.5;
        bit.goZ *= 0.5;
        bit.z += rollBy;
      }
      const share = Math.max(0, bit.left / bit.life);
      const size = bit.size * Math.min(1, share * 3);
      const { r, g, b } = bit.color;
      if (bit.isSoft) {
        this.softBatch.add(bit.x, bit.y, bit.z, size * (1.6 - share * 0.8));
        this.softBatch.color(r, g, b);
      } else {
        this.hardBatch.add(bit.x, bit.y, bit.z, size, size * 0.8, size * 1.1, bit.left * 9, bit.x);
        this.hardBatch.color(r, g, b);
      }
    }
    this.hardBatch.end();
    this.softBatch.end();
  }

  private drawRings(seconds: number, rollBy: number): void {
    this.ringBatch.begin();
    for (const ring of this.rings) {
      if (ring.left <= 0) continue;
      ring.left -= seconds;
      ring.z += rollBy;
      const share = 1 - Math.max(0, ring.left) / ring.life;
      const size = ring.size * (0.25 + 0.75 * (1 - (1 - share) ** 3));
      this.ringBatch.add(ring.x, 0.08, ring.z, size * (1 - share * 0.02));
      const light = 1.3 - share;
      this.ringBatch.color(ring.color.r * light, ring.color.g * light, ring.color.b * light);
    }
    this.ringBatch.end();
  }

  private drawRollers(
    list: Roller[],
    batch: Batch,
    lowest: number,
    size: number,
    seconds: number,
    rollBy: number,
  ): void {
    batch.begin();
    for (const one of list) {
      if (one.left <= 0 || one.z > 12) continue;
      one.left -= seconds;
      one.goY -= GRAVITY * seconds;
      one.x += one.goX * seconds;
      one.y += one.goY * seconds;
      one.z += one.goZ * seconds;
      one.turn += (Math.abs(one.goZ) + Math.abs(one.goY) * 0.3) * seconds * 2.4;
      if (one.y < lowest) {
        one.y = lowest;
        one.goY = Math.abs(one.goY) > 1.5 ? -one.goY * 0.4 : 0;
        one.goX *= 0.7;
        one.goZ *= 0.8;
        one.z += rollBy;
      }
      const shrink = Math.min(1, Math.max(0, one.left) * 2) * size;
      batch.add(one.x, one.y, one.z, shrink, shrink, shrink, one.turn, one.x * 2, 0);
      batch.color(one.color.r, one.color.g, one.color.b);
    }
    batch.end();
  }
}
