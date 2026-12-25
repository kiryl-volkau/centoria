// How crafts and words outlive the people who have them: years at somebody's side, a thing taken apart, a page looked up, written or copied out again.
// Nobody is told to do any of it. It is what people do when somebody they like can do something, when paper is at hand, and when they alone still know.
import { DAY, HOUR, dateOf, type Id, type Vec3 } from '../shared/units.ts';
import type { Edition, Person, Thing } from './state.ts';
import type { World } from './world.ts';
import { fetch, kitchenOf, light, mayUse, nearest, stow, type Occupation } from './routine.ts';
import { id, spot, type Habit } from './habit.ts';
import { cap, gettable, reachable, readingOf } from './verbs.ts';
import { ARTS, HANDING, artsIn, artsOf, entry, inHand, knowers, knows, learnArt, literate, untaught } from './arts.ts';
import { craftOf, waterBy } from './craft.ts';
import { keepsakes, sentences } from './lore.ts';
import { tieOf } from './ties.ts';
import { fullName } from './names.ts';
import { handOf, masterOf } from './village.ts';
import { practised } from './matter.ts';
import { chance, clamp, dist2 } from './util.ts';

type Ctx = Parameters<Occupation['pull']>[2];
const trait = (p: Person, re: RegExp): boolean => p.dispositions.some((d) => re.test(d));
const near = (w: World, p: Person, at: Vec3, r = 1.8): boolean => dist2(w.at(p), at) <= r;
const go = (target: string): Habit => ({ verb: 'go', target });
const long = (w: World): number => (w.speed <= 1 ? 1 : w.speed < 3000 ? 4 : 9);
const wait = (w: World, p: Person, least: number, most: number, anim: Habit['anim'], as: string, o: Partial<Habit> = {}): Habit => ({ verb: 'wait', minutes: (least + (most - least) * chance(p.id, w.now, as)) * long(w), ...(anim ? { anim } : {}), as, ...o });
const siteOf = (w: World, p: Person): Id => w.store.t.structure.get(p.home ?? '')?.island ?? p.island;
/** Looked up now and then, not at every step. */
const notes = new WeakMap<object, Map<string, { t: number; v: unknown }>>();
function noted<T>(w: World, of: object, key: string, hours: number, find: () => T): T { let m = notes.get(of); if (!m) notes.set(of, (m = new Map())); const o = m.get(key); if (o && w.now >= o.t && w.now - o.t < hours * HOUR) return o.v as T; const v = find(); m.set(key, { t: w.now, v }); return v; }

// ------------------------------------------------------------ at somebody's side
interface Lesson { q: Person; key: string }
export const HOUSE = new Set(['bread', 'drying', 'cheese', 'clothes', 'nets']);
/** Nobody has the years for every craft. Some have hands for more of them than others, and what is done in every house weighs little. */
const full = (p: Person): boolean => { let n = 0; for (const k in p.arts) if (!k.includes('.') && k !== 'letters') n += HOUSE.has(k) ? 0.5 : 1; return n >= 1.5 + 3 * chance(p.id, 'breadth') ** 1.5; };
/** Whom somebody goes along with, and for what: their own people first, then a trade they have begun with, then whoever is getting old with something few others know. */
function beside(w: World, p: Person, age: number): Lesson | undefined {
  return noted(w, p, 'beside', 3, () => {
    let best: Lesson | undefined, top = -Infinity; const site = siteOf(w, p), enough = full(p), week = Math.floor(w.now / w.year);
    for (const q of w.humans()) {
      if (q.id === p.id || q.visitor || q.island !== p.island || !q.arts || w.age(q) < 15 || !w.conscious(q) || tieOf(q, p).warmth < -0.3) continue; const kin = p.parents.includes(q.id) || p.caregivers.includes(q.id) || !!p.home && p.home === q.home; if (age < 9 && !kin) continue;
      const base = (kin ? 1.4 : 0) + tieOf(p, q).warmth + clamp((w.age(q) - 45) / 25, 0, 1) + 1.1 * chance(p.id, q.id, week, 'master');
      for (const k of untaught(q, p)) {
        const e = entry(k)!, mine = !!p.trade && e.art.trades.includes(p.trade); if (e.find ? !inHand(p, e.art.skill) : !mine && k !== 'letters' && (age >= 24 || enough) && !(q.arts[k] && p.half?.[k] && p.half[k]!.h > 0.6 * e.hours)) continue; if (!e.find && !kin && !mine && HOUSE.has(k)) continue;
        const s = base + (mine ? 2.5 : 0) + (q.trade && e.art.trades.includes(q.trade) ? 1 : 0) + (p.half?.[k] ? 1.6 : 0) + (knowers(w, k, site).length < 2 ? 0.5 : 0) + 1.2 * chance(p.id, k, 'bent') + 0.6 * practised(p, e.art.skill) - (e.find ? 0.8 : 0) - (k === 'letters' ? 0.6 : 0); if (s > top) { top = s; best = { q, key: k }; }
      }
    }
    return best;
  });
}

