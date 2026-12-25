// What becomes of a skill once the ordinary part of it is learned: years in which it goes on growing, steps nobody gets past for a long time, a manner of one's own, pupils, and others who say that somebody is a master.
// Nothing here tells anybody to become one. It counts what hands have done, lets them grow strange or stiff again, and keeps what was said about them.
import { DAY, HOUR, type Id } from '../shared/units.ts';
import type { Deep, Person, Thing } from './state.ts';
import type { World } from './world.ts';
import type { Occupation } from './routine.ts';
import { MASTERY } from './arts.ts';
import { HANDS, practised } from './matter.ts';
import { TECHNIQUES, cap, offerable, type Deal } from './verbs.ts';
import { FINISHED } from './craft.ts';
import { id, type Habit } from './habit.ts';
import { feel, tieOf } from './ties.ts';
import { BLADES, PLAIN_STYLES, STYLES } from '../client/src/ui/ru/hands.ts';
import { finishOf, quickOf, topOf } from './wits.ts';
import { chance, clamp, dist2 } from './util.ts';

export { MASTERY };
/** Not everything that is counted is an art. */
const NOT = new Set(['play', 'armed', 'milk', 'wool']);
/** Work of the whole body, which goes first when somebody grows old. */
const BODILY = new Set(['fighting', 'archery', 'paddling', 'timber', 'smithing', 'dancing', 'fishing', 'masonry']);
/** Where hands stop for a long time: the middling, the good and the best. */
const STEPS = [0.35, 0.6, 0.8] as const, STAY = [4, 12, 26];
const GRADES = ['', 'able', 'skilled', 'very skilled', 'as good as anybody can be'] as const;
/** How much of it is learned in a day that was given to it. */
const PACE = 0.036;
const PROOF = 0.68;

/** How deep somebody has gone, 0 to 1. Always 0 while the switch is off. */
export const depth = (p: Person | undefined, skill: string): number => (MASTERY.on ? p?.deep?.[skill]?.v ?? 0 : 0);
export const isMaster = (p: Person, skill: string): boolean => MASTERY.on && !!p.deep?.[skill]?.proof;
export const gradeOf = (p: Person, skill: string): string => (isMaster(p, skill) ? 'a master' : GRADES[STEPS.filter((s) => depth(p, skill) >= s).length + (depth(p, skill) >= 0.12 ? 1 : 0)] ?? '');
/** What an ordinary hand reaches in a few years counts for half, the rest is depth. */
export const handOf = (p: Person, skill: string): number => (MASTERY.on && !p.being ? clamp(0.5 * practised(p, skill) + 0.62 * depth(p, skill), 0, 1) : practised(p, skill));
export const mastered = (p: Person): string[] => Object.keys(p.deep ?? {}).filter((k) => isMaster(p, k));
export const pupilsOf = (w: World, p: Person, skill?: string): Person[] => w.humans().filter((q) => q.learner?.of === p.id && (!skill || q.learner.skill === skill));
/** What people call the craft when they speak of it. */
export const craftWord = (skill: string): string => ({ joining: 'joinery', shaping: 'pottery', timber: 'woodcutting', writing: 'writing', care: 'healing', growing: 'gardening', masonry: 'building in stone' })[skill] ?? skill;

/** Half of it lies in the child, half comes from both parents. */
export function talent(w: World, p: Person, skill: string): number {
  const own = (q: Id): number => chance(w.seed, q, skill, 'talent'), kin = p.parents.slice(0, 2).map(own), lies = 0.5 * own(p.id) + 0.5 * (kin.length ? kin.reduce((a, b) => a + b, 0) / kin.length : own(p.id));
  return (0.35 + 1.15 * lies + (p.dispositions.some((d) => /patient|careful|stubborn|ambitious|curious/.test(d)) ? 0.12 : 0)) * quickOf(p, skill);
}
HANDS.deepen = (w, p, skill, amount) => {
  if (!MASTERY.on || p.being || NOT.has(skill) || !(amount > 0)) return; const d = ((p.deep ??= {})[skill] ??= { v: 0, t: w.now }); d.day = (d.day ?? 0) + amount; d.t = w.now;
  const m = p.learner?.skill === skill ? w.person(p.learner.of) : undefined; if (m?.alive && w.conscious(m) && m.island === p.island && dist2(w.at(m), w.at(p)) < 25) d.led = (d.led ?? 0) + amount;
};

