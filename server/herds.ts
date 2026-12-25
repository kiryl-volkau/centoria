// What people do with animals: feed and pen them, milk and shear them, catch wild ones, ask for some where there are enough, and bring them home over the water.
import { MINUTE, type Id } from '../shared/units.ts';
import type { Person } from './state.ts';
import type { World } from './world.ts';
import type { Occupation } from './routine.ts';
import { id } from './habit.ts';
import { VERBS, cap, personOf } from './verbs.ts';
import { befriend, careFor, grownUp, herd, isBeast, isWild, lead, ledBy, settle, startle, tame } from './animals.ts';
import { consume, practise, practised } from './matter.ts';
import { tripOf } from './crossing.ts';
import { feel, tieOf } from './ties.ts';
import { chance, clamp, dist2 } from './util.ts';

type Kept = 'hen' | 'goat' | 'dog' | 'cat';
const KEPT: readonly Kept[] = ['hen', 'goat', 'dog', 'cat'], FEW: Record<Kept, number> = { hen: 4, goat: 3, dog: 1, cat: 1 };
const homeOf = (w: World, p: Person): Id | undefined => w.store.t.structure.get(p.home ?? '')?.island;
/** Which animals somebody's own place has none or too few of, and whether a female or a male is what it lacks. */
export function lacking(w: World, p: Person): { kind: Kept; bears?: boolean }[] {
  const site = homeOf(w, p), out: { kind: Kept; bears?: boolean }[] = []; if (!site) return out; const mine = ledBy(w, p);
  for (const kind of KEPT) {
    const all = [...herd(w, site, kind), ...mine.filter((q) => q.being!.kind === kind && q.island !== site)], f = all.some((q) => q.bears), m = all.some((q) => !q.bears);
    if (!all.length) out.push({ kind }); else if (!f || !m) out.push({ kind, bears: !f }); else if (all.length < FEW[kind]) out.push({ kind });
  }
  return out;
}
/** The nearest animal within reach that somebody would like to have at home: a wild one, or as a guest one of a stock that can spare it. */
export function wanted(w: World, p: Person, far = 220): Person | undefined {
  if (ledBy(w, p).length > 2) return undefined; const need = lacking(w, p); if (!need.length) return undefined; const at = w.at(p), own = homeOf(w, p) === p.island;
  return w.beings().filter((q) => isBeast(q) && !q.being!.led && !q.carriedBy && q.island === p.island && dist2(w.at(q), at) < far && need.some((x) => x.kind === q.being!.kind && (x.bears === undefined || x.bears === q.bears)) && grownUp(w, q) && (isWild(q) || !own && herd(w, q.island, q.being!.kind).length > FEW[q.being!.kind as Kept])).sort((a, b) => dist2(w.at(a), at) - dist2(w.at(b), at))[0];
}
/** Who speaks for the animals of a place: the herder if one is about, else any grown neighbour. */
const keeper = (w: World, p: Person, q: Person): Person | undefined => { const at = w.at(q); return w.humans().filter((x) => x.id !== p.id && !x.visitor && homeOf(w, x) === q.island && x.island === q.island && w.age(x) >= 16 && w.conscious(x) && dist2(w.at(x), at) < (x.trade === 'herder' ? 160 : 45)).sort((a, b) => Number(b.trade === 'herder') - Number(a.trade === 'herder') || dist2(w.at(a), at) - dist2(w.at(b), at))[0]; };
/** How people call a thing that came or went: "a goat". */
const called = (q: Person): string => 'a ' + q.being!.kind;

