// Shapes. Everything is built in code, and every part says what it is made of.
// There can be 300 toys and 80 elves at once, so most shapes stay under a thousand triangles.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BOMB, CANE, FREEZER, SNOWBALL, STAPLER } from '../rules/config.ts';
import { DOUGH, FELT, GLOW, ICING, KNIT, METAL, PAINT, SNOW, WOOD } from './materials.ts';

type Shape = THREE.BufferGeometry;

/** Gives a shape its colour, its place and what it is made of. */
export function part(shape: Shape, color: string, x = 0, y = 0, z = 0, kind = PAINT): Shape {
  const flat = shape.index ? shape.toNonIndexed() : shape;
  flat.translate(x, y, z);
  flat.deleteAttribute('uv');
  const count = flat.attributes.position.count;
  const { r, g, b } = new THREE.Color(color);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
  flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  flat.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(count).fill(kind), 1));
  return flat;
}
export const join = (...parts: Shape[]): Shape => mergeGeometries(parts)!;
export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const soft = (w: number, h: number, d: number, round = 0.08, steps = 1) =>
  new RoundedBoxGeometry(w, h, d, steps, Math.min(round, w / 2, h / 2, d / 2));
export const ball = (radius: number, across = 10, up = 7) =>
  new THREE.SphereGeometry(radius, across, up);
export const tube = (top: number, bottom: number, height: number, sides = 10) =>
  new THREE.CylinderGeometry(top, bottom, height, sides);
const ringOf = (radius: number, thick: number, sides = 12) =>
  new THREE.TorusGeometry(radius, thick, 5, sides).rotateX(Math.PI / 2);

/** Turned on a lathe: pairs of radius and height, from the bottom to the top. */
export function turned(points: number[], sides = 12): Shape {
  const line = Array.from(
    { length: points.length / 2 },
    (_, i) => new THREE.Vector2(Math.max(0.001, points[i * 2]), points[i * 2 + 1]),
  );
  return new THREE.LatheGeometry(line, sides);
}

/** A round limb from one point to another. */
function limb(radius: number, from: number[], to: number[], sides = 7): Shape {
  const a = new THREE.Vector3(from[0], from[1], from[2]);
  const b = new THREE.Vector3(to[0], to[1], to[2]);
  const along = b.clone().sub(a);
  const turn = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    along.clone().normalize(),
  );
  const middle = a.add(b).multiplyScalar(0.5);
  return new THREE.CapsuleGeometry(radius, along.length(), 2, sides)
    .applyQuaternion(turn)
    .translate(middle.x, middle.y, middle.z);
}
const pipe = (radius: number, points: number[][], isClosed: boolean, steps: number, sides = 4) =>
  new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      isClosed,
    ),
    steps,
    radius,
    sides,
    isClosed,
  );

/** A knitted hat whose tip has given up. */
function droopyHat(radius: number, height: number, droop: number): Shape {
  const hat = new THREE.ConeGeometry(radius, height, 11, 5, true).translate(0, height / 2, 0);
  const spots = hat.attributes.position;
  for (let i = 0; i < spots.count; i++) {
    const up = spots.getY(i) / height;
    const wide = 1 + 0.35 * Math.sin(up * Math.PI);
    spots.setXYZ(
      i,
      spots.getX(i) * wide,
      spots.getY(i) * (1 - 0.16 * up),
      spots.getZ(i) * wide + droop * up * up,
    );
  }
  hat.computeVertexNormals();
  return hat;
}

// ---- the squad ----

/** The whole squad wears the colour of its tool, so a new tool is seen at once. */
export const TOOL_COLORS = ['#1f9d55', '#e8960c', '#d8263f', '#1f86e8', '#9a3fd0'];

