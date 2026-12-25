// What the page is given of modules: which semblances somebody or something wears, by key, and the semblance itself for whoever asks for its key.
import type { Semblance } from '../shared/semblance.ts';
import { semblanceKey } from '../shared/semblance.ts';
import type { PersonView } from '../shared/scene.ts';
import type { Id } from '../shared/units.ts';
import type { Person } from './state.ts';
import type { World } from './world.ts';
import { shown } from './module-acts.ts';
import { formsOn, withModules } from './modules.ts';
import { MODULES } from './modules-switch.ts';

/** A semblance never changes under its key, so the page may keep it for ever. */
const all = new Map<string, Semblance>(), keys = new WeakMap<Semblance, string>();
export function keyOf(s: Semblance): string { let k = keys.get(s); if (!k) { k = semblanceKey(s); keys.set(s, k); all.set(k, s); } return k; }
export function semblanceAt(w: World, key: string): Semblance | undefined { if (!all.has(key)) for (const v of w.store.t.strange.values()) if (v.is === 'wish') for (const f of v.mod?.forms ?? []) keyOf(f.semblance); return all.get(key); }
/** The looks and the movement of somebody. An onlooker learns nothing from it that they would not see. */
export function guised(w: World, p: Person): Pick<PersonView, 'guise' | 'act'> {
  if (!MODULES.on) return {}; const keys_ = formsOn(w, p).flatMap(({ part, id }) => { const f = part.m.forms.find((x) => x.id === id); return f ? [keyOf(f.semblance)] : []; }).slice(-4), a = shown.get(p), now = a && w.now - a.t < Math.max(a.ms, 1500) + 500 ? a : undefined;
  return { ...(keys_.length ? { guise: keys_ } : {}), ...(now ? { act: { move: now.move, t: now.t, ms: now.ms, ...(now.with ? { with: now.with } : {}) } } : {}) };
}
/** What a thing of a module looks like: the form it was made with, and another one while somebody it was meant for holds it. */
const made = new WeakMap<World, { wall: number; ids: Set<Id> }>();
/** For the view of a thing, a plant or a building on its way to the page. */
export const guisedAs = <T extends { id: Id; guise?: string }>(w: World, x: T): T => { const g = guiseOf(w, x.id); return g ? { ...x, guise: g } : x; };
export function guiseOf(w: World, id: Id): string | undefined { if (!MODULES.on) return undefined; let c = made.get(w); if (!c || Date.now() - c.wall > 1000) made.set(w, c = { wall: Date.now(), ids: new Set(withModules(w).flatMap((v) => (v.made ?? []).map((x) => x.id))) }); if (!c.ids.has(id)) return undefined; for (const v of withModules(w)) { const m = v.made?.find((x) => x.id === id), k = m && v.mod.makes.find((x) => x.id === m.make); if (!k) continue; const p = w.person(w.thing(id)?.held?.person), awake = p?.mods?.some((x) => x.id === v.id && x.way === 'holds'), f = v.mod.forms.find((x) => x.id === (awake ? k.form + '_awake' : k.form)) ?? v.mod.forms.find((x) => x.id === k.form); return f && keyOf(f.semblance); } return undefined; }
