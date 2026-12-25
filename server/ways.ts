// What people of a place hold to be right and usual, and how it lives on: in what children see at home, are told, are praised and shamed for, in prayer, practice and books, and in who marries in.
// It exists in people only. A village has no custom beyond what its people carry, so it changes with them, and what changed it can be read in the record.
import { DAY, type Id } from '../shared/units.ts';
import type { Memory, Person, Site } from './state.ts';
import type { World } from './world.ts';
import { clash, conduct } from './life.ts';
import { retold } from './lore.ts';
import { NATURE, stir } from './soul.ts';
import { readingOf } from './verbs.ts';
import { tieOf } from './ties.ts';
import { chance, clamp, dist2 } from './util.ts';

/** Whether customs live on and quarrels arise at all. Off, nobody takes in ways, holds a wrong or acts on one, and nothing of it is written into a world. The first opening with it on gives everybody the ways their years would have given them. */
export const CUSTOMS_AND_QUARRELS: boolean = true;

/** Each from -1 to 1. honour: a raised hand is a disgrace, or a wrong has to be answered. amends: a wrong stays a wrong, or can be made good. order: a quarrel is for the two alone, or belongs before somebody who judges. faith, arms and letters: how much prayer, weapons and books count. share: each for themselves, or for one another. guests: strangers are kept at arm's length, or asked in. sea: living off the land, or off the water. */
export const WAYS = ['honour', 'amends', 'order', 'faith', 'arms', 'letters', 'share', 'guests', 'sea'] as const;
export type Way = (typeof WAYS)[number];
type Lean = Partial<Record<Way, number>>;
/** What somebody has taken in. since tells when their upbringing was done. */
export interface Ways { v: Record<Way, number>; done?: number; sayings?: number }
/** What a village was like when this was last written down, and what has moved it since. */
export interface Custom { v: Record<Way, number>; t: number; at?: Partial<Record<Way, number>>; why: { seq: number; way: Way; by: number; text: string }[] }

