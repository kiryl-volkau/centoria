import { Bone } from '@babylonjs/core/Bones/bone.js';
import { Skeleton } from '@babylonjs/core/Bones/skeleton.js';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo.js';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import type { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { Anim, PersonView, Posture } from '../../../shared/scene.ts';
import { beyond } from '../../../shared/beyond.ts';
import { moveOf, type MoveLook, type Semblance, type Way } from '../../../shared/semblance.ts';
import type { Id, Vec3 } from '../../../shared/units.ts';
import { fcopy, fmatrix, fmove, fmul, frame, frotX, frotY, frotZ, fset, type Frame } from '../gfx/frame.ts';
import { clamp, detail, hex, lerp, pack, shape, smooth, type P3 } from '../gfx/geo.ts';
import { env, type Materials } from '../gfx/materials.ts';
import { bowDepth } from '../gfx/models.ts';
import type { Sky } from '../gfx/sky.ts';
import type { HoldInfo, Things } from '../gfx/things.ts';
import { samplePerson, wrap, type PersonState, type Sample } from '../state/world.ts';
import { suitOf, type Suit } from './armour.ts';
import { B, BONES, buildBody, cradled, dimsOf, restOf, type Dims } from './body.ts';
import { dressUp, Guise, together, type Doing, type Dressed } from './guise.ts';
import { paintMesh } from './hide.ts';
import { buildOther, type OtherRig } from './nonhuman.ts';
import { COUGHS, fitOf, hash, makePose, P, POSE, runs, spellOf, strideOf, type Carry, type Ctx, type Pose } from './pose.ts';
import { solve, type Face } from './solve.ts';
import { personPlan, Turning, type Turned } from './turning.ts';
import { rehearse } from './warm.ts';

/** Above this many simulated seconds per second, bodies glide between places instead of racing. */
const FAST = 8;
/** Above this pace nobody can be followed step by step, so what is shown is a time lapse of where people are. */
const LAPSE = 60;
/** Real seconds that somebody is seen in one place before the lapse moves them on. */
const REST = 0.45;
/** Metres beyond which a body fades from one place to the other instead of going there. */
const FAR = 25;
/** The same for a correction at a pace that can be followed. */
const NEAR = 3;
const WALKS = new Set<Anim>(['walk', 'run', 'limp', 'carry_walk']);
/** Eyes stay on the hands during these, apart from short glances. */
/** Strokes begin at once: a slow blend would swallow the wind-up. */
const STROKES = new Set<Anim>(['swing', 'thrust', 'shoot', 'cut_high', 'cut_low', 'cut_side', 'cut_rise', 'turn_cut', 'lunge', 'parry', 'shield_push', 'step_back', 'feint']);
const FIGHT = new Set<Anim>([...STROKES, 'guard', 'brandish', 'high_guard', 'low_guard', 'salute', 'accolade']);
/** Things whose place in the hand is eased from one use to the next. */
const ARMS = new Set<HoldInfo['model']>(['sword', 'spear', 'club', 'bow', 'arrow', 'shield']);
const INTENT = new Set<Anim>(['type', 'read', 'write', 'plant', 'harvest', 'saw', 'chop', 'hammer', 'bind', 'weave', 'cook', 'dig', 'hoe', 'pour', 'wash', 'knead', 'sweep', 'eat', 'toss', 'fish', 'sit_play']);
const INWARD = new Set<Anim>(['sleep', 'swim', 'cry', 'mourn', 'kneel', 'look_around', 'stretch', 'fall']);
const AT_TABLE = new Set<Anim>(['eat', 'drink', 'write', 'saw', 'hammer', 'bind', 'cook', 'knead', 'pour', 'weave', 'wash', 'sit_play', 'plant']);
const LOOSE = new Set<Anim>(['embrace', 'dance']);
const DOWN = new Set<Posture>(['lie', 'collapsed', 'dead', 'carried']);
/** While they do these, their arms are free to be held in another way. */
const EASY = new Set<Anim>(['idle', 'walk', 'run', 'limp', 'look_around', 'listen', 'talk', 'shiver']);

/** How far the feet of a cradled child point away from the bearer. */
const ALONG = 0.36;
/** Carried by a handle or rim, below the hand. */
const HANGS = new Set<HoldInfo['model']>(['bucket', 'basket', 'egg_basket', 'lantern', 'pot']);

type Mood = { lid: number; brow: number; tilt: number; lips: number; open: number };
const MOODS: Record<PersonView['expression'], Mood> = {
  neutral: { lid: 0.94, brow: 0, tilt: 0.05, lips: 0.30, open: 0 },
  smile: { lid: 0.84, brow: 0.35, tilt: 0.15, lips: 1.25, open: 0 },
  sad: { lid: 0.72, brow: 0.1, tilt: 0.9, lips: -0.75, open: 0 },
  pain: { lid: 0.42, brow: -0.5, tilt: 0.75, lips: -0.9, open: 0.16 },
  surprise: { lid: 1.14, brow: 1.1, tilt: 0.2, lips: 0.1, open: 0.42 },
  angry: { lid: 0.74, brow: -0.75, tilt: -0.95, lips: -0.7, open: 0 },
  tired: { lid: 0.54, brow: -0.05, tilt: 0.4, lips: -0.1, open: 0 },
  focused: { lid: 0.80, brow: -0.4, tilt: -0.25, lips: 0.05, open: 0 },
};

/** One move of the time lapse: from one place to another within a few tenths of a second. */
interface Leg { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; yaw: number; t: number; time: number; cut: boolean; there: boolean }

/** How far a change of body has gone, from 0 to 1, and the body that is left by it. */
interface Change { t: number; ms: number; wait: number; old: Actor; how: string; body: Turning | null; none: boolean }

interface Actor {
  /** Stands for the helmet and the armour the body was built with. */
  wears: number;
  leg: Leg | null;
  /** Real seconds before the lapse may move this body again. */
  stay: number;
  /** 1 in full view, less while somebody fades from one place to another. */
  fade: number;
  /** The place asked for in the last frame, and what is still left of a correction to it. */
  sx: number; sy: number; sz: number;
  offX: number; offY: number; offZ: number; offYaw: number; offT: number; offTime: number;
  ctx: Ctx | null;
  carrier: Actor | null;
  child: Actor | null;
  mate: Actor | null;
  voice: number; turn: number; shyIn: number;
  sway: number;
  id: Id;
  state: PersonState;
  key: string;
  /** How pale the skin was coloured, in halves. */
  pale: number;
  dims: Dims | null;
  rest: P3[];
  other: OtherRig | null;
  mesh: Mesh;
  hull: Mesh;
  bones: Bone[];
  skeleton: Skeleton;
  frames: Frame[];
  world: Frame;
  scale: number;
  /** Where the feet are shown. */
  x: number; y: number; z: number; yaw: number;
  born: boolean;
  pose: Pose; from: Pose; goal: Pose;
  blend: number; blendTime: number;
  anim: Anim; posture: Posture; dwell: number;
  t: number; since: number; phase: number; speed: number;
  face: Face; mood: Mood;
  blink: number; talkFrom: number; talkUntil: number;
  lookYaw: number; lookPitch: number; wantYaw: number; wantPitch: number; lookIn: number;
  swing: number; swingV: number;
  /** How far the fingers of each hand are closed. */
  grip: [left: number, right: number];
  /** Only the arms are drawn, for the one who looks out of this body. */
  arms: boolean;
  near: { seat: ReturnType<Things['seat']>; board: ReturnType<Things['board']>; keys: Vec3 | null; table: number | null; bed: ReturnType<Things['bed']>; in: number; /** How often it was looked for since something changed. */ looks: number };
  /** Where the arms were drawn last, and where they were when the present animation began. */
  grips: Map<Id, { now: Frame; from: Frame; eased: boolean }>;
  /** When a stroke was last seen. After one nobody falls back into an idle watch at once. */
  struck: number;
  tick: number;
  seen: boolean;
  /** What an ability makes of the body: how it is held, joints and movements of its own. */
  guise: Guise | null; gauze: Mesh | null; skins: { mat: StandardMaterial; own: Float32Array }[];
  /** Which semblances it was built from, and how long the change into it has gone on, in real seconds. */
  worn: string; change: Change | null; gone: number;
  /** A movement of its own that goes on, and one of somebody else that this body is part of. */
  doing: Doing & { t: number } | null; part: { by: Actor; doing: Doing; place: [number, number, number]; facing: number } | null;
  /** Posed at least once. */
  posed: boolean;
  /** Nothing left to move while time stands still. */
  still: boolean;
}

export interface PeopleFrame {
  dt: number; now: number; rate: number; running: boolean; eye: Vector3; tide: number;
  /** The visitor's own body is not drawn in first person. */
  self: Id | null;
  /** Where the eyes of whoever steers have their feet, ahead of what the server has told. */
  feet?: { x: number; y: number; z: number; yaw: number };
}

export class People {
  /** One footfall, for sound. */
  onStep: (x: number, y: number, z: number, run: boolean) => void = () => {};
  /** Distance within which outlines are drawn. */
  inkReach = 60;
  private actors = new Map<Id, Actor>();
  /** Semblances that are made and not yet put on. */ private sewn = new Map<Id, { key: string; made: Dressed }>();
  private scene: Scene;
  private mats: Materials;
  private sky: Sky;
  private things: Things;
  private ground: (x: number, z: number) => number | null;
  private s: Sample = { x: 0, y: 0, z: 0, yaw: 0, moving: false };
  private s2: Sample = { x: 0, y: 0, z: 0, yaw: 0, moving: false };
  private f1: Frame = frame();
  private f2: Frame = frame();
  /** Whether a straight line at chest height goes through a wall. */
  wall: (x0: number, z0: number, x1: number, z1: number, y: number) => boolean = () => false;
  /** How a key of a semblance looks, or null as long as it is not known. */
  semblance: (key: string) => Semblance | null = () => null;
  /** Somebody turns into something else, or back, for whoever shows what is seen of it. */
  onChange: (id: Id, sem: Semblance, back: boolean) => void = () => {};
  /** How many are changing now. One frame moves only a few of them, and makes ready only one. */
  private turns = 0; private turned = 0; private begun = false;
  private beat = 0;
  /** Simulated seconds since the last frame. */
  private passed = 0;
  private last = 0;
  private look = { yaw: 0, pitch: 0, torso: 0 };

  constructor(scene: Scene, mats: Materials, sky: Sky, things: Things, ground: (x: number, z: number) => number | null) {
    this.scene = scene;
    this.mats = mats;
    this.sky = sky;
    this.things = things;
    this.ground = ground;
    rehearse(scene, mats);
  }

  get count(): number { return this.actors.size; }
  get drawn(): number { let n = 0; for (const a of this.actors.values()) if (a.seen) n++; return n; }

