// Tunes that people find, sing, play together, hand on, change by mistake and forget. What a tune is and how it is written stands in shared/music.ts, how it sounds in client/src/audio.
// Nobody is told to make one. Somebody hums, and what comes of it leans on what they have heard. Others get it into their ear or do not.
import { DAY, HOUR, MINUTE, SECOND, dateOf, type Id } from '../shared/units.ts';
import { shapeOf } from '../shared/races.ts';
import { MANNERS, MOST, SCALES, TUNES, carried, faults, find, forHorn, homeFor, homeOn, lengthOf, likeness, linesOf, octaveFor, print, read, settle, syllables, toneOf, vary, voiceReach, type Heard, type InstrumentKind, type Manner, type PartName, type Piece, type Scale, type Tone, type TuneKind, type TuneLine, type TuneWho } from '../shared/music.ts';
import type { EventRecord, HasTune, Person, Thing, Tune } from './state.ts';
import type { World } from './world.ts';
import type { Occupation } from './routine.ts';
import { fame } from './bonds.ts';
import { extents } from './catalog.ts';
import { startPlay, willing } from './company.ts';
import { id, type Habit } from './habit.ts';
import { practise, practised } from './matter.ts';
import { MUSIC } from './music-switch.ts';
import { raceOf } from './peoples.ts';
import { stir } from './soul.ts';
import { feel, tieOf } from './ties.ts';
import { TECHNIQUES, VERBS, cap, thingOf } from './verbs.ts';
import { literate } from './arts.ts';
import { chance, clamp, dist2, newId } from './util.ts';

export { MUSIC } from './music-switch.ts';
/** Bounds, so that nothing piles up: tunes that live at one place, in one head, and as versions of one and the same. */
const LIMIT = { site: 90, head: 24, line: 9, ear: 16, made: 3 } as const;
const hourOf = (w: World): number => dateOf(w.now, w.store.meta.calendar).dayFraction * 24;
const all = (w: World): Map<Id, Tune> => w.store.t.tune, read_ = new WeakMap<Tune, Piece>();
/** The piece as it can be sung. Notes never change, so it is read once. */
export function pieceOf(t: Tune): Piece { let p = read_.get(t); if (!p) { const x = read(t.notes, t); p = typeof x === 'string' ? { scale: t.scale, metre: t.metre, pace: t.pace, phrases: [[{ step: 0, len: 48 }]] } : x; if (t.words?.length) p.words = t.words; read_.set(t, p); } return p; }
export const tunesOf = (w: World, p: Person): Tune[] => Object.keys(p.tunes ?? {}).map((k) => all(w).get(k)).filter((t): t is Tune => !!t);
export const singersOf = (w: World, t: Tune): Person[] => [...w.living()].filter((p) => p.tunes?.[t.id]);
const CALLED: Record<TuneKind, string> = { lullaby: 'a lullaby', work: 'a work song', dance: 'a dance', march: 'a march', lament: 'a lament', hymn: 'a hymn', song: 'a song', call: 'a call' };
/** By its name, or as people do by how it begins, not broken off at a small word. */
const shortly = (t: Tune): string | undefined => t.name ?? (t.words?.[0] ? t.words[0].split(/[,.;:!?…]/)[0]!.split(/\s+/).slice(0, 5).join(' ').replace(/(\s+(and|or|the|a|an|of|to|for|in|on|at|with|by|from|that|но|и|а|на|в|во|с|со|к|от|у|за|по|из|не|что|как))+$/i, '') : undefined);
/** What it is called in passing, as whoever looks on would say it. */
const say = (w: World, q: Person, t: Tune): string => { const n = shortly(t), by = w.person(t.by); return CALLED[t.kind] + (n ? ' called "' + n + '"' : '') + (by && by.id !== q.id && (q.knows[by.id] || q.tunes?.[t.id]) ? ' by ' + w.nameFor(q, by) : ''); };
const told = (w: World, t: Tune): string => { const n = shortly(t), by = w.person(t.by); return CALLED[t.kind] + (n ? ' called "' + n + '"' : '') + (by ? ' by ' + by.name : ''); };

// ---------------------------------------------------------------- who somebody is to music
/** An ear and a voice are born with somebody. Practice does the rest. */
const bent = (p: Person): number => chance(p.id, 'music') ** 1.4;
const manner = (p: { look: Person['look'] }): Manner => MANNERS[raceOf(p)] ?? MANNERS.human!;
const pitchOf = (w: World, p: Person): number => ({ infant: 430, child: 320, youth: 235, adult: 0, elder: 0 }[w.stage(p)] || (p.voice.lower ? 125 : 205)) * shapeOf(p.look.blood).pitch * (0.94 + 0.12 * chance(p.id, 'voice'));
/** How well somebody does this one tune: hands and voice, and how often they have done it. */
const ableIn = (p: Person, t: Tune): number => { const n = p.tunes?.[t.id]?.n ?? 0; return clamp(0.18 + 0.3 * bent(p) + 0.42 * practised(p, 'music') + 0.25 * (n / (n + 4)), 0, 0.98); };
const MODELS: Partial<Record<Thing['model'], InstrumentKind>> = { flute: 'flute', lute: 'lute', harp: 'harp', horn: 'horn', fiddle: 'fiddle', handdrum: 'drum', handbell: 'bell' }, STRINGS: Partial<Record<InstrumentKind, number>> = { lute: 4, harp: 12, fiddle: 3 };
/** The sound of a thing out of its size and matter, or nothing if it gives none. A piece that somebody hollowed out round at the bench can be blown like a flute. */
export function toneFrom(t: Thing): Tone | undefined {
  const e = [...extents(t.shape)].sort((a, b) => b - a), kind = MODELS[t.model], made = clamp((t.tale?.q ?? 0.35 + 0.5 * chance(t.id, 'made')) - 0.5 * t.wear, 0, 1); if (kind) return toneOf(kind, { length: e[0]!, width: e[1]!, material: t.material, mass: t.mass, made, ...(STRINGS[kind] ? { strings: (t.special?.data.strings as number | undefined) ?? STRINGS[kind]! } : {}) });
  const bore = t.shape.type === 'box' ? t.shape.worked?.cuts.find((c) => c.k === 'bore') : undefined; return bore && e[0]! >= 0.14 && e[0]! <= 1.2 && e[1]! < 0.09 ? toneOf('flute', { length: e[0]!, width: e[1]! * 0.7, material: t.material, made }) : undefined;
}
export const isInstrument = (t: Thing): boolean => !!MODELS[t.model] || !!toneFrom(t);
const inHand = (w: World, p: Person): Thing | undefined => w.held(p).find((t) => t.held!.slot !== 'back' && isInstrument(t));

