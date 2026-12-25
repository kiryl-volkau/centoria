// Hens, goats, cats and dogs, kept and wild. Small bounded habits, no minds. Kept ones thrive with care and dwindle without it.
import { DAY, HOUR, MINUTE, SECOND, type Id, type Vec3 } from '../shared/units.ts';
import type { Anim, Motion } from '../shared/scene.ts';
import type { Person, Site, Thing } from './state.ts';
import type { World } from './world.ts';
import { lookOf, newPerson } from './found.ts';
import { KNOWN } from './animals-switch.ts';
import { spawn } from './matter.ts';
import { chance, clamp, dist2, newId, yawTowards } from './util.ts';

export type Beast = 'hen' | 'goat' | 'cat' | 'dog';
/** years: natural span. grown: age of an adult. most: how many of them one island feeds. young: the largest litter. every: days between litters. */
interface Kind { height: number; build: number; pace: number; years: number; grown: number; most: number; young: number; every: number; what: string; small: string }
const KINDS: Record<Beast, Kind> = {
  hen: { height: 0.42, build: 0.4, pace: 0.7, years: 8, grown: 0.5, most: 14, young: 3, every: 6, what: 'a hen', small: 'a chick' },
  goat: { height: 0.85, build: 0.5, pace: 0.9, years: 14, grown: 1, most: 11, young: 2, every: 9, what: 'a goat', small: 'a kid goat' },
  cat: { height: 0.3, build: 0.3, pace: 1.1, years: 14, grown: 0.8, most: 9, young: 3, every: 9, what: 'a cat', small: 'a kitten' },
  dog: { height: 0.6, build: 0.5, pace: 1.5, years: 13, grown: 1, most: 8, young: 3, every: 9, what: 'a dog', small: 'a puppy' },
};
export const isBeast = (p: Person): boolean => !!p.being && p.being.kind in KINDS;
const kindOf = (p: Person): Kind => KINDS[p.being!.kind as Beast];
const big = (s: string): string => s[0]!.toUpperCase() + s.slice(1);
export const beastName = (w: World, p: Person): string => (w.age(p) < kindOf(p).grown ? kindOf(p).small : isWild(p) ? kindOf(p).what.replace('a ', 'a wild ') : kindOf(p).what);
/** Shy of people and nobody's. */
export const isWild = (p: Person): boolean => (p.skills.wild ?? 0) > 0.5;
const makeWild = (p: Person, yes: boolean): void => { if (yes) p.skills.wild = 1; else delete p.skills.wild; p.being!.role = yes ? kindOf(p).what.replace('a ', 'a wild ') : kindOf(p).what; delete p.skills.alone; };
/** How well a kept animal has been looked after lately, 0 to 1. Cats and dogs find their own way among people. */
const careOf = (w: World, p: Person): number => (isWild(p) ? 0.55 : Math.max(p.skills.care ?? 0.5, (p.being!.kind === 'cat' || p.being!.kind === 'dog') && peopled(w, p.island) ? 0.65 : 0));
const peopled = (w: World, site: Id): boolean => { let n = 0; for (const q of w.humans()) if (q.island === site && ++n > 3) return true; return false; };
/** The animals of a kind on an island, the kept or the wild ones. */
export const herd = (w: World, site: Id, kind: string, wild = false): Person[] => w.beings().filter((q) => q.being?.kind === kind && q.island === site && isWild(q) === wild);
export const grownUp = (w: World, p: Person): boolean => w.age(p) >= kindOf(p).grown;
/** Time runs so fast that nobody could follow single steps. A day comes out the same, only its steps get longer. */
export const hurried = (w: World): boolean => w.speed > 25;

/** A timestamped path at a steady pace, without doors, loads or swimming. */
export function glide(w: World, p: Person, pts: [number, number][], speed: number, anim: Anim): number {
  const a = w.at(p), points: Motion['points'] = [{ t: w.now, pos: a, yaw: p.yaw }]; let x = a[0], z = a[2], t = w.now, yaw = p.yaw;
  for (const [nx, nz] of pts) {
    const d = Math.hypot(nx - x, nz - z); if (d < 0.05) continue; yaw = yawTowards(nx - x, nz - z); const n = Math.ceil(d / 3), sx = x, sz = z;
    for (let i = 1; i <= n; i++) { x = sx + ((nx - sx) * i) / n; z = sz + ((nz - sz) * i) / n; t += (d / n / speed) * 1000; points.push({ t: Math.round(t), pos: [x, Math.max(w.space.ground(x, z), w.space.surface(x, z) - 0.55), z], yaw }); }
  }
  p.seat = undefined; p.riding = undefined; p.rideAt = undefined; p.inside = undefined; p.posture = 'stand'; p.anim = anim; p.motion = { actor: p.id, anim, points }; w.touch(p); w.onMotion(p.motion);
  return Math.round(t) - w.now;
}

