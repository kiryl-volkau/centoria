// People who can rise into the air, and people who wear the body of an animal with their own mind in it.
// Flying is work: it tires, it needs open sky over one's head, and whoever loses it up there falls. An animal's body has no hands and no words.
import { MINUTE, SECOND, type Id, type Vec3 } from '../shared/units.ts';
import type { Step } from '../shared/mind.ts';
import type { CreatureForm, Motion } from '../shared/scene.ts';
import type { Person } from './state.ts';
import type { World } from './world.ts';
import { described } from './form.ts';
import { drop, stop } from './life.ts';
import { MANNERS } from './boons.ts';
import { fall } from './powers.ts';
import { VERBS, cap, leaveDesk, letGo, placeOf, rise } from './verbs.ts';
import { spawn } from './matter.ts';
import { SHAPES } from './laid.ts';
import { clamp, fromBearing, yawTowards } from './util.ts';

export interface Guise { /** One of the animals people keep, or any other body. */ kind?: 'hen' | 'goat' | 'cat' | 'dog'; form?: CreatureForm; t: number; /** The program that laid it, or the module whose form it is. */ by: Id; /** Who saw it happen and so knows who it is. */ saw: Id[];
  /** The form of a module, by its id. The page draws that one from its semblance. */ as?: string; /** What anybody calls such a body. */ name?: string; /** What it does in place of words, after its name. */ cries?: string; tall?: number; /** What of a person is left to it. */ keeps?: readonly ('words' | 'hands')[]; /** The body another gift had put on them before. */ under?: Guise }