// ---------------------------------------------------------------- made, learned, lost
interface Making { kind: TuneKind; how: Tune['how']; name?: string | undefined; about?: Id | undefined; from?: Tune | undefined; quiet?: boolean; wordsBy?: Id | undefined }
export function putTune(w: World, p: Person | undefined, x: Piece, o: Making, at?: { island: Id; folk: string }): Tune {
  const t: Tune = { id: newId('tn'), kind: o.kind, ...(o.name ? { name: o.name.slice(0, MOST.name) } : {}), notes: print(x), scale: x.scale, metre: x.metre, pace: x.pace, ...(x.words?.length ? { words: x.words } : {}), by: p?.id ?? '', ...(o.wordsBy ? { wordsBy: o.wordsBy } : {}), ...(o.about ? { about: o.about } : {}), t: w.now, island: p?.island ?? at!.island, folk: p ? raceOf(p) : at!.folk, how: o.how, ...(o.from ? { from: o.from.id } : {}), root: '', sung: 0, lastT: w.now };
  t.root = o.from?.root ?? t.id; w.store.put('tune', t); if (!p) return t; own(w, p, t, { how: 'made', t: w.now, n: 2, lastT: w.now });
  if (o.quiet) return t; const about = w.person(o.about), out = o.how === 'slip' ? ' has ' : o.how === 'words' ? ' put words to ' : o.how === 'varied' || o.how === 'carried' ? ' made another version of ' : ' made ', thing = o.from && o.how !== 'slip' ? told(w, o.from) : told(w, { ...t, by: '' });
  w.store.emit({ kind: o.how === 'slip' || o.how === 'varied' || o.how === 'carried' ? 'tune.changed' : o.how === 'words' ? 'tune.worded' : 'tune.made', filter: 'knowledge', text: o.how === 'slip' ? p.name + ' has ' + told(w, o.from!) + ' in their ear a little differently' : p.name + out + thing + (about && about.id !== p.id ? ', for ' + about.name : ''), people: [p.id, ...(about && about.id !== p.id ? [about.id] : [])], pos: w.at(p), witnesses: [p.id] });
  if (o.how !== 'slip') { w.remember(p, 'I made ' + (o.how === 'words' ? 'words to ' + (o.from ? say(w, p, o.from) : 'a tune') : say(w, p, t)) + (about ? about.id === p.id ? '' : ', for ' + w.nameFor(p, about) : '') + ' and can sing it.', { kind: 'skill', salience: 0.7, cues: ['song', 'tune', ...(shortly(t) ? [shortly(t)!] : [])] }); practise(w, p, 'music', 2); } return t;
}
/** Into the head. Whoever has too many lets go of the one that was longest silent. */
function own(w: World, p: Person, t: Tune, h: HasTune): void { const l = (p.tunes ??= {}); l[t.id] = h; if (p.ear) delete p.ear[t.id]; const k = Object.keys(l); if (k.length > LIMIT.head) { const x = k.filter((i) => i !== t.id).sort((a, b) => l[a]!.lastT + l[a]!.n * DAY - l[b]!.lastT - l[b]!.n * DAY)[0]!; delete l[x]; } w.touch(p); }
const alive = (w: World, island: Id): number => { let n = 0; for (const t of all(w).values()) if (t.island === island && t.lostT === undefined) n++; return n; };
const lineOf = (w: World, root: Id): number => { let n = 0; for (const t of all(w).values()) if (t.root === root && t.lostT === undefined) n++; return n; };
/** It has settled. Not everybody has it exactly as it was, and whoever grew up with other tunes hears it in their own way. */
export function learnTune(w: World, p: Person, t: Tune, how: 'heard' | 'taught' | 'read', from?: Person): Tune {
  if (p.tunes?.[t.id]) return t; const x = pieceOf(t), true_ = 0.35 * bent(p) + 0.4 * practised(p, 'music') + (how === 'taught' ? 0.35 : how === 'read' ? 0.6 : 0) + (w.age(p) < 10 ? -0.1 : 0.05), room = lineOf(w, t.root) < LIMIT.line && alive(w, p.island) < LIMIT.site; let mine = t;
  if (room && !p.visitor) { const strange = t.folk !== raceOf(p) ? carried(x, manner(p)) : x; if (strange !== x && how !== 'read' && !faults(strange).length && chance(p.id, t.id, 'own way') < 0.5) mine = putTune(w, p, { ...strange, ...(x.words ? { words: x.words } : {}) }, { kind: t.kind, how: 'carried', from: t, name: t.name, about: t.about });
    else if (chance(p.id, t.id, w.now, 'slip') > 0.55 + 0.6 * true_) { const y = vary(x, p.id + t.id, 0.05 + 0.14 * (1 - clamp(true_, 0, 1))); if (print(y) !== t.notes && !faults(y).length && ![...all(w).values()].some((o) => o.root === t.root && o.notes === print(y))) mine = putTune(w, p, { ...y, ...(x.words ? { words: x.words } : {}) }, { kind: t.kind, how: 'slip', from: t, name: t.name, about: t.about }); } }
  own(w, p, mine, { how, t: w.now, ...(from ? { from: from.id } : {}), n: 0, lastT: w.now }); if (p.ear) delete p.ear[t.id]; if (mine !== t && p.tunes) delete p.tunes[t.id];
  w.store.emit({ kind: 'tune.learned', filter: 'knowledge', text: p.name + (how === 'read' ? ' learned ' + told(w, t) + ' from a sheet' : from ? ' learned ' + told(w, t) + ' from ' + from.name : ' learned ' + told(w, t)), people: [p.id, ...(from ? [from.id] : [])], pos: w.at(p), witnesses: [p.id] });
  if (!p.visitor) w.remember(p, 'I can sing ' + say(w, p, mine) + ' now' + (from ? '. I have it from ' + w.nameFor(p, from) : '') + '.', { kind: 'skill', salience: how === 'taught' ? 0.45 : 0.3, cues: ['song', 'tune', ...(shortly(mine) ? [shortly(mine)!] : [])] });
  // Somebody is spoken of for a tune once it goes round without them.
  const by = w.person(t.by); if (by && t.knownT === undefined) { const n = w.humans().filter((q) => q.id !== by.id && tunesOf(w, q).some((y) => y.root === t.root)).length; if (n >= 8) { t.knownT = w.now; w.store.touch('tune', t.id); fame(w, by, 'craft', 3); w.store.emit({ kind: 'tune.known', filter: 'knowledge', text: 'Many can sing ' + told(w, t), people: [by.id], pos: w.at(p) }); if (by.alive) { w.tell(by, 'Others sing ' + say(w, by, t) + ' of yours now.'); stir(w, by, 0.4, 'others sing what you made'); } } }
  return mine;
}
/** How an ear takes to a tune: what is like the tunes it knows, what fits the hour, and who is singing. -1 to 1. */
export function taste(w: World, q: Person, t: Tune, by: Person | undefined, skill: number): number {
  const own_ = manner(q).scales.some((x) => x[0] === t.scale) || tunesOf(w, q).some((x) => x.scale === t.scale), h = hourOf(w), often = q.ear?.['#' + t.id] ?? 0, late = (h > 22.5 || h < 5) && t.kind !== 'lullaby' && t.kind !== 'lament';
  return clamp((own_ ? 0.18 : -0.22) + 0.6 * (chance(q.id, t.root, 'likes') - 0.42) + 0.7 * (skill - 0.45) + (by ? 0.35 * tieOf(q, by).warmth : 0) + (t.about === q.id || t.by === q.id ? 0.4 : 0) + (grieves(w, q) ? t.kind === 'lament' || t.kind === 'hymn' ? 0.3 : t.kind === 'dance' ? -0.5 : 0 : 0) - 0.05 * often - (late ? 0.5 : 0) - q.body.stress / 260, -1, 1);
}
/** Somebody close to them was laid to rest lately. */
const grieves = (w: World, p: Person): boolean => (p.routine?.last['?grief'] ?? -1e12) > w.now - 3 * DAY;
/** Everybody in reach has it in their ear a little more, and it does something to them or nothing. */
function reaches(w: World, by: Person, t: Tune, reach: number, skill: number, times: number): void {
  const at = w.at(by); t.sung++; t.lastT = w.now; w.store.touch('tune', t.id);
  for (const q of w.living()) {
    if (q.id === by.id || q.being || q.asleep || w.age(q) < 3 || w.space.hears(at, w.at(q), reach) <= 0.12) continue;
    const v = taste(w, q, t, by, skill), ear = (q.ear ??= {}), tired = '#' + t.id; ear[tired] = (ear[tired] ?? 0) + 1; w.touch(q);
    if (v > 0.3) q.body.stress = clamp(q.body.stress - 5 * v, 0, 100); else if (v < -0.3) { q.body.stress = clamp(q.body.stress - 3 * v, 0, 100); feel(w, q, by, 0.012 * v, 0); }
    if (Math.abs(v) > 0.55 && chance(q.id, w.now, 'moved') < 0.35) stir(w, q, 0.35 * v, (v > 0 ? 'you heard ' : 'you had to listen to ') + say(w, q, t) + ' from ' + w.nameFor(q, by), { who: by.id });
    if (q.tunes?.[t.id] || tunesOf(w, q).some((x) => x.root === t.root)) continue; const n = (ear[t.id] = Math.round(((ear[t.id] ?? 0) + (0.35 + 0.5 * bent(q) + 0.35 * practised(q, 'music')) * (0.7 + 0.5 * Math.max(0, v)) * Math.min(1.5, 0.6 + 0.3 * times)) * 100) / 100);
    if (n > 2.6 + 0.12 * Object.keys(q.tunes ?? {}).length && v > -0.25) learnTune(w, q, t, 'heard', by); const k = Object.keys(ear); if (k.length > LIMIT.ear * 2) for (const x of k.sort((a, b) => ear[a]! - ear[b]!).slice(0, k.length - LIMIT.ear * 2)) delete ear[x];
  }
}

