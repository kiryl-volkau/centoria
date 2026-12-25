// What people come to know of an animal: its ways, a name that fits it, a story, and grief when it is dead. They get only what could be seen of it.
// And how the owner's page is told who it is.
import { DAY, HOUR, type Id } from '../shared/units.ts';
import { LEANS, marked, type AnimalPerson, type AnimalRow, type AnimalView, type Deed, type Leaning, type Self } from '../shared/somebody.ts';
import { beastOf } from '../shared/beasts.ts';
import { spell } from '../client/src/ui/ru/sound.ts';
import { grownUp, isBeast, isWild } from './animals.ts';
import { ANIMALS, KNOWN } from './animals-switch.ts';
import { spoken } from './animal-ways.ts';
import { alive, bereaved, bond, left, selfOf, shares } from './somebody.ts';
import { stir } from './soul.ts';
import type { Person } from './state.ts';
import type { World } from './world.ts';
import { chance, dist2 } from './util.ts';
import { cap } from './verbs.ts';

/** How large a part of its days a thing has to be before people say that of it. */
const WAYS: Partial<Record<Deed, [from: number, said: string]>> = {
  follows: [0.17, 'follows people about'], joins: [0.24, 'never strays from its companion'], parts: [0.13, 'keeps apart from the others'], roams: [0.22, 'wanders all over the place'], plays: [0.17, 'is full of games'], spars: [0.08, 'picks quarrels with the others'], steals: [0.03, 'steals food when nobody looks'],
  watches: [0.17, 'stands and watches people'], rests: [0.26, 'lies about most of the day'], keeps: [0.15, 'always goes back to the same spot'], grazes: [0.36, 'thinks of nothing but eating'], shies: [0.08, 'shies at everything'], bites: [0.012, 'is quick to bite'], balks: [0.03, 'digs in its feet when it is led'], mourns: [0.08, 'lies about and does not care for anything'], seeks: [0.06, 'goes about looking for somebody'],
};
/** The two things anybody who lives beside it would say of it. */
export const waysOf = (s: Self, most = 2): string[] => shares(s).flatMap(({ k, share }) => { const x = WAYS[k]; return x && share >= x[0] && (s.did[k] ?? 0) > (x[0] < 0.05 ? 0.4 : 3) ? [{ said: x[1], n: share / x[0] }] : []; }).sort((a, b) => b.n - a.n).slice(0, most).map((x) => x.said);