/** Animals remember who feeds them. */
export function befriend(w: World, p: Person, q: Person, by: number, /** What was done, where it is worth remembering. */ why?: string): void {
  KNOWN.felt?.(w, p, q, by, why);
  const ties = (p.ties ??= {}), o = ties[q.id]; ties[q.id] = { warmth: clamp((o?.warmth ?? 0) + by, -1, 1), closeness: clamp((o?.closeness ?? 0) + Math.abs(by), 0, 1), t: w.now };
  const all = Object.entries(ties); if (all.length > 24) delete ties[all.sort((a, b) => a[1].t - b[1].t)[0]![0]]; w.touch(p);
}
/** Milk waiting in a goat, in portions. */
export const udder = (p: Person): number => (p.being?.kind === 'goat' && p.alive ? p.skills.milk ?? 0 : 0);

/** Fleece on a goat, in portions. */
export const fleece = (p: Person): number => (p.being?.kind === 'goat' && p.alive ? p.skills.wool ?? 0 : 0);

/** Somebody feeds, waters and pens an animal, and with it the others of its kind that stand about. Returns how many had something of it. */
export function careFor(w: World, by: Person | undefined, p: Person, much = 0.45): number {
  const at = w.at(p); let n = 0; for (const q of herd(w, p.island, p.being!.kind)) { if (q !== p && dist2(w.at(q), at) > 16) continue; n++; q.skills.care = clamp((q.skills.care ?? 0.5) + much, 0, 1); delete q.skills.alone; q.body.food = clamp(q.body.food + 25, 0, 100); q.skills.fed = q.body.food; if (by) befriend(w, q, by, q === p ? 0.12 : 0.04, 'fed'); w.touch(q); }
  return n;
}
/** A wild one that lets itself be led belongs with people from then on. */
export function tame(w: World, p: Person, by: Person): void { makeWild(p, false); p.skills.care = 0.6; befriend(w, p, by, 0.4, 'caught'); }
/** Whoever leads it goes first. It follows over land and onto the raft. */
export function lead(w: World, p: Person, by: Person | undefined): void { if (by) p.being!.led = by.id; else { p.being!.led = undefined; p.riding = undefined; p.rideAt = undefined; } w.touch(p); }
export const ledBy = (w: World, p: Person): Person[] => w.beings().filter((q) => q.being?.led === p.id);
/** The animals somebody brought with them have come ashore. At home they join their kind. */
export function broughtAshore(w: World, p: Person, home: boolean): void {
  const all = ledBy(w, p); if (!all.length) return; const at = w.at(p), kinds = new Map<string, Person[]>();
  for (const [i, q] of all.entries()) {
    if (q.motion) w.halt(q); q.riding = undefined; q.rideAt = undefined; const s = w.space.stand(at[0] + Math.cos(i * 2.4) * 1.6, at[2] + Math.sin(i * 2.4) * 1.6, 4) ?? [at[0], at[2]]; q.pos = [s[0], w.space.ground(s[0], s[1]), s[1]]; q.posture = 'stand'; q.island = p.island;
    if (home) { settle(w, q, p); (kinds.get(q.being!.kind) ?? kinds.set(q.being!.kind, []).get(q.being!.kind)!).push(q); } w.touch(q);
  }
  for (const [kind, l] of kinds) {
    const what = l.length > 1 ? l.length + ' ' + kind + 's' : KINDS[kind as Beast].what; w.happen({ kind: 'animal.brought', filter: 'places', text: p.name + ' brought ' + what + ' over the water', people: [p.id, ...l.map((q) => q.id)], pos: at, site: p.island }, { sight: 40, tell: (q) => (q.id === p.id ? null : big(w.nameFor(q, p)) + ' has brought ' + what + ' over the water.'), salience: 0.5, cues: [kind, 'animals'] });
    w.remember(p, 'I brought ' + what + ' home over the water.', { salience: 0.7, cues: [kind, 'animals', 'sea'] });
  }
}
/** Where an animal belongs from now on: with its own kind, else in a pen, else by the house of whoever keeps it. */
export function settle(w: World, p: Person, by: Person): void {
  KNOWN.moves?.(w, p); lead(w, p, undefined); const kin = herd(w, p.island, p.being!.kind).find((q) => q !== p && !q.being!.led), house = w.store.t.structure.get(by.home ?? ''), pen = [...w.store.t.structure.values()].filter((s) => s.island === p.island && s.kind === 'pen' && !/\bring\b/.test(s.name) && (s.built ?? 1) >= 1)[0], near = pen?.pos ?? (house?.island === p.island ? house.pos : w.at(by));
  const at = kin?.being!.home ?? w.space.stand(near[0] + (pen ? 0 : 5), near[2] + (pen ? 0 : 5), 6); p.being!.home = at ? (at.length === 3 ? [...at] : [at[0], w.space.ground(at[0], at[1]), at[1]]) : [...w.at(by)]; p.being!.range = ROAM[p.being!.kind as Beast]; p.skills.care = Math.max(p.skills.care ?? 0, 0.6); w.touch(p);
}
const ROAM: Record<Beast, number> = { hen: 6, goat: 7, cat: 25, dog: 35 };