// ---------------------------------------------------------------- which one
const HYMN = new Set(['praying', 'leading prayers', 'going to the giving', 'holding the giving']), GRAVE = new Set(['burying the dead', 'visiting a grave']), WORK = new Set(['gardening', 'building', 'woodcutting', 'carpentry', 'weaving', 'mending the house', 'gathering', 'pottery', 'raising a house', 'fishing']), COMPANY = new Set(['keeping company', 'drinking together', 'holding a feast', 'making music', 'resting']), WAY = new Set(['going over land', 'standing guard']);
const feasts = new WeakMap<World, Map<Id, { t: number; people: Id[] }>>();
/** What the place and the hour call for, as anybody there would feel it. */
function occasion(w: World, p: Person): TuneKind {
  const n = p.routine?.name ?? '', h = hourOf(w), at = w.at(p); if (GRAVE.has(n)) return 'lament'; if (HYMN.has(n)) return 'hymn'; if (n === 'minding the child' || w.humans().some((q) => w.age(q) < 5 && dist2(w.at(q), at) < 3 && (q.asleep || h > 19 || q.carriedBy === p.id))) return 'lullaby';
  if (WORK.has(n)) return 'work'; if (WAY.has(n)) return 'march'; const f = feasts.get(w)?.get(p.island); if (f && w.now - f.t < 14 * HOUR) return 'dance'; if (grieves(w, p) && chance(p.id, w.now, 'grief') < 0.6) return 'lament';
  // At a fast pace nobody stands before the eye, and an evening has to hold what a whole day would have brought.
  if (w.speed > 60) { const k = chance(p.id, w.now, 'what'); return k < 0.16 ? 'work' : k < 0.32 ? 'dance' : k < 0.44 ? 'hymn' : k < 0.5 ? 'march' : 'song'; } return chance(p.id, w.now, 'what') < 0.3 ? 'dance' : 'song';
}
const NEAR: Record<TuneKind, readonly TuneKind[]> = { lullaby: ['song'], work: ['song', 'march'], dance: ['song', 'work'], march: ['work', 'song'], lament: ['hymn', 'song'], hymn: ['lament', 'song'], song: ['dance', 'work', 'lullaby'], call: ['march'] };
/** One they know that fits, the dearer and the longer unsung the sooner. */
function choose(w: World, p: Person, kind: TuneKind, via?: Tone): Tune | undefined {
  let best: Tune | undefined, top = -9; for (const t of tunesOf(w, p)) { const fit = t.kind === kind ? 1 : NEAR[kind].includes(t.kind) ? 0.35 : kind === 'lament' || kind === 'hymn' ? -9 : 0; if (fit < 0 || via && via.kind !== 'drum' && via.kind !== 'bell' && !playable(t, via)) continue; const own_ = p.tunes![t.id]!, v = fit * 1.6 + 0.5 * chance(p.id, t.root, 'likes') + (t.by === p.id ? 0.15 : 0) + 0.7 * chance(p.id, w.now, t.id) - (w.now - own_.lastT < 6 * HOUR ? 0.6 : 0); if (v > top) { top = v; best = t; } } return best;
}
const playable = (t: Tune, via: Tone): boolean => homeOn(via.only ? forHorn(pieceOf(t)) : pieceOf(t), via) !== undefined;
/** By its name, its first words or its own mark, also in the middle of a sentence. */
export function tuneNamed(w: World, p: Person, words: string | undefined): Tune | undefined { const s = (words ?? '').toLowerCase().trim(); if (s.length < 2) return undefined; const l = tunesOf(w, p); return l.find((t) => t.id === words!.trim()) ?? l.filter((t) => { const n = shortly(t)?.toLowerCase(); return n && n.length > 2 && s.includes(n); }).sort((a, b) => shortly(b)!.length - shortly(a)!.length)[0]; }
/** Words that have no tune yet get one: the lines go to a tune somebody finds for them. */
function forWords(w: World, p: Person, text: string, kind: TuneKind): Tune | undefined {
  const lines = linesOf(text), l = lines.map((x) => syllables(x).length).filter((n) => n > 0); if (!l.length || l.reduce((a, b) => a + b, 0) < 4) return undefined; const same = tunesOf(w, p).find((t) => t.words && t.words[0]?.toLowerCase() === lines[0]!.toLowerCase()); if (same) return same;
  const long = lines.flatMap((x) => { const n = syllables(x).length; if (n <= 14) return [x]; const c = x.split(/\s+/), h = Math.ceil(c.length / 2); return [c.slice(0, h).join(' '), c.slice(h).join(' ')]; }).slice(0, MOST.phrases), k = made(w, p); if (k >= LIMIT.made || alive(w, p.island) >= LIMIT.site) return undefined; const x = find(p.id + w.now, manner(p), kind, tunesOf(w, p).map(pieceOf), long.map((y) => syllables(y).length)); x.words = long; if (faults(x).length) return undefined; return putTune(w, p, x, { kind, how: 'found', wordsBy: p.id });
}
/** How many somebody made within a day. */
const made = (w: World, p: Person): number => { let n = 0; for (const k in p.tunes) if (p.tunes[k]!.how === 'made' && w.now - p.tunes[k]!.t < DAY && all(w).get(k)?.how !== 'slip') n++; return n; };

// ---------------------------------------------------------------- singing and playing
interface Taken { h: Heard; t: Tune }
const playing = (w: World, p: Person, reach: number): { q: Person; t: Tune }[] => { const at = w.at(p), out: { q: Person; t: Tune }[] = []; for (const q of w.living()) if (q.id !== p.id && q.music && q.music.until > w.now + 3 * SECOND && w.space.hears(w.at(q), at, reach) > 0.12) { const t = all(w).get(q.music.tune); if (t) out.push({ q, t }); } return out; };
/** One body's share: the height at which it lies for them, and what they do beside the others. */
function share(w: World, p: Person, t: Tune, o: { with?: Heard | undefined; via?: Tone | undefined; soft?: boolean; n?: number; times: number; part?: PartName }): Heard | undefined {
  const x = o.via?.only ? forHorn(pieceOf(t)) : pieceOf(t), skill = ableIn(p, t), pitch = pitchOf(w, p), folk = raceOf(p), base = { tune: t.id, t: o.with?.t ?? w.now + 900, times: o.with?.times ?? o.times, skill: Math.round(skill * 100) / 100, folk, ...(o.soft ? { soft: true } : {}), ...(o.n ? { of: o.n } : {}), ...(o.via ? { via: o.via } : { pitch: Math.round(pitch) }) };
  if (o.via?.kind === 'drum' || o.via?.kind === 'bell') return { ...base, home: o.via.low, part: 'beat' };
  const [low, high] = o.via ? [o.via.low, o.via.low * 2 ** (o.via.reach / 12)] : voiceReach(pitch, 0.35 + 0.6 * practised(p, 'music'));
  if (!o.with) { const home = o.via ? homeOn(x, o.via) : homeFor(x, low!, high!) ?? homeFor(x, low! * 0.94, high! * 1.12); return home ? { ...base, home: Math.round(home * 100) / 100, part: 'tune' } : undefined; }
  // With others the home note is theirs, an octave up or down where the own voice lies.
  const part = o.part ?? 'tune', k = octaveFor(x, o.with.home, low! * 0.94, high! * 1.06); if (o.via?.only && (k === undefined || homeOn(x, o.via) === undefined)) return undefined; if (part === 'under' || part === 'drone') { let h = o.with.home; while (h * 2 ** (-5 / 12) < low!) h *= 2; while (h * 2 ** (7 / 12) > high! && h * 2 ** (-17 / 12) >= low!) h /= 2; return { ...base, home: h, part }; }
  return k === undefined ? { ...base, home: o.with.home * (o.with.home > pitch * 1.6 ? 0.5 : 1), part: 'under', hum: true } : { ...base, home: o.with.home * 2 ** k, part };
}
/** Whoever joins in takes what is still missing: strings and low voices what lies under it, sure voices a second line above, everybody else the tune. */
function partFor(p: Person, skill: number, via: Tone | undefined, n: number): PartName { if (via?.kind === 'lute' || via?.kind === 'harp') return 'under'; if (via) return n % 2 ? 'over' : 'tune'; return skill > 0.5 && n >= 2 ? (p.voice.lower ? 'under' : n % 3 === 0 ? 'over' : 'tune') : 'tune'; }
const lasts = (t: Tune, h: Heard): number => h.t + h.times * lengthOf(pieceOf(t)) * 1000;
function sound(w: World, p: Person, t: Tune, h: Heard): void { p.music = { ...h, until: Math.round(lasts(t, h)) }; const o = p.tunes?.[t.id]; if (o) { o.n++; o.lastT = w.now; } w.touch(p); }
/** Those close by who know it fall in, without leaving off what their hands do. */
function chorus(w: World, lead: Person, t: Tune, h: Heard, reach: number, who?: readonly Person[]): Person[] {
  const at = w.at(lead), l = (who ?? w.humans()).filter((q) => q.id !== lead.id && !q.visitor && !q.lease && w.age(q) >= 4 && w.conscious(q) && !q.motion && dist2(w.at(q), at) < reach && !q.music && q.act?.step.verb !== 'say' && (q.tunes?.[t.id] || tunesOf(w, q).some((x) => x.root === t.root) || (q.ear?.[t.id] ?? 0) > 1.2) && w.canSee(q, at, reach)).filter((q) => chance(q.id, w.now, 'joins') < (t.kind === 'hymn' ? 0.8 : 0.35) + 0.4 * tieOf(q, lead).warmth + 0.2 * bent(q)).slice(0, 7);
  l.forEach((q, i) => { const x = share(w, q, t, { with: h, via: ((i_) => (i_ ? toneFrom(i_) : undefined))(inHand(w, q)), n: l.length + 1, times: h.times, part: partFor(q, ableIn(q, t), undefined, i + 1) }); if (x) sound(w, q, t, x); }); if (l.length) { h.of = l.length + 1; const c = l.slice(0, 4); for (const q of c) { feel(w, q, lead, 0.02, 0.02); feel(w, lead, q, 0.02, 0.02); } } return l;
}

