// The open country of an endless land: places somebody could go to, the news of them that is brought home, and water to drink on the way.
import type { Id, Vec3 } from '../shared/units.ts';
import type { Home } from '../shared/wide.ts';
import { PATCH, type LandMap } from '../shared/landmap.ts';
import { beyond } from '../shared/beyond.ts';
import { inDeeps } from '../shared/deeps.ts';
import { raceIn } from '../shared/races.ts';
import type { Person, Site } from './state.ts';
import { spawn } from './matter.ts';
import { cap } from './verbs.ts';
import type { World } from './world.ts';
import { bearingOf, chance, pointOf } from './util.ts';

const LOT = 640, STYLE: Record<Home['land'], Site['style']> = { open: 'pine', wood: 'forest', deep: 'cliff', dry: 'terrace' };
/** What the people of one home know between them: squares somebody of theirs has walked, and other places by their id. */
export interface Known { seen: Record<string, number>; met: Id[] }
const book = (w: World): Record<Id, Known> => (w.store.meta.known ??= {});
export const knownTo = (w: World, home: Id): Known => (book(w)[home] ??= { seen: {}, met: [] });
const homeOf = (w: World, p: Person): Id | undefined => w.store.t.structure.get(p.home ?? '')?.island;
/** Whether somebody has heard of a place, from their own feet or from their neighbours. */
export const heardOf = (w: World, p: Person, s: Id): boolean => { const h = homeOf(w, p); return h === s || p.places.some((x) => x.id === s) || !!h && !!w.store.meta.known?.[h]?.met.includes(s); };

/** Somewhere to walk to in open country, in a direction of one's own choice or whatever chance suggests. It gets a record of its own, like a shore that somebody reaches for the first time. */
export function onward(w: World, p: Person, bearing?: number, day = Math.floor(w.now / (3 * 86_400_000))): Site | undefined {
  const { wide } = w.terrain; if (!wide) return undefined; const at = w.at(p), fit = (q: Home): boolean => !w.store.meta.sites.some((s) => s.id !== q.id && Math.hypot(s.x - q.x, s.z - q.z) < 520);
  for (let n = 0; n < 6; n++) {
    const a = bearing !== undefined ? ((bearing + (chance(w.seed, p.id, day, 'to', n) - 0.5) * 70) * Math.PI) / 180 : chance(w.seed, p.id, day, 'way', n) * 6.283, r = 800 + 2000 * chance(w.seed, p.id, day, 'far', n) ** 1.4, x = at[0] + Math.sin(a) * r, z = at[2] - Math.cos(a) * r, i = Math.floor(x / LOT), j = Math.floor(z / LOT); let best: Home | undefined, d = Infinity;
    for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const q = wide.place(i + u, j + v); if (!q || !fit(q)) continue; const e = Math.hypot(q.x - x, q.z - z); if (e < d && Math.hypot(q.x - at[0], q.z - at[2]) > 450) { d = e; best = q; } } if (best) return record(w, best);
  }
  return undefined;
}
function record(w: World, q: Home): Site {
  const { meta } = w.store, old = meta.sites.find((s) => s.id === q.id); if (old) return old; let label = q.label; for (const k of ['New ', 'Far ', 'Little ', 'Upper ', 'Lower ', 'Outer ']) { if (!meta.sites.some((s) => s.label === label)) break; label = k + q.label; }
  const s: Site = { id: q.id, label, x: q.x, z: q.z, radius: q.radius, style: STYLE[q.land], settled: false, snow: 0, wetness: 0.3, names: [] }; meta.sites.push(s);
  meta.geo.lands.push({ id: s.id, style: s.style, x: s.x, z: s.z, cx: s.x, cz: s.z, radius: s.radius, on: wide_(w) }); return s;
}
const wide_ = (w: World): string => w.store.meta.geo.lands.find((l) => l.on !== undefined)!.on!;
/** The nearest home of whoever lives round here, seen by its smoke. */
const SMOKE = 620;