/** Newcomers from the board carry no age of their own, so each gets a steady one. */
function settleAge(w: World, p: Person, k: Kind): void {
  if (p.lifespan < 1e4 && w.age(p) < p.lifespan + 1) return;
  p.lifespan = k.years * (0.7 + 0.6 * chance(w.seed, p.id, 'span')); p.bornT = w.now - Math.round(k.years * (0.12 + 0.4 * chance(w.seed, p.id, 'born')) * w.year); p.look.height = k.height * (0.9 + 0.2 * chance(w.seed, p.id, 'size')); w.touch(p);
}
export function perish(w: World, p: Person, cause = 'old age', by?: Person, parent?: number): void {
  if (p.motion) w.halt(p); p.alive = false; p.diedT = w.now; p.posture = 'dead'; p.anim = 'idle'; p.asleep = false; p.causeOfDeath = cause; w.touch(p);
  const name = big(beastName(w, p)); w.happen({ kind: by ? 'animal.killed' : 'animal.died', filter: 'places', text: by ? by.name + ' killed ' + name.toLowerCase() : name + ' died of ' + cause, people: [...(by ? [by.id] : []), p.id], pos: p.pos, ...(parent ? { parent } : {}) }, { sight: by ? 30 : 14, tell: () => name + ' lies still and does not get up.', salience: 0.35, cues: [p.being!.kind] });
  const kind = p.being!.kind, told = KNOWN.fell?.(w, p, by); if (isWild(p)) return;
  for (const q of kind === 'hen' || told ? [] : w.humans().filter((x) => (p.ties?.[x.id]?.warmth ?? 0) > 0.7 && x.island === p.island && x.id !== by?.id).sort((x, y) => p.ties![y.id]!.warmth - p.ties![x.id]!.warmth).slice(0, 2)) w.remember(q, 'The ' + kind + ' I used to feed is dead.', { salience: 0.45, cues: [kind, 'animals'] });
  // A stock that is gone is missed, and everybody there knows it.
  if (peopled(w, p.island) && !herd(w, p.island, kind).some((q) => q !== p)) { const text = 'The last ' + kind + ' here is dead. There are none left.'; w.store.emit({ kind: 'animal.gone', filter: 'places', text: 'The last ' + kind + ' died on ' + (w.store.meta.sites.find((s) => s.id === p.island)?.label ?? 'the island'), people: [p.id], pos: p.pos, site: p.island }); for (const q of w.humans()) if (q.island === p.island && w.age(q) > 5) w.remember(q, text, { salience: 0.6, cues: [kind, 'animals'] }); }
}
/** Bolt from whatever hurt or scared it, and stay wary for a while. */
export function startle(w: World, p: Person, from: Vec3): void {
  if (!p.alive || p.carriedBy) return; KNOWN.scared?.(w, p, from); const a = w.at(p), l = dist2(a, from) || 1; if (p.motion) w.halt(p); p.asleep = false; p.posture = 'stand'; p.skills.scared = w.now + 25 * SECOND;
  for (const k of [0, 0.7, -0.7, 1.4, -1.4]) { const x = (a[0] - from[0]) / l, z = (a[2] - from[2]) / l, end = w.space.straight(a, [x * Math.cos(k) - z * Math.sin(k), x * Math.sin(k) + z * Math.cos(k)], 14, false); if (Math.hypot(end.x - a[0], end.z - a[2]) > 4) { glide(w, p, [[end.x, end.z]], kindOf(p).pace * 3, 'run'); return; } }
}
const FIRST = ['Bom', 'Pik', 'Mur', 'Zott', 'Flam', 'Nel', 'Wusch', 'Kritz', 'Dop', 'Lum', 'Hups', 'Tran'], LAST = ['bo', 'ka', 'li', 'mel', 'pe', 'ru', 'sa', 'to'];
function callName(w: World, id: Id): string { const used = new Set(w.living().map((q) => q.name)); let name = ''; for (let i = 0; i < 12; i++) { name = FIRST[Math.floor(chance(w.seed, id, i) * FIRST.length)]! + LAST[Math.floor(chance(w.seed, id, i, 'e') * LAST.length)]!; if (!used.has(name)) break; } return name; }
function bear(w: World, p: Person, k: Kind, n: number): void {
  const kind = p.being!.kind, at = w.at(p), kin = herd(w, p.island, kind, isWild(p)), girls = kin.filter((q) => q.bears).length / Math.max(1, kin.length);
  for (let i = 0; i < n; i++) {
    // Like among people, births lean a little towards what is rarer.
    const id = newId('an'), bears = chance(w.seed, id, 'b') < clamp(0.55 + 0.9 * (0.5 - girls), 0.2, 0.85), look = lookOf(w.seed, id, bears, [p.look]); look.height = k.height * 0.4; look.build = k.build;
    const q = newPerson(w.seed, { id, name: callName(w, id), named: false, island: p.island, bornT: w.now, bears, look, tongue: '', pos: [at[0] + 0.3 * (i + 1), at[1], at[2] + 0.2], calendar: w.store.meta.calendar });
    q.fluency = {}; q.mind.need = false; q.body.at = w.now; q.lifespan = k.years * (0.7 + 0.6 * chance(w.seed, id, 'span')); q.parents = [p.id]; q.being = { kind, role: k.what, home: [...p.being!.home], range: p.being!.range, energy: 100, nextT: 0, echoes: [] }; q.skills.care = p.skills.care ?? 0.5; if (isWild(p)) makeWild(q, true);
    w.store.put('person', q); KNOWN.born?.(w, q, p); w.store.after((20 + 40 * i) * SECOND, 'being', { person: id }, 6);
  }
  w.happen({ kind: 'animal.born', filter: 'places', text: big(beastName(w, p)) + ' had ' + (n > 1 ? n + ' young' : k.small), people: [p.id], pos: at }, { sight: 14, tell: () => (n > 1 ? 'There are young ones beside ' : 'There is a young one beside ') + k.what + '.', salience: 0.4, cues: [kind, 'young'] });
}
/** What half a day does to an animal beyond hunger: mates and young, frost, whatever hunts at night, and the pull of the woods. True when it did not live through it. */
function season(w: World, p: Person, k: Kind, hours: number): boolean {
  const b = p.being!, kind = b.kind, wild = isWild(p), age = w.age(p), n = clamp(hours / 12, 0.5, 2), care = careOf(w, p), roll = (x: string): number => chance(w.seed, p.id, w.now, x), site = w.store.meta.sites.find((s) => s.id === p.island), kin = herd(w, p.island, kind, wild);
  if (p.skills.care !== undefined || !wild) p.skills.care = clamp((p.skills.care ?? 0.5) - 0.07 * n, 0, 1);
  // Nobody has come near it for a long time. It fends for itself now.
  if (!wild && !b.led && care <= 0) { p.skills.alone = (p.skills.alone ?? 0) + n; if (p.skills.alone > 24) { makeWild(p, true); b.range = 60; w.store.emit({ kind: 'animal.strayed', filter: 'places', text: big(k.what) + ' that nobody looked after went wild', people: [p.id], pos: w.at(p), site: p.island }); return false; } }
  if (b.led) return false;
  // Cats and dogs come to people of their own accord when there is one to come to.
  if (wild && (kind === 'cat' || kind === 'dog') && peopled(w, p.island) && age >= k.grown && roll('stay') < 0.06 * n) { makeWild(p, false); p.skills.care = 0.6; b.range = ROAM[kind]; w.happen({ kind: 'animal.joined', filter: 'places', text: big('a wild ' + kind) + ' began to live among the people', people: [p.id], pos: w.at(p), site: p.island }, { sight: 25, tell: () => 'A stray ' + kind + ' has taken to staying near the houses.', salience: 0.4, cues: [kind, 'animals'] }); }
  const small = age < k.grown, watched = !wild && (kind === 'hen' || kind === 'goat') && herd(w, p.island, 'dog').length ? 0.4 : 1;
  if (roll('night') < (small ? 0.035 : kind === 'hen' ? 0.008 : 0.002) * (1 - 0.85 * care) * watched * n) { perish(w, p, small || kind === 'hen' ? 'a hunter in the night' : 'a fall'); return true; }
  if ((site?.snow ?? 0) > 0.15 && roll('frost') < (small ? 0.09 : age > k.years * 0.8 ? 0.06 : 0.02) * (1 - 0.9 * care) * n) { perish(w, p, 'the cold'); return true; }
  if (!p.bears || small || age > k.years * 0.85) return false;
  p.skills.littered ??= w.now - Math.round(k.every * DAY * chance(w.seed, p.id, 'l'));
  if (w.now - p.skills.littered < k.every * DAY || p.body.food < 30 || kin.length >= k.most || ![...kin, ...herd(w, p.island, kind, !wild)].some((q) => !q.bears && grownUp(w, q) && !q.being!.led)) return false;
  // Wild ones raise no young where people already keep their kind.
  if (wild && peopled(w, p.island) && herd(w, p.island, kind).length > 3) return false;
  // Where the ground is crowded or nobody cares for them, fewer come into season.
  if (roll('mate') > (0.25 + 0.75 * care) * (1 - 0.7 * (kin.length / k.most)) * n) return false;
  p.skills.littered = w.now; bear(w, p, k, Math.min(k.young > 2 && kind !== 'hen' ? 2 + Math.floor(roll('litter') * 3) : 1 + Math.floor(roll('litter') * k.young), k.most - kin.length)); return false;
}
/** A grown wild one with too many of its own about takes to the water, or to the air, and tries another shore. */
function wander(w: World, p: Person, k: Kind): void {
  const kin = herd(w, p.island, p.being!.kind, true); if (w.age(p) < k.grown || w.age(p) > k.years * 0.6 || kin.length < k.most * 0.7 || chance(w.seed, p.id, w.now, 'far') > 0.012) return;
  const all = w.store.meta.sites.filter((s) => s.id !== p.island && herd(w, s.id, p.being!.kind, true).length < k.most * 0.6 && !(peopled(w, s.id) && herd(w, s.id, p.being!.kind).length + herd(w, s.id, p.being!.kind, true).length > 3)), to = all[Math.floor(chance(w.seed, p.id, w.now, 'shore') * all.length)], at = to && ground(w, to, p.id); if (!to || !at) return;
  if (p.motion) w.halt(p); p.island = to.id; p.pos = at; p.being!.home = [...at]; p.inside = undefined; w.touch(p); w.happen({ kind: 'animal.crossed', filter: 'places', text: big(beastName(w, p)) + ' came over the water to ' + to.label, people: [p.id], pos: at, site: to.id }, { sight: 30, tell: () => big(beastName(w, p)) + ' is roaming about here.', salience: 0.4, cues: [p.being!.kind, 'wild'] });
}
const ground = (w: World, s: Site, k: string): Vec3 | undefined => { for (let i = 0; i < 24; i++) { const a = chance(w.seed, k, i, 'a') * 6.283, r = s.radius * (0.15 + 0.5 * chance(w.seed, k, i, 'r')), x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r, at = w.terrain.height(x, z) > 1.2 ? w.space.stand(x, z, 4) : undefined; if (at && w.terrain.height(at[0], at[1]) > 0.8) return [at[0], w.space.ground(at[0], at[1]), at[1]]; } return undefined; };
/** Which of them run wild where nobody lives. */
const WILDS: Partial<Record<Site['style'], Partial<Record<Beast, number>>>> = { forest: { hen: 9, dog: 7, goat: 5 }, cliff: { goat: 9, cat: 6, hen: 5, dog: 6 }, ruin: { cat: 7, hen: 6 } };
/** A grown animal that comes from nowhere. Among people it is tame. */
export function newBeast(w: World, kind: Beast, to: Vec3): Person | undefined {
  const s = w.space.stand(to[0], to[2], 6), site = s && w.space.islandOf(s[0], s[1]); if (!s || !site) return undefined; const k = KINDS[kind], id = newId('an'), bears = chance(id, 'sex') < 0.6, look = lookOf(w.seed, id, bears), at: Vec3 = [s[0], w.space.ground(s[0], s[1]), s[1]]; look.height = k.height * (0.9 + 0.2 * chance(w.seed, id, 'size')); look.build = k.build;
  const p = newPerson(w.seed, { id, name: callName(w, id), named: false, island: site, bornT: w.now - Math.round(k.years * 0.3 * w.year), bears, look, tongue: '', pos: at, calendar: w.store.meta.calendar }), wild = !peopled(w, site);
  p.fluency = {}; p.mind.need = false; p.body.at = w.now; p.lifespan = k.years * (0.7 + 0.6 * chance(w.seed, id, 'span')); p.being = { kind, role: k.what, home: [...at], range: wild ? 60 : ROAM[kind], energy: 100, nextT: 0, echoes: [] }; if (wild) makeWild(p, true); else p.skills.care = 0.6;
  w.store.put('person', p); w.store.after(MINUTE, 'being', { person: id }, 6); return p;
}
/** The empty islands have animals of their own. An older world gets them when it is opened, for nobody ever looked. */
export function settleWilds(w: World): void {
  const m = w.store.meta; if (m.wilds) return; m.wilds = 1;
  for (const s of m.sites) if (!s.settled) for (const [kind, n] of Object.entries(WILDS[s.style] ?? {})) for (let i = 0; i < n; i++) {
    const k = KINDS[kind as Beast], id = newId('an'), bears = i % 2 === 0 || i > 6, look = lookOf(w.seed, id, bears); look.height = k.height * (0.9 + 0.2 * chance(w.seed, id, 'size')); look.build = k.build; const at = ground(w, s, id); if (!at) continue;
    const p = newPerson(w.seed, { id, name: callName(w, id), named: false, island: s.id, bornT: w.now - Math.round(k.years * (0.12 + 0.45 * chance(w.seed, id, 'born')) * w.year), bears, look, tongue: '', pos: at, calendar: m.calendar });
    p.fluency = {}; p.mind.need = false; p.body.at = w.now; p.lifespan = k.years * (0.7 + 0.6 * chance(w.seed, id, 'span')); p.being = { kind: kind as Beast, role: k.what, home: [...at], range: 60, energy: 100, nextT: 0, echoes: [] }; makeWild(p, true);
    w.store.put('person', p); if (m.population >= 0 && w.store.t.timer.size) w.store.after(Math.round(chance(id, 't') * HOUR), 'being', { person: id }, 6);
  }
}
/** Eggs gather in a nest: a basket near home when there is one, bare ground otherwise. */
function nest(w: World, p: Person): void {
  const home = p.being!.home; let basket: Thing | undefined, heap: Thing | undefined; for (const t of w.around(home, 9)) { if (t.model === 'egg_basket') basket ??= t; else if (t.model === 'food' && t.name === 'eggs' && (t.portions ?? 0) > 0) heap ??= t; }
  if (heap && (heap.portions ?? 0) >= 12) return;
  if (heap) { heap.portions = (heap.portions ?? 0) + 1; heap.mass += 0.15; heap.spoilT = Math.max(heap.spoilT ?? 0, w.now + 6 * DAY); w.touchThing(heap); }
  else { heap = spawn(w, 'food', basket ? [...basket.pos] : [home[0], w.space.ground(home[0], home[2]) + 0.06, home[2]], { name: 'eggs', portions: 1, mass: 0.2, shape: { type: 'box', size: [0.2, 0.09, 0.16] }, spoilT: w.now + 8 * DAY }); if (basket) w.store_(heap, basket); }
  if (basket) { basket.state = { ...basket.state, fill: clamp((heap.portions ?? 0) / 12, 0, 1) }; w.touchThing(basket); }
}