const plain = VERBS.sing;
/** Everything that hangs on the switch: singing real tunes, making them, writing and reading them. Called once, before the world goes on. */
function verbs(): void {
  VERBS.sing = { ...plain, means: 'Sing or hum, or play an instrument you hold. Label names a tune you know. Text gives new words, one line after the other, and they find a tune. Others may join.', fields: ['text', 'label', 'minutes', 'manner'],
    begin(w, p, s) {
      const thing = inHand(w, p), via = thing && toneFrom(thing), words = (s.text ?? '').trim().slice(0, MOST.words), soft = s.manner === 'softly', reach = soft ? 9 : via ? (via.kind === 'horn' ? 90 : 55) : 38, at = w.at(p), others = playing(w, p, reach), known = tuneNamed(w, p, s.label) ?? tuneNamed(w, p, words.length < 80 ? words : undefined), kind = occasion(w, p);
      const join = (known ? others.find((x) => x.t.root === known.root) : words ? undefined : others.find((x) => p.tunes?.[x.t.id] || tunesOf(w, p).some((y) => y.root === x.t.root) || via?.kind === 'drum' || (p.ear?.[x.t.id] ?? 0) > 1 || practised(p, 'music') + bent(p) > 0.9)); let t = join?.t ?? known, fresh = false;
      if (!t && words && !via) { const had = Object.keys(p.tunes ?? {}).length; t = forWords(w, p, words, TUNES.find((k) => k === s.manner) ?? kind); fresh = !!t && Object.keys(p.tunes ?? {}).length > had; } t ??= choose(w, p, kind, via) ?? (kind === 'lament' || kind === 'hymn' ? undefined : tunesOf(w, p).find((x) => !via || playable(x, via)));
      if (!t && !p.visitor && w.age(p) >= 6 && alive(w, p.island) < LIMIT.site && made(w, p) < 1) t = begins(w, p, kind); if (!t && via && !join) return known ? 'It cannot be played on this.' : 'You know no tune that can be played on this.'; if (!t) return plain.begin(w, p, s);
      const x = pieceOf(t), one = lengthOf(x) * 1000, times = clamp(Math.round(((s.minutes ?? 1.5) * MINUTE) / one), 1, w.speed > 60 ? 12 : p.visitor ? 2 : 4), h = share(w, p, t, { with: join?.q.music, via, soft, times, ...(join ? { n: others.filter((o) => o.t === join.t).length + 1, part: partFor(p, ableIn(p, t), via, others.length) } : {}) }); if (!h) return via ? 'It does not lie on this instrument.' : 'It lies too high and too low for your voice.';
      const ms = join ? Math.max(4 * SECOND, join.q.music!.until - w.now) : Math.round(h.times * one + 900), name = told(w, t), plays = !!via; if (!p.tunes?.[t.id] && !join) own(w, p, t, { how: 'heard', t: w.now, n: 0, lastT: w.now });
      w.happen({ kind: 'song.begun', filter: 'people', text: p.name + (join ? ' joined in with ' : plays ? ' played ' : ' sang ') + name + (plays && !join ? ' on ' + thing!.name : '') + (fresh ? ': ' + t.words!.join(' / ') : ''), people: [p.id], pos: at }, { sight: 18, sound: reach, tell: (q, seen) => { const line = t!.words && !via && !join && w.ear(q, p.tongue) > 0.6 ? ' The words: "' + t!.words!.slice(0, 4).join(' / ') + '"' : ''; return seen ? cap(w.nameFor(q, p)) + (join ? ' joins in with ' : plays ? ' plays ' : ' sings ') + say(w, q, t!) + '.' + line : join ? null : (plays ? 'Somebody plays ' : 'Somebody sings ') + say(w, q, t!) + ', ' + w.where(q, at) + '.' + line; } });
      if (w.speed <= 60) { sound(w, p, t, h); if (!join && !soft) { chorus(w, p, t, h, 12); p.music = { ...p.music!, ...(h.of ? { of: h.of } : {}) }; if (t.kind === 'dance') { const l = w.humans().filter((q) => willing(w, p, q) && !q.music).slice(0, 6); if (l.length >= 2) startPlay(w, l, 'dance'); } } } else { const o = p.tunes?.[t.id]; if (o) { o.n++; o.lastT = w.now; } }
      return { ms, anim: via ? POSE[via.kind] : 'sing', data: { reach, tune: t.id, times: h.times, joined: !!join, skill: h.skill } };
    },
    finish(w, p, s, a) { const t = all(w).get(a.data?.tune as Id), out = plain.finish?.(w, p, s, a); p.music = undefined; if (t && !a.data!.joined) reaches(w, p, t, a.data!.reach as number, a.data!.skill as number, a.data!.times as number); if (t?.about && t.kind === 'lament') stir(w, p, 0.1, 'you sang for ' + w.nameFor(p, w.person(t.about)!)); return out; } };
  VERBS.compose = { means: 'Make a tune of your own, or a version of one you know. Text is its name, and behind it the words if it has any, with a / before every line. Manner is what it is for. Label holds the notes: 1 is the home note and 2 to 7 the steps above it, 0 a rest, \' behind a note is an octave up and , an octave down, - holds it a beat longer, / makes it half as long, . half as long again, and ; ends a phrase, for example "1 3 5. 5/ ; 4 2 1-". Without notes you look for it by humming.', fields: ['text', 'manner', 'label', 'minutes'], manners: [...TUNES], offered: (w, p) => w.conscious(p) && !w.swimming(p) && w.age(p) >= 6 && (p.visitor || practised(p, 'music') > 0.08 || Object.keys(p.tunes ?? {}).length > 3),
    begin(w, p, s) {
      const whole = (s.label ?? '').trim().slice(0, 2400), kind = TUNES.find((k) => k === s.manner) ?? 'song'; if (made(w, p) >= LIMIT.made * (p.visitor ? 4 : 1)) return 'You have so many new tunes in your head that they run into one another. Let them settle until tomorrow.'; if (alive(w, p.island) >= LIMIT.site + 20) return 'Everything you hum turns into a tune that is sung here already.';
      let x: Piece | string | undefined; if (whole) { const sheet = fromSheet(whole); x = sheet?.piece ?? headed(whole, tunesOf(w, p)[0]?.scale ?? manner(p).scales[0]![0]); if (typeof x === 'string') return cap(x) + '.'; x = settle(x); const no = faults(x)[0]; if (no) return no; }
      return { ms: clamp((s.minutes ?? (p.visitor ? 0.05 : whole ? 6 : 20)) * MINUTE, p.visitor ? 2 * SECOND : 2 * MINUTE, HOUR), anim: inHand(w, p) ? 'flute' : 'sing', data: { ...(x && typeof x !== 'string' ? { notes: print(x), scale: x.scale, metre: x.metre, pace: x.pace, words: x.words ?? [] } : {}), kind } };
    },
    finish(w, p, s, a) {
      const d = a.data!, kind = d.kind as TuneKind, said = (s.text ?? '').split(/\s*[\n/]\s*/), name = said[0]?.trim().slice(0, MOST.name) || undefined, lines = [...linesOf(said.slice(1).join(' / ')), ...((d.words as string[] | undefined) ?? [])].slice(0, MOST.phrases), ears = tunesOf(w, p), given = d.notes ? read(d.notes as string, { scale: d.scale as Scale, metre: d.metre as Piece['metre'], pace: d.pace as number }) : undefined, x = given && typeof given !== 'string' ? given : find(p.id + w.now, manner(p), kind, ears.map(pieceOf), lines.length ? lines.map((l) => syllables(l).length) : undefined); if (lines.length) x.words = lines;
      const like = ears.map((t) => ({ t, k: likeness(pieceOf(t), x) })).sort((q, r) => r.k - q.k)[0]; if (like && like.k > 0.985 && !lines.length) { if (name && !like.t.name && like.t.by === p.id) { like.t.name = name; w.store.touch('tune', like.t.id); return 'You call it ' + name + ' now.'; } return 'What comes is a tune you know already.'; } const out = like && like.k > 0.72 ? like.t : undefined;
      const t = putTune(w, p, x, { kind, how: out ? (like!.k > 0.985 ? 'words' : 'varied') : given ? 'written' : 'found', name, from: out, ...(lines.length ? { wordsBy: p.id } : {}) }); return 'It is a tune' + (t.name ? '. You call it ' + t.name : '') + '. You can sing it now.';
    } };
  // Notes on a sheet are read by whoever knows letters and has some practice, and a tune that stands somewhere is not lost.
  const wrote = VERBS.write.finish!, reads = VERBS.read.finish!; VERBS.write.finish = (w, p, s, a) => { const out = wrote(w, p, s, a), x = s.text && /\d/.test(s.text) ? fromSheet(s.text) : undefined; if (x) { const n = print(x.piece), t = tunesOf(w, p).find((y) => y.notes === n), e = w.held(p).find((y) => y.text && w.store.t.edition.get(y.text.edition)?.authorId === p.id)?.text?.edition; if (t && e) { (t.sheets ??= []).push(e); if (t.sheets.length > 8) t.sheets.shift(); w.store.touch('tune', t.id); w.store.emit({ kind: 'tune.written', filter: 'knowledge', text: p.name + ' wrote down ' + told(w, t), people: [p.id], pos: w.at(p), witnesses: [p.id] }); } } return out; };
  VERBS.read.finish = (w, p, s, a) => { const out = reads(w, p, s, a), t = thingOf(w, p, s.target), e = t?.text && w.store.t.edition.get(t.text.edition); if (e && literate(p) && (p.visitor || practised(p, 'music') > 0.15)) learnSheet(w, p, w.language.read(e.lang, e.surface) || e.surface, e.id); return out; };
  const named = TECHNIQUES.named, teach = TECHNIQUES.teach;
  TECHNIQUES.named = (w, p, q, words) => { const t = tuneNamed(w, p, words); return t && !q.tunes?.[t.id] ? t.id : named?.(w, p, q, words); };
  TECHNIQUES.teach = (w, p, q, key, hours) => { const t = all(w).get(key); if (!t) return teach?.(w, p, q, key, hours) ?? 'It is gone from your mind.'; const n = ((q.ear ??= {})[t.id] = (q.ear[t.id] ?? 0) + hours * 7 * (0.6 + 0.6 * bent(q) + 0.4 * practised(q, 'music'))); practise(w, q, 'music', hours); practise(w, p, 'music', hours * 0.5); feel(w, q, p, 0.03, 0.03); if (n < 2) { w.tell(q, cap(w.nameFor(q, p)) + ' sings you ' + say(w, q, t) + ' line by line. You do not have it yet.'); return 'They do not have it yet.'; } learnTune(w, q, t, 'taught', p); w.tell(q, 'You can sing it now: ' + say(w, q, t) + '.'); return cap(w.nameFor(p, q)) + ' can sing it now.'; };
}
const POSE = { flute: 'flute', horn: 'flute', drum: 'reach', bell: 'reach', lute: 'reach', harp: 'reach', fiddle: 'reach' } as const satisfies Record<InstrumentKind, string>;

