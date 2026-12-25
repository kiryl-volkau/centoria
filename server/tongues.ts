// Languages grow with a life: what somebody hears at home and around them, and which of theirs they choose for whom.
import { DAY, type Id } from '../shared/units.ts';
import type { Person } from './state.ts';
import type { World } from './world.ts';
import { REAL_TONGUES } from '../minds/languages.ts';
import { scriptOf } from '../minds/language/natural.ts';
import { readingOf } from './verbs.ts';
import { spoken } from './russian.ts';
import { sound, spell } from '../client/src/ui/ru/sound.ts';
import { clamp } from './util.ts';

/** How much of the first language somebody has by age. Words come in the order in which they are common. */
export const speechAt = (years: number): number => (years < 1 ? 0.05 : clamp(0.08 + 0.92 * ((years - 1) / 10) ** 0.55, 0, 1));
/** Enough of a language to say what one means in it. */
const FLUENT = 0.7;
const shares = new WeakMap<World, { day: number; by: Map<Id, Map<string, number>> }>();
/** Which languages are spoken on a shore, as shares of the people who talk there. */
function spokenOn(w: World, site: Id): Map<string, number> {
  const day = Math.floor(w.now / DAY); let c = shares.get(w); if (!c || c.day !== day) shares.set(w, (c = { day, by: new Map() }));
  let out = c.by.get(site); if (out) return out; out = new Map(); let n = 0;
  for (const q of w.humans()) if (!q.visitor && q.island === site && w.age(q) >= 5) { n++; out.set(q.tongue, (out.get(q.tongue) ?? 0) + 1); }
  for (const [l, k] of out) out.set(l, k / n); c.by.set(site, out); return out;
}
/** How much of a language somebody has around them, 0 to 1. What is spoken at home counts most. */
function exposure(w: World, p: Person, home: Person[]): Map<string, number> {
  const out = new Map<string, number>(); for (const [l, k] of spokenOn(w, p.island)) out.set(l, clamp(k * 1.6, 0, 1));
  for (const q of home) out.set(q.tongue, 1); return out;
}
const household = (w: World, p: Person): Person[] => [...w.humans()].filter((q) => q.id !== p.id && !q.visitor && q.island === p.island && w.age(q) >= 5 && (p.caregivers.includes(q.id) || !!p.home && q.home === p.home));
/** What those spoke who first lived on a shore. */
function founded(w: World, site: Id): string { const n = new Map<string, number>(); for (const p of w.store.t.person.values()) if (!p.being && !p.visitor && !p.parents.length && (w.store.t.structure.get(p.home ?? '')?.island ?? p.island) === site) n.set(p.tongue, (n.get(p.tongue) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? w.store.meta.languages[0]!.id; }
/** What a village speaks, once its language is a real one. */
const spokenAt = (w: World, p: Person): string | undefined => w.store.meta.tongues?.of[w.store.t.structure.get(p.home ?? '')?.island ?? p.island];
/** Whoever knows the language of the place they live in as well as their own ends up thinking in it. The other one they keep. */
function settleIn(w: World, p: Person): void { const l = p.being || p.visitor ? undefined : spokenAt(w, p); if (l && l !== p.tongue && (p.fluency[l] ?? 0) >= 0.98) { p.tongue = l; w.touch(p); } }
/** One day of hearing people talk. A child takes in everything, a grown person who came from elsewhere needs a few years. */
export function listen(w: World, p: Person): void {
  if (p.being || p.visitor) return; const age = w.age(p); if (age < 0.5) return;
  for (const [l, x] of exposure(w, p, household(w, p))) {
    const have = p.fluency[l] ?? 0; if (have >= 1 || x < 0.05) continue; const now = age < 14 ? have + Math.max(0, speechAt(age) - have) * 0.5 * x : have + 0.1 * x * (1.02 - have);
    if (now > have) { p.fluency[l] = clamp(now, 0, 1); w.touch(p); }
  }
  // The language a small child ends up thinking in is the one it knows best, not the one its mother was born with.
  if (age < 10) { const best = Object.entries(p.fluency).filter(([l]) => l !== 'visitor').sort((a, b) => b[1] - a[1])[0]; if (best && best[1] > (p.fluency[p.tongue] ?? 0) + 0.1) { p.tongue = best[0]; w.touch(p); } }
  settleIn(w, p);
}
/** People born before children learned by living among others have hardly any language. They get what their years would have given them. */
export function catchUp(w: World, p: Person): void {
  const should = speechAt(w.age(p)); if (p.being || p.visitor || !p.tongue || (p.fluency[p.tongue] ?? 0) >= should - 0.05) return;
  p.fluency[p.tongue] = should; const site = w.store.t.structure.get(p.home ?? '')?.island ?? p.island;
  for (const l of new Set([...p.parents.map((id) => w.person(id)?.tongue), ...[...spokenOn(w, site)].filter(([, k]) => k > 0.3).map(([x]) => x)])) if (l) p.fluency[l] = Math.max(p.fluency[l] ?? 0, should);
  // Words they once caught without following them mean something to them now.
  const knows = Object.keys(p.fluency).filter((l) => l !== 'visitor' && p.fluency[l]! > 0.9);
  if (knows.length) for (const m of w.store.recall.get(p.id) ?? []) { const text = m.text.replace(/"([^"]+)"/g, (_, s: string) => '"' + knows.reduce((t, l) => w.language.read(l, t), s) + '"'); if (text !== m.text) { m.text = text; w.store.touch('memory', m.id); } }
  // What they meant to find out about words they could not follow has answered itself.
  if (should > 0.9) { p.glossary = []; if (p.aim && /\b(?:words?|language|meaning|notebook)\b/i.test(p.aim)) { p.aim = undefined; p.aimT = undefined; } }
  w.touch(p);
}
/** What somebody says or writes is in the language its words are in, if they know that one. Lines of the engine are English in the record and come out in whatever the person would use. */
export function wordsIn(w: World, p: Person, text: string, q?: Person): string {
  const own = tongueFor(p, q), n = w.language.natural(own); if (!n || w.language.natural(p.tongue) === undefined) return own; const script = scriptOf(text), l = script && w.language.tongueOf(script);
  return !l || l === own ? own : script === 'ru' || !p.routine?.auto && (p.fluency[l] ?? 0) >= FLUENT ? l : own;
}
/** A model now and then leaves a name in Latin letters inside its Russian. Nobody in the village would write it so. */
export function lettered(w: World, text: string): string {
  if (scriptOf(text) !== 'ru' || !/[A-Z]/.test(text)) return text;
  const names = new Set([...w.store.t.person.values()].filter((p) => p.named).map((p) => p.name).concat(w.store.meta.sites.map((s) => s.label)));
  return text.replace(/(?<![\w./@#-])[A-Z][a-z]+(?:-[a-z]+)*(?![\w/@-]|\.\w)/g, (x) => (names.has(x) || [...names].some((n) => n.startsWith(x + '-')) ? sound(x) : x));
}
const WORD = /[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*/gu, MIXED = { ru: /[a-z]{2}/i, en: /[а-яё]{2}/i };
/** For a while small children heard the words of their own tongue that they did not know yet as they would have heard a foreign one, and asked what those sounds meant. Once for every world: where the line that was said still stands in the record, word for word, they remember it as it was said. What they said themselves stays. */
function mendEars(w: World): void {
  const s = w.store, m = s.meta.tongues!; if (m.heard !== undefined) return; m.heard = w.now;
  const said = new Map<string, { t: number; as: string[]; like: string[] }[]>();
  for (const r of s.db.prepare('SELECT t, v FROM speech').all() as { t: number; v: string }[]) {
    const { surface, lang } = JSON.parse(r.v) as { surface: string; lang: string }; if (!w.language.natural(lang)) continue; const as = surface.match(WORD) ?? [], like = w.language.sounds(lang, surface, 0).match(WORD) ?? []; if (!as.length || as.length !== like.length) continue;
    for (const k of new Set([as[0]!, like[0]!])) { const l = said.get(lang + k); if (l) l.push({ t: r.t, as, like }); else said.set(lang + k, [{ t: r.t, as, like }]); }
  }
  for (const p of w.humans()) {
    const n = w.language.natural(p.tongue); if (p.visitor || !n || w.age(p) >= 14 && (p.fluency[p.tongue] ?? 0) >= 0.95) continue;
    for (const x of s.recall.get(p.id) ?? []) {
      if (!MIXED[n].test(x.text)) continue; const words = new Map<string, string>();
      const text = x.text.replace(/"([^"]*)"/g, (all, q: string) => {
        const got = q.match(WORD) ?? [], cut = /…$/.test(q); if (!got.length || !MIXED[n].test(q)) return all;
        const fits = (said.get(p.tongue + got[0]!) ?? []).filter((y) => got.length <= y.as.length && (cut || got.length === y.as.length) && got.every((z, i) => z === y.as[i] || z === y.like[i])).sort((a, b) => Math.abs(a.t - x.t) - Math.abs(b.t - x.t))[0]; if (!fits) return all;
        got.forEach((z, i) => { if (z !== fits.as[i]) words.set(z.toLowerCase(), fits.as[i]!.toLowerCase()); }); let i = 0; return '"' + q.replace(WORD, () => fits.as[i++]!) + '"';
      });
      if (text !== x.text) { x.text = text; x.cues = [...new Set(x.cues.map((c) => words.get(c) ?? c))]; s.touch('memory', x.id); }
    }
  }
}
/** From now on the first village speaks Russian and the second English. Once for every world: whatever stands written reads as it always read, people keep how well they know each tongue, and what was said before stays in the record as it was said. */
export function settleTongues(w: World): void {
  const s = w.store, m = s.meta; w.language.teach((x) => spoken(x)); spell(m.tongues?.spelt ?? {}); if (!REAL_TONGUES.on) return; if (m.tongues) return mendEars(w);
  const living = m.languages.filter((l) => !l.dead), real = new Set(living.map((l) => l.id)), quoted = (x: string, lang?: string): string => { const l = lang ?? w.language.detect(x); return l && real.has(l) ? w.language.read(l, x) : x; };
  // Read everything first. What was added to a page in another tongue is told apart by the page as it was.
  const now = new Map([...s.t.edition.values()].filter((e) => real.has(e.lang)).map((e) => [e.id, readingOf(w, e)] as const)), guesses: Record<Id, Person['glossary']> = {};
  for (const k of s.t.work.values()) { const e = [...s.t.edition.values()].filter((x) => x.work === k.id).sort((a, b) => a.t - b.t)[0], title = e && now.has(e.id) ? (e.surface.startsWith(k.title) ? now.get(e.id)!.slice(0, 40) : w.language.read(e.lang, k.title)) : quoted(k.title); if (title !== k.title) { k.title = title; s.touch('work', k.id); } }
  for (const t of s.t.thing.values()) { const lang = s.t.edition.get(t.text?.edition ?? '')?.lang, name = t.name.replace(/(?<= headed ")(.*)(?="$)/s, (x) => quoted(x, lang)), mark = t.inscription && quoted(t.inscription); if (name !== t.name || mark !== t.inscription) { t.name = name; if (mark) t.inscription = mark; s.touch('thing', t.id); } }
  for (const g of s.t.group.values()) { const name = quoted(g.name); if (name !== g.name) { for (const k of s.t.work.values()) if (k.by === g.name) { k.by = name; s.touch('work', k.id); } g.name = name; } for (const x of g.members) if (x.office) x.office = quoted(x.office); s.touch('group', g.id); }
  for (const p of s.t.person.values()) if (p.glossary.length) { guesses[p.id] = p.glossary; p.glossary = []; w.touch(p); }
  for (const [id, text] of now) { const e = s.t.edition.get(id)!; if (e.surface !== text) { e.was = e.surface; e.surface = text; s.touch('edition', id); } }
  living.forEach((l, i) => { const n = l.natural ?? (['ru', 'en'] as const)[i]; if (!n) return; l.natural = n; l.label = n === 'ru' ? 'Russian' : 'English'; }); const of: Record<Id, string> = {}; for (const x of m.sites) if ([...w.humans()].some((p) => !p.visitor && p.island === x.id)) of[x.id] = founded(w, x.id); m.tongues = { t: w.now, heard: w.now, guesses, of, ...(m.spelt ? { spelt: m.spelt } : {}) }; if (m.spelt) spell(m.spelt); for (const p of w.humans()) settleIn(w, p);
}
/** Whoever knows two languages takes the one the other understands. */
export function tongueFor(p: Person, q?: Person): string {
  if (!q || q.visitor || q.being || (q.fluency[p.tongue] ?? 0) >= 0.95) return p.tongue; let best = p.tongue, top = (q.fluency[p.tongue] ?? 0) + 0.1;
  for (const [l, f] of Object.entries(p.fluency)) if (l !== 'visitor' && f >= FLUENT && (q.fluency[l] ?? 0) > top) { best = l; top = q.fluency[l]!; } return best;
}
