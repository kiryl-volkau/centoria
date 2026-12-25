// Worlds from before are mended once they are opened: memories get back the names people know by now, and scraps that were never a thought of theirs go.
import type { Id } from '../shared/units.ts';
import { DAY, MINUTE } from '../shared/units.ts';
import { DESCRIBED } from '../shared/looks.ts';
import type { Person } from './state.ts';
import type { World } from './world.ts';
import { nameTo } from './names.ts';
import { cap } from './verbs.ts';
import { putBack, worth } from './memory.ts';

/** Somebody described by looks alone, as the engine words it. */
const NAMELESS = new RegExp(DESCRIBED, 'i');
const outside = (text: string): string => text.replace(/"[^"]*(?:"|$)/g, '');
/** Which of the people of an occurrence a sentence speaks of first. */
const WHOM: Record<string, (people: Id[], me: Id) => Id | undefined> = {
  'person.died': (x) => x[0], 'person.born': (x) => x[0], 'person.hurt': (x) => x[0], 'home.made': (x) => x[0], 'person.buried': (x) => x[1],
  'offer.declined': (x, me) => x.find((i) => i !== me), 'offer.agreed': (x, me) => x.find((i) => i !== me),
};
/** Sentences a small model once left behind as its reason. What truly happened between two people is told in other words. */
const SCRAP = /\b(?:I|I['’](?:m|ll|ve|d)|me|my)\b|^(?:They|The|He|She|It) (?!struck|shot|killed|threatened|hurt)/;
/** What the hour brings by itself was never something to set one's mind on. */
const HOURLY = /^(?:(?:i (?:will|want to|must|need to|hope to|should)|to|let me|let) )*(?:first )?(?:just )?(?:keep|continue|carry on|stay|sit|stand|rest|wait|get some rest|eat|drink|sleep|lie|clean|tidy|wash|put down|check|look at|go (?:over|out|outside|inside|back|home)|walk over|spend|move closer|say|answer|listen|greet|let(?!.*\b(?:work|run|ring|burn|turn|go by itself)\b)|guess|see (?:if|whether|what)|finish(?!.*\b(?:hut|house|raft|boat|book|net|bed|coat|song|fence|loom|door|pump|lamp|bell|wheel|mill|machine|program)\b))\b/i;
/** Nor can anybody be found again by the colour of their hair. */
const HOURLY_RU = /^(?:(?:я|мне|хочу|буду|надо|нужно|должен|должна|собираюсь|сначала|просто|пусть) )*(?:продолж|остаться|останусь|сидеть|посидеть|постоять|отдохну|отдыха|подожд|ждать|поесть|поем|попить|выпить|поспать|спать|лечь|убрать|прибрать|помыть|умыться|вымыть|проверить|посмотреть|взглянуть|пойти (?:домой|назад|обратно|внутрь|наружу|на улицу)|сказать|ответить|послушать|поздороваться|узнать, (?:есть|что) )/i;
export const chore = (aim: string): boolean => HOURLY.test(aim.trim()) || HOURLY_RU.test(aim.trim()) || NAMELESS.test(aim);

export function recollect(w: World): void {
  const s = w.store, about = new Map<number, { kind: string; people: Id[] }[]>(), kinds = Object.keys(WHOM);
  for (const r of s.db.prepare(`SELECT t, kind, v FROM event WHERE kind IN (${kinds.map(() => '?').join(',')})`).iterate(...kinds) as Iterable<{ t: number; kind: string; v: string }>) { const l = about.get(r.t) ?? []; l.push({ kind: r.kind, people: (JSON.parse(r.v) as { people?: Id[] }).people ?? [] }); about.set(r.t, l); }
  const spoken = new Map<number, { by: Id; words: string; heard: Id[] }[]>();
  for (const r of s.db.prepare("SELECT t, v FROM event WHERE filter = 'people' AND kind = 'speech.said'").iterate() as Iterable<{ t: number; v: string }>) { const e = JSON.parse(r.v) as { text: string; people: Id[]; witnesses?: Id[] }, l = spoken.get(r.t) ?? []; l.push({ by: e.people[0]!, words: e.text.replace(/^[^:]*?(?:said|whispered|called out): /, ''), heard: e.witnesses ?? [] }); spoken.set(r.t, l); }
  const lately = [...spoken].filter(([t]) => w.now - t < 3 * DAY).sort((a, b) => a[0] - b[0]);
  for (const p of w.humans()) {
    if (p.visitor) continue;
    ownWords(w, p, spoken, lately);
    for (const t of Object.values(p.ties ?? {})) if (t.note && SCRAP.test(t.note)) { delete t.note; w.touch(p); }
    if (p.aim && chore(p.aim)) { p.aim = undefined; p.aimT = undefined; w.touch(p); }
    for (const m of s.recall.get(p.id) ?? []) {
      if (/^I saw .* for the first time\.$/.test(m.text)) { if (m.salience > 0.2 && w.now - m.t > DAY) { m.salience = 0.1; s.touch('memory', m.id); } continue; }
      if (m.salience < 0.6 || !NAMELESS.test(outside(m.text))) continue;
      for (const e of about.get(m.t) ?? []) { const q = w.person(WHOM[e.kind]!(e.people, p.id)), n = q && nameOf(p, q); if (!q || !n || q.id === p.id) continue; m.text = cap(m.text.replace(NAMELESS, () => n)); if (!m.cues.includes(n.toLowerCase())) m.cues.push(n.toLowerCase()); s.touch('memory', m.id); break; }
    }
  }
}
type Spoken = { by: Id; words: string; heard: Id[] };
/** People once kept only what others said, and not who it was. Now they get back with whom each line passed, and their own words of the last days. */
function ownWords(w: World, p: Person, spoken: ReadonlyMap<number, Spoken[]>, lately: readonly [number, Spoken[]][]): void {
  const s = w.store, all = s.recall.get(p.id) ?? [], to = new Map<number, Id>(); let last: Person['heard'][number] | undefined;
  for (const h of p.heard) if (h.toMe) last = h; else if (h.from === p.id && !h.to && last && h.t - last.t < 3 * MINUTE) { h.to = last.from; w.touch(p); }
  for (const m of all) {
    if (!/ said(?: to me)?: "/.test(m.text)) continue; const x = spoken.get(m.t)?.find((y) => y.by !== p.id && y.heard.includes(p.id)), direct = / said to me: "/.test(m.text); if (!x) continue; if (direct) to.set(m.t, x.by); if (m.cues.includes(x.by)) continue;
    m.cues = [x.by, ...m.cues.filter(Boolean)]; if (direct) m.salience = Math.min(0.85, worth(m.text.slice(m.text.indexOf('"') + 1, -1)) + (w.person(x.by)?.visitor ? 0.05 : 0)); s.touch('memory', m.id);
  }
  if (all.some((m) => /^I (?:said to|asked) |" and I said: "/.test(m.text))) return;
  const asked = [...to].sort((a, b) => a[0] - b[0]);
  for (const [t, l] of lately) for (const x of l) { if (x.by !== p.id) continue; const who = asked.findLast(([at]) => at <= t && t - at < 3 * MINUTE)?.[1], q = w.person(who); if (q && x.heard.includes(q.id)) putBack(w, p, q, x.words, t); }
}
/** Whoever lived on the same shore was no stranger to them. */
const nameOf = (p: Person, q: Person): string | undefined => p.knows[q.id] || q.named && q.island === p.island ? nameTo(p, q) : undefined;