// ---------------------------------------------------------------- on paper and on screens
const SCALE_RU: Record<Scale, string> = { bright: 'светлый', dark: 'тёмный', open: 'открытый', bare: 'голый', old: 'старый', high: 'высокий', broad: 'широкий', low: 'низкий', still: 'тихий' }, KIND_RU: Record<TuneKind, string> = { lullaby: 'колыбельная', work: 'рабочая', dance: 'плясовая', march: 'походная', lament: 'плач', hymn: 'церковная', song: 'песня', call: 'зов' };
/** A tune as it is written down. Whoever reads it anywhere, also on a screen, has all of it. */
export function sheetOf(w: World, t: Tune, ru = false): string { const by = w.person(t.by), n = shortly(t); return ru ? 'Напев' + (n ? ' «' + n + '»' : '') + (by ? ', сложено: ' + by.name : '') + '. Для чего: ' + KIND_RU[t.kind] + '. Лад ' + SCALE_RU[t.scale] + ', в такте ' + t.metre + ', ударов в минуту ' + t.pace + '.\n' + t.notes + (t.words ? '\n' + t.words.join('\n') : '') : 'A tune' + (n ? ' called "' + n + '"' : '') + (by ? ', made by ' + by.name : '') + '. For what: ' + t.kind + '. Scale ' + t.scale + ', ' + t.metre + ' in a bar, ' + t.pace + ' beats a minute.\n' + t.notes + (t.words ? '\n' + t.words.join('\n') : ''); }
export function fromSheet(text: string): { piece: Piece; kind: TuneKind; name?: string } | undefined {
  const low = text.toLowerCase(), scale = (Object.keys(SCALES) as Scale[]).find((k) => new RegExp('scale[: ]+' + k + '|лад[: ]+' + SCALE_RU[k]).test(low)), metre = Number(/(\d) in a bar|в такте (\d)/.exec(low)?.slice(1).find(Boolean) ?? 4), pace = Number(/(\d{2,3}) beats|в минуту (\d{2,3})/.exec(low)?.slice(1).find(Boolean) ?? 92), l = text.split(/\n+/).map((x) => x.trim()).filter(Boolean); if (!scale || ![2, 3, 4, 6].includes(metre)) return undefined;
  const at = l.findIndex((x) => /^[\d\s|;',’.\-/]+$/.test(x) && (x.match(/[0-7]/g)?.length ?? 0) >= 5); if (at < 0) return undefined; const p = read(l[at]!, { scale, metre: metre as Piece['metre'], pace: clamp(pace, 40, 200) }); if (typeof p === 'string' || faults(p).length) return undefined; const words = l.slice(at + 1).filter((x) => /\p{L}/u.test(x)).slice(0, MOST.phrases); if (words.length) p.words = words.map((x) => x.slice(0, 90));
  const name = /called "([^"]{1,60})"|«([^»]{1,60})»/.exec(l.slice(0, at).join(' ')), kind = TUNES.find((k) => new RegExp('for what: ' + k + '|для чего: ' + KIND_RU[k]).test(low)) ?? 'song'; return { piece: p, kind, ...(name ? { name: (name[1] ?? name[2])! } : {}) };
}
/** Somebody has the notes of a tune before their eyes. If nobody made it here before, it is new here. */
export function learnSheet(w: World, p: Person, text: string, edition?: Id): Tune | undefined { const x = fromSheet(text); if (!x) return undefined; const n = print(x.piece), had = [...all(w).values()].find((t) => t.notes === n && (t.words?.join() ?? '') === (x.piece.words?.join() ?? '')); if (had) { if (had.lostT !== undefined) { had.lostT = undefined; w.store.touch('tune', had.id); } if (!p.tunes?.[had.id]) learnTune(w, p, had, 'read'); return had; } if (alive(w, p.island) >= LIMIT.site || made(w, p) >= LIMIT.made * 4) return undefined; const t = putTune(w, p, x.piece, { kind: x.kind, how: 'written', name: x.name, quiet: true }); if (edition) t.sheets = [edition]; p.tunes![t.id] = { how: 'read', t: w.now, n: 0, lastT: w.now }; return t; }

