// What becomes of the dead: who lies at rest, what sea and weather take, and how an old grave fades.
import { DAY, type Id } from '../shared/units.ts';
import type { Person, Structure, Thing } from './state.ts';
import { fullName } from './names.ts';
import type { World } from './world.ts';
import { dist2, hash } from './util.ts';

const BOARD = 'a small board at a grave';
/** Days a body can still be found and buried, on land and in the water. */
const LIES = 6.9 * DAY, FLOATS = DAY;
/** Wear in a year. Somebody still comes to a grave whose dead they knew. */
const KEPT = 0.006, LEFT = 0.022, BLANK = 0.6;

const dead = (w: World): Person[] => [...w.store.t.person.values()].filter((q) => !q.alive && !q.being && !q.visitor);
const boards = (w: World, g: Structure): Thing[] => [...w.around(g.pos, 2)].filter((t) => t.name === BOARD && !t.gone && dist2(t.pos, g.pos) < 1.5);
/** A grave that is no longer there would be looked for in vain, and it takes the room of a place that is. */
function forget(w: World): void { for (const p of w.humans()) { const left = p.places.filter((x) => !x.id.startsWith('st_') || !/\bgrave\b/.test(x.name) || w.store.t.structure.has(x.id)); if (left.length < p.places.length) { p.places = left; w.touch(p); } } }
function close(w: World, graves: Structure[]): void {
  if (!graves.length) return; const ids = new Set(graves.map((g) => g.id));
  for (const g of graves) { for (const t of boards(w, g)) w.destroy(t, 'rotted'); w.store.drop('structure', g.id); } for (const q of dead(w)) if (q.inside && ids.has(q.inside)) { q.inside = undefined; w.touch(q); } forget(w); w.space.rebuild();
}

/** Once a day. Nobody is ever dug up again: whoever was laid to rest stays so when nothing marks the place any more. */
export function rest(w: World): void {
  const all = dead(w);
  for (const q of all) {
    if (q.laid) continue; const age = w.now - (q.diedT ?? w.now), c = w.person(q.carriedBy); if (c && (!c.alive || c.grip?.target !== q.id)) { q.pos = w.at(q); q.carriedBy = undefined; w.touch(q); }
    const at = w.at(q), sea = w.space.depth(at[0], at[2]) > 0.55, open = [...w.store.t.structure.values()].filter((s) => s.holds === q.id); if (q.carriedBy || age < (sea ? FLOATS : open.length ? 2 * LIES : LIES)) continue;
    q.laid = { t: w.now, how: sea ? 'sea' : 'ground' }; q.inside = undefined; w.touch(q); close(w, open);
    w.store.emit({ kind: 'person.unburied', filter: 'people', text: sea ? 'The sea kept the body of ' + fullName(q) : 'Nobody buried ' + fullName(q) + '. Grass has grown over the place', people: [q.id], pos: at });
  }
  const dear = new Set<Id>(); for (const p of w.humans()) { for (const x of [...p.parents, ...p.partners]) dear.add(x); for (const [x, t] of Object.entries(p.ties ?? {})) if (t.closeness > 0.3) dear.add(x); } for (const q of all) if (q.parents.some((x) => w.person(x)?.alive)) dear.add(q.id);
  const year = w.store.meta.calendar.daysPerYear || 4, today = Math.floor(w.now / DAY), gone: Structure[] = [];
  for (const g of [...w.store.t.structure.values()]) {
    if (g.kind !== 'grave' || (g.built ?? 1) < 1 || (today + hash(g.id)) % year) continue; const was = g.wear, q = w.person(g.holds); g.wear = Math.min(1, was + (q && dear.has(q.id) ? KEPT : LEFT)); w.store.touch('structure', g.id);
    if (was < BLANK && g.wear >= BLANK && q) { for (const t of boards(w, g)) w.destroy(t, 'rotted'); g.name = 'an old grave'; w.store.emit({ kind: 'grave.faded', filter: 'places', text: 'The board over the grave of ' + fullName(q) + ' has rotted away', people: [q.id], pos: g.pos, site: g.island }); }
    if (g.wear >= 1) { gone.push(g); w.store.emit({ kind: 'grave.weathered', filter: 'places', text: q ? 'The mark over ' + fullName(q) + ' has crumbled and the ground has closed' : 'An old grave has crumbled and the ground has closed', people: q ? [q.id] : [], pos: g.pos, site: g.island }); }
  }
  close(w, gone);
}

/** Worlds from before kept digging up whoever had lost their mark, and two people could dig for one. The first burial counts. What was written down of the others stays. */
export function settleGraves(w: World): void {
  forget(w);
  const all = new Map(dead(w).filter((q) => !q.laid).map((q) => [q.id, q])); if (!all.size) return;
  const first = new Map<Id, number>(), made = new Map<Id, Id[]>(), faded = new Set<Id>();
  for (const r of w.store.db.prepare("SELECT t, kind, v FROM event WHERE kind IN ('person.buried', 'grave.weathered', 'person.returned') ORDER BY seq").iterate() as Iterable<{ t: number; kind: string; v: string }>) {
    const e = JSON.parse(r.v) as { people: Id[]; things: Id[] }; if (r.kind === 'person.returned') { const back = e.people[0]!; first.delete(back); made.delete(back); faded.delete(back); continue; } const id = r.kind === 'person.buried' ? e.people[1] : e.people[0]; if (!id || !all.has(id)) continue; if (r.kind === 'grave.weathered') { faded.add(id); continue; } if (!first.has(id)) first.set(id, r.t); made.set(id, [...(made.get(id) ?? []), ...e.things]);
  }
  const drop = new Set<Id>(); let extra = 0;
  for (const [id, t] of first) {
    const q = all.get(id)!, graves = [...w.store.t.structure.values()].filter((s) => s.holds === id).sort((a, b) => Number((b.built ?? 1) >= 1) - Number((a.built ?? 1) >= 1)), keep = faded.has(id) ? undefined : graves[0];
    q.laid = { t, how: 'grave' }; if (keep) { q.inside = keep.id; keep.wear = Math.max(keep.wear, Math.min(BLANK - 0.01, (w.now - t) / w.year * KEPT)); w.store.touch('structure', keep.id); } else q.inside = undefined; w.touch(q);
    for (const g of graves) if (g !== keep) { drop.add(g.id); w.store.drop('structure', g.id); }
    let stands = false; for (const x of made.get(id)!) { const b = w.thing(x); if (!b) continue; if (keep && !stands && dist2(b.pos, keep.pos) < 1.5) { stands = true; continue; } w.destroy(b, 'taken away'); extra++; }
  }
  if (!drop.size && !extra) return; forget(w); w.space.rebuild();
  w.store.emit({ kind: 'world.mended', filter: 'operator', text: `${extra} boards and ${drop.size} graves that stood for a second burial were taken away. The record keeps every burial as it was written` });
}