/** Take an animal by the horns, by the scruff or under the arm. A wild one has to be won first, one of another village asked for. */
export function catchHold(w: World, p: Person, q: Person): string {
  const at = w.at(p), kind = q.being!.kind, roll = chance(w.seed, p.id, q.id, w.now, 'catch'); p.yaw = w.space.facing(at, w.at(q));
  if (q.being!.led === p.id) return 'It is with you already.'; if (q.being!.led) return 'Somebody else is leading it.';
  if (isWild(q)) {
    const bait = w.held(p).find((t) => (t.model === 'food' || t.model === 'seed') && (t.portions ?? 0) > 0), rope = w.held(p).some((t) => t.model === 'rope'), known = q.ties?.[p.id]?.warmth ?? 0; practise(w, p, 'herding', 1);
    if (roll > 0.16 + 0.34 * practised(p, 'herding') + (bait ? 0.2 : 0) + (rope ? 0.08 : 0) + clamp(known, 0, 0.4)) { if (bait) { consume(w, bait, 1); befriend(w, q, p, 0.18, 'fed'); } startle(w, q, at); return bait ? 'It took what you held out, and then it was gone.' : 'It slips away from you.'; }
    if (bait) consume(w, bait, 1); tame(w, q, p); lead(w, q, p); w.happen({ kind: 'animal.tamed', filter: 'places', text: p.name + ' caught ' + called(q).replace('a ', 'a wild '), people: [p.id, q.id], pos: at, site: q.island }, { sight: 30, tell: (x) => (x.id === p.id ? null : cap(w.nameFor(x, p)) + ' has caught ' + called(q).replace('a ', 'a wild ') + '.'), salience: 0.5, cues: [kind, 'animals'] });
    w.remember(p, 'I caught ' + called(q).replace('a ', 'a wild ') + ', and it lets me lead it.', { salience: 0.7, cues: [kind, 'animals'] }); if (homeOf(w, p) === q.island) settle(w, q, p); return 'It holds still and lets you lead it.';
  }
  if (homeOf(w, p) !== q.island && !p.visitor && (herd(w, q.island, kind).length > 0)) {
    const host = keeper(w, p, q); if (!host) return 'There is nobody here to ask for it.';
    const spare = herd(w, q.island, kind).length > FEW[kind as Kept], likes = tieOf(host, p).warmth; if (!spare || likes < -0.15 || roll > 0.75 + likes) { w.tell(host, cap(w.nameFor(host, p)) + ' asks for ' + called(q) + ' to take home. You keep it.'); return cap(w.nameFor(p, host)) + ' does not want to part with it.'; }
    lead(w, q, p); befriend(w, q, p, 0.2, 'given'); feel(w, p, host, 0.08, 0.05); feel(w, host, p, 0.03, 0.04); w.happen({ kind: 'animal.given', filter: 'people', text: host.name + ' let ' + p.name + ' have ' + called(q), people: [host.id, p.id, q.id], pos: at, site: q.island }, { sight: 25, tell: (x) => (x.id === p.id || x.id === host.id ? null : cap(w.nameFor(x, host)) + ' lets ' + w.nameFor(x, p) + ' have ' + called(q) + '.') });
    w.tell(host, 'You let ' + w.nameFor(host, p) + ' have ' + called(q) + '.'); w.remember(host, 'I let ' + w.nameFor(host, p) + ' take ' + called(q) + ' home over the water.', { salience: 0.55, cues: [kind, host.knows[p.id] ?? ''] }); w.remember(p, cap(w.nameFor(p, host)) + ' let me have ' + called(q) + ' to take home.', { salience: 0.65, cues: [kind, p.knows[host.id] ?? ''] }); return cap(w.nameFor(p, host)) + ' lets you have it.';
  }
  lead(w, q, p); befriend(w, q, p, 0.05, 'led'); return 'It comes along with you.';
}

