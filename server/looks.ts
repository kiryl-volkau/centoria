// What one person makes out of another: from how far, in what light, from which side, and against the people they live among.
// The words come from shared/looks.ts. Nothing here says what somebody thinks of a face, a people or a colour.
import { DAY, HOUR, MINUTE, type Id } from '../shared/units.ts';
import type { Look } from '../shared/scene.ts';
import { among, changesOf, eyeWord, fitsOf, fullyOf, hairWord, kindOf, likeness, parseWant, plainLooks, saidOf, settled, skinWord, styleOf, type Among, type Bodily, type View, type Want } from '../shared/looks.ts';
import type { Person, Region } from './state.ts';
import type { World } from './world.ts';
import { LOOKS } from './looks-switch.ts';
import { markOf } from './peoples.ts';
import { tieOf } from './ties.ts';
import { ago, chance, dist2, hash } from './util.ts';

export { LOOKS } from './looks-switch.ts';

export const seenOf = (w: World, q: Person): Bodily['seen'] => (q.visitor ? (q.player ? w.store.meta.selves?.[q.id] : w.store.meta.visitor)?.seen ?? 'person' : q.bears ? 'woman' : 'man');
/** The sentence people had for a face before they saw more of it. Faces that are kept in words are kept in this one. */
export const plain = (w: World, q: Person): string => plainLooks(q.look, w.stage(q), seenOf(w, q), q.bears, markOf(q), !!q.visitor);
export function bodily(w: World, q: Person): Bodily {
  const head = w.worn(q, 'head'), body = w.worn(q, 'body');
  return { look: q.look, stage: w.stage(q), height: w.height(q), seen: seenOf(w, q), ...(head && /helm|mask|visor/.test(head.name) && !(q.look.over === 'hood' && !/closed|great helm|mask|visor/.test(head.name)) ? { cover: /closed|great helm|mask|visor/.test(head.name) ? 'closed' as const : 'open' as const } : q.look.over === 'hood' ? { cover: 'hood' as const } : {}), ...(body?.model === 'armour' ? { clad: true } : {}) };
}

// ------------------------------------------------------------ from where somebody stands
const NEAR = 4, YARD = 22, FAR = 60;
export function viewOf(w: World, v: Person, q: Person): View {
  const a = w.at(v), b = w.at(q), d = dist2(a, b); let n = d < NEAR ? 3 : d < YARD ? 2 : d < FAR ? 1 : 0;
  if (w.weather.daylight(w.now) <= 0.35 && !w.lit(b)) n -= d < 1.6 ? 1 : 2;
  if (d > 10) { const air = w.weather.at(w.now, b[0], b[2]); if (air.fog > 0.4 || air.snow > 0.5 || air.rain > 0.55 && d > 20) n--; }
  const back = d > 1.4 && !q.asleep && (-Math.sin(q.yaw) * (a[0] - b[0]) - Math.cos(q.yaw) * (a[2] - b[2])) / (Math.hypot(a[0] - b[0], a[2] - b[2]) || 1) < -0.35;
  return { near: Math.max(0, n) as View['near'], ...(back ? { back } : {}) };
}
/** What is usual where somebody lives. Counted anew four times a day. */
const usual = new WeakMap<World, Map<string, { t: number; a: Among }>>();
function hereabouts(w: World, island: string): Among {
  let m = usual.get(w); if (!m) usual.set(w, (m = new Map())); const had = m.get(island); if (had && w.now >= had.t && w.now - had.t < 6 * HOUR) return had.a;
  const a = among(w.humans().filter((q) => q.island === island && !q.visitor).map((q) => bodily(w, q))); m.set(island, { t: w.now, a }); return a;
}
/** Peoples somebody has a word for: their own, and those of anybody whose name they know. */
const words = new WeakMap<Person, { n: number; set: ReadonlySet<string> }>();
export function wordsFor(w: World, p: Person): ReadonlySet<string> {
  const n = Object.keys(p.knows).length, had = words.get(p); if (had && had.n === n) return had.set;
  const set = new Set<string>(Object.keys(p.look.blood ?? { human: 1 })); if (!p.look.blood) set.add('human');
  for (const id in p.knows) { const q = w.person(id); if (q && !q.being) for (const k of Object.keys(q.look.blood ?? { human: 1 })) set.add(k); } words.set(p, { n, set }); return set;
}
export const amongFor = (w: World, v: Person): Among => ({ ...hereabouts(w, v.island), words: wordsFor(w, v) });
/** Somebody as this person would describe them from where they stand. more: so many features beyond the usual two or three. */
export const seenAs = (w: World, v: Person, q: Person, more = 0, view = viewOf(w, v, q)): string => saidOf(bodily(w, q), view, amongFor(w, v), { more });
/** Somebody as they are in full, for whoever looks closely. */
export const closely = (w: World, v: Person, q: Person): string => { const view = viewOf(w, v, q); return view.near === 3 && !view.back ? fullyOf(bodily(w, q), amongFor(w, v)) : saidOf(bodily(w, q), view, amongFor(w, v), { most: 6 }); };
/** Everything about somebody, whoever looks. */
export const wholly = (w: World, q: Person): string => (LOOKS.on && !q.being ? fullyOf(bodily(w, q)) : w.looks(q));
/** Somebody as others know them from every day. */
export const wellKnown = (w: World, v: Person, q: Person, most = 5): string => saidOf(bodily(w, q), { near: 3 }, amongFor(w, v), { most });

