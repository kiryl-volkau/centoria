import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera.js';
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Scene } from '@babylonjs/core/scene.js';
import type { Look, PersonView } from '../../../shared/scene.ts';
import { env, makeMaterials } from '../gfx/materials.ts';
import type { Sky } from '../gfx/sky.ts';
import type { Things } from '../gfx/things.ts';
import { reducedMotion } from '../settings.ts';
import { People } from './people.ts';

export interface Figure { root: HTMLElement; show(look: Look, years: number): void; end(): void }
const ID = 'self', FOV = 0.5;
/** Even light for a room of its own, whatever hour it is outside. */
const STUDIO: Partial<typeof env> = { wet: 0, snow: 0, night: 0, wind: 0, sunPower: 0.95, full: 1.05, skyR: 0.62, skyG: 0.74, skyB: 0.76 };

/** The body of the world on a small stage of its own, turning. It is built and moved by the same code as everybody outside. */
export function figure(label: string): Figure {
  const canvas = document.createElement('canvas'), root = document.createElement('div');
  root.className = 'fig';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  root.append(canvas);
  const engine = new Engine(canvas, true, { alpha: true, premultipliedAlpha: true, stencil: false, audioEngine: false, useHighPrecisionMatrix: true, doNotHandleContextLost: true }, false), scene = new Scene(engine);
  scene.useRightHandedSystem = true;
  scene.clearColor = new Color4(0, 0, 0, 0);
  scene.skipPointerMovePicking = scene.skipPointerDownPicking = scene.skipPointerUpPicking = true;
  scene.fogMode = Scene.FOGMODE_NONE;
  const camera = new TargetCamera('self', new Vector3(0, 1, -4), scene), sky = new HemisphericLight('ambient', new Vector3(0.1, 1, 0.1), scene), sun = new DirectionalLight('sun', new Vector3(0, -1, 0), scene);
  camera.fov = FOV;
  camera.minZ = 0.1;
  camera.maxZ = 40;
  sky.diffuse = new Color3(0.86, 0.92, 0.94);
  sky.groundColor = new Color3(0.42, 0.37, 0.32);
  sky.intensity = 0.72;
  sun.diffuse = new Color3(1, 0.94, 0.82);
  sun.intensity = 0.95;
  // Nothing on this stage casts a shadow, is held or is sat on.
  const none = (): null => null, still = { casts() {}, forget() {}, idle() {} } as unknown as Sky, bare = { seat: none, board: none, keys: none, surface: none, bed: none, view: none, info: none, sway: none } as unknown as Things;
  const people = new People(scene, makeMaterials(scene), still, bare, () => 0);

  let yaw = 0.45, spin = reducedMotion() ? 0 : 0.32, wish: PersonView | null = null, height = 1.75, last = 0, raf = 0, id = -1, x = 0, w = 0, h = 0;
  const frame = (now: number): void => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.016);
    last = now;
    if (!root.isConnected || document.hidden) return;
    if (canvas.clientWidth !== w || canvas.clientHeight !== h) { w = canvas.clientWidth; h = canvas.clientHeight; if (!w || !h) return; engine.setHardwareScalingLevel(1 / Math.min(2, window.devicePixelRatio || 1)); engine.resize(); }
    // However often a slider moves, the body is built once for each picture.
    if (wish) { people.upsert({ view: wish, viewT: 0, motion: null }); wish = null; }
    if (id < 0) yaw += spin * dt;
    // The height is seen against the frame: a taller body fills more of it. The feet stay where the floor is.
    const need = Math.max(1.25 + height * 0.42, height * 1.14, 0.86 * h / w), far = need / 2 / Math.tan(FOV / 2), s = Math.sin(yaw), c = Math.cos(yaw), mid = need * 0.42;
    camera.position.set(s * far, mid + 0.18, -c * far);
    camera.setTarget(new Vector3(0, mid, 0));
    const lx = s * 0.55 + c * 0.6, lz = -c * 0.55 + s * 0.6, l = Math.hypot(lx, 0.75, lz);
    sun.direction.set(-lx / l, -0.75 / l, -lz / l);
    // The drawing of people reads the light of the hour from one shared place, so it is lent out for one picture.
    const was = { ...env }, lamps = env.lampAt.slice();
    Object.assign(env, STUDIO, { sunX: lx / l, sunY: 0.75 / l, sunZ: lz / l, pixel: 2 * Math.tan(FOV / 2) / Math.max(1, engine.getRenderHeight()) });
    env.lampAt.fill(0);
    try { people.update({ dt, now, rate: 1, running: true, eye: camera.position, tide: -20, self: null }); scene.render(); }
    finally { Object.assign(env, was); env.lampAt.set(lamps); }
  };
  canvas.addEventListener('pointerdown', (e) => { id = e.pointerId; x = e.clientX; try { canvas.setPointerCapture(id); } catch { /* Gone already. */ } });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerId === id) { yaw += (e.clientX - x) * 0.011; x = e.clientX; } });
  const up = (e: PointerEvent): void => { if (e.pointerId === id) id = -1; };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  raf = requestAnimationFrame(frame);
  return {
    root,
    show(look, years) {
      height = look.height;
      wish = { id: ID, pos: [0, 0, 0], yaw: 0, height, stage: years >= 60 ? 'elder' : 'adult', look: { ...look, garment: [...look.garment] }, posture: 'stand', anim: 'idle', signs: {}, expression: 'neutral', held: [] };
    },
    end() { cancelAnimationFrame(raf); people.clear(); scene.dispose(); engine.dispose(); },
  };
}
