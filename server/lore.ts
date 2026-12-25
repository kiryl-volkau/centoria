// What people hand on by word of mouth: what a closed circle keeps to itself, what lies under lock, old tales, and what somebody saw on a strange shore.
// None of it happens by itself. Somebody tells it, shows it or writes it down, somebody else hears, reads or overhears it, and every telling may lose or change a little.
import { DAY, HOUR, MINUTE, type Id, type Vec3 } from '../shared/units.ts';
import type { Anim, ThingModel } from '../shared/scene.ts';
import type { Edition, Group, Kept, Memory, Person, Routine, Structure, Thing } from './state.ts';
import type { World } from './world.ts';
import type { Occupation } from './routine.ts';
import { id, spot, type Habit } from './habit.ts';
import { VERBS, cap, doorstep, gettable, pagesOf, readingOf } from './verbs.ts';
import { tripOf, wild } from './crossing.ts';
import { fullName } from './names.ts';
import { putInto, versionOf } from './russian.ts';
import { tongueFor, wordsIn } from './tongues.ts';
import { sense } from '../minds/language/pairs.ts';
import { spawn } from './matter.ts';
import { friends, tieOf } from './ties.ts';
import { knows } from './arts.ts';
import { bearingOf, chance, clamp, dist2, hash, list, newId, pointOf } from './util.ts';

type Ctx = Parameters<Occupation['pull']>[2];
const TALE = 'tale', trait = (p: Person, re: RegExp): boolean => p.dispositions.some((d) => re.test(d));
const near = (w: World, p: Person, at: Vec3, r = 1.8): boolean => dist2(w.at(p), at) <= r;
const go = (target: string, manner?: string): Habit => ({ verb: 'go', target, ...(manner ? { manner } : {}) });
const wait = (w: World, p: Person, least: number, most: number, anim: Anim, as: string, o: Partial<Habit> = {}): Habit => ({ verb: 'wait', minutes: (least + (most - least) * chance(p.id, w.now, as)) * (w.speed <= 1 ? 1 : w.speed < 3000 ? 3 : 5), anim, as, ...o });

// ------------------------------------------------------------ words
/** Words that say nothing about what a sentence is about. */
const COMMON = new Set(('this that these those with from they them their there then than when where what which while your yours have been were will would could should into onto over under about after before because through each every some somebody nobody anybody nothing something anything everything other others another only also even still just very much many more most such said says tell told come came goes went gone make made take took give gave know knew keep kept hold held here once upon until again never always people person place thing things time like looked seen does done being himself herself myself itself back down away along near across toward towards house first '
  + 'этот этого этому этом этой этих того тому теми тебе тебя себя себе меня мной нами вами него неё ними есть было была были будет будут быть если когда тогда там здесь куда откуда потому чтобы только даже ещё уже очень тоже также через после перед между возле около каждый каждая другой другая другие никто ничего никогда всегда снова сказал сказала говорят говорит который которая которые которых своей свой свои своих люди человек место время').split(' '));