/** Rooms under the ground and the country of the dead have coordinates of their own, which are no part of the land anybody tells of. */
const elsewhere = (x: number, z: number): boolean => inDeeps(x, z) || beyond(x, z);
/** Now and then: where people are out in the country, what they pass and see there. */
export function roamed(w: World): void {
  if (!w.terrain.wide) return; const { meta } = w.store, lived = new Set<Id>(); for (const q of w.humans()) { const h = homeOf(w, q); if (h) lived.add(h); }
  for (const p of w.humans()) {
    const at = w.at(p), h = homeOf(w, p); if (!h || p.riding || elsewhere(at[0], at[2])) continue; const k = Math.floor(at[0] / PATCH) + ',' + Math.floor(at[2] / PATCH), own = meta.sites.find((s) => s.id === h), near = !!own && Math.hypot(own.x - at[0], own.z - at[2]) < own.radius + 200;
    if (near) { const b = knownTo(w, h).seen; b[k] ??= w.now; if (p.trail) told(w, p, h); continue; }
    if (!p.trail?.includes(k)) { (p.trail ??= []).push(k); if (p.trail.length > 400) p.trail.shift(); w.touch(p); }
    for (const s of meta.sites) if (lived.has(s.id) && s.id !== h && !p.places.some((x) => x.id === s.id) && Math.hypot(s.x - at[0], s.z - at[2]) < SMOKE + s.radius) { p.places.push({ id: s.id, name: s.label, x: s.x, z: s.z }); w.touch(p); const way = pointOf(bearingOf(s.x - at[0], s.z - at[2])); w.remember(p, 'On my way I saw smoke in the ' + way + '. People live there, in a place called ' + s.label + '.', { salience: 0.85, cues: [s.label.toLowerCase(), 'people', 'land'] }); w.tell(p, 'Smoke rises in the ' + way + '. People must live there.'); }
  }
  // Places nobody went to, or where nothing was left behind, need no record. The land there stays as it is.
  const used = new Set<Id>(); for (const q of w.living()) { used.add(q.island); const t = (q.routine as { trip?: { to: Id; from: Id } } | undefined)?.trip; if (t) used.add(t.to).add(t.from); } for (const s of w.store.t.structure.values()) if (s.island) used.add(s.island); for (const x of Object.values(book(w))) for (const id of x.met) used.add(id);
  const spare = meta.sites.filter((s) => s.id.startsWith('place_') && !used.has(s.id)).map((s) => s.id); if (spare.length) { meta.sites = meta.sites.filter((s) => !spare.includes(s.id)); for (let i = meta.geo.lands.length - 1; i >= 0; i--) if (spare.includes(meta.geo.lands[i]!.id)) meta.geo.lands.splice(i, 1); }
}
/** Back home, whoever is near hears what lies out there, and from then on the village knows it. */
function told(w: World, p: Person, h: Id): void {
  const k = knownTo(w, h), fresh = p.trail!.filter((x) => k.seen[x] === undefined), news = p.places.filter((x) => w.store.meta.sites.some((s) => s.id === x.id) && x.id !== h && !k.met.includes(x.id)); for (const x of fresh) k.seen[x] = w.now; for (const x of news) k.met.push(x.id); p.trail = undefined; w.touch(p); if (!news.length) return;
  const home = w.store.meta.sites.find((s) => s.id === h)!, lines = news.slice(0, 3).map((x) => { const far = Math.hypot(x.x - home.x, x.z - home.z); return x.name + ' lies in the ' + pointOf(bearingOf(x.x - home.x, x.z - home.z)) + ', ' + (far < 1600 ? 'less than half an hour' : far < 3400 ? 'the better part of an hour' : 'more than an hour') + ' on foot, and ' + (w.humans().some((q) => homeOf(w, q) === x.id) ? 'people live there' : 'nobody lives there'); });
  w.happen({ kind: 'journey.told', filter: 'places', text: p.name + ' told at home of ' + news.map((x) => x.name).join(', '), people: [p.id], pos: w.at(p), site: h }, { sight: 60, salience: 0.55, tell: (q) => cap(w.nameFor(q, p)) + ' is back and tells of the way: ' + lines.join('. ') + '.' });
}

const banks = new WeakMap<World, Map<string, Id | null>>();
/** The nearest place at a brook or a lake where somebody can kneel down and drink. */
export function stream(w: World, at: Vec3): { id: Id; pos: Vec3 } | undefined {
  const { wide } = w.terrain; if (!wide) return undefined; const all = banks.get(w) ?? banks.set(w, new Map()).get(w)!, k = Math.round(at[0] / 40) + ',' + Math.round(at[2] / 40), old = all.get(k); if (old === null) return undefined; const had = old ? w.thing(old) : undefined; if (had && !had.gone) return had; if (all.size > 3000) all.clear();
  let shut = 0; for (let r = 4; r < 210; r += r < 40 ? 6 : 12) for (let i = 0; i < 20; i++) {
    const a = i * 0.314, x = at[0] + Math.cos(a) * r, z = at[2] + Math.sin(a) * r, y = wide.water(x, z); if (y < 0.02 || w.terrain.height(x, z) > y - 0.02) continue;
    // Back from the water until the ground is hardly wet.
    let bx = x, bz = z; for (let k = 0; k < 24 && w.terrain.height(bx, bz) < wide.water(bx, bz) - 0.12; k++) { bx -= Math.cos(a) * 0.5; bz -= Math.sin(a) * 0.5; } const s = w.space.stand(bx, bz, 2.5); if (!s || w.terrain.height(s[0], s[1]) < y - 0.3 || Math.hypot(s[0] - x, s[1] - z) > 14) continue; if (!w.space.route(at, { x: s[0], z: s[1] }, 1.5)) { if (++shut > 5) { all.set(k, null); return undefined; } continue; }
    const l = Math.hypot(x - s[0], z - s[1]) || 1, px = s[0] + ((x - s[0]) / l) * 0.8, pz = s[1] + ((z - s[1]) / l) * 0.8, near = [...w.around([px, y, pz], 25)].find((t) => t.special?.kind === 'water'), t = near ?? spawn(w, 'boulder', [px, w.space.ground(px, pz) + 0.05, pz], { name: 'a flat stone at the edge of the water', fixed: true, special: { kind: 'water', data: {} }, shape: { type: 'sphere', radius: 0.35 } }); all.set(k, t.id); return t;
  }
  all.set(k, null); return undefined;
}