// ------------------------------------------------------------ who it is
const close = (v: Person, q: Person): boolean => v.partners.includes(q.id) || v.parents.includes(q.id) || q.parents.includes(v.id) || v.caregivers.includes(q.id) || q.caregivers.includes(v.id) || tieOf(v, q).closeness > 0.5;
/** Whether a face or, for those one lives with, a bearing can be told from there. */
export function madeOut(w: World, v: Person, q: Person, view = viewOf(w, v, q)): boolean {
  if (q.being || view.near === 3 && !view.back) return true; const hidden = w.worn(q, 'head') ? /closed|great helm|mask|visor/.test(w.worn(q, 'head')!.name) : q.look.over === 'hood';
  return close(v, q) ? view.near >= 1 : view.near >= 2 ? !(view.back && hidden) : view.near === 1 && !hidden && (!view.back || w.now - (v.seen[q.id] ?? -1e12) < 10 * MINUTE);
}
/** Whom somebody takes a figure for that they cannot make out. They may be wrong: it goes by height, build and clothes, and by whom they have in mind. */
export function takenFor(w: World, v: Person, q: Person): Person | undefined {
  const b = bodily(w, q), hour = Math.floor(w.now / HOUR); let best: Person | undefined, high = 0.62;
  for (const id in v.knows) { const x = w.person(id); if (!x?.alive || x.id === v.id || x.being || x.island !== v.island || w.stage(x) !== b.stage && x !== q) continue;
    const s = 0.4 * Math.max(0, 1 - Math.abs(w.height(x) - b.height) / 0.14) + 0.2 * Math.max(0, 1 - Math.abs(x.look.build - q.look.build) / 0.5) + 0.25 * Number(x.look.garment[0] === q.look.garment[0]) + 0.15 * Number(kindOf(x.look) === kindOf(q.look)) + 0.22 * chance(w.seed, v.id, x.id, hour, 'taken'); if (s > high) { high = s; best = x; } }
  return best;
}