  clear(): void { for (const id of [...this.actors.keys()]) this.remove(id); }
  remove(id: Id): void {
    const a = this.actors.get(id);
    if (!a) return;
    this.actors.delete(id);
    for (const o of this.actors.values()) { if (o.carrier === a) o.carrier = null; if (o.child === a) o.child = null; if (o.mate === a) o.mate = null; }
    this.discard(a);
  }
  private discard(a: Actor): void {
    if (a.change) this.settle(a);
    this.sky.forget(a.mesh);
    a.hull.dispose(); a.gauze?.dispose();
    a.mesh.dispose();
    a.skeleton.dispose();
    for (const k of a.skins) k.mat.dispose();
  }
  /** What an ability makes of them now, put together from all of it. Nothing known or nothing usable leaves the plain body. */
  private guised(v: PersonView): { sem: Semblance; key: string } | null {
    if (!v.guise?.length) return null; const list: Semblance[] = [], names: string[] = [];
    for (const k of v.guise) { const s = this.semblance(k); if (s) { list.push(s); names.push(k); } }
    return list.length ? { sem: together(list), key: names.join(' ') } : null;
  }
  /** Tells how somebody looks now, for portraits and for whoever shows what is around them. */
  wearing(id: Id): Semblance | null { return this.actors.get(id)?.guise?.sem ?? null; }
  /** Where a joint of somebody is, in the world. */
  joint(id: Id, name: string, out: Frame): boolean {
    const a = this.actors.get(id); if (!a?.posed || !a.seen) return false; const own = a.guise?.dressed.extras.findIndex((x) => x.name === name) ?? -1, i = own >= 0 ? BONES + own : a.dims ? (B[name as keyof typeof B] ?? B.chest) : Math.min(a.frames.length - 1, name === 'head' ? 1 : 0);
    fcopy(this.f1, a.frames[i]!); if (a.dims && name === 'head') fmove(this.f1, 0, a.dims.head * 0.45, 0); this.toWorld(a, this.f1, out); return true;
  }

  /** What the things somebody wears look like on the body. */
  private suit(v: PersonView): Suit {
    const out: Suit = {};
    if (!v.nonhuman) for (const id of v.held) { const t = this.things.view(id), slot = t?.heldBy?.person === v.id ? t.heldBy.slot : null; if (t && (slot === 'head' || slot === 'body')) Object.assign(out, suitOf(t)); }
    return out;
  }

  /** A body that is light itself, with only a breath of the sun and the shade on it. */
  private light = new Map<string, StandardMaterial>();
  private shining(tone: string): StandardMaterial { let m = this.light.get(tone); if (!m) { const c = hex(tone); m = new StandardMaterial('shining ' + tone, this.scene); m.emissiveColor = new Color3(0.42 + c[0] * 0.5, 0.40 + c[1] * 0.5, 0.36 + c[2] * 0.5); m.diffuseColor = new Color3(0.3, 0.29, 0.26); m.specularColor = Color3.Black(); this.light.set(tone, m); } return m; }

