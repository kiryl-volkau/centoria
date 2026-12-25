import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder.js';
import type { Scene } from '@babylonjs/core/scene.js';

/** A soft ring on the ground around whoever the visitor is talking with. */
export class Halo {
  private ring: Mesh;
  private skin: StandardMaterial;
  private level = 0;
  constructor(scene: Scene) {
    this.skin = new StandardMaterial('halo', scene);
    this.skin.disableLighting = true;
    this.skin.emissiveColor = new Color3(0.84, 0.69, 0.4);
    this.skin.alpha = 0;
    this.ring = CreateTorus('halo', { diameter: 1, thickness: 0.018, tessellation: 40 }, scene);
    this.ring.material = this.skin;
    this.ring.isPickable = false;
    this.ring.scaling.y = 0.4;
    this.ring.setEnabled(false);
  }
  update(dt: number, at: { x: number; y: number; z: number } | null, loud: number): void {
    this.level += ((at ? 1 : 0) - this.level) * (1 - Math.exp(-dt * 4));
    const on = this.level > 0.02;
    if (this.ring.isEnabled() !== on) this.ring.setEnabled(on);
    if (!on) return;
    if (at) this.ring.position.set(at.x, at.y + 0.04, at.z);
    this.skin.alpha = this.level * (0.3 + loud * 0.35);
    const s = 0.86 + loud * 0.12;
    this.ring.scaling.x = this.ring.scaling.z = s;
  }
}