/** The land as its people know it, for the Keeper's map. What nobody has found is not in it. */
export function landMap(w: World): LandMap | undefined {
  const { wide } = w.terrain, { meta, t } = w.store; if (!wide) return undefined; const living = new Map<Id, number>(), of = new Map<Id, Id>(), houses = new Map<Id, number>(), kin = new Map<Id, Id>();
  for (const q of w.humans()) { const h = homeOf(w, q); if (h) { living.set(h, (living.get(h) ?? 0) + 1); of.set(q.id, h); } } for (const s of t.structure.values()) if (s.household) houses.set(s.island, (houses.get(s.island) ?? 0) + 1);
  const wild = (id: Id): boolean => id.startsWith('place_'), label = (id: Id): string => meta.sites.find((s) => s.id === id)?.label ?? '', seen = new Set(Object.values(meta.known ?? {}).flatMap((k) => k.met));
  // Whoever lives in a new place may be of another people than the land's own.
  const folk = (s: Site): string | undefined => { if (!wild(s.id)) return s.people; const n = new Map<string | undefined, number>(); for (const q of w.humans()) if (of.get(q.id) === s.id) { const k = q.look.blood && raceIn(q.look.blood); n.set(k, (n.get(k) ?? 0) + 1); } return [...n].sort((a, b) => b[1] - a[1])[0]?.[0]; };
  const homes = meta.sites.filter((s) => (!wild(s.id) || living.has(s.id)) && meta.geo.lands.some((l) => l.id === s.id && l.on !== undefined)).map((s) => { const k = meta.known?.[s.id]; return { id: s.id, label: s.label, x: s.x, z: s.z, living: living.get(s.id) ?? 0, ...(folk(s) ? { people: folk(s)! } : {}), seen: Object.keys(k?.seen ?? {}).map((x) => x.split(',').map(Number) as [number, number]).filter(([i, j]) => !elsewhere((i + 0.5) * PATCH, (j + 0.5) * PATCH)).flat(), met: k?.met ?? [] }; });
  for (const p of t.person.values()) { const o = p.home && t.structure.get(p.home); const from = o && wild(o.island) && p.places.find((x) => homes.some((h) => h.id === x.id))?.id; if (from && !kin.has(o.island)) kin.set(o.island, from); }
  const away = w.humans().flatMap((p) => { const trip = (p.routine as { trip?: { to: Id; from: Id; stage: string; t: number; follows?: boolean; with?: Id } } | undefined)?.trip; if (!trip || trip.follows) return []; const at = w.at(p), back = trip.to === of.get(p.id); return [{ id: p.id, name: p.name, x: at[0], z: at[2], from: trip.from, to: trip.to, toLabel: label(trip.to), back, guest: trip.stage === 'guest', with: w.humans().filter((q) => (q.routine as { trip?: { with?: Id } } | undefined)?.trip?.with === p.id).length, sinceT: trip.t }]; });
  return {
    seed: wide.seed, homes, away,
    places: meta.sites.filter((s) => wild(s.id) && !living.has(s.id) && (houses.has(s.id) || seen.has(s.id))).map((s) => { const from = kin.get(s.id); return { id: s.id, label: s.label, x: s.x, z: s.z, living: living.get(s.id) ?? 0, houses: houses.get(s.id) ?? 0, ...(from ? { from } : {}), ...(s.settledT !== undefined ? { sinceT: s.settledT } : {}) }; }),
    finds: Object.values(meta.deeps?.of ?? {}).flatMap((d) => { const who = d.known.filter((id) => of.has(id)); return who.length > 1 ? [{ id: d.id, kind: d.kind, x: d.x, z: d.z, known: [...new Set(who.map((id) => of.get(id)!))] }] : []; }),
  };
}