const flies = (w: World, p: Person): boolean => !p.visitor && !!w.lasting.get(p.id)?.fly;
/** Metres a second across and upward, metres of clear air above everything on the way, and metres that one part in a hundred of their strength carries them. */
const ACROSS = 11, UP = 4, CLEAR = 9, FAR = 40;
/** The highest of what stands or lies at a place. */
const over = (w: World, x: number, z: number): number => { const top = w.space.top(x, z); return Math.max(w.terrain.height(x, z), w.space.surface(x, z), top > -50 ? top : -99); };
/** Open ground nearest to a place, never a roof and never inside. */
function landing(w: World, x: number, z: number): [number, number] | undefined { for (const r of [0, 4, 9, 16, 28]) for (let i = 0; i < (r ? 10 : 1); i++) { const a = x + Math.cos(i * 0.628) * r, b = z + Math.sin(i * 0.628) * r, s = w.space.stand(a, b, 3); if (s && !w.space.insideOf(s[0], s[1]) && w.space.top(s[0], s[1]) < -50 && w.space.depth(s[0], s[1]) < 0.4) return [s[0], s[1]]; } return undefined; }
function soar(w: World, p: Person, s: Step): { ms: number; data?: Record<string, unknown> } | string {
  const from = w.at(p), high = w.aloft(p), roof = high < 0.5 && (p.inside || w.space.insideOf(from[0], from[2])); if (roof) return 'There is a roof over you. You can only rise under the open sky.'; if (p.carriedBy || p.posture === 'collapsed') return 'Your body cannot do that now.'; if (p.body.energy < 14 && high < 0.5) return 'You are too tired to rise into the air.';
  const dest = s.target ? placeOf(w, p, s.target) : undefined; if (s.target && !dest) return 'You no longer know where that is.'; const far = clamp(s.amount ?? 60, 5, 4000), dir = s.bearing !== undefined ? fromBearing(s.bearing) : undefined, goal: [number, number] = dest ? [dest[0], dest[2]] : dir ? [from[0] + dir[0] * far, from[2] + dir[1] * far] : [from[0], from[2]], whole = Math.hypot(goal[0] - from[0], goal[1] - from[2]);
  // Whoever has not the strength for all of the way comes down before the end of it, but never over open water.
  const most = Math.max(0, p.body.energy - 9) * FAR; let share = whole > most ? most / whole : 1, end: [number, number] | undefined; for (; share > 0.04 && !end; share -= whole > 400 ? 0.05 : 0.12) end = landing(w, from[0] + (goal[0] - from[0]) * share, from[2] + (goal[1] - from[2]) * share); if (whole < 1) end = landing(w, from[0], from[2]); if (!end) return whole > most ? 'You have not the strength to get across that without resting.' : 'You can see no place to come down.';
  const d = Math.hypot(end[0] - from[0], end[1] - from[2]), n = Math.max(1, Math.ceil(d / 12)); let top = Math.max(from[1], over(w, from[0], from[2])); for (let i = 0; i <= n; i++) top = Math.max(top, over(w, from[0] + ((end[0] - from[0]) * i) / n, from[2] + ((end[1] - from[2]) * i) / n)); const y = Math.max(from[1], top + (whole < 1 ? 14 : CLEAR)), down = w.space.ground(end[0], end[1]), yaw = d > 0.5 ? yawTowards(end[0] - from[0], end[1] - from[2]) : p.yaw;
  if (p.seat) { leaveDesk(w, p); p.seat = undefined; } p.riding = undefined; p.rideAt = undefined; p.inside = undefined; p.posture = 'stand'; p.anim = 'idle';
  const lerped = (f: number, h: number): Vec3 => [from[0] + (end[0] - from[0]) * f, h, from[2] + (end[1] - from[2]) * f], lean = d > 40 ? 12 / d : 0.3, points: Motion['points'] = []; let t = w.now; const to = (pos: Vec3, sec: number): void => { t += Math.max(200, sec * SECOND); points.push({ t: Math.round(t), pos, yaw }); };
  points.push({ t, pos: from, yaw }); to(lerped(lean, y), Math.max((y - from[1]) / UP, (d * lean) / ACROSS)); if (d > 40) to(lerped(1 - lean, y), (d * (1 - 2 * lean)) / ACROSS); if (whole < 1) to([from[0], y, from[2]], 12); to([end[0], down, end[1]], Math.max((y - down) / UP, (d * lean) / ACROSS));
  p.motion = { actor: p.id, anim: 'idle', points }; p.body.energy = Math.max(4, p.body.energy - 3 - d / FAR); w.touch(p); w.onMotion(p.motion);
  const l = w.lasting.get(p.id)!, often = (l.wateredT ?? -1e12) > w.now - 30 * MINUTE; l.wateredT = w.now; if (high < 0.5) w.happen({ kind: 'power.worked', filter: 'people', text: p.name + ' rose into the air', people: [p.id], pos: from }, { sight: 110, ...(often ? {} : { interrupt: 'something_unfamiliar' as const, salience: 0.9, cues: ['air', p.id] }), tell: (q, saw) => (saw && q.id !== p.id ? cap(w.nameFor(q, p)) + ' rises from the ground into the air' + (d > 5 ? ' and flies away, ' + w.where(q, [end[0], down, end[1]]).replace(/^.* to /, 'to ') : '') + '.' : null) });
  return { ms: Math.round(t) - w.now, data: share < 0.88 && whole > 60 ? { stopped: 'tired', far: true } : {} };
}
/** On foot as ever, unless they choose the air, are in it already or have no other way. */
const NO_WAY = /no way to walk|water between|The water begins/, walk = VERBS.go!.begin;
VERBS.go!.begin = (w, p, s) => {
  if (s.manner !== 'fly' && !flies(w, p)) return walk(w, p, s); if (!flies(w, p)) return 'You cannot fly.'; if (s.manner === 'fly' || w.aloft(p) > 0.5) return soar(w, p, s);
  const r = walk(w, p, s); if (typeof r !== 'string' || !NO_WAY.test(r)) return r; const up = soar(w, p, s); return typeof up === 'string' ? r : up;
};
/** The manners of a step that only this person has. Everybody else never reads of them. */
const ways = (w: World, p: Person, verb: string): string[] => (verb === 'go' && flies(w, p) ? ['fly'] : verb === 'gift' ? MANNERS.slice(0, p.granted?.length ?? 0) : []);
/** What they know of themselves while it lasts. */
export const bodyNow = (w: World, p: Person): string[] => [...(flies(w, p) ? ['You can rise into the air and fly: go with manner fly to a place, or along a bearing. It tires you.'] : []), ...(p.guise ? ['You have the body of ' + shapeName(p.guise) + '. You think as you always did' + (handless(p) || wordless(p) ? ', but you have ' + [...(handless(p) ? ['no hands'] : []), ...(wordless(p) ? ['no words, only the voice of such an animal'] : [])].join(' and ') : '') + '.'] : []), ...(p.bare && !p.guise ? ['You have nothing on but a shirt, and your feet are bare. Your clothes lie where your body changed.'] : [])];
/** Whoever hangs in the air and does nothing comes down by themselves, and whoever loses their senses up there falls. */
const hung = new WeakMap<Person, number>();
export function airborne(w: World): void {
  for (const [id, l] of w.lasting) { if (!l.fly) continue; const p = w.store.t.person.get(id); if (!p || p.visitor || p.carriedBy || p.motion && w.now < p.motion.points.at(-1)!.t && w.conscious(p) || w.aloft(p) < 0.4) { if (p) hung.delete(p); continue; }
    if (!w.conscious(p)) { grounded(w, p); continue; } const since = hung.get(p) ?? w.now; hung.set(p, since); if (w.now - since > 20 * SECOND) { hung.delete(p); grounded(w, p, true); } }
}
/** Down to the ground, softly or not. */
export function grounded(w: World, p: Person, gently = false): void { if (p.motion) w.halt(p); fall(w, p, undefined, gently); w.touch(p); if (w.conscious(p)) w.onIdle(p.id); }