// ------------------------------------------------------------ what has changed about somebody
const SHOWN = 4 * DAY, /* A dye grows out in that time. */ GROWN = 60 * DAY;
type Mien = NonNullable<Person['mien']>; type Mark = NonNullable<Look['scars']>[number];
const copyOf = (l: Look): Mien['look'] => ({ skin: l.skin, hairHue: l.hairHue, hairDark: l.hairDark, hairStyle: l.hairStyle, beard: l.beard, ...(l.blood ? { blood: { ...l.blood } } : {}), ...(l.scars ? { scars: l.scars.map((x) => ({ ...x })) } : {}) });
const looked = new WeakMap<World, number>();
/** Notices for everybody at once what has become different about them since the last look, whoever or whatever did it. */
export function watchLooks(w: World): void {
  if (!LOOKS.on || w.now - (looked.get(w) ?? -1e12) < 5 * MINUTE && w.now >= (looked.get(w) ?? 0)) return; looked.set(w, w.now);
  for (const q of [...w.humans(), ...w.guests()]) {
    if (q.being) continue; if (settled(q.look)) w.touch(q); let grew = false; if (q.look.own?.t !== undefined && w.now - q.look.own.t > GROWN) { q.look.hairHue = q.look.own.hairHue; q.look.hairDark = q.look.own.hairDark; q.look.own = undefined; grew = true; w.touch(q); } const stage = w.stage(q), m = q.mien; if (!m) { q.mien = { look: copyOf(q.look), stage, lately: [] }; w.touch(q); continue; }
    const l = q.look, a = m.look; if (!grew && !q.visitor && (a.hairHue !== l.hairHue || a.hairDark !== l.hairDark)) l.own = !l.own ? { hairHue: a.hairHue, hairDark: a.hairDark } : l.own.hairHue === l.hairHue && l.own.hairDark === l.hairDark ? undefined : l.own; if (m.stage === stage && a.skin === l.skin && a.hairHue === l.hairHue && a.hairDark === l.hairDark && a.hairStyle === l.hairStyle && a.beard === l.beard && (a.scars?.length ?? 0) === (l.scars?.length ?? 0) && kindOf(a as Look) === kindOf(l)) continue;
    const b = bodily(w, q), s = changesOf({ ...b, look: { ...l, ...a, blood: a.blood, scars: a.scars } as Look, stage: m.stage }, b); q.mien = { look: copyOf(l), stage, lately: [...m.lately, ...(s.length ? [{ t: w.now, s }] : [])].slice(-4) }; w.touch(q);
  }
}
/** What somebody who knew them before finds different: of the last days, or since the two last met. */
export function changed(w: World, v: Person, q: Person, since = w.now - SHOWN): string[] {
  const from = v.met?.[q.id]; return (q.mien?.lately ?? []).filter((x) => x.t > since && !(from !== undefined && from > x.t)).flatMap((x) => x.s).slice(-2);
}
// Wounds of the head and the hands leave a mark where everybody sees it. Sleeves cover the rest.
const SPOTS = ['left cheek', 'right cheek', 'chin'] as const, CUTS = /cut|blade|sword|axe|knife|spear|arrow|claw|bite|bitten|fang|teeth|horn|tool|saw|weapon|struck|blow|whip|stone/i, BURNS = /fire|flame|burn|heat|scald/i;
/** Called by harm() in life.ts. */
export function marked(w: World, p: Person, region: Region, severity: number, cause: string): void {
  if (!LOOKS.on || severity < 0.35 || !['head', 'left hand', 'right hand'].includes(region)) return; const of = BURNS.test(cause) ? 'burn' as const : CUTS.test(cause) ? 'cut' as const : undefined; if (!of) return;
  const at = region === 'head' ? SPOTS[hash(w.seed, p.id, w.now, 'spot') % SPOTS.length]! : region as Mark['at'], l = (p.look.scars ?? []).filter((x) => x.at !== at); p.look.scars = [...l, { at, of, t: w.now }].slice(-5); w.touch(p);
}
/** Marks that are still open. */
export const fresh = (w: World, q: Person): string[] => (q.look.scars ?? []).filter((x) => x.t !== undefined && w.now - x.t < 6 * DAY).slice(-2).map((x) => (x.of === 'burn' ? 'a fresh burn' : 'a fresh cut') + ' on the ' + x.at);

// ------------------------------------------------------------ whose child somebody is
/** Which of a parent's features somebody has, in a few words, and only where it shows: what everybody here has says nothing. */
export function takesAfter(w: World, v: Person, q: Person): string | undefined {
  if (q.visitor || !q.parents.length || w.stage(q) === 'infant') return undefined; const out: string[] = [], b = bodily(w, q), a = hereabouts(w, v.island), rare = (k: string): boolean => (a.of.get(k) ?? 0) / Math.max(1, a.n) < 0.34, stage = b.stage, had = new Set<string>();
  for (const id of q.parents) {
    const x = w.person(id); if (!x || id !== v.id && !v.knows[id]) continue; const whose = id === v.id ? 'your' : w.called(v, x) + "'s", got: string[] = []; if (!whose || whose.startsWith('undefined')) continue;
    if (!had.has('eyes') && eyeWord(x.look) === eyeWord(q.look) && rare('eyes:' + eyeWord(q.look))) got.push('eyes'); if (!had.has('hair') && hairWord(x.look, 'adult') === hairWord(q.look, 'adult') && rare('hair:' + hairWord(q.look, stage) + ' ' + styleOf(q.look))) got.push('hair'); if (!had.has('skin') && skinWord(x.look) === skinWord(q.look) && rare('skin:' + skinWord(q.look))) got.push('skin');
    for (const g of got) had.add(g); if (got.length) out.push(whose + ' ' + got.slice(0, 2).join(' and '));
  }
  return out.length ? 'has ' + out.join(' and ') : undefined;
}

