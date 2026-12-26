// What things are made of: one small set of generated grain pictures, and one lit material that reads them.
import * as THREE from 'three';

/** Every part says what it is made of. The shader looks up the rest. */
export const PAINT = 0;
export const DOUGH = 1;
export const KNIT = 2;
export const WOOD = 3;
export const METAL = 4;
export const ICING = 5;
export const FELT = 6;
export const SNOW = 7;
export const GLOW = 8;

type Grain = [red: number, green: number, blue: number];
type Kind = {
  repeats: number;
  metal: number;
  bump: number;
  glow: number;
  draw(x: number, y: number): Grain;
};

const SIZE = 128;
let seed = 77;
const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Smooth noise that repeats without a seam, so many cells across. */
function cloud(cells: number) {
  const grid = Float32Array.from({ length: cells * cells }, chance);
  const at = (i: number, j: number) => grid[(j % cells) * cells + (i % cells)];
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number) => {
    const u = ((x % SIZE) / SIZE) * cells;
    const v = ((y % SIZE) / SIZE) * cells;
    const i = Math.floor(u);
    const j = Math.floor(v);
    const a = smooth(u - i);
    const b = smooth(v - j);
    const top = at(i, j) * (1 - a) + at(i + 1, j) * a;
    const bottom = at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a;
    return top * (1 - b) + bottom * b;
  };
}
const big = cloud(5);
const middle = cloud(17);
const fine = cloud(64);
const streak = cloud(40);

/** Red is how light, green how rough, blue how high. */
const KINDS: Kind[] = [
  {
    repeats: 0.9,
    metal: 0,
    bump: 0.01,
    glow: 0,
    draw: (x, y) => [0.47 + big(x, y) * 0.06, 0.4 + middle(x, y) * 0.12, fine(x, y) * 0.5],
  },
  {
    repeats: 1.5,
    metal: 0,
    bump: 0.05,
    glow: 0,
    draw: (x, y) => [
      0.38 + big(x, y) * 0.16 + fine(x, y) * 0.08,
      0.75 + middle(x, y) * 0.2,
      fine(x, y) * 0.6 + middle(x, y) * 0.4,
    ],
  },
  {
    repeats: 2.1,
    metal: 0,
    bump: 0.06,
    glow: 0,
    draw: (x, y) => {
      const loop = Math.abs(Math.sin((x / SIZE) * Math.PI * 14 + Math.sin((y / SIZE) * 88) * 0.7));
      const row = Math.abs(Math.sin((y / SIZE) * Math.PI * 14));
      return [0.36 + loop * 0.1 + row * 0.07, 0.95, loop * 0.6 + row * 0.4];
    },
  },
  {
    repeats: 0.9,
    metal: 0,
    bump: 0.02,
    glow: 0,
    draw: (x, y) => {
      const line = streak(x, y * 0.12);
      return [0.4 + line * 0.18, 0.5 + line * 0.16, line * 0.7];
    },
  },
  {
    repeats: 0.8,
    metal: 0.8,
    bump: 0.008,
    glow: 0,
    draw: (x, y) => {
      const line = streak(x * 0.1, y);
      return [0.42 + line * 0.12 + big(x, y) * 0.1, 0.28 + big(x, y) * 0.3, line * 0.4];
    },
  },
  {
    repeats: 1.6,
    metal: 0,
    bump: 0.016,
    glow: 0,
    draw: (x, y) => [0.48 + big(x, y) * 0.05, 0.24 + middle(x, y) * 0.12, big(x, y) * 0.7],
  },
  {
    repeats: 2.2,
    metal: 0,
    bump: 0.035,
    glow: 0,
    draw: (x, y) => [
      0.38 + fine(x, y) * 0.13 + fine(y + 31, x * 2) * 0.09,
      1,
      fine(x, y) * 0.6 + fine(y + 31, x * 2) * 0.4,
    ],
  },
  {
    repeats: 0.3,
    metal: 0,
    bump: 0.09,
    glow: 0,
    draw: (x, y) => [
      0.45 + big(x, y) * 0.07 + fine(x, y) * 0.03,
      0.7 + fine(x, y) * 0.3,
      big(x, y) * 0.6 + middle(x, y) * 0.3 + fine(x, y) * 0.1,
    ],
  },
  { repeats: 1, metal: 0, bump: 0, glow: 1, draw: () => [0.48, 1, 0] },
];

function grainTexture(): THREE.DataArrayTexture {
  const data = new Uint8Array(SIZE * SIZE * 4 * KINDS.length);
  KINDS.forEach(({ draw }, kind) => {
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const at = (kind * SIZE * SIZE + y * SIZE + x) * 4;
        draw(x, y).forEach((value, i) => {
          data[at + i] = Math.max(0, Math.min(255, value * 255));
        });
        data[at + 3] = 255;
      }
    }
  });
  const texture = new THREE.DataArrayTexture(data, SIZE, SIZE, KINDS.length);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

let grain: THREE.DataArrayTexture | null = null;

/** Metres from one lamp to the next on the same side of the road, and how far the road has rolled by. */
export const LAMP_GAP = 11;
export const LAMP_X = 5.7;
export const rolled = { value: 0 };

