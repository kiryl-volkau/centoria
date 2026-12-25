import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera.js';
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';
import { Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { Scene } from '@babylonjs/core/scene.js';
import { lengthOf, moveOf, type Semblance } from '../../../shared/semblance.ts';
import type { Look, PersonView, ThingView } from '../../../shared/scene.ts';
import { Effects } from '../gfx/effects.ts';
import { env, makeMaterials } from '../gfx/materials.ts';
import type { Sky } from '../gfx/sky.ts';
import { Things } from '../gfx/things.ts';
import { reducedMotion } from '../settings.ts';
import '../ui/trial.css';
import { chips } from '../ui/bits.ts';
import { fill, h } from '../ui/dom.ts';
import { tell, type Pair } from '../ui/words.ts';
import { People } from './people.ts';
import { Worn } from './worn.ts';

/** One look to try. thing: what sort of thing it is, when it is worn by a thing and not by a body. */
export interface Tried { name: string; semblance: Semblance; thing?: ThingView['model']; tall?: number }
export interface Shown { look: Look; years: number; forms: Tried[]; /** Of which kind the ability is, for a body that is no person. */ height?: number }
export interface Preview { root: HTMLElement; show(o: Shown): void; end(): void }

/** Every look is first seen from the front, for some seconds, before it begins to turn. */
const FACING = 0.04, HOLD = 4;
const FOV = 0.5, WAYS: readonly (readonly [string, Pair])[] = [['stands', ['Stands', 'Стоит']], ['walks', ['Walks', 'Идёт']], ['runs', ['Runs', 'Бежит']]];
const MOVES: Record<string, Pair> = { bite: ['Bites', 'Кусает'], drain: ['Drains', 'Выпивает'], carry_off: ['Carries off', 'Уносит'], lift_and_fly: ['Lifts into the air', 'Поднимает в воздух'], choke: ['Chokes', 'Душит'], embrace_throat: ['Embraces', 'Обнимает'], petrify_touch: ['Turns to stone by touch', 'Обращает в камень'], bless: ['Blesses', 'Благословляет'], rise_from_grave: ['Rises from the grave', 'Встаёт из могилы'], raise_dead: ['Raises the dead', 'Поднимает мёртвых'], command: ['Commands', 'Повелевает'], summon: ['Summons', 'Призывает'], turn_to_mist: ['Turns to mist', 'Становится туманом'], turn_to_stone: ['Turns to stone', 'Каменеет'], shed_skin: ['Sheds the skin', 'Сбрасывает кожу'], swarm_out: ['Falls into a swarm', 'Рассыпается роем'], howl: ['Howls', 'Воет'], hiss: ['Hisses', 'Шипит'], stalk: ['Stalks', 'Крадётся'], pounce: ['Pounces', 'Прыгает'], claw: ['Claws', 'Бьёт когтями'], feed_kneel: ['Feeds', 'Кормится'], take_wing: ['Takes wing', 'Взлетает'], breathe_fire: ['Breathes fire', 'Дышит огнём'], sing_lure: ['Sings', 'Поёт'], shamble: ['Shambles', 'Бредёт'], raise_sword: ['Raises the sword', 'Поднимает меч'], cast_out: ['Casts out', 'Отталкивает'], curse: ['Curses', 'Проклинает'], bow_down: ['Bows down', 'Склоняется'], still_time: ['Stills time', 'Останавливает время'], prophesy: ['Prophesies', 'Пророчит'], dies: ['Dies', 'Умирает'] };
const plain = (s: string): string => { const w = s.replace(/_/g, ' '); return w.charAt(0).toUpperCase() + w.slice(1); };

/** A body or a thing with the looks of an ability on a stage of its own, before anybody is given it. Its movements can be tried, by day and by night. */
export function preview(label: string): Preview {
  const canvas = document.createElement('canvas'), stage = h('div', { class: 'fig tried' }), bar = h('div', { class: 'tries' }), root = h('div', { class: 'trial' }, stage, bar); canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', label); stage.append(canvas);
  const engine = new Engine(canvas, true, { alpha: true, premultipliedAlpha: true, stencil: false, audioEngine: false, useHighPrecisionMatrix: true, doNotHandleContextLost: true }, false), scene = new Scene(engine); scene.useRightHandedSystem = true; scene.fogMode = Scene.FOGMODE_NONE; scene.skipPointerMovePicking = scene.skipPointerDownPicking = scene.skipPointerUpPicking = true;
  const camera = new TargetCamera('trial', new Vector3(0, 1, -4), scene), sky = new HemisphericLight('ambient', new Vector3(0.1, 1, 0.1), scene), sun = new DirectionalLight('sun', new Vector3(0, -1, 0), scene); camera.fov = FOV; camera.minZ = 0.1; camera.maxZ = 60;
  // Nothing on this stage casts a shadow.
  const still = { casts() {}, forget() {}, idle() {}, moves() {} } as unknown as Sky, mats = makeMaterials(scene), glows = new Effects(scene, mats, 2, reducedMotion), things = new Things(scene, mats, still, glows, () => null), people = new People(scene, mats, still, things, () => 0), worn = new Worn(scene, mats, still, glows, people, things, { sound: () => 0 }, reducedMotion, () => 0);
  let yaw = FACING, hold = HOLD, spin = reducedMotion() ? 0 : 0.30, o: Shown | null = null, at = 0, move = 'stands', dark = false, fresh = true, begun = 0, time = 0, last = 0, raf = 0, id = -1, x = 0, w = 0, hh = 0, own = 0, height = 1.75, wide = 0;

  const body = (key: string, more: Partial<PersonView>, look: Look, tall: number): PersonView => ({ id: key, pos: [0, 0, 0], yaw: 0, height: tall, stage: (o?.years ?? 30) >= 60 ? 'elder' : 'adult', look: { ...look, garment: [...look.garment] }, posture: 'stand', anim: 'idle', signs: {}, expression: 'neutral', held: [], ...more });
  const put = (v: PersonView): void => { const go = v.anim === 'walk' ? 1.3 : v.anim === 'run' ? 3.6 : 0; worn.person(v, () => {}); people.upsert({ view: v, viewT: time, motion: go ? { actor: v.id, anim: v.anim, points: [{ t: time, pos: [0, 0, 0], yaw: 0 }, { t: time + 6e5, pos: [0, 0, -go * 600], yaw: 0 }] } : null } as unknown as Parameters<typeof people.upsert>[0]); };
  /** Puts on the stage what the buttons say. */
  const set = (): void => {
    fresh = false; if (!o) return; const f = o.forms[at]; people.clear(); things.clear(); worn.clear(); wide = 0; if (!f) return; own++; const key = 'trial ' + own; worn.learn(key, f.semblance); begun = time; height = o.height ?? o.look.height;
    if (f.thing) { const long = f.tall ?? (f.thing === 'sword' ? 0.95 : 0.6), t: ThingView = { id: 'thing', model: f.thing, shape: { type: 'box', size: f.thing === 'sword' ? [long, 0.05, 0.14] : [long, long * 0.6, long * 0.5] }, material: 'iron', pos: [0, 0.9, 0], quat: [0, 0, 0, 1], wet: 0, wear: 0, tint: 0.5, guise: key, heldBy: { person: 'one', slot: 'right' } } as unknown as ThingView; put(body('one', { held: ['thing'], anim: move === 'walks' ? 'walk' : move === 'runs' ? 'run' : 'idle', ...(moveOf(f.semblance, move) ? { act: { move, t: time, ms: lengthOf(f.semblance, move) } } : {}) }, o.look, height)); things.upsert(t); worn.thing(t, () => {}); return; }
    const m = moveOf(f.semblance, move), two = m?.with, act = m ? { act: { move, t: time, ms: m.ms, ...(two ? { with: 'other' } : {}) } } : {};
    if (two) { wide = 0.55; const l = o.look; put(body('other', { pos: [0, 0, -0.9], yaw: Math.PI }, { ...l, seed: l.seed + 11, hairHue: (l.hairHue + 0.4) % 1, hairStyle: 0, garment: ['#6d7f8c', '#c9b27a'], blood: undefined } as unknown as Look, 1.72)); }
    put(body('one', { guise: [key], anim: move === 'walks' ? 'walk' : move === 'runs' ? 'run' : 'idle', ...(move === 'dies' ? { posture: 'dead' } : {}), ...act }, o.look, height));
  };
  const buttons = (): void => { if (!o) return; const f = o.forms[at], mine = f ? [...new Set([...Object.keys(f.semblance.moves ?? {}), ...Object.values(f.semblance.ways ?? {}), ...(f.thing ? ['raise_sword'] : ['bite', 'command', 'howl'])])].filter((m): m is string => !!m && !!moveOf(f.semblance, m)).slice(0, 14) : [], pick = (m: string): void => { move = m; fresh = true; buttons(); };
    fill(bar, o.forms.length > 1 && chips(tell(['Look', 'Облик']), o.forms.map((x, i) => [String(i), plain(x.name)] as const), String(at), (i) => { at = Number(i); move = 'stands'; yaw = FACING; hold = HOLD; fresh = true; buttons(); }), chips(tell(['Movement', 'Движение']), [...WAYS.map(([k, p]) => [k, tell(p)] as const), ...mine.map((m) => [m, MOVES[m] ? tell(MOVES[m]!) : plain(m)] as const), ...(f?.thing ? [] : [['dies', tell(MOVES.dies!)] as const])], move, pick), chips(tell(['Light', 'Свет']), [['day', tell(['By day', 'Днём'])], ['night', tell(['By night', 'Ночью'])]] as const, dark ? 'night' : 'day', (d) => { dark = d === 'night'; stage.classList.toggle('dark', dark); buttons(); })); };
  const frame = (now: number): void => {
    raf = requestAnimationFrame(frame); const dt = Math.min(0.1, last ? (now - last) / 1000 : 0.016); last = now; if (!root.isConnected || document.hidden || !o) return; const box = canvas.getBoundingClientRect(); if (box.bottom < 0 || box.top > window.innerHeight) return; time += dt * 1000;
    if (canvas.clientWidth !== w || canvas.clientHeight !== hh) { w = canvas.clientWidth; hh = canvas.clientHeight; if (!w || !hh) return; engine.setHardwareScalingLevel(1 / Math.min(1.75, window.devicePixelRatio || 1)); engine.resize(); }
    const f = o.forms[at], long = f && moveOf(f.semblance, move)?.loop ? Infinity : f && moveOf(f.semblance, move) ? lengthOf(f.semblance, move) + 1600 : move === 'dies' ? 7000 : Infinity; if (fresh || time - begun > long) set(); if (hold > 0) hold -= dt; else if (id < 0) yaw += spin * dt;
    // The body keeps its place in the picture while it walks: the stage goes with it.
    const p = people.place('one'), cx = p?.x ?? 0, cz = p?.z ?? 0, big = p ? Math.max(height, p.height) : height, need = Math.max(1.35 + big * 0.55, big * 1.35, (0.95 + wide * 1.4 + (f?.semblance.form ? big * 0.9 : (f?.semblance.parts ?? []).some((q) => q.make === 'wings') ? 1.1 : 0)) * hh / w), far = need / 2 / Math.tan(FOV / 2), s = Math.sin(yaw), c = Math.cos(yaw), mid = need * 0.42; camera.position.set(cx + s * far, mid + 0.18, cz - wide * 0.8 - c * far); camera.setTarget(new Vector3(cx, mid, cz - wide * 0.8));
    const lx = s * 0.55 + c * 0.6, lz = -c * 0.55 + s * 0.6, l = Math.hypot(lx, 0.75, lz), n = dark ? 1 : 0; sun.direction.set(-lx / l, -0.75 / l, -lz / l);
    sky.diffuse = n ? new Color3(0.34, 0.42, 0.62) : new Color3(0.86, 0.92, 0.94); sky.groundColor = n ? new Color3(0.22, 0.25, 0.38) : new Color3(0.62, 0.58, 0.54); sky.intensity = n ? 0.95 : 1.05; sun.diffuse = n ? new Color3(0.55, 0.66, 0.95) : new Color3(1, 0.94, 0.82); sun.intensity = n ? 0.6 : 0.95; scene.clearColor = new Color4(0, 0, 0, 0);
    // The drawing reads the light of the hour from one shared place, so it is lent out for one picture.
    const was = { ...env }, lamps = env.lampAt.slice(), tones = env.lampTone?.slice?.(); Object.assign(env, { wet: 0, snow: 0, wind: 0, time: time / 1000, night: n, sunPower: n ? 0.28 : 0.95, full: 1.05, skyR: n ? 0.12 : 0.62, skyG: n ? 0.15 : 0.74, skyB: n ? 0.24 : 0.76, sunX: lx / l, sunY: 0.75 / l, sunZ: lz / l, pixel: 2 * Math.tan(FOV / 2) / Math.max(1, engine.getRenderHeight()) }); env.lampAt.fill(0);
    try { people.update({ dt, now: time, rate: 1, running: true, eye: camera.position, tide: -20, self: null }); things.update(dt, time / 1000, people.hold); worn.update(dt, time, 1, camera.position); glows.update(dt, camera.position); scene.render(); } finally { Object.assign(env, was); env.lampAt.set(lamps); if (tones) env.lampTone.set(tones); }
  };
  canvas.addEventListener('pointerdown', (e) => { id = e.pointerId; x = e.clientX; try { canvas.setPointerCapture(id); } catch { /* Gone already. */ } }); canvas.addEventListener('pointermove', (e) => { if (e.pointerId === id) { yaw += (e.clientX - x) * 0.011; x = e.clientX; } }); const up = (e: PointerEvent): void => { if (e.pointerId === id) id = -1; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  raf = requestAnimationFrame(frame);
  return { root, show(q) { const same = o && JSON.stringify(o.forms.map((f) => f.name)) === JSON.stringify(q.forms.map((f) => f.name)); o = q; if (!same) { at = 0; move = 'stands'; yaw = FACING; hold = HOLD; } fresh = true; buttons(); }, end() { cancelAnimationFrame(raf); worn.clear(); people.clear(); things.clear(); scene.dispose(); engine.dispose(); } };
}