// ------------------------------------------------------------ texts at hand
interface Page { t: Thing; keys: string[] }
/** What there is to read in one place and what can be learned from it. */
const library = (w: World, site: Id): Page[] => noted(w, w, 'library ' + site, 6, () => { const out: Page[] = []; for (const t of w.store.t.thing.values()) { if (!t.text || t.gone || t.fixed && t.model !== 'book') continue; const a = w.posOfThing(t); if (w.space.islandOf(a[0], a[2]) !== site) continue; const e = w.store.t.edition.get(t.text.edition); if (e) out.push({ t, keys: artsIn(w, e) }); } return out; });
const open = (w: World, p: Person, t: Thing): boolean => !t.gone && !t.held && gettable(w, t) && reachable(w, t) && mayUse(w, p, t);
const manual = (w: World, p: Person): Page | undefined => noted(w, p, 'manual', 8, () => library(w, p.island).filter((x) => x.keys.some((k) => { const e = entry(k)!; return !p.arts?.[k] && (!e.find || !!p.arts?.[e.art.key]) && (!!p.trade && e.art.trades.includes(p.trade) || !!p.half?.[k] && !full(p) || !!e.find || trait(p, /curious/) && !full(p) && practised(p, e.art.skill) > 0.4); }) && open(w, p, x.t)).sort((a, b) => dist2(w.posOfThing(a.t), w.at(p)) - dist2(w.posOfThing(b.t), w.at(p)))[0]);
const blank = (w: World, p: Person): Thing | undefined => w.held(p).find((t) => t.model === 'sheet' && !t.text && (t.portions ?? 0) >= 1) ?? nearest(w, w.at(p), 140, (t) => t.model === 'sheet' && !t.text && (t.portions ?? 0) >= 1 && open(w, p, t), ['sheet']);
const sheets = (w: World, site: Id): number => noted(w, w, 'sheets ' + site, 4, () => { let n = 0; for (const t of w.store.t.thing.values()) if (t.model === 'sheet' && !t.text && !t.gone && w.space.islandOf(w.posOfThing(t)[0], w.posOfThing(t)[2]) === site) n += t.portions ?? 0; return n; });

/** A pot of iron tells nothing about clay, and a sheet of paper nothing about how it came to be. */
const unlike = (t: Thing): boolean => t.model === 'sheet' || ['jar', 'pot', 'bowl'].includes(t.model) && !/clay/.test(t.material);
/** Something made by a craft they do not have, that nobody would miss for an afternoon. */
const named = new Map<string, string | undefined>();
const craftNamed = (name: string): string | undefined => { if (named.has(name)) return named.get(name); if (named.size > 5000) named.clear(); const c = craftOf(name)?.names[0]; named.set(name, c); return c; };
/** Everything in one place that a craft was needed for, a few pieces of each. */
const puzzles = (w: World, site: Id): { t: Thing; keys: string[] }[] => noted(w, w, 'puzzles ' + site, 12, () => { const n = new Map<string, number>(), out: { t: Thing; keys: string[] }[] = []; for (const t of w.store.t.thing.values()) { if (t.gone || t.text || t.fixed || t.held || t.device || t.special || t.keyOf || unlike(t)) continue; const keys = artsOf(w, t, craftNamed(t.name)); if (!keys.length || (n.get(keys.join()) ?? 0) > 5) continue; const a = w.posOfThing(t); if (w.space.islandOf(a[0], a[2]) !== site) continue; n.set(keys.join(), (n.get(keys.join()) ?? 0) + 1); out.push({ t, keys }); } return out; });
const puzzle = (w: World, p: Person): { t: Thing; keys: string[] } | undefined => noted(w, p, 'puzzle', 12, () => {
  const site = siteOf(w, p); let best: { t: Thing; keys: string[] } | undefined, top = 0;
  for (const x of puzzles(w, p.island)) { const t = x.t, keys = x.keys.filter((k) => !p.arts?.[k] && (!k.includes('.') || !!p.arts?.[k.split('.')[0]!])); if (!keys.length || !open(w, p, t) || w.contents(t).length || w.assembly(t.id).length > 1) continue;
    const e = entry(keys[0]!)!, s = (knowers(w, keys[0]!, site).length ? 0 : 3) + (p.half?.[keys[0]!] ? 1 : 0) + (p.trade && e.art.trades.includes(p.trade) ? 1.5 : 0) + practised(p, e.art.skill) + chance(p.id, t.id, 'puzzle'); if (s > top) { top = s; best = { t, keys }; } }
  return best;
});

