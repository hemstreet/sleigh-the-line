// The place: a snowy road through the pines at night, warm lamps, cottages, and the works on the horizon.
// The road rolls towards the player, so the squad marches on the spot.
import * as THREE from 'three';
import {
  GLOW,
  LAMPLIGHT,
  LAMP_GAP,
  LAMP_X,
  METAL,
  PAINT,
  SNOW,
  WOOD,
  lit,
  rolled,
} from './materials.ts';
import { ball, box, join, part, soft, tube, turned } from './models.ts';

/** One stretch of roadside. Three of them, one behind the other, take turns. */
const LENGTH = LAMP_GAP * 3;
const STRETCHES = 4;

let seed = 5;
const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const between = (low: number, high: number) => low + chance() * (high - low);

function pine(x: number, z: number, size: number): THREE.BufferGeometry[] {
  const layers = [0, 1, 2].flatMap((i) => {
    const wide = (1.25 - i * 0.33) * size;
    const tall = 1.35 * size;
    const y = (0.95 + i * 0.75) * size;
    return [
      part(new THREE.ConeGeometry(wide, tall, 8), i % 2 ? '#1f6b58' : '#1a5a4c', x, y, z, PAINT),
      part(
        new THREE.ConeGeometry(wide * 0.72, tall * 0.62, 8),
        '#dfe9fb',
        x,
        y + tall * 0.24,
        z,
        SNOW,
      ),
    ];
  });
  return [
    part(tube(0.12 * size, 0.17 * size, 0.7 * size, 6), '#4a2f1e', x, 0.3 * size, z, WOOD),
    ...layers,
  ];
}

function lamp(x: number, z: number): THREE.BufferGeometry[] {
  const inward = x < 0 ? 1 : -1;
  return [
    part(tube(0.07, 0.11, 3.4, 8), '#22283c', x, 1.7, z, METAL),
    part(turned([0.3, 0, 0.26, 0.16, 0.12, 0.3], 10), '#22283c', x, 0, z, METAL),
    part(
      tube(0.05, 0.05, 0.75, 6).rotateZ(Math.PI / 2),
      '#22283c',
      x + inward * 0.32,
      3.4,
      z,
      METAL,
    ),
    part(ball(0.24, 10, 8), '#ffce7a', x + inward * 0.68, 3.1, z, GLOW),
    part(new THREE.ConeGeometry(0.36, 0.26, 10), '#22283c', x + inward * 0.68, 3.4, z, METAL),
    part(ball(0.2, 8, 5).scale(1.6, 0.6, 1.4), '#eef4ff', x + inward * 0.68, 3.53, z, SNOW),
  ];
}

const BULBS = ['#ff5a5a', '#ffd35a', '#6adf8a', '#6ab8ff'];
/** Striped poles along the road with a sagging string of coloured bulbs. */
function fence(side: number): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const gap = LENGTH / 12;
  for (let i = 0; i < 12; i++) {
    const z = -i * gap - gap / 2;
    const x = side * 5.02;
    for (let j = 0; j < 4; j++) {
      const color = j % 2 ? '#ffffff' : '#d8263f';
      parts.push(part(tube(0.1, 0.1, 0.27, 8), color, x, 0.14 + j * 0.27, z));
    }
    parts.push(part(ball(0.13, 8, 6), '#ffffff', x, 1.2, z, SNOW));
    for (let k = 1; k < 4; k++) {
      const share = k / 4;
      const sag = Math.sin(share * Math.PI) * 0.26;
      const color = BULBS[(i * 3 + k) % BULBS.length];
      parts.push(part(ball(0.065, 6, 4), color, x, 1.08 - sag, z - share * gap, GLOW));
    }
  }
  return parts;
}

function cottage(x: number, z: number, wall: string): THREE.BufferGeometry[] {
  const inward = x < 0 ? 1 : -1;
  const face = x + inward * 1.52;
  const windows = [-0.8, 0.8].flatMap((off) => [
    part(box(0.05, 0.72, 0.62), '#ffc45e', face, 1.25, z + off, GLOW),
    part(box(0.08, 0.06, 0.66), '#3a2416', face, 1.25, z + off, WOOD),
    part(box(0.08, 0.76, 0.06), '#3a2416', face, 1.25, z + off, WOOD),
  ]);
  const roof = (color: string, wide: number, long: number, y: number, kind: number) => {
    const shape = new THREE.CylinderGeometry(wide, wide, long, 3)
      .rotateX(Math.PI / 2)
      .rotateZ(Math.PI)
      .scale(1, 0.62, 1);
    return part(shape, color, x, y, z, kind);
  };
  return [
    part(soft(3, 2.2, 3.4, 0.08), wall, x, 1.1, z, WOOD),
    roof('#5a2c34', 2.15, 3.9, 2.75, WOOD),
    roof('#eef4ff', 2.16, 3.6, 3.16, SNOW),
    part(box(0.5, 1.3, 0.5), '#7a4a3c', x - inward * 0.7, 3.8, z + 0.8, WOOD),
    part(soft(0.62, 0.16, 0.62, 0.07), '#eef4ff', x - inward * 0.7, 4.5, z + 0.8, SNOW),
    ...windows,
  ];
}