/** A manner of doing things settles once somebody is good at it. Most of it comes from whoever taught them. */
function settle(w: World, p: Person, skill: string, d: Deep): void {
  if (d.style) return; const m = w.person(p.learner?.skill === skill ? p.learner.of : d.from), old = m?.deep?.[skill]?.style, all = STYLES[skill] ?? PLAIN_STYLES;
  if (m && old && chance(p.id, skill, 'heirs') < 0.62) { d.style = old; d.from = m.id; } else d.style = all[Math.floor(chance(p.id, skill, 'style') * all.length)]![0];
}
const days = new WeakMap<World, number>();
/** Once a day everything done since the last one is added up. A day has only so much room, so whoever does five things grows slowly in each. */
export function masteryDay(w: World): void {
  if (!MASTERY.on) return; const day = Math.floor(w.now / DAY); if (days.get(w) === day) return; const first = !days.has(w); days.set(w, day); if (first) return;
  for (const p of w.humans()) {
    if (!p.deep) continue; const age = w.age(p), work = (d: Deep): number => (d.day ? d.day / (d.day + 1.6) : 0), sum = Object.values(p.deep).reduce((n, d) => n + work(d), 0), l = p.learner, m = w.person(l?.of);
    for (const [k, d] of Object.entries(p.deep)) {
      const x = work(d) * clamp((work(d) / (sum || 1)) ** 0.75 * 1.35, 0, 1), led = clamp((d.led ?? 0) / (d.day || 1), 0, 1), better = !!m && l!.skill === k && depth(m, k) > d.v + 0.04; delete d.day; delete d.led;
      if (x > 0) grow(w, p, k, d, x, better ? 0.4 + 0.6 * led : 0, age);
      const idle = (w.now - d.t) / w.year; if (idle > 1.5) d.v *= 1 - 0.004 * Math.min(4, idle); if (age > 55 && !p.visitor) d.v -= (BODILY.has(k) ? 0.0016 : 0.0004) * (age - 55) * 0.1 * d.v; if (d.v < 0.01 && !d.proof && idle > 1) delete p.deep[k];
    }
    if (l) { const gone = !m?.alive || m.island !== p.island, past = !!m && depth(p, l.skill) >= Math.min(0.78, depth(m, l.skill)), long = w.now - l.t > 9 * w.year; if (gone || past || long) { p.learner = undefined; if (m?.alive) { w.remember(p, 'My time as a pupil of ' + w.nameFor(p, m) + ' is over.', { salience: 0.6, cues: [w.nameFor(p, m), l.skill] }); w.store.emit({ kind: 'mastery.released', filter: 'knowledge', text: p.name + (past ? ' had learned all that ' + m.name + ' could teach of ' + craftWord(l.skill) : ' was no longer a pupil of ' + m.name), people: [p.id, m.id], pos: w.at(p) }); } } }
    w.touch(p);
  }
}
function grow(w: World, p: Person, k: string, d: Deep, x: number, led: number, age: number): void {
  // Nobody goes further than they were born to. What somebody already has is never taken back.
  const top = topOf(p, k); if (d.v >= top) return;
  const t = talent(w, p, k) * (p.visitor ? 1.3 : 1) * (age < 14 ? 0.5 : age > 60 ? 0.6 : 1), i = STEPS.findIndex((s) => Math.abs(d.v - s) < 1e-6);
  if (i >= 0) {
    d.stuck = (d.stuck ?? 0) + x * t * (1 + 1.8 * led) * (w.store.t.form.size && p.forms && k === 'fighting' ? 1.1 : 1); if (d.stuck < STAY[i]! * (0.6 + 0.9 * chance(w.seed, p.id, k, i))) return;
    delete d.stuck; d.v = STEPS[i]! + 0.002; settle(w, p, k, d); w.tell(p, 'Your hands do something at ' + craftWord(k) + ' that they could not do for a long time.'); w.remember(p, 'After a long time without any change I got better at ' + craftWord(k) + '.', { kind: 'skill', salience: 0.55, cues: [k] }); return;
  }
  const next = STEPS.find((s) => s > d.v) ?? 1; d.v = Math.min(next, top, d.v + PACE * x * t * (1 + 0.7 * led) * (1 - d.v) ** 1.2);
}