/** Warm light round the lamps and cold light between them. The same for the snow and for everybody on it. */
export const LAMPLIGHT = `
  uniform float rolled;
  float lampAt( vec2 p, float x, float shift ) {
    float z = mod( p.y - rolled + shift, ${LAMP_GAP.toFixed(1)} ) - ${(LAMP_GAP / 2).toFixed(2)};
    vec2 off = vec2( p.x - x, z );
    return exp( -dot( off, off ) / 19. );
  }
  vec3 lamplight( vec2 p ) {
    float warm = lampAt( p, -${LAMP_X.toFixed(1)}, 0. ) + lampAt( p, ${LAMP_X.toFixed(1)}, ${(LAMP_GAP / 2).toFixed(2)} );
    return vec3( .6, .68, 1. ) + vec3( 1.35, .72, .2 ) * min( warm, 1.3 );
  }`;

export type Look = {
  /** For things drawn many times over: each copy trails its hat, flashes and freezes by itself. */
  isMany?: boolean;
  /** Light round the edges, so that dark dough stands out from dark night. */
  rim?: number;
};

export function lit(look: Look = {}): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    metalness: 1,
  });
  grain ??= grainTexture();
  if (look.isMany) material.defines = { ...material.defines, MANY: '' };
  material.customProgramCacheKey = () => `lit${JSON.stringify(look)}`;
  const table = KINDS.map(
    ({ repeats, metal, bump, glow }) =>
      `vec4( ${[repeats, metal, bump, glow].map((n) => n.toFixed(3)).join(', ')} )`,
  );
  material.onBeforeCompile = (shader) => {
    shader.uniforms.grain = { value: grain };
    shader.uniforms.rolled = rolled;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float kind; flat varying float vKind; varying vec3 vAt; varying vec3 vOn; varying vec2 vRoad;
        #ifdef MANY
        attribute vec4 extra; varying vec2 vExtra;
        #endif`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vKind = kind; vAt = position; vOn = normal; vec4 spot = vec4( position, 1. );
        #ifdef MANY
        float high = max( position.y - 1.5, 0. ); transformed.xz += extra.xy * high * high;
        vExtra = extra.zw; spot = instanceMatrix * spot;
        #endif
        vRoad = ( modelMatrix * spot ).xz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform highp sampler2DArray grain; flat varying float vKind;
        varying vec3 vAt; varying vec3 vOn; varying vec2 vRoad;
        ${LAMPLIGHT}
        const vec4 KINDS[ ${KINDS.length} ] = vec4[ ${KINDS.length} ]( ${table.join(', ')} );
        #ifdef MANY
        varying vec2 vExtra;
        #endif`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        int which = int( vKind + .5 ); vec4 made = KINDS[ which ]; vec3 side = abs( vOn ), at = vAt * made.x;
        vec2 uv = side.y > side.x && side.y > side.z ? at.xz : side.x > side.z ? at.zy : at.xy;
        vec2 ux = dFdx( uv ), uy = dFdy( uv );
        // Where two sides meet the picture jumps. Without this a thin line would show there.
        ux = clamp( ux, -.2, .2 ); uy = clamp( uy, -.2, .2 );
        vec4 grains = textureGrad( grain, vec3( uv, float( which ) ), ux, uy );
        diffuseColor.rgb *= grains.r * 2.1;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = grains.g;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = made.y;')
      .replace(
        '#include <normal_fragment_maps>',
        `{
          vec3 sx = dFdx( -vViewPosition ), sy = dFdy( -vViewPosition );
          vec3 r1 = cross( sy, normal ), r2 = cross( normal, sx ); float turn = dot( sx, r1 );
          float hx = textureGrad( grain, vec3( uv + ux, float( which ) ), ux, uy ).b - grains.b;
          float hy = textureGrad( grain, vec3( uv + uy, float( which ) ), ux, uy ).b - grains.b;
          normal = normalize( abs( turn ) * normal - sign( turn ) * ( hx * r1 + hy * r2 ) * made.z );
        }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `outgoingLight *= lamplight( vRoad );
        float edge = pow( 1. - saturate( dot( normal, normalize( vViewPosition ) ) ), 2.5 );
        outgoingLight += vec3( .55, .68, 1. ) * edge * ${(look.rim ?? 0).toFixed(2)};
        outgoingLight = mix( outgoingLight, diffuseColor.rgb * 2.6, made.w );
        #ifdef MANY
        outgoingLight = mix( outgoingLight, vec3( 1., .95, .86 ), min( vExtra.x, .85 ) );
        outgoingLight = mix( outgoingLight, vec3( .42, .74, 1. ) * ( .45 + dot( outgoingLight, vec3( .5 ) ) + edge ), vExtra.y );
        #endif
        #include <opaque_fragment>`,
      );
  };
  return material;
}

/** What shiny things see: a dark blue night, a moon, and a row of warm lamps. */
export function surroundings(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  const add = (size: number[], at: number[], color: string, power: number) => {
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(power),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), material);
    mesh.position.set(at[0], at[1], at[2]);
    scene.add(mesh);
  };
  add([30, 16, 30], [0, 5, 0], '#2a3a72', 1);
  add([30, 0.1, 30], [0, -2, 0], '#8fa4d8', 0.7);
  add([4, 4, 0.1], [-6, 9, 12], '#dfe8ff', 12);
  for (const z of [-9, -3, 3, 9]) {
    add([0.8, 1.2, 0.8], [-8, 2, z], '#ffb060', 16);
    add([0.8, 1.2, 0.8], [8, 2, z], '#ffb060', 16);
  }
  const maker = new THREE.PMREMGenerator(renderer);
  const { texture } = maker.fromScene(scene, 0.04);
  maker.dispose();
  return texture;
}
