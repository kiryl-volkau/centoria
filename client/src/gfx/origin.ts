// Graphics cards reckon with seven digits. Within twelve kilometres of the middle of the world that is finer than a millimetre,
// and nothing here does anything. Further out everything is sent to the card as seen from a round point nearby, while the page itself
// goes on reckoning with whole coordinates.
import { FloatingOriginCurrentScene } from '@babylonjs/core/Materials/floatingOriginMatrixOverrides.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import type { Scene } from '@babylonjs/core/scene.js';

const STEP = 4096, NEAR = 12_000, AWAY = 6_000;
/** The point everything is seen from. Zero for whoever is not far out. */
export const origin = new Vector3();
const off = new Vector3();
/** The same place as the card knows it. Good until the next call. */
export const seenFrom = (v: Vector3): Vector3 => v.subtractToRef(origin, off);

/** The engine can shift what it sends by the place of the eye. Here it is a point that rests for kilometres, so that patterns which lie on the ground stay where they are. */
export function rooted(scene: Scene): void {
  const own = scene as unknown as { _floatingOriginScene?: Scene };
  Object.defineProperty(scene, 'floatingOriginOffset', { get: () => origin });
  Object.defineProperty(own, '_floatingOriginScene', { get: () => (origin.x || origin.z ? scene : undefined), set: () => {} });
  Object.defineProperty(FloatingOriginCurrentScene, 'eyeAtCamera', { get: () => false, set: () => {} });
}
export function root(x: number, z: number): void {
  if (Math.max(Math.abs(x), Math.abs(z)) < NEAR) { if (origin.x || origin.z) origin.set(0, 0, 0); return; }
  if (Math.max(Math.abs(x - origin.x), Math.abs(z - origin.z)) > AWAY) origin.set(Math.round(x / STEP) * STEP, 0, Math.round(z / STEP) * STEP);
}