/** What a nature inclines to by itself, whatever it was taught. */
const TRAITS: Record<string, Lean> = {
  patient: { honour: -0.3, amends: 0.3 }, 'slow to trust': { guests: -0.3 }, blunt: { honour: 0.15 }, stubborn: { honour: 0.2, amends: -0.2 }, generous: { share: 0.6, guests: 0.2 }, private: { share: -0.1 }, 'quick to anger': { honour: 0.4, amends: -0.2 }, peaceable: { honour: -0.5, amends: 0.4 }, fearless: { arms: 0.4, honour: 0.2 },
  timid: { honour: -0.3, arms: -0.4, order: 0.2 }, 'gentle with animals and children': { honour: -0.3, arms: -0.2 }, 'fond of routine': { order: 0.3, faith: 0.1 }, 'curious about small things': { letters: 0.3 }, 'easily moved': { amends: 0.2 }, 'careful with tools': { letters: 0.1 }, watchful: { guests: -0.1 },
  fierce: { honour: 0.5, arms: 0.5 }, loyal: { order: 0.3, share: 0.2 }, devout: { faith: 0.8, order: 0.2, honour: -0.2 }, merciful: { amends: 0.5, honour: -0.4 }, stern: { order: 0.5, faith: 0.2, amends: -0.1 }, proud: { honour: 0.4, amends: -0.3, arms: 0.2 }, ambitious: { arms: 0.1, letters: 0.1 },
};
/** What rules and sayings teach whoever grows up with them or reads them again and again. */
const TEACH: [RegExp, Lean][] = [
  [/\b(?:do|shall|must|may) not (?:raise|draw|lift|strike|kill|harm|shed)\b|\bnobody (?:here )?(?:raises|strikes|kills)\b/i, { honour: -0.6, amends: 0.2 }],
  [/\b(?:wrong|insult|word that hurts|blow|slight)\b[^.]*\b(?:answered|repaid|paid back)\b|\bblood for blood\b|\bto bed with an insult\b/i, { honour: 0.5, arms: 0.2 }],
  [/\bin the ring\b/i, { arms: 0.3 }], [/\b(?:eat|drink) from one\b|\bforgiv|\bmerc(?:y|iful)\b|\bmake(?:s)? it good\b|\bmakes? peace\b/i, { amends: 0.4 }],
  [/\b(?:do|shall|must) not (?:take|steal)\b/i, { order: 0.3, share: 0.1 }], [/\b(?:do|shall|must) not (?:enter|cross) the sea\b|\benters the sea\b/i, { sea: -0.5 }], [/(?<!\b(?:not|never|nor) )\b(?:pray|kneel)(?:s|ed)?\b/i, { faith: 0.3 }],
  [/\b(?:guest|stranger)s?\b[^.]*\b(?:bread|table|welcome|bed|fire)\b/i, { guests: 0.4 }], [/\bstrangers?\b[^.]*\b(?:thie|lie|rob|trust)/i, { guests: -0.4 }], [/\b(?:same|equal) share\b|\bshares? (?:the|with|what)\b/i, { share: 0.3 }], [/\b(?:obey|judge[sd]?|before the (?:priest|chief|elders))\b/i, { order: 0.4 }],
  // The same in Russian, for a village that keeps its sayings in it.
  [/(?<![а-яё])не (?:поднимай|поднимать|подними|обнажай|обнажать|бей|бить|убивай|убивать|убий|проливай|проливать|вреди)|(?<![а-яё])никто (?:здесь )?не (?:поднимает|обнажает|бьёт|убивает)/i, { honour: -0.6, amends: 0.2 }],
  [/(?:обид|оскорблени|удар|слов[оа],? котор[^.]* (?:ранит|ранят|больно)|слово, что ранит)[^.]*(?:отвеча|ответ|плат|возда)|кров(?:ь|ью) за кровь|(?:спать|ложит)[^.]*с обидой/i, { honour: 0.5, arms: 0.2 }],
  [/(?<![а-яё])(?:в круге|в круг|на ристалищ|на арене)(?![а-яё])/i, { arms: 0.3 }], [/из одно(?:й|го) (?:миск|чаш|плошк|котл|кувшин)|(?<![а-яё])про(?:щ[аеё]|сти)|милосерд|загла(?:д|жив|жен)|(?<![а-яё])мир(?:ят|ит)ся/i, { amends: 0.4 }],
  [/(?<![а-яё])не (?:бери|брать|кради|красть|укради|воруй|воровать)(?![а-яё])/i, { order: 0.3, share: 0.1 }], [/(?<![а-яё])не (?:входи|входить|заходи|заходить|вступай|пересекай|переплывай|ступай)[^.]*(?<![а-яё])мор[еяю]|(?:входит|войд[её]т|вош[её]л|зайд[её]т|вступит) в море/i, { sea: -0.5 }],
  [/(?<!(?<![а-яё])(?:не|ни) )(?<![а-яё])(?:моли(?:сь|тесь|тся|мся|ться|лся|лась|лись)|молятся|(?:преклоня|вста|опуска|пада)[а-яё]* (?:на )?колен)/i, { faith: 0.3 }],
  [/(?<![а-яё])(?:гост(?:ь|я|ю|ем|и|ей|ям)(?![а-яё])|странник|чужак|чужестран)[^.]*(?:хлеб|стол|постел|огн|огон|рады|приют)/i, { guests: 0.4 }], [/(?<![а-яё])(?:чужак|чужестран|чужи(?:е|м) люд)[^.]*(?:(?<![а-яё])вор|лгут|лж[её]|граб|не вер|не довер)/i, { guests: -0.4 }],
  [/(?<![а-яё])(?:поровну|дел(?:ись|ится|ятся|имся|ит|им|ят)(?![а-яё])|равн[а-яё]+ дол)/i, { share: 0.3 }], [/(?<![а-яё])(?:слушай(?:ся|тесь)|повину|суд(?:ит|ят|ья|ьи|ье)(?![а-яё])|рассуд)|перед (?:священник|старост|старейшин|вожд)/i, { order: 0.4 }],
];
/** Sentences about other people say little about one's own ways. */
export function teaching(text: string): Lean { const out: Lean = {}; for (const s of text.match(/[^.!?]+[.!?]*/g) ?? []) if (!/^\W*(?:They|Across|Their)\b|\bthe people of\b|^[^а-яё]*(?:они|их|за морем|по ту сторону)(?![а-яё])|(?<![а-яё])люди (?:из|с) /i.test(s)) for (const [re, l] of TEACH) if (re.test(s)) for (const k in l) out[k as Way] = clamp((out[k as Way] ?? 0) + l[k as Way]!, -1, 1); return out; }

const zero = (): Record<Way, number> => Object.fromEntries(WAYS.map((k) => [k, 0])) as Record<Way, number>;
/** What a nature adds to it. */
const lean = (p: Person, k: Way): number => p.dispositions.reduce((n, d) => n + (TRAITS[d]?.[k] ?? 0), 0);
/** What somebody holds with, by upbringing and by nature. */
export const way = (p: Person, k: Way): number => !CUSTOMS_AND_QUARRELS ? 0 : clamp((p.ways?.v[k] ?? 0) + 0.45 * lean(p, k), -1, 1);
/** Move somebody a part of the way towards what they were taught, saw or lived through. */
export function nudge(p: Person, l: Lean, by: number): void { if (!p.ways) return; for (const k in l) { const x = l[k as Way]!, v = p.ways.v; v[k as Way] = clamp(v[k as Way] + by * Math.abs(x) * (Math.sign(x) - v[k as Way]), -1, 1); } }

// ------------------------------------------------------------ the first generation, and worlds from before
const siteOf = (w: World, p: Person): Site | undefined => { const at = w.store.t.structure.get(p.home ?? '')?.island ?? p.island; return w.store.meta.sites.find((s) => s.id === at); };
/** What a place itself has taught for longer than anybody remembers: a priest, a Scripture, guards, a ring, a school, the trades people live by. */
function setting(w: World, site: Site, first: readonly Person[]): Lean {
  const n = Math.max(1, first.length), has = (t: string): number => first.filter((p) => p.trade === t).length, l: Lean = {}, add = (k: Way, v: number): void => { l[k] = (l[k] ?? 0) + v; }, works = [...w.store.t.work.values()].filter((x) => x.island === site.id);
  if (has('priest')) { add('faith', 0.4); add('order', 0.1); } if (works.some((x) => /scripture/i.test(x.kind))) add('faith', 0.2); if (has('guard')) add('order', 0.2);
  if ([...w.store.t.structure.values()].some((s) => s.island === site.id && s.kind === 'pen' && /\bring\b/.test(s.name))) { add('arms', 0.4); add('honour', 0.15); }
  add('letters', clamp(works.length / 40, 0, 0.3) + (has('teacher') ? 0.1 : 0) + (has('keeper of records') ? 0.1 : 0)); add('sea', clamp((3 * (has('fisher') - has('gardener') - has('herder'))) / n, -0.4, 0.4)); return l;
}
/** Tales are for everybody. What a closed circle keeps teaches nobody anything. */
const open = (m: Memory): boolean => !m.kept || m.kept.of === 'tale';
const own = (w: World, p: Person): Lean => { const out: Lean = {}; for (const m of w.store.recall.get(p.id) ?? []) if (m.kind === 'belief' && open(m)) { const l = teaching(m.text); for (const k in l) out[k as Way] = clamp((out[k as Way] ?? 0) + l[k as Way]!, -0.7, 0.7); } return out; };
const mean = (l: readonly Ways[], k: Way): number => l.reduce((n, x) => n + x.v[k], 0) / Math.max(1, l.length);
const settled = new WeakSet<World>();
/** Whoever has no ways yet gets those their years would have given them, the oldest first: founders from what they believe and what their village keeps, the others from those who raised them. Nothing else about them changes. */
export function settleWays(w: World): void {
  if (!CUSTOMS_AND_QUARRELS || settled.has(w)) return; settled.add(w); const all = [...w.store.t.person.values()].filter((p) => !p.being && !p.visitor && !p.ways && (p.alive || w.now > w.year)).sort((a, b) => a.bornT - b.bornT); if (!all.length || w.store.meta.sites.some((s) => s.custom) && !all.some((p) => p.alive && w.age(p) >= 3)) return;
  const first = all.filter((p) => p.bornT <= 0), known = new Map<Id, Id>(), where = (p: Person): Id | undefined => known.get(p.id) ?? (p.bornT > 0 ? known.get(p.parents[0] ?? '') : undefined) ?? siteOf(w, p)?.id;
  // Where the old homes stood is told by the tongue of the first people, since most of them lie buried.
  const tongues = new Map<string, Id>(); for (const p of first) if (p.home) { const s = siteOf(w, p); if (s && !tongues.has(p.tongue)) tongues.set(p.tongue, s.id); } for (const p of first) known.set(p.id, tongues.get(p.tongue) ?? siteOf(w, p)?.id ?? p.island);
  for (const s of w.store.meta.sites) { const here = first.filter((p) => known.get(p.id) === s.id); if (!here.length) continue; const base = setting(w, s, here); for (const p of here) { const o = own(w, p), v = zero(); for (const k of WAYS) v[k] = clamp((base[k] ?? 0) + 0.7 * (here.reduce((n, q) => n + lean(q, k), 0) / here.length) + 0.8 * (o[k] ?? 0), -0.9, 0.9); p.ways = { v, done: w.now }; w.touch(p); } }
  // What one village keeps saying, everybody of it has heard, also those who never put it into words.
  for (const s of w.store.meta.sites) { const here = first.filter((p) => known.get(p.id) === s.id && p.ways); for (const k of WAYS) { const m = mean(here.map((p) => p.ways!), k); for (const p of here) p.ways!.v[k] = 0.4 * p.ways!.v[k] + 0.6 * m; } }
  for (const p of all) { if (p.ways || p.alive && w.age(p) < 3) continue; const at = where(p); if (at) known.set(p.id, at); const home = p.parents.map((x) => w.person(x)?.ways).filter((x): x is Ways => !!x), near = all.filter((q) => q.ways && known.get(q.id) === at && q.bornT < p.bornT && (q.alive || (q.diedT ?? 0) > p.bornT)).map((q) => q.ways!), v = zero(); for (const k of WAYS) v[k] = home.length || near.length ? (home.length ? 0.55 * mean(home, k) : 0.55 * mean(near, k)) + 0.45 * (near.length ? mean(near, k) : mean(home, k)) : 0; p.ways = { v, ...(w.now - p.bornT > 13 * w.year ? { done: w.now } : {}) }; if (p.alive) w.touch(p); }
}

// ------------------------------------------------------------ how it is handed on
/** Whoever lives there, wherever they are today. */
const grown = (w: World, s: Id): Person[] => w.humans().filter((q) => w.age(q) >= 18 && q.ways && (w.store.t.structure.get(q.home ?? '')?.island ?? q.island) === s);
/** How much others look to somebody: age, an office, and being liked. */
const standing = (w: World, q: Person): number => 0.7 + clamp((w.age(q) - 25) / 50, 0, 0.8) + (/^(?:priest|teacher|guard|storyteller)$/.test(q.trade ?? '') ? 0.6 : 0) + ([...w.store.t.group.values()].some((g) => g.public && g.members.some((m) => m.person === q.id && !!m.office && !m.untilT)) ? 0.6 : 0);
/** What the people of a place hold with on the whole. */
export const custom = (w: World, s: Id): Record<Way, number> => { const o = kept.get(w)?.get(s); if (o && w.now - o.t < DAY / 4 && w.now >= o.t) return o.v; const l = grown(w, s).map((q) => [q.ways!, standing(w, q)] as const), sum = l.reduce((n, x) => n + x[1], 0) || 1, v = zero(); for (const k of WAYS) v[k] = l.reduce((n, [x, y]) => n + x.v[k] * y, 0) / sum; const m = kept.get(w) ?? new Map(); m.set(s, { t: w.now, v }); kept.set(w, m); return v; };
const kept = new WeakMap<World, Map<Id, { t: number; v: Record<Way, number> }>>();
/** What somebody does leaves its mark on what they hold with. */
const DOING: [string, Lean, number, string][] = [['praying', { faith: 1 }, 0.004, 'the daily prayers'], ['leading prayers', { faith: 1 }, 0.004, 'the daily prayers'], ['sparring', { arms: 1, honour: 0.15 }, 0.004, 'practice with weapons'], ['reading', { letters: 1 }, 0.002, 'reading'], ['lessons', { letters: 1 }, 0.004, 'the school'], ['fishing', { sea: 1 }, 0.002, 'fishing'], ['gardening', { sea: -1 }, 0.0005, 'work in the gardens'], ['herding', { sea: -1 }, 0.0005, 'keeping animals']];
const days = new WeakMap<World, number>();
/** Once a day: children grow into the ways of their home and village, newcomers and couples grow a little alike, and what nobody practises fades. */
export function customs(w: World): void {
  if (!CUSTOMS_AND_QUARRELS) return; settleWays(w); const day = Math.floor(w.now / DAY); if (days.get(w) === day) return; days.set(w, day);
  for (const s of w.store.meta.sites) {
    const here = w.humans().filter((q) => q.island === s.id); if (!here.some((q) => q.ways)) continue; const all = custom(w, s.id);
    for (const p of here) {
      const age = w.age(p); if (age < 3) continue; const child = age < 16, near = (child ? p.caregivers : p.partners).map((x) => w.person(x)).filter((q): q is Person => !!q?.alive && !!q.ways && q.island === p.island);
      if (!p.ways) { const v = zero(); for (const k of WAYS) v[k] = 0.8 * (near.length ? mean(near.map((q) => q.ways!), k) : all[k]); p.ways = { v }; }
      const v = p.ways.v, rate = child ? 0.05 : age < 25 ? 0.01 : 0.004; for (const k of WAYS) v[k] += rate * ((near.length ? 0.55 * mean(near.map((q) => q.ways!), k) + 0.45 * all[k] : all[k]) - v[k]);
      const last = p.routine?.last ?? {}; for (const [k, l, by, text] of DOING) if (w.now - (last[k] ?? -1e12) < 1.5 * DAY) sway(w, [p], l, by, 0, text); for (const k of ['faith', 'arms', 'letters', 'sea'] as const) v[k] *= 0.998;
      // What somebody has been told since yesterday works on them a little, in whichever mouth it came.
      for (const m of w.store.recall.get(p.id) ?? []) if (m.kind === 'belief' && m.t > w.now - DAY && m.source === 'told' && open(m)) sway(w, [p], teaching(m.text), child ? 0.03 : 0.015, 0, 'what is told, "' + m.text.replace(/^"/, '').slice(0, 70).replace(/\s+\S*$/, '') + ' ..."');
      if (age < 18) raise(w, p, near); w.touch(p);
    }
    if (grown(w, s.id).length >= 6) note(w, s, custom(w, s.id));
  }
}
/** What was said at home stays in the ear for a lifetime. Nobody passes on a rule they no longer hold with. */
function raise(w: World, p: Person, near: Person[]): void {
  const x = p.ways!, day = Math.floor(w.now / DAY), age = w.age(p);
  if ((x.sayings ?? 0) < 5 && age < 18 && chance(w.seed, p.id, day, 'saying') < 0.16) {
    const mine = w.store.recall.get(p.id) ?? [], from = [...near, ...grown(w, p.island).filter((q) => w.age(q) > 50 && tieOf(p, q).warmth > 0.3).slice(0, 2)].find((q) => said(w, q).some((t) => fits(q, t) && !mine.some((m) => alike(m.text, t)))), t = from && said(w, from).find((y) => fits(from, y) && !mine.some((m) => alike(m.text, y)));
    if (from && t) { const text = retold(t, 0.93, from.id, p.id, 'saying'); x.sayings = (x.sayings ?? 0) + 1; nudge(p, teaching(text), 0.25); w.remember(p, text, { kind: 'belief', source: 'upbringing', certainty: 0.8, salience: 0.6, cues: text.toLowerCase().split(/[^\p{L}]+/u).filter((y) => y.length > 4).slice(0, 8) }); w.store.emit({ kind: 'custom.taught', filter: 'knowledge', text: from.name + ' taught ' + p.name + ': "' + text + '"', people: [from.id, p.id], pos: w.at(p), site: p.island }); }
  }
  if (x.done !== undefined || age < 13) return; x.done = w.now;
  // Of the three things a child is known for, the one that fits least with what everybody around it praises gives way.
  const fit = (d: string): number => { const l = TRAITS[d] ?? {}; return Object.keys(l).reduce((n, k) => n + l[k as Way]! * x.v[k as Way], 0); }, against = (d: string): boolean => p.dispositions.some((y) => y !== out && clash(y, d)), out = [...p.dispositions].sort((a, b) => fit(a) - fit(b))[0];
  const all = Object.keys(TRAITS).filter((d) => !p.dispositions.includes(d) && fit(d) > 0.15 && !against(d)).map((d) => ({ d, n: 0.6 * fit(d) + 0.8 * chance(w.seed, p.id, d, 'formed') })).sort((a, b) => b.n - a.n), into = all[0]?.d; if (!into || !out || chance(w.seed, p.id, 'formed') > clamp(0.25 + 1.3 * (fit(into) - fit(out)), 0, 0.85)) return;
  p.dispositions[p.dispositions.indexOf(out)] = into; if (p.soul) for (const a of Object.keys(p.soul.born) as (keyof typeof p.soul.born)[]) { const by = (NATURE[into]?.[a] ?? 0) - (NATURE[out]?.[a] ?? 0) * 0.7; p.soul.born[a] = clamp(p.soul.born[a] + by, -1, 1); p.soul.temper[a] = clamp(p.soul.temper[a] + by, -1, 1); }
  w.remember(p, 'When I was a child people here praised me most when I was ' + into + '.', { source: 'lived', kind: 'belief', salience: 0.6, cues: ['child', 'praise'] }); w.store.emit({ kind: 'person.raised', filter: 'people', text: p.name + ' grew up ' + into + ', which is what those around them praised, and is no longer ' + out, people: [p.id, ...near.map((q) => q.id)], pos: w.at(p), site: p.island });
}
const heard = new WeakMap<Person, { n: number; l: string[] }>();
const said = (w: World, q: Person): string[] => { const all = w.store.recall.get(q.id) ?? [], o = heard.get(q); if (o?.n === all.length) return o.l; const l = all.filter((m) => m.kind === 'belief' && open(m) && m.source === 'upbringing' && !/\b(?:I|my|me|mine)\b|^(?:Father|Mother) says|(?<![а-яё])(?:я|мне|меня|мной|мой|моя|мо[её]|мои|моего|моей|моих)(?![а-яё])|^(?:Отец|Мать|Мама) говор/i.test(m.text) && Object.keys(teaching(m.text)).length).map((m) => m.text); heard.set(q, { n: all.length, l }); return l; };
const alike = (a: string, b: string): boolean => a.slice(0, 26) === b.slice(0, 26);
const fits = (q: Person, text: string): boolean => { const l = teaching(text), n = Object.keys(l).reduce((s, k) => s + l[k as Way]! * way(q, k as Way), 0); return n > -0.12; };

// ------------------------------------------------------------ what moves it
/** Something that happened moves what people hold with, and is kept as a reason. */
export function sway(w: World, who: readonly Person[], l: Lean, by: number, seq: number, text: string): void {
  for (const p of who) { if (!p.ways) continue; const n = by * (w.age(p) < 16 ? 1.6 : 1); nudge(p, l, n); w.touch(p); const s = w.store.meta.sites.find((x) => x.id === p.island)?.custom; if (!s) continue; const people = Math.max(1, grown(w, p.island).length); for (const k in l) { const o = s.why.find((x) => x.seq === seq && x.way === k && (seq || x.text === text)), v = (n * l[k as Way]!) / people; if (o) o.by += v; else s.why.push({ seq, way: k as Way, by: v, text }); } if (s.why.length > 90) s.why = s.why.sort((a, b) => Math.abs(b.by) - Math.abs(a.by)).slice(0, 60); }
}
const SAID: Record<Way, [string, string]> = {
  honour: ['fewer people hold that a wrong has to be answered', 'more people hold that a wrong has to be answered'], amends: ['people are less ready to let a wrong be made good', 'people are readier to let a wrong be made good'], order: ['people settle their quarrels among themselves more than before', 'quarrels are brought before somebody who judges more than before'],
  faith: ['prayer counts for less', 'prayer counts for more'], arms: ['weapons and the skill to use them count for less', 'weapons and the skill to use them count for more'], letters: ['books count for less', 'books count for more'], share: ['people look more to themselves', 'people look out for one another more'], guests: ['strangers are met with more reserve', 'strangers are met more warmly'], sea: ['people live more off the land', 'people live more off the water'],
};
/** When a village has visibly changed its ways, that is written down once, with the occurrence that did most to bring it about. */
function note(w: World, s: Site, now: Record<Way, number>): void {
  if (!s.custom) { s.custom = { v: { ...now }, t: w.now, why: [] }; return; }
  for (const k of WAYS) { const d = now[k] - s.custom.v[k]; if (Math.abs(d) < 0.22 || w.now - (s.custom.at?.[k] ?? s.custom.t) < 5 * w.year) continue; (s.custom.at ??= {})[k] = w.now; const mine = s.custom.why.filter((x) => x.way === k && Math.sign(x.by) === Math.sign(d)).sort((a, b) => Math.abs(b.by) - Math.abs(a.by)), top = mine[0]; s.custom.v[k] = now[k]; s.custom.why = s.custom.why.filter((x) => x.way !== k);
    w.store.emit({ kind: 'custom.changed', filter: 'people', text: 'In ' + s.label + ' ' + SAID[k][d > 0 ? 1 : 0] + (top ? '. What did most to bring it about: ' + mine.slice(0, 2).map((x) => x.text).join(', and ') : '. It came little by little, with nothing that stands out'), site: s.id, pos: [s.x, 0, s.z], ...(top?.seq ? { parent: top.seq } : {}) }); }
}
/** What bystanders let somebody feel for a deed, by what they themselves hold with. Whoever is praised or shamed remembers it, and children take the lesson home. */
export function judge(w: World, p: Person, l: Lean, deed: string, seq: number, except: readonly Id[] = [], bias = 0): number {
  if (p.visitor || p.being) return 0; const at = w.at(p), all = w.humans().filter((q) => q.id !== p.id && !except.includes(q.id) && w.age(q) >= 6 && q.ways && dist2(w.at(q), at) < 32 && w.canSee(q, at, 32)), voices = all.filter((q) => w.age(q) >= 15); if (!voices.length) return 0;
  const mind = (q: Person): number => Object.keys(l).reduce((n, k) => n + l[k as Way]! * way(q, k as Way), 0) + 0.25 * tieOf(q, p).warmth, sum = voices.reduce((n, q) => n + mind(q), 0) / voices.length + bias; if (Math.abs(sum) < 0.12) return 0; const up = sum > 0;
  w.remember(p, up ? 'People gave me their respect because I ' + deed + '.' : 'People turned away from me because I ' + deed + '.', { salience: 0.7, cues: [up ? 'respect' : 'shame'] }); stir(w, p, up ? 0.3 : -0.4, up ? 'people respect you because you ' + deed : 'people turned away from you because you ' + deed, { how: up ? 'pride' : 'shame' });
  w.store.emit({ kind: up ? 'custom.praised' : 'custom.shamed', filter: 'people', text: (up ? 'People gave ' + p.name + ' their respect, who ' : 'People turned away from ' + p.name + ', who ') + deed, people: [p.id], witnesses: voices.map((q) => q.id), pos: at, parent: seq });
  const lesson: Lean = {}; for (const k in l) lesson[k as Way] = l[k as Way]! * (up ? 1 : -1); nudge(p, lesson, 0.06); sway(w, all.filter((q) => w.age(q) < 16), lesson, 0.04, seq, p.name + ' ' + deed); return sum;
}

// ------------------------------------------------------------ how it shows
const PULL: Record<string, Lean> = {
  praying: { faith: 1.2 }, reading: { letters: 0.8, faith: 0.15 }, lessons: { letters: 0.6 }, teaching: { letters: 0.6 }, sparring: { arms: 1.1 }, 'arming themselves': { arms: 1 }, hunting: { arms: 0.5 }, fishing: { sea: 0.9 }, gathering: { sea: 0.4 }, gardening: { sea: -0.6 }, herding: { sea: -0.5 }, 'crossing the water': { sea: 0.5 }, visiting: { share: 0.4 }, healing: { share: 0.3, faith: 0.1 }, 'standing guard': { order: 0.3 }, admonishing: { order: 0.5, faith: 0.3 }, 'getting to know people': { guests: 0.3 }, 'at the computer': { letters: 0.4 },
};
/** How much more or less somebody takes to an everyday doing because of how they were raised, between a third and three times. */
export const habitOf = (p: Person, doing: string): number => { const l = CUSTOMS_AND_QUARRELS ? PULL[doing] : undefined; return l ? clamp(Math.exp(Object.keys(l).reduce((n, k) => n + l[k as Way]! * way(p, k as Way), 0)), 0.33, 3) : 1; };
const works = new WeakMap<object, Lean>();
/** A text read again and again works on whoever reads it. */
conduct.read = (w, p, work) => { const k = work && w.store.t.work.get(work); if (!k) return; let l = works.get(k); if (!l) { const e = [...w.store.t.edition.values()].filter((x) => x.work === k.id).sort((a, b) => b.surface.length - a.surface.length)[0]; l = e ? teaching(readingOf(w, e)) : {}; if (/scripture/i.test(k.kind)) l.faith = clamp((l.faith ?? 0) + 0.5, -1, 1); works.set(k, l); } nudge(p, l, 0.02); };