// ---------------------------------------------------------------- where new ones come from
/** Out of their own life: somebody small, somebody gone, somebody loved, work, or nothing but the evening. */
function begins(w: World, p: Person, kind?: TuneKind): Tune | undefined {
  const near = w.humans().filter((q) => q.id !== p.id && q.island === p.island), dead = p.routine?.last['?grief'] && grieves(w, p) ? [...w.store.t.person.values()].filter((q) => !q.alive && !q.being && (q.diedT ?? 0) > w.now - 12 * DAY && tieOf(p, q).closeness > 0.35).sort((a, b) => tieOf(p, b).closeness - tieOf(p, a).closeness)[0] : undefined, child = near.find((q) => w.age(q) < 4 && (q.parents.includes(p.id) || q.caregivers.includes(p.id))), dear = near.find((q) => p.partners.includes(q.id));
  const about = kind === 'lament' ? dead : kind === 'lullaby' ? child : !kind ? dead ?? child ?? (chance(p.id, w.now, 'whom') < 0.5 ? dear : undefined) : undefined, k = kind ?? (dead ? 'lament' : child ? 'lullaby' : p.trade === 'priest' || p.dispositions.includes('devout') && chance(p.id, w.now, 'k') < 0.5 ? 'hymn' : dear && about ? 'song' : (['song', 'dance', 'work', 'song', 'dance', 'march'] as const)[Math.floor(chance(p.id, w.now, 'k2') * 6)]!); if (k === 'lament' && !about && !kind) return undefined;
  const ears = tunesOf(w, p), old = ears.filter((t) => t.kind === k), r = chance(p.id, w.now, 'way'), room = (t: Tune): boolean => lineOf(w, t.root) < LIMIT.line, words = versesFor(w, p); for (let i = 0; i < 4; i++) {
    // Half of all new tunes are old ones that somebody could not leave alone.
    const from = r < 0.45 && old.length ? old[Math.floor(chance(p.id, w.now, i, 'from') * old.length)] : undefined, base = from && room(from) ? from : undefined, x = base && !words ? vary(pieceOf(base), p.id + w.now + i, 0.3) : find(p.id + w.now + '.' + i, manner(p), k, ears.map(pieceOf), words?.map((l) => syllables(l).length)); if (words) x.words = words; else if (base?.words) x.words = base.words; if (faults(x).length || ears.some((t) => likeness(pieceOf(t), x) > 0.985)) continue; return putTune(w, p, x, { kind: k, how: base && !words ? 'varied' : 'found', about: about?.id, ...(base && !words ? { from: base, name: base.name } : {}), ...(words ? { wordsBy: p.id } : {}) });
  } return undefined;
}
/** Verses this person has read that nobody has sung yet: short lines out of a book of songs. */
function versesFor(w: World, p: Person): string[] | undefined {
  if (!literate(p) || chance(p.id, w.now, 'verses') > 0.6) return undefined; for (const k of w.store.t.work.values()) { if (!/song|verse|hymn|песн|стих/i.test(k.title) || !k.readers.some((r) => r.id === p.id)) continue; const e = [...w.store.t.edition.values()].find((x) => x.work === k.id); if (!e) continue; const text = w.language.read(e.lang, e.surface) || e.surface, l = text.split(/\n|(?<=[.!?;,])\s+/).map((x) => x.trim()).filter((x) => { const n = syllables(x).length; return n >= 4 && n <= 12 && !/\d/.test(x); }); if (l.length < 4) continue; const at = Math.floor(chance(p.id, w.now, k.id) * (l.length - 3)), four = l.slice(at, at + 4); if (![...all(w).values()].some((t) => t.words?.[0] === four[0])) return four; } return undefined;
}
const later = (p: Person, k: string): number => p.routine?.last[k] ?? -1e12;
const alone = (w: World, p: Person): Thing | undefined => { const at = w.at(p); let best: Thing | undefined; for (const t of w.around(at, 45)) if (MODELS[t.model] && !t.held && (!t.owner || t.owner === p.id || t.madeBy === p.id) && !t.inside && (!best || dist2(t.pos, at) < dist2(best.pos, at))) best = t; return best; };
const pause = (minutes: number, anim: Habit['anim'], as: string): Habit => ({ verb: 'wait', minutes, ...(anim ? { anim } : {}), as, gain: { skill: 'music', amount: 0.3, stress: -2 } });
export const MUSICAL: Occupation[] = [
  { name: 'making music', means: 'sing or play, alone or with whoever is there', as: 'making music', minutes: 25, listed: true,
    pull(w, p, c) { if (c.age < 6 || p.visitor || c.h < 7.5 || c.h > 22 || c.rain > 0.5 && !p.inside || !p.tunes || later(p, 'making music') > w.now - 5 * HOUR) return 0; const f = feasts.get(w)?.get(p.island), feast = f && w.now - f.t < 12 * HOUR && c.h > 16; return (0.1 + 0.9 * practised(p, 'music') + 0.5 * bent(p)) * (c.h > 17 ? 1.1 : 0.25) * (feast ? 4 : 1) * (inHand(w, p) || alone(w, p) ? 1.6 : 1); },
    lay(w, p, _c, r) { const d = (r.data ??= {}), n = (d.n = ((d.n as number | undefined) ?? 0) + 1) as number; if (n === 1 && !inHand(w, p)) { const t = alone(w, p); if (t && chance(p.id, t.id, w.now) < 0.8) return [{ verb: 'take', target: id(t.id) }]; } if (n > (w.speed > 25 ? 2 : 4)) { r.last['making music'] = w.now; const t = inHand(w, p); return t && !d.down ? ((d.down = 1), [{ verb: 'put', target: id(t.id) }]) : null; }
      return n % 2 ? [{ verb: 'sing', minutes: 1.2 }] : [pause(w.speed > 25 ? 4 : 1 + chance(p.id, w.now, 'rest'), 'look_around', 'making music'), { verb: 'sing', minutes: 1.2 }]; } },
  { name: 'looking for a tune', means: 'hum and try until a tune of your own comes of it', as: 'humming the same few notes over and over', minutes: 40, listed: true,
    pull(w, p, c) { if (c.age < 9 || p.visitor || c.h < 7 || c.h > 22 || later(p, '?tune') > w.now) return 0; const k = 0.55 * practised(p, 'music') + 0.45 * bent(p); if (k < 0.3 || alive(w, p.island) >= LIMIT.site) { if (p.routine) p.routine.last['?tune'] = w.now + DAY; return 0; } return (k - 0.15) * (grieves(w, p) ? 2.2 : 1) * (p.dispositions.some((x) => /curious|restless|laugh/.test(x)) ? 1.3 : 1); },
    lay(w, p, _c, r) { const d = (r.data ??= {}), n = (d.n = ((d.n as number | undefined) ?? 0) + 1) as number; if (n < 4) return [pause(w.speed > 25 ? 8 : 2.5, 'look_around', 'humming the same few notes over and over')]; if (d.done) return null; d.done = 1; r.last['?tune'] = w.now + (0.35 + 0.9 * chance(p.id, w.now, 'rest')) * w.year; const t = chance(p.id, w.now, 'comes') < 0.35 + 0.6 * practised(p, 'music') ? begins(w, p) : undefined; return t ? [{ verb: 'sing', label: t.id, minutes: 0.5, manner: 'softly' }] : null; } },
  { name: 'teaching a tune', means: 'teach somebody a tune you know', as: 'singing something line by line', minutes: 25, listed: true,
    pull(w, p, c) { if (c.age < 16 || p.visitor || c.h < 8 || c.h > 21 || !p.tunes || later(p, '?teach') > w.now) return 0; const x = pupil(w, p); if (!x) { if (p.routine) p.routine.last['?teach'] = w.now + DAY; return 0; } return 0.3 + (c.age > 55 ? 0.5 : 0); },
    lay(w, p, _c, r) { const d = (r.data ??= {}), x = d.q ? { q: w.person(d.q as Id), t: all(w).get(d.t as Id) } : pupil(w, p); if (!x?.q || !x.t || d.done || !w.conscious(x.q)) return null; d.q = x.q.id; d.t = x.t.id; if (dist2(w.at(x.q), w.at(p)) > 2) return (d.way = ((d.way as number | undefined) ?? 0) + 1) as number > 4 ? null : [{ verb: 'go', target: id(x.q.id) }]; d.done = 1; r.last['?teach'] = w.now + 2 * DAY; return [{ verb: 'show_how', target: id(x.q.id), label: x.t.id, minutes: 20 }]; } },
  { name: 'writing a tune down', means: 'write down a tune before it is forgotten', as: 'writing', minutes: 30, listed: true,
    pull(w, p, c) { if (c.age < 14 || p.visitor || c.h < 8 || c.h > 21 || !p.tunes || !literate(p) || later(p, '?sheet') > w.now) return 0; const t = unwritten(w, p); if (!t || !paperNear(w, p)) { if (p.routine) p.routine.last['?sheet'] = w.now + DAY; return 0; } return 0.18 + (c.age > 50 ? 0.4 : 0) + 0.4 * practised(p, 'writing'); },
    lay(w, p, _c, r) { const d = (r.data ??= {}), t = unwritten(w, p), sheet = paperNear(w, p); if (d.done || !t || !sheet) return null; d.done = 1; r.last['?sheet'] = w.now + (0.3 + 0.6 * chance(p.id, w.now)) * w.year; return [{ verb: 'go', target: id(sheet.id) }, { verb: 'write', text: sheetOf(w, t, w.language.natural(p.tongue) === 'ru'), label: shortly(t) ?? (w.language.natural(p.tongue) === 'ru' ? KIND_RU[t.kind] : t.kind) }]; } },
];
const pupil = (w: World, p: Person): { q: Person; t: Tune } | undefined => { const mine = tunesOf(w, p).filter((t) => p.tunes![t.id]!.n > 2); if (!mine.length) return undefined; for (const q of w.humans()) if (q.id !== p.id && !q.visitor && q.island === p.island && w.age(q) >= 5 && w.conscious(q) && (q.parents.includes(p.id) || q.parents.some((x) => w.person(x)?.parents.includes(p.id)) || w.age(q) < 14 && tieOf(p, q).closeness > 0.5 || q.learner?.of === p.id)) { const t = mine.find((x) => !tunesOf(w, q).some((y) => y.root === x.root)); if (t) return { q, t }; } return undefined; };
const unwritten = (w: World, p: Person): Tune | undefined => tunesOf(w, p).filter((t) => !t.sheets?.length && (t.by === p.id || singersOf(w, t).length < 3)).sort((a, b) => b.sung - a.sung)[0];
const paperNear = (w: World, p: Person): Thing | undefined => { for (const t of w.around(w.at(p), 90)) if (t.model === 'sheet' && !t.text && (t.portions ?? 0) > 0 && !t.held && !t.inside) return t; return undefined; };