/** Nobody is made a knight who cannot fight, and the years under the vow were years with a weapon in the hand. It only ever adds: whoever has come further by now stays there. */
function swornHands(w: World, p: Person, then: number): void {
  if (p.knight?.rank !== 'knight' || !(p.knight.madeT !== undefined && p.knight.madeT <= then)) return; const years = (then - p.knight.madeT) / w.year, v = Math.min(topOf(p, 'fighting'), STEPS[0] + 0.02 + 0.22 * (years / (years + 8)) * Math.min(1, talent(w, p, 'fighting'))), d: Deep = ((p.deep ??= {}).fighting ??= { v: 0, t: w.now });
  if (d.v >= v) return; d.v = v; delete d.stuck; settle(w, p, 'fighting', d); w.touch(p);
}
/** Hands that were at work before anybody asked how deep they go. It comes from the years they really had, and nothing of it enters the record. */
export function settleMastery(w: World): void {
  if (!MASTERY.on) return; const { meta } = w.store;
  // The first worlds were founded before the years under a vow counted. Their knights get them once, at the next opening.
  if (meta.mastery !== undefined) { if (!meta.sworn) { for (const p of w.humans()) swornHands(w, p, meta.mastery); meta.sworn = true; } return; }
  meta.mastery = w.now; meta.sworn = true;
  for (const p of w.humans()) { if (p.visitor) continue; const age = w.age(p); if (age < 12) continue; const top = Object.entries(p.skills).filter(([k]) => !NOT.has(k)).sort((a, b) => b[1] - a[1]);
    top.forEach(([k, n], i) => { const own = MAIN[p.trade ?? '']?.includes(k), years = age - 14; if (n < 12) return; const v = clamp((n / 100) * (0.12 + 0.62 * (Math.max(0, years) / (years + 14)) * talent(w, p, k)) * (own ? 1.15 : i < 2 ? 0.8 : 0.5) - Math.max(0, age - 60) * (BODILY.has(k) ? 0.012 : 0.003), 0, 0.78); if (v > 0.02) { const d: Deep = ((p.deep ??= {})[k] = { v, t: w.now }); if (v > STEPS[0]) settle(w, p, k, d); } }); swornHands(w, p, w.now); w.touch(p); }
}
/** What a trade is made of. */
const MAIN: Record<string, string[]> = { smith: ['smithing'], carpenter: ['joining', 'timber'], weaver: ['weaving'], potter: ['shaping'], fisher: ['fishing', 'paddling'], cook: ['cooking'], healer: ['care'], teacher: ['writing'], 'keeper of records': ['writing'], priest: ['care', 'writing'], storyteller: ['music'], guard: ['fighting', 'archery'], hunter: ['archery'], herder: ['herding'], gardener: ['growing'], farmer: ['growing'], woodcutter: ['timber'], mason: ['masonry'], mender: ['joining', 'weaving'] };
export const mainOf = (p: Person): string | undefined => { const own = MAIN[p.trade ?? '']; return own?.slice().sort((a, b) => depth(p, b) - depth(p, a))[0]; };