export const sentences = (text: string): string[] => (text.match(/[^.!?]+[.!?]+["”’»]?/g) ?? [text]).map((x) => x.trim()).filter(Boolean);
/** The telling words of a text, in a rough basic form. */
const rare = (text: string): Set<string> => new Set(text.split(/[^\p{L}]+/u).filter((x) => x.length > 3 && !COMMON.has(x.toLowerCase())).map(sense));
/** Russian and English meet only where the same thing is meant, so there a sentence counts as the same when nearly all it is about is in both. */
const across = (a: string, b: string): boolean => /[а-яё]/i.test(a) !== /[а-яё]/i.test(b);
const shared = (a: Set<string>, b: Set<string>): number => { let n = 0; for (const x of a) if (b.has(x)) n++; return n; };
/** Russian numbers change among those that ask for the same form of what is counted. */
const NUMBERS_RU = ['три четыре', 'трёх четырёх', 'трех четырех', 'пять шесть семь восемь девять десять', 'пяти шести семи восьми девяти десяти'].map((x) => x.split(' '));
const NEARLY_RU: [string, string][] = [['ночью', 'вечером'], ['утром', 'днём'], ['на рассвете', 'утром'], ['далеко', 'очень далеко'], ['долго', 'очень долго'], ['тихо', 'молча'], ['лодк', 'шлюпк'], ['треснут', 'разбит'], ['огромн', 'громадн'], ['бел', 'бледн'], ['чёрн', 'тёмн'], ['черн', 'темн'], ['сер', 'тёмн'], ['красн', 'багров'], ['сказал', 'говорил'], ['увидел', 'заметил']];
const NUMBERS = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const NEARLY: [string, string][] = [['night', 'evening'], ['morning', 'day'], ['small', 'little'], ['great', 'huge'], ['old', 'ancient'], ['door', 'gate'], ['stone', 'rock'], ['tower', 'high wall'], ['light', 'fire'], ['raft', 'boat'], ['cloud', 'storm'], ['weaver', 'spinner'], ['shore', 'beach'], ['frost', 'snow'], ['quiet', 'silent'], ['valley', 'land'], ['figure', 'giant'], ['pale', 'white'], ['still', 'silent'], ['cracked', 'broken'], ['grey', 'black'], ['far', 'very far']];
/** The same thing in the next mouth. A careful teller changes little, a careless one drops a sentence, miscounts, or puts another word. */
export function retold(text: string, care: number, ...seed: (string | number)[]): string {
  const r = (k: string): number => chance(...seed, k), loose = 1 - care, s = sentences(text); if (s.length > 1 && r('drop') < 0.32 * loose) s.splice(1 + Math.floor(r('which') * (s.length - 1)), 1);
  const i = Math.floor(r('at') * s.length), cut = s[i]!.lastIndexOf(', '); if (s[i]!.length > 60 && cut > 30 && r('clause') < 0.25 * loose) s[i] = s[i]!.slice(0, cut) + '.'; let out = s.join(' ');
  if (/[а-яё]/i.test(out)) {
    if (r('count') < 0.35 * loose) out = out.replace(/(?<!\p{L})\p{Ll}+(?!\p{L})/gu, ((done) => (x: string) => { const l = done ? undefined : NUMBERS_RU.find((y) => y.includes(x)); if (!l) return x; done = true; const at = l.indexOf(x); return l[at ? at + (at < l.length - 1 && r('more') < 0.65 ? 1 : -1) : 1]!; })(false));
    if (r('word') < 0.4 * loose) { const like = (a: string): RegExp => new RegExp('(?<!\\p{L})' + a, 'u'), all = NEARLY_RU.filter(([a]) => like(a).test(out)), x = all[Math.floor(r('pick') * all.length)]; if (x) out = out.replace(like(x[0]), x[1]); }
    if (r('name') < 0.12 * loose) out = out.replace(/(?<=[а-яё,] )\p{Lu}\p{Ll}{2,}(?= (?:был|держал|сказал|дал|взял|пришёл|знал|спросил)(?!\p{L}))/u, 'кто-то'); return out;
  }
  // Of a long row of things some are always left out.
  const row = / saw (.+?)(?=[.!?]|, for )/.exec(out), parts = row?.[1]!.split(/, | and (?=an? )/) ?? []; if (row && parts.length > 2 && r('row') < 0.8 * loose + 0.1) { parts.splice(Math.floor(r('gone') * parts.length), 1); if (parts.length > 4) parts.splice(Math.floor(r('gone2') * parts.length), 1); out = out.replace(row[1]!, () => list(parts)); }
  if (r('count') < 0.35 * loose) out = out.replace(new RegExp('\\b(?:' + NUMBERS.join('|') + ')\\b'), (x) => NUMBERS[clamp(NUMBERS.indexOf(x) + (r('more') < 0.65 ? 1 : -1), 0, NUMBERS.length - 1)]!);
  // What people call somebody is part of the name, "Bripus the small" does not become the little.
  if (r('word') < 0.4 * loose) { const like = (a: string): RegExp => new RegExp("(?<!\\p{Lu}[\\p{L}'-]* the )\\b" + a + '\\b', 'u'), all = NEARLY.filter(([a]) => like(a).test(out)), x = all[Math.floor(r('pick') * all.length)]; if (x) out = out.replace(like(x[0]), x[1]); }
  if (r('name') < 0.12 * loose) out = out.replace(/(?<=[a-z,] )(?<!\b(?:the|of|a|an|my|our) )\p{Lu}\p{Ll}{2,}(?= (?:was|had|held|went|said|gave|took|came|knew|asked)\b)/u, 'somebody'); return out;
}
/** How faithfully somebody hands on what they know, and how well the other takes it in. */
const care = (w: World, p: Person, q?: Person): number => clamp(0.45 + (trait(p, /careful|patient|routine|proud/) ? 0.25 : 0) - (trait(p, /forgetful/) ? 0.35 : 0) - (trait(p, /restless|bored|laugh/) ? 0.1 : 0) - (w.age(p) > 74 ? 0.15 : 0) - (q && w.age(q) < 9 ? 0.2 : 0) - (q ? 0.6 * (1 - Math.min(1, Math.max(...Object.keys(p.fluency).map((l) => Math.min(p.fluency[l]!, q.fluency[l] ?? 0)), 0) + 0.15)) : 0), 0.05, 0.95);

// ------------------------------------------------------------ what somebody has
const looked = new WeakMap<Person, { t: number; n: number; list: Memory[] }>();
export function keepsakes(w: World, p: Person): Memory[] {
  const all = w.store.recall.get(p.id) ?? [], o = looked.get(p); if (o && o.n === all.length && w.now >= o.t && w.now - o.t < HOUR) return o.list; const l = all.filter((m) => m.kept); looked.set(p, { t: w.now, n: all.length, list: l }); return l;
}
/** Whether a text says this sentence, in its own words or in those of the other language. */
function says(text: string, x: string): boolean { if (text.includes(x)) return true; if (!across(text, x)) return false; const own = rare(x); return own.size > 2 && sentences(text).some((y) => shared(rare(y), own) >= own.size * 0.6); }
const has = (w: World, p: Person, key: string, whole = true): boolean => keepsakes(w, p).some((m) => m.kept!.key === key && !(whole && m.kept!.part));
const cuesOf = (core: string, ...more: string[]): string[] => [...new Set([...more.filter(Boolean).map((x) => x.toLowerCase()), ...core.toLowerCase().split(/[^\p{L}]+/u).filter((x) => x.length > 4 && !COMMON.has(x)).slice(0, 9)])];
/** Lay something down in somebody's memory together with where they have it from. A second telling of the same adds nothing, unless they had only caught a part of it. */
export function learn(w: World, q: Person, k: Kept, text: string, o: { source?: Memory['source']; certainty?: number; salience?: number; cues?: string[]; t?: number } = {}): boolean {
  if (q.being || q.visitor || has(w, q, k.key, !k.part)) return false; const t = o.t ?? w.now, bit = keepsakes(w, q).find((m) => m.kept!.key === k.key); if (w.age(q, t) < 2.5) return false; if (bit) w.store.drop('memory', bit.id);
  w.store.put('memory', { id: newId('mm'), person: q.id, when: '', t, text, kind: 'belief', source: o.source ?? 'told', certainty: o.certainty ?? 0.85, salience: o.salience ?? 0.7, cues: cuesOf(k.core, ...(o.cues ?? [])), kept: k }); looked.delete(q);
  // Nobody has room for every tale. The one that means least goes.
  const all = k.of === TALE ? tales(w, q).filter((m) => m.source === 'told') : []; if (all.length > 36) { const m = all.sort((a, b) => a.salience - b.salience || a.t - b.t)[0]!; w.store.drop('memory', m.id); looked.delete(q); } return true;
}
const site = (w: World, x: Id) => w.store.meta.sites.find((s) => s.id === x);
const homeSite = (w: World, p: Person): Id => w.store.t.structure.get(p.home ?? '')?.island ?? p.island;
const placeName = (w: World, at: Vec3): string => { const st = w.space.insideOf(at[0], at[2]); return st ? 'in ' + st.name : 'out in the open'; };
export const memberOf = (g: Group, p: Id): Group['members'][number] | undefined => g.members.find((m) => m.person === p && !m.untilT);
const circle = (w: World, of: string): Group | undefined => w.store.t.group.get(of);
const textsOf = (w: World, e: Edition): string => readingOf(w, e);

// ------------------------------------------------------------ what lies under lock
interface Vault { box: Thing; key: string; texts: Thing[]; of: string }
const shut = new WeakMap<World, { t: number; list: Vault[] }>();
/** Locked lids with writing beneath them, and whose they are: a closed circle's, when it wrote what lies there. */
export function vaults(w: World): Vault[] {
  const o = shut.get(w); if (o && w.now >= o.t && w.now - o.t < 6 * HOUR) return o.list; const out: Vault[] = [];
  for (const t of w.store.t.thing.values()) { if (t.gone || !t.lock) continue; const texts = w.contents(t).filter((x) => x.text); if (!texts.length) continue; const by = texts.map((x) => w.store.t.work.get(w.store.t.edition.get(x.text!.edition)?.work ?? '')?.by), g = [...w.store.t.group.values()].find((x) => !x.public && by.includes(x.name)); out.push({ box: t, key: t.lock.key, texts, of: g?.id ?? 'lock:' + t.lock.key }); }
  shut.set(w, { t: w.now, list: out }); return out;
}
const keyTo = (w: World, key: string): Thing | undefined => { for (const t of w.store.t.thing.values()) if (t.keyOf === key && !t.gone) return t; return undefined; };
/** Where the key is just now, as far as those who keep the lock know it. */
function keyLine(w: World, v: Vault, q: Person): string { const k = keyTo(w, v.key); if (!k) return 'Nobody knows where the key is.'; const h = w.person(k.held?.person), box = w.thing(k.inside), at = w.posOfThing(k); return h ? (h.id === q.id ? 'I have the key.' : 'The key is with ' + w.nameFor(q, h) + '.') : 'The key lies ' + (box ? 'in ' + box.name + ' ' : '') + placeName(w, at) + '.'; }
/** Sentences of one edition that the one read aloud does not have. */
function heldBack(w: World, e: Edition): string | undefined {
  const open = [...w.store.t.edition.values()].find((x) => x.work === e.work && x.official && x.id !== e.id); if (!open || e.official) return undefined; const all = textsOf(w, open).toLowerCase(); return sentences(textsOf(w, e)).find((s) => !all.includes(s.toLowerCase().replace(/[.!?]+$/, '')));
}
/** What a keeper knows of a locked lid: what is beneath it, how it differs from what is read aloud, and the rule that keeps it there. */
function lidLore(w: World, v: Vault): string {
  const st = placeName(w, w.posOfThing(v.box)), names = w.contents(v.box).map((x) => x.name), out = [cap(v.box.name) + ' ' + st + ' is kept locked. In it ' + (names.length > 1 ? 'lie ' : 'lies ') + list(names) + '.'];
  for (const t of v.texts) { const e = w.store.t.edition.get(t.text!.edition)!, s = heldBack(w, e); if (!s) continue; const by = w.store.t.work.get(e.work)!.by, rule = [...w.store.t.work.values()].filter((k) => k.by === by && k.kind === 'scripture').flatMap((k) => [...w.store.t.edition.values()].filter((x) => x.work === k.id)).flatMap((x) => sentences(textsOf(w, x))).find((x) => /\b(?:not|nobody|never)\b[^.]*\b(?:closed|locked|shut|sealed)\b/i.test(x)); out.push('On ' + t.name.replace(/^an? /, 'the ') + ' stands: ‘' + s.replace(/[.!?]+$/, '') + '’, and what is read aloud today does not say that.'); if (rule) out.push('It stays shut because it is written: ‘' + rule + '’'); break; } return out.join(' ');
}
/** Who ought to hear of a locked lid that no closed circle owns: the head of the house it belongs to, and whoever holds the office of the one who knew. */
const wards = (w: World, k: Kept): Person[] => { const out: Person[] = []; for (const g of w.store.t.group.values()) if (g.public && k.office && g.members.some((m) => m.office === k.office)) for (const m of g.members) if (!m.untilT && m.office && (m.office === k.office || m.office === g.members[0]!.office)) { const q = w.person(m.person); if (q?.alive) out.push(q); } return out; };

// ------------------------------------------------------------ from one to the next
const secret = (m: Memory): boolean => m.kept!.of !== TALE;
const nameIn = (w: World, q: Person, p: Person): string => q.knows[p.id] ? w.nameFor(q, p) : p.named ? fullName(p) : w.looks(p);
const ownerName = (w: World, k: Kept): string => circle(w, k.of)?.name ?? [...w.store.t.group.values()].find((g) => g.public && !!k.office && g.members.some((m) => m.office === k.office))?.name ?? 'those before us';
/** Who of a circle, or of those who watch over a lid, has not heard something yet. */
function unlearned(w: World, p: Person): { q: Person; m: Memory }[] {
  const out: { q: Person; m: Memory }[] = []; for (const m of keepsakes(w, p)) { if (!secret(m)) continue; const k = m.kept!, g = circle(w, k.of); if (g && !g.members.some((x) => x.person === p.id)) continue; const to = g ? g.members.filter((x) => !x.untilT).map((x) => w.person(x.person)) : wards(w, k); for (const q of to) if (q?.alive && q.id !== p.id && q.island === p.island && w.age(q) >= 18 && !has(w, q, k.key)) out.push({ q, m }); } return out;
}
/** Now and then somebody cannot keep a thing to themselves, and tells the one they trust most. */
function slips(w: World, p: Person): { q: Person; m: Memory } | undefined {
  const mine = keepsakes(w, p).filter(secret); if (!mine.length || chance(w.seed, p.id, Math.floor(w.now / DAY), 'slip') >= 0.012 * (trait(p, /talkative|laugh|moved/) ? 2.5 : 1) * (trait(p, /private|routine|slow to trust/) ? 0.25 : 1)) return undefined;
  const q = friends(w, p, 0.45).find((x) => w.age(x) >= 16 && x.island === p.island && w.conscious(x)), m = q && mine.find((x) => !has(w, q, x.kept!.key)); return q && m ? { q, m } : undefined;
}
/** Told quietly, once. The words are those the teller has, and what the other takes away is their own. */
export function handOn(w: World, p: Person, q: Person, m: Memory): void {
  const k = m.kept!, g = circle(w, k.of), inside = g ? !!memberOf(g, q.id) : wards(w, k).includes(q), at = w.at(p), where = placeName(w, at), core = retold(k.core, care(w, p, q), p.id, q.id, k.key), own = ownerName(w, k);
  if (w.speed <= 60) { const lang = tongueFor(p, q), s = putInto(w, lang, core); w.speak(p, s, lang, 'whisper', q.id, w.language.duration(s)); } const v = vaults(w).find((x) => x.of === k.of);
  learn(w, q, { of: k.of, key: k.key, core, from: p.id, hops: k.hops + 1, ...(k.part ? { part: true } : {}), ...(k.office ? { office: k.office } : {}) }, '"' + core + '" ' + cap(nameIn(w, q, p)) + ' told me this ' + where + ', out of everybody’s hearing. ' + (inside ? 'It is what ' + own + ' keeps.' + (v && k.key.startsWith('box:') ? ' ' + keyLine(w, v, q) : '') : cap(own) + ' keeps it, and I do not belong there.'), { certainty: 0.9 - 0.05 * Math.min(6, k.hops), salience: 0.82, cues: [nameIn(w, q, p), own] });
  w.remember(p, 'I told ' + nameIn(w, p, q) + ' what ' + own + ' keeps.', { salience: 0.6, cues: [nameIn(w, p, q), own] }); w.tell(q, cap(nameIn(w, q, p)) + ' tells you something meant for nobody else: "' + core + '"');
  const seq = w.store.emit({ kind: inside ? 'lore.told' : 'lore.leaked', filter: 'knowledge', text: p.name + ' told ' + q.name + (inside ? ' what ' : ', who does not belong, what ') + own + ' keeps: "' + core + '"', people: [p.id, q.id], pos: at, site: p.island });
  // Whispers carry a few steps. Those two only looked for grown people.
  for (const x of w.humans()) if (x.id !== p.id && x.id !== q.id && !x.visitor && w.conscious(x) && w.age(x) >= 4 && dist2(w.at(x), at) < 4 && w.space.hears(at, w.at(x), 6) > 0.1) { const all = sentences(core), bit = all[Math.floor(chance(x.id, k.key, 'bit') * all.length)]!; if (learn(w, x, { of: k.of, key: k.key, core: bit, from: p.id, hops: k.hops + 1, ...(k.part || all.length > 1 ? { part: true } : {}), ...(k.office ? { office: k.office } : {}) }, '"' + bit + '" I overheard ' + nameIn(w, x, p) + ' saying this quietly to ' + nameIn(w, x, q) + ' ' + where + '.', { certainty: 0.5, salience: 0.72, cues: [nameIn(w, x, p)] })) w.store.emit({ kind: 'lore.overheard', filter: 'knowledge', text: x.name + ' overheard ' + p.name + ' and ' + q.name + ': "' + bit + '"', people: [x.id, p.id, q.id], pos: at, site: p.island, parent: seq }); }
  // Whoever grows old gives the key away with the knowledge.
  const key = v && inside && w.age(p) > 58 ? w.held(p).find((t) => t.keyOf === v.key) : undefined; if (key) { w.hold(q, key, 'back'); key.attached = true; key.owner = q.id; w.touchThing(key); w.remember(q, cap(nameIn(w, q, p)) + ' gave me ' + key.name + '.', { salience: 0.7, cues: ['key', nameIn(w, q, p)] }); w.store.emit({ kind: 'thing.given', filter: 'knowledge', text: p.name + ' gave ' + key.name + ' to ' + q.name, people: [p.id, q.id], things: [key.id], pos: at }); }
  // Not everybody wants to carry it.
  const me = g && inside ? memberOf(g, q.id) : undefined; if (me && !me.office && chance(q.id, k.key, 'heavy') < (trait(q, /devout|timid|easily moved/) ? 0.09 : 0.025)) { me.untilT = w.now; w.store.touch('group', g!.id); w.remember(q, 'I told ' + nameIn(w, q, p) + ' that I will not belong to ' + own + '. What I heard I still know.', { salience: 0.85, cues: [own, nameIn(w, q, p)] }); w.store.emit({ kind: 'group.left', filter: 'people', text: q.name + ' turned away from ' + own, people: [q.id, p.id], pos: at, site: p.island }); }
}

// ------------------------------------------------------------ tales
const listeners = (w: World, p: Person): Person[] => { const at = w.at(p); return w.humans().filter((q) => q.id !== p.id && !q.visitor && w.conscious(q) && w.age(q) >= 3 && dist2(w.at(q), at) < 10 && q.island === p.island && (!p.inside || q.inside === p.inside)); };
const tales = (w: World, p: Person): Memory[] => keepsakes(w, p).filter((m) => m.kept!.of === TALE);
const fresh = (w: World, p: Person, all: Person[]): { m: Memory; to: Person[] } | undefined => tales(w, p).map((m) => ({ m, to: all.filter((q) => !has(w, q, m.kept!.key) && !m.kept!.key.endsWith(':' + q.id) && chance(p.id, q.id, Math.floor(w.now / DAY), 'ear') < 0.6) })).filter((x) => x.to.length).sort((a, b) => b.to.length + chance(p.id, b.m.id, w.now) * 2 - a.to.length - chance(p.id, a.m.id, w.now) * 2)[0];
function tellTale(w: World, p: Person, m: Memory, to: Person[]): string {
  const k = m.kept!, said = retold(k.core, care(w, p), p.id, k.key, Math.floor(w.now / DAY)), at = w.at(p), where = placeName(w, at), got: Person[] = [];
  for (const q of to.slice(0, 8)) { const core = retold(said, clamp(care(w, q) + 0.3, 0, 1), q.id, k.key); if (learn(w, q, { of: TALE, key: k.key, core, from: p.id, hops: k.hops + 1 }, '"' + core + '" ' + cap(nameIn(w, q, p)) + ' told it ' + where + '.', { certainty: 0.7, salience: w.age(q) < 14 ? 0.62 : 0.52, cues: [nameIn(w, q, p)] })) got.push(q); }
  if (got.length) w.store.emit({ kind: 'tale.told', filter: 'knowledge', text: p.name + ' told ' + list(got.map((q) => q.name)) + ': "' + said + '"', people: [p.id, ...got.map((q) => q.id)], pos: at, site: p.island }); return said;
}

// ------------------------------------------------------------ what is read and what is said
/** Two readings of one passage, side by side, for whoever has had both before their eyes. */
function compare(w: World, p: Person, t: Thing, e: Edition, page: string): void {
  const grew = (a: Edition | undefined, b: Edition): boolean => { for (let x = a, i = 0; x && i < 8; x = w.store.t.edition.get(x.basedOn ?? ''), i++) if (x.id === b.id) return true; return false; }, written = (x: Edition): boolean => /altered/.test(x.label);
  const work = w.store.t.work.get(e.work)!, seen = written(e) || chance(p.id, e.id, 'notices') > (trait(p, /curious|careful|patient|watchful/) ? 0.4 : 0.15) ? [] : [...new Set(work.readers.filter((r) => r.id === p.id && r.edition !== e.id).map((r) => r.edition))].map((x) => w.store.t.edition.get(x)).filter((x): x is Edition => !!x && !written(x) && (grew(x, e) || grew(e, x)));
  for (const o of seen) { if ((p.fluency[o.lang] ?? 0) < 0.7) continue; const there = sentences(textsOf(w, o)), low = new Set(there.map((s) => s.toLowerCase())); for (const s of sentences(page)) { if (s.length < 12 || low.has(s.toLowerCase())) continue; const a = new Set(s.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean)), twin = there.map((x) => { const b = new Set(x.toLowerCase().split(/[^\p{L}]+/u).filter(Boolean)); return { x, v: shared(a, b) / Math.max(a.size, b.size) }; }).sort((x, y) => y.v - x.v)[0], close = !!twin && twin.v > 0.55; if (!close && !(o.official && !e.official && sentences(page).length < 4)) continue;
      const core = 'In ' + t.name.replace(/^an? /, 'the ') + ' (' + e.label + ') stands: "' + s + '" In the ' + o.label + ' it ' + (close ? 'reads: "' + twin.x + '"' : 'is missing.'); if (learn(w, p, { of: TALE, key: 'cmp:' + e.id + ':' + o.id, core: core.replace(/"([^"]*)"/g, '‘$1’'), hops: 0 }, core + ' I have read both.', { source: 'read', certainty: 0.95, salience: 0.85, cues: ['book', 'reading'] })) w.store.emit({ kind: 'text.compared', filter: 'knowledge', text: p.name + ' noticed that two copies differ: ' + core, people: [p.id], things: [t.id], work: e.work, pos: w.at(p) }); return; } }
}
const read = VERBS.read!.finish!; VERBS.read!.finish = (w, p, s, a) => {
  const out = read(w, p, s, a), t = w.thing(p.reading?.thing), e = t?.text && w.store.t.edition.get(t.text.edition); if (!t || !e || p.visitor || p.being || (p.fluency[e.lang] ?? 0) < 0.6) return out;
  const all = w.store.recall.get(p.id) ?? [], m = all.at(-1), work = w.store.t.work.get(e.work)!, page = readingOf(w, e, pagesOf(e)[p.reading!.page] ?? ''); if (!m || m.source !== 'read' || m.t !== w.now) return out;
  const g = [...w.store.t.group.values()].find((x) => !x.public && x.name === work.by), author = w.person(e.authorId), short = (x: string): string => { const l: string[] = []; for (const y of sentences(x)) { if (l.join(' ').length + y.length > 380) break; l.push(y); } return l.join(' ') || x.slice(0, 380); };
  if (g) { if (!has(w, p, 'text:' + work.id)) { m.kept = { of: g.id, key: 'text:' + work.id, core: short(page), hops: 0 }; m.salience = 0.85; w.store.touch('memory', m.id); looked.delete(p); w.store.emit({ kind: 'lore.read', filter: 'knowledge', text: p.name + ' read what ' + g.name + ' keeps in ' + t.name, people: [p.id], things: [t.id], work: work.id, pos: w.at(p) }); } }
  else if (author && author.id !== p.id) for (const x of keepsakes(w, author)) if (secret(x) && sentences(x.kept!.core).some((y) => y.length > 14 && says(page, y))) { const k = x.kept!; if (!t.owner || !w.person(t.owner)?.alive) { t.owner = p.id; w.touchThing(t); } if (learn(w, p, { of: k.of, key: k.key, core: sentences(k.core).filter((y) => says(page, y)).join(' '), from: author.id, hops: k.hops + 1, ...(k.part ? { part: true } : {}), ...(k.office ? { office: k.office } : {}) }, '"' + k.core + '" ' + cap(nameIn(w, p, author)) + ' left this in writing. I found it ' + placeName(w, w.at(p)) + '.', { source: 'read', certainty: 0.85, salience: 0.85, cues: [nameIn(w, p, author), 'letter'] })) w.store.emit({ kind: 'lore.found', filter: 'knowledge', text: p.name + ' found what ' + author.name + ' had written down: "' + k.core + '"', people: [p.id, author.id], things: [t.id], work: work.id, pos: w.at(p) }); }
  if (!g && /tale|verse|song|scripture|legend|commandment/.test(work.kind)) { const key = 'w:' + work.id + (pagesOf(e).length > 1 ? ':' + p.reading!.page : ''); if (!has(w, p, key)) { m.kept = { of: TALE, key, core: short(page), hops: 0 }; w.store.touch('memory', m.id); looked.delete(p); } }
  compare(w, p, t, e, page); return out;
};
/** What is read out in front of everybody is nobody's secret. */
const bare_ = (y: string): string => y.toLowerCase().replace(/[^\p{L}]+/gu, ' ').trim();
const public_ = (w: World, x: string): boolean => { const bare = bare_, s = bare(x), own = rare(x); return s.length > 11 && [...w.store.t.edition.values()].some((e) => { if (!e.official) return false; const all = textsOf(w, e); if (bare(all).includes(s)) return true; return across(all, x) && own.size > 2 && sensed(e, all).some((y) => shared(own, y) >= own.size * 0.75); }); };
/** What each sentence of a page is about. A page seldom changes. */
const aboutOf = new WeakMap<Edition, { of: string; list: Set<string>[] }>();
function sensed(e: Edition, text: string): Set<string>[] { const o = aboutOf.get(e); if (o?.of === text) return o.list; const list = sentences(text).map(rare); aboutOf.set(e, { of: text, list }); return list; }
/** Words somebody chose themselves carry what they know just as well. Whoever stands near enough and follows the language has it from then on, in those words. */
const copy = VERBS.copy!.finish!; VERBS.copy!.finish = (w, p, s, a) => {
  const old = new Set(w.held(p).map((t) => t.id)), said = copy(w, p, s, a), at = w.at(p), c = w.held(p).find((t) => t.text && !old.has(t.id)) ?? [...w.around(at, 2)].find((t) => t.text && t.madeBy === p.id && t.madeT === w.now), e = c && w.store.t.edition.get(c.text!.edition); if (!c || !e || p.visitor) return said;
  const surface = miscopied(w, p, e); if (surface === e.surface) return said; const next = { id: newId('ed'), work: e.work, label: 'copy by ' + fullName(p), author: fullName(p), authorId: p.id, t: w.now, official: false, lang: e.lang, surface, basedOn: e.id }; w.store.put('edition', next); c.text = { edition: next.id }; w.touchThing(c); return said;
};
/** What a copyist's hand does to a page: here a line is skipped, there a word comes out differently. They do not notice. */
function miscopied(w: World, p: Person, e: Edition): string {
  const sure = clamp(care(w, p) * 0.6 + 0.4 * Math.min(1, (p.skills.writing ?? 0) / 60), 0.05, 0.95), r = (k: string, i: number): number => chance(p.id, w.now, k, i), lines = e.surface.match(/[^.!?]+(?:[.!?]+["”’]?|$)\s*/g) ?? [e.surface];
  return lines.map((x, i) => { if (r('slip', i) > 0.17 * (1 - sure)) return x; if (lines.length > 2 && i && r('skip', i) < 0.35) return ''; const gap = /\s*$/.exec(x)![0], read = w.language.read(e.lang, x.trim()); let other = retold(read, 0.1, p.id, w.now, i); if (other === read) { const words = read.split(' '); if (words.length > 4) { words.splice(1 + Math.floor(r('word', i) * (words.length - 2)), 1); other = words.join(' '); } } return w.language.render(e.lang, other) + gap; }).join('').trim();
}
const say = VERBS.say!.begin; VERBS.say!.begin = (w, p, s) => {
  const got = say(w, p, s), text = (s.text ?? '').trim(); if (typeof got === 'string' || text.length < 16 || p.being || p.visitor) return got; const mine = keepsakes(w, p); if (!mine.length) return got; const words = rare(text), own = sentences(text).filter((x) => !public_(w, x)).join(' '), quiet = rare(own), at = w.at(p), reach = s.manner === 'whisper' ? 2.6 : 8;
  const hits = mine.filter((m) => { const heard = secret(m) ? quiet : words, meets = (core: string): boolean => { const k = rare(core), n = shared(heard, k); return n >= 3 || n >= 2 && n >= k.size * 0.6 || /* So short that only the words themselves tell. */ k.size < 3 && core.length > 11 && bare_(secret(m) ? own : text).includes(bare_(core)); }; if (meets(m.kept!.core)) return true; const ru = /[а-яё]/i.test(text) && w.language.natural(p.tongue) === 'ru' ? versionOf(m.kept!.core) : undefined; return !!ru && meets(ru); }).slice(0, 2); if (!hits.length) return got; const first = wordsIn(w, p, text, w.person(p.handles[s.target ?? ''] ?? s.target));
  for (const q of w.humans()) { if (q.id === p.id || q.visitor || !w.conscious(q) || w.age(q) < 4 || dist2(w.at(q), at) > reach || (q.fluency[first] ?? 0) < 0.6) continue;
    for (const m of hits) { const k = m.kept!; if (learn(w, q, { of: k.of, key: k.key, core: text.slice(0, 380), from: p.id, hops: k.hops + 1, ...(k.part ? { part: true } : {}), ...(k.office ? { office: k.office } : {}) }, '"' + text.slice(0, 380) + '" ' + cap(nameIn(w, q, p)) + (s.manner === 'whisper' ? ' whispered it ' : ' said it ') + placeName(w, at) + '.', { certainty: 0.8, salience: secret(m) ? 0.8 : 0.55, cues: [nameIn(w, q, p)] }) && secret(m)) { const g = circle(w, k.of), inside = g ? !!memberOf(g, q.id) : wards(w, k).includes(q); w.store.emit({ kind: inside ? 'lore.told' : 'lore.leaked', filter: 'knowledge', text: q.name + (inside ? ' heard' : ', who does not belong, heard') + ' from ' + p.name + ' what ' + ownerName(w, k) + ' keeps: "' + text.slice(0, 200) + '"', people: [p.id, q.id], pos: at, site: p.island }); } } }
  return got;
};

// ------------------------------------------------------------ what lies beyond the water
/** Something seen brings back words that fit it, if somebody has such words. */
function fits(w: World, p: Person, text: string, but: string): string {
  const mine = rare(text); let best = '', top = 1; for (const m of w.store.recall.get(p.id) ?? []) { if (m.kept?.key === but || m.kept?.key.endsWith(':' + p.id) || !m.kept && m.source !== 'read') continue; for (const s of sentences(m.kept?.core ?? /"([^"]+)"/.exec(m.text)?.[1] ?? '')) { const own = rare(s), n = shared(mine, own); if (n > top && (n > 3 || n >= own.size * 0.45) && s.length < 220) { top = n; best = s; } } } return best ? ' It brought back the words: "' + best + '"' : '';
}
/** What somebody saw themselves: a memory of their own, and a tale about them for whoever hears it from them. */
function witness(w: World, p: Person, key: string, mine: string, tale: string, cues: string[]): boolean { return learn(w, p, { of: TALE, key, core: tale, hops: 0 }, mine + fits(w, p, mine, key), { source: 'lived', certainty: 0.97, salience: 0.86, cues }); }
const OLD = (s: Structure): boolean => s.kind !== 'grave' && s.wear > 0.5 && /ruin|archive|tower/.test(s.kind);
const a_ = (name: string): string => name.replace(/^the /, 'a ').replace(/^a (?=[aeiou])/, 'an ');
const toward = (w: World, from: Id, s: { x: number; z: number }): string => { const o = site(w, from); return o ? pointOf(bearingOf(s.x - o.x, s.z - o.z)) : 'distance'; };
/** Where somebody on a strange land came from: their home, or the nearest village once they live out there. */
const origin = (w: World, p: Person, s: { id: Id; x: number; z: number }): Id => { const h = homeSite(w, p); return h !== s.id ? h : w.store.meta.sites.filter((x) => x.id !== s.id && !wild(w, x.id)).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))[0]?.id ?? h; };
/** Every few hours: what those who are out on an empty land have before their eyes stays with them. */
export function abroad(w: World): void {
  for (const p of w.humans()) {
    if (p.visitor || !w.conscious(p) || w.age(p) < 6 || !wild(w, p.island)) continue; const s = site(w, p.island), at = w.at(p); if (!s) continue;
    const old = [...w.store.t.structure.values()].filter((x) => x.island === s.id && OLD(x) && (dist2(x.pos, at) < 16 || w.canSee(p, [x.pos[0], x.pos[1] + 1.5, x.pos[2]], 70))), marks = [...w.around(at, 14)].filter((t) => t.inscription && !t.inside && !t.held && w.canSee(p, t.pos, 14)), who = w.living().filter((q) => (q.being?.kind === 'warden' || q.being?.kind === 'creature') && w.canSee(p, w.at(q), 40)); if (old.length < 2 && !who.length) continue;
    const names = [...new Set([...old.map((x) => a_(x.name)), ...marks.map((t) => t.name + ' marked with ' + t.inscription), ...who.map((q) => w.looks(q))])], key = 'seen:' + s.id + ':' + p.id, had = keepsakes(w, p).find((m) => m.kept!.key === key), way = toward(w, origin(w, p, s), s), mine = 'On ' + s.label + ', over the water to the ' + way + ', I saw ' + list(names) + '.', tale = fullName(p) + ' went over the water to the ' + way + ' and saw ' + list(names) + '.';
    if (!had) { if (witness(w, p, key, mine, tale, [s.label, 'ruins', 'sea'])) w.store.emit({ kind: 'land.seen', filter: 'places', text: p.name + ' saw ' + list(names) + ' on ' + s.label, people: [p.id], pos: at, site: s.id }); }
    else if (names.some((n) => !had.text.includes(n)) && w.now - had.t < 8 * DAY) { const all = [...new Set([...names, ...(/ saw (.+?)\.$/.exec(had.kept!.core)?.[1] ?? '').split(/, | and (?=an? )/).filter((x) => x.length > 3)])]; had.kept!.core = tale.replace(list(names), list(all)); had.text = mine.replace(list(names), list(all)) + fits(w, p, list(all), key); w.store.touch('memory', had.id); }
  }
}
/** Whether open water lets an eye on the shore reach so far. */
function overWater(w: World, from: Vec3, to: Vec3): boolean {
  const d = dist2(from, to), eye = from[1] + 1.6; for (let s = 12; s < d - 25; s += 12) { const f = s / d; if (w.terrain.height(from[0] + (to[0] - from[0]) * f, from[2] + (to[2] - from[2]) * f) > eye + (to[1] - eye) * f) return false; } return true;
}
/** Standing where the ground runs down to the water on that side, and not among the houses. */
const seaside = (w: World, at: Vec3, to: Vec3): boolean => { const d = dist2(at, to); for (let s = 5; s <= 60; s += 5) if (w.terrain.height(at[0] + ((to[0] - at[0]) * s) / d, at[2] + ((to[2] - at[2]) * s) / d) < 0) return true; return false; };
/** A light on an empty land carries far over the water at night, further than anything else does. Villages lie too far from one another and have their trees before them. */
export function glimpse(w: World, land: Id, pos: Vec3, flash: boolean): void {
  if (w.weather.daylight(w.now) > 0.25) return; const s = site(w, land); if (!s) return; const tall = [...w.store.t.structure.values()].filter((x) => x.island === land && x.h >= 5 && dist2(x.pos, pos) < (flash ? 55 : 110))[0]; if (flash && !tall) return;
  for (const p of w.humans()) {
    if (p.visitor || p.inside || !w.conscious(p) || w.age(p) < 5 || p.island === land) continue; const at = w.at(p), d = dist2(at, pos), key = 'light:' + land + ':' + p.id; if (chance(p.id, land, Math.floor(w.now / (6 * HOUR)), 'looks up') > (flash ? 0.2 : 0.22) || d < 130 || d > 900 || (p.seen[key] ?? -1e12) > w.now - 2 * DAY || !flash && w.weather.at(w.now, at[0], at[2]).rain > 0.3) continue; const goal: Vec3 = tall && flash ? [tall.pos[0], tall.pos[1] + tall.h, tall.pos[2]] : [pos[0], pos[1] + 1.5, pos[2]]; if (!overWater(w, at, goal) || !seaside(w, at, goal)) continue;
    p.seen[key] = w.now; const way = pointOf(bearingOf(goal[0] - at[0], goal[2] - at[2])), what = flash ? 'something tall and dark standing far out on the water to the ' + way + ', for the length of a flash of lightning' : 'a small light far out over the water to the ' + way; w.tell(p, 'You see ' + what + '.'); w.interrupt(p, 'something_unfamiliar');
    if (witness(w, p, key, 'One night I saw ' + what + '.', fullName(p) + ' saw ' + what + ' one night.', ['night', 'light', 'sea'])) w.store.emit({ kind: 'light.seen', filter: 'places', text: p.name + ' saw ' + what, people: [p.id], pos: at, site: p.island });
  }
}
/** Every ten minutes of the night: whatever burns in the open on a land without people. */
export function beacons(w: World): void {
  if (w.weather.daylight(w.now) > 0.25) return; const at = new Map<Id, Vec3>(); for (const x of w.store.near.glow) { const t = w.thing(x), a = t && !t.device && ((t.state?.burning ?? 0) > 0 || (t.state?.lit ?? 0) > 0) ? w.posOfThing(t) : undefined, s = a && w.space.islandOf(a[0], a[2]); if (a && s && !at.has(s) && !w.space.sheltered(a[0], a[2])) at.set(s, a); }
  for (const c of w.store.t.cell.values()) if (c.fire > 0.25) { const s = w.space.islandOf(c.x, c.z); if (s && !at.has(s)) at.set(s, [c.x, w.terrain.height(c.x, c.z), c.z]); } for (const [s, a] of at) if (wild(w, s)) glimpse(w, s, a, false);
}
const adrift = (t: Thing): boolean => t.special?.kind === 'adrift' && !t.gone;
/** A spot at the high-water line of a land, on the side that looks towards a point. */
function strandOf(w: World, s: { id: Id; x: number; z: number; radius: number }, to: { x: number; z: number }, turn_: number): [number, number] | undefined {
  const b = Math.atan2(to.z - s.z, to.x - s.x) + turn_; for (let i = 0; i < 24; i++) { const a = b + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.13; for (let r = s.radius * 1.7; r > 8; r -= 1.5) { const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r, h = w.terrain.height(x, z); if (h > 0.45) { if (h < 1.5 && w.space.footing(x, z) % 2 === 1 && w.space.islandOf(x, z) === s.id) return [x, z]; break; } } } return undefined;
}
/** One more old piece lies loose at the edge of a land, with one of the marks that are found there. */
function comeLoose(w: World, l: { id: Id; x: number; z: number; radius: number }, i: number): void {
  const marks = [...new Set([...w.store.t.thing.values()].filter((t) => !t.gone && t.inscription && t.special?.kind !== 'adrift' && w.space.islandOf(w.posOfThing(t)[0], w.posOfThing(t)[2]) === l.id).map((t) => t.inscription!))], [model, name] = COLD[i % COLD.length]!, at = marks.length ? strandOf(w, l, { x: l.x + Math.cos(i * 1.05), z: l.z + Math.sin(i * 1.05) }, 0) : undefined;
  if (at) spawn(w, model, [at[0], w.space.ground(...at) + 0.08, at[1]], { name, material: 'driftwood', mass: 0.4, fixed: false, wear: 0.4, inscription: marks[i % marks.length]!, special: { kind: 'adrift', data: { from: l.id } } });
}
/** When a storm comes up, the sea may take one of the few old things from the edge of an empty land and leave it on another shore. */
export function washed(w: World): void {
  const loose = [...w.store.t.thing.values()].filter((t) => adrift(t) && !t.held && !t.inside && t.special!.data.from === w.space.islandOf(t.pos[0], t.pos[2])); if (!loose.length || chance(w.seed, Math.floor(w.now / HOUR), 'washed') > 0.02) return; const t = loose[Math.floor(chance(w.seed, w.now, 'which') * loose.length)]!, from = site(w, t.special!.data.from as Id)!;
  const to = w.store.meta.sites.filter((s) => s.id !== from.id && w.humans().some((q) => homeSite(w, q) === s.id)).sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) * (0.6 + chance(w.now, a.id)) - Math.hypot(b.x - from.x, b.z - from.z) * (0.6 + chance(w.now, b.id)))[0], l = to && strandOf(w, to, from, (chance(w.now, 'side') - 0.5) * 0.9); if (!l) return;
  w.place(t, [l[0], w.space.ground(...l) + 0.08, l[1]]); t.wet = 1; w.touchThing(t); w.store.emit({ kind: 'sea.brought', filter: 'places', text: 'The sea left ' + t.name + ' on the shore of ' + to.label, things: [t.id], pos: t.pos, site: to.id });
  // What the weather takes from old walls ends at the water in its turn. Not for ever more of it than people pick up.
  if (loose.length < 5 && [...w.store.t.thing.values()].filter((x) => adrift(x) && !x.owner).length < 12) comeLoose(w, from, hash(w.now, 'loose'));
}

// ------------------------------------------------------------ occupations
const tried = (r: Routine, k: string): number => { const d = (r.data ??= {}); return (d[k] = ((d[k] as number | undefined) ?? 0) + 1); };
const everRead = (w: World, p: Person, t: Thing): boolean => { const e = t.text && w.store.t.edition.get(t.text.edition); return !!e && !!w.store.t.work.get(e.work)?.readers.some((x) => x.id === p.id && x.edition === e.id && !x.at); };
const vacant = new WeakMap<World, { t: number; list: Structure[] }>();
/** Houses where nobody lives any more. */
function emptyHouses(w: World): Structure[] {
  const c = vacant.get(w); if (c && w.now - c.t < 6 * HOUR && w.now >= c.t) return c.list; const lived = new Set(w.humans().map((p) => p.home)), list = [...w.store.t.structure.values()].filter((s) => s.kind === 'house' && !lived.has(s.id)); vacant.set(w, { t: w.now, list }); return list;
}
/** Lids that nobody has locked, at home or in an empty house not far off, with writing beneath that this person has never read. */
function oldThings(w: World, p: Person): { box: Thing; t: Thing; far: boolean } | undefined {
  const home = w.store.t.structure.get(p.home ?? ''), at = w.at(p); for (const st of [...(home && home.island === p.island ? [home] : []), ...emptyHouses(w).filter((s) => s.island === p.island && dist2(s.pos, at) < 90)]) for (const box of w.around(st.pos, Math.hypot(st.w, st.d) / 2 + 0.3)) { if (!['chest', 'box', 'cabinet', 'drawer', 'crate'].includes(box.model) || box.lock?.locked || box.held || w.space.insideOf(box.pos[0], box.pos[2])?.id !== st.id) continue; const t = w.contents(box).find((x) => x.text && !everRead(w, p, x) && !(x.owner && x.owner !== p.id && w.person(x.owner)?.alive)); if (t) return { box, t, far: st !== home }; } return undefined;
}
/** A lid this person watches over, with something beneath it that they have never read, and a key they can lay hands on. */
function closedTo(w: World, p: Person): { v: Vault; t: Thing; key: Thing } | undefined {
  const mine = keepsakes(w, p).filter(secret); if (!mine.length) return undefined; for (const v of vaults(w)) { if (w.space.islandOf(v.box.pos[0], v.box.pos[2]) !== p.island) continue; const g = circle(w, v.of), k = mine.find((m) => m.kept!.of === v.of); if (!k || (g ? !memberOf(g, p.id) : !wards(w, k.kept!).includes(p))) continue; const t = v.texts.find((x) => x.inside === v.box.id && !everRead(w, p, x)), key = keyTo(w, v.key); if (t && key && (key.held ? key.held.person === p.id : w.space.islandOf(w.posOfThing(key)[0], w.posOfThing(key)[2]) === p.island && gettable(w, key))) return { v, t, key }; } return undefined;
}
const cat = (w: World, p: Person): Person | undefined => { const at = w.at(p); return w.living().filter((q) => q.being?.kind === 'cat' && dist2(w.at(q), at) < 45 && q.island === p.island).sort((a, b) => dist2(w.at(a), at) - dist2(w.at(b), at))[0]; };
/** Old walls on an empty land that somebody has not looked into yet and can get into just now. */
const hollow = (w: World, p: Person): Structure | undefined => { if (!wild(w, p.island)) return undefined; const at = w.at(p); return [...w.store.t.structure.values()].filter((s) => s.island === p.island && OLD(s) && s.doors.length && !p.seen['in:' + s.id] && dist2(s.pos, at) < 90).sort((a, b) => dist2(a.pos, at) - dist2(b.pos, at)).find((s) => !!w.space.route(at, { x: s.pos[0], z: s.pos[2] }, 1.2)); };
const flotsam = (w: World, p: Person): Thing | undefined => { const at = w.at(p); let best: Thing | undefined; for (const t of w.around(at, 220)) if (adrift(t) && !t.held && !t.inside && !t.owner && w.space.islandOf(t.pos[0], t.pos[2]) === p.island && (!best || dist2(t.pos, at) < dist2(best.pos, at))) best = t; return best; };
const beach = (w: World, p: Person): [number, number] | undefined => { const s = site(w, p.island); return s && strandOf(w, s, { x: s.x + Math.cos(chance(p.id, w.now) * 6.283), z: s.z + Math.sin(chance(p.id, w.now) * 6.283) }, 0); };
const awake = (c: Ctx): boolean => c.h > 6.5 && c.h < 22.4;

export const LORE: Occupation[] = [
  { name: 'speaking in private', means: 'speak with somebody alone about what only a few know', as: 'speaking quietly with somebody', minutes: 40, listed: true,
    pull: (w, p, c) => (c.age >= 18 && awake(c) && !p.lease && keepsakes(w, p).some(secret) ? unlearned(w, p).some((x) => w.conscious(x.q)) ? 1.3 + (c.age > 60 ? 0.8 : 0) : w.speed > 1 && slips(w, p) ? 1 : 0 : 0),
    lay(w, p, _c, r) {
      const d = (r.data ??= {}); if (d.spoke) return tried(r, 'rest') > 2 || !w.person(d.with as Id)?.alive ? null : [wait(w, p, 2, 6, 'listen', 'speaking quietly with somebody', { with: d.with as Id, gain: { tie: 0.02 } })];
      const all = unlearned(w, p).filter((x) => w.conscious(x.q)), x = all.find((y) => y.q.id === d.with) ?? all.sort((a, b) => tieOf(p, b.q).warmth - tieOf(p, a.q).warmth + a.m.t / w.year / 1e3 - b.m.t / w.year / 1e3)[0] ?? (w.speed > 1 ? slips(w, p) : undefined); if (!x) return null; d.with = x.q.id;
      if (!near(w, p, w.at(x.q), 2)) return tried(r, 'way') > 4 ? null : [go(id(x.q.id))];
      if (w.humans().some((q) => q.id !== p.id && q.id !== x.q.id && w.age(q) >= 12 && w.conscious(q) && dist2(w.at(q), w.at(p)) < 7 && w.canSee(p, w.at(q), 7))) return tried(r, 'wait') > 5 ? null : [wait(w, p, 2, 6, 'look_around', 'standing about', { with: x.q.id })];
      d.spoke = 1; if (w.speed <= 1) { w.tell(p, 'You and ' + w.nameFor(p, x.q) + ' are alone. ' + (circle(w, x.m.kept!.of) ? 'You both belong to ' + ownerName(w, x.m.kept!) + '. ' : '') + 'You have never told them: "' + x.m.kept!.core + '"'); w.need(p); return [wait(w, p, 1, 3, 'listen', 'speaking quietly with somebody', { with: x.q.id })]; }
      handOn(w, p, x.q, x.m); r.last['!speaking in private'] = w.now + (c60(w, p) ? 1 : 2) * DAY; return [wait(w, p, 3, 9, 'talk', 'speaking quietly with somebody', { with: x.q.id, gain: { tie: 0.04 } })];
    } },
  { name: 'writing it down', means: 'write down what nobody else knows any more', as: 'writing', minutes: 40,
    pull(w, p, c) { if (w.speed <= 1 || !knows(p, 'letters') || c.age < 52 && p.body.vitality > 50 || !awake(c)) return 0; const mine = keepsakes(w, p).filter(secret); return mine.some((m) => !w.humans().some((q) => q.id !== p.id && has(w, q, m.kept!.key))) ? 0.35 * (trait(p, /private|routine|careful/) ? 1.6 : 1) : 0; },
    lay(w, p, _c, r) {
      const d = (r.data ??= {}), at = w.at(p); if (d.wrote) { const t = w.held(p).find((x) => x.text && w.store.t.edition.get(x.text.edition)?.authorId === p.id), st = w.store.t.structure.get(p.home ?? ''); if (!t || !st || tried(r, 'away') > 1) return null; const box = [...w.around(st.pos, Math.hypot(st.w, st.d) / 2 + 0.3)].find((x) => ['chest', 'box', 'cabinet'].includes(x.model) && !x.lock?.locked && !x.held && w.contents(x).length < (x.holds ?? 0)); return box ? [go(id(box.id)), { verb: 'open', target: id(box.id) }, { verb: 'put', target: id(t.id), other: id(box.id), manner: 'in' }, { verb: 'close', target: id(box.id) }] : null; }
      const mine = keepsakes(w, p).filter((m) => secret(m) && !w.humans().some((q) => q.id !== p.id && has(w, q, m.kept!.key))).slice(0, 4); let sheet: Thing | undefined; for (const t of w.around(at, 130)) if (t.model === 'sheet' && !t.text && (t.portions ?? 0) > 0 && !t.held && gettable(w, t) && (!sheet || dist2(w.posOfThing(t), at) < dist2(w.posOfThing(sheet), at))) sheet = t; if (!mine.length || !sheet) return null; d.wrote = 1; r.last['!writing it down'] = w.now + 4 * w.year;
      const from = w.person(mine[0]!.kept!.from); w.store.emit({ kind: 'lore.written', filter: 'knowledge', text: p.name + ' wrote down what ' + ownerName(w, mine[0]!.kept!) + ' keeps', people: [p.id], pos: at, site: p.island }); return [go(id(sheet.id)), { verb: 'write', text: mine.map((m) => m.kept!.core).join(' ') + (from ? ' I have this from ' + from.name + '.' : ''), label: 'For whoever comes after me' }];
    } },
  { name: 'opening what is locked', means: 'open a lock you watch over and see what lies beneath', as: 'opening something', minutes: 30, listed: true,
    pull: (w, p, c) => (c.age >= 18 && awake(c) && closedTo(w, p) ? 0.7 * (trait(p, /curious|restless/) ? 2 : trait(p, /routine|timid/) ? 0.5 : 1) : 0),
    lay(w, p, _c, r) {
      const d = (r.data ??= {}), room = w.store.t.structure.get((d.room as Id | undefined) ?? ''); if (d.opened) { const box = w.thing(d.opened as Id); if (box?.lock && !box.lock.locked && tried(r, 'lid') < 3) return [{ verb: 'close', target: id(box.id) }, { verb: 'lock', target: id(box.id) }]; return room && room.doors.some((x) => !x.locked) && tried(r, 'shut') < 3 ? [go(spot(doorstep(w, room)[0], doorstep(w, room)[2])), { verb: 'lock', target: id(room.id) }] : null; }
      const x = closedTo(w, p); if (!x) return null; if (x.key.held?.person !== p.id) return tried(r, 'key') > 2 ? null : [{ verb: 'take', target: id(x.key.id) }];
      // Some rooms have the same lock as the lid that stands in them.
      const st = w.space.insideOf(x.v.box.pos[0], x.v.box.pos[2]); if (st?.keyed === x.key.keyOf && st && p.inside !== st.id && st.doors.some((y) => y.locked)) { if (tried(r, 'door') > 2) return null; d.room = st.id; return [go(spot(doorstep(w, st)[0], doorstep(w, st)[2])), { verb: 'unlock', target: id(st.id) }]; }
      d.opened = x.v.box.id; const b = id(x.v.box.id); return [go(b), { verb: 'unlock', target: b }, { verb: 'open', target: b }, { verb: 'read', target: id(x.t.id) }, { verb: 'close', target: b }, { verb: 'lock', target: b }];
    } },
  { name: 'looking through old things', means: 'look through an old chest for what others have left in it', as: 'looking through old things', minutes: 30, listed: true,
    pull: (w, p, c) => (c.age >= 8 && awake(c) ? (((x) => (x ? (x.far ? 0.12 : 0.3) : 0))(oldThings(w, p))) * (trait(p, /curious|bored|restless/) ? 2 : 1) * (c.rain > 0.3 ? 2 : 1) : 0),
    lay(w, p, _c, r) { const d = (r.data ??= {}); if (d.box) return null; const x = oldThings(w, p); if (!x) return null; d.box = x.box.id; return [go(id(x.box.id)), { verb: 'open', target: id(x.box.id) }, { verb: 'read', target: id(x.t.id) }, { verb: 'close', target: id(x.box.id) }]; } },
  { name: 'telling a story', means: 'tell a story you know to those who sit with you', as: 'telling a story', minutes: 25, listed: true,
    pull(w, p, c) { if (c.age < 13 || c.h < 16 || c.h > 22.4 && c.h < 23 || c.h >= 23 || w.now - (p.routine?.last['telling a story'] ?? -1e12) < (p.trade === 'storyteller' ? 1 : 3) * DAY || !tales(w, p).length) return 0; const all = listeners(w, p); if (!all.length || all.some((q) => q.routine?.name === 'telling a story') || !fresh(w, p, all)) return 0; return 0.8 * (p.trade === 'storyteller' ? 5 : p.trade === 'teacher' || p.trade === 'priest' ? 2 : 1) * (c.age > 58 ? 1.8 : 1) * (all.some((q) => w.age(q) < 13 && (q.caregivers.includes(p.id) || q.parents.includes(p.id))) ? 2 : 1) * (trait(p, /talkative|laugh/) ? 1.5 : trait(p, /private|slow to trust/) ? 0.4 : 1); },
    lay(w, p, _c, r) { const d = (r.data ??= {}); if (d.told) return tried(r, 'rest') > 2 ? null : [wait(w, p, 1, 4, 'look_around', 'sitting with the others', { settled: true })]; const x = fresh(w, p, listeners(w, p)); if (!x) return null; d.told = 1; if (w.speed <= 1) { w.tell(p, (x.to.length > 1 ? x.to.length + ' people' : cap(w.nameFor(p, x.to[0]!))) + ' near you ' + (x.to.length > 1 ? 'have' : 'has') + ' never heard this one: "' + x.m.kept!.core + '"'); w.need(p); return [wait(w, p, 0.5, 1.5, 'look_around', 'sitting with the others', { settled: true })]; } const said = tellTale(w, p, x.m, x.to); return [...(w.speed <= 60 ? [{ verb: 'say', text: said } as Habit] : []), wait(w, p, 3, 8, 'talk', 'telling a story', { settled: true, with: x.to[0]!.id, gain: { tie: 0.02, stress: -2 } })]; } },
  { name: 'walking the tide line', means: 'walk along the edge of the water and see what the sea has left', as: 'walking along the edge of the water', minutes: 35, listed: true,
    pull: (w, p, c) => (c.age >= 6 && c.h > 6.5 && c.h < 19 && c.light > 0.25 && c.rain < 0.3 && !tripOf(p) ? 0.16 * (c.age < 14 || p.trade === 'fisher' ? 2 : 1) * (trait(p, /curious|restless|bored/) ? 1.8 : 1) : 0),
    lay(w, p, _c, r) {
      const d = (r.data ??= {}), t = flotsam(w, p); if (t && w.canSee(p, t.pos, 40) && !d.found) { if (!near(w, p, t.pos, 1.9)) return tried(r, 'way') > 3 ? null : [go(id(t.id))]; d.found = 1; t.owner = p.id; w.touchThing(t); const mark = t.inscription ? ' On it is ' + t.inscription + '.' : '';
        if (witness(w, p, 'found:' + t.id, 'I found ' + t.name + ' at the edge of the water.' + mark, fullName(p) + ' found ' + t.name + ' at the edge of the water.' + mark, ['sea', 'shore', 'mark'])) w.store.emit({ kind: 'thing.found', filter: 'knowledge', text: p.name + ' found ' + t.name + ' on the shore', people: [p.id], things: [t.id], pos: t.pos, site: p.island }); ((d.took ??= []) as Id[]).push(t.id); return [{ verb: 'look', target: id(t.id) }, { verb: 'take', target: id(t.id) }]; }
      if (tried(r, 'steps') > 3) return null; const s = beach(w, p); return s ? [go(spot(...s)), wait(w, p, 1, 4, 'look_around', 'looking along the shore', { gain: { stress: -3 } })] : null;
    } },
  { name: 'following the cat', means: 'go after the cat and see where it goes', as: 'following a cat', minutes: 25, listed: true,
    pull: (w, p, c) => (c.age >= 4 && c.age < 13 && c.h > 7 && c.h < 20 && c.rain < 0.3 && cat(w, p) ? 0.7 * (trait(p, /curious|gentle/) ? 1.8 : 1) : 0),
    lay(w, p, _c, r) { const q = w.person(r.data?.cat as Id | undefined) ?? cat(w, p); if (!q?.alive || q.island !== p.island || tried(r, 'steps') > 5) return null; r.data!.cat = q.id; const at = w.at(p), t = [...w.around(at, 3.5)].find((x) => x.inscription && !x.held && !p.seen['mark:' + x.id] && (!x.inside || !!w.thing(x.inside)?.open)); if (t) { p.seen['mark:' + t.id] = w.now; witness(w, p, 'mark:' + t.id + ':' + p.id, 'I went after the cat, and there was ' + t.name + ' marked with ' + t.inscription + '.', fullName(p) + ' went after a cat and came upon ' + t.name + ' marked with ' + t.inscription + '.', ['cat', 'mark']); } return [...(near(w, p, w.at(q), 2) ? [] : [go(id(q.id))]), wait(w, p, 0.4, 1.6, 'look_around', 'following a cat', { with: q.id, gain: { stress: -2 } })]; } },
  { name: 'looking into old walls', means: 'go in between the old walls and look round', as: 'looking round between old walls', minutes: 45, listed: true,
    pull: (w, p, c) => (c.age >= 13 && c.light > 0.2 && hollow(w, p) ? 1.6 * (trait(p, /curious|fearless|restless|bored/) ? 1.6 : trait(p, /timid|devout/) ? 0.4 : 1) : 0),
    lay(w, p, _c, r) {
      const d = (r.data ??= {}), s = w.store.t.structure.get((d.into as Id | undefined) ?? '') ?? hollow(w, p); if (!s) return null; if (!d.into) { d.into = s.id; return [go(spot(s.pos[0], s.pos[2])), wait(w, p, 1, 3, 'look_around', 'looking round between old walls')]; } if (d.looked) return null; d.looked = 1; p.seen['in:' + s.id] = w.now; w.touch(p);
      const at = w.at(p); if (dist2(at, s.pos) > Math.max(s.w, s.d)) return null; const all = [...w.around(s.pos, Math.max(s.w, s.d) / 2)].filter((t) => !t.held && !t.inside && t.model !== 'boulder' && w.canSee(p, w.posOfThing(t), 12)).slice(0, 7), text = all.find((t) => t.text && !everRead(w, p, t)), who = w.living().filter((q) => (q.being?.kind === 'warden' || q.being?.kind === 'creature') && w.canSee(p, w.at(q), 25)), names = [...new Set([...all.map((t) => t.name + (t.inscription ? ' marked with ' + t.inscription : '')), ...who.map((q) => w.looks(q))])]; if (!names.length) return null;
      const way = toward(w, origin(w, p, site(w, p.island)!), site(w, p.island)!), inside = s.name; if (witness(w, p, 'in:' + s.id + ':' + p.id, 'I went into ' + inside + '. There I saw ' + list(names) + '.', fullName(p) + ' went into ' + a_(inside) + ' on the land in the ' + way + ' and saw ' + list(names) + '.', [site(w, p.island)!.label, 'ruins'])) w.store.emit({ kind: 'land.entered', filter: 'places', text: p.name + ' went into ' + inside + ' and saw ' + list(names), people: [p.id, ...who.map((q) => q.id)], things: all.map((t) => t.id), pos: at, site: p.island });
      return [...(text ? [go(id(text.id)), { verb: 'read', target: id(text.id) } as Habit] : []), wait(w, p, 2, 5, 'look_around', 'looking round between old walls')];
    } },
];
const c60 = (w: World, p: Person): boolean => w.age(p) > 60;

// ------------------------------------------------------------ once for every world
/** Which of a member's memories belong to their closed circle: those that bear its name, and those that speak of what its own writings speak of. */
function belongs(w: World, g: Group, m: Memory): boolean {
  if (m.kept || m.kind === 'skill' || m.source === 'read' || m.salience < 0.55 || /^I (?:am|belong)| (?:said|asked)(?: (?:to )?[^:"]{1,60})?: "/.test(m.text)) return false; const name = new Set(g.name.toLowerCase().split(/[^\p{L}]+/u).filter((x) => x.length > 3 && !COMMON.has(x))), words = new Set([...w.store.t.edition.values()].filter((e) => w.store.t.work.get(e.work)?.by === g.name).flatMap((e) => textsOf(w, e).toLowerCase().split(/[^\p{L}]+/u)).filter((x) => x.length > 3)); let n = 0; for (const c of m.cues) { if (name.has(c)) return true; if (words.has(c)) n++; } return n > 1;
}
const COLD: [ThingModel, string][] = [['tally', 'a flat piece of salt-grey wood'], ['bowl', 'a salt-grey wooden bowl'], ['plaque', 'a small sea-bleached board'], ['tally', 'a split piece of worked wood'], ['plaque', 'the bleached lid of a wooden box'], ['bowl', 'a cracked wooden bowl']];
/** A page in somebody's hand, laid away. */
function leave(w: World, p: Person, what: Memory[], box: Thing, t: number): void {
  const work = newId('wk'), ed = newId('ed'), say_ = (x: string): string => putInto(w, p.tongue, x); w.store.put('work', { id: work, title: say_('For whoever comes after me'), kind: 'writing', madeT: t, by: p.name, island: homeSite(w, p), readers: [] }); w.store.put('edition', { id: ed, work, label: 'first writing', author: p.name, authorId: p.id, t, official: false, lang: p.tongue, surface: say_(what.map((m) => m.kept!.core).join(' ')) });
  const sheet = spawn(w, 'sheet', [...box.pos], { name: 'a folded page, yellow at the edges', madeBy: p.id }); delete sheet.portions; sheet.text = { edition: ed }; sheet.owner = p.id; w.store_(sheet, box); box.open = false; w.touchThing(box);
}
/** Worlds know who has what from whom from their first day. One that has lived without it gets it back along the line of those who really sat together, with what may have been lost on the way. */
export function awaken(w: World): void {
  const meta = w.store.meta; if (meta.lore) return; meta.lore = 1; const s = w.store, end = (p: Person): number => (p.alive ? w.now : p.diedT ?? w.now), lived = w.now > w.year, open = vaults(w);
  const line = (q: Person, k: Kept, from: Person, t: number): boolean => { const core = retold(k.core, care(w, from), from.id, q.id, k.key); return learn(w, q, { of: k.of, key: k.key, core, from: from.id, hops: k.hops + 1, ...(k.part ? { part: true } : {}), ...(k.office ? { office: k.office } : {}) }, '"' + core + '" ' + cap(nameIn(w, q, from)) + ' told me this, out of everybody’s hearing. It is what ' + ownerName(w, k) + ' keeps.', { t, certainty: 0.9 - 0.05 * Math.min(6, k.hops), salience: 0.82, cues: [nameIn(w, q, from), ownerName(w, k)] }); };
  // Those who sat together long enough told one another. Every year side by side leaves less untold.
  const pass = (from: Person, q: Person, since: number): void => { const over = (Math.min(end(from), end(q)) - since) / w.year; if (over <= 0) return; for (const m of keepsakes(w, from).filter(secret)) if (!has(w, q, m.kept!.key) && chance(w.seed, from.id, q.id, m.kept!.key, 'line') < 0.9 * (1 - Math.exp(-over / 3))) line(q, m.kept!, from, Math.round(since + over * w.year * (0.1 + 0.6 * chance(q.id, m.kept!.key, 'when')))); };
  for (const g of s.t.group.values()) {
    if (g.public) continue; const order = [...g.members].sort((a, b) => a.sinceT - b.sinceT).map((m) => ({ m, p: w.person(m.person)! })).filter((x) => !!x.p);
    for (const { p } of order) for (const m of s.recall.get(p.id) ?? []) if (belongs(w, g, m)) { m.kept = { of: g.id, key: m.id, core: m.text, hops: 0 }; s.touch('memory', m.id); looked.delete(p); }
    const first = order.filter((x) => keepsakes(w, x.p).some((m) => m.kept!.of === g.id)); for (const v of open) if (v.of === g.id) for (const { p, m } of first) learn(w, p, { of: g.id, key: 'box:' + v.box.id, core: lidLore(w, v), hops: 0 }, lidLore(w, v) + ' It is what ' + g.name + ' keeps.', { source: 'lived', t: Math.min(w.now, Math.max(m.sinceT, w.ripeAt(p, 18))), salience: 0.8, cues: [g.name, 'key'] });
    if (!lived) continue; for (const { m, p } of order) if (!first.some((x) => x.p === p)) for (const o of order) if (o.m.sinceT <= m.sinceT && o.p !== p) pass(o.p, p, m.sinceT);
    // Whoever grew old with something they had told nobody left a page of it, in the chest at home or else in the nearest one.
    const alone = (x: Person): Memory[] => keepsakes(w, x).filter((m) => secret(m) && !order.some((o) => o.p !== x && has(w, o.p, m.kept!.key))), old = order.filter((x) => !x.p.alive && w.age(x.p, end(x.p)) > 55 && alone(x.p).length).at(-1)?.p, home = old && s.t.structure.get(old.home ?? ''), box = old && [...s.t.thing.values()].filter((t) => !t.gone && t.model === 'chest' && !t.lock?.locked && !t.held && w.space.islandOf(t.pos[0], t.pos[2]) === homeSite(w, old)).sort((a, b) => dist2(a.pos, (home ?? old).pos) - dist2(b.pos, (home ?? old).pos))[0];
    if (old && box) leave(w, old, alone(old), box, old.diedT! - Math.round(0.5 * w.year));
  }
  // What lies under lock without a circle: whoever had the key, the head of the same house, and those who came after them.
  for (const v of open) { if (circle(w, v.of)) continue; const key = keyTo(w, v.key), who = w.person(key?.owner), g = [...s.t.group.values()].find((x) => x.public && x.members.some((m) => m.person === who?.id && m.office)), office = g?.members.find((m) => m.person === who?.id)?.office; if (!g || !who || !office) continue; const core = lidLore(w, v), k: Kept = { of: v.of, key: 'box:' + v.box.id, core, hops: 0, office }, head = g.members[0]!.office, line_ = g.members.filter((m) => m.office === office || m.office === head).sort((a, b) => a.sinceT - b.sinceT);
    line_.forEach((m, i) => { const p = w.person(m.person); if (!p) return; const from = i > 1 ? line_.slice(0, i).map((x) => w.person(x.person)!).filter((x) => has(w, x, k.key) && end(x) > m.sinceT).at(-1) : undefined; if (i < 2 || from) { if (from) line(p, keepsakes(w, from).find((x) => x.kept!.key === k.key)!.kept!, from, m.sinceT + Math.round(0.3 * w.year)); else learn(w, p, k, core, { source: 'lived', t: Math.min(w.now, Math.max(m.sinceT, w.ripeAt(p, 18))), salience: 0.8, cues: [g.name, 'key'] }); } }); }
  // Tales out of books, for those who remember reading them.
  const pages = [...s.t.edition.values()].flatMap((e) => { const k = s.t.work.get(e.work); return k && /tale|verse|song|scripture|legend/.test(k.kind) ? pagesOf(e).map((x, i, l) => ({ key: 'w:' + k.id + (l.length > 1 ? ':' + i : ''), text: w.language.read(e.lang, x) })) : []; });
  for (const p of s.t.person.values()) if (!p.being && !p.visitor) for (const m of s.recall.get(p.id) ?? []) { if (m.kept || m.source !== 'read') continue; const got = /"(.{24,})"?$/s.exec(m.text)?.[1]?.replace(/"$/, ''), x = got && pages.find((y) => y.text.startsWith(got.slice(0, 60))); if (x && !has(w, p, x.key)) { const whole = sentences(got).filter((y) => /[.!?]["”’]?$/.test(y)); m.kept = { of: TALE, key: x.key, core: whole.join(' ') || got, hops: 0 }; s.touch('memory', m.id); looked.delete(p); } }
  // Tales: what the first people were told about the world is what their children heard from them.
  const told = new Map<Id, Memory[]>(); for (const p of s.t.person.values()) { if (p.being || p.visitor) continue; for (const m of s.recall.get(p.id) ?? []) if (!m.kept && m.kind === 'belief' && (m.source === 'told' || m.source === 'upbringing') && m.salience >= 0.55 && m.text.length > 50 && !/^"|\b(?:I|me|my)\b/.test(m.text)) { m.kept = { of: TALE, key: 'm:' + hash(m.text).toString(36), core: m.text, hops: 0 }; s.touch('memory', m.id); looked.delete(p); } }
  if (lived) { const heard = (p: Person): Memory[] => { const old = told.get(p.id); if (old) return old; told.set(p.id, keepsakes(w, p).filter((m) => m.kept!.of === TALE)); if (w.age(p) < 5 && p.alive) return told.get(p.id)!; for (const x of [...new Set([...p.caregivers, ...p.parents])]) { const q = w.person(x); if (!q || q.being || q.bornT >= p.bornT || end(q) < w.ripeAt(p, 5)) continue; for (const m of heard(q)) { const k = m.kept!; if (has(w, p, k.key) || chance(w.seed, q.id, p.id, k.key, 'tale') > 0.6) continue; const core = retold(k.core, care(w, q), q.id, p.id, k.key); learn(w, p, { of: TALE, key: k.key, core, from: q.id, hops: k.hops + 1 }, '"' + core + '" ' + cap(nameIn(w, p, q)) + ' told it when I was small.', { t: Math.round(p.bornT + (4.5 + 4 * chance(p.id, k.key)) * w.year), certainty: 0.7, salience: 0.6, cues: [nameIn(w, p, q)] }); } } told.set(p.id, keepsakes(w, p).filter((m) => m.kept!.of === TALE)); return told.get(p.id)!; }; for (const p of w.humans()) if (!p.visitor) heard(p); }
  // A few old things lie at the edge of every land that people have left, with the marks that are found there.
  for (const l of meta.sites) { if (l.style !== 'ruin' || w.humans().some((q) => homeSite(w, q) === l.id)) continue; COLD.forEach((_, i) => comeLoose(w, l, i)); }
}