  upsert(p: PersonState): void {
    const v = p.view;
    const old = this.actors.get(v.id);
    const suit = this.suit(v), as = v.divine ? null : this.guised(v), key = JSON.stringify([v.look, v.stage, suit, v.nonhuman ?? '', v.form ?? 0, v.nonhuman ? Math.round(v.height * 40) : 0, v.divine?.light ?? 0, as?.key ?? 0]), tall = old?.guise?.dressed.tall ?? 1;
    const pale = v.shade ? 1 : Math.round((v.signs.pale ?? 0) * 2) / 2;
    if (old && old.key === key && (!old.dims || Math.abs(v.height * tall / old.dims.H - 1) < 0.05)) {
      old.state = p;
      if (old.dims && old.pale !== pale && !old.guise) { old.pale = pale; pack(old.mesh, VertexBuffer.ColorKind, buildBody(v.look, v.stage, old.dims, pale, suit).data.colors!, 4, 255); }
      old.scale = old.dims ? v.height * tall / old.dims.H : 1;
      old.near.in = 0;
      old.still = false;
      return;
    }
    // Another semblance is made in one frame and put on in the next.
    const sewn = this.sewn.get(v.id); let made: Dressed | null = as && sewn?.key === key ? sewn.made : null; this.sewn.delete(v.id);
    if (as && !made) try { made = dressUp(v, as.sem, suit, pale); if (old?.posed && old.seen && old.worn !== (v.guise?.join(' ') ?? '')) { old.state = p; old.still = false; this.sewn.set(v.id, { key, made }); return; } } catch (e) { console.warn('A semblance could not be built.', as.key, e); }
    const other = made ? made.other : v.nonhuman ? buildOther(v) : null;
    const dims = made ? made.dims : other ? null : dimsOf(v.look, v.height);
    const rest = made ? made.rest : other ? other.rest : restOf(dims as Dims);
    const data: VertexData = made ? made.data : other ? other.data : buildBody(v.look, v.stage, dims as Dims, pale, suit).data;
    const H = other ? other.H : (dims as Dims).H;
    // Hair, belt and boots of a figure of light are nearly light themselves.
    if (v.divine && data.colors) { const c = hex(v.divine.light), l = data.colors as Float32Array; for (let i = 0; i < l.length; i += 4) for (let k = 0; k < 3; k++) l[i + k] = l[i + k]! * 0.16 + (0.5 + c[k]! * 0.5) * 0.84; }
    const mesh = new Mesh(`person ${v.id}`, this.scene);
    shape(mesh, data);
    const skins = made ? [this.mats.hide(), ...(made.gauze ? [this.mats.hide(true)] : [])] : [];
    if (made) paintMesh(mesh, made.hide);
    mesh.material = skins[0]?.mat ?? (v.divine ? this.shining(v.divine.light) : this.mats.skin);
    mesh.hasVertexAlpha = false;
    mesh.receiveShadows = true;
    mesh.numBoneInfluencers = 4;
    const skeleton = new Skeleton(`bones ${v.id}`, v.id, this.scene);
    const bones = rest.map((q, i) => new Bone(`b${i}`, skeleton, null, Matrix.Translation(q[0], q[1], q[2])));
    mesh.skeleton = skeleton;
    const hull = new Mesh(`outline ${v.id}`, this.scene);
    shape(hull, data);
    hull.material = this.mats.outline;
    hull.hasVertexAlpha = false;
    hull.numBoneInfluencers = 4;
    hull.skeleton = skeleton;
    hull.parent = mesh;
    let gauze: Mesh | null = null; if (made?.gauze) { gauze = new Mesh(`gauze ${v.id}`, this.scene); shape(gauze, made.gauze.data); paintMesh(gauze, made.gauze.hide); gauze.material = skins[1]!.mat; gauze.hasVertexAlpha = false; gauze.numBoneInfluencers = 4; gauze.skeleton = skeleton; gauze.parent = mesh; }
    // Bones move the body far from its rest box, for example when it lies down.
    for (const m of gauze ? [mesh, hull, gauze] : [mesh, hull]) {
      m.setBoundingInfo(new BoundingInfo(new Vector3(-H, -H * 0.6, -H), new Vector3(H, H * (made ? 1.9 : 1.35), H)));
      m.isPickable = false;
    }
    this.sky.casts(mesh, true);
    const a: Actor = {
      wears: (suit.head?.length ?? 0) + (suit.body?.length ?? 0) * 16, leg: old?.leg ?? null, stay: 0, fade: old?.fade ?? 1, sx: old?.sx ?? 0, sy: old?.sy ?? 0, sz: old?.sz ?? 0, offX: 0, offY: 0, offZ: 0, offYaw: 0, offT: 1, offTime: 0.25,
      ctx: null, carrier: null, child: null, mate: null, voice: 0, turn: 0, shyIn: 0, sway: 0,
      id: v.id, state: p, key, pale, dims, rest, other, mesh, hull, bones, skeleton,
      frames: rest.map(() => frame()), world: frame(), scale: dims ? v.height * (made?.tall ?? 1) / dims.H : 1,
      guise: made ? new Guise(made) : null, gauze, skins, worn: v.guise?.join(' ') ?? '', change: null, gone: !old && v.posture === 'dead' ? 1 : 0, doing: old?.doing ?? null, part: null,
      x: old?.x ?? 0, y: old?.y ?? 0, z: old?.z ?? 0, yaw: old?.yaw ?? 0, born: old?.born ?? false,
      pose: old?.pose ?? new Float64Array(POSE), from: old?.from ?? new Float64Array(POSE), goal: new Float64Array(POSE),
      blend: 1, blendTime: 0.25, anim: v.anim, posture: v.posture, dwell: 0,
      t: old?.t ?? (v.look.seed % 100) * 0.73, since: old?.since ?? 5, phase: old?.phase ?? (v.look.seed % 10) / 10, speed: 0,
      face: { lidL: 1, lidR: 1, gazeX: 0, gazeY: 0, browY: 0, browTilt: 0, lips: 0.3, open: 0, wide: 1 }, mood: { ...MOODS[v.expression] },
      blink: 2, talkFrom: old?.talkFrom ?? 0, talkUntil: old?.talkUntil ?? 0,
      lookYaw: 0, lookPitch: 0, wantYaw: 0, wantPitch: 0, lookIn: 0, swing: 0, swingV: 0, grip: [0, 0], arms: false,
      near: { seat: null, board: null, keys: null, table: null, bed: null, in: 0, looks: 0 }, grips: new Map(), struck: -99, tick: Math.floor(v.look.seed) % 4, seen: true, posed: false, still: false,
    };
    // A change is seen to happen: the old body fades while the new one comes, unless it was only not known yet.
    if (old?.posed && old.seen && old.worn !== a.worn && (a.guise || old.guise)) this.turn(old, a); else if (old) this.discard(old);
    this.actors.set(v.id, a);
  }
  /** From here on the old body goes over into the new one, see turning.ts. */
  private turn(old: Actor, a: Actor): void {
    // Turned round in the middle of a change: it goes back from the body that is nearer.
    if (old.change) { const q = old.change; if (q.t < 0.5) { const was = q.old; q.old = old; old.change = null; for (const m of q.body?.meshes ?? []) this.sky.forget(m); q.body?.dispose(); was.pose = was.pose.slice(); this.discard(old); old = was; } else this.settle(old); }
    const sem = (a.guise ?? old.guise)!.sem, how = sem.change?.how ?? 'grows', nobody = (x: Actor): boolean => x.guise?.sem.body?.as === 'none';
    a.change = { t: 0, ms: clamp(sem.change?.ms ?? 1800, 300, 8000) / 1000, wait: 0, old, how, body: null, none: nobody(old) || nobody(a) }; old.pose = old.pose.slice(); old.from = old.from.slice(); old.hull.setEnabled(false);
    const own = this.mean(a.guise ? a.mesh : old.mesh), tone = hex(sem.change?.tone && /^#[0-9a-f]{6}$/i.test(sem.change.tone) ? sem.change.tone : how === 'fire' ? '#ff7a2a' : how === 'light' ? '#fff0c0' : how === 'shadow' ? '#1c1428' : how === 'mist' ? '#b8c4cc' : how === 'swarm' ? '#3a3020' : how === 'tears' ? '#8a2a24' : own);
    const from = a.guise ? a : old; for (const k of from.skins) { k.own[4] = tone[0]; k.own[5] = tone[1]; k.own[6] = tone[2]; k.own[7] = how === 'fire' || how === 'light' ? 1 : how === 'tears' ? 0.35 : 0.1; k.own[1] = how === 'fire' || how === 'light' ? from.dims?.H ?? from.other?.H ?? 1 : 0; k.own[0] = 0; k.own[3] = 0; }
    this.onChange(a.id, sem, !a.guise);
  }
  /** What colour a body has on the whole, so that the edge of a growing coat is a coat too. */
  private mean(m: Mesh): string { const c = m.getVerticesData(VertexBuffer.ColorKind) ?? [], s = [0, 0, 0]; for (let i = 0; i < c.length; i += 4) for (let k = 0; k < 3; k++) s[k] = s[k]! + c[i + k]!; return '#' + s.map((x) => Math.round(clamp((x / Math.max(1, c.length / 4)) * 0.8, 0, 1) * 255).toString(16).padStart(2, '0')).join(''); }
  private settle(a: Actor): void { const q = a.change; if (!q) return; a.change = null; for (const m of q.body?.meshes ?? []) this.sky.forget(m); q.body?.dispose(); this.discard(q.old); for (const k of a.skins) k.own[0] = k.own[2] = 0; }
  private turnedOf(a: Actor): Turned | null { const plan = a.dims ? personPlan(a.dims, a.rest, a.guise?.dressed.extras ?? []) : a.other?.plan; return plan ? { mesh: a.mesh, bones: a.bones, rest: a.rest, plan, scale: a.scale, skin: a.mesh.material!, own: a.skins[0]?.own ?? null, ink: a.guise?.sem.body?.as !== 'shade' && a.guise?.sem.form?.kind !== 'smoke' } : null; }
  /** One frame of a change. Tells whether the new body is drawn as it is, and how much of it. */
  private change(a: Actor, f: PeopleFrame, on: boolean, dist: number): { shown: boolean; much: number } {
    const q = a.change!, o = q.old; this.turned++;
    // The body that is left goes on breathing and walking, for as long as anything of it is seen.
    const follow = (): void => { o.x = a.x; o.y = a.y; o.z = a.z; o.yaw = a.yaw; o.t = a.t; o.since += f.dt; o.phase = a.phase; o.speed = a.speed; o.blend = Math.min(1, o.blend + f.dt / o.blendTime); this.animate(o, f.dt, dist); };
    const alone = (m: number): void => { if (o.mesh.isEnabled(false) !== (on && m > 0.02)) o.mesh.setEnabled(on && m > 0.02); o.mesh.visibility = a.fade * m; o.mesh.position.set(a.x, a.y, a.z); o.mesh.rotation.y = a.yaw; o.mesh.scaling.setAll(o.scale); if (o.gauze) { o.gauze.setEnabled(on && m > 0.02); o.gauze.visibility = a.fade * m; } };
    // Whoever turns into nobody, or a body whose parts are not known, only fades.
    if (q.none) { q.t += f.dt / q.ms; follow(); alone(1 - smooth(0.05, 0.75, q.t)); if (q.t >= 1) this.settle(a); return { shown: true, much: smooth(0.25, 0.95, q.t) }; }
    if (!q.body) {
      const from = this.turnedOf(o), to = this.turnedOf(a); if (!from || !to) { q.none = true; return { shown: false, much: 0 }; }
      follow(); alone(1); if (this.begun || !a.posed) return { shown: false, much: 0 }; this.begun = true;
      q.body = new Turning(this.scene, from, to, { how: q.how, seed: a.state.view.look.seed % 7, outline: this.mats.outline, H: Math.max(o.other?.H ?? o.dims!.H * o.scale, a.other?.H ?? a.dims!.H * a.scale) }); for (const m of q.body.meshes) this.sky.casts(m, true);
    }
    if (!q.t && !q.body.ready && (q.wait += f.dt) < 3) { follow(); alone(1); return { shown: false, much: 0 }; }
    // When time runs fast there is less of it to look at.
    q.t += f.dt / (f.rate > LAPSE ? Math.min(q.ms, 0.35) : f.rate > FAST ? Math.min(q.ms, 0.7) : q.ms); if (q.t >= 1) { this.settle(a); return { shown: true, much: 1 }; }
    o.mesh.setEnabled(false); if (o.gauze) { o.gauze.position.set(0, 0, 0); o.gauze.setEnabled(false); }
    if (!on) { q.body.hide(); return { shown: false, much: 0 }; }
    // Many at once, or one far off, are not moved in every frame.
    const every = Math.max(Math.ceil(this.turns / 4), dist > 70 ? 3 : dist > 32 ? 2 : 1); if (q.t < 0.03 || (a.tick + a.state.view.look.seed) % every < 1) { follow(); this.animate(a, 0, dist); q.body.update(q.t, a.t, o.scale, a.scale); }
    q.body.put(a.x, a.y, a.z, a.yaw, a.fade); return { shown: false, much: 0 };
  }

  /** Lips move for as long as the utterance lasts. */
  speak(id: Id, ms: number): void {
    const a = this.actors.get(id);
    if (!a) return;
    a.talkFrom = performance.now();
    a.talkUntil = a.talkFrom + ms;
    for (const o of this.actors.values()) o.lookIn = Math.min(o.lookIn, 0.04 + (o.tick % 5) * 0.05);
  }

  place(id: Id): { x: number; y: number; z: number; yaw: number; height: number } | null {
    const a = this.actors.get(id);
    return a?.born ? { x: a.x, y: a.y, z: a.z, yaw: a.yaw, height: a.dims ? a.dims.H * a.scale : a.guise ? a.other?.H ?? a.state.view.height : a.state.view.height } : null;
  }
  /** How somebody is drawn at this moment, for checking the picture against the world. */
  drawnAs(id: Id): { x: number; y: number; z: number; yaw: number; look: number; anim: Anim; speed: number; phase: number } | null {
    const a = this.actors.get(id); return a?.born ? { x: a.x, y: a.y, z: a.z, yaw: a.yaw, look: a.lookYaw, anim: a.anim, speed: a.speed, phase: a.phase } : null;
  }
  /** How many seconds from now somebody coughs next, for the ears. It is the clock of the body itself, also of one nobody looks at. */
  coughs(id: Id): number | null {
    const a = this.actors.get(id), v = a?.state.view, k = v?.signs.cough ?? 0;
    if (!a?.born || !v || !(k > 0.05)) return null;
    const u = fitOf(k, Math.floor(v.look.seed), a.t), next = COUGHS.find((x) => x > u);
    return next === undefined ? spellOf(k) - u + COUGHS[0]! : next - u;
  }
  /** World position of the head, for voices, labels and the following camera. */
  head(id: Id): Vec3 | null {
    const a = this.actors.get(id);
    if (!a || !a.posed) return null;
    fcopy(this.f1, a.frames[a.dims ? B.head : 0]);
    if (a.dims) fmove(this.f1, 0, a.dims.head * 0.45, 0); else fmove(this.f1, 0, (a.other?.H ?? 1) * 0.6, 0);
    this.toWorld(a, this.f1, this.f2);
    return [this.f2[9], this.f2[10], this.f2[11]];
  }
  private toWorld(a: Actor, local: Frame, out: Frame): Frame {
    local[9] *= a.scale; local[10] *= a.scale; local[11] *= a.scale;
    return fmul(out, a.world, local);
  }

  hold = (person: Id, slot: 'left' | 'right' | 'both' | 'back' | 'head' | 'body', info: HoldInfo, out: Frame): boolean => {
    const a = this.actors.get(person);
    if (!a || !a.posed || !a.dims) return false;
    const d = a.dims, f = this.f1, [w, h, t] = info.size, k = 1 / a.scale, c = a.ctx, tool = info.grip === 'handle';
    if (slot === 'head') { fcopy(f, a.frames[B.head]); fmove(f, 0, d.head * 0.55, 0); }
    else if (slot === 'body') { fcopy(f, a.frames[B.chest]); fmove(f, 0, -d.torso * 0.1, 0); }
    else if (slot === 'back' && ARMS.has(info.model)) this.sling(a, f, info, k);
    else if (slot === 'back') {
      fcopy(f, a.frames[B.chest]);
      fmove(f, 0, -d.torso * 0.02, d.H * 0.075 + (t / 2) * k);
      if (w > 0.6) frotZ(f, 1.15);
    } else if (info.model === 'shield') this.ward(a, c, f, slot === 'right', t * k);
    else if (info.model === 'bow') this.bow(a, c, f, info, slot === 'right');
    else if (tool && c && c.butt !== 0 && w > 0.3) {
      this.shaft(a, c, f, w * k);
    } else if (slot === 'both' && !tool) {
      const L = a.frames[B.handL], R = a.frames[B.handR];
      if (w > 1.2 && info.grip !== 'flat') {
        fcopy(f, a.frames[B.chest]);
        fmove(f, d.shoulderW * 0.88, d.shoulderY - a.rest[B.chest][1] + d.H * 0.028 + (h / 2) * k, -d.H * 0.05);
        frotY(f, Math.PI / 2);
      } else {
        fset(f, (L[9] + R[9]) / 2, (L[10] + R[10]) / 2, (L[11] + R[11]) / 2);
        if (info.model === 'ball') fmove(f, 0, (c?.fly ?? 0) + d.H * 0.012, -d.hand * 0.75);
        else fmove(f, 0, info.grip === 'flat' ? d.H * 0.03 : (h / 2) * k - d.H * 0.03, -(info.grip === 'flat' ? 0.02 : t / 2) * k - d.hand * 0.5);
        if (info.grip === 'flat') this.tilt(f, info);
        else if (c && c.tip > 0) { fmove(f, 0, h * 0.12 * k * c.tip, 0); frotX(f, -c.tip); }
      }
    } else {
      const left = slot === 'left';
      fcopy(f, a.frames[left ? B.handL : B.handR]);
      // The hollow of the fist.
      fmove(f, 0, -d.hand * 0.95, -d.hand * 0.30);
      if (tool && (ARMS.has(info.model) || FIGHT.has(a.anim)) && (w * k < d.H * 0.62 || info.model === 'sword' || (c && c.aim !== null))) {
        // Pointed where the stroke has it, or down in front so that the point clears the ground.
        const long = w * k > d.H * 0.62 && info.model !== 'sword', lead = (long ? 0.5 - 0.42 + (c?.slide ?? 0) : info.model === 'sword' ? 0.39 : c?.nock && c.dart && info.model === 'arrow' ? 0.49 : 0.35) * w * k, reach = lead + (w / 2) * k, use = c && c.aim !== null, r = use ? c.roll : 0;
        const down = -Math.asin(clamp((f[10] - d.H * 0.04) / reach, -0.2, 0.82)), p = use ? c.aim as number : a.doing ? lerp(down, 1.35, smooth(0.6, 0.92, f[10] / d.H) * a.doing.w) : down, b = use ? c.bear : (left ? -1 : 1) * 0.10, s = Math.sin(p), q = Math.cos(p), u = Math.sin(b), v = Math.cos(b);
        f[0] = u * q; f[1] = s; f[2] = -v * q; f[3] = -u * s; f[4] = q; f[5] = v * s; f[6] = v; f[7] = 0; f[8] = u;
        if (r !== 0) frotX(f, r);
        fmove(f, lead, 0, 0);
      } else if (tool && w * k > d.H * 0.52) {
        // A long shaft stands beside its bearer like a staff.
        fset(f, f[9] + (left ? -1 : 1) * d.H * 0.012, Math.max((w / 2) * k + d.H * (0.02 + Math.abs(Math.sin(a.phase * 6.2832)) * 0.03 * Math.min(1, a.speed)), f[10] - w * 0.2 * k), f[11]);
        frotX(f, -0.06); frotZ(f, Math.PI / 2); if (info.model === 'broom') { frotZ(f, Math.PI); }
      } else if (tool && c && c.aim !== null) {
        const s = Math.sin(c.aim), q = Math.cos(c.aim);
        f[0] = 0; f[1] = s; f[2] = -q; f[3] = 0; f[4] = q; f[5] = s; f[6] = 1; f[7] = 0; f[8] = 0;
        fmove(f, w * 0.36 * k, 0, 0);
      } else if (tool) {
        frotY(f, Math.PI / 2);
        if (info.model !== 'knife' && info.model !== 'ruler') frotX(f, Math.PI);
        fmove(f, w * 0.32 * k, 0, 0);
      } else {
        fset(f, f[9], f[10], f[11]);
        if (info.model === 'ball') fmove(f, 0, (c?.fly ?? 0) + (h / 2) * k, 0);
        else if (info.grip === 'flat') { this.tilt(f, info); fmove(f, (left ? 1 : -1) * w * 0.32 * k, 0, 0); if (c && c.tip > 0) { fmove(f, 0, d.H * 0.012, 0); frotX(f, c.tip); } }
        else if (info.model === 'doll') { frotZ(f, Math.PI / 2); fmove(f, w * 0.18 * k, 0, 0); }
        else if (info.model === 'hoop') { f[9] += (left ? -1 : 1) * d.H * 0.02; f[10] = Math.max((w / 2) * k, f[10] - (w / 2) * k); frotZ(f, Math.PI / 2 + (left ? 0.1 : -0.1)); }
        else if (info.model === 'fish') { frotZ(f, -Math.PI / 2); fmove(f, w * 0.42 * k, 0, 0); }
        else if (HANGS.has(info.model)) { fmove(f, 0, -(h / 2 - 0.015) * k, 0); if (c && c.tip > 0) { fmove(f, 0, h * 0.4 * k, -h * 0.3 * k); frotX(f, -c.tip); } }
        else if (w > 0.5) { frotY(f, Math.PI / 2); fmove(f, 0, -h * 0.1 * k, 0); }
        else fmove(f, 0, Math.min(0.06, h * 0.25) * k, -t * 0.3 * k);
      }
    }
    if (ARMS.has(info.model) || a.grips.has(info.id) || (tool && FIGHT.has(a.anim))) this.ease(a, info.id, f);
    this.toWorld(a, f, out);
    // What is held cannot turn pale on its own, so it shrinks into the hand while its bearer fades.
    if (a.fade < 1) for (let i = 0; i < 9; i++) out[i] *= Math.max(0.001, a.fade);
    return true;
  };
  /** Carries a weapon over from its last use as the body itself is carried over. */
  private ease(a: Actor, id: Id, f: Frame): void {
    let g = a.grips.get(id);
    if (!g) { g = { now: frame(), from: frame(), eased: false }; a.grips.set(id, g); }
    if (g.eased && a.blend < 1) {
      const o = g.from, e = smooth(0, 1, a.blend);
      for (let i = 0; i < 12; i++) f[i] = lerp(o[i], f[i], e);
      const l = Math.hypot(f[0], f[1], f[2]) || 1;
      f[0] /= l; f[1] /= l; f[2] /= l;
      const h = f[0] * f[3] + f[1] * f[4] + f[2] * f[5];
      f[3] -= f[0] * h; f[4] -= f[1] * h; f[5] -= f[2] * h;
      const n = Math.hypot(f[3], f[4], f[5]);
      if (n < 1e-3) { f[3] = -f[1]; f[4] = f[0]; f[5] = 0; } else { f[3] /= n; f[4] /= n; f[5] /= n; }
      f[6] = f[1] * f[5] - f[2] * f[4]; f[7] = f[2] * f[3] - f[0] * f[5]; f[8] = f[0] * f[4] - f[1] * f[3];
    }
    g.now.set(f);
  }
  /** Everything has its own place on a back, so that a sword, a bow, arrows and a shield go together. */
  private sling(a: Actor, f: Frame, info: HoldInfo, k: number): void {
    const d = a.dims as Dims, H = d.H, w = info.size[0] * k, t = info.size[2] * k, m = info.model;
    fcopy(f, a.frames[B.chest]);
    const back = H * 0.066 + d.build * H * 0.012;
    if (m === 'shield') { fmove(f, 0, -d.torso * 0.02, back + t * 0.5 + H * 0.035); frotY(f, Math.PI); return; }
    // Point down and across, hilt or feathers over the shoulder. A spear and a bow stand the other way up.
    const [x, y, z, turn] = m === 'sword' ? [0, w * 0.02, H * 0.008, -Math.PI / 2 - 0.50] : m === 'club' ? [0, 0, H * 0.02, -Math.PI / 2 - 0.45] : m === 'arrow' ? [H * 0.045, -H * 0.005, H * 0.030, -Math.PI / 2 + 0.22] : m === 'bow' ? [-H * 0.01, -H * 0.02, H * 0.018, Math.PI / 2 + 0.42] : [H * 0.02, H * 0.02, H * 0.014, Math.PI / 2 - 0.22];
    fmove(f, x, y, back + z); frotZ(f, turn);
  }
  /** A shield covers the forearm: beside the leg at rest, before the body when it is needed. */
  private ward(a: Actor, c: Ctx | null, f: Frame, right: boolean, t: number): void {
    const d = a.dims as Dims, e = a.frames[right ? B.foreR : B.foreL], h = a.frames[right ? B.handR : B.handL], u = clamp(c?.ward ?? 0, 0, 1), g = lerp(right ? -Math.PI / 2 : Math.PI / 2, right ? -0.12 : 0.12, u);
    fset(f, lerp(e[9], h[9], 0.66), lerp(e[10], h[10], 0.66), lerp(e[11], h[11], 0.66));
    frotY(f, g); frotX(f, lerp(0.06, -0.10, u));
    // Never so close that the fist comes through its face.
    let out = 0; for (let i = 0; i < 3; i++) out -= (h[9 + i]! - h[3 + i]! * d.hand * 1.05 - f[9 + i]!) * f[6 + i]!;
    fmove(f, 0, 0, -Math.max(d.H * 0.030, out + d.hand * 0.42) - t * 0.5);
  }
  /** The belly of a bow looks where the arrow goes. At rest it hangs level beside the leg with the string up. */
  private bow(a: Actor, c: Ctx | null, f: Frame, info: HoldInfo, right: boolean): void {
    const d = a.dims as Dims, k = 1 / a.scale, D = bowDepth(info.size) * k, fist = this.f2, up = c !== null && c.aim !== null;
    fcopy(fist, a.frames[right ? B.handR : B.handL]); fmove(fist, 0, -d.hand * 0.95, -d.hand * 0.30);
    const p = up ? c.aim as number : -Math.PI / 2 + 0.24, b = up ? c.bear : (right ? 1 : -1) * 0.06, s = Math.sin(p), q = Math.cos(p), u = Math.sin(b), v = Math.cos(b);
    f[3] = u * q; f[4] = s; f[5] = -v * q; f[0] = -u * s; f[1] = q; f[2] = v * s;
    f[6] = f[1] * f[5] - f[2] * f[4]; f[7] = f[2] * f[3] - f[0] * f[5]; f[8] = f[0] * f[4] - f[1] * f[3];
    if (up) frotY(f, (right ? -1 : 1) * 0.16);
    f[9] = fist[9]; f[10] = fist[10]; f[11] = fist[11];
    fmove(f, 0, -D / 2, 0);
    if (!up || !c?.nock) return;
    const o = a.frames[right ? B.handL : B.handR];
    fcopy(fist, o); fmove(fist, 0, -d.hand * 0.7, -d.hand * 0.2);
    info.pull = clamp(-((fist[9] - f[9]) * f[3] + (fist[10] - f[10]) * f[4] + (fist[11] - f[11]) * f[5]) - D / 2, 0, 0.62) * a.scale;
    info.nock = !c.dart;
  }
  /** Lays a tool along the line between both fists, working edge turned the way its use asks for. */
  private shaft(a: Actor, c: Ctx, f: Frame, w: number): void {
    const d = a.dims as Dims, p = this.f2, right = c.butt > 0;
    fcopy(p, a.frames[right ? B.handR : B.handL]); fmove(p, 0, -d.hand * 0.8, -d.hand * 0.2);
    const ux = p[9], uy = p[10], uz = p[11];
    fcopy(p, a.frames[right ? B.handL : B.handR]); fmove(p, 0, -d.hand * 0.8, -d.hand * 0.2);
    let x = p[9] - ux, y = p[10] - uy, z = p[11] - uz;
    const l = Math.hypot(x, y, z) || 1;
    x /= l; y /= l; z /= l;
    // Level direction across the shaft, then the way a stroke goes.
    let ax = -z, az = x;
    const m = Math.hypot(ax, az);
    if (m < 1e-3) { ax = 1; az = 0; } else { ax /= m; az /= m; }
    if (ax < 0 && c.edge !== 'edge') { ax = -ax; az = -az; }
    const sx = -y * az * -1, sy = z * ax - x * az, sz = -y * ax;
    let yx: number, yy: number, yz: number;
    if (c.edge === 'edge') { const s = sy > 0 && y < 0.7 ? -1 : 1; yx = sx * s; yy = sy * s; yz = sz * s; if (y > 0.7 && yz > 0) { yx = -yx; yy = -yy; yz = -yz; } }
    else { yx = ax; yy = 0; yz = az; }
    f[0] = x; f[1] = y; f[2] = z; f[3] = yx; f[4] = yy; f[5] = yz;
    f[6] = y * yz - z * yy; f[7] = z * yx - x * yz; f[8] = x * yy - y * yx;
    const mid = w / 2 - Math.min(d.H * 0.05, w * 0.12);
    f[9] = ux + x * mid; f[10] = uy + y * mid; f[11] = uz + z * mid;
  }
  /** Turns a page towards the holder's eyes. */
  private tilt(f: Frame, info: HoldInfo): void {
    if (info.model === 'bowl' || info.model === 'fish') return;
    if (info.model === 'sheet') frotX(f, -0.65); else frotX(f, 0.85);
  }

  pick(o: Vector3, d: Vector3, except: Id | null): { id: Id; t: number } | null {
    let best: { id: Id; t: number } | null = null;
    for (const a of this.actors.values()) {
      if (!a.born || a.id === except) continue;
      const H = a.state.view.height, flat = DOWN.has(a.posture);
      for (const k of flat ? [0.12] : [0.18, 0.5, 0.82]) {
        const x = a.x - o.x, y = a.y + H * k - o.y, z = a.z - o.z;
        const t = x * d.x + y * d.y + z * d.z;
        if (t < 0) continue;
        const off = Math.sqrt(Math.max(0, x * x + y * y + z * z - t * t));
        if (off < H * (flat ? 0.42 : 0.2) + t * 0.004 && (!best || t < best.t)) best = { id: a.id, t };
      }
    }
    return best;
  }

  update(f: PeopleFrame): void {
    this.passed = Math.max(0, f.now - this.last) / 1000;
    this.last = f.now;
    this.beat += f.running ? f.dt * Math.min(1, f.rate) : 0;
    for (const id of [...this.sewn.keys()]) { const a = this.actors.get(id); if (a) this.upsert(a.state); else this.sewn.delete(id); }
    // Things can arrive after whoever wears them.
    for (const a of [...this.actors.values()]) if (a.dims && a.state.view.held.length + a.wears > 0) { const s = this.suit(a.state.view), n = (s.head ? s.head.length : 0) + (s.body ? s.body.length * 16 : 0); if (n !== a.wears) this.upsert(a.state); }
    for (const a of this.actors.values()) { a.child = null; const w = a.state.view.with; a.mate = w ? this.actors.get(w) ?? null : null; }
    for (const a of this.actors.values()) {
      const by = a.state.view.carriedBy, c = by ? this.actors.get(by) ?? null : null;
      a.carrier = c && c !== a && c.dims && a.posture !== 'dead' ? c : null;
      if (a.carrier) a.carrier.child = a;
    }
    for (const a of this.actors.values()) a.part = null;
    for (const a of this.actors.values()) this.acts(a, f);
    this.turns = this.turned; this.turned = 0; this.begun = false;
    // Whoever is carried follows the arms, so the arms come first.
    for (const a of this.actors.values()) if (!a.carrier) this.step(a, f);
    for (const a of this.actors.values()) if (a.carrier) this.step(a, f);
  }

  /** Something only an ability can do. Only whoever does it carries it. The other one is moved from here, if both are grown. */
  private acts(a: Actor, f: PeopleFrame): void {
    const v = a.state.view, act = v.act, m: MoveLook | undefined = act && f.rate <= FAST ? moveOf(a.guise?.sem, act.move) : undefined;
    if (act && m) { const raw = (f.now - act.t) / Math.max(200, act.ms ?? m.ms), u = m.loop ? raw - Math.floor(raw) : clamp(raw, 0, 1), over = !m.loop && raw > 1.04; a.doing = { keys: m, u, w: over ? Math.max(0, (a.doing?.w ?? 0) - f.dt / 0.35) : Math.min(1, (a.doing?.t === act.t ? a.doing.w : 0) + f.dt / 0.22), t: act.t }; }
    else if (a.doing) { a.doing.w -= f.dt / 0.35; if (a.doing.w <= 0) a.doing = null; }
    const o = act?.with && a.doing && a.doing.keys.with ? this.actors.get(act.with) : undefined, w = a.doing?.keys.with;
    if (o && o !== a && w && o.dims && a.dims && o.dims.grown > 0.93 && a.dims.grown > 0.93 && o.state.view.stage !== 'child' && o.state.view.stage !== 'infant') o.part = { by: a, doing: { keys: { ms: a.doing!.keys.ms, keys: w.keys }, u: a.doing!.u, w: a.doing!.w }, place: w.place, facing: w.facing ?? 180 };
  }

  private step(a: Actor, f: PeopleFrame): void {
    const v = a.state.view, dt = f.dt;
    if (!f.running && a.still) { this.show(a, f); return; }
    a.still = false;
    // Whoever is steered by hand is drawn a little in the past, between places that are known.
    const hand = f.rate <= FAST && !v.riding && !a.carrier ? a.state.steered : undefined, held = hand?.held ?? v;
    const s = hand ? hand.draw(dt, a.yaw, this.s) : samplePerson(a.state, f.now, this.s);
    const fast = f.rate > FAST, lapse = f.rate > LAPSE && !v.riding && !a.carrier, own = v.isVisitor === true;
    if (lapse && s.moving && a.state.motion) this.ahead(s, a.state.motion.points, f.now + 400 * f.rate);
    // Until the lapse moves them on, people go on with what they were seen at.
    const waits = lapse && !a.leg && a.born && Math.hypot(s.x - a.x, s.z - a.z) > 1.2 && a.stay > 0, glides = a.leg !== null && !a.leg.cut;

    const motion = s.moving ? hand?.motion ?? a.state.motion : null, now_ = hand ? hand.at : f.now;
    let anim: Anim = motion ? motion.anim : (hand?.held ?? v).anim;
    if (motion?.moves) { let left = now_ - motion.points[0]!.t; for (const x of motion.moves) { anim = x.anim; if ((left -= x.ms) < 0) break; } }
    if (!motion && WALKS.has(anim)) anim = anim === 'carry_walk' ? 'carry' : 'idle';
    if (glides) anim = 'walk'; else if (waits || (a.leg && !a.leg.there)) anim = a.anim;
    const posture: Posture = glides ? 'stand' : waits || (a.leg && !a.leg.there) ? a.posture : a.carrier ? 'carried' : motion && !DOWN.has(held.posture) && held.posture !== 'swim' ? 'stand' : held.posture;
    a.dwell -= dt;
    if ((anim !== a.anim || posture !== a.posture) && (!fast || a.dwell <= 0 || lapse)) {
      a.from.set(a.pose);
      a.blend = a.posed ? 0 : 1;
      for (const g of a.grips.values()) { g.from.set(g.now); g.eased = true; }
      a.blendTime = STROKES.has(anim) ? 0.14 : anim === 'stagger' ? 0.12 : DOWN.has(posture) !== DOWN.has(a.posture) ? 0.7 : posture !== a.posture ? 0.55 : motion || a.speed > 0 ? 0.26 : 0.42;
      a.anim = anim;
      a.posture = posture;
      a.since = 0;
      a.dwell = 0.6;
      a.near.in = 0; a.near.looks = 0;
    }

    // Natural speed of the committed path, independent of the pace of the clock.
    if (glides) a.speed = 1.5;
    else if (hand) a.speed = motion ? hand.speed : 0;
    else if (motion) {
      const end = motion.points[motion.points.length - 1].t;
      if (f.now + 120 < end) {
        const q = samplePerson(a.state, f.now + 120, this.s2);
        a.speed = lerp(a.speed, clamp(Math.hypot(q.x - s.x, q.z - s.z) / 0.12, 0, 7), a.speed === 0 ? 1 : 0.25);
      } else if (a.speed === 0) a.speed = 1.2;
    } else a.speed = 0;

    this.locate(a, s, f);
    const px = a.x, pz = a.z, pyaw = a.yaw, from = a.leg;
    if (hand?.leapt) { hand.leapt = false; if (a.born && !a.leg) this.set(a, s, true, 0.36); }
    const feet = a.id === f.self && !v.riding && !a.carrier && a.posture === 'stand' ? f.feet : undefined;
    if (feet) { a.x = a.sx = feet.x; a.y = a.sy = feet.y; a.z = a.sz = feet.z; a.yaw = feet.yaw; a.born = true; a.leg = null; a.fade = 1; a.offT = 1; hand?.rests(); }
    else if (hand && motion && a.born && !a.leg) { hand.put(a, s, dt); a.sx = s.x; a.sy = s.y; a.sz = s.z; a.offT = 1; a.fade = 1; }
    else if (own && !hand) this.follow(a, s, dt, motion !== null);
    else { hand?.rests(); this.go(a, s, f, lapse, motion !== null); }
    a.turn = lerp(a.turn, dt > 0 && !motion && !fast && !a.leg ? wrap(a.yaw - pyaw) / dt : 0, 0.3);
    const moved = (from ?? a.leg)?.cut ? 0 : Math.min(4, Math.hypot(a.x - px, a.z - pz));

    const live = f.running ? dt * Math.min(1, f.rate) : 0;
    a.t += live;
    a.since += live;
    a.blend = Math.min(1, a.blend + dt / a.blendTime);
    const d = a.dims, run = a.anim === 'run' || (d !== null && runs(d, a.anim, a.speed));
    const stride = d ? strideOf(d, a.speed, a.anim, run) * a.scale * (a.guise?.step ?? 1) : a.other?.stride?.(a.speed) ?? Math.max(0.12, (a.other?.H ?? 1) * 0.6);
    // Backwards the same steps are taken the other way round.
    const back = hand?.backwards && motion ? -1 : 1; if (back < 0 && a.phase < 64) a.phase += 4096;
    const before = a.phase;
    a.phase += back * Math.min(moved / stride, dt * (a.other ? 4 : 2.8 + (d ? 1 - d.grown : 0) * 1.6));
    if (!fast && a.speed > 0.3 && !a.other && Math.floor(before * 2) !== Math.floor(a.phase * 2) && Math.hypot(a.x - f.eye.x, a.z - f.eye.z) < 26) this.onStep(a.x, a.y, a.z, run);

    fset(a.world, a.x, a.y, a.z);
    frotY(a.world, a.yaw);
    this.show(a, f);
    const dist = Math.hypot(a.x - f.eye.x, a.y - f.eye.y, a.z - f.eye.z);
    a.tick++;
    const every = dist < 32 ? 1 : dist < 70 ? 2 : 4;
    // The first pose is always made, so that nobody is ever seen in the rest position.
    if (!a.posed || (a.tick % every === 0 && (a.seen || v.held.length > 0)) || !f.running) {
      this.gaze(a, dt * every);
      this.animate(a, dt * every, dist);
      a.posed = true;
      a.still = !f.running && a.blend >= 1 && !a.leg && !a.change && !a.doing && !a.part && Math.hypot(s.x - a.x, s.y - a.y, s.z - a.z) < 0.004
        // The seat or the table may reach the page later than whoever sits there.
        && (a.posture !== 'sit' || a.near.looks > (a.near.seat ? 3 : 40));
    }
  }

  /** Close behind the committed place. This is how the visitor's own body goes, under a camera with an easing of its own. */
  private follow(a: Actor, s: Sample, dt: number, walks: boolean): void {
    if (!a.born || Math.hypot(s.x - a.x, s.z - a.z) > FAR) { a.x = s.x; a.y = s.y; a.z = s.z; a.yaw = s.yaw; a.born = true; return; }
    const k = 1 - Math.exp(-dt * (LOOSE.has(a.anim) ? 4.5 : 16));
    a.x += (s.x - a.x) * k; a.y += (s.y - a.y) * k; a.z += (s.z - a.z) * k;
    a.yaw += wrap(s.yaw - a.yaw) * (1 - Math.exp(-dt * (walks ? 11 : 6)));
  }

  /** The last committed place before the given time, for a pace at which a short walk is over before it is seen. */
  private ahead(s: Sample, points: { t: number; pos: Vec3; yaw: number }[], until: number): void {
    const e = points[points.length - 1];
    if (e.t > until) return;
    s.x = e.pos[0]; s.y = e.pos[1]; s.z = e.pos[2]; s.yaw = e.yaw; s.moving = false;
  }

  /** Puts everybody but the visitor where they are. A sudden other place is reached by a short easing, a far one by a fade. */
  private go(a: Actor, s: Sample, f: PeopleFrame, lapse: boolean, walks: boolean): void {
    const dt = f.dt, by = a.carrier;
    a.stay -= dt;
    if (!a.born) { a.born = true; a.offT = 1; a.x = a.sx = s.x; a.y = a.sy = s.y; a.z = a.sz = s.z; a.yaw = s.yaw; return; }
    const far = Math.hypot(s.x - a.x, s.z - a.z);
    if (by && (by.leg || by.fade < 1) && !a.leg && far < FAR * 3) {
      // In the arms of somebody who glides or fades, a child does so too.
      a.fade = by.fade; a.offT = 1;
      a.x = a.sx = s.x; a.y = a.sy = s.y; a.z = a.sz = s.z; a.yaw = s.yaw;
      return;
    }
    if (!a.leg && lapse && far > 1.2) {
      if (a.stay > 0) return;
      this.set(a, s, far > FAR || this.wall(a.x, a.z, s.x, s.z, a.y), clamp(0.3 + far * 0.024, 0.34, 0.85));
    } else if (!a.leg) {
      const sudden = Math.hypot(s.x - a.sx, s.z - a.sz) > 0.12 + Math.max(a.speed, 1.5) * 1.6 * this.passed || Math.abs(s.y - a.sy) > 0.22 + 3 * this.passed;
      // After a long frame a walker is simply further on their way.
      if ((sudden && far > NEAR || far > NEAR + a.speed * Math.max(f.rate * 0.1, this.passed)) && !lapse) this.set(a, s, true, 0.36);
      else if (sudden) {
        a.offX = a.x - s.x; a.offY = a.y - s.y; a.offZ = a.z - s.z; a.offYaw = by ? wrap(a.yaw - s.yaw) : 0;
        a.offT = 0; a.offTime = LOOSE.has(a.anim) ? 0.5 : clamp(0.2 + far * 0.06, 0.22, 0.38);
      }
    }
    if (a.leg) { this.travel(a, a.leg, s, f); return; }
    a.fade = 1;
    a.sx = s.x; a.sy = s.y; a.sz = s.z;
    a.offT = Math.min(1, a.offT + dt / a.offTime);
    const o = 1 - smooth(0, 1, a.offT), k = by ? 1 : 1 - Math.exp(-Math.max(dt, f.rate > 0 ? this.passed / f.rate : 0) * (o > 0 ? 40 : 16));
    a.x += (s.x + a.offX * o - a.x) * k; a.y += (s.y + a.offY * o - a.y) * k; a.z += (s.z + a.offZ * o - a.z) * k;
    if (by) a.yaw = s.yaw + a.offYaw * o; else a.yaw += wrap(s.yaw - a.yaw) * (1 - Math.exp(-dt * (f.rate > FAST ? 7 : walks ? 11 : 6)));
  }
  private set(a: Actor, s: Sample, cut: boolean, time: number): void {
    a.offT = 1;
    a.leg = { x0: a.x, y0: a.y, z0: a.z, x1: s.x, y1: s.y, z1: s.z, yaw: s.yaw, t: 0, time: cut ? 0.36 : time, cut, there: false };
  }
  private travel(a: Actor, l: Leg, s: Sample, f: PeopleFrame): void {
    l.t = Math.min(1, l.t + f.dt / l.time);
    if (l.cut) {
      a.fade = Math.abs(1 - 2 * l.t);
      if (l.t >= 0.5) {
        // Where somebody is may have changed again while they faded.
        if (!l.there || a.carrier) { l.there = true; l.x1 = s.x; l.y1 = s.y; l.z1 = s.z; l.yaw = s.yaw; }
        a.x = l.x1; a.y = l.y1; a.z = l.z1; a.yaw = l.yaw;
      }
    } else {
      const e = smooth(0, 1, l.t), far = Math.hypot(l.x1 - l.x0, l.z1 - l.z0), g0 = this.ground(l.x0, l.z0), g1 = this.ground(l.x1, l.z1);
      a.fade = 1;
      a.x = lerp(l.x0, l.x1, e); a.z = lerp(l.z0, l.z1, e);
      const g = this.ground(a.x, a.z);
      // On the ground all the way, and never deeper in water than a swimmer.
      a.y = g === null || g0 === null || g1 === null ? lerp(l.y0, l.y1, e) : Math.max(g + lerp(l.y0 - g0, l.y1 - g1, e), Math.min(f.tide - a.state.view.height * 0.6, Math.max(l.y0, l.y1)));
      const to = l.t < 0.72 && far > 0.6 ? Math.atan2(l.x0 - l.x1, l.z0 - l.z1) : l.yaw;
      a.yaw += wrap(to - a.yaw) * (1 - Math.exp(-f.dt * 16));
    }
    a.sx = a.x; a.sy = a.y; a.sz = a.z;
    if (l.t < 1) return;
    a.leg = null; a.fade = 1; a.stay = REST; a.near.in = 0;
  }

  private show(a: Actor, f: PeopleFrame): void {
    const dist = Math.hypot(a.x - f.eye.x, a.y - f.eye.y, a.z - f.eye.z);
    // Out of their own eyes a visitor sees no more of the body than the arms, and those only in a fight or while an ability moves them.
    const mine = a.id === f.self, arms = mine && a.dims !== null && (FIGHT.has(a.anim) || a.t - a.struck < 2.5 || a.doing !== null);
    if (mine !== this.sky.idle(a.mesh)) { if (mine) this.sky.forget(a.mesh); else this.sky.casts(a.mesh, true); }
    a.arms = mine;
    const on = (!mine || arms) && dist < 520 && a.fade > 0.02;
    const turn = a.change ? this.change(a, f, on, dist) : null, whole = on && (!turn || turn.shown);
    if (a.mesh.isEnabled(false) !== whole) a.mesh.setEnabled(whole);
    a.mesh.position.set(a.x, a.y, a.z);
    a.mesh.rotation.y = a.yaw;
    a.mesh.scaling.setAll(a.scale);
    // A line much thinner than a pixel is not worth a second body.
    const ink = whole && !a.change && !a.state.view.divine && !(a.skins[0] && a.skins[0].own[0]! > 0) && a.guise?.sem.body?.as !== 'shade' && a.guise?.sem.form?.kind !== 'smoke' && dist < Math.min(this.inkReach, 0.02 / env.pixel);
    if (a.hull.isEnabled(false) !== ink) a.hull.setEnabled(ink);
    // Somebody dead who stands among the living lets the light through. At home they are as solid as anybody.
    if (a.guise) this.ending(a, f);
    const pale = !!a.state.view.shade && !beyond(a.x, a.z), there = (pale ? a.fade * 0.5 : a.fade) * (turn?.much ?? 1);
    if (a.mesh.visibility !== there) a.mesh.visibility = a.hull.visibility = there;
    if (a.gauze) { const g = whole && dist < 140; if (a.gauze.isEnabled(false) !== g) a.gauze.setEnabled(g); a.gauze.visibility = there; }
    // The dark hull would show through a pale body. In its place comes the depth of the body, before the body itself.
    if ((a.hull.material === this.mats.veil) !== pale) { a.hull.material = pale ? this.mats.veil : this.mats.outline; a.hull.alphaIndex = pale ? 0 : a.mesh.alphaIndex; }
    if (on) { const least = (dist - 1) * env.pixel * 0.7; detail(a.mesh, least); if (ink) detail(a.hull, Math.max(0.02, least * 1.5)); }
    a.seen = turn ? on : on && this.scene.frustumPlanes ? a.mesh.isInFrustum(this.scene.frustumPlanes) : on;
  }

  /** What is seen of somebody after death, when it is not a body that simply lies there. */
  private ending(a: Actor, f: PeopleFrame): void {
    const how = a.guise!.sem.end?.how, dead = a.state.view.posture === 'dead'; if (!how || how === 'falls' || a.change) return;
    a.gone = clamp(a.gone + (dead ? f.dt / (how === 'stone' ? 2.4 : 5) : -f.dt), 0, 1); if (!a.gone && !dead) { for (const k of a.skins) if (k.own[0] || k.own[3]) { k.own[0] = 0; k.own[3] = 0; } return; }
    const set = a.guise!.sem.end!.tone, c = hex(set && /^#[0-9a-f]{6}$/i.test(set) ? set : how === 'light' ? '#fff2cc' : how === 'stone' ? '#8a8a86' : how === 'ash' ? '#ff8a3a' : '#5a564e'), e = smooth(0.18, 1, a.gone);
    for (const k of a.skins) { k.own[4] = c[0]; k.own[5] = c[1]; k.own[6] = c[2]; k.own[7] = how === 'ash' || how === 'light' ? 1 : 0.1; k.own[1] = 0; if (how === 'stone') k.own[3] = a.gone * 1.3; else { k.own[0] = e * 1.02; k.own[2] = how === 'ash' ? smooth(0, 0.5, a.gone) * 0.75 : 0; } }
  }

  /** Moves the sampled place onto the bed, chair or water it belongs to. */
  private locate(a: Actor, s: Sample, f: PeopleFrame): void {
    const v = a.state.view, n = a.near;
    n.in -= f.dt;
    if (n.in <= 0) {
      n.in = 0.7; n.looks++;
      const work = AT_TABLE.has(a.anim) || a.anim === 'chop';
      const down = a.posture === 'lie' || a.anim === 'sleep' || a.posture === 'collapsed' || a.posture === 'dead';
      n.seat = a.posture === 'sit' ? this.things.seat(s.x, s.y, s.z) : null;
      n.board = n.seat && !n.seat.swing ? this.things.board(n.seat.x, n.seat.y, n.seat.z, s.yaw) : null;
      n.keys = a.anim === 'type' ? this.things.keys(s.x, s.y, s.z) : null;
      n.table = work ? this.things.surface(s.x, s.y, s.z) : null;
      n.bed = down && !v.riding ? this.things.bed(s.x, s.y, s.z, a.dims ? v.height : 0) : null;
      if (n.bed && (a.posture === 'collapsed' || a.posture === 'dead') && s.y < n.bed.y - 0.25) n.bed = null;
    }
    if (a.carrier) { this.ride(a, a.carrier, s); return; }
    if (a.part && a.part.by.born) {
      // Whoever is held stands where the other one's hands are.
      const p = a.part, by = p.by, k = (by.dims?.H ?? 1.7) * by.scale / 100, e = smooth(0, 1, p.doing.w) * smooth(0, 0.14, p.doing.u + (p.doing.w < 1 ? 0 : 0.0)), cs = Math.cos(by.yaw), sn = Math.sin(by.yaw), r = p.place[0] * k, ah = p.place[2] * k;
      s.x = lerp(s.x, by.x + cs * r - sn * ah, e); s.z = lerp(s.z, by.z - sn * r - cs * ah, e); s.y = lerp(s.y, by.y + p.place[1] * k, e); s.yaw = a.yaw + wrap(by.yaw + p.facing * Math.PI / 180 - a.yaw) * Math.max(e, 0.2); return;
    }
    if (a.other) {
      if (v.nonhuman === 'warden' || v.riding) return;
      const g = this.ground(s.x, s.z);
      if (g !== null && Math.abs(g - s.y) < 0.4 && (s.moving || g > s.y)) s.y = g;
      return;
    }
    const H = v.height, d = a.dims as Dims, m = a.mate;
    a.sway = 0;
    if (n.seat?.swing) {
      const q = n.seat.swing; a.sway = this.things.sway(q.id, true);
      s.x = q.x + Math.sin(q.yaw) * -a.sway * q.drop; s.z = q.z + Math.cos(q.yaw) * -a.sway * q.drop; s.yaw = q.yaw;
      s.y += (1 - Math.cos(a.sway)) * q.drop;
    } else if (n.seat && !s.moving && n.seat.pull > 0) {
      // Somebody left just beside a seat is drawn on it.
      s.x += (n.seat.x - s.x) * n.seat.pull; s.z += (n.seat.z - s.z) * n.seat.pull;
      // The world keeps them on top of the seat. A body is drawn from its feet.
      if (n.seat.floor !== null && a.posture === 'sit') s.y = n.seat.floor;
    }
    // Embraces and pair dances close the last half metre between two people. Only the picture moves.
    if (m?.dims && m.born && LOOSE.has(a.anim) && m.anim === a.anim && !s.moving && a.posture === 'stand') {
      const q = samplePerson(m.state, f.now, this.s2), dx = q.x - s.x, dz = q.z - s.z, l = Math.hypot(dx, dz);
      if (l > 0.05 && l < 1.9) {
        const gap = (a.anim === 'embrace' ? 0.062 : 0.112) * (H + m.state.view.height), mx = (s.x + q.x) / 2, mz = (s.z + q.z) / 2, turn = a.anim === 'dance' ? this.beat * 0.35 : 0;
        const bx = dx / l, bz = dz / l, ux = bx * Math.cos(turn) - bz * Math.sin(turn), uz = bx * Math.sin(turn) + bz * Math.cos(turn);
        s.x = mx - ux * gap; s.z = mz - uz * gap; s.yaw = Math.atan2(-ux, -uz);
      }
    }
    if (n.bed && !s.moving) {
      const along = Math.max(0, n.bed.length / 2 - 0.12 - (H - d.hip * a.scale));
      s.x = n.bed.x + Math.sin(n.bed.yaw) * along;
      s.z = n.bed.z + Math.cos(n.bed.yaw) * along;
      s.y = n.bed.y;
      s.yaw = n.bed.yaw;
      return;
    }
    if (a.posture === 'swim' || a.anim === 'swim' || a.anim === 'float') {
      const deep = a.anim === 'swim' ? H * 0.055 : d.torso * a.scale * 1.02;
      if (Math.abs(s.y - f.tide) < 3.5) s.y = f.tide - deep;
      return;
    }
    if (v.riding) return;
    const g = this.ground(s.x, s.z);
    // Straight segments cut through small rises of the ground.
    if (g !== null && g > s.y && g - s.y < 0.7) s.y = g;
    else if (g !== null && s.moving && s.y - g > 0 && s.y - g < 0.1) s.y = g;
  }

  /** Puts somebody carried where the bearer's arms, hip or back are. */
  private ride(a: Actor, by: Actor, s: Sample): void {
    const d = by.dims as Dims, h = a.state.view.height, f = this.f1, how = carryOf(a);
    fcopy(f, by.frames[B.chest]);
    const top = d.shoulderY - by.rest[B.chest][1], k = 1 / by.scale;
    if (a.other) fmove(f, 0, top - d.H * 0.23, -d.H * 0.17);
    else if (how === 'cradle' && a.dims) {
      // The head lies in the crook of the left arm, and the body goes from there along the forearm.
      const e = by.frames[B.foreL], m = a.dims, r = m.head * a.scale * k, l = (m.H - m.head * 0.5 - m.hip) * a.scale * k, flat = Math.cos(0.24) * l;
      fset(f, e[9] + d.H * 0.004 + Math.cos(ALONG) * flat, e[10] + d.H * 0.018 + r * 0.46 - Math.sin(0.24) * l, e[11] - d.H * 0.012 - r * 0.46 - Math.sin(ALONG) * flat);
    }
    else if (how === 'hip') fmove(f, -d.H * 0.055, top - Math.min(d.H * 0.235, h * 0.30 * k), -d.H * 0.062 - h * 0.085 * k);
    else fmove(f, 0, top - h * 0.27 * k, d.H * 0.058 + h * 0.062 * k);
    const w = this.toWorld(by, f, this.f2);
    s.x = w[9]; s.y = w[10]; s.z = w[11];
    s.yaw = by.yaw + (a.other ? Math.PI / 2 : how === 'cradle' ? ALONG - Math.PI / 2 : how === 'hip' ? -2.55 : 0);
  }

  private gaze(a: Actor, dt: number): void {
    a.lookIn -= dt;
    a.shyIn -= dt;
    if (a.shyIn < -1.1 - hash(a.tick) * 0.8) a.shyIn = 1.8 + hash(a.tick * 1.7 + a.state.view.look.seed) * 4;
    if (a.lookIn <= 0) {
      const mate = a.mate?.born && a.mate !== a ? a.mate : null;
      a.lookIn = mate ? 0.12 : 0.4 + (a.tick % 5) * 0.09;
      a.wantYaw = 0;
      a.wantPitch = 0;
      const now = performance.now(), away = a.shyIn < 0 && !FIGHT.has(a.anim);
      if (!(DOWN.has(a.posture) && a.posture !== 'carried' && a.anim === 'sleep') && a.posture !== 'dead' && a.posture !== 'collapsed' && !INWARD.has(a.anim)) {
        let best: Actor | null = mate, score = 1e9;
        // Work holds the eyes, company gets a glance in between.
        if (INTENT.has(a.anim) && !away) best = null;
        else if (mate && away && !INTENT.has(a.anim)) best = null;
        else if (!mate) for (const o of this.actors.values()) {
          if (o === a || !o.born) continue;
          const dx = o.x - a.x, dz = o.z - a.z, dist = Math.hypot(dx, dz), talks = o.talkUntil > now;
          if (dist > (talks ? 9 : away ? 5 : 2.6) || dist < 0.2) continue;
          if (Math.abs(wrap(Math.atan2(-dx, -dz) - a.yaw)) > 1.9) continue;
          const q = dist - (talks ? 20 : 0);
          if (q < score) { score = q; best = o; }
        }
        if (best) {
          const dx = best.x - a.x, dz = best.z - a.z, dy = this.eyes(best) - this.eyes(a), far = Math.hypot(dx, dz);
          if (far > 0.05) {
            a.wantYaw = clamp(wrap(Math.atan2(-dx, -dz) - a.yaw), -1.35, 1.35);
            a.wantPitch = clamp(Math.atan2(dy, far), -0.75, 0.6);
          }
        } else if (mate && !INTENT.has(a.anim)) { a.wantYaw = a.lookYaw * 0.4 + (hash(a.tick * 0.31) - 0.5) * 0.7; a.wantPitch = -0.14 + hash(a.tick * 0.77) * 0.2; }
      }
    }
    // Whoever steers looks where they look, whatever way the feet go.
    const hand = a.state.steered, aside = hand && a.posture === 'stand' ? wrap(hand.glance - a.yaw) : 0;
    if (hand && (hand.moving || Math.abs(aside) > 0.2)) { a.wantYaw = clamp(aside, -1.25, 1.25); a.wantPitch = 0; }
    const k = 1 - Math.exp(-dt * 5.5);
    a.lookYaw += (a.wantYaw - a.lookYaw) * k;
    a.lookPitch += (a.wantPitch - a.lookPitch) * k;
  }
  private eyes(a: Actor): number { return a.posed && a.dims ? a.y + (a.frames[B.head][10] + a.dims.head * 0.4) * a.scale : a.y + a.state.view.height * 0.85; }

  /** How strongly this body is speaking right now. A conversation the world reports without words still takes turns. */
  private speech(a: Actor, dt: number, now: number): number {
    let want = 0;
    const said = now < a.talkUntil, m = a.mate;
    if (said) { const q = (now - a.talkFrom) / 1000; want = 0.62 + 0.38 * Math.sin(q * 7.3) * Math.sin(q * 2.9 + 1); }
    else if ((a.anim === 'talk' || a.anim === 'teach') && !(m && now < m.talkUntil)) {
      const both = m !== null && (m.anim === 'talk' || m.anim === 'teach'), pair = m ? hash(a.state.view.look.seed + m.state.view.look.seed) * 50 : a.state.view.look.seed, q = this.beat / 3.1 + pair, n = Math.floor(q), u = q - n;
      const mine = both ? (hash(n + 0.3) > 0.5) === (a.id < (m as Actor).id) : hash(n + 0.3) > 0.22;
      if (mine && u > 0.07 && u < 0.93) want = 0.6 + 0.4 * Math.sin(this.beat * 7.1) * Math.sin(this.beat * 2.7 + 1);
    }
    a.voice += (want - a.voice) * Math.min(1, dt * (want > a.voice ? 9 : 5));
    return a.voice < 0.02 ? 0 : a.voice;
  }

  private animate(a: Actor, dt: number, dist: number): void {
    const v = a.state.view, now = performance.now(), voice = this.speech(a, dt, now), talking = voice > 0.12;
    if (a.other) {
      a.other.pose({ t: a.t, phase: a.phase, speed: a.speed, down: DOWN.has(a.posture), talking, look: a.lookYaw * 0.8, cast: a.anim === 'cast' ? smooth(0, 1, a.since) : 0, seed: v.look.seed % 9, anim: a.anim, posture: a.posture, since: a.since, dt, near: Math.abs(a.wantYaw) > 0.001, act: a.doing ? { move: a.state.view.act?.move ?? '', u: a.doing.u, w: a.doing.w, keys: a.doing.keys } : null, air: this.airborne(a) }, a.frames);
      this.write(a);
      return;
    }
    const d = a.dims as Dims, k = 1 / a.scale;
    let left = false, right = false, load: Ctx['load'] = null, tool: Ctx['tool'] = null, shield: Ctx['shield'] = null, bow: Ctx['bow'] = null, minor = false, dart = false;
    if (!v.held.length) a.grips.clear();
    if (STROKES.has(a.anim)) a.struck = a.t;
    for (const id of v.held) {
      const slot = this.things.view(id)?.heldBy?.slot, i = slot && slot !== 'back' && slot !== 'head' && slot !== 'body' ? this.things.info(id) : null;
      if (!slot || !i) continue;
      if (i.model === 'shield') shield = slot === 'right' ? 'right' : 'left'; else if (i.model === 'bow') bow = slot === 'right' ? 'right' : 'left';
      if (slot === 'both' && (i.model === 'shield' || i.model === 'bow')) left = true;
      else if (slot === 'both' && i.grip !== 'handle') { if (i.model !== 'ball') load = { w: i.size[0] * k, long: i.size[0] > 1.2 && i.grip !== 'flat' }; }
      else if (slot === 'left') left = true; else right = true;
      if (i.model === 'arrow' && i.size[1] <= 0.035) dart = true;
      // A shield or an arrow never passes for what the other hand works with.
      const small = i.model === 'shield' || i.model === 'arrow';
      if (!tool || (small ? minor && slot !== 'left' : minor || slot !== 'left')) { tool = { model: i.model, len: i.size[0] * k, side: slot as 'left' | 'right' | 'both' }; minor = small; }
    }
    const n = a.near, cs = Math.cos(a.yaw), sn = Math.sin(a.yaw);
    let keys: P3 | null = null;
    if (n.keys) {
      const x = n.keys[0] - a.x, z = n.keys[2] - a.z, lx = (x * cs - z * sn) * k, lz = (x * sn + z * cs) * k;
      // Only a keyboard in front of the body is one it can type on.
      if (lz < -0.1 && lz > -1 && Math.abs(lx) < 0.5) keys = [lx, (n.keys[1] - a.y) * k, lz];
    }
    let partner: Ctx['partner'] = null;
    const m = a.mate;
    if (m?.dims && m.born) {
      const x = m.x - a.x, z = m.z - a.z, mk = m.scale * k;
      partner = { x: (x * cs - z * sn) * k, z: (x * sn + z * cs) * k, dist: Math.hypot(x, z) * k, H: m.dims.H * mk, shoulder: (m.y - a.y) * k + (m.posed ? m.frames[B.neck][10] : m.dims.shoulderY) * mk, first: a.id < m.id };
    }
    const signs = v.signs, baby = a.child, table = n.table !== null && (a.anim !== 'chop' || (tool !== null && tool.len < d.H * 0.3)) ? (n.table - a.y) * k : null;
    const own = a.posture === 'carried' ? { H: d.H, how: carryOf(a) } : null;
    const c: Ctx = {
      d, anim: a.anim, posture: a.posture, stage: v.stage, t: a.t, beat: this.beat, since: a.since, phase: a.phase, stride: strideOf(d, a.speed, a.anim, a.anim === 'run' || runs(d, a.anim, a.speed)) * (a.guise?.step ?? 1), speed: a.speed, turn: a.turn,
      seed: Math.floor(v.look.seed), limp: signs.limp ?? (a.anim === 'limp' ? 0.6 : 0), guarded: signs.guarded ?? null, shiver: signs.shiver ?? 0, faint: signs.faint ?? 0, cough: signs.cough ?? 0,
      seat: n.seat === null ? null : (n.seat.y - a.y) * k, board: n.board === null ? null : { y: (n.board.y - a.y) * k, gap: n.board.gap * k }, keys, table, load, left, right, tool, shield, bow, dart: dart && bow !== null, alert: m !== null || v.isVisitor === true || a.t - a.struck < 6, voice, partner,
      child: own ?? (baby ? { H: (baby.dims ? baby.dims.H * baby.scale : 0.4) * k, how: baby.dims ? carryOf(baby) : 'cradle' } : null), sway: a.sway, bed: n.bed !== null, butt: 0, edge: 'blade', aim: null, bear: 0, roll: 0, slide: 0, ward: 0, nock: false, tip: 0, fly: 0, eyes: a.arms,
    };
    a.ctx = c;
    makePose(c, a.goal);
    if (a.blend >= 1) a.pose.set(a.goal);
    else { const e = smooth(0, 1, a.blend); for (let i = 0; i < POSE; i++) a.pose[i] = lerp(a.from[i], a.goal[i], e); }

    // Hair follows late.
    const pull = a.pose[P.lean] * 0.5 - Math.min(0.5, a.speed * 0.12) - Math.sin(a.phase * 12.566) * 0.09 * Math.min(1, a.speed) - Math.max(0, a.pose[P.ry]) * 2;
    const h = Math.min(dt, 0.03);
    a.swingV += ((pull - a.swing) * 60 - a.swingV * 7) * h;
    a.swing = clamp(a.swing + a.swingV * h, -1, 1);
    if (dist < 45) this.feel(a, v, dt, now, talking);
    // Eyes arrive first, then the head, and the shoulders give the rest.
    const l = this.look, free = DOWN.has(a.posture) || a.anim === 'embrace' ? 0.3 : 1;
    l.yaw = a.lookYaw * 0.66 * free; l.pitch = a.lookPitch * 0.72 * free; l.torso = a.speed > 0.3 || a.anim === 'type' ? a.lookYaw * 0.08 : a.lookYaw * 0.24 * free;
    // A shove goes with open palms, a blow with the fist. Around a handle the fingers close as well.
    const bare = FIGHT.has(a.anim) && a.anim !== 'shoot' && a.anim !== 'thrust', holds = tool !== null && tool.model !== 'arrow' && this.things.info(v.held[0] ?? '')?.grip === 'handle';
    for (const i of [0, 1] as const) {
      const full = i === 0 ? left || shield === 'left' || bow === 'left' : right || shield === 'right' || bow === 'right' || (tool?.side === 'both'), want = shield === (i ? 'right' : 'left') || bow === (i ? 'right' : 'left') ? 0.8 : (full || c.butt !== 0) && holds ? 0.72 : bare && !load ? 1 : 0;
      a.grip[i] += (want - a.grip[i]) * Math.min(1, dt * 14);
    }
    if (!a.guise && !a.doing && !a.part) { solve(a.pose, d, a.rest, l, a.face, a.swing, a.grip, a.frames, c.board); this.write(a); return; }
    // An ability holds the body in its own way, over whatever it does.
    const g = a.guise ?? (this.bare ??= new Guise({ sem: { v: 1 } } as Dressed)), list: Doing[] = []; if (a.doing) list.push({ ...a.doing, w: smooth(0, 1, a.doing.w) }); if (a.part) list.push({ ...a.part.doing, w: smooth(0, 1, a.part.doing.w) });
    const down = DOWN.has(a.posture), air = this.airborne(a), go = Math.min(1, a.speed / 0.9), way: Way = a.posture === 'dead' ? 'dead' : down ? 'sleep' : a.posture === 'sit' ? 'sit' : air > 0.5 ? 'fly' : a.speed > 0.2 ? (a.anim === 'run' || a.speed > 2.6 ? 'run' : 'walk') : 'idle';
    const easy = !load && !left && !right && !baby && EASY.has(a.anim) ? 1 : 0;
    const p = g.bend(a.pose, d, { list, way, free: easy, stands: a.posture === 'stand' && a.anim !== 'swim' && a.anim !== 'crawl' && a.anim !== 'kneel' ? 1 : 0, phase: a.phase, go, dt, t: a.t });
    if (air > 0 && !list.length) { p[P.pitch] -= 0.95 * air * go; p[P.headPitch] += 0.75 * air * go; for (const [f, e] of [[P.footL, -1], [P.footR, 1]] as const) { p[f] = lerp(p[f], e * d.hipW * 0.9, air); p[f + 1] = lerp(p[f + 1], d.ankle + d.H * (e > 0 ? 0.03 : 0), air); p[f + 2] = lerp(p[f + 2], d.H * 0.05, air); p[f + 3] = lerp(p[f + 3], 0.8, air); } }
    const calm = 1 - g.more.calm; l.yaw *= calm; l.pitch *= calm; l.torso *= calm; if (dist < 60) g.face(a.face);
    const fist = g.more.fists, grip: [number, number] = fist ? [lerp(a.grip[0], fist.v[0]!, fist.w), lerp(a.grip[1], fist.v[0]!, fist.w)] : a.grip; if (fist) a.grip = grip;
    solve(p, d, a.rest, l, a.face, a.swing, grip, a.frames, c.board);
    if (a.guise) g.extend(a.rest, a.frames, BONES, { t: a.t, seed: v.look.seed % 7, phase: a.phase, go, speed: a.speed, down, mouth: a.face.open, turn: a.turn, swing: a.swing, dt, fly: air });
    this.write(a);
  }
  private bare: Guise | null = null;
  /** 0 on the ground to 1 in the air, for somebody with wings of any kind. */
  private airborne(a: Actor): number { const s = a.guise?.sem; if (!s || DOWN.has(a.posture)) return 0; const can = s.form ? ['dragon', 'bat', 'bird', 'swarm'].includes(s.form.kind) : (s.parts ?? []).some((p) => p.make === 'wings'); if (!can) return 0; const g = this.ground(a.x, a.z); return g === null ? 0 : smooth(1.6, 3.2, a.y - g); }

  private feel(a: Actor, v: PersonView, dt: number, now: number, talking: boolean): void {
    const m = a.mood, w = MOODS[v.expression], k = 1 - Math.exp(-dt * 6), f = a.face;
    m.lid += (w.lid - m.lid) * k; m.brow += (w.brow - m.brow) * k; m.tilt += (w.tilt - m.tilt) * k; m.lips += (w.lips - m.lips) * k; m.open += (w.open - m.open) * k;
    const shut = a.anim === 'sleep' || a.posture === 'dead' || a.posture === 'collapsed' || (a.anim === 'fall' && a.since > 0.7);
    a.blink -= dt;
    if (a.blink < -0.13) a.blink = 1.6 + ((a.tick * 7919) % 100) / 22;
    const lash = a.blink < 0 ? Math.min(1, Math.abs(a.blink + 0.065) / 0.065) : 1;
    let ease = 1, open = m.open, wide = 1, lips = m.lips, brow = m.brow, tilt = m.tilt;
    const t = a.t, an = a.anim;
    if (talking) {
      const q = now < a.talkUntil ? (now - a.talkFrom) / 1000 : t;
      const beat = Math.max(0, Math.sin(q * 17.3) * 0.55 + Math.sin(q * 11.1 + 1.3) * 0.45);
      open = 0.10 + beat * 0.72 * Math.min(1, a.voice * 1.6);
      wide = 0.78 + 0.36 * (0.5 + 0.5 * Math.sin(q * 7.7));
      brow += Math.sin(q * 3.1) * 0.22;
    } else if (an === 'sing') { open = 0.45 + Math.sin(this.beat * 2.2) * 0.3; wide = 0.8; brow += 0.4; ease = 0.75; }
    else if (an === 'eat' && a.since > 1) { open = Math.max(0, Math.sin(t * 9)) * 0.14; }
    else if (an === 'laugh') { open = 0.82 + Math.sin(t * 21) * 0.2; wide = 1.45; ease = 0.2; brow += 0.5; tilt = 0.2; lips = 1.4; }
    else if (an === 'cry') { open = 0.16 + Math.max(0, Math.sin(t * 13)) * 0.14; wide = 0.9; ease = 0.35; tilt = 1.0; brow -= 0.1; lips = -1.1; }
    else if (an === 'mourn') { ease = 0.5; tilt = 0.9; lips = Math.min(lips, -0.6); }
    else if (an === 'embrace') { ease = 0.25; if (lips > 0) lips = Math.max(lips, 1.0); }
    else if (STROKES.has(an)) { const u = an === 'shoot' ? 0 : smooth(0.18, 0.34, a.since) * (1 - smooth(0.5, 0.8, a.since)); brow -= 0.45; tilt -= 0.5; ease = an === 'shoot' ? 0.8 : 0.9; open = Math.max(open, u * 0.42); }
    else if (an === 'guard' || an === 'high_guard' || an === 'low_guard') { brow -= 0.25; tilt -= 0.3; }
    else if (an === 'brandish') { brow -= 0.4; tilt -= 0.7; wide = 1.25; open = 0.25 + 0.5 * Math.max(0, Math.sin(t * 1.9 + v.look.seed)); }
    else if (an === 'stagger' && a.since < 0.6) { ease = 0.45; open = Math.max(open, 0.3); }
    else if (an === 'flute') { open = 0.12; wide = 0.45; ease = 0.7; }
    else if ((an === 'play' || an === 'skip' || an === 'dance' || an === 'sit_play' || an === 'toss') && v.expression === 'neutral') { lips = 1.2; brow += 0.3; if (v.stage !== 'adult' && v.stage !== 'elder') open = Math.max(0, Math.sin(t * 0.9 + a.phase)) * 0.45; }
    else if (an === 'stretch' && a.pose[P.lean] < -0.08) { open = 0.6; wide = 0.8; ease = 0.2; }
    else if (an === 'drink' || an === 'cook') ease = 0.85;
    if (talking && an === 'cry') ease = 0.4;
    const lid = shut ? 0.05 : Math.max(0.05, m.lid * lash * ease * (1 - (v.signs.faint ?? 0) * 0.5));
    f.lidL += (lid - f.lidL) * Math.min(1, dt * 30);
    f.lidR = f.lidL;
    f.gazeX = clamp(-(a.wantYaw * 1.4 - a.lookYaw * 0.66), -1, 1) * 0.85 + Math.sin(t * 0.9) * 0.08;
    f.gazeY = clamp((a.wantPitch * 1.3 - a.lookPitch * 0.72) * 1.8, -1, 1) - (INTENT.has(an) && a.wantYaw === 0 ? (an === 'type' ? 0.25 : an === 'fish' ? 0.2 : 0.7) : 0);
    f.browY = brow;
    f.browTilt = tilt;
    if (shut) open = 0;
    f.open += (open - f.open) * Math.min(1, dt * 24);
    f.wide = wide;
    f.lips = lips;
  }

  private write(a: Actor): void {
    const f = a.face, person = a.dims !== null, wrapped = a.carrier !== null && carryOf(a) === 'cradle';
    for (let i = 0; i < a.bones.length; i++) {
      let sx = 1, sy = 1, sz = 1;
      // Inside the cloth nobody needs limbs, and without a bearer there is no cloth.
      const limb = (i >= B.armL && i <= B.footR) || i === B.fingL || i === B.fingR;
      if (a.arms && person && !(i >= B.armL && i <= B.handR) && i !== B.fingL && i !== B.fingR) {
        // What is left of the shoulders hides behind and below the eyes.
        fmatrix(a.frames[B.spine], a.bones[i].getLocalMatrix(), 0.001, 0.001, 0.001);
        a.bones[i].markAsDirty();
        continue;
      }
      if (person && (i === B.wrap ? !wrapped : wrapped && limb)) {
        fmatrix(a.frames[i < B.legL || i >= B.fingL ? B.chest : B.hips], a.bones[i].getLocalMatrix(), 0.001, 0.001, 0.001);
        a.bones[i].markAsDirty();
        continue;
      }
      if (person && i >= B.eyeL && i <= B.mouth) {
        if (i === B.eyeL || i === B.irisL) sy = f.lidL;
        else if (i === B.eyeR || i === B.irisR) sy = f.lidR;
        else if (i === B.lips) sy = f.open > 0.09 ? 0 : clamp(f.lips, -1.3, 1.4);
        else if (i === B.mouth) { sy = f.open < 0.09 ? 0 : f.open; sx = f.open < 0.09 ? 0 : f.wide; }
        // A scale of exactly nothing would leave the normals undefined.
        if (Math.abs(sy) < 0.001) sy = 0.001;
        if (sx === 0) sx = 0.001;
      }
      // Bent fingers are shorter to look at than straight ones.
      if (person && (i === B.fingL || i === B.fingR)) { const g = a.grip[i === B.fingL ? 0 : 1]; sx = 1 + g * 0.10; sy = 1 - g * 0.25; sz = 1 - g * 0.22; }
      const b = a.bones[i];
      fmatrix(a.frames[i], b.getLocalMatrix(), sx, sy, sz);
      b.markAsDirty();
    }
  }
}

/** Arms for the smallest, a hip for the small, the back for everybody else. */
function carryOf(a: Actor): Carry { const h = a.state.view.height; return cradled(a.state.view.stage, h) ? 'cradle' : h < 1.0 ? 'hip' : 'back'; }