// ------------------------------------------------------------ what hands leave on a thing
/** How well a thing comes out under these hands, 0 to 1. */
export const workmanship = (w: World, p: Person, skill: string, key: string): number => clamp(0.12 + 0.22 * practised(p, skill) + 0.6 * depth(p, skill) + 0.22 * (chance(p.id, w.now, key, 'piece') - 0.4) + finishOf(p), 0, 1);
const TALED = new Set<Thing['model']>(['sword', 'spear', 'shield', 'bow', 'helmet', 'armour']);
/** A weapon or armour is remembered by its maker. Other things only when they are as good as things get. */
export function finished(w: World, p: Person, t: Thing, skill: string): void {
  if (!MASTERY.on || p.being) return; const q = workmanship(w, p, skill, t.id), d = p.deep?.[skill]; if (!TALED.has(t.model) && q < 0.72) return; t.tale = { by: p.id, t: w.now, q, skill, ...(d?.style && q > 0.4 ? { mark: d.style } : {}), deeds: [], hands: [] }; t.wear = clamp(t.wear * (1.3 - q), 0, 0.2);
  if (q > 0.7 && t.model === 'sword' && !p.visitor && w.speed > 1) christen(w, p, t, bladeName(w, t));
  if (q > 0.86) { w.store.emit({ kind: 'mastery.piece', filter: 'work', text: p.name + ' made ' + called(t) + ', the best of its kind anybody here remembers', people: [p.id], things: [t.id], pos: w.at(p) }); w.tell(p, cap(t.name) + ' has come out better than anything you made before.'); }
  w.touchThing(t);
}
export const called = (t: Thing): string => (t.tale?.name ? t.name + ' called ' + t.tale.name : t.name);
/** A name for one single thing, known to everybody who sees it from now on. */
/** A name no other blade bears. When all are taken, it stays without one. */
function bladeName(w: World, t: Thing): string { const taken = new Set([...w.store.t.thing.values()].flatMap((x) => x.tale?.name ?? [])), left = BLADES.filter((b) => !taken.has(b[0])); return left.length ? left[Math.floor(chance(t.id, 'name') * left.length)]![0] : ''; }
export function christen(w: World, p: Person, t: Thing, name: string): void { if (!name) return; if (!t.tale) t.tale = { ...(t.madeBy ? { by: t.madeBy } : {}), t: t.madeT ?? w.now, q: 0.4, deeds: [], hands: [] }; t.tale.name = name; t.tale.namedBy = p.id; w.touchThing(t); w.store.emit({ kind: 'thing.named', filter: 'work', text: p.name + ' gave ' + t.name + ' the name ' + name, people: [p.id], things: [t.id], pos: w.at(p) }); }
/** Something was done with it that people will tell of. */
export function deed(w: World, p: Person, t: Thing | undefined, text: string): void { if (!MASTERY.on || !t || !TALED.has(t.model)) return; const a = (t.tale ??= { ...(t.madeBy ? { by: t.madeBy } : {}), t: t.madeT ?? w.now, q: 0.4, deeds: [], hands: [] }); if (a.hands.at(-1) !== p.id) { a.hands.push(p.id); if (a.hands.length > 16) a.hands.splice(1, 1); } a.deeds.push({ t: w.now, who: p.id, text }); if (a.deeds.length > 14) a.deeds.splice(1, 1); w.touchThing(t); if (!a.name && a.deeds.length >= 3 && t.model === 'sword' && !p.visitor && w.speed > 1) christen(w, p, t, bladeName(w, t)); }
/** What can be seen on it, for whoever looks closely. */
export function tokens(w: World, t: Thing, by?: Person): string[] {
  const a = MASTERY.on ? t.tale : undefined; if (!a) return []; const m = w.person(a.by), out: string[] = []; if (a.name) out.push('called ' + a.name); out.push(a.q > 0.86 ? 'made as well as such a thing can be made' : a.q > 0.65 ? 'very well made' : a.q > 0.4 ? 'well made' : 'plainly made');
  if (a.mark) out.push('known by ' + a.mark); if (m && (!by || by.id === m.id || by.knows[m.id])) out.push('the work of ' + (by ? w.nameFor(by, m) : m.name)); return out;
}