function sign(x: number, z: number, words: string[]): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#17573f';
  pen.fillRect(0, 0, 512, 256);
  pen.strokeStyle = '#fff6e6';
  pen.lineWidth = 12;
  pen.strokeRect(14, 14, 484, 228);
  pen.fillStyle = '#fff6e6';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  words.forEach((line, i) => {
    pen.font = `800 ${i ? 46 : 62}px ui-rounded, system-ui, sans-serif`;
    pen.fillText(line, 256, words.length === 1 ? 128 : 92 + i * 78, 450);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 1.25),
    new THREE.MeshBasicMaterial({ map: texture, color: '#c8cfe4' }),
  );
  board.position.set(x, 2.1, z);
  board.rotation.y = x < 0 ? 0.35 : -0.35;
  return board;
}

/** Packed snow with sled tracks, footprints and a glitter that moves with the eye. */
function ground(): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      THREE.UniformsLib.lights,
      { rolled: { value: 0 } },
    ]),
    lights: true,
    vertexShader: `
      #include <common>
      #include <fog_pars_vertex>
      #include <shadowmap_pars_vertex>
      varying vec2 vRoad;
      void main() {
        vec3 transformed = position; vec3 objectNormal = vec3( 0., 1., 0. ); vec3 transformedNormal = normalMatrix * objectNormal;
        vec4 worldPosition = modelMatrix * vec4( transformed, 1. ); vRoad = worldPosition.xz;
        vec4 mvPosition = viewMatrix * worldPosition; gl_Position = projectionMatrix * mvPosition;
        #include <shadowmap_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <packing>
      #include <fog_pars_fragment>
      #include <bsdfs>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      varying vec2 vRoad;
      ${LAMPLIGHT}
      float dots( vec2 p ) { return fract( sin( dot( floor( p ), vec2( 127.1, 311.7 ) ) ) * 43758.5 ); }
      float soft( vec2 p ) {
        vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f );
        return mix( mix( dots( i ), dots( i + vec2( 1., 0. ) ), f.x ), mix( dots( i + vec2( 0., 1. ) ), dots( i + 1. ), f.x ), f.y );
      }
      void main() {
        vec2 p = vec2( vRoad.x, vRoad.y - rolled );
        float edge = smoothstep( 4.55, 5.3, abs( p.x ) + soft( p * .9 ) * .35 );
        float lumps = soft( p * 1.3 ) * .5 + soft( p * 3.7 ) * .3 + soft( p * 9. ) * .2;
        float near = 1. - smoothstep( 8., 34., -vRoad.y );
        // Two pairs of sled tracks and many small feet.
        float wander = sin( p.y * .13 ) * .5;
        float track = 0.;
        for ( int i = 0; i < 4; i++ ) {
          float x = ( i < 2 ? -1.9 : 1.6 ) + ( mod( float( i ), 2. ) * 2. - 1. ) * .5 + wander * ( i < 2 ? 1. : -.7 );
          track += 1. - smoothstep( .06, .13, abs( p.x - x ) );
        }
        vec2 cell = floor( p * 1.7 ), in_ = fract( p * 1.7 ) - .5; float pick = dots( cell );
        in_ += ( vec2( dots( cell + 7. ), dots( cell + 19. ) ) - .5 ) * .5;
        float foot = pick > .62 ? 1. - smoothstep( .1, .17, length( in_ * vec2( 1.5, .9 ) ) ) : 0.;
        vec3 road = mix( vec3( .60, .68, .88 ), vec3( .74, .80, .95 ), lumps );
        road *= 1. - ( track * .13 + foot * .16 ) * near * ( 1. - edge );
        vec3 bank = mix( vec3( .70, .78, .97 ), vec3( .86, .91, 1. ), lumps );
        vec3 color = mix( road, bank, edge );
        color *= .36 * lamplight( vRoad ) * mix( .52, 1., getShadowMask() );
        // Glitter, only close by.
        float glint = step( .992, dots( p * 34. ) ) * near;
        color += glint * .35 * lamplight( vRoad );
        gl_FragColor = vec4( color, 1. );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  material.uniforms.rolled = rolled;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 150).rotateX(-Math.PI / 2).translate(0, 0, -55),
    material,
  );
  mesh.receiveShadow = true;
  return mesh;
}

/** Stars, an aurora, a moon, hills, and the works with its lights on. */
function sky(time: { value: number }): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    depthWrite: false,
    depthTest: false,
    uniforms: { time },
    vertexShader: `varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1. ); }`,
    fragmentShader: `varying vec3 vDir; uniform float time;
      float dots( vec2 p ) { return fract( sin( dot( floor( p ), vec2( 127.1, 311.7 ) ) ) * 43758.5 ); }
      void main() {
        vec3 d = normalize( vDir ); vec2 p = vec2( d.x / -d.z, d.y / -d.z + .088 );
        float up = clamp( p.y * 2.4 + .12, 0., 1. );
        vec3 c = mix( vec3( .50, .27, .50 ), vec3( .13, .13, .36 ), smoothstep( 0., .42, up ) );
        c = mix( c, vec3( .035, .05, .17 ), smoothstep( .35, 1., up ) );
        float star = step( .9965, dots( p * 130. ) ) * ( .5 + .5 * sin( time * 2. + dots( p * 130. + 9. ) * 40. ) );
        c += star * smoothstep( .1, .5, up );
        for ( int i = 0; i < 2; i++ ) {
          float k = float( i ), wave = .13 + k * .08 + .035 * sin( p.x * 6. + time * .3 + k * 2. ) + .018 * sin( p.x * 17. - time * .5 );
          float high = p.y - wave, veil = smoothstep( 0., .012, high ) * exp( -high * 11. );
          veil *= .55 + .45 * sin( p.x * 44. + sin( p.x * 9. + time * .6 ) * 3. );
          c += mix( vec3( .10, .95, .62 ), vec3( .45, .3, .95 ), clamp( high * 6. + k * .25, 0., 1. ) ) * veil * .5;
        }
        vec2 m = p - vec2( -.19, .125 ); float moon = length( m );
        c = mix( c, vec3( 1., .97, .88 ), 1. - smoothstep( .02, .022, moon ) ); c += vec3( .5, .55, .8 ) * exp( -moon * 14. ) * .4;
        float hill = .02 + .014 * sin( p.x * 7. + 1. ) + .007 * sin( p.x * 19. );
        c = mix( vec3( .13, .11, .3 ), c, smoothstep( hill, hill + .004, p.y ) );
        // The works: a long hall, two towers, chimneys, and every window lit. Nobody has gone home.
        vec2 w = ( p - vec2( .03, 0. ) ) * 1.75; float hall = step( abs( w.x ), .15 ) * step( w.y, .055 );
        hall = max( hall, step( abs( w.x + .085 ), .022 ) * step( w.y, .115 ) ); hall = max( hall, step( abs( w.x - .1 ), .018 ) * step( w.y, .095 ) );
        hall = max( hall, step( abs( w.x - .035 ), .006 ) * step( w.y, .12 ) ); hall = max( hall, step( abs( w.x - .055 ), .006 ) * step( w.y, .105 ) );
        c = mix( c, vec3( .09, .075, .2 ), hall * step( -.05, w.y ) );
        vec2 grid = fract( w * vec2( 95., 75. ) ); float lamp = step( .3, grid.x ) * step( .35, grid.y ) * step( .35, dots( w * vec2( 95., 75. ) + 3. ) );
        c = mix( c, vec3( 1., .72, .32 ), hall * lamp * step( 0., w.y ) * step( w.y, .1 ) * step( .02, abs( abs( w.x - .045 ) - .0 ) ) );
        gl_FragColor = vec4( c, 1. );
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), material);
  material.side = THREE.BackSide;
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

function flakeMaterial(): THREE.PointsMaterial {
  const material = new THREE.PointsMaterial({
    color: '#eaf2ff',
    size: 0.1,
    transparent: true,
    opacity: 0.7,
    depthWrite: false,
  });
  // Round and soft instead of square.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      'diffuseColor.a *= 1. - smoothstep( .2, .5, length( gl_PointCoord - .5 ) );\n#include <opaque_fragment>',
    );
  };
  return material;
}

const SIGNS = [
  ['Head Office', '4 km'],
  ['Slippery', 'by design'],
  ['Exit', 'closed for savings'],
  ['Smile', 'You are on a rota'],
];

export class Road {
  private stretches: THREE.Group[] = [];
  private time = { value: 0 };
  private halos: THREE.InstancedMesh;
  private matrix = new THREE.Matrix4();
  private flakes: THREE.Points;
  private fallen: Float32Array;

  constructor(scene: THREE.Scene) {
    scene.add(sky(this.time), ground());
    const material = lit();
    const shapes = [0, 1].map((kind) => this.stretch(kind));
    for (let i = 0; i < STRETCHES; i++) {
      const group = new THREE.Group();
      const mesh = new THREE.Mesh(shapes[i % 2], material);
      mesh.frustumCulled = false;
      group.add(mesh, sign(i % 2 ? 6.9 : -6.9, -LENGTH * 0.62, SIGNS[i]));
      this.stretches.push(group);
      scene.add(group);
    }
    // A warm glow round every lamp.
    this.halos = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(3.6, 3.6).rotateX(-0.75),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'varying vec2 vAt; void main() { vAt = uv * 2. - 1.; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4( position, 1. ); }',
        fragmentShader:
          'varying vec2 vAt; void main() { float f = max( 0., 1. - length( vAt ) ); gl_FragColor = vec4( vec3( 1., .6, .2 ) * ( f * f * f * .85 ), 1. ); }',
      }),
      14,
    );
    this.halos.frustumCulled = false;
    this.halos.renderOrder = 5;
    scene.add(this.halos);
    const count = 260;
    this.fallen = Float32Array.from({ length: count * 3 }, (_, i) =>
      i % 3 === 0 ? between(-11, 11) : i % 3 === 1 ? between(0, 12) : between(-34, 9),
    );
    const cloud = new THREE.BufferGeometry();
    cloud.setAttribute('position', new THREE.BufferAttribute(this.fallen, 3));
    this.flakes = new THREE.Points(cloud, flakeMaterial());
    this.flakes.frustumCulled = false;
    scene.add(this.flakes);
  }

  private stretch(kind: number): THREE.BufferGeometry {
    const parts = [...fence(-1), ...fence(1)];
    // The light in the shader sits in the middle between two whole gaps, so the lamps do too.
    for (let i = 0; i < 3; i++) {
      parts.push(...lamp(-LAMP_X, -(i + 0.5) * LAMP_GAP), ...lamp(LAMP_X, -i * LAMP_GAP));
    }
    for (let i = 0; i < 22; i++) {
      const side = i % 2 ? 1 : -1;
      const far = between(0, 1);
      const z = -between(0, LENGTH);
      const isByHouse = i % 2 === kind && Math.abs(z + LENGTH * 0.3) < 4 && far < 0.4;
      if (!isByHouse) parts.push(...pine(side * (8 + far * 9), z, between(0.9, 1.6)));
    }
    parts.push(...cottage(kind ? 9.4 : -9.4, -LENGTH * 0.3, kind ? '#7d3b3b' : '#365a72'));
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1;
      const drift = ball(1, 9, 6).scale(between(0.7, 1.7), between(0.25, 0.6), between(0.8, 1.9));
      parts.push(part(drift, '#dce7fb', side * between(6.1, 7.6), 0, -between(0, LENGTH), SNOW));
    }
    return join(...parts);
  }

  draw(seconds: number, wind: number): void {
    this.time.value += seconds;
    this.stretches.forEach((group, i) => {
      const total = LENGTH * STRETCHES;
      const z = (rolled.value - i * LENGTH) % total;
      group.position.z = z > LENGTH + 10 ? z - total : z < LENGTH + 10 - total ? z + total : z;
    });
    const first = rolled.value % LAMP_GAP;
    for (let i = 0; i < 14; i++) {
      const isLeft = i % 2 === 0;
      const z = first + (1 - Math.floor(i / 2)) * LAMP_GAP - (isLeft ? LAMP_GAP / 2 : 0);
      const x = isLeft ? -LAMP_X + 0.68 : LAMP_X - 0.68;
      this.halos.setMatrixAt(i, this.matrix.makeTranslation(x, 3.1, z));
    }
    this.halos.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < this.fallen.length; i += 3) {
      this.fallen[i] += Math.sin(this.time.value + i) * 0.4 * seconds;
      this.fallen[i + 1] -= (1.1 + (i % 7) * 0.12) * seconds;
      this.fallen[i + 2] += wind;
      if (this.fallen[i + 1] < 0) this.fallen[i + 1] = 12;
      if (this.fallen[i + 2] > 9) this.fallen[i + 2] -= 43;
    }
    this.flakes.geometry.attributes.position.needsUpdate = true;
  }
}