// ---------------------------------------------------------------- the body of an animal
const shapeName = (g: Guise): string => (g.name ? g.name : g.form ? described(g.form) : 'a ' + (g.kind ?? 'cat'));
/** Whoever has such a body has no hands, no words. */
export const handless = (p: Person): boolean => !!p.guise && !p.guise.keeps?.includes('hands'), wordless = (p: Person): boolean => !!p.guise && !p.guise.keeps?.includes('words');
/** Clothes and whatever they carried stay where it happened. Whoever sleeps goes on sleeping in the other body. */
export function wear(w: World, p: Person, o: Pick<Guise, 'kind' | 'form' | 'as' | 'name' | 'cries' | 'tall' | 'keeps'> & { /** Who has seen it before and knows. */ saw?: readonly Id[]; /** The clothes do not change with them. */ sheds?: boolean }, by: Id): string | undefined {
  if (!p.alive || p.being || p.visitor && !o.as) return 'That can only be done to living people of this world.'; const at = w.at(p), was = new Map(w.humans().filter((q) => q.id !== p.id && w.canSee(q, at, 60)).map((q) => [q.id, w.nameFor(q, p)])); const { saw = [], sheds, ...body } = o, under = o.as && p.guise && !p.guise.as ? p.guise : p.guise?.under;
  // Whom they carry stands beside them, on the same raft if there is one, and nobody goes on carrying them.
  const held = w.person(p.grip?.target), raft = p.riding, aboard = p.rideAt; if (held?.carriedBy === p.id) { letGo(w, p); if (raft) { held.riding = raft; held.rideAt = aboard && [aboard[0], aboard[1], aboard[2]]; held.pos = [...at]; } else { const s = w.space.stand(at[0], at[2], 4, at[1]); if (s) held.pos = [s[0], w.space.ground(s[0], s[1], at[1]), s[1]]; held.inside = p.inside; } w.touch(held); }
  const bearer = w.person(p.carriedBy); if (bearer?.grip?.target === p.id) letGo(w, bearer);
  const other = w.person(p.talk?.with); if (other?.talk?.with === p.id) { other.talk = undefined; w.touch(other); } p.talk = undefined; leaveDesk(w, p);
  if (!p.asleep) { const sat = !!p.seat || p.posture === 'sit'; stop(w, p); if (sat && !raft) rise(w, p); p.seat = undefined; if (!w.aloft(p) && !w.swimming(p) && p.posture !== 'collapsed') p.posture = 'stand'; if (p.posture !== 'swim') p.anim = 'idle'; } drop(w, p, 'all');
  if (sheds && !p.visitor && !p.bare) { const heap = spawn(w, 'cloth', [at[0] + 0.4, at[1] + 0.15, at[2]], { name: 'a heap of clothes', mass: 1.5, shape: { type: 'box', size: [0.55, 0.16, 0.42] } }); w.physics.rest(heap.id); p.bare = { heap: heap.id, t: w.now }; }
  p.guise = { ...body, t: w.now, by, saw: [...new Set([...saw, ...(p.guise?.saw ?? []), ...was.keys()])], ...(under ? { under } : {}) }; w.touch(p); const n = shapeName(p.guise); w.happen({ kind: 'power.worked', filter: 'people', text: p.name + ' took the shape of ' + n, people: [p.id], pos: at }, { sight: 60, interrupt: 'something_unfamiliar', salience: 0.95, cues: ['creature', p.id], tell: (q, saw) => (saw && q.id !== p.id ? cap(was.get(q.id) ?? 'somebody') + ' changes before your eyes and is now ' + n + '.' : null) }); const s = 'Your body changes. You are ' + n + ' now, and you still think as yourself.'; w.tell(p, s); w.remember(p, s, { salience: 0.95 }); w.need(p); w.interrupt(p, 'always'); return undefined;
}
export function unwear(w: World, p: Person, quiet = false): boolean {
  const g = p.guise; if (!g) return false; const at = w.at(p), was = new Map(w.humans().filter((q) => q.id !== p.id && w.canSee(q, at, 60)).map((q) => [q.id, w.nameFor(q, p)])); p.guise = g.under; w.touch(p); if (quiet) return true;
  w.happen({ kind: 'power.worked', filter: 'people', text: p.name + ' has their own body again', people: [p.id], pos: at }, { sight: 60, interrupt: 'something_unfamiliar', salience: 0.95, cues: ['creature', p.id], tell: (q, saw) => (saw && q.id !== p.id ? cap(was.get(q.id) ?? 'the animal') + ' changes and is now ' + w.nameFor(q, p) + '.' : null) }); if (p.alive) { const s = 'You have your own body again.'; w.tell(p, s); w.remember(p, s, { salience: 0.8 }); w.need(p); w.interrupt(p, 'always'); } return true;
}
/** What a body without hands and words can still do. */
const PAWS = new Set(['go', 'follow', 'turn', 'sit', 'stand', 'lie_down', 'sleep', 'rest', 'wait', 'look', 'eat', 'drink', 'remember', 'gift', 'say', 'strike', 'answer']);
for (const [k, v] of Object.entries(VERBS)) { if (PAWS.has(k)) continue; const { offered, begin } = v; v.offered = (w, p) => !handless(p) && offered(w, p); v.begin = (w, p, s) => (handless(p) ? 'This body has no hands for that.' : begin(w, p, s)); }
/** Instead of words. */
export function voiceless(w: World, p: Person): boolean { if (!wordless(p)) return false; const n = shapeName(p.guise!), cries = p.guise!.cries; w.tell(p, 'You want to speak, and only the voice of an animal comes out. Nobody can make words of it.'); if (cries) w.effect({ kind: 'sound', sound: 'cry', pos: w.at(p), loudness: 0.4 }); w.happen({ kind: 'animal.cried', filter: 'people', text: p.name + ' cried out with the voice of ' + n, people: [p.id], pos: w.at(p) }, { sight: 0.1, sound: 25, tell: (q) => (q.id === p.id ? null : cap(w.nameFor(q, p)) + ' ' + (cries ?? 'cries out') + ', ' + w.where(q, w.at(p)) + '.') }); return true; }
Object.assign(SHAPES, { ways, voiceless, named: shapeName, now: bodyNow, wear, unwear, grounded });