// ------------------------------------------------------------ what somebody would put on paper
const bare = (x: string): string => x.toLowerCase().replace(/[^\p{L}]+/gu, ' ').trim();
const readings = new WeakMap<Edition, string>();
const said = (w: World, e: Edition): string => { let x = readings.get(e); if (x === undefined) readings.set(e, (x = bare(readingOf(w, e)))); return x; };
interface Draft { as: 'book' | 'register' | 'tale' | 'letter'; title: string; text: string; to?: Id; mark: string; pull: number }
const called = (w: World, p: Person, q: Person): string => (q.id === p.id ? 'I' : p.knows[q.id] ?? w.nameFor(p, q));
/** How somebody writes down a craft: the heart of it, the better ways they know, and where they have it from. */
function manualText(w: World, p: Person, key: string): string {
  const e = entry(key)!, v = p.arts![key]!, q = w.person(v.from), more = e.art.finds.map((_, i) => key + '.' + i).filter((k) => p.arts![k]).map((k) => entry(k)!.line);
  return ['How to ' + e.art.to + '.', e.line, ...more, ...(q && p.knows[q.id] ? ['I have it from ' + p.knows[q.id] + '.'] : []), knowers(w, key, siteOf(w, p)).length < 2 ? 'Nobody else here can do it now.' : ''].filter(Boolean).join(' ');
}
function draft(w: World, p: Person): Draft | undefined {
  return noted(w, p, 'draft', 10, () => {
    const site = siteOf(w, p), age = w.age(p), out: Draft[] = [], last = (k: string): number => (w.now - (p.routine?.last['!wrote ' + k] ?? p.bornT)) / w.year, frail = p.body.vitality < 45, year = dateOf(w.now, w.store.meta.calendar).year, shelf = library(w, site);
    // What few hands still know and no page here holds.
    if (age > 26) for (const a of ARTS) { if (a.key === 'letters' || !p.arts?.[a.key]) continue; const n = knowers(w, a.key, site).length; if (n > 2 || n > 1 && (age < 50 && !frail || !(p.trade && a.trades.includes(p.trade))) || last('craft') < 1.5 || shelf.some((x) => x.keys.includes(a.key) && x.t.wear < 0.8)) continue; out.push({ as: 'book', title: 'How to ' + a.to, text: manualText(w, p, a.key), mark: 'craft', pull: (n < 2 ? 0.6 : 0.25) * (frail || age > 60 ? 1.6 : 1) }); }
    const written = Math.max(-1e15, ...shelf.map((x) => w.store.t.edition.get(x.t.text!.edition)!).filter((e) => e.t > 0 && w.store.t.work.get(e.work)?.kind === 'register').map((e) => e.t));
    // Whoever keeps the records puts down who came, who went and who learned what, when some years have gathered.
    if (p.id === chronicler(w, site)?.id && last('record') > 3 && w.now - written > 3.2 * w.year) {
      const since = Math.max(written, w.now - 5 * w.year), all = [...w.store.t.person.values()].filter((q) => !q.being && !q.visitor && siteOf(w, q) === site), born = all.filter((q) => q.bornT > since && q.named), dead = all.filter((q) => !q.alive && (q.diedT ?? 0) > since), learned = all.flatMap((q) => Object.entries(q.arts ?? {}).filter(([k, v]) => v.t > since && !v.about && !k.includes('.') && k !== 'letters').map(([k, v]) => ({ q, k, v }))).slice(0, 6);
      const label = w.store.meta.sites.find((s) => s.id === site)?.label ?? 'this place', text = ['Year ' + year + ' in ' + label + '.', born.length ? 'Born: ' + born.slice(0, 8).map((q) => q.name).join(', ') + '.' : 'No child was born.', ...(dead.length ? dead.slice(0, 8).map((q) => fullName(q) + ' died' + (q.causeOfDeath ? ' of ' + q.causeOfDeath : '') + '.') : ['Nobody died.']), ...learned.map(({ q, k, v }) => fullName(q) + ' learned ' + entry(k)!.name + (w.person(v.from) ? ' from ' + fullName(w.person(v.from)!) : '') + '.'), all.filter((q) => q.alive).length === 1 ? 'One person lives here.' : all.filter((q) => q.alive).length + ' people live here.'].join(' ');
      out.push({ as: 'register', title: 'Year ' + year + ' in ' + label, text, mark: 'record', pull: 1.4 });
    }
    // A tale that has only ever gone from mouth to mouth.
    if ((p.trade === 'storyteller' || age > 52) && last('tale') > 5) { const all = noted(w, w, 'told', 24, () => [...w.store.t.edition.values()].filter((e) => !['inscription', 'register', 'letter'].includes(w.store.t.work.get(e.work)?.kind ?? '')).map((e) => said(w, e))), m = keepsakes(w, p).filter((x) => x.kept!.of === 'tale' && !x.kept!.part && !x.kept!.key.startsWith('w:') && x.kept!.core.length > 50 && !/[‘“"]/.test(x.kept!.core) && !all.some((t) => t.includes(bare(sentences(x.kept!.core)[0]!).slice(0, 36)) || t.includes(bare(sentences(x.kept!.core).at(-1)!).slice(0, 36)))).sort((a, b) => b.salience - a.salience)[0], q = w.person(m?.kept!.from); if (m) out.push({ as: 'tale', title: q ? 'As ' + called(w, p, q) + ' told it' : 'What I saw', text: m.kept!.core, mark: 'tale', pull: 0.5 }); }
    // A letter for somebody close, with things that really happened to the writer.
    if (age > 17 && last('letter') > 6 && chance(p.id, Math.floor(w.now / w.year), 'letter') < (trait(p, /talkative|moved|gentle|private/) ? 0.3 : 0.14) * (frail || age > 60 ? 2 : 1)) {
      const q = w.humans().filter((x) => x.id !== p.id && !x.visitor && w.age(x) > 9 && p.knows[x.id] && (x.parents.includes(p.id) || p.parents.includes(x.id) || p.partners.includes(x.id) || tieOf(p, x).closeness > 0.5)).sort((a, b) => Number(b.island !== p.island) * 2 + tieOf(p, b).warmth + Number(b.parents.includes(p.id)) - Number(a.island !== p.island) * 2 - tieOf(p, a).warmth - Number(a.parents.includes(p.id)))[0];
      const lived = q ? (w.store.recall.get(p.id) ?? []).filter((m) => m.source === 'lived' && m.salience >= 0.5 && /^(?:I|We|My) /.test(m.text) && !/["“#]|I wrote|I read|I looked at/.test(m.text) && m.text.length > 24 && m.text.length < 190).filter((m, i, l) => l.findIndex((x) => x.text.slice(0, 24) === m.text.slice(0, 24)) === i) : [], pick = lived.sort((a, b) => b.salience + 0.5 * chance(p.id, b.id, 'tell') - a.salience - 0.5 * chance(p.id, a.id, 'tell')).slice(0, 3).sort((a, b) => a.t - b.t);
      const from = Object.entries(p.arts ?? {}).filter(([k, v]) => !k.includes('.') && k !== 'letters' && !!v.from && !!p.knows[v.from]).sort((a, b) => chance(p.id, a[0]) - chance(p.id, b[0]))[0]; if (q && pick.length > 1) out.push({ as: 'letter', title: 'To ' + p.knows[q.id], text: [p.knows[q.id] + '.', ...pick.map((m) => m.text), ...(from ? [cap(called(w, p, w.person(from[1].from)!)) + ' taught me ' + entry(from[0])!.name + '.'] : []), p.named ? p.name + '.' : ''].filter(Boolean).join(' '), to: q.id, mark: 'letter', pull: 0.5 });
    }
    return out.sort((a, b) => b.pull - a.pull)[0];
  });
}
/** Who puts down the years: whoever keeps records, or else the one who is closest to that. */
const chronicler = (w: World, site: Id): Person | undefined => noted(w, w, 'chronicler ' + site, 24, () => { const rank = ['keeper of records', 'priest', 'teacher', 'storyteller', 'clock keeper']; return w.humans().filter((q) => !q.visitor && siteOf(w, q) === site && literate(q) && w.age(q) > 18 && rank.includes(q.trade ?? '')).sort((a, b) => rank.indexOf(a.trade!) - rank.indexOf(b.trade!) || a.bornT - b.bornT)[0]; });
/** A text about to fall apart that has no sound copy anywhere near. */
const failing = (w: World, p: Person): Thing | undefined => noted(w, p, 'failing', 8, () => { const all = library(w, p.island), of = (t: Thing): Id | undefined => w.store.t.edition.get(t.text!.edition)?.work; return all.filter((x) => x.t.wear > 0.6 && !x.t.gone && w.store.t.work.get(of(x.t) ?? '')?.kind !== 'letter' && open(w, p, x.t) && !all.some((y) => y !== x && y.t.wear < 0.5 && !y.t.gone && of(y.t) === of(x.t)) && !w.humans().some((q) => q.id !== p.id && q.routine?.data?.copying === x.t.id)).sort((a, b) => b.t.wear - a.t.wear)[0]?.t; });
const mine = (w: World, p: Person): Thing | undefined => w.held(p).find((t) => t.text && t.madeBy === p.id && w.now - (t.madeT ?? 0) < DAY);
const raw = (w: World, p: Person): Thing | undefined => noted(w, p, 'raw', 2, () => { const now = w.now; return nearest(w, w.at(p), 90, (t) => t.model === 'food' && (t.portions ?? 0) >= 6 && t.special?.kind !== 'cooked' && !!t.spoilT && t.spoilT > now && t.spoilT < now + 3 * DAY && !/dried|bread|flour|cheese|grain|milk/.test(t.name) && open(w, p, t), ['food']); });
const grain = (w: World, p: Person): Thing | undefined => noted(w, p, 'grain', 2, () => nearest(w, w.at(p), 120, (t) => t.model === 'food' && (t.name === 'grain' || t.name === 'flour') && (t.portions ?? 0) >= 4 && (t.spoilT ?? Infinity) > w.now && open(w, p, t), ['food']));
const fibre = (w: World, p: Person): Thing | undefined => nearest(w, w.at(p), 130, (t) => t.model === 'rope' && t.special?.kind === 'fibre' && (t.portions ?? 0) >= 2 && open(w, p, t), ['rope']);
const dry = (c: Ctx): number => (c.rain > 0.5 ? 0.3 : c.rain > 0.15 ? 0.6 : 1);
/** Bring something to a fire and make something of it there. */
function hearthwork(w: World, p: Person, c: Ctx, r: Parameters<Occupation['lay']>[3], find: Thing | undefined, amount: number, label: string): Habit[] | null {
  const d = (r.data ??= {}), hot = kitchenOf(w, p, c); if (!hot || d.done) return d.done === 1 ? ((d.done = 2), stow(w, p)) : null; const lit = light(w, p, hot); if (!lit) return null; if (lit.length) return ((d.lit = ((d.lit as number | undefined) ?? 0) + 1) as number) > 3 ? null : lit;
  const have = w.held(p).find((t) => t.id === d.stuff || t.name === find?.name && t.model === 'food'); if (!have) { if (!find || d.fetched) return null; d.fetched = 1; d.stuff = find.id; return [...fetch(w, p, r, find, amount), go(id(hot.id))]; } d.done = 1; return [...(near(w, p, hot.pos, 2) ? [] : [go(id(hot.id))]), { verb: 'make', label }];
}

const ROWS: Occupation[] = [
  { name: 'learning a trade', means: 'watch somebody skilled at their work and lend a hand', as: 'learning from somebody at work', minutes: 80, listed: true,
    pull(w, p, c) { if (c.age < 7 || c.age > 66 || c.h < 7.5 || c.h > 18.5 || c.light < 0.2) return 0; const x = beside(w, p, c.age); if (!x) return 0; const e = entry(x.key)!; return (c.age < 9 ? 0.6 : c.age < 13 ? 1 : c.age < 24 ? 1.8 : p.trade && e.art.trades.includes(p.trade) && !e.find ? 1.4 : 0.22) * dry(c); },
    lay(w, p, c, r) {
      const d = (r.data ??= {}), old = w.person(d.with as Id | undefined), x: Lesson | undefined = old && !p.arts?.[d.key as string] ? { q: old, key: d.key as string } : beside(w, p, c.age); if (!x || p.arts?.[x.key] || !x.q.alive || !w.conscious(x.q) || x.q.island !== p.island || !knows(x.q, x.key)) { notes.get(p)?.delete('beside'); return null; }
      d.with = x.q.id; d.key = x.key; const skill = entry(x.key)!.art.skill; return [...(near(w, p, w.at(x.q), 3) ? [] : [go(id(x.q.id))]), wait(w, p, 1.5, 4, chance(p.id, w.now) < 0.5 ? 'look_around' : 'reach', 'learning from somebody at work', { with: x.q.id, gain: { skill, amount: 0.25 + 0.35 * practised(x.q, skill), tie: 0.006, art: x.key } })];
    } },
  { name: 'taking something apart', means: 'take something apart to see how it was made', as: 'taking something apart', minutes: 60, listed: true,
    pull: (w, p, c) => { if (c.age < 13 || c.age > 72 || c.h < 8 || c.h > 20 || w.now - (p.routine?.last['taking something apart'] ?? -1e12) < 1.5 * DAY) return 0; const x = puzzle(w, p); if (!x) return 0; const e = entry(x.keys[0]!)!, gone = !knowers(w, x.keys[0]!, siteOf(w, p)).length, keen = trait(p, /curious|ambitious|careful/), own = !!p.trade && e.art.trades.includes(p.trade); return gone ? (own ? 1.6 : keen ? 0.8 : 0.1) : keen || own ? 0.12 : 0; },
    lay(w, p, _c, r) {
      const d = (r.data ??= {}), t = w.thing(d.thing as Id | undefined) ?? puzzle(w, p)?.t; if (!t || t.gone || d.seen) return null; d.thing = t.id; if (!d.sat) { d.sat = 1; return [...(near(w, p, w.posOfThing(t), 1.9) ? [] : [go(id(t.id))]), wait(w, p, 3, 6, 'reach', 'taking something apart', { face: w.posOfThing(t) })]; }
      d.seen = 1; if (!near(w, p, w.posOfThing(t), 3)) return null; notes.get(p)?.delete('puzzle'); for (const k of artsOf(w, t, craftNamed(t.name))) if (!p.arts?.[k]) learnArt(w, p, k, entry(k)!.hours * 0.2, 'thing', { of: t.id, name: t.name }); t.wear = clamp(t.wear + 0.3, 0, 1); if (t.wear >= 1) w.destroy(t, 'taken apart'); else w.touchThing(t); return [wait(w, p, 1, 3, 'look_around', 'taking something apart')];
    } },
  { name: 'trying it out', means: 'try to make something nobody here can make', as: 'trying something out', minutes: 80,
    // Only for what no neighbour, page or thing could teach.
    pull(w, p, c) { if (c.age < 16 || c.age > 66 || c.h < 8 || c.h > 19 || !p.trade) return 0; const k = lost(w, p); return k ? (trait(p, /curious|stubborn|ambitious|careful/) ? 0.7 : 0.3) : 0; },
    lay(w, p, _c, r) { const k = lost(w, p); if (!k || (r.data ??= {}).tries as number > 4) return null; r.data.tries = ((r.data.tries as number | undefined) ?? 0) + 1; const bench = nearest(w, w.at(p), 120, (t) => ['workbench', 'loom', 'oven', 'anvil', 'desk', 'table'].includes(t.model) && mayUse(w, p, t), ['workbench', 'loom', 'oven', 'anvil', 'desk', 'table']); const long_ = wait(w, p, 2, 5, 'reach', 'trying something out', bench ? { face: w.posOfThing(bench) } : {}); learnArt(w, p, k, (0.2 * (long_.minutes ?? 10)) / 60, 'tried'); return [...(bench && !near(w, p, w.posOfThing(bench)) ? [go(id(bench.id))] : []), long_]; } },
  { name: 'looking something up', means: 'read up on how something is done', as: 'reading', minutes: 40, listed: true,
    pull: (w, p, c) => { if (c.age < 11 || c.h < 7 || c.h > 22 || !literate(p) || w.now - (p.routine?.last['looking something up'] ?? -1e12) < 0.8 * DAY) return 0; const x = manual(w, p); return x ? (x.keys.some((k) => !p.arts?.[k] && !!p.trade && entry(k)!.art.trades.includes(p.trade)) ? 1.3 : 0.3) * (c.h > 18 || c.rain > 0.3 ? 1.5 : 1) : 0; },
    lay(w, p, _c, r) { const d = (r.data ??= {}), t = w.thing(d.page as Id | undefined) ?? manual(w, p)?.t; if (!t || t.gone) return null; d.page = t.id; const n = (d.reads as number | undefined) ?? 0; if (n > 1) { notes.get(p)?.delete('manual'); return null; } d.reads = n + 1; return [...(near(w, p, w.posOfThing(t), 1.6) ? [] : [go(id(t.id))]), { verb: 'read', target: id(t.id) }]; } },
  { name: 'putting something on paper', means: 'write down what should not be forgotten', as: 'writing', minutes: 50,
    pull: (w, p, c) => (literate(p) && c.age > 15 && c.h > 7.5 && c.h < 22 && !p.lease && w.now - (p.routine?.last['putting something on paper'] ?? -1e12) > 0.6 * DAY && sheets(w, p.island) > 0 ? draft(w, p)?.pull ?? 0 : 0),
    lay(w, p, _c, r) {
      const d = (r.data ??= {}); if (d.wrote) { const t = mine(w, p); if (!t || d.away) return null; d.away = 1; const q = w.person(d.to as Id | undefined); if (q?.alive && q.island === p.island && w.conscious(q)) { t.owner = q.id; w.touchThing(t); return [go(id(q.id)), { verb: 'give', target: id(q.id), other: id(t.id) }]; } if (q) t.owner = q.id; ((d.took ??= []) as Id[]).push(t.id); return stow(w, p); }
      const x = draft(w, p), t = blank(w, p); if (!x || !t) return null; if (t.held?.person !== p.id) { if (d.fetched) return null; d.fetched = 1; return fetch(w, p, r, t, 2); }
      // While somebody may be watching, what goes on the page is the writer's own. Habit only brings the paper.
      if (w.speed <= 1) { d.wrote = 1; w.tell(p, x.mark === 'craft' ? 'There is paper in your hand. ' + (knowers(w, ARTS.find((a) => a.to === x.title.slice(7))?.key ?? '', siteOf(w, p)).length < 2 ? 'You know of nobody else here who can ' : 'Hardly anybody here can ') + x.title.slice(7) + ', and no page here says how.' : 'There is paper in your hand.'); w.need(p); return [wait(w, p, 1, 3, 'write', 'writing', { settled: true })]; }
      d.wrote = 1; if (x.to) d.to = x.to; r.last['!wrote ' + x.mark] = w.now; notes.get(p)?.delete('draft'); notes.get(w)?.delete('told'); notes.get(w)?.delete('library ' + p.island); return [{ verb: 'write', target: id(t.id), label: x.title, text: x.text, as: x.as }];
    } },
  { name: 'copying a worn page', means: 'copy out a text that is falling apart', as: 'writing', minutes: 60, listed: true,
    pull: (w, p, c) => (literate(p) && c.age > 13 && c.h > 7.5 && c.h < 21 && (p.skills.writing ?? 0) > 14 && sheets(w, p.island) > 0 && failing(w, p) ? (p.trade && ['keeper of records', 'priest', 'teacher', 'storyteller'].includes(p.trade) ? 0.6 : trait(p, /careful|patient|routine|private/) ? 0.3 : 0.08) * (w.now - (p.routine?.last['copying a worn page'] ?? -1e12) < 3 * DAY ? 0.1 : 1) : 0),
    lay(w, p, _c, r) { const d = (r.data ??= {}); if (d.copied) { const t = mine(w, p); if (!t || d.away) return null; d.away = 1; ((d.took ??= []) as Id[]).push(t.id); return stow(w, p); } const page = w.thing(d.copying as Id | undefined) ?? failing(w, p), t = blank(w, p); if (!page || page.gone || !t) return null; d.copying = page.id; if (t.held?.person !== p.id) { if (d.fetched) return null; d.fetched = 1; return fetch(w, p, r, t, 2); } d.copied = 1; notes.get(p)?.delete('failing'); notes.get(w)?.delete('library ' + p.island); return [...(near(w, p, w.posOfThing(page), 1.6) ? [] : [go(id(page.id))]), { verb: 'copy', target: id(page.id) }]; } },
  { name: 'making paper', means: 'make paper from flax', as: 'making paper', minutes: 90, listed: true,
    pull: (w, p, c) => (knows(p, 'paper') && c.age > 13 && c.h > 7 && c.h < 18 && c.light > 0.2 && sheets(w, p.island) < 24 && fibre(w, p) ? (p.trade && ['keeper of records', 'teacher', 'priest'].includes(p.trade) ? 1.6 : 0.4) * dry(c) : 0),
    lay(w, p, _c, r) { const d = (r.data ??= {}); if (d.made) return d.made === 1 ? ((d.made = 2), stow(w, p)) : null; const has = w.held(p).find((t) => t.special?.kind === 'fibre' && (t.portions ?? 0) >= 2); if (!has) { const t = fibre(w, p); if (!t || d.fetched) return null; d.fetched = 1; return fetch(w, p, r, t, 4); } const well = [...w.store.t.structure.values()].filter((s) => s.kind === 'well' && s.island === p.island).sort((a, b) => dist2(a.pos, w.at(p)) - dist2(b.pos, w.at(p)))[0], shore = well ? undefined : waterBy(w, w.at(p), 90, 0.05); if (!well && !shore) return null; d.made = 1; notes.get(w)?.delete('sheets ' + p.island); return [go(well ? id(well.id) : spot(...shore!)), { verb: 'make', label: 'paper' }]; } },
  { name: 'baking', means: 'bake bread', as: 'baking', minutes: 60, listed: true,
    pull: (w, p, c) => (knows(p, 'bread') && c.age > 11 && c.h > 5.5 && c.h < 16 && grain(w, p) && !w.humans().some((q) => q.id !== p.id && q.home === p.home && (q.routine?.name === 'baking' || w.now - (q.routine?.last.baking ?? -1e12) < 0.5 * DAY)) ? (p.trade === 'cook' ? 1.4 : 0.35) : 0), lay: (w, p, c, r) => hearthwork(w, p, c, r, grain(w, p), 8, 'bread') },
  { name: 'putting food by', means: 'dry and smoke food so that it keeps', as: 'drying food', minutes: 70, listed: true,
    pull: (w, p, c) => (knows(p, 'drying') && c.age > 11 && c.h > 7 && c.h < 18 && raw(w, p) ? (p.trade === 'cook' || p.trade === 'fisher' ? 1.1 : 0.4) : 0), lay: (w, p, c, r) => hearthwork(w, p, c, r, raw(w, p), 12, 'dried food') },
];
/** How a trade was picked up before anybody had to know a craft: some hours beside whoever has one. */
const BEFORE: Pick<Occupation, 'pull' | 'lay'> = {
  pull: (_w, p, c) => (c.age >= 9 && c.age < 24 && !p.trade && c.h > 7.5 && c.h < 18 && c.light > 0.2 ? (c.age < 13 ? 0.8 : 1.5) * dry(c) : 0),
  lay(w, p, _c, r) { const q = w.person(r.data?.with as Id | undefined) ?? masterOf(w, p); if (!q?.alive || !w.conscious(q) || !q.trade || q.island !== p.island) return null; (r.data ??= {}).with = q.id; const skill = handOf(q.trade); return [...(near(w, p, w.at(q), 3) ? [] : [go(id(q.id))]), wait(w, p, 1.5, 4, chance(p.id, w.now) < 0.5 ? 'look_around' : 'reach', 'learning from somebody at work', { with: q.id, gain: { skill, amount: 0.25 + 0.35 * practised(q, skill), tie: 0.006 } })]; },
};
export const HANDED: Occupation[] = ROWS.map((o, i) => ({ ...o, pull: (w, p, c) => (HANDING.on ? o.pull(w, p, c) : i ? 0 : BEFORE.pull(w, p, c)), lay: (w, p, c, r) => (HANDING.on ? o.lay(w, p, c, r) : i ? null : BEFORE.lay(w, p, c, r)) }));
/** A craft of their own trade that nobody around them has any more. */
const lost = (w: World, p: Person): string | undefined => noted(w, p, 'lost', 8, () => { const site = siteOf(w, p); return ARTS.filter((a) => a.trades.includes(p.trade!) && !p.arts?.[a.key] && !knowers(w, a.key, site).length).sort((a, b) => (p.half?.[b.key]?.h ?? 0) - (p.half?.[a.key]?.h ?? 0) || chance(p.id, a.key) - chance(p.id, b.key))[0]?.key; });