// ------------------------------------------------------------ those who learn and those who judge
/** Somebody here who has gone deep enough to be worth learning from and has room for one more. */
const teacher = (w: World, p: Person, skill: string): Person | undefined => w.humans().filter((q) => q.id !== p.id && !q.visitor && q.island === p.island && w.age(q) > 24 && depth(q, skill) > Math.max(0.36, depth(p, skill) + 0.12) && w.conscious(q) && pupilsOf(w, q).length < 3).sort((a, b) => depth(b, skill) + 0.4 * tieOf(p, b).warmth + (isMaster(b, skill) ? 0.2 : 0) - depth(a, skill) - 0.4 * tieOf(p, a).warmth - (isMaster(a, skill) ? 0.2 : 0))[0];
export function bind(w: World, p: Person, m: Person, skill: string): void {
  p.learner = { of: m.id, skill, t: w.now }; const d = ((p.deep ??= {})[skill] ??= { v: 0, t: w.now }); if (!d.style) d.from = m.id; feel(w, p, m, 0.05, 0.08); feel(w, m, p, 0.04, 0.06); w.remember(p, 'I became a pupil of ' + w.nameFor(p, m) + ', to learn ' + craftWord(skill) + '.', { salience: 0.8, cues: [w.nameFor(p, m), skill] }); w.remember(m, 'I took ' + w.nameFor(m, p) + ' as a pupil in ' + craftWord(skill) + '.', { salience: 0.75, cues: [w.nameFor(m, p), skill] });
  w.store.emit({ kind: 'mastery.pupil', filter: 'knowledge', text: p.name + ' became a pupil of ' + m.name + ' in ' + craftWord(skill), people: [p.id, m.id], pos: w.at(p), witnesses: [p.id, m.id] }); w.touch(p); w.touch(m);
}
/** Which art words mean. */
export function skillIn(words: string, among: string[]): string | undefined { const t = words.toLowerCase(); return among.find((k) => t.includes(k) || t.includes(craftWord(k))) ?? among.find((k) => SAID[k]?.test(t)); }
const SAID: Record<string, RegExp> = { fighting: /fight|sword|blade|spear|knight|бо[йяюе]|драть|сраж|меч|копь|фехт|рыцар/, archery: /bow|arrow|лук|стрел/, smithing: /smith|forge|iron|кузн|ковать|ковк|желез/, joining: /carpent|wood|плотн|столяр|дерев/, weaving: /weav|cloth|sew|тка|шить|шить/, shaping: /pot|clay|гонч|глин|горш/, writing: /letter|read|book|пис|чит|грамот|книг/, music: /sing|song|flute|пе[тс]|песн|флейт|музык/, cooking: /cook|bread|food|готов|стряп|хлеб|кух/, care: /heal|herb|wound|лечи|трав|ран/, growing: /garden|field|crop|огород|сад|поле|раст/, herding: /goat|flock|коз|стад/, fishing: /fish|рыб/, timber: /tree|axe|лес|топор/, masonry: /stone|wall|камен|стен/, dancing: /danc|танц/ };
/** Masters of the same art first. Where there are none, old people whom others go to. */
export function judges(w: World, p: Person, skill: string): Person[] {
  const near = w.humans().filter((q) => q.id !== p.id && !q.visitor && q.island === p.island && w.conscious(q) && w.age(q) >= 25), peers = near.filter((q) => isMaster(q, skill)); if (peers.length) return peers.sort((a, b) => depth(b, skill) - depth(a, skill)).slice(0, 3);
  const best = near.filter((q) => depth(q, skill) > 0.35).sort((a, b) => depth(b, skill) - depth(a, skill)).slice(0, 1), old = near.filter((q) => w.age(q) > 50 && !best.includes(q)).sort((a, b) => w.age(b) - w.age(a)).slice(0, 2); return [...best, ...old];
}
/** Judged by what was laid before them or shown to them. */
export function judged(w: World, p: Person, skill: string, by: Person[]): boolean {
  const d = p.deep?.[skill]; if (!d || !by.length || d.proof) return false; d.tried = w.now; const piece = w.held(p).concat([...w.around(w.at(p), 12)]).filter((t) => t.tale?.by === p.id && t.tale.q > 0.6 && t.tale.skill === skill).sort((a, b) => b.tale!.q - a.tale!.q)[0], liking = by.reduce((n, q) => n + tieOf(q, p).warmth, 0) / by.length;
  const shown = Math.max(clamp(d.v + 0.16 * (chance(p.id, w.now, 'proof') - 0.5), 0, 1), piece ? piece.tale!.q * 0.92 : 0) + 0.05 * liking, ok = shown >= PROOF, names = by.map((q) => q.name).join(' and '), what = craftWord(skill), on = piece ? ', on the strength of ' + called(piece) : '';
  if (ok) { d.proof = { t: w.now, by: by.map((q) => q.id), ...(piece ? { thing: piece.id } : {}) }; settle(w, p, skill, d); if (p.learner?.skill === skill) p.learner = undefined; }
  w.happen({ kind: ok ? 'mastery.proven' : 'mastery.failed', filter: 'knowledge', text: ok ? names + (by.length > 1 ? ' called ' : ' called ') + p.name + ' a master of ' + what + on : names + ' did not yet call ' + p.name + ' a master of ' + what, people: [p.id, ...by.map((q) => q.id)], ...(piece ? { things: [piece.id] } : {}), pos: w.at(p) }, { sight: 30, tell: (x, s) => (s && x.id !== p.id ? cap(w.nameFor(x, p)) + (ok ? ' is called a master of ' : ' is not yet called a master of ') + what + '.' : null), salience: 0.6, cues: ['master', skill, p.name] });
  const heads = by.map((q) => w.nameFor(p, q)).join(' and '); w.tell(p, cap(heads) + (ok ? ' call you a master of ' + what + '.' : ' look for a long time and say that it is not enough yet.')); w.remember(p, ok ? cap(heads) + ' called me a master of ' + what + '.' : cap(heads) + ' did not call me a master of ' + what + ' yet.', { salience: ok ? 0.95 : 0.7, cues: ['master', skill] }); w.touch(p); return ok;
}
const taughtBy = (q: Person, s: { text?: string; label?: string }): string | undefined => skillIn((s.text ?? '') + ' ' + (s.label ?? ''), Object.keys(q.deep ?? {})) ?? Object.entries(q.deep ?? {}).sort((a, b) => b[1].v - a[1].v)[0]?.[0], shownBy = (p: Person, s: { text?: string; label?: string }): string | undefined => skillIn((s.text ?? '') + ' ' + (s.label ?? ''), Object.keys(p.deep ?? {})) ?? Object.entries(p.deep ?? {}).filter(([, d]) => !d.proof).sort((a, b) => b[1].v - a[1].v)[0]?.[0];
const DEAL: Record<'pupil' | 'proof', Deal> = {
  pupil: { words: 'to become your pupil', check: (w, p, q, s) => { const k = taughtBy(q, s); return !k || depth(q, k) < Math.max(0.15, depth(p, k)) ? 'They have nothing to teach you that you do not know.' : p.learner?.of === q.id ? 'You are their pupil already.' : k === 'fighting' && w.age(p) < 13 ? 'You are too young for that. You could play at it with a stick.' : undefined; }, data: (_w, _p, q, s) => ({ skill: taughtBy(q, s), words: 'to become your pupil in ' + craftWord(taughtBy(q, s)!) }),
    agreed(w, o) { const p = w.person(o.from), m = w.person(o.to); if (p && m) bind(w, p, m, o.data.skill as string); return undefined; }, leans: (w, p, from) => pupilsOf(w, p).length < 3 && tieOf(p, from).warmth > -0.05 && !p.dispositions.includes('reserved') },
  proof: { words: 'to judge their work', check: (_w, p, _q, s) => { const k = shownBy(p, s); return !k ? 'You have nothing to show.' : p.deep![k]!.proof ? 'You are called a master of that already.' : undefined; }, data: (_w, p, _q, s) => ({ skill: shownBy(p, s), words: 'to judge their work in ' + craftWord(shownBy(p, s)!) }),
    agreed(w, o) { const k = o.data.skill as string, p = w.person(o.to), q = w.person(o.from); if (p && q) judged(w, q, k, [p, ...judges(w, q, k).filter((x) => x.id !== p.id && dist2(w.at(x), w.at(p)) < 40)].slice(0, 3)); return undefined; }, leans: (_w, p, from) => tieOf(p, from).warmth > -0.3 },
};
if (MASTERY.on) { FINISHED.by = finished; TECHNIQUES.christen = (w, p, t, name) => { if (TALED.has(t.model) && (t.held?.person === p.id || t.madeBy === p.id)) christen(w, p, t, name); }; }
if (MASTERY.on) offerable(DEAL, 'With "pupil" you ask to be taught, with "proof" to be judged a master; the text names the craft.');

