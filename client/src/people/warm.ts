import type { Scene } from '@babylonjs/core/scene.js';
import { Bone } from '@babylonjs/core/Bones/bone.js';
import { Skeleton } from '@babylonjs/core/Bones/skeleton.js';
import { Matrix } from '@babylonjs/core/Maths/math.vector.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import type { PersonView } from '../../../shared/scene.ts';
import type { Semblance } from '../../../shared/semblance.ts';
import { shape } from '../gfx/geo.ts';
import type { Materials } from '../gfx/materials.ts';
import { dressUp } from './guise.ts';
import { paintMesh } from './hide.ts';
import { personPlan, Turning, type Turned } from './turning.ts';

/** One change of body that nobody sees, while the page is still loading. The first one takes three times as long as those after it, and it is not to be met in the middle of a walk. */
export function rehearse(scene: Scene, mats: Materials): void {
  const view = { id: '', pos: [0, 0, 0], yaw: 0, height: 1.7, stage: 'adult', look: { seed: 3, skin: 0.4, hairHue: 0.08, hairDark: 0.5, hairStyle: 2, eyeHue: 0.5, height: 1.7, build: 0.4, garment: ['#6a7466', '#b7a27a'], beard: 0 }, posture: 'stand', anim: 'idle', signs: {}, expression: 'neutral', held: [] } as unknown as PersonView;
  const made: Mesh[] = [], bones: Skeleton[] = [], one = (sem: Semblance): Turned => {
    const d = dressUp(view, sem, {}, 0), mesh = new Mesh('rehearsal', scene), sk = new Skeleton('rehearsal', 'rehearsal', scene), hide = mats.hide(); made.push(mesh); bones.push(sk); shape(mesh, d.data); paintMesh(mesh, d.hide); mesh.material = hide.mat; mesh.setEnabled(false);
    const b = d.rest.map((q, i) => new Bone('b' + i, sk, null, Matrix.Translation(q[0], q[1], q[2]))); mesh.skeleton = sk;
    return { mesh, bones: b, rest: d.rest, plan: d.dims ? personPlan(d.dims, d.rest, d.extras) : d.other!.plan!, scale: 1, skin: hide.mat, own: hide.own, ink: true };
  };
  const a = one({ v: 1, body: { as: 'person' } }), b = one({ v: 1, form: { kind: 'wolf', tall: 0.9 } }); let left = 240; dressUp(view, { v: 1, form: { kind: 'swarm', tall: 1.6 } }, {}, 0);
  const t = new Turning(scene, a, b, { how: 'grows', seed: 1, outline: mats.outline, H: 1.7 }); for (const u of [0.1, 0.3, 0.5, 0.7, 0.9]) t.update(u, u, 1, 1); t.hide();
  // The drawing programs are made ready beside the frames. After that nothing of it is left.
  const seen = scene.onBeforeRenderObservable.add(() => { if (!t.ready && left-- > 0) return; scene.onBeforeRenderObservable.remove(seen); t.dispose(); for (const m of made) { const x = m.material; m.dispose(); x?.dispose(); } for (const s of bones) s.dispose(); });
}
