import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { Posture } from '../../../shared/scene.ts';
import type { Id, Vec3 } from '../../../shared/units.ts';
import { clamp } from '../gfx/geo.ts';
import { Ahead, type Steered } from '../people/steered.ts';
import { reducedMotion } from '../settings.ts';
import { wrap } from '../state/world.ts';

export type CameraMode = 'orbit' | 'walk' | 'visitor';

export interface CameraWorld {
  /** Walkable height under a point, floors included, or null while unknown. */
  ground(x: number, z: number, y: number): number | null;
  /** Shown place of a person. */
  person(id: Id): { x: number; y: number; z: number; height: number } | null;
  /** Where the server has a body right now, and how it holds itself. */
  truth(id: Id): { x: number; y: number; z: number; height: number; posture: Posture; /** The newest word about a body that is steered by hand, and the time of the world now. */ heard?: NonNullable<Steered['last']>; now?: number } | null;
  /** The walled room a point is in, turned like the building. */
  room(x: number, y: number, z: number): { id: Id; x: number; z: number; yaw: number; w: number; d: number; tall: number } | null;
  /** How far one sees from a point towards another before a tree or a house is in the way. Infinity when nothing is. */
  sight(from: Vec3, to: Vec3): number;
  /** Top of the roof over a point, or null under the open sky. */
  roof(x: number, z: number): number | null;
  /** Height of the water. */
  tide(): number;
  /** True when a straight step would go through a drawn wall. */
  wall(x0: number, z0: number, x1: number, z1: number, y: number): boolean;
}

/** Eye height as a share of standing height, above the point the server gives. */
const EYES: Record<Posture, number> = { stand: 0.93, crouch: 0.6, sit: 0.44, lie: 0.11, collapsed: 0.09, dead: 0.09, carried: 0.55, swim: 0.09 };
const WALK = 1.82, RUN = 3.1, SWIM = 0.95;
/** Height of the picture from inside, in radians. An upright phone sees higher and lower instead of through a slit. */
const tall = (c: HTMLCanvasElement): number => { const a = (c.clientWidth || 1) / (c.clientHeight || 1); return a >= 1 ? 1.12 : Math.min(1.5, Math.max(1.12, 2 * Math.atan(0.5 / a))); };
/** How much further a stride carries in the air, and metres a second straight up. */
const GLIDE = 2.5, CLIMB = 3;