const holding: Record<number, () => Shape[]> = {
  [SNOWBALL]: () => [part(ball(0.24, 9, 7), '#f4f8ff', 0, 1.02, -0.6, SNOW)],
  [STAPLER]: () => [
    part(soft(0.3, 0.16, 1, 0.06), '#2b3a62', 0, 0.86, -0.72),
    part(soft(0.3, 0.13, 1.05, 0.06), '#aebccf', 0, 1.06, -0.72, METAL),
    part(soft(0.2, 0.08, 0.5, 0.03), '#ffd84a', 0, 1.16, -0.66),
  ],
  [CANE]: () =>
    [0, 1, 2, 3, 4].map((i) =>
      part(
        tube(0.1, 0.1, 0.3, 8).rotateX(-Math.PI / 2),
        i % 2 ? '#d62f45' : '#ffffff',
        0.24,
        0.94,
        -0.4 - i * 0.29,
        ICING,
      ),
    ),
  [FREEZER]: () => [
    part(
      turned([0.34, 0, 0.36, 0.08, 0.18, 0.45, 0.16, 0.6], 10).rotateX(Math.PI / 2),
      '#cfe9ff',
      0,
      0.94,
      -1.05,
      METAL,
    ),
    part(ball(0.2, 8, 6), '#7fd4ff', 0, 0.98, -0.42, GLOW),
  ],
  [BOMB]: () => [
    part(ball(0.32, 12, 9), '#b04ad0', 0, 1.05, -0.66, ICING),
    part(tube(0.09, 0.1, 0.12, 8), '#e8b83c', 0, 1.41, -0.66, METAL),
    part(ringOf(0.3, 0.035), '#ffe08a', 0, 1.05, -0.66, METAL),
  ],
};

/** One elf, seen mostly from behind. Faces up the road, which is -z. */
export function elf(tool: number): Shape {
  const color = TOOL_COLORS[tool];
  const trim = '#fff4e6';
  const skin = '#f0b98e';
  return join(
    part(
      turned([0.5, 0.28, 0.46, 0.5, 0.38, 0.85, 0.27, 1.14, 0.1, 1.22], 11),
      color,
      0,
      0,
      0,
      FELT,
    ),
    part(ringOf(0.48, 0.075), trim, 0, 0.32, 0, FELT),
    part(ringOf(0.44, 0.05), '#2a1b12', 0, 0.62, 0),
    part(soft(0.2, 0.26, 0.36, 0.07), '#3a2214', -0.2, 0.13, -0.05),
    part(soft(0.2, 0.26, 0.36, 0.07), '#3a2214', 0.2, 0.13, -0.05),
    part(limb(0.1, [-0.34, 1, -0.04], [-0.18, 0.9, -0.46], 6), color, 0, 0, 0, FELT),
    part(limb(0.1, [0.34, 1, -0.04], [0.2, 0.9, -0.46], 6), color, 0, 0, 0, FELT),
    part(ball(0.33, 12, 9), skin, 0, 1.42),
    part(new THREE.ConeGeometry(0.12, 0.46, 6).rotateZ(1.15), skin, -0.47, 1.5),
    part(new THREE.ConeGeometry(0.12, 0.46, 6).rotateZ(-1.15), skin, 0.47, 1.5),
    part(ringOf(0.33, 0.1, 13), trim, 0, 1.63, 0, FELT),
    part(droopyHat(0.34, 0.95, 0.34), color, 0, 1.63, 0, KNIT),
    part(ball(0.14, 8, 6), trim, 0, 2.44, 0.34, FELT),
    // A name tag on the back. Nobody reads it.
    part(soft(0.24, 0.17, 0.04, 0.02), '#fffbe8', 0, 0.93, 0.36),
    part(box(0.16, 0.03, 0.01), '#c8283c', 0, 0.96, 0.385),
    ...holding[tool](),
  );
}
/** What is left on the road. */
export const hatOnly = (): Shape =>
  join(
    part(ringOf(0.33, 0.1), '#fff4e6', 0, 0.1, 0, FELT),
    part(droopyHat(0.34, 0.95, 0.6), '#ffffff', 0, 0.1, 0, KNIT),
    part(ball(0.14, 8, 6), '#fff4e6', 0, 0.9, 0.6, FELT),
  );

// ---- the horde. Faces the squad, which is +z ----