// ------------------------------------------------------------ whom somebody asks for
const ASKS = /look(?:s|ed)? like|seen|see |looking for|find |who is|which one|выгляд|вид(?:ел|ала|али|ишь)|ищу|ищем|найти|кто (?:это|так)|который|которая|похож/i;
/** What has just been asked about somebody's looks, answered from what this person has seen themselves. */
export function askedLooks(w: World, p: Person): string[] {
  const h = p.heard.findLast((x) => x.toMe && x.from !== p.id && w.now - x.t < 5 * MINUTE); if (!LOOKS.on || !h) return []; const text = h.lang === 'visitor' ? h.surface : w.language.understand(h.lang, h.surface, w.ear(p, h.lang)) ?? ''; if (!ASKS.test(text)) return [];
  const known = (q: Person): boolean => q.id !== p.id && !q.being && q.alive && q.id !== h.from, name = Object.keys(p.knows).map((id) => w.person(id)).find((q) => q && known(q) && [q.name, p.knows[q.id]!].some((n) => new RegExp('(?<![\\p{L}])' + n.replace(/[^\p{L}' -]/gu, '').slice(0, Math.max(3, n.length - 1)), 'iu').test(text)));
  if (name && /look(?:s|ed)? like|выгляд|как он|какая она|какой он/i.test(text)) return [w.called(p, name) + ' is ' + wellKnown(w, p, name) + '.'];
  const want = parseWant(text); if (!want || want.n < 1) return []; const hits = fitting(w, p, want, [...new Set([...Object.keys(p.knows), ...Object.keys(p.met ?? {})])].map((id) => w.person(id)).filter((q): q is Person => !!q && known(q) && p.seen[q.id] !== undefined));
  return hits.length ? hits.slice(0, 2).map(({ q, all }) => 'You have seen somebody who ' + (all ? 'fits' : 'nearly fits') + ' that: ' + (w.called(p, q) ? w.called(p, q) + ', ' : '') + wellKnown(w, p, q, 3) + ', last ' + ago(w.now - p.seen[q.id]!) + '.') : want.n > 1 ? ['You remember nobody who looks like that.'] : [];
}
/** Those who fit a description best, by what can be told of them from here or, without a place to look from, by all of it. */
export function fitting(w: World, p: Person, want: Want, from: readonly Person[], view?: (q: Person) => View): { q: Person; all: boolean; s: number }[] {
  const a = amongFor(w, p); return from.map((q) => ({ q, ...fitsOf(want, bodily(w, q), view?.(q) ?? { near: 3 }, a) })).filter((x) => x.s >= 0.6).sort((x, y) => y.s - x.s || (p.seen[y.q.id] ?? 0) - (p.seen[x.q.id] ?? 0));
}

// ------------------------------------------------------------ whom somebody likes to look at
/** From 0 to 1, spread evenly, and different for everybody. It goes by hair, eyes, height, build and beard and leaves out people and skin, of which nobody here is given an opinion. */
export function pleasing(w: World, p: Person, q: Person): number {
  const l = q.look, of = (k: string, v: string): number => chance(w.seed, p.id, k, v, 'pleases'), h = w.height(q) - w.height(p); const s = (of('hair', hairWord(l, w.stage(q))) + of('eyes', eyeWord(l)) + of('height', h > 0.12 ? 'taller' : h < -0.12 ? 'smaller' : 'level') + of('build', l.build > 0.6 ? 'broad' : l.build < 0.35 ? 'slight' : 'even') + of('style', String(styleOf(l)))) / 5;
  // Five even draws lie close to a bell around the middle. This lays them out evenly again.
  const z = (s - 0.5) / 0.1291; return 1 / (1 + Math.exp(-1.702 * z));
}
export { likeness };
export type { Id };