/** One camera for every way of seeing. Yaw 0 looks north, as everywhere else. */
/** Points of somebody that should be in sight: shoulders to the side, height as a part of the whole. */
const BODY: [number, number][] = [[0, 0.85], [-1, 0.6], [1, 0.6], [0, 0.25]];
export class View {
  camera: TargetCamera;
  mode: CameraMode = 'orbit';
  /** Person followed by the orbit camera. */
  following: Id | null = null;
  self: Id | null = null;
  yaw = 0;
  pitch = -0.4;
  onPick: (origin: Vector3, dir: Vector3, twice: boolean) => void = () => {};
  onHover: (origin: Vector3, dir: Vector3) => void = () => {};
  onFollow: (id: Id | null) => void = () => {};
  onLock: (locked: boolean) => void = () => {};
  /** A tap on the picture while inside, on a screen without a pointer to lock. */
  onTap: () => void = () => {};
  /** One footfall of the visitor's own. */
  onStep: (x: number, y: number, z: number, run: boolean) => void = () => {};
  /** One stroke in the water. */
  onStroke: (x: number, y: number, z: number) => void = () => {};
  /** One notch of the mouse wheel while inside. */
  onWheel: (by: 1 | -1) => void = () => {};
  /** Thumb pad, in the frame of the eyes: x right, y forward, both -1 to 1. */
  pad = { x: 0, y: 0, run: false };
  /** What the powers that are on do to the way the body moves. */
  able = { fly: false, through: false, water: false, speed: 1 };
  /** Held on the screen: 1 up, -1 down. */
  lift = 0;
  /** While a page or a box of words is open the feet stay where they are. */
  frozen = false;
  /** Whoever faces something within reach wants to stop there, not to go round it. */
  engaged = false;
  sensitivity = 1;
  bob = true;
  posture: Posture = 'stand';
  readonly eye = new Vector3(0, 14, 30);
  readonly focus = new Vector3();
  distance = 40;
  private goal = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0.4, dist: 40 };
  private keys = new Set<string>();
  private canvas: HTMLCanvasElement;
  private world: CameraWorld;
  private pointers = new Map<number, { x: number; y: number; button: number }>();
  private drag = 0;
  private downAt = 0;
  private lastTap = { t: 0, x: 0, y: 0 };
  private pinch = 0;
  private feet = new Vector3();
  private look = new Vector3();
  private unlockedAt = 0;
  private placed = false;
  /** Pixels on the right covered by the panel, and the shift that keeps the subject in the open part. */
  private inset = 0;
  private shift = 0;
  private trail: { t: number; x: number; y: number; z: number }[] = [];
  /** The steps under these eyes, ahead of what the server has told. */
  private ahead = new Ahead();
  private notch = 0;
  private risen = 0;
  private riseAt = 0;
  private intentAt = 0;
  private lastGo = '';
  private stride = 0;
  private sway = 0;
  private roll = 0;
  private settled = false;
  private facing = false;
  private aloft = false;
  /** How near the camera has to stay to whoever is followed, so that no tree fills the picture. */
  private reach = Infinity;
  private hidden = 0;
  private sought = 0;
  private lead = { x: 0, z: 0 };
  private room: Id | null = null;
  private touched = 0;
  /** Turn of the steps round something low that stands in the way, the side it last worked on, and when it was chosen. */
  private bend = 0;
  private side = 1;
  private tries = 0;
  private bentAt = 0;

  constructor(scene: Scene, canvas: HTMLCanvasElement, world: CameraWorld) {
    this.canvas = canvas;
    this.world = world;
    this.camera = new TargetCamera('view', this.eye.clone(), scene);
    this.camera.minZ = 0.25;
    this.camera.maxZ = 2600;
    this.camera.fov = 0.72;
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.moved(e));
    canvas.addEventListener('pointerup', (e) => this.up(e));
    canvas.addEventListener('pointercancel', (e) => { this.pointers.delete(e.pointerId); });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); const by = e.deltaY * (e.deltaMode === 1 ? 16 : 1); if (this.mode === 'visitor') this.notched(by); else this.zoom(Math.exp(clamp(by, -160, 160) * 0.0016)); }, { passive: false });
    window.addEventListener('keydown', (e) => { if (!e.metaKey && !e.ctrlKey && !e.altKey && !typing(e.target)) this.keys.add(e.code); });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.pointers.clear(); this.pad = { x: 0, y: 0, run: false }; this.lift = 0; });
    document.addEventListener('pointerlockchange', () => { if (!this.locked) this.unlockedAt = performance.now(); this.onLock(this.locked); });
  }

  get locked(): boolean { return document.pointerLockElement === this.canvas; }
  /** True for an Escape that only let go of the pointer. */
  justUnlocked(): boolean { return performance.now() - this.unlockedAt < 250; }
  release(): void { if (this.locked) document.exitPointerLock(); }
  capture(): void {
    if (this.mode === 'orbit' || this.locked) return;
    // Refusal is normal on touch screens and right after Escape. Dragging still works.
    try { const p = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch(() => {}); } catch { /* Not available here. */ }
  }

  /** Room taken by the side panel, so that whoever is followed stays in sight beside it. */
  cover(px: number): void { this.inset = px; }

  open(target: Vec3, eye: Vec3): void {
    const dx = eye[0] - target[0], dy = eye[1] - target[1], dz = eye[2] - target[2], d = Math.hypot(dx, dy, dz) || 30;
    Object.assign(this.goal, { x: target[0], y: target[1], z: target[2], yaw: Math.atan2(dx, dz), pitch: Math.asin(clamp(dy / d, -1, 1)), dist: d });
    this.follow(null);
    this.mode = 'orbit';
    this.snap();
  }
  snap(): void {
    const g = this.goal;
    this.focus.set(g.x, g.y, g.z);
    this.yaw = g.yaw;
    this.pitch = g.pitch;
    this.distance = g.dist;
    this.placed = true;
  }
  travel(x: number, y: number, z: number, dist?: number): void {
    if (this.mode !== 'orbit') return;
    this.follow(null);
    Object.assign(this.goal, { x, y, z, dist: dist ?? clamp(this.goal.dist, 9, 34), pitch: clamp(this.goal.pitch, 0.3, 0.8) });
    // Nobody waits while the view crosses kilometres of sea.
    if (reducedMotion() || Math.hypot(x - this.focus.x, z - this.focus.z) > 3000) this.snap();
  }
  follow(id: Id | null): void {
    if (this.following === id) return;
    this.following = id;
    this.room = null;
    this.touched = 0;
    if (id) { this.goal.dist = clamp(this.goal.dist, 4, 11); this.goal.pitch = clamp(this.goal.pitch, 0.16, 0.6); }
    this.onFollow(id);
  }

  /** Ground-level walk that no message ever describes. */
  walk(x: number, z: number, yaw = this.yaw): void {
    this.follow(null);
    this.mode = 'walk';
    this.feet.set(x, this.world.ground(x, z, 1e9) ?? 0, z);
    this.yaw = yaw;
    this.pitch = -0.04;
  }
  visit(self: Id): void {
    this.follow(null);
    this.self = self;
    this.mode = 'visitor';
    this.pitch = -0.04;
    this.settled = false;
    this.facing = false;
    this.trail = [];
    this.stride = this.sway = this.roll = this.bend = this.lift = 0;
  }
  /** Back to the view from above, over the place the feet were. */
  rise(): void {
    if (this.mode === 'orbit') return;
    this.release();
    this.mode = 'orbit';
    this.self = null;
    this.bend = 0;
    this.posture = 'stand';
    this.pad = { x: 0, y: 0, run: false };
    Object.assign(this.goal, { x: this.eye.x, y: this.eye.y - 0.6, z: this.eye.z, yaw: this.yaw, pitch: 0.5, dist: 22 });
    this.focus.set(this.eye.x, this.eye.y - 0.6, this.eye.z);
    this.pitch = 0.2;
    this.distance = 2;
  }

  /** A wheel turns in notches, a touchpad in many small steps. Both choose one thing at a time. */
  private notched(by: number): void {
    this.notch = Math.sign(by) === Math.sign(this.notch) ? this.notch + by : by;
    if (Math.abs(this.notch) < 40) return;
    this.onWheel(this.notch > 0 ? 1 : -1);
    this.notch = 0;
  }
  zoom(k: number): void {
    if (this.mode === 'orbit') this.goal.dist = clamp(this.goal.dist * k, 1.6, 420);
  }

  private down(e: PointerEvent): void {
    this.canvas.focus({ preventScroll: true });
    if (this.locked) return;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button });
    try { this.canvas.setPointerCapture(e.pointerId); } catch { /* The pointer is already gone. */ }
    this.drag = 0;
    this.downAt = performance.now();
    this.pinch = this.spread();
  }
  private spread(): number {
    const [a, b] = [...this.pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }
  private moved(e: PointerEvent): void {
    // Some systems report one huge jump when the pointer is taken.
    if (this.locked) { if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) this.turn(e.movementX, e.movementY, 0.0022 * this.sensitivity); return; }
    const p = this.pointers.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse' && this.mode === 'orbit') { const r = this.ray(e.clientX, e.clientY); this.onHover(r.origin, r.dir); } return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    this.drag += Math.abs(dx) + Math.abs(dy);
    if (this.drag < 5) return;
    // Inside, a second finger is a thumb beside its place and must not stop the look.
    if (this.pointers.size >= 2 && this.mode === 'orbit') {
      const s = this.spread();
      if (this.pinch > 0 && s > 0) this.zoom(this.pinch / s);
      this.pinch = s;
      this.pan(dx / 2, dy / 2);
    } else if (this.mode !== 'orbit') { if (e.pointerType === 'touch') this.turn(dx, dy, 0.0062 * this.sensitivity); else this.turn(-dx, -dy, 0.0045); }
    else if (p.button === 2 || p.button === 1 || e.shiftKey) this.pan(dx, dy);
    else { this.touched = performance.now(); this.goal.yaw -= dx * 0.0052; this.goal.pitch = clamp(this.goal.pitch + dy * 0.0042, -0.12, 1.5); }
  }
  private up(e: PointerEvent): void {
    const p = this.pointers.get(e.pointerId);
    this.pointers.delete(e.pointerId);
    if (!p) return;
    const now = performance.now();
    if (this.drag >= 5 || now - this.downAt > 600 || p.button !== 0) return;
    if (this.mode !== 'orbit') { if (e.pointerType === 'touch') this.onTap(); else this.capture(); return; }
    const twice = now - this.lastTap.t < 340 && Math.hypot(e.clientX - this.lastTap.x, e.clientY - this.lastTap.y) < 12;
    this.lastTap = { t: now, x: e.clientX, y: e.clientY };
    const r = this.ray(e.clientX, e.clientY);
    this.onPick(r.origin, r.dir, twice);
  }
  private turn(dx: number, dy: number, k: number): void {
    this.yaw = wrap(this.yaw - dx * k);
    this.pitch = clamp(this.pitch - dy * k, -1.45, 1.45);
  }
  private pan(dx: number, dy: number): void {
    if (this.mode !== 'orbit') return;
    this.follow(null);
    const k = this.distance * 0.00135, c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    this.goal.x += (-dx * c - dy * s) * k;
    this.goal.z += (dx * s - dy * c) * k;
  }

  /** Ray through a point of the window. */
  ray(px: number, py: number): { origin: Vector3; dir: Vector3 } {
    const r = this.canvas.getBoundingClientRect();
    const nx = ((px - r.left) / r.width) * 2 - 1, ny = 1 - ((py - r.top) / r.height) * 2;
    const t = Math.tan(this.camera.fov / 2), a = r.width / Math.max(1, r.height);
    const f = this.look.subtract(this.eye).normalize();
    const right = Vector3.Cross(f, Vector3.UpReadOnly).normalize(), up = Vector3.Cross(right, f);
    return { origin: this.eye.clone(), dir: f.add(right.scale(nx * t * a)).add(up.scale(ny * t)).normalize() };
  }
  /** Window position of a world point, or null behind the camera. */
  project(p: Vec3): { x: number; y: number } | null {
    const f = this.look.subtract(this.eye).normalize();
    const right = Vector3.Cross(f, Vector3.UpReadOnly).normalize(), up = Vector3.Cross(right, f);
    const d = new Vector3(p[0] - this.eye.x, p[1] - this.eye.y, p[2] - this.eye.z), z = Vector3.Dot(d, f);
    if (z < 0.1) return null;
    const t = Math.tan(this.camera.fov / 2), w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    return { x: (Vector3.Dot(d, right) / (z * t * (w / h)) * 0.5 + 0.5) * w, y: (0.5 - Vector3.Dot(d, up) / (z * t) * 0.5) * h };
  }

  /** Walking intent on the ground, already turned to where the eyes look. */
  intent(): { x: number; z: number; run: boolean } {
    if (this.frozen) return { x: 0, z: 0, run: false };
    const k = this.keys, pad = this.mode === 'orbit' ? { x: 0, y: 0, run: false } : this.pad;
    const f = pad.y + (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const r = pad.x + (k.has('KeyD') || (k.has('ArrowRight') && this.mode === 'orbit') ? 1 : 0) - (k.has('KeyA') || (k.has('ArrowLeft') && this.mode === 'orbit') ? 1 : 0);
    const l = Math.hypot(f, r);
    if (l < 0.12) return { x: 0, z: 0, run: false };
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    const x = (-s * f + c * r) / l, z = (-c * f - s * r) / l, bc = Math.cos(this.bend), bs = Math.sin(this.bend);
    return { x: x * bc + z * bs, z: z * bc - x * bs, run: pad.run || k.has('ShiftLeft') || k.has('ShiftRight') };
  }

  /** Up or down while flying, -1 to 1. */
  climb(): number {
    if (this.frozen || this.mode !== 'visitor' || !this.able.fly) return 0;
    return clamp(this.lift + (this.keys.has('Space') ? 1 : 0) - (this.keys.has('KeyC') ? 1 : 0), -1, 1);
  }

  update(dt: number): void {
    const cam = this.camera, go = this.intent();
    if (this.mode === 'orbit') {
      const g = this.goal, slow = reducedMotion();
      if (go.x || go.z) {
        this.follow(null);
        const v = clamp(this.distance, 6, 160) * (go.run ? 1.9 : 0.8) * dt;
        g.x += go.x * v;
        g.z += go.z * v;
      }
      if (!this.frozen) {
        const spin = (this.keys.has('KeyQ') ? 1 : 0) - (this.keys.has('KeyE') ? 1 : 0);
        if (spin) { g.yaw += dt * 1.3 * spin; this.touched = performance.now(); }
        if (this.keys.has('Equal')) this.zoom(1 - dt * 1.4);
        if (this.keys.has('Minus')) this.zoom(1 + dt * 1.4);
      }
      const p = this.following ? this.world.person(this.following) : null;
      if (p) {
        // Looks a little ahead of somebody who walks, so that the way they go stays in the picture.
        const vx = dt > 0 ? (p.x - g.x + this.lead.x) / dt : 0, vz = dt > 0 ? (p.z - g.z + this.lead.z) / dt : 0, v = Math.hypot(vx, vz), q = 1 - Math.exp(-dt * 1.6), far = v > 0.2 && v < 9 ? Math.min(1.3, this.distance * 0.12) / v : 0;
        this.lead.x += (vx * far - this.lead.x) * q;
        this.lead.z += (vz * far - this.lead.z) * q;
        g.x = p.x + this.lead.x; g.y = p.y + p.height * 0.72; g.z = p.z + this.lead.z;
        this.within(p, dt);
        this.peer(p, dt);
      }
      else {
        const h = this.world.ground(g.x, g.z, g.y + 1);
        if (h !== null) g.y += (Math.max(h, 0) + 1.2 - g.y) * (1 - Math.exp(-dt * 3));
      }
      const k = this.placed ? 1 - Math.exp(-dt * (slow ? 30 : p ? 7 : 4.6)) : 1, q = 1 - Math.exp(-dt * (slow ? 40 : 10));
      this.placed = true;
      this.focus.x += (g.x - this.focus.x) * k;
      this.focus.y += (g.y - this.focus.y) * k;
      this.focus.z += (g.z - this.focus.z) * k;
      this.yaw += wrap(g.yaw - this.yaw) * q;
      this.pitch += (g.pitch - this.pitch) * q;
      this.distance += (g.dist - this.distance) * (1 - Math.exp(-dt * 6));
      const cp = Math.cos(this.pitch), near = this.near(p !== null, dt);
      this.eye.set(this.focus.x + Math.sin(this.yaw) * cp * near, this.focus.y + Math.sin(this.pitch) * near, this.focus.z + Math.cos(this.yaw) * cp * near);
      const h = this.world.ground(this.eye.x, this.eye.z, this.eye.y);
      this.eye.y = Math.max(this.eye.y, Math.max(h ?? 0, 0) + 0.7);
      this.look.copyFrom(this.focus);
      const w = this.canvas.clientWidth || 1, tall = this.canvas.clientHeight || 1, goal = this.inset / 2 / tall * 2 * Math.tan(0.36) * this.distance;
      this.shift += (goal - this.shift) * (1 - Math.exp(-dt * 6));
      if (w > 760 && Math.abs(this.shift) > 0.001) { const c = Math.cos(this.yaw) * this.shift, s = -Math.sin(this.yaw) * this.shift; this.eye.x += c; this.eye.z += s; this.look.x += c; this.look.z += s; }
      cam.fov = 0.72;
      cam.minZ = clamp(this.distance * 0.03, 0.12, 1.2);
    } else {
      if (this.keys.has('ArrowLeft')) this.yaw = wrap(this.yaw + dt * 1.8);
      if (this.keys.has('ArrowRight')) this.yaw = wrap(this.yaw - dt * 1.8);
      let height = 1.66;
      if (this.mode === 'walk') {
        const v = (go.run ? 7.5 : 2.7) * dt;
        const x = this.feet.x + go.x * v, z = this.feet.z + go.z * v;
        const h = this.world.ground(x, z, this.feet.y + 1.2);
        // A cliff stops the walk; stairs and slopes do not.
        if (h === null || h - this.feet.y < 1.1) { this.feet.x = x; this.feet.z = z; }
        const under = this.world.ground(this.feet.x, this.feet.z, this.feet.y + 1.2);
        if (under !== null) this.feet.y += (Math.max(under, -0.5) - this.feet.y) * (1 - Math.exp(-dt * 11));
      } else height = this.inhabit(dt, go);
      const y = this.feet.y + height;
      this.eye.x = this.feet.x;
      this.eye.z = this.feet.z;
      this.eye.y = Math.abs(this.eye.y - y) > (this.able.fly ? 9 : 3) ? y : this.eye.y + (y - this.eye.y) * (1 - Math.exp(-dt * 13));
      const cp = Math.cos(this.pitch), still = reducedMotion() || !this.bob;
      const lift = still || this.mode === 'walk' ? 0 : this.posture === 'swim' ? Math.sin(this.sway * 1.7) * 0.045 : -Math.abs(Math.sin(this.stride * Math.PI)) * ((go.x || go.z) && !this.aloft ? 0.022 : 0);
      this.look.set(this.eye.x - Math.sin(this.yaw) * cp, this.eye.y + lift + Math.sin(this.pitch), this.eye.z - Math.cos(this.yaw) * cp);
      this.eye.y += lift;
      this.focus.copyFrom(this.eye);
      this.distance = 6;
      cam.fov = tall(this.canvas);
      cam.minZ = 0.08;
    }
    cam.position.copyFrom(this.eye);
    cam.setTarget(this.look);
    cam.rotation.z = this.mode === 'visitor' ? this.roll : 0;
  }

  private seen(yaw: number, pitch: number, dist: number, y = this.focus.y): number {
    const c = Math.cos(pitch), f = this.focus;
    return this.world.sight([f.x, y, f.z], [f.x + Math.sin(yaw) * c * dist, y + Math.sin(pitch) * dist, f.z + Math.cos(yaw) * c * dist]);
  }
  /** The camera comes closer at once when a tree gets between, and goes back slowly when the way is free again. */
  private near(following: boolean, dt: number): number {
    const d = this.distance;
    if (!following || d > 45) { this.reach = Infinity; return d; }
    const free = this.seen(this.yaw, this.pitch, d), want = free < d ? Math.max(1.5, free - 0.5) : d;
    if (this.reach > d) this.reach = d;
    this.reach += (want - this.reach) * (1 - Math.exp(-dt * (want < this.reach ? 14 : 2.2)));
    return this.reach;
  }
  /** Looks for a side from which the person followed is in plain sight, unless the Keeper has just turned the view. */
  private peer(p: { x: number; y: number; z: number; height: number }, dt: number): void {
    const g = this.goal, now = performance.now();
    if (g.dist > 45 || now - this.touched <= 6000 || this.room !== null) { this.hidden = 0; return; }
    // Head, feet and both shoulders: a trunk is thin enough to hide half of somebody.
    const shut = (yaw: number, pitch: number): number => {
      const c = Math.cos(pitch), d = g.dist + 1, dx = Math.sin(yaw) * c * d, dy = Math.sin(pitch) * d, dz = Math.cos(yaw) * c * d, sx = Math.cos(yaw) * 0.35, sz = -Math.sin(yaw) * 0.35;
      let n = 0;
      for (const [side, up] of BODY) { const x = p.x + sx * side, y = p.y + p.height * up, z = p.z + sz * side; if (this.world.sight([x, y, z], [x + dx, y + dy, z + dz]) !== Infinity) n++; }
      return n;
    };
    const hides = shut(g.yaw, g.pitch);
    this.hidden = hides === 0 ? 0 : this.hidden + dt;
    if (this.hidden < 0.3 || now - this.sought < 900) return;
    this.sought = now;
    let best: [number, number] | null = null, least = hides * 3;
    for (const turn of [0, 0.3, -0.3, 0.6, -0.6, 1, -1, 1.5, -1.5, 2.1, -2.1, 2.7, -2.7]) for (const pitch of [g.pitch, 0.3, 0.55, 0.85, 1.15]) {
      const cost = Math.abs(turn) + Math.abs(pitch - g.pitch) * 1.6;
      if (cost >= least) continue;
      const all = cost + shut(g.yaw + turn, pitch) * 3;
      if (all < least) { least = all; best = [g.yaw + turn, pitch]; }
    }
    if (best) { [g.yaw, g.pitch] = best; this.hidden = 0; }
  }

  /** Walls would hide whoever goes indoors. The view climbs above them and turns to look across the room, until the Keeper takes it back. */
  private within(p: { x: number; y: number; z: number }, dt: number): void {
    const r = this.world.room(p.x, p.y + 0.6, p.z), g = this.goal, free = performance.now() - this.touched > 6000;
    if ((r?.id ?? null) !== this.room) {
      if (!r && this.room !== null && free && g.pitch > 0.6) g.pitch = 0.5;
      this.room = r?.id ?? null;
      if (r) this.touched = 0;
    }
    if (!r || performance.now() - this.touched <= 6000) return;
    const c = Math.cos(r.yaw), q = Math.sin(r.yaw), dx = p.x - r.x, dz = p.z - r.z, u = dx * c - dz * q, v = dx * q + dz * c;
    // From the four sides, the one with the most floor between the person and the wall.
    const sides: [number, number][] = [[r.d / 2 + v, r.yaw + Math.PI], [r.w / 2 - u, r.yaw + Math.PI / 2], [r.d / 2 - v, r.yaw], [r.w / 2 + u, r.yaw - Math.PI / 2]];
    const best = sides.reduce((a, b) => (b[0] > a[0] + 0.6 ? b : a), sides.reduce((a, b) => (Math.abs(wrap(b[1] - g.yaw)) < Math.abs(wrap(a[1] - g.yaw)) ? b : a)));
    const k = 1 - Math.exp(-dt * 1.8), up = clamp(Math.atan2(r.tall - 0.7, Math.max(0.5, best[0])) + 0.06, 0.5, 1.2);
    g.yaw += wrap(best[1] - g.yaw) * k;
    g.pitch += (Math.max(up, Math.min(g.pitch, 1.2)) - g.pitch) * k;
    g.dist = Math.min(g.dist, 11);
  }

  /** Nobody steps into the world with their nose against a wall: the way they looked before, or else the most open one. */
  private outlook(x: number, y: number, z: number): number {
    const open = (yaw: number): number => { for (let d = 0.8; d <= 8; d += 0.8) if (this.world.wall(x - Math.sin(yaw) * (d - 0.8), z - Math.cos(yaw) * (d - 0.8), x - Math.sin(yaw) * d, z - Math.cos(yaw) * d, y)) return d; return 9; };
    let best = this.yaw, far = open(this.yaw);
    for (let i = 1; i < 16 && far < 5; i++) { const yaw = wrap(this.yaw + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 8)), d = open(yaw); if (d > far) { far = d; best = yaw; } }
    return best;
  }

  /** Feet that push against a bench or a post find the way past it. A wall simply stops them. */
  private skirt(moving: boolean, speed: number, go: { x: number; z: number }, y: number, now: number): void {
    if (!moving) { this.bend = this.tries = 0; this.bentAt = now; return; }
    if (now - this.bentAt < (this.bend && speed > 0.4 ? 750 : 340)) return;
    if (speed > 0.4) { if (this.bend) { this.side = Math.sign(this.bend); this.bend = 0; this.bentAt = now; } this.tries = 0; return; }
    const f = this.feet;
    this.bentAt = now;
    if (this.engaged || this.tries >= 4 || (!this.bend && this.world.wall(f.x, f.z, f.x + go.x * 0.9, f.z + go.z * 0.9, y))) { this.bend = 0; return; }
    this.bend = this.side * [0.8, 1.45, -0.8, -1.45][this.tries++];
  }

  /** Moves at once with the visitor's wish and leans back to where the server has the body. Returns the eye height. */
  private inhabit(dt: number, go: { x: number; z: number; run: boolean }): number {
    const s = this.self ? this.world.truth(this.self) : null, now = performance.now(), f = this.feet, can = this.able, up = this.climb();
    if (!s) return 1.58;
    this.posture = s.posture;
    this.trail.push({ t: now, x: s.x, y: s.y, z: s.z });
    while (this.trail.length > 2 && now - this.trail[0].t > 260) this.trail.shift();
    const a = this.trail[0], span = (now - a.t) / 1000, heard = s.heard, fresh = heard && s.now! - heard.t < 900, mx = heard ? (fresh ? heard.vx : 0) : span > 0.08 ? (s.x - a.x) / span : 0, mz = heard ? (fresh ? heard.vz : 0) : span > 0.08 ? (s.z - a.z) / span : 0, my = heard ? (fresh ? heard.vy : 0) : span > 0.08 ? (s.y - a.y) / span : 0;
    const key = `${Math.round(go.x * 4)},${Math.round(go.z * 4)},${go.run}`;
    if (key !== this.lastGo) { this.lastGo = key; this.intentAt = now; }
    const moving = go.x !== 0 || go.z !== 0, afoot = s.posture === 'stand' || s.posture === 'swim' || s.posture === 'crouch', swim = s.posture === 'swim';
    const off = Math.hypot(s.x - f.x, s.z - f.z), low = this.world.ground(s.x, s.z, s.y + 0.4), under = Math.max(low ?? s.y, can.water || (low ?? 0) < -0.55 ? this.world.tide() : -99);
    // The server counts as flying whoever is this far above what is under them.
    const high = this.aloft = can.fly && !swim && s.y - under > 0.3;
    this.skirt(moving && afoot && !swim && !high && !can.through, Math.hypot(mx, mz), go, s.y, now);
    // Whoever is fast is rightly further ahead of the last word from the server.
    if (!this.settled || off > Math.max(4, (1.2 + (heard ? this.ahead.round / 1000 : 0)) * can.speed * (high ? GLIDE : 1) * RUN)) {
      f.set(s.x, s.y, s.z);
      this.ahead.reset();
      this.settled = true;
      if (!this.facing) { this.facing = true; this.yaw = this.outlook(s.x, s.y, s.z); }
    }
    else {
      const px = f.x, pz = f.z;
      // The first quarter second belongs to the wish, after that the measured movement knows about walls and slopes.
      const known = Math.min(1, Math.max(0, (now - this.intentAt - 260) / 240)), v = (swim ? SWIM : (go.run ? RUN : WALK) * (high ? GLIDE : 1)) * can.speed;
      if (heard && afoot) {
        const top = (x: number, z: number): boolean => { const r = high ? this.world.roof(x, z) : null; return r !== null && s.y >= r - 0.05; };
        this.ahead.step(f, dt, s.now!, moving ? go : { x: 0, z: 0 }, `${swim} ${go.run} ${high} ${can.speed}`, v, heard, (x, z) => can.through || top(x, z) || !this.world.wall(f.x, f.z, x, z, s.y));
      } else this.ahead.reset();
      if (moving && afoot && !heard) {
        const vx = go.x * v * (1 - known) + mx * known, vz = go.z * v * (1 - known) + mz * known;
        const x = f.x + vx * dt, z = f.z + vz * dt;
        const top = high ? this.world.roof(x, z) : null;
        if (can.through || (top !== null && s.y >= top - 0.05) || !this.world.wall(f.x, f.z, x, z, s.y)) { f.x = x; f.z = z; }
      }
      const k = 1 - Math.exp(-dt * (moving && afoot ? 1.2 + 3 * known : Math.hypot(mx, mz) > 0.3 && now - this.intentAt > 400 ? 9 : 3.2));
      // A steady walk is ahead of the server by its delay. That lead is right and is not pulled back.
      const ahead = moving && afoot ? 0.14 : 0;
      if (!heard || !afoot) { f.x += (s.x + mx * ahead - f.x) * k; f.z += (s.z + mz * ahead - f.z) * k; }
      if (up !== this.risen) { this.risen = up; this.riseAt = now; }
      if (high || up > 0) {
        // Up and down go the same way: the wish first, then what the server measured, and always a little pull towards it.
        const sure = Math.min(1, Math.max(0, (now - this.riseAt - 260) / 240)), vy = up ? up * CLIMB * clamp(can.speed, 1, 8) * (1 - sure) + my * sure : 0;
        f.y += vy * dt;
        f.y += (s.y + (up ? my * 0.14 : 0) - f.y) * (1 - Math.exp(-dt * (up ? 1.2 + 3 * sure : now - this.riseAt > 400 ? 9 : 3.2)));
      } else {
        const h = afoot && !swim ? this.world.ground(f.x, f.z, s.y + 1.2) : null, y = h !== null && Math.abs(h - s.y) < 0.8 ? h : s.y;
        f.y += (y - f.y) * (1 - Math.exp(-dt * 12));
      }
      const went = Math.hypot(f.x - px, f.z - pz);
      if (!swim && afoot && !high && went / Math.max(dt, 1e-3) > 0.35) {
        const before = Math.floor(this.stride);
        // Longer legs and faster feet take longer steps, not a rattle of short ones.
        this.stride += went / ((go.run ? 1.15 : 0.74) * Math.max(1, s.height / 1.75, can.speed / 1.8));
        if (Math.floor(this.stride) !== before) this.onStep(f.x, f.y, f.z, go.run);
      }
      const beat = Math.floor(this.sway / Math.PI);
      this.sway += dt * (swim && moving ? 2.4 : 1);
      if (swim && moving && Math.floor(this.sway / Math.PI) !== beat) this.onStroke(f.x, f.y, f.z);
    }
    const lean = reducedMotion() ? 0 : s.posture === 'lie' || s.posture === 'collapsed' ? 0.2 : swim && this.bob ? Math.sin(this.sway) * 0.025 : 0;
    this.roll += (lean - this.roll) * (1 - Math.exp(-dt * 3));
    return s.height * EYES[s.posture] + (swim ? 0.06 : 0);
  }

  /** What the shown body does, for checking the prediction against the server. */
  get shown(): { x: number; y: number; z: number } { return { x: this.feet.x, y: this.feet.y, z: this.feet.z }; }
}

export function typing(t: EventTarget | null): boolean {
  return t instanceof HTMLElement && (t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
}