// ---------------------------------------------------------------- the run of days
/** What is remembered of what happened, so far as it bears on what is sung. */
export function musicLife(w: World, e: EventRecord): void {
  if (!MUSIC.on) return; const mark = (): void => { const m = feasts.get(w) ?? feasts.set(w, new Map()).get(w)!; if (e.site) m.set(e.site, { t: w.now, people: e.people }); };
  if (e.kind === 'home.made' || e.kind === 'feast.held') mark(); else if (e.kind === 'person.died') { const dead = w.store.t.person.get(e.people[0] ?? ''); if (dead && !dead.being) for (const q of w.humans()) if (q.id !== dead.id && q.routine && (tieOf(q, dead).closeness > 0.4 || q.parents.includes(dead.id) || dead.parents.includes(q.id) || q.partners.includes(dead.id))) q.routine.last['?grief'] = w.now; }
}
const ticks = new WeakMap<World, number>(), still = new WeakMap<World, Map<Id, number>>();
/** While somebody could stand by, people sing where they are without anybody deciding it: at work, at prayer, at a grave, in the evening, on the way. A place is quiet much longer than it sings. */
export function musicTick(w: World): void {
  if (!MUSIC.on || w.speed > 4) return; const due = ticks.get(w) ?? 0; if (w.now < due && due - w.now < MINUTE) return; ticks.set(w, w.now + 12 * SECOND); const rest = still.get(w) ?? still.set(w, new Map()).get(w)!, here = new Map<Id, Person[]>();
  for (const p of w.humans()) { if (p.music && p.music.until < w.now) { p.music = undefined; w.touch(p); } if (!p.visitor && !p.asleep && !p.lease && p.tunes && p.act && p.act.step.verb !== 'say' && p.act.step.verb !== 'sing' && w.conscious(p) && w.age(p) >= 8 && !(p.mind.urgent !== undefined && p.mind.urgent > w.now - MINUTE)) { const l = here.get(p.island); if (l) l.push(p); else here.set(p.island, [p]); } }
  for (const [site, l] of here) {
    if ((rest.get(site) ?? 0) > w.now) continue; const h = hourOf(w), roll = chance(site, w.now, 'music'); let lead: Person | undefined, kind: TuneKind | undefined, who: Person[] = [];
    for (const [names, k, least, often] of [[GRAVE, 'lament', 1, 0.4], [HYMN, 'hymn', 2, 0.3], [COMPANY, h > 16.5 ? 'song' : undefined, 2, 0.05], [WORK, 'work', 1, 0.025], [WAY, 'march', 2, 0.02]] as const) { if (!k || roll > often) continue; const in_ = l.filter((p) => names.has(p.routine?.name ?? '') && !(p.motion && k !== 'march')); const from = in_.map((p) => ({ p, with: in_.filter((q) => dist2(w.at(q), w.at(p)) < 11), t: choose(w, p, k === 'song' ? occasion(w, p) : k) })).filter((x) => x.with.length >= least && x.t && (k !== 'work' && k !== 'song' || chance(x.p.id, w.now, 'sings') < 0.25 + 0.6 * practised(x.p, 'music') + 0.4 * bent(x.p))).sort((a, b) => practised(b.p, 'music') + bent(b.p) - practised(a.p, 'music') - bent(a.p))[0]; if (from) { lead = from.p; kind = k; who = from.with; break; } }
    if (!lead || !kind) continue; const t = choose(w, lead, kind === 'song' ? occasion(w, lead) : kind); if (!t || (kind === 'hymn' || kind === 'lament') && t.kind !== kind && !NEAR[kind].slice(0, 1).includes(t.kind)) continue; const soft = kind === 'lament' || kind === 'work' && who.length < 2, times = clamp(Math.round(55 / lengthOf(pieceOf(t))), 1, 3), x = share(w, lead, t, { soft, times }); if (!x) continue; const reach = soft ? 12 : 34, l2 = chorus(w, lead, t, x, 12, who); sound(w, lead, t, x);
    w.happen({ kind: 'song.begun', filter: 'people', text: lead.name + (l2.length ? ' and ' + l2.length + ' others' : '') + ' sang ' + told(w, t), people: [lead.id, ...l2.map((q) => q.id)], pos: w.at(lead) }, { sight: 14, sound: reach, tell: (q, seen) => (l2.includes(q) ? null : seen ? cap(w.nameFor(q, lead!)) + ' sings ' + say(w, q, t) + '.' : null) }); reaches(w, lead, t, reach, ableIn(lead, t), times); practise(w, lead, 'music', 0.5);
    rest.set(site, lasts(t, x) + (kind === 'hymn' ? 2 : kind === 'lament' ? 4 : 5 + 7 * chance(site, w.now, 'quiet')) * MINUTE);
  }
}
const guests = (w: World): Person[] => [...w.store.t.person.values()].filter((p) => p.visitor && !p.alive && p.tunes);
const days = new WeakMap<World, number>();
/** Ears tire and rest again, tunes that nobody sings slip away, and what nobody knows and what stands nowhere is gone. */
export function musicDay(w: World): void {
  if (!MUSIC.on) return; const day = Math.floor(w.now / DAY); if (days.get(w) === day) return; const first = !days.has(w); days.set(w, day); const heads = new Set<Id>();
  for (const p of w.living()) { if (p.ear) { for (const k in p.ear) { const v = p.ear[k]! * (k[0] === '#' ? 0.6 : 0.985); if (v < 0.15) delete p.ear[k]; else p.ear[k] = Math.round(v * 100) / 100; } } for (const k in p.tunes) { const h = p.tunes[k]!, quiet = (w.now - h.lastT) / w.year; if (!all(w).has(k) || !p.visitor && !first && quiet > 0.6 + 0.12 * Math.min(h.n, 20) && all(w).get(k)!.by !== p.id && chance(p.id, k, day, 'forgets') < 0.06) { delete p.tunes[k]; w.touch(p); } else heads.add(k); } }
  // Whoever is only here now and then takes their tunes along and brings them back.
  for (const p of guests(w)) for (const k in p.tunes) heads.add(k);
  const stands = (t: Tune): boolean => !!t.sheets?.some((e) => w.store.t.edition.has(e)), kept = new Set<Id>(); for (const t of all(w).values()) if (t.lostT === undefined) { if (heads.has(t.id) || stands(t)) { if (t.from) kept.add(t.from); continue; } t.lostT = w.now; w.store.touch('tune', t.id); if (t.sung > 6) w.store.emit({ kind: 'tune.lost', filter: 'knowledge', text: 'Nobody knows ' + told(w, t) + ' any more', people: t.by ? [t.by] : [], site: t.island }); }
  // A tune that is gone stays in the family of those that came of it. The rest is let go after two years.
  for (let g = 0; g < 12; g++) for (const x of [...kept]) { const t = all(w).get(x); if (t?.from) kept.add(t.from); } for (const t of [...all(w).values()]) if (t.lostT !== undefined && !kept.has(t.id) && w.now - t.lostT > 2 * w.year) w.store.drop('tune', t.id);
}
/** Every people came with tunes. A world that had none so far gets those its old ones must have sung all along: nobody knows who made them. */
export function settleMusic(w: World): Occupation[] {
  if (!MUSIC.on) return []; if (VERBS.sing === plain) verbs(); if (!all(w).size) for (const s of w.store.meta.sites) { const l = w.humans().filter((p) => p.island === s.id && !p.visitor); if (!l.length) continue; const folk = raceOf(l[0]!), m = MANNERS[folk] ?? MANNERS.human!, first: Tune[] = [];
    for (const k of TUNES) for (let i = 0; i < (k === 'call' || k === 'march' ? 1 : k === 'song' ? 3 : 2); i++) { const x = find(w.store.meta.board.seed + s.id + k + i, m, k, first.slice(-3).map(pieceOf)); if (!faults(x).length) first.push(putTune(w, undefined, x, { kind: k, how: 'before' }, { island: s.id, folk })); }
    for (const p of l) { const a = w.age(p); if (a < 4) continue; for (const t of first) if (chance(p.id, t.id, 'had') < (a < 14 ? 0.3 : 0.45) + 0.25 * bent(p) + (t.kind === 'hymn' && p.trade === 'priest' || t.kind === 'march' && p.trade === 'guard' ? 0.5 : 0) - (t.kind === 'march' || t.kind === 'call' ? 0.25 : 0)) (p.tunes ??= {})[t.id] = { how: 'before', t: w.now, n: 1 + Math.floor(8 * chance(p.id, t.id, 'n')), lastT: w.now }; w.touch(p); } }
  return MUSICAL;
}
/** What somebody knows of themselves: the tunes they can sing, those of their own first. */
export function musicSaid(w: World, p: Person): string[] {
  if (!MUSIC.on || !p.tunes) return []; const l = tunesOf(w, p).sort((a, b) => Number(b.by === p.id) - Number(a.by === p.id) || p.tunes![b.id]!.n - p.tunes![a.id]!.n), named = l.filter((t) => shortly(t)).slice(0, 6), rest = l.filter((t) => !named.includes(t)); if (!l.length) return []; const kinds = [...new Set(rest.map((t) => CALLED[t.kind]))].slice(0, 5);
  return ['You can sing ' + [...named.map((t) => '"' + shortly(t) + '", ' + CALLED[t.kind] + (t.by === p.id ? ' of your own' : '')), ...(kinds.length ? [(named.length ? 'and besides ' : '') + kinds.join(', ')] : [])].join('; ') + '.'];
}