export function animalTick(w: World, p: Person): void {
  const b = p.being!, k = kindOf(p); if ((p.skills.scared ?? 0) > w.now) { if (p.motion && w.now >= p.motion.points.at(-1)!.t) w.halt(p); w.store.after(4 * SECOND, 'being', { person: p.id }, 6); return; } delete p.skills.scared; if (p.motion) w.halt(p); settleAge(w, p, k); if (p.body.vitality < 100) p.body.vitality = clamp(p.body.vitality + 1.5 * clamp((w.now - (p.body.at || w.now)) / HOUR, 0, 24), 0, 100);
  const again = (ms: number): void => { w.touch(p); w.store.after(ms, 'being', { person: p.id }, 6); };
  if (p.carriedBy) return again(20 * SECOND);
  const at = w.at(p), age = w.age(p), home = b.home, wild = isWild(p); if (age >= p.lifespan) return perish(w, p);
  if (b.led) { const l = w.person(b.led), d = l?.alive ? dist2(w.at(l), at) : Infinity; if (l?.riding && l.rideAt) { p.riding = l.riding; p.rideAt = [l.rideAt[0] - 0.5, l.rideAt[1], l.rideAt[2] + 0.4]; p.pos = w.at(p); p.island = l.island; p.posture = 'stand'; p.anim = 'idle'; return again((hurried(w) ? 60 : 4) * SECOND); }
    if (!l?.alive || !l.riding && !p.riding && (d > 220 || l.island !== p.island)) lead(w, p, undefined); else if (p.riding) { p.riding = undefined; p.rideAt = undefined; p.pos = [...w.at(l)]; return again(5 * SECOND); } else { p.asleep = false; p.posture = 'stand'; if (d < 8 && KNOWN.balks?.(w, p, l)) return again(5 * SECOND); const a = w.at(l), pts = d > 2.4 ? w.space.route(at, { x: a[0], z: a[2] }, 1.8, 'close') : undefined; return again((pts?.length ? glide(w, p, pts, k.pace * (d > 8 ? 2.4 : 1.5), d > 8 ? 'run' : 'walk') : 0) + (hurried(w) ? 5 * MINUTE : 3 * SECOND)); } }
  // What happened since the last look comes from the time that passed, so long sleeps lose nothing.
  const was = p.body.at || w.now, hours = clamp((w.now - was) / HOUR, 0, 24), day = w.weather.daylight(w.now), site = w.store.meta.sites.find((s) => s.id === p.island); p.body.at = w.now;
  let near: Person | undefined, far = Infinity, friend: Person | undefined, liking = 0.12, feeder: Person | undefined;
  for (const q of w.living()) {
    if (q.being || w.hidden(q)) continue; const d = dist2(w.at(q), at); if (d < far) { far = d; near = q; } if (d > 18 || q.asleep) continue;
    const l = (p.ties?.[q.id]?.warmth ?? 0) + (w.age(q) < 14 ? 0.05 : 0); if (l > liking) { liking = l; friend = q; } if (d < 9 && !feeder && w.held(q).some((t) => !t.attached && (t.model === 'food' || t.model === 'seed'))) feeder = q;
  }
  if (near && far < 4 && p.body.food > (p.skills.fed ?? 100) + 4) befriend(w, p, near, 0.2, 'ate');
  p.body.food = clamp(p.body.food + hours * (day < 0.2 ? -0.8 : (site?.snow ?? 0) > 0.15 ? -0.6 : 2), 15, 100); p.skills.fed = p.body.food; const well = clamp(p.body.food / 60, 0.2, 1);
  if (age < k.grown * 1.1) p.look.height = k.height * clamp(0.4 + 0.6 * (age / k.grown), 0.4, 1);
  if (b.kind === 'hen' && !wild && p.bears && age >= k.grown) { p.skills.egg = (p.skills.egg ?? chance(w.seed, p.id, 'egg')) + (hours / 30) * well; if (p.skills.egg >= 1) { p.skills.egg -= 1; nest(w, p); } }
  if (b.kind === 'goat' && p.bears && age >= k.grown) p.skills.milk = clamp((p.skills.milk ?? 1) + (hours / 12) * well, 0, 3); if (b.kind === 'goat' && age >= k.grown) p.skills.wool = clamp((p.skills.wool ?? 0) + (hours / 96) * 2 * well, 0, 3);
  if (Math.floor(w.now / (12 * HOUR)) !== Math.floor(was / (12 * HOUR))) { if (season(w, p, k, hours)) return; if (wild) wander(w, p, k); KNOWN.half?.(w, p); for (const q of [...w.store.t.person.values()]) if (!q.alive && isBeast(q) && w.now - (q.diedT ?? 0) > DAY) w.store.drop('person', q.id); }

  const lone = wild && far > 90 && (hurried(w) || !w.humans().some((q) => q.island === p.island)); if (lone && !KNOWN.chooses) return again(3 * HOUR * (0.7 + 0.6 * chance(p.id, w.now)));
  const calm = far > 45 || hurried(w), r = chance(p.id, w.now);
  const go = (x: number, z: number, speed: number, anim: Anim = 'walk', most = 12): number => {
    const dx = x - at[0], dz = z - at[2], l = Math.hypot(dx, dz); if (l < 0.4) return 0; const end = w.space.straight(at, [dx / l, dz / l], Math.min(l, most), false);
    if (Math.hypot(end.x - at[0], end.z - at[2]) >= 0.4) return glide(w, p, [[end.x, end.z]], speed, anim);
    const pts = l > 4 && l < 60 ? w.space.route(at, { x, z }, 1.4, 'close')?.slice(0, 3) : undefined; return pts?.length ? glide(w, p, pts, speed, anim) : 0;
  };
  if (day < 0.12 && (b.kind === 'hen' || b.kind === 'goat' || chance(p.id, Math.floor(w.now / HOUR)) < 0.7)) {
    if (!p.asleep && dist2(at, home) > 3.5) { const lair = KNOWN.bed?.(w, p) ?? [home[0] + chance(p.id, 'hx') * 2 - 1, home[2] + chance(p.id, 'hz') * 2 - 1], ms = go(lair[0]!, lair[1]!, k.pace, 'walk', 60); p.asleep = !ms; if (ms) { p.skills.homing = (p.skills.homing ?? 0) + 1; if (p.skills.homing < 5) return again(ms + SECOND); } }
    delete p.skills.homing; if (p.motion) w.halt(p); p.asleep = true; p.posture = 'lie'; p.anim = 'sleep'; return again((calm ? 2 * HOUR : 40 * MINUTE) + r * HOUR);
  }
  p.asleep = false; p.posture = 'stand'; p.anim = 'idle'; const pause = lone ? 3 * HOUR * (0.7 + 0.6 * r) : calm ? (far > 45 ? 45 : 25) * MINUTE * (0.7 + 0.6 * r) : (6 + 16 * r) * SECOND;
  const own = KNOWN.chooses?.(w, p, { near, far, feeder, calm, day, pause, pace: k.pace, grown: age >= k.grown, years: k.years, go }); if (own !== undefined) return again(own);
  if (!calm && b.kind === 'dog' && near && far < 11 && !near.asleep && (p.ties?.[near.id]?.warmth ?? 0) < 0.05 && w.now - (p.seen[near.id] ?? -1e12) > 6 * HOUR) {
    p.seen[near.id] = w.now; p.yaw = w.space.facing(at, w.at(near)); befriend(w, p, near, 0.06); for (const q of w.living()) if (!q.being && !q.asleep && w.space.hears(at, w.at(q), 45) > 0.1) w.tell(q, 'A dog barks' + (dist2(w.at(q), at) < 6 ? ' close by.' : ', ' + w.where(q, at) + '.')); return again(4 * SECOND);
  }
  if (!calm && wild && near && far < 9 && (p.ties?.[near.id]?.warmth ?? 0) < 0.3) { startle(w, p, w.at(near)); return again(25 * SECOND); }
  if (!calm && feeder && p.body.food < 97) { const a = w.at(feeder); if (dist2(a, at) > 1.6) return again(go(a[0], a[2], k.pace * 1.5, 'run') + 2 * SECOND); p.yaw = w.space.facing(at, a); return again(6 * SECOND); }
  if (!calm && friend && (b.kind === 'dog' || b.kind === 'cat' && r < 0.45) && dist2(w.at(friend), home) < Math.max(b.range, 40) * 1.6) {
    const a = w.at(friend, w.now + 2 * SECOND), d = dist2(a, at); if (d > 2.2) return again(go(a[0], a[2], k.pace * (d > 6 ? 1.9 : 1.2), d > 6 ? 'run' : 'walk') + 1200);
    if (r < 0.25) { friend.body.stress = clamp(friend.body.stress - 1.5, 0, 100); w.touch(friend); befriend(w, p, friend, 0.01); } p.yaw = w.space.facing(at, a); return again((3 + 5 * r) * SECOND);
  }
  if (b.kind === 'cat' && r > 0.6) { let warm: Vec3 | undefined; for (const x of w.store.near.glow) { const t = w.thing(x); if (t?.model === 'hearth' && dist2(t.pos, at) < 25) warm = t.pos; } if (warm) { const ms = dist2(warm, at) > 2.4 ? go(warm[0], warm[2], k.pace) : 0; if (!ms) p.posture = 'lie'; return again(ms + pause * 3); } }
  const a = chance(p.id, w.now, 'a') * Math.PI * 2, reach = (calm ? 6 : 2.5) * (0.4 + r);
  const ms = dist2(at, home) > b.range ? go(home[0], home[2], k.pace, 'walk', 30) : r < 0.75 ? go(at[0] + Math.cos(a) * reach, at[2] + Math.sin(a) * reach, k.pace * 0.7) : 0; again(ms + pause);
}
export type { Id };