// Many copies of one shape in one go. Refilled every frame: begin(), add() for each copy, end().
import * as THREE from 'three';

const matrix = new THREE.Matrix4();
const turn = new THREE.Quaternion();
const angles = new THREE.Euler();
const place = new THREE.Vector3();
const scale = new THREE.Vector3();

export class Batch {
  readonly mesh: THREE.InstancedMesh;
  private count = 0;
  private most: number;
  private matrices: Float32Array;
  private colors: Float32Array;
  private extras: Float32Array;
  private sent: THREE.InstancedBufferAttribute[];

  constructor(
    scene: THREE.Scene,
    shape: THREE.BufferGeometry,
    material: THREE.Material,
    most: number,
    options: { order?: number; shadow?: boolean } = {},
  ) {
    this.most = most;
    this.mesh = new THREE.InstancedMesh(shape, material, most);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = options.order ?? 0;
    this.mesh.castShadow = options.shadow ?? false;
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(most * 3).fill(1),
      3,
    );
    const extra = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
    shape.setAttribute('extra', extra);
    this.sent = [this.mesh.instanceMatrix, this.mesh.instanceColor, extra];
    for (const one of this.sent) one.setUsage(THREE.DynamicDrawUsage);
    this.matrices = this.mesh.instanceMatrix.array as Float32Array;
    this.colors = this.mesh.instanceColor.array as Float32Array;
    this.extras = extra.array as Float32Array;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }

  begin(): void {
    this.count = 0;
  }

  add(
    x: number,
    y: number,
    z: number,
    width: number,
    height = width,
    depth = width,
    turnX = 0,
    turnY = 0,
    turnZ = 0,
  ): void {
    if (this.count >= this.most) return;
    const i = this.count++;
    place.set(x, y, z);
    scale.set(width, height, depth);
    turn.setFromEuler(angles.set(turnX, turnY, turnZ, 'YXZ'));
    matrix.compose(place, turn, scale).toArray(this.matrices, i * 16);
    this.colors.fill(1, i * 3, i * 3 + 3);
    this.extras.fill(0, i * 4, i * 4 + 4);
  }

  /** For the copy just added. */
  color(red: number, green: number, blue: number): void {
    const at = (this.count - 1) * 3;
    this.colors[at] = red;
    this.colors[at + 1] = green;
    this.colors[at + 2] = blue;
  }

  /** For the copy just added: how far its hat trails, how freshly it was hit, and how frozen it is. */
  extra(trailX: number, trailZ: number, hit: number, frozen: number): void {
    const at = (this.count - 1) * 4;
    this.extras[at] = trailX;
    this.extras[at + 1] = trailZ;
    this.extras[at + 2] = hit;
    this.extras[at + 3] = frozen;
  }

  end(): void {
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    if (!this.count) return;
    for (const one of this.sent) {
      one.clearUpdateRanges();
      one.addUpdateRange(0, this.count * one.itemSize);
      one.needsUpdate = true;
    }
  }
}