// ---------------------------------------------------------------- for the Keeper and the page
export const musicOf = (p: Person): Heard | undefined => { const m = p.music; if (!m || p.asleep || !p.alive || ['say', 'eat', 'drink', 'sleep'].includes(p.act?.step.verb ?? '')) return undefined; const { until: _u, ...h } = m; return h; };
export const scoreOf = (w: World, key: Id): Piece | undefined => { const t = all(w).get(key); return t && pieceOf(t); };
/** Every piece there is, those that live first. */
export function musicView(w: World, ref: (id: Id) => { id: Id; name: string }): { tunes: TuneLine[]; singers: { person: { id: Id; name: string }; knows: number; made: number }[] } {
  const n = new Map<Id, number>(), l = [...w.humans().filter((p) => p.tunes), ...guests(w)]; for (const p of l) for (const k in p.tunes) n.set(k, (n.get(k) ?? 0) + 1); const site = (x: Id): string => w.store.meta.sites.find((s) => s.id === x)?.label ?? '';
  return { tunes: [...all(w).values()].map((t): TuneLine => ({ id: t.id, kind: t.kind, ...(shortly(t) ? { name: shortly(t)! } : {}), ...(t.by ? { by: ref(t.by) } : {}), ...(t.about ? { about: ref(t.about) } : {}), t: t.t, site: site(t.island), folk: t.folk, how: t.how, ...(t.from ? { from: t.from } : {}), root: t.root, sung: t.sung, lastT: t.lastT, knows: n.get(t.id) ?? 0, scale: t.scale, metre: t.metre, pace: t.pace, seconds: Math.round(lengthOf(pieceOf(t))), ...(t.words ? { words: t.words } : {}), notes: t.notes, ...(t.sheets?.length ? { written: true as const } : {}), ...(t.lostT !== undefined ? { lostT: t.lostT } : {}), ...(t.knownT !== undefined ? { known: true as const } : {}) })).sort((a, b) => Number(a.lostT !== undefined) - Number(b.lostT !== undefined) || b.knows - a.knows || b.sung - a.sung),
    singers: l.map((p) => ({ person: ref(p.id), knows: Object.keys(p.tunes!).length, made: [...all(w).values()].filter((t) => t.by === p.id && t.how !== 'slip').length })).sort((a, b) => b.made - a.made || b.knows - a.knows).slice(0, 40) };
}
export function tuneView(w: World, key: Id, ref: (id: Id) => { id: Id; name: string }): { who: TuneWho[] } | undefined { const t = all(w).get(key); if (!t) return undefined; return { who: singersOf(w, t).map((p) => { const h = p.tunes![t.id]!; return { person: ref(p.id), how: h.how, ...(h.from ? { from: ref(h.from) } : {}), n: h.n, t: h.t }; }).sort((a, b) => a.t - b.t).slice(0, 80) }; }

// ---------------------------------------------------------------- by program: a box with a speaker, and the desk
const NOTES = /^[\d\s|;',’.\-/]+$/;
/** A whole sheet, or only the line of notes, with scale, metre and pace before it if they are not the plain ones: dark 3 88: 1 2 3 | ... */
function headed(text: string, usual: Scale = 'bright'): Piece | string {
  const m = /^\s*(?:([a-z]+)\s+)?(?:([2346])\s+)?(?:(\d{2,3})\s*)?:\s*([\s\S]+)$/i.exec(text), notes = (m?.[4] ?? text).trim(), scale = (m?.[1]?.toLowerCase() ?? usual) as Scale;
  if (!(scale in SCALES)) return 'there is no scale called ' + scale + '. There are ' + Object.keys(SCALES).join(', '); if (!NOTES.test(notes)) return 'notes are written with 1 to 7, 0 for a rest, and the signs , \' - . / | ;';
  return read(notes, { scale, metre: Number(m?.[2] ?? 4) as Piece['metre'], pace: clamp(Number(m?.[3] ?? 92), 40, 200) });
}
function fromProgram(text: string): { piece: Piece; kind: TuneKind; name?: string } | string {
  const whole = fromSheet(text); if (whole) return whole; const p = headed(text); if (typeof p === 'string') return p; const f = faults(p); return f.length ? f[0]! : { piece: p, kind: 'song' };
}
const same = (w: World, x: Piece): Tune | undefined => { const n = print(x), l = x.words?.join() ?? ''; return [...all(w).values()].find((t) => t.notes === n && t.scale === x.scale && t.metre === x.metre && (!l || (t.words?.join() ?? '') === l)); };
/** What a box with a speaker gives when a program puts a line of notes on its post, or nothing any more. The answer says why it stays silent. */
export function speak(w: World, box: Thing, text: string | undefined, author: Person | undefined): string | undefined {
  const m = box.music; if (!text || !MUSIC.on || w.speed > 4) { if (m) { box.music = undefined; w.touchThing(box); } return undefined; }
  // The same line stands for one time through. A program that wants it again takes it off the wire in between.
  if (m && m.text === text) return undefined; const x = fromProgram(text); if (typeof x === 'string') return 'the speaker cannot play this: ' + x;
  let t = same(w, x.piece); if (!t) { if (!author || alive(w, author.island) >= LIMIT.site || made(w, author) >= LIMIT.made) return 'the speaker stays silent: too many new tunes in one day'; t = putTune(w, author.alive ? author : undefined, x.piece, { kind: x.kind, how: 'written', name: x.name, quiet: true }, { island: author.island, folk: raceOf(author) }); }
  const home = homeFor(x.piece, 230, 930) ?? 392; box.music = { tune: t.id, t: w.now + 900, times: 1, home, part: 'tune', via: { kind: 'flute', low: 200, reach: 40, bright: 0.25, ring: 0.1, loud: 0.8 }, skill: 1, until: 0, text }; box.music.until = Math.round(lasts(t, box.music)); w.touchThing(box); t.sung++; t.lastT = w.now; w.store.touch('tune', t.id);
  const at = w.posOfThing(box), T = t; w.happen({ kind: 'tune.played', filter: 'people', text: 'A box played ' + told(w, t) + (author ? ', by a program of ' + author.name : ''), people: author ? [author.id] : [], things: [box.id], pos: at }, { sight: 12, sound: 26, tell: (q, seen) => (seen ? 'The box with the round mouth plays ' + say(w, q, T) + '. Nobody is singing.' : null) });
  for (const q of w.living()) { if (q.being || q.asleep || w.age(q) < 3 || q.tunes?.[t.id] || w.space.hears(at, w.at(q), 26) <= 0.12) continue; const ear = (q.ear ??= {}); ear[t.id] = Math.round(((ear[t.id] ?? 0) + 0.35 + 0.5 * bent(q)) * 100) / 100; w.touch(q); if (ear[t.id]! > 2.6) learnTune(w, q, t, 'heard'); }
  return undefined;
}
/** What somebody at the desk asks about music on paper. Nothing here makes a tune for them. */
export function deskTune(w: World, p: Person, r: { act: string; text?: string; name?: string }): Record<string, unknown> | string {
  if (!MUSIC.on) return 'there is no such request'; const mine = tunesOf(w, p);
  if (r.act === 'list') return { tunes: mine.map((t) => ({ id: t.id, what: say(w, p, t), scale: t.scale, metre: t.metre, pace: t.pace })) };
  if (r.act === 'show') { const t = tuneNamed(w, p, r.name); return t ? { id: t.id, text: sheetOf(w, t) } : 'you know no tune of that name'; }
  if (!r.text?.trim()) return 'there are no notes'; const x = fromProgram(r.text.slice(0, 4000)); if (typeof x === 'string') return x;
  if (r.act === 'check') { const known = same(w, x.piece); return { good: true, seconds: Math.round(lengthOf(x.piece)), notes: print(x.piece), scale: x.piece.scale, metre: x.piece.metre, pace: x.piece.pace, ...(known && p.tunes?.[known.id] ? { known: say(w, p, known) } : {}) }; }
  if (r.act !== 'keep') return 'there is no such request'; const old = same(w, x.piece); if (old) { if (!p.tunes?.[old.id]) learnTune(w, p, old, 'read'); return { id: old.id, what: say(w, p, old) }; }
  if (made(w, p) >= LIMIT.made || alive(w, p.island) >= LIMIT.site) return 'that is enough new tunes for one day'; const t = putTune(w, p, x.piece, { kind: x.kind, how: 'written', name: r.name?.trim() || x.name }); return { id: t.id, what: say(w, p, t) };
}
export const boxHeard = (t: Thing): Heard | undefined => { if (!t.music) return undefined; const { until: _u, text: _t, ...h } = t.music; return h; };
/** What the visitor or another player can sing, newest first, and what lies in their hands. */
export function ownTunes(w: World, p: Person): { on: boolean; holds?: string; tunes: TuneLine[] } { if (!MUSIC.on) return { on: false, tunes: [] }; const mine = new Set(Object.keys(p.tunes ?? {})), t = inHand(w, p); return { on: true, ...(t ? { holds: t.name } : {}), tunes: musicView(w, (x) => ({ id: x, name: w.person(x)?.name ?? '' })).tunes.filter((x) => mine.has(x.id)).sort((a, b) => p.tunes![b.id]!.t - p.tunes![a.id]!.t) }; }