// ---------------------------------------------------------------- a name
/** What people would call one that is like this: in English, and in Russian as it is spelt here and there. */
const NAMES: Record<Leaning, [low: [string, string, string][], high: [string, string, string][]]> = {
  nerve: [[['Shadow', 'Ten', 'Тень'], ['Flinch', 'Tikhonya', 'Тихоня']], [['Captain', 'Ataman', 'Атаман'], ['Dare', 'Bogatyr', 'Богатырь']]], wonder: [[['Post', 'Penyok', 'Пенёк'], ['Steady', 'Domosed', 'Домосед']], [['Nosey', 'Neposeda', 'Непоседа'], ['Rover', 'Brodyaga', 'Бродяга']]],
  herd: [[['Hermit', 'Molchun', 'Молчун'], ['Loner', 'Burka', 'Бурка']], [['Burr', 'Repey', 'Репей'], ['Tagalong', 'Khvostik', 'Хвостик']]], greed: [[['Feather', 'Pyoryshko', 'Пёрышко'], ['Sparrow', 'Vorobey', 'Воробей']], [['Barrel', 'Bochka', 'Бочка'], ['Crumb', 'Kroshka', 'Крошка']]],
  will: [[['Willow', 'Iva', 'Ива'], ['Down', 'Pukh', 'Пух']], [['Stump', 'Kremen', 'Кремень'], ['Mule', 'Upryamka', 'Упрямка']]], play: [[['Elder', 'Starosta', 'Староста'], ['Sober', 'Dumka', 'Думка']], [['Skip', 'Yula', 'Юла'], ['Button', 'Pugovka', 'Пуговка']]],
  gentle: [[['Thorn', 'Kolyuchka', 'Колючка'], ['Nettle', 'Krapiva', 'Крапива']], [['Honey', 'Medok', 'Медок'], ['Velvet', 'Barkhat', 'Бархат']]], wit: [[['Turnip', 'Repka', 'Репка'], ['Boot', 'Valenok', 'Валенок']], [['Fox', 'Lisa', 'Лиса'], ['Latch', 'Khitrets', 'Хитрец']]],
};
/** Whoever is fondest of it calls it something, and the neighbours take that over. Nobody who has named it already is overruled. */
function christen(w: World, p: Person, by: Person): void {
  const s = selfOf(w, p), given = by.knows[p.id], used = new Set(w.living().map((q) => q.name.toLowerCase())), tongue = w.language.natural(by.tongue); let name = given && /^[A-Za-z' -]+$/.test(given) ? given : undefined, own: string | undefined;
  if (!name) for (const { k, v } of marked(s.n, 4)) { const l = NAMES[k][v > 0 ? 1 : 0], [en, latin, ru] = l[Math.floor(chance(w.seed, p.id, 'called') * l.length)]!, word = tongue === 'ru' ? latin : tongue ? en : cap(w.language.render(by.tongue, en.toLowerCase())); if (used.has(word.toLowerCase())) continue; name = word; own = tongue === 'ru' ? ru : undefined; break; }
  if (!name) return; if (own && w.store.meta.tongues) { (w.store.meta.tongues.spelt ??= {})[name] = own; spell({ [name]: own }); }
  p.name = name; p.named = true; by.knows[p.id] = name; w.touch(p); w.touch(by); for (const q of w.humans()) if (q.island === p.island && !q.visitor && w.age(q) >= 4 && !q.knows[p.id]) { q.knows[p.id] = name; w.touch(q); }
  w.store.emit({ kind: 'animal.named', filter: 'people', text: by.name + ' called a ' + p.being!.kind + ' ' + name, people: [by.id, p.id], pos: w.at(p) }); w.remember(by, 'I call the ' + p.being!.kind + ' that has taken to me ' + name + '.', { salience: 0.5, cues: [name, p.being!.kind, 'animals'] });
}

if (ANIMALS.on) {
  const half = KNOWN.half!; KNOWN.half = (w, p) => {
    half(w, p); if (!isBeast(p)) return; const s = selfOf(w, p), q = alive(w, s.dear); if (!q || q.visitor || q.island !== p.island || w.age(q) < 5) return; const much = bond(w, p, q);
    if (!p.named && grownUp(w, p) && !isWild(p) && much > 0.5 && chance(w.seed, p.id, Math.floor(w.now / (12 * HOUR)), 'names') < (p.being!.kind === 'hen' ? 0.12 : 0.4)) christen(w, p, q);
    const last = (s.last ??= {}), ways = waysOf(s); if (p.named && ways.length && w.now - (last.tale ?? -1e12) > 7 * DAY && chance(w.seed, p.id, Math.floor(w.now / (12 * HOUR)), 'tale') < 0.3) { last.tale = w.now; w.remember(q, cap(spoken(w, q, p)) + ' ' + ways.join(' and ') + '.', { salience: 0.42, cues: [p.name, p.being!.kind, 'animals'] }); }
  };
  KNOWN.fell = (w, p, by) => {
    const s = selfOf(w, p), at = w.at(p), kind = p.being!.kind;
    for (const q of w.beings()) { if (q === p || !q.being!.self || !q.alive || q.being!.form || q.island !== p.island) continue; const much = bond(w, q, p) + (q.being!.self.pal === p.id ? 0.25 : 0); if (much > 0.34 && dist2(w.at(q), at) < 400) bereaved(w, q, p, much, at); }
    if (!isBeast(p) || isWild(p)) return false; const said = waysOf(s), fond = Object.keys(p.ties ?? {}).map((id) => alive(w, id)).filter((q): q is Person => !!q && !q.being && !q.visitor && q.island === p.island && q.id !== by?.id && w.age(q) >= 4).map((q) => ({ q, n: bond(w, p, q) + (q.id === s.dear ? 0.3 : 0) })).filter((x) => x.n > (kind === 'hen' ? 0.75 : 0.5)).sort((a, b) => b.n - a.n).slice(0, 3);
    for (const { q } of fond) { const dear = q.id === s.dear, words = cap(spoken(w, q, p)); w.remember(q, words + (q.knows[p.id] ? '' : ' that I used to feed') + ' is dead.' + (said.length ? ' ' + tale(said) : ''), { salience: dear ? 0.7 : 0.5, cues: [kind, 'animals', ...(p.named ? [p.name] : [])] }); stir(w, q, dear ? -0.3 : -0.12, (q.knows[p.id] ? 'the ' + kind + ' ' + q.knows[p.id] : 'a ' + kind + ' you were fond of') + ' is dead', { how: 'loss' }); }
    return true;
  };
  KNOWN.signs = (w, viewer, p) => {
    const s = p.being!.self; if (!s || !isBeast(p) || !p.alive || w.age(viewer) < 4) return []; const out: string[] = [], b = viewer.id === s.dear ? 1 : p.ties?.[viewer.id] ? bond(w, p, viewer) : 0; if (viewer.id === s.dear) out.push('it holds to you more than to anybody'); else if (b < -0.22) out.push('it keeps away from you'); else if (b > 0.45) out.push('it knows you');
    if (s.want?.k === 'mourn' && w.now - s.want.t < 3 * DAY) out.push('it hardly stirs and does not care for its food'); else if (viewer.island === p.island || viewer.knows[p.id]) out.push(...waysOf(s, 2)); return out.slice(0, 3);
  };
}
/** "It used to follow people about." */
const PAST: [RegExp, string][] = [[/^follows/, 'follow'], [/^never strays/, 'never stray'], [/^keeps/, 'keep'], [/^wanders/, 'wander'], [/^is /, 'be '], [/^picks/, 'pick'], [/^steals/, 'steal'], [/^stands and watches/, 'stand and watch'], [/^lies about most/, 'lie about most'], [/^lies about and does/, 'lie about and'], [/^always goes/, 'always go'], [/^thinks/, 'think'], [/^shies/, 'shy'], [/^digs/, 'dig'], [/^goes/, 'go']];
const tale = (l: string[]): string => 'It used to ' + l.map((x) => { for (const [from, to] of PAST) if (from.test(x)) return x.replace(from, to); return x; }).join(' and ') + '.';

// ---------------------------------------------------------------- for the owner's page
const refOf = (w: World, id: Id, as?: string): AnimalPerson => { const q = w.person(id); return { id, name: q ? (q.being ? (q.named ? q.name : '') : q.name) : as ?? '', ...(q?.being && !q.being.was ? { kind: kindSaid(q) } : !q && !as ? { kind: 'an animal' } : {}), alive: !!q?.alive }; };
const kindSaid = (p: Person): string => beastOf(p.being!.form)?.name ?? (p.being!.kind === 'warden' ? 'a warden' : 'a ' + p.being!.kind);
export function animalView(w: World, p: Person): AnimalView | undefined {
  if (!ANIMALS.on || !p.being || p.being.was || p.being.kind === 'monster' && !beastOf(p.being.form)) return undefined; const s = selfOf(w, p), who = new Set([...Object.keys(p.ties ?? {}), ...s.m.flatMap((m) => (m.who ? [m.who] : []))]), ties = [...who].flatMap((id) => { const q = alive(w, id); return q ? [{ q, v: bond(w, p, q) }] : []; }).sort((a, b) => b.v - a.v);
  const first = ties.filter((x) => x.q.id === s.dear || x.q.id === s.pal), loves = [...first, ...ties.filter((x) => !first.includes(x) && x.v > 0.4)].slice(0, 6).map((x) => ({ who: refOf(w, x.q.id), how: x.q.id === s.dear ? 'dear' as const : x.q.id === s.pal ? 'pal' as const : 'likes' as const, v: Math.round(x.v * 100) / 100 }));
  if (s.pal && alive(w, s.pal) && !loves.some((x) => x.who.id === s.pal)) loves.push({ who: refOf(w, s.pal), how: 'pal', v: 0.3 });
  return {
    kind: kindSaid(p), ...(p.named ? { named: true as const } : {}), ...(isBeast(p) && isWild(p) ? { wild: true as const } : {}), nature: LEANS.map((k) => ({ k, v: s.n[k] })), loves, ...(s.foe && alive(w, s.foe) ? { foe: refOf(w, s.foe) } : {}), fears: [...(s.dread ? [{ dread: s.dread }] : []), ...ties.filter((x) => x.v < -0.2).slice(-3).reverse().map((x) => ({ who: refOf(w, x.q.id), v: Math.round(x.v * 100) / 100 }))],
    game: s.game, ...(s.want ? { want: { k: s.want.k, ...(s.want.who ? { who: refOf(w, s.want.who, s.want.as) } : {}), t: s.want.t } } : {}), ...(s.at && s.at.untilT >= w.now - HOUR ? { now: s.at.k } : {}), did: shares(s).slice(0, 6).map((x) => ({ k: x.k, share: Math.round(x.share * 100) / 100 })),
    remembers: [...s.m].map((m) => ({ m, l: left(w, s, m) })).filter((x) => x.l > 0.08).sort((a, b) => b.m.w * b.l - a.m.w * a.l || b.m.t - a.m.t).filter((x, i, l) => l.slice(0, i).filter((y) => y.m.k === x.m.k).length < 4).slice(0, 12).map(({ m, l }) => ({ k: m.k, t: m.t, n: m.n, left: Math.round(l * 100) / 100, ...(m.w >= 0.85 ? { life: true as const } : {}), ...(m.who ? { who: refOf(w, m.who, m.as) } : {}) })),
  };
}
/** Every animal and creature there is, the villages' own first. */
export const animalRows = (w: World): AnimalRow[] => (!ANIMALS.on ? [] : w.beings().filter((p) => p.alive && !p.being!.was && (p.being!.kind !== 'monster' || beastOf(p.being!.form))).map((p) => ({ id: p.id, name: p.named ? p.name : '', kind: kindSaid(p), island: w.store.meta.sites.find((s) => s.id === p.island)?.label ?? '', age: Math.floor(w.age(p)), ...(isBeast(p) ? (isWild(p) ? { wild: true as const } : {}) : {}), nature: marked(selfOf(w, p).n, 2), pos: w.at(p) })).sort((a, b) => Number(!!b.name) - Number(!!a.name) || a.kind.localeCompare(b.kind)));