const go = (x: Id): Habit => ({ verb: 'go', target: id(x) }), still = (minutes: number, anim: Habit['anim'], as: string, q?: Person): Habit => ({ verb: 'wait', minutes, anim: anim!, as, ...(q ? { with: q.id } : {}) });
/** The art somebody could ask to be judged in, not oftener than every two years. */
const ripe = (w: World, p: Person): string | undefined => Object.entries(p.deep ?? {}).filter(([, d]) => d.v >= 0.66 && !d.proof && w.now - (d.tried ?? -1e12) > 2 * w.year).sort((a, b) => b[1].v - a[1].v)[0]?.[0];
/** What a young person is drawn to: the trade of the house, or whatever goes well. */
const drawn = (w: World, p: Person): string | undefined => mainOf(p) ?? Object.entries(p.deep ?? {}).filter(([k]) => k !== 'cooking' && k !== 'growing' && k !== 'care').sort((a, b) => b[1].v * talent(w, p, b[0]) - a[1].v * talent(w, p, a[0]))[0]?.[0];
export const MASTERS: Occupation[] = !MASTERY.on ? [] : [
  { name: 'asking to be taught', means: 'ask somebody who is better at your work to take you as a pupil', as: 'asking to be taken as a pupil', minutes: 25, listed: true,
    pull(w, p, c) { if (c.age < 11 || c.age > 34 || p.learner || p.visitor || (p.routine?.last['?pupil'] ?? 0) > w.now || c.h < 8 || c.h > 19) return 0; const k = drawn(w, p), m = k && !(k === 'fighting' && c.age < 13) ? teacher(w, p, k) : undefined; if (!m) { if (p.routine) p.routine.last['?pupil'] = w.now + DAY; return 0; } return 0.5 + 0.6 * Math.max(0, tieOf(p, m).warmth) + (p.dispositions.some((d) => /curious|ambitious|eager/.test(d)) ? 0.5 : 0); },
    lay(w, p, _c, r) { const d = (r.data ??= {}), k = (d.k as string | undefined) ?? drawn(w, p), m = w.person(d.m as Id | undefined) ?? (k ? teacher(w, p, k) : undefined); if (!k || !m || d.done) return null; d.k = k; d.m = m.id; if (dist2(w.at(m), w.at(p)) > 2) return (d.way = ((d.way as number | undefined) ?? 0) + 1) as number > 4 ? null : [go(m.id)]; d.done = 1; r.last['?pupil'] = w.now + 2 * w.year; if (w.speed <= 1) return [{ verb: 'propose', target: id(m.id), manner: 'pupil', label: k }]; if (pupilsOf(w, m).length < 3 && tieOf(m, p).warmth > -0.05 && !m.dispositions.includes('reserved')) bind(w, p, m, k); return [still(4, 'talk', 'asking to be taken as a pupil', m)]; } },
  { name: 'a lesson', means: 'work under the eyes of whoever teaches you', as: 'having a lesson', minutes: 60, listed: true,
    pull(w, p, c) { const m = w.person(p.learner?.of); return m && w.conscious(m) && c.h > 7 && c.h < 19 && (p.routine?.last['a lesson'] ?? -1e12) < w.now - 8 * HOUR && dist2(w.at(m), w.at(p)) < 160 ? 1.5 : 0; },
    lay(w, p, _c, r) { const d = (r.data ??= {}), l = p.learner, m = w.person(l?.of); if (!l || !m || !w.conscious(m) || (d.n as number | undefined ?? 0) > 5) return null; if (dist2(w.at(m), w.at(p)) > 4) return (d.way = ((d.way as number | undefined) ?? 0) + 1) as number > 4 ? null : [go(m.id)]; d.n = ((d.n as number | undefined) ?? 0) + 1; const anim = l.skill === 'fighting' ? (d.n as number) % 2 ? 'guard' : 'swing' : ({ smithing: 'hammer', joining: 'saw', weaving: 'weave', shaping: 'knead', writing: 'write', music: 'sing', cooking: 'cook', growing: 'hoe', timber: 'chop' } as Record<string, Habit['anim']>)[l.skill] ?? 'listen'; return [{ ...still(w.speed > 25 ? 12 : 3, anim, 'having a lesson', m), gain: { skill: l.skill, amount: w.speed > 25 ? 0.5 : 0.12, tie: 0.002 } }]; } },
  { name: 'proving a skill', means: 'show your best work to those who can judge it', as: 'showing their work', minutes: 40, listed: true,
    pull(w, p, c) { if (c.age < 20 || p.visitor || !p.deep || c.h < 9 || c.h > 18 || (p.routine?.last['?proof'] ?? 0) > w.now) return 0; const k = ripe(w, p); if (!k || !judges(w, p, k).length) { if (p.routine) p.routine.last['?proof'] = w.now + DAY; return 0; } return 1.2 * (p.dispositions.includes('proud') || p.dispositions.includes('ambitious') ? 1.6 : p.dispositions.some((d) => /shy|humble|reserved/.test(d)) ? 0.5 : 1); },
    lay(w, p, _c, r) { const d = (r.data ??= {}), k = (d.k as string | undefined) ?? ripe(w, p); if (!k || d.done) return null; const all = judges(w, p, k), q = w.person(d.q as Id | undefined) ?? all[0]; if (!q) return null; d.k = k; d.q = q.id; if (dist2(w.at(q), w.at(p)) > 2.4) return (d.way = ((d.way as number | undefined) ?? 0) + 1) as number > 5 ? null : [go(q.id)]; if (!d.shown) { d.shown = 1; return [still(5, k === 'fighting' ? 'high_guard' : k === 'music' ? 'sing' : 'gesture', 'showing their work', q)]; } d.done = 1; r.last['?proof'] = w.now + w.year; if (w.speed <= 1) return [{ verb: 'propose', target: id(q.id), manner: 'proof', label: k }]; judged(w, p, k, all.length ? all : [q]); return [still(3, 'nod', 'standing before those who judge', q)]; } },
];
/** What somebody can say about their own hands. */
export function mastersOf(w: World, p: Person): string[] {
  if (!MASTERY.on) return []; const out: string[] = [], l = p.learner, m = w.person(l?.of); for (const [k, d] of Object.entries(p.deep ?? {}).filter(([, x]) => x.v >= 0.35 || x.proof).sort((a, b) => b[1].v - a[1].v).slice(0, 4)) { const from = w.person(d.from); out.push((d.proof ? 'You are called a master of ' + craftWord(k) : 'At ' + craftWord(k) + ' you are ' + gradeOf(p, k)) + (d.style ? '. Your manner of it is ' + d.style + (from && from.id !== p.id && from.deep?.[k]?.style === d.style ? ', as ' + w.nameFor(p, from) + ' does it' : '') : '') + '.' + (d.stuck ? ' You have not got any better at it for a good while.' : '')); }
  if (l && m) out.push('You are a pupil of ' + w.nameFor(p, m) + ' in ' + craftWord(l.skill) + '.'); const own = pupilsOf(w, p); if (own.length) out.push('Your pupils are ' + own.map((q) => w.nameFor(p, q)).join(', ') + '.'); return out;
}
/** What others see in somebody whom they know. */
export const renown = (w: World, by: Person, q: Person): string[] => (MASTERY.on && (by.knows[q.id] || by.island === q.island) ? mastered(q).slice(0, 2).map((k) => 'known as a master of ' + craftWord(k)) : []);