// The usual words reach an animal too: feed it, take hold of it, let it go.
const feed = VERBS.feed!, hold = VERBS.hold!, release = VERBS.release!, beast = (w: World, p: Person, ref: string | undefined): Person | undefined => { const q = personOf(w, p, ref); return q && isBeast(q) && q.alive ? q : undefined; };
const old = { feed: { ...feed }, hold: { ...hold }, release: { ...release } };
feed.means = 'Feed another person or an animal from food or water within reach. Animals also take fodder you cut for them.'; feed.offered = (w, p) => old.feed.offered(w, p) || w.living().some((q) => isBeast(q) && dist2(w.at(q), w.at(p)) < 6);
feed.begin = (w, p, s) => (beast(w, p, s.target) ? { ms: 10 * MINUTE, anim: 'pour' } : old.feed.begin(w, p, s));
feed.finish = (w, p, s, a) => {
  const q = beast(w, p, s.target); if (!q) return old.feed.finish!(w, p, s, a); if (dist2(w.at(q), w.at(p)) > 4) return 'It has wandered off.';
  if (isWild(q)) { const bait = w.held(p).find((t) => t.model === 'food' && (t.portions ?? 0) > 0); if (!bait) { startle(w, q, w.at(p)); return 'It keeps away from you.'; } consume(w, bait, 1); befriend(w, q, p, 0.25, 'fed'); return 'It comes close enough to eat, and watches you.'; }
  const n = careFor(w, p, q, 0.42 + 0.3 * practised(p, 'herding')); practise(w, p, 'herding', 1); w.store.emit({ kind: 'animal.fed', filter: 'work', text: p.name + ' fed the ' + q.being!.kind + 's', people: [p.id], pos: w.at(p) }); p.body.stress = clamp(p.body.stress - 3, 0, 100); return n > 1 ? 'They crowd round you and eat.' : 'It eats and stays by you.';
};
hold.means = 'Take hold of a person, or grip a thing without lifting it. An animal held this way comes along with you, if it lets you.';
hold.begin = (w, p, s) => (beast(w, p, s.target) ? { ms: 4000, anim: 'reach' } : old.hold.begin(w, p, s));
hold.finish = (w, p, s, a) => { const q = beast(w, p, s.target); return q ? (dist2(w.at(q), w.at(p)) > 4.5 ? 'It is out of reach.' : catchHold(w, p, q)) : old.hold.finish!(w, p, s, a); };
release.means = 'Let go of whoever or whatever you are gripping, carrying or leading. Target is a bed or seat to set them on.'; release.offered = (w, p) => !!p.grip || ledBy(w, p).length > 0;
release.finish = (w, p, s, a) => { if (p.grip) return old.release.finish!(w, p, s, a); const all = ledBy(w, p); for (const q of all) if (homeOf(w, p) === q.island) settle(w, q, p); else lead(w, q, undefined); return all.length ? 'You let ' + (all.length > 1 ? 'them' : 'it') + ' go.' : undefined; };

const busy = (w: World, p: Person, name: string): boolean => w.humans().some((q) => q.id !== p.id && q.island === p.island && q.routine?.name === name);
export const HUSBANDRY: Occupation[] = [
  { name: 'getting animals', means: 'catch a wild animal, or ask for one to take home, because there are too few at home', as: 'trying to get hold of an animal', minutes: 60, listed: true,
    pull(w, p, c) { if (c.age < 14 || c.h < 6 || c.h > 19 || p.riding || p.visitor || !homeOf(w, p) || (tripOf(p)?.stage === 'out') || busy(w, p, 'getting animals')) return 0; const q = wanted(w, p); return q ? (p.trade === 'herder' ? 5 : tripOf(p)?.stage === 'guest' ? 2 : 0.7) * (c.rain > 0.3 ? 0.4 : 1) : 0; },
    lay(w, p, _c, r) { const d = (r.data ??= {}), n = (d.tries = ((d.tries as number | undefined) ?? 0) + 1) as number, q = n > 9 ? undefined : wanted(w, p); return q ? [{ verb: 'go', target: id(q.id) }, { verb: 'hold', target: id(q.id) }] : null; } },
];
/** One of a few who miss the animals enough to go and look for some over the water, and where. Herders think of it sooner than others. */
export function herdsman(w: World, p: Person, day: number): Id | undefined {
  if (w.age(p) < 18 || w.age(p) > 58 || p.trade !== 'herder' && chance(w.seed, p.id, 'herds') > 0.25) return undefined; const need = lacking(w, p).filter((x) => x.kind === 'hen' || x.kind === 'goat'); if (!need.length || chance(w.seed, p.id, day, 'herds') > (p.trade === 'herder' ? 0.22 : 0.07)) return undefined;
  if (w.humans().some((q) => q.id !== p.id && homeOf(w, q) === homeOf(w, p) && tripOf(q) && (ledBy(w, q).length || tripOf(q)!.to !== homeOf(w, q)))) return undefined;
  const at = w.at(p), found = w.store.meta.sites.filter((s) => s.id !== p.island && need.some((x) => { const tameThere = herd(w, s.id, x.kind).length, wildThere = herd(w, s.id, x.kind, true).length; return tameThere > FEW[x.kind] || wildThere > 1; })); return found.sort((a, b) => Number(herd(w, b.id, need[0]!.kind).length > FEW[need[0]!.kind]) - Number(herd(w, a.id, need[0]!.kind).length > FEW[need[0]!.kind]) || Math.hypot(a.x - at[0], a.z - at[2]) - Math.hypot(b.x - at[0], b.z - at[2]))[0]?.id;
}
