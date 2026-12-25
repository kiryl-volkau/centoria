// Material operations shared by hands, bench programs, weather and gifts. Mass is conserved and scrap is recorded.
import type { Id, Vec3 } from '../shared/units.ts';
import type { Link, Person, Thing } from './state.ts';
import type { World } from './world.ts';
import { DENSITY, extents, volume } from './catalog.ts';
import { makeThing } from './found.ts';
import { add, clamp, newId, quatInv, rotate, sub } from './util.ts';
import { learning } from './peoples.ts';
import { quickOf } from './wits.ts';
import { pieceOf, worked } from './cutting.ts';
import { shapeOf, zeroOf } from './shaping.ts';

export type Axis = 'length' | 'width' | 'height';
export const spawn = (w: World, model: Thing['model'], pos: Vec3, extra: Partial<Thing> = {}): Thing => { const t = makeThing(extra.id ?? newId('th'), model, pos, extra); t.madeT = w.now; w.store.put('thing', t); w.physics.sync(t.id, true); return t; };

/** Divide one solid piece. Returns the new pieces, or a reason that a person could notice. */
export function cut(w: World, t: Thing, axis: Axis, at: number, kerf: number, by: Id | undefined, how: string, parent?: number): Thing[] | string {
  if (!['pine', 'driftwood', 'cloth', 'fiber', 'leather', 'paper', 'clay', 'plastic', 'copper'].includes(t.material)) return 'It is too hard to cut this way.';
  if ([...w.store.t.link.values()].some((l) => l.kind !== 'wire' && (l.a === t.id || l.b === t.id))) return 'It is fastened to something else.';
  if (t.device || t.holds || t.portions !== undefined && t.model !== 'cloth') return 'It cannot be cut into useful pieces.';
  const e = extents(t.shape), total = t.mass, k = axis === 'length' ? 0 : axis === 'height' ? 1 : 2;
  const boxOf = (s: Vec3, offset: Vec3, share: number): Thing => {
    const long = Math.max(...s);
    const model: Thing['model'] = t.model === 'cloth' ? 'cloth' : long < 0.5 ? 'offcut' : s[1]! < 0.08 || s[2]! < 0.08 ? 'plank' : 'part';
    const name = model === 'cloth' ? 'a piece of cloth' : model === 'offcut' ? 'an offcut' : model === 'plank' ? 'a plank' : 'a beam';
    return spawn(w, model, add(t.pos, rotate(t.quat, offset)), { name, shape: { type: 'box', size: s }, material: t.material, mass: share, wet: t.wet, quat: t.quat, ...(by ? { madeBy: by } : {}), tint: t.tint });
  };
  let out: Thing[]; let scrap = 0;
  if (t.shape.type === 'box' && t.shape.worked) {
    // A piece with holes and outlines keeps them on both sides of the saw.
    const L = e[k]!, r = worked(pieceOf(t.shape)!, zeroOf(t), { do: 'cut', axis, at: axis === 'width' ? L - at : at }, t.material); if (typeof r === 'string') return r.charAt(0).toUpperCase() + r.slice(1) + '.'; const V = t.shape.worked.v;
    out = [{ piece: r.out.piece, at: r.out.at }, r.out.rest!].map((x) => spawn(w, 'part', add(t.pos, rotate(t.quat, x.at)), { name: t.name, shape: shapeOf(x.piece), material: t.material, mass: (total * x.piece.v) / V, wet: t.wet, quat: t.quat, ...(by ? { madeBy: by } : {}), tint: t.tint })); scrap = total - out.reduce((n, x) => n + x.mass, 0); w.destroy(t, 'cut');
  } else if (t.shape.type === 'cylinder' && axis !== 'length') {
    // Slabbing a round log leaves two squared halves and waste.
    const r = t.shape.radius, L = t.shape.length, size: Vec3 = [L, r * 0.8 - kerf / 2, r * 1.6];
    const m = size[0] * size[1] * size[2] * (total / volume(t.shape)); scrap = total - 2 * m;
    w.destroy(t, 'cut'); out = [boxOf(size, [0, r * 0.4, 0], m), boxOf(size, [0, -r * 0.4, 0], m)];
  } else if (t.shape.type === 'box' || t.shape.type === 'cylinder') {
    const L = e[k]!;
    if (!(at > 0.02 && at < L - kerf - 0.02)) return 'There is not enough material on one side of that line.';
    const rest = L - at - kerf, density = total / volume(t.shape); scrap = total * (kerf / L);
    if (t.shape.type === 'cylinder') {
      const r = t.shape.radius, part = (length: number, off: number): Thing => spawn(w, length < 0.5 ? 'offcut' : 'log', add(t.pos, rotate(t.quat, [off, 0, 0])), { name: length < 0.5 ? 'a short round' : t.name, shape: { type: 'cylinder', radius: r, length }, material: t.material, mass: Math.PI * r * r * length * density, wet: t.wet, quat: t.quat, ...(by ? { madeBy: by } : {}), tint: t.tint });
      w.destroy(t, 'cut'); out = [part(at, -L / 2 + at / 2), part(rest, L / 2 - rest / 2)];
    } else {
      const piece = (n: number, centre: number): Thing => { const s: Vec3 = [...e]; s[k] = n; const o: Vec3 = [0, 0, 0]; o[k] = centre; return boxOf(s, o, total * (n / L)); };
      w.destroy(t, 'cut'); out = [piece(at, -L / 2 + at / 2), piece(rest, L / 2 - rest / 2)];
    }
  } else return 'It will not hold still for a cut like that.';
  w.effect({ kind: 'sawdust', pos: t.pos });
  w.store.emit({ kind: 'thing.cut', filter: 'work', text: `${w.person(by)?.name ?? 'Nobody'} cut ${t.name} into ${out.length} pieces by ${how}. ${scrap.toFixed(2)} kg became scrap`, people: by ? [by] : [], things: [t.id, ...out.map((o) => o.id)], pos: t.pos, ...(parent ? { parent } : {}) });
  if (scrap > 1) spawn(w, 'firewood', add(t.pos, [0.5, 0, 0.3]), { name: 'a heap of waste wood', mass: scrap, fuel: scrap });
  return out;
}