const DOUGH_COLOR = '#8a4316';
const ICING_COLOR = '#fff6e6';
/** Half the outline of a gingerbread man, from the neck to the crotch. */
const OUTLINE = [
  [0.13, 1.02],
  [0.2, 0.93],
  [0.42, 0.93],
  [0.56, 0.86],
  [0.55, 0.74],
  [0.28, 0.68],
  [0.25, 0.5],
  [0.34, 0.2],
  [0.33, 0.05],
  [0.17, 0.04],
  [0, 0.31],
];
export function gingerBody(isNear: boolean): Shape {
  const whole = [
    ...OUTLINE,
    ...OUTLINE.slice(1, -1)
      .reverse()
      .map(([x, y]) => [-x, y]),
    [-0.13, 1.02],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const points = new THREE.SplineCurve(whole).getPoints(isNear ? 30 : 20);
  const body = new THREE.ExtrudeGeometry(new THREE.Shape(points), {
    depth: 0.14,
    bevelThickness: 0.08,
    bevelSize: 0.05,
    bevelSegments: isNear ? 2 : 1,
    steps: 1,
  }).translate(0, 0, -0.07);
  const parts = [
    part(body, DOUGH_COLOR, 0, 0, 0, DOUGH),
    part(ball(0.07, 6, 4), '#e23a4c', 0, 0.78, 0.16, ICING),
    part(ball(0.07, 6, 4), '#38b26a', 0, 0.58, 0.16, ICING),
  ];
  if (isNear) {
    const piped = points
      .filter((_, i) => i % 2 === 0)
      .map(({ x, y }) => [x * 0.88, 0.58 + (y - 0.58) * 0.88, 0.16]);
    parts.push(part(pipe(0.028, piped, true, 32, 3), ICING_COLOR, 0, 0, 0, ICING));
  }
  return join(...parts);
}
export function gingerHead(isNear: boolean): Shape {
  const eye = (x: number) => [
    part(ball(0.09, 7, 5).scale(1, 1, 0.6), '#ffffff', x, 0.05, 0.16, ICING),
    part(ball(0.045, 5, 4), '#160800', x * 0.85, 0.035, 0.215, ICING),
  ];
  const parts = [
    part(
      ball(0.37, isNear ? 14 : 10, isNear ? 9 : 6).scale(1, 0.96, 0.52),
      DOUGH_COLOR,
      0,
      0,
      0,
      DOUGH,
    ),
    ...eye(-0.12),
    ...eye(0.12),
  ];
  if (isNear) {
    const mouth = [
      [-0.13, -0.17, 0.15],
      [0, -0.11, 0.185],
      [0.13, -0.17, 0.15],
    ];
    parts.push(
      part(limb(0.024, [-0.21, 0.2, 0.16], [-0.05, 0.13, 0.2], 4), '#4a210a'),
      part(limb(0.024, [0.21, 0.2, 0.16], [0.05, 0.13, 0.2], 4), '#4a210a'),
      part(pipe(0.024, mouth, false, 6, 3), ICING_COLOR, 0, 0, 0, ICING),
    );
  }
  return join(...parts);
}

export const soldier = (): Shape =>
  join(
    part(
      turned([0.3, 0.5, 0.4, 0.62, 0.42, 1.1, 0.32, 1.38, 0.1, 1.44]).scale(1, 1, 0.74),
      '#b3202f',
    ),
    part(limb(0.15, [-0.19, 0.16, 0], [-0.19, 0.5, 0]), '#26305a', 0, 0, 0, WOOD),
    part(limb(0.15, [0.19, 0.16, 0], [0.19, 0.5, 0]), '#26305a', 0, 0, 0, WOOD),
    part(ball(0.15, 8, 5).scale(1.3, 0.6, 1.1), '#e8b83c', -0.42, 1.28, 0, METAL),
    part(ball(0.15, 8, 5).scale(1.3, 0.6, 1.1), '#e8b83c', 0.42, 1.28, 0, METAL),
    part(ball(0.29, 11, 8), '#e8b48c', 0, 1.62, 0),
    part(ball(0.05, 5, 4), '#101018', -0.1, 1.66, 0.27),
    part(ball(0.05, 5, 4), '#101018', 0.1, 1.66, 0.27),
    part(limb(0.03, [-0.12, 1.53, 0.26], [0.12, 1.53, 0.26], 4), '#2a1408'),
    part(
      turned([0.3, 1.76, 0.36, 1.9, 0.36, 2.2, 0.27, 2.42, 0.02, 2.5]),
      '#15151f',
      0,
      0,
      0,
      FELT,
    ),
    part(ball(0.1, 7, 5), '#e8b83c', 0, 1.98, 0.32, METAL),
    part(soft(0.98, 0.96, 0.12, 0.06), '#3f63a8', 0, 0.82, 0.44, WOOD),
    part(soft(1.02, 0.1, 0.15, 0.04), '#e8b83c', 0, 1.26, 0.44, METAL),
    part(soft(1.02, 0.1, 0.15, 0.04), '#e8b83c', 0, 0.38, 0.44, METAL),
    part(ball(0.17, 9, 6).scale(1, 1, 0.6), '#e8b83c', 0, 0.84, 0.5, METAL),
  );

const present = (size: number, color: string, ribbon: string, x: number, y: number, z: number) => [
  part(soft(size, size, size, 0.05), color, x, y, z),
  part(box(size * 0.18, size * 1.03, size * 1.03), ribbon, x, y, z, FELT),
  part(box(size * 1.03, size * 1.03, size * 0.18), ribbon, x, y, z, FELT),
];
export const sled = (): Shape =>
  join(
    part(soft(1.3, 0.16, 2.1, 0.07), '#c8283c', 0, 0.42, 0, WOOD),
    ...[-0.55, 0.55].flatMap((x) => [
      part(limb(0.06, [x, 0.1, -1.1], [x, 0.1, 1], 6), '#e8b83c', 0, 0, 0, METAL),
      part(limb(0.06, [x, 0.1, 1], [x, 0.55, 1.4], 6), '#e8b83c', 0, 0, 0, METAL),
    ]),
    ...present(0.8, '#1f86e8', '#ffffff', -0.2, 0.9, -0.35),
    ...present(0.6, '#1f9d55', '#ffd84a', 0.28, 0.8, 0.45),
    ...present(0.5, '#ffd84a', '#c8283c', -0.1, 1.55, -0.3),
  );

/** A crate with staff inside. */
export function crate(): Shape {
  const planks = [-0.6, -0.2, 0.2, 0.6].map((x) =>
    part(soft(0.3, 1.5, 0.1, 0.03), '#a8743c', x, 0.85, 0.8, WOOD),
  );
  const corners = [-0.8, 0.8].flatMap((x) =>
    [-0.8, 0.8].map((z) => part(soft(0.2, 1.75, 0.2, 0.04), '#7c4f24', x, 0.88, z, WOOD)),
  );
  const eyes = [-0.4, 0, 0.4].flatMap((x, i) => [
    part(ball(0.055, 6, 4), '#ffffff', x - 0.06, 1 + (i % 2) * 0.2, 0.79, GLOW),
    part(ball(0.055, 6, 4), '#ffffff', x + 0.06, 1 + (i % 2) * 0.2, 0.79, GLOW),
  ]);
  return join(
    part(box(1.5, 1.5, 1.5), '#2a1a0c', 0, 0.85, 0),
    ...planks,
    ...corners,
    ...eyes,
    part(soft(1.85, 0.2, 1.85, 0.05), '#94632f', 0, 1.72, 0, WOOD),
    part(soft(1.85, 0.2, 1.85, 0.05), '#94632f', 0, 0.12, 0, WOOD),
    part(soft(0.95, 0.4, 0.05, 0.02), '#fffbe8', 0, 0.5, 0.88),
    part(box(0.7, 0.07, 0.02), '#c8283c', 0, 0.56, 0.915),
    part(box(0.5, 0.05, 0.02), '#8b8878', 0, 0.42, 0.915),
  );
}

/** The Nutcracker, Regional Manager, with his clipboard. */
export function nutcracker(): Shape {
  const gold = '#e8b83c';
  const both = [-1, 1];
  return join(
    ...both.flatMap((s) => [
      part(limb(0.27, [s * 0.36, 0.4, 0], [s * 0.36, 1.2, 0], 10), '#fff6ea'),
      part(soft(0.52, 0.3, 0.8, 0.1, 2), '#121218', s * 0.36, 0.15, 0.1),
      part(limb(0.21, [s * 0.98, 1.6, 0.16], [s * 0.84, 2.42, 0], 10), '#b81d33'),
      part(ball(0.21, 10, 7), '#fff6ea', s * 0.98, 1.4, 0.22),
      part(ball(0.3, 12, 7).scale(1.25, 0.5, 1.05), gold, s * 0.84, 2.66, 0, METAL),
      part(ball(0.13, 9, 7).scale(1, 1, 0.6), '#ffffff', s * 0.21, 3.46, 0.4, ICING),
      part(ball(0.062, 7, 5), '#0b0d14', s * 0.19, 3.43, 0.475, ICING),
      part(limb(0.045, [s * 0.34, 3.68, 0.4], [s * 0.07, 3.56, 0.47], 5), '#2c1a10', 0, 0, 0, FELT),
      part(limb(0.09, [s * 0.36, 3.24, 0.4], [0, 3.2, 0.5], 7), '#f4f0e6', 0, 0, 0, FELT),
    ]),
    part(
      turned([0.6, 1.2, 0.72, 1.4, 0.7, 1.8, 0.8, 2.3, 0.62, 2.72, 0.3, 2.84], 20).scale(
        1,
        1,
        0.68,
      ),
      '#b81d33',
    ),
    part(turned([0.7, 1.3, 0.78, 1.42, 0.74, 1.54], 20).scale(1, 1, 0.72), gold, 0, 0, 0, METAL),
    part(soft(0.24, 1.12, 0.2, 0.06), '#f6ead6', 0, 2.12, 0.46),
    ...[1.8, 2.1, 2.4].map((y) => part(ball(0.07, 7, 5), gold, 0, y, 0.57, METAL)),
    part(
      turned([0.34, 2.78, 0.5, 2.95, 0.52, 3.3, 0.48, 3.62, 0.1, 3.7], 18).scale(1, 1, 0.88),
      '#eec098',
    ),
    part(soft(0.72, 0.34, 0.26, 0.05), '#fffaf0', 0, 2.99, 0.36, ICING),
    part(box(0.7, 0.035, 0.28), '#3b1613', 0, 3, 0.37),
    ...[-0.24, -0.12, 0, 0.12, 0.24].map((x) =>
      part(box(0.018, 0.32, 0.01), '#a89a86', x, 3, 0.492),
    ),
    part(soft(0.72, 0.62, 0.24, 0.12), '#f4f0e6', 0, 2.55, 0.5, FELT),
    part(ball(0.11, 8, 6), '#d9866a', 0, 3.32, 0.48),
    part(
      turned([0.5, 3.62, 0.53, 3.72, 0.5, 4.1, 0.56, 4.5, 0.46, 4.62, 0.02, 4.64], 20),
      '#15151f',
    ),
    part(turned([0.5, 3.6, 0.66, 3.64, 0.64, 3.7, 0.5, 3.72], 20), gold, 0, 0, 0, METAL),
    part(ball(0.2, 10, 7).scale(1, 1.2, 0.5), gold, 0, 4.05, 0.5, METAL),
  );
}
export const clipboard = (): Shape =>
  join(
    part(soft(1.5, 2, 0.12, 0.06), '#a9743c', 0, 0, 0, WOOD),
    part(soft(1.24, 1.6, 0.05, 0.01), '#fbf7ea', 0, -0.08, 0.065),
    part(soft(0.6, 0.24, 0.16, 0.05), '#c3cad0', 0, 0.92, 0.05, METAL),
    part(box(0.95, 0.16, 0.02), '#c8283c', 0, 0.42, 0.1),
    ...[0.12, -0.12, -0.36, -0.6].map((y) => part(box(0.95, 0.07, 0.02), '#8b8878', 0, y, 0.1)),
  );

// ---- what rolls along ----

export const cart = (): Shape =>
  join(
    part(soft(0.95, 0.16, 1.5, 0.05), '#94632f', 0, 0.5, 0, WOOD),
    ...[-0.52, 0.52].flatMap((x) =>
      [-0.45, 0.45].map((z) =>
        part(tube(0.3, 0.3, 0.12, 12).rotateZ(Math.PI / 2), '#c8283c', x, 0.3, z, WOOD),
      ),
    ),
  );
/** Points up the road. Turns on its own. */
export const cannonBarrel = (): Shape =>
  join(
    ...[0, 1, 2, 3, 4].map((i) =>
      part(
        tube(0.27 - i * 0.012, 0.28 - i * 0.012, 0.36, 12).rotateX(-Math.PI / 2),
        i % 2 ? '#d62f45' : '#ffffff',
        0,
        0.25,
        0.35 - i * 0.35,
        ICING,
      ),
    ),
    part(new THREE.TorusGeometry(0.25, 0.07, 6, 14), '#e8b83c', 0, 0.25, -1.25, METAL),
    part(ball(0.3, 10, 7), '#e8b83c', 0, 0.25, 0.55, METAL),
  );
export const blowerFan = (): Shape =>
  join(
    ...[0, 1, 2, 3].map((i) =>
      part(
        box(0.2, 0.5, 0.05)
          .translate(0, 0.3, 0)
          .rotateZ((i * Math.PI) / 2),
        '#cfe9ff',
        0,
        0,
        0,
        METAL,
      ),
    ),
    part(ball(0.12, 8, 6), '#e8b83c', 0, 0, 0, METAL),
  );
export const blowerBody = (): Shape =>
  join(
    part(new THREE.TorusGeometry(0.62, 0.1, 6, 18), '#1f86e8', 0, 0.62, -0.35),
    part(soft(0.5, 0.5, 0.5, 0.1), '#2b3a62', 0, 0.5, 0.05),
  );

// ---- what flies ----

export const shotShapes: (() => Shape)[] = [
  () => part(ball(0.17, 8, 6), '#f6faff', 0, 0, 0, SNOW),
  () => part(box(0.1, 0.06, 0.5), '#fff0b0', 0, 0, 0, GLOW),
  () =>
    join(
      ...[-1, 0, 1].map((i) =>
        part(
          tube(0.09, 0.09, 0.27, 6).rotateX(Math.PI / 2),
          i ? '#ff4058' : '#ffffff',
          0,
          0,
          i * 0.27,
          GLOW,
        ),
      ),
    ),
  () => part(new THREE.OctahedronGeometry(0.17).scale(0.8, 0.8, 1.9), '#8fdcff', 0, 0, 0, GLOW),
  () =>
    join(
      part(ball(0.27, 10, 8), '#c050e8', 0, 0, 0, ICING),
      part(tube(0.08, 0.09, 0.12, 7), '#ffd24a', 0, 0.3, 0, METAL),
    ),
];

/** The tool by itself, to hang in a gate. */
export const toolOnly = (tool: number): Shape => {
  const shape = join(...holding[tool]());
  shape.computeBoundingBox();
  const middle = shape.boundingBox!.getCenter(new THREE.Vector3());
  return shape.translate(-middle.x, -middle.y, -middle.z);
};
export const mug = (): Shape =>
  join(
    part(tube(0.34, 0.28, 0.62, 14), '#fff4e6', 0, 0, 0, ICING),
    part(tube(0.29, 0.29, 0.03, 14), '#4a240e', 0, 0.31, 0),
    part(new THREE.TorusGeometry(0.19, 0.055, 6, 14), '#fff4e6', 0.4, 0.02, 0, ICING),
    part(box(0.02, 0.2, 0.42), '#c8283c', -0.32, 0, 0),
  );
export const cannonOnly = (): Shape => join(cart(), cannonBarrel().translate(0, 0.55, 0.1));
export const blowerOnly = (): Shape =>
  join(cart(), blowerBody().translate(0, 0.45, 0), blowerFan().translate(0, 1.07, -0.35));