/** Fasten two pieces where they are now. */
export function join(w: World, a: Thing, b: Thing | null, kind: 'lashing' | 'rigid' | 'pivot', quality: number, by: Id | undefined, axis?: Vec3, /** Where the pin goes, if that is not simply where they touch. */ pin?: Vec3): Link | string {
  const at: Vec3 = pin ? pin : b ? touchPoint(a, b) : [a.pos[0], a.pos[1] - extents(a.shape)[1] / 2, a.pos[2]];
  if (b && gap(a, b) > 0.4) return 'They do not touch. One has to be set against the other first.';
  if (b && w.assembly(a.id).some((x) => x.id === b.id) && [...w.store.t.link.values()].some((l) => (l.a === a.id && l.b === b.id) || (l.a === b.id && l.b === a.id))) quality *= 1.2;
  const base = { lashing: 2600, rigid: 4200, pivot: 3400 }[kind];
  const link: Link = { id: newId('ln'), kind, a: a.id, b: b?.id ?? null, pa: rotate(quatInv(a.quat), sub(at, a.pos)), pb: b ? rotate(quatInv(b.quat), sub(at, b.pos)) : at, strength: base * clamp(quality, 0.4, 1.4), strain: 0, wear: 0, ...(axis ? { axis: rotate(quatInv(a.quat), axis) } : {}), ...(by ? { by } : {}) };
  w.store.put('link', link); w.physics.addLink(link); w.physics.wake(a.id); if (b) w.physics.wake(b.id);
  w.touchThing(a); if (b) w.touchThing(b);
  return link;
}
const inBox = (t: Thing, p: Vec3): Vec3 => { const e = extents(t.shape), l = rotate(quatInv(t.quat), sub(p, t.pos)); return add(t.pos, rotate(t.quat, [clamp(l[0], -e[0] / 2, e[0] / 2), clamp(l[1], -e[1] / 2, e[1] / 2), clamp(l[2], -e[2] / 2, e[2] / 2)])); };
function touchPoint(a: Thing, b: Thing): Vec3 { let p = b.pos; for (let i = 0; i < 6; i++) p = inBox(b, inBox(a, p)); const q = inBox(a, p); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2]; }
export function gap(a: Thing, b: Thing): number { let p = b.pos; for (let i = 0; i < 6; i++) p = inBox(b, inBox(a, p)); const q = inBox(a, p); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }

/** Top of a thing if a person could stand or put something there. */
export function topOf(t: Thing): number { const e = extents(t.shape); const h = Math.abs(rotate(t.quat, [1, 0, 0])[1]) * e[0] + Math.abs(rotate(t.quat, [0, 1, 0])[1]) * e[1] + Math.abs(rotate(t.quat, [0, 0, 1])[1]) * e[2]; return t.pos[1] + h / 2; }
export const floating = (w: World, t: Thing): boolean => !t.held && !t.inside && t.pos[1] < 0.9 + w.space.surface(t.pos[0], t.pos[2]) && w.terrain.height(t.pos[0], t.pos[2]) < w.space.surface(t.pos[0], t.pos[2]) - 0.2;

/** Clean a container of portions by an amount. Returns what was actually taken. */
export function consume(w: World, t: Thing, n: number): number {
  const had = t.portions ?? 0, take = Math.min(had, n);
  if (had > 0) t.mass = Math.max(0.05, t.mass * (1 - (take / had) * 0.9));
  t.portions = had - take;
  if (t.portions <= 0.001) { if (['food', 'seed', 'herb', 'rope', 'cord_reel', 'fastener', 'wire', 'sheet'].includes(t.model)) w.destroy(t, 'used up'); else t.portions = 0; }
  w.touchThing(t);
  return take;
}
export const density = (t: Thing): number => t.mass / volume(t.shape) || DENSITY[t.material];
export const practised = (p: Person, skill: string): number => clamp((p.skills[skill] ?? 0) / 40, 0, 1);
/** What else follows from practice. mastery.ts fills this in. */
export const HANDS: { deepen?: (w: World, p: Person, skill: string, amount: number) => void } = {};
export function practise(w: World, p: Person, skill: string, amount = 1): void { amount *= learning(p, skill); p.skills[skill] = (p.skills[skill] ?? 0) + amount * quickOf(p, skill); HANDS.deepen?.(w, p, skill, amount); w.touch(p); }
