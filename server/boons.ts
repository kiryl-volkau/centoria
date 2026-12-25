// What somebody received at the giving: an ability of their own with a bound that they know and a cost that they do not.
// It is a small program put together from stock.ts and run like any other by programs.ts. People find out what it costs by what they see.
import { HOUR, MINUTE, type Id, type Vec3 } from '../shared/units.ts';
import type { Person, Thing } from './state.ts';
import type { World } from './world.ts';
import { part } from './parts.ts';
import { DIVINE } from './divine-switch.ts';
import { STRANGE } from './strange-switch.ts';
import { giveTo, takeAway, useOwn, PROGRAMS, type Aimed } from './programs.ts';
import { BOUNDS, COSTS, DEEDS, PRELUDE, type Bound, type Call, type Cost, type Deed } from './stock.ts';
import { VERBS, cap, placeOf, resolve } from './verbs.ts';
import { inFray } from './fight.ts';
import { id, spot, type Habit } from './habit.ts';
import { soulOf, stir } from './soul.ts';
import { tieOf } from './ties.ts';
import { MODS } from './modules-switch.ts';
import type { Module } from '../shared/module.ts';
import { chance, dist2, newId } from './util.ts';
import type { Source, Way } from '../shared/strange.ts';

/** Off in a world that does not name it. While it is off nothing here is read, changed or shown, also when a world is opened. */
export const RITE = part('rite', 'CENTORIA_RITE');
export const working = (): boolean => RITE.on && PROGRAMS.on;
/** Kept with the person. The program holds what it did and is still to do. */
export interface Boon {
  prog: Id; /** It is a module: the invention that holds it, and the act that is done when they reach for it. */ mod?: Id; act?: string; /** Deed, variant and cost, so that no two among the living are the same. */ key: string; name: string; can: string; bound: string; sign: string; hue: number; tier: 0 | 1 | 2 | 3; aim: Deed['aim']; when: Call; limit: string;
  t: number; how: 'church' | 'alone' | 'other'; /** How it came to them when not at an altar, and from whom. */ way?: Way; from?: Id; source?: Source; /** What they take it for, until it has shown itself. */ says?: string; saysRu?: string; /** What a page said is asked for it. */ warned?: string; grant?: Id; hidden?: boolean; /** Words of a price that harms others. */ grim?: string[]; /** Hours in which they showed it to somebody. */ pupils?: Record<Id, number>; ru?: Invented['ru']; site: Id; tires: number; rest: number; readyT: number; uses: number; usedT?: number; goneT?: number; own?: true; tells?: Record<string, string>;
  /** How many costs have come due so far, the latest of them, and what the bearer knows of it. */
  dues: number; due: { t: number; what: string; text: string; who?: Id; seen: number }[]; found: Record<string, { text: string; n: number }>; unseen?: { what: string; who: Id }[]; /** Laid down to have empty hands, when, and not taken up again yet. */ laid?: { t: number; ids: Id[] };
}
const REST = [4, 10, 30, 3 * 96], TIRES = [10, 20, 34, 60], GREAT = 25;

// ------------------------------------------------------------ words
const fill = (s: string, v: readonly string[]): string => s.replace(/\$(\d)/g, (_, i: string) => v[Number(i) - 1] ?? '');
export const mine = (s: string): string => s.replace(/\{(yourself|yours|your|you)\}/g, '$1');
/** The same words about somebody else. */
export const theirs = (s: string): string => s.replace(/\b(of|before|around|beside|to|towards|near|with|from) \{you\}/g, '$1 them').replace(/\{your\}/g, 'their').replace(/\{yours\}/g, 'theirs').replace(/\{yourself\}/g, 'themselves').replace(/\{you\}/g, 'they');

// ------------------------------------------------------------ choosing
interface Pick { deed: Deed; v: readonly string[]; cost: Cost; bound: Bound; key: string }
const keyOf = (d: Deed, v: readonly string[]): string => d.id + (v.length ? ':' + v[0] : '');
/** What a life so far and a nature lean to. */
const TRADES: [RegExp, string][] = [[/heal|care/, 'care'], [/smith|carpent|mend|pott|weav|mason/, 'craft hands'], [/garden|farm/, 'growing'], [/fish|sail/, 'water'], [/herd/, 'beast'], [/guard|knight|soldier/, 'fight'], [/cook|bak/, 'food'], [/priest/, 'light dead'], [/story|sing|music/, 'sound'], [/teach|record|clock/, 'give light'], [/hunt/, 'way beast']];
const FEARED: [RegExp, string][] = [[/water|sea/, 'water sky'], [/fire/, 'fire'], [/dark/, 'dark'], [/graves|dead/, 'dead'], [/old/, 'body'], [/temper|blood/, 'fight'], [/dogs/, 'beast'], [/winter/, 'food']];
function leanings(w: World, p: Person): [suits: Set<string>, odds: Set<string>] {
  const s = soulOf(w, p), t = s.temper, yes = new Set<string>(), not = new Set<string>(), add = (set: Set<string>, l: string): void => { for (const x of l.split(' ')) set.add(x); };
  for (const [re, l] of TRADES) if (p.trade && re.test(p.trade)) add(yes, l);
  for (const [re, l] of FEARED) if (re.test(s.fear)) add(not, l);
  if (t.fire > 0.35) { add(yes, 'fight fire'); add(not, 'care'); } else if (t.fire < -0.35) { add(yes, 'care growing'); add(not, 'fight fire'); }
  if (t.give > 0.35) add(yes, 'give'); else if (t.give < -0.35) { add(yes, 'dark'); add(not, 'give'); }
  if (t.nerve < -0.35) { add(yes, 'dark'); add(not, 'fight dead'); }
  if (t.wonder > 0.35) add(yes, 'way sky'); if (t.hands > 0.35) add(yes, 'hands craft'); if (t.light > 0.35) add(yes, 'light sound');
  return [yes, not];
}
/** What comes a little more often to those of a people, by how much of it is in somebody. Nothing is closed to anybody. */
const LEAN: Record<string, string> = { elf: 'light growing beast way sound', dwarf: 'craft hands fire give', orc: 'body fight fire beast' };
const blood = (p: Person, d: Deed): number => { let n = 0; for (const [k, part] of Object.entries(p.look.blood ?? {})) for (const t of (LEAN[k] ?? '').split(' ')) if (t && d.tags.split(' ').includes(t)) n += 1.5 * part; return n; };
const draw = <T,>(all: readonly T[], weight: (x: T) => number, roll: number): T | undefined => { const n = all.map(weight), sum = n.reduce((a, b) => a + b, 0); let r = roll * sum; for (let i = 0; i < all.length; i++) if ((r -= n[i]!) < 0) return all[i]; return all.at(-1); };
const holders = (w: World): Person[] => w.living().filter((q) => q.boon && q.boon.goneT === undefined);
/** What was given at the altar, and what came to them in some other way. */
export const boonsOf = (p: Person): Boon[] => [p.boon, p.second, ...(p.granted ?? [])].filter((b): b is Boon => !!b);
/** How somebody reaches for it: what God gave stands beside the rest, and there may be several. */
export const MANNERS = ['granted', 'granted2', 'granted3', 'granted4', 'granted5', 'granted6'] as const;
export const MOST_GRANTED = MANNERS.length;
const mannerOf = (p: Person, b: Boon): string => (p.second === b ? 'found' : p.boon === b ? 'own' : MANNERS[Math.max(0, p.granted?.indexOf(b) ?? 0)]!);
/** How much of what is known of it can be read on their own body. */
export interface Came { way: Way; from?: Id; says?: string; saysRu?: string; warned?: string; /** God gave it, by this invention. */ grant?: Id; /** They do not know that they have it until it comes by itself. */ hidden?: boolean }
/** Which costs can go with a deed. A bell for the dead costs nothing, and whoever is called back always comes at a price. */
const costFor = (d: Deed) => (c: Cost): number => {
  if (c.needs === 'who' ? !['person', 'far', 'dead'].includes(d.aim) : c.needs !== undefined && c.needs !== d.fits) return 0;
  if ((c.from ?? 0) > d.tier || (c.upTo ?? 3) < d.tier || d.id === 'knell' && c.id !== 'none') return 0; return c.weight;
};
const greats = (w: World): Person[] => holders(w).filter((q) => q.boon!.tier === 3);
export const roomForGreat = (w: World, p: Person): boolean => { const l = greats(w); return l.length < Math.max(1, Math.floor(w.humans().length / GREAT)) && l.filter((q) => q.island === p.island).length < 2; };
/** Of these only one lives at a time: the great ones, and the one that has no price to tell it from another. */
const single = (d: Deed): boolean => d.tier > 2 || d.id === 'knell';
const heldBy = (all: Person[]) => { const n = new Map<string, number>(); for (const q of all) { const k = q.boon!.key.split('/')[0]!; n.set(k, (n.get(k) ?? 0) + 1); } return (d: Deed, v: readonly string[]): number => n.get(keyOf(d, v)) ?? 0; };
/** Mostly what fits a person, for one in five the very thing that does not. Few are great, and of those nobody alive has the same. The others come again with another price, the more seldom the more people have them. */
export function drawn(w: World, p: Person, salt: string | number = 0, only: (d: Deed) => boolean = () => true, costs: (c: Cost) => boolean = () => true): Pick {
  const roll = (k: string): number => chance(w.seed, p.id, 'boon', salt, k), all = holders(w), alike = heldBy(all);
  const room = roomForGreat(w, p), r = roll('tier'); let tier = r < 0.5 ? 0 : r < 0.82 ? 1 : r < 0.955 || !room ? 2 : 3;
  const [yes, not] = leanings(w, p), want = roll('odds') < 0.2 && not.size ? not : yes, free = (d: Deed): (readonly string[])[] => (d.of ?? [[]]).filter((v) => !single(d) || !alike(d, v)), rare = (d: Deed): number => { const l = free(d); return l.reduce((s, v) => s + 1 / (1 + 3 * alike(d, v)), 0) / l.length; };
  let some: Deed[] = []; for (let i = 0; i < 4 && !some.length; i++) { some = DEEDS.filter((d) => d.tier === tier && free(d).length && only(d)); if (!some.length) tier = [1, 2, 0, 1][tier]!; }
  if (!some.length) some = DEEDS.filter((d) => d.tier < 2 && only(d));
  const deed = draw(some, (d) => (1 + 3 * d.tags.split(' ').filter((t) => want.has(t)).length + blood(p, d)) * (d.id === 'raise' ? 3 : 1) * rare(d), roll('deed'))!, fewest = Math.min(...free(deed).map((x) => alike(deed, x))), l = free(deed).filter((x) => alike(deed, x) === fewest), v = l[Math.floor(roll('variant') * l.length)]!, had = new Set(all.map((q) => q.boon!.key)), open = COSTS.filter((c) => costs(c) && costFor(deed)(c) > 0), other = open.filter((c) => !had.has(keyOf(deed, v) + '/' + c.id)), fitting = other.length ? other : open;
  // A bound that would keep it from ever being used is not given.
  const senseless = (b: Bound): boolean => b.id === 'day' && deed.when === 'dark' || b.id === 'dark' && deed.when === 'field' || b.id === 'fast' && (deed.when === 'meal' || deed.when === 'thirst') || b.id === 'open' && deed.id === 'lamps', bound = deed.id === 'knell' ? BOUNDS[0]! : draw(BOUNDS, (b) => (senseless(b) ? 0 : b.weight), roll('bound'))!, cost = draw(fitting, costFor(deed), roll('cost'))!;
  return { deed, v, cost, bound, key: keyOf(deed, v) + '/' + cost.id };
}
const BY_COST = new Map(COSTS.map((c) => [c.id, c]));
const priced = (w: World, p: Person, d: Deed, v: readonly string[]): Cost => { const had = new Set(holders(w).filter((q) => q.id !== p.id).map((q) => q.boon!.key)), open = COSTS.filter((c) => costFor(d)(c) > 0), other = open.filter((c) => !had.has(keyOf(d, v) + '/' + c.id)); return draw(other.length ? other : open, costFor(d), chance(w.seed, p.id, 'cost', keyOf(d, v)))!; };
/** All that can be chosen for somebody now. For the page only. */
export function stock(w: World, p: Person): { key: string; name: string; says: string; tier: number; hides: string }[] {
  const out: ReturnType<typeof stock> = [], alike = heldBy(holders(w).filter((q) => q.id !== p.id));
  for (const d of DEEDS) for (const v of d.of ?? [[]]) { if (single(d) && alike(d, v)) continue; const c = priced(w, p, d, v); out.push({ key: keyOf(d, v) + '/' + c.id, name: cap(fill(d.name, v)), says: 'They can ' + theirs(fill(d.can, v)) + '.', tier: d.tier, hides: worded(w, p, d, c).hides }); }
  return out;
}
function chosen(w: World, p: Person, key: string): Pick | undefined {
  const [a = '', c = ''] = key.split('/'), [d, n] = a.split(':'), deed = DEEDS.find((x) => x.id === d), v = deed?.of ? deed.of.find((x) => x[0] === n) : []; if (!deed || !v) return undefined;
  const asked = BY_COST.get(c), cost = asked && costFor(deed)(asked) > 0 ? asked : priced(w, p, deed, v); return { deed, v, cost, bound: BOUNDS[0]!, key: keyOf(deed, v) + '/' + cost.id };
}
const nth = (n: string): string => n + (/1[123]$/.test(n) ? 'th' : n.endsWith('1') ? 'st' : n.endsWith('2') ? 'nd' : n.endsWith('3') ? 'rd' : 'th');
/** A cost with the numbers drawn for this bearer. */
function worded(w: World, p: Person, d: Deed, c: Cost): { hides: string; code: string; on: string } {
  const n = (c.numbers ?? []).map(([a, b], i) => String(a + Math.floor(chance(w.seed, p.id, d.id, c.id, i) * (b - a + 1)))), plain = c.hides.replace(/\$(\d)th/g, (_, i: string) => nth(n[Number(i) - 1]!));
  return { hides: fill(plain, n).replace(/\b1 (year|day|hour)s\b/g, '1 $1'), code: fill(c.code ?? '', n), on: fill(c.on ?? '', n) };
}
const CRAFTS = ['growing', 'timber', 'joining', 'measuring', 'weaving', 'cooking', 'care', 'teaching', 'writing', 'reckoning', 'fishing', 'shaping', 'smithing', 'herding', 'music', 'fighting', 'archery'];
/** The whole program, as it is kept and run. */
export function composed(w: World, p: Person, { deed: d, v, cost: c, bound }: Pick): { code: string; hides: string } {
  const { hides, code, on } = worded(w, p, d, c), craft = CRAFTS.reduce((a, b) => ((p.skills[b] ?? 0) > (p.skills[a] ?? 0) ? b : a)), later = [d.on && fill(d.on, v), on.replaceAll('{craft}', craft)].filter(Boolean).join(', ');
  return { hides, code: [PRELUDE, 'function deed(u) { ' + fill(d.code, v) + ' }', 'function cost(u, r, n) { ' + code + ' }', 'const on = { ' + later + ' };',
    'function use(u) { state.me = u.me.id; if (state.spent) return ""; ' + bound.code + ' const r = deed(u); if (!r) return ""; const n = (state.n = (state.n || 0) + 1); ' + (c.needs === 'who' ? 'if (r.who) ' : '') + 'cost(u, r, n); return ""; }'].join('\n') };
}

// ------------------------------------------------------------ given and taken
/** A program that a mind wrote for one person and that was tried out before, from invent.ts. */
export interface Invented { /** The whole of it, when it is more than a program. */ module?: Module; /** Of an ability from the stock that went over to somebody else, so that its habits go with it. */ key?: string; source?: Source; bound?: string; limit?: string; grim?: string[]; /** The same for the Keeper's page in Russian. */ ru?: { name: string; can: string; sign: string; hides: string; bound: string; tells: Record<string, string> }; name: string; can: string; sign: string; code: string; hides: string; tier: 0 | 1 | 2 | 3; aim: Deed['aim']; when: Call; /** What its owner sees when a price comes due, by the word the program has for it. */ tells: Record<string, string> }
export function bestow(w: World, p: Person, key?: string, how: Boon['how'] = 'other', made?: Invented, /** It did not come at a giving. Then it stands beside what they were given there. */ came?: Came): Boon | string {
  if (!working()) return 'Nothing is given in this world.'; if (!p.alive || p.being) return 'Only living people can have one.'; if (p.visitor) return 'A visitor receives it at the altar.'; if (w.age(p) < 16) return 'Nobody under sixteen can have one.';
  if (came?.grant ? (p.granted?.length ?? 0) >= MOST_GRANTED : false) return 'They have been given so much already that no more has room.';
  // A module does not take hold of everybody, not of somebody with child for one. At an altar the stock gives then, so that nobody goes home with an empty one.
  const whole = made?.module, m = whole && MODS.hold?.(w, p, made!.name, whole); if (whole && !m) { if (came) return 'It does not take hold of them now.'; made = undefined; }
  const x = made ? undefined : key ? chosen(w, p, key) : drawn(w, p, p.boon ? w.now : 0); if (!made && !x) return 'There is no such ability.'; if (!came?.grant && (came ? p.second : p.boon)) withdraw(w, p, true, came ? p.second : p.boon);
  const d = x?.deed, tier = made?.tier ?? d!.tier, all = made ?? { name: cap(fill(d!.name, x!.v)), can: fill(d!.can, x!.v), sign: fill(d!.sign, x!.v), aim: d!.aim, ...composed(w, p, x!) }, bound = made?.bound ?? x?.bound.says ?? '';
  const prog = giveTo(w, p, { id: newId('pg'), name: all.name, wish: 'the giving', code: all.code, says: ['They can ' + theirs(all.can) + '.', ...(bound ? [theirs(bound)] : [])], cannot: [], tires: came?.grant ? 6 : TIRES[tier]!, hides: all.hides ? [all.hides] : [], ...(came?.grant ? { grant: came.grant } : {}) });
  const b: Boon = { prog: prog.id, key: x?.key ?? made?.key ?? 'own:' + prog.id, name: all.name, can: all.can, bound, sign: all.sign, hue: d?.hue ?? Math.floor(chance(p.id, 'hue') * 360), tier, aim: all.aim, when: made?.when ?? d!.when, limit: made?.limit ?? x?.bound.id ?? 'free', t: w.now, how, site: p.island, tires: came?.grant ? 6 : TIRES[tier]!, rest: came?.grant ? 10 * MINUTE : REST[tier]! * HOUR, readyT: came?.grant ? w.now : w.now + 2 * MINUTE, uses: 0, dues: 0, due: [], found: {}, ...(made ? { own: true as const, tells: made.tells, ...(made.source ? { source: made.source } : {}), ...(made.grim ? { grim: made.grim } : {}), ...(made.ru ? { ru: made.ru } : {}) } : {}), ...(came ?? {}) }; if (m) { b.mod = m; const a = whole!.acts[0]; if (a) b.act = a.id; b.when = 'never'; } if (came?.grant) { p.granted = [...(p.granted ?? []), b]; w.touch(p); return b; } if (came) p.second = b; else p.boon = b;
  const said = 'You know since this moment that you can ' + mine(b.says ?? all.can) + '.' + (bound && !b.says ? ' ' + mine(bound) : '') + (b.warned ? ' ' + b.warned : ''); w.tell(p, said); w.remember(p, said, { salience: 1 }); w.touch(p); if (how === 'other') w.interrupt(p, 'always'); return b;
}
/** The same ability for somebody else, with the price it has. Nothing of what it has done so far goes with it. */
export function copied(w: World, b: Boon): Invented | undefined { const x = w.store.t.program.get(b.prog); const module = b.mod ? w.store.t.strange.get(b.mod) : undefined; return x && { ...(module?.is === 'wish' && module.mod ? { module: module.mod } : {}), name: b.name, can: b.can, sign: b.sign, code: x.code, hides: x.hides?.[0] ?? '', tier: b.tier, aim: b.aim, when: b.when, tells: b.tells ?? BY_COST.get(b.key.split('/')[1] ?? '')?.found ?? {}, bound: b.bound, limit: b.limit, source: b.source ?? 'stock', ...(b.key.startsWith('own:') ? {} : { key: b.key }), ...(b.grim ? { grim: b.grim } : {}), ...(b.ru ? { ru: b.ru } : {}) }; }
/** What it did stays, what was still to come does not happen. */
export function withdraw(w: World, p: Person, quiet = false, b = p.boon): boolean {
  if (!working() || !b) return false; takeAway(w, b.prog); if (b.mod) MODS.drop?.(w, p, b.mod); if (p.second === b) p.second = undefined; else if (p.boon === b) p.boon = undefined; else p.granted = p.granted && p.granted.length > 1 ? p.granted.filter((x) => x !== b) : undefined; w.touch(p); if (quiet) return true;
  const said = 'You can no longer ' + mine(b.can) + '. It does not come any more.'; w.tell(p, said); w.remember(p, said, { salience: 1 }); w.interrupt(p, 'always'); return true;
}
/** What they know of it themselves, for who they are. */
const SINCE: Record<Way, string> = { given: 'Since the giving', page: 'Since you read of it', touch: 'Since you touched that thing', dream: 'Since a dream', accident: 'Since a day when something went otherwise than you meant', taught: 'Since you were shown how', taken: 'Since you took it from somebody', dying: 'Since somebody died beside you', machine: 'Since something came out of a machine', caught: 'Since your body changed', program: 'Since a day when it was suddenly in you', wish: 'Since a day when it was suddenly in you' };
export const boonLines = (p: Person): string[] => (working() ? boonsOf(p).flatMap((b) => linesOf(p, b)) : []);
function linesOf(p: Person, b: Boon): string[] {
  if (b.hidden) return []; const since = SINCE[b.way ?? 'given'], can = b.says ?? b.can; if (b.goneT !== undefined) return [since + ' you could ' + mine(can) + '. It no longer comes.'];
  return [since + ' you can ' + mine(can) + '.' + (p.boon === b ? '' : ' You reach for it with manner ' + mannerOf(p, b) + '.') + (b.bound && !b.says ? ' ' + mine(b.bound) : '') + (b.warned ? ' ' + b.warned : '') + (b.tier > 1 ? ' It empties you, and it is slow to return.' : '') + (b.uses ? ' You have done it ' + (b.uses === 1 ? 'once.' : b.uses < 6 ? 'a few times.' : 'many times.') : ' You have not done it yet.'),
    ...Object.values(b.found).map((f) => 'This happened after it' + (f.n > 2 ? ', more than twice' : f.n > 1 ? ', twice' : '') + ': ' + f.text)];
}

// ------------------------------------------------------------ use
const refused = (b: Boon, w: World, p: Person): string | undefined => (b.goneT !== undefined ? 'It does not come any more.' : b.readyT > w.now ? 'It does not come again so soon.' : p.body.energy < b.tires + 2 ? 'You are too worn out for it.' : undefined);
/** Called when somebody reached for something and it did not come, or it came. Filled in by finds.ts. */
export const AFTER: { missed?: (w: World, p: Person, b: Boon) => void; came?: (w: World, p: Person, b: Boon, q?: Person) => void } = {};
function useBoon(w: World, p: Person, ref: string | undefined, text: string, b: Boon): string {
  const prog = w.store.t.program.get(b.prog), no = refused(b, w, p); if (no || !prog) return no ?? 'It does not come any more.';
  const aim = resolve(p, ref), at = placeOf(w, p, ref), q = w.person(aim), st = aim ? w.store.t.structure.get(aim) : undefined, a: Aimed | undefined = at && { pos: q ? w.at(q) : st?.pos ?? at, ...(q ? { person: q, id: q.id } : aim ? { id: aim } : {}) }, me = w.at(p);
  if (a && !q && b.grant && b.aim === 'person') return 'That is meant for somebody, and this is nobody.';
  if (a && ['person', 'dead', 'thing'].includes(b.aim) && !b.key.startsWith('fetch') && dist2(a.pos, me) > 5) return 'You have to be beside them for it.'; if (a && dist2(a.pos, me) > 60 && !b.key.startsWith('step')) return 'That is too far away.';
  // At first it often does not come, as with anything that has to be learned.
  const miss = !b.grant && b.uses < 12 && chance(w.seed, p.id, w.now, 'miss') < 0.35 * Math.exp(-b.uses / 4);
  // Who did it is told by programs.ts when it comes.
  w.effect({ kind: 'rite', stage: 'worked', pos: me, person: p.id, hue: b.hue, tier: b.tier, durationMs: miss ? 900 : 2600, ...(a ? { target: a.pos } : {}) });
  w.happen({ kind: 'boon.used', filter: 'people', text: p.name + (miss ? ' reached for what they were given, and it did not come' : ' did what they were given to do: ' + b.name), people: [p.id], pos: me }, { sight: 40, salience: b.tier > 1 ? 0.6 : 0.2, tell: (v, seen) => (miss && seen && v.id !== p.id ? cap(w.nameFor(v, p)) + ' holds out a hand, and nothing happens.' : null) });
  if (miss) { p.body.energy = Math.max(0, p.body.energy - b.tires / 2); b.readyT = w.now + HOUR; b.uses++; w.touch(p); AFTER.missed?.(w, p, b); return 'You reached for it, and it did not come.'; }
  const r = useOwn(w, p, prog, a, text); if (!r.facts.length) { b.readyT = w.now + 30 * MINUTE; w.touch(p); return 'Nothing came of it.'; }
  // Now they have seen for themselves what it does.
  if (b.says) { const other = b.says !== b.can; b.says = undefined; if (other) { const s = 'It was not what was written of it. What you can do is this: ' + mine(b.can) + '.' + (b.bound ? ' ' + mine(b.bound) : ''); w.tell(p, s); w.remember(p, s, { salience: 0.95 }); } }
  if (b.hidden) { b.hidden = undefined; const s = 'It came from you, without your having wanted it. You can ' + mine(b.can) + '.'; w.tell(p, s); w.remember(p, s, { salience: 0.95 }); }
  b.uses++; b.usedT = w.now; b.readyT = w.now + b.rest * (0.6 + 0.4 * Math.exp(-b.uses / 20)); w.touch(p);
  const did = 'You did what you were given to do, and it came.' + (q && q.id !== p.id ? ' It was for ' + w.nameFor(p, q) + '.' : ''); w.remember(p, did, { salience: b.uses < 3 ? 0.8 : 0.3 }); stir(w, p, b.uses < 3 ? 0.25 : 0.05, 'what you were given came when you reached for it', { how: 'pride' }); notice(w, b.prog); AFTER.came?.(w, p, b, q); return did;
}
let taught = false;
/** Adds what was given to the verb for gifts. Called when a world with the rite is opened. */
export function teachVerb(): void {
  if (taught) return; taught = true; const g = VERBS.gift, { offered, begin, finish } = g; g.manners = [...g.manners!, 'own', ...(STRANGE.on ? ['found'] : [])]; if (!g.fields.includes('text')) g.fields = [...g.fields, 'text'];
  g.means += ' Manner own is what you received at the giving. Target is who or what it is meant for, text a name where one is needed.' + (STRANGE.on ? ' Manner found is what came to you in some other way.' : '');
  g.offered = (w, p) => offered(w, p) || working() && !p.being && boonsOf(p).some((b) => b.goneT === undefined);
  const which = (p: Person, manner: string | undefined): Boon | undefined => (!working() ? undefined : manner === 'found' ? p.second : manner === 'own' ? p.boon : p.granted?.[MANNERS.indexOf(manner as 'granted')]), ours = (m: string | undefined): boolean => m === 'own' || m === 'found' || MANNERS.includes(m as 'granted');
  g.begin = (w, p, s) => { if (!ours(s.manner)) return begin(w, p, s); const b = which(p, s.manner); return !b ? 'That is not in you.' : refused(b, w, p) ?? { ms: 2500, anim: 'cast' }; };
  g.finish = (w, p, s, a) => { if (!ours(s.manner)) return finish?.(w, p, s, a); const b = which(p, s.manner); return b ? useBoon(w, p, s.target, s.text ?? '', b) : 'That is not in you.'; };
}

// ------------------------------------------------------------ what it costs
const foundBy = (b: Boon, what: string): string => b.tells?.[what] ?? BY_COST.get(b.key.split('/')[1] ?? '')?.found[what] ?? 'Something came of it.';
/** A program ran. What came due is written down, and whoever could see it knows. */
export function notice(w: World, prog: Id | undefined): void {
  if (!working() || !prog) return; const x = w.store.t.program.get(prog), p = x?.owner ? w.person(x.owner) : undefined, b = p && boonsOf(p).find((y) => y.prog === prog); if (!p || !b || !x?.state?.includes('"dues"')) return;
  const s = JSON.parse(x.state) as { dues?: number; due?: { t: number; what: string; who?: Id; n: number }[] }; if ((s.dues ?? 0) <= b.dues) return;
  for (const d of s.due ?? []) {
    if (d.n <= b.dues) continue; const q = w.person(d.who), text = foundBy(b, d.what).replace('{who}', q?.name ?? 'somebody'), at = w.at(q ?? p), seen = w.humans().filter((v) => v.id !== p.id && !v.asleep && w.canSee(v, at, 50)).length;
    if (d.what === 'spent') b.goneT = w.now; b.due = [...b.due, { t: d.t, what: d.what, text, ...(d.who ? { who: d.who } : {}), seen }].slice(-20);
    w.store.emit({ kind: 'boon.due', filter: 'people', text: 'What ' + p.name + ' was given had its price', people: [p.id, ...(q ? [q.id] : [])], pos: at });
    if (!q) learned(w, p, b, d.what); else if (p.alive && !p.asleep && w.canSee(p, at, 80)) learned(w, p, b, d.what, q); else b.unseen = [...(b.unseen ?? []), { what: d.what, who: q.id }].slice(-12);
  }
  b.dues = s.dues!; w.touch(p);
}
function learned(w: World, p: Person, b: Boon, what: string, q?: Person): void {
  if (!p.alive || p.being) return; const text = foundBy(b, what).replace('{who}', q ? (q.being ? q.name : cap(w.called(p, q) ?? q.name)) : ''), f = b.found[what]; b.found[what] = { text, n: (f?.n ?? 0) + 1 }; w.touch(p); if (f && f.n >= 3) return;
  w.tell(p, text); w.remember(p, text, { salience: 0.95 }); stir(w, p, -0.25, 'what came after you did what you were given to do'); w.need(p);
}
/** Once a day: whom they meet, they see. */
export function meetings(w: World): void {
  for (const p of w.humans()) for (const b of boonsOf(p)) { if (!b.unseen?.length) continue; b.unseen = b.unseen.filter((u) => { const q = w.person(u.who); if (!q) return false; if (q.island !== p.island || q.alive && dist2(w.at(q), w.at(p)) > 60) return true; learned(w, p, b, u.what, q); return false; }); }
}

// ------------------------------------------------------------ by habit
const EAGER: Partial<Record<Call, number>> = { idle: 0.03, work: 0.12, sky: 0.05, dark: 0.3, worn: 0.4, field: 0.25, home: 0.5, dead: 0.35, foe: 0.85, fire: 0.9, hurt: 0.7, mine: 0.8, turned: 0.6, dear: 0.06, thing: 0.03, try: 0.05 };
/** Whoever has seen that it brings death to others does it only if they decide to. */
const GRIM = ['rises', 'comes'];
/** What is meant for a foe but harms nobody is tried out in quiet times too, or most of them would never see what they have. */
const CALM: Record<string, [Call, number]> = { ward: ['idle', 1], giant: ['idle', 1], lull: ['tired', 0.2] };
const foeOf = (w: World, p: Person): Person | undefined => inFray(w, p) ?? w.living().find((q) => q.being?.nature?.way === 'hunts' && dist2(w.at(q), w.at(p)) < 22 && w.canSee(p, w.at(q), 30));
/** Puts it in front of the next ordinary steps where the moment asks for it. Whoever has found out what it costs does it less often. */
export function given(w: World, p: Person, steps: Habit[]): Habit[] {
  // What was laid down is taken up again, also when something came between, and after three hours it is let be.
  for (const b of boonsOf(p)) if (b.laid && p.routine && !p.being && !p.asleep && !p.carriedBy && (p.routine.last['?laid'] ?? -1e12) + 5 * MINUTE < w.now && !steps.some((s) => s.verb === 'answer' || s.verb === 'propose') && !foeOf(w, p)) {
    const l = b.laid.ids.filter((x) => { const t = w.thing(x); return t && !t.gone && !t.held && !t.inside; }); if (!l.length || w.now - b.laid.t > 180 * MINUTE) { b.laid = undefined; w.touch(p); continue; }
    const near = l.filter((x) => dist2(w.thing(x)!.pos, w.at(p)) < 60); if (!near.length) continue; p.routine.last['?laid'] = w.now;
    return [...near.map((x): Habit => ({ verb: 'take', target: id(x) })), ...steps];
  }
  for (const b of boonsOf(p)) { const next = reached(w, p, steps, b); if (next !== steps) return next; } return steps; }
function reached(w: World, p: Person, steps: Habit[], b: Boon): Habit[] {
  if (!working() || !steps.length || b.goneT !== undefined || b.when === 'never' || GRIM.some((x) => b.found[x]) || b.grim?.some((x) => b.found[x]) || b.readyT > w.now || p.being || p.visitor || p.asleep || p.carriedBy || p.riding || p.posture === 'collapsed' || !p.routine || w.swimming(p) || p.body.energy < b.tires + 15 || steps.some((s) => s.verb === 'answer' || s.verb === 'propose' || s.verb === 'gift')) return steps;
  const l = p.routine.last, calm = b.when === 'foe' && !b.key.startsWith('own:') ? CALM[b.key.split(/[:/]/)[0]!] : undefined, when = calm && !foeOf(w, p) ? calm[0] : b.when, foe = when === 'foe' || when === 'fire', mark = p.boon === b ? '?given' : '?' + mannerOf(p, b); if (calm && when === 'idle' && p.inside) return steps; if ((l[mark] ?? -1e12) + (foe ? MINUTE : 20 * MINUTE) > w.now) return steps; l[mark] = w.now;
  if (chance(p.id, w.now, 'given') > (EAGER[when] ?? 0.5) * (when === b.when ? 1 : calm![1]) * (b.uses < 3 ? 1.5 : 1) * 0.55 ** Object.keys(b.found).length * (foe ? 1 : 1 + 0.4 * soulOf(w, p).temper.nerve)) return steps;
  const light = w.weather.daylight(w.now); if (b.limit === 'dark' && light > 0.3 || b.limit === 'day' && light < 0.35 || b.limit === 'open' && p.inside) return steps;
  // Whoever needs empty hands lays down what is in them. What they feel may make them forget the rest of what they were about, so the plan ends there and it is taken up at the next ordinary moment.
  const hands = b.limit === 'hands' ? w.held(p).filter((x) => !x.attached) : []; if (hands.length > 4) return steps;
  // What comes only in the dark finds its occasions there.
  const m = moment(w, p, b, b.limit === 'dark' && when !== 'dark' ? 1 : light, when); if (m && hands.length) { b.laid = { t: w.now, ids: hands.map((x) => x.id) }; w.touch(p); } return m ? [...(m.go ? [{ verb: 'go', target: m.go } as Habit] : []), ...hands.map((x): Habit => ({ verb: 'put', target: id(x.id) })), { verb: 'gift', manner: mannerOf(p, b), ...(m.ref ? { target: m.ref } : {}), ...(m.text ? { text: m.text } : {}) }, ...(hands.length ? [] : steps)] : steps;
}
interface Moment { ref?: string; go?: string; text?: string }
function moment(w: World, p: Person, b: Boon, light: number, when = b.when): Moment | undefined {
  const at = w.at(p), here = {}, deed = b.key.split(/[:/]/)[0]!, near = (ok: (q: Person) => boolean, r = 30): Person | undefined => w.humans().filter((q) => q.id !== p.id && !q.visitor && q.island === p.island && !q.asleep && ok(q) && dist2(w.at(q), at) < r).sort((x, y) => tieOf(p, y).warmth - tieOf(p, x).warmth)[0], to = (x: Id): Moment => ({ ref: id(x), go: id(x) });
  const whom = (ok: (q: Person) => boolean): Moment | undefined => { if (b.aim !== 'person') return ok(p) || near(ok, 6) ? here : undefined; const q = near(ok); return q && tieOf(p, q).warmth > -0.3 ? to(q.id) : undefined; };
  switch (when) {
    case 'meal': return whom((q) => q.body.food < 68);
    case 'thirst': return whom((q) => q.body.water < 62) ?? (p.body.water < 55 ? here : undefined);
    case 'cold': return whom((q) => q.body.warmth < 70);
    case 'tired': return b.aim === 'self' ? (p.body.energy < 60 ? here : undefined) : whom((q) => q.body.energy < 42);
    case 'hurt': return whom((q) => q.body.impairments.length > 0 || q.body.vitality < 85);
    case 'mine': return p.body.impairments.length || p.body.vitality < 85 ? here : undefined;
    case 'dark': return light < 0.25 ? here : undefined;
    case 'sky': { const s = w.weather.at(w.now, at[0], at[2]); return light > 0.4 && (b.key.startsWith('sky:clear') ? s.rain > 0.3 : b.key.startsWith('sky:still') ? s.windSpeed > 9 : s.rain < 0.05) ? here : undefined; }
    case 'worn': { const x = w.around(at, 14).find((o) => o.wear > 0.35 && !o.held && !o.inside && !o.gone && !o.lock?.locked && !/\.(desk|screen|seat|bench|saw)$/.test(o.id)); return x && to(x.id); }
    case 'field': {
      if (light < 0.4) return undefined; if (deed === 'crop') return p.inside ? undefined : { ref: spot(at[0] + 1.5, at[2] + 1.5) };
      let best: { x: number; z: number } | undefined, d = 40; for (const x of w.store.t.plant.values()) if (!x.ripe && x.yields > 0 && x.growth < 0.9) { const n = Math.hypot(x.x - at[0], x.z - at[2]); if (n < d) { d = n; best = x; } }
      const s = best && w.space.stand(best.x, best.z, 3); return s && { ref: spot(best!.x, best!.z), go: spot(s[0], s[1]) };
    }
    case 'fire': for (const c of w.store.t.cell.values()) if (c.fire > 0.05 && Math.hypot(c.x - at[0], c.z - at[2]) < 40) return { ref: spot(c.x, c.z) }; return undefined;
    case 'foe': { const f = foeOf(w, p); if (!f?.alive || !f.being && w.age(f) < 13) return undefined; /* Fire is for what hunts people, the change into a beast for a person they are at odds with. */ if (deed === 'blaze') return f.being ? { ref: spot(w.at(f)[0], w.at(f)[2]) } : undefined; if (deed === 'curse' && (f.being || f.visitor || tieOf(p, f).warmth > -0.2)) return undefined; return b.aim === 'self' || b.aim === 'place' || deed === 'shield' ? here : f.being && deed === 'lull' ? undefined : { ref: id(f.id) }; }
    case 'turned': { const q = w.living().find((x) => x.being?.was && x.id !== p.id && x.island === p.island && dist2(w.at(x), at) < 45); return q && { ref: id(q.id) }; }
    case 'dear': {
      if (light < 0.3) return undefined; const fond = (q: Person): boolean => tieOf(p, q).warmth > 0.35, old = (q: Person): boolean => fond(q) && w.age(q) >= 50;
      if (deed === 'bring') { const q = w.humans().find((x) => x.id !== p.id && x.island === p.island && !x.asleep && w.age(x) >= 16 && fond(x) && dist2(w.at(x), at) > 60); return q && { text: q.name }; }
      const q = near((x) => (deed === 'young' || deed === 'years' ? old(x) : fond(x) && w.age(x) >= 13 && (deed !== 'stir' || !x.gifts.some((g) => b.key.startsWith('stir:' + g.family)))), 25); return q && to(q.id);
    }
    case 'thing': {
      const from = deed === 'become' ? DEEDS.find((d) => d.id === deed)!.of!.find((v) => b.key.startsWith('become:' + v[0] + '/'))?.[4]?.split(' ') : undefined;
      const mine_ = (o: Thing): boolean => o.owner === p.id || !o.owner && !o.household, fits = (o: Thing): boolean => (deed === 'become' ? !!from?.includes(o.model) : deed === 'vanish' ? o.wear > 0.6 : ['jar', 'bowl', 'box', 'basket', 'stool', 'lantern', 'bench'].includes(o.model));
      const x = w.around(at, 12).find((o) => !o.held && !o.inside && !o.gone && !o.fixed && !o.attached && !o.text && !o.lock && o.mass < 40 && mine_(o) && fits(o) && !/\.(desk|screen|seat|bench|saw)$/.test(o.id)); return x && (deed === 'fetch' ? { ref: id(x.id) } : to(x.id));
    }
    case 'try': { if (deed === 'knell' && b.uses > 0 || p.inside && deed !== 'knell') return undefined; return near((q) => tieOf(p, q).closeness < 0.6, 14) ? undefined : here; }
    // Those they miss, by the grave, not strangers and not those who died long ago.
    case 'dead': {
      if (light < 0.2 && b.limit !== 'dark') return undefined; let grave: Vec3 | undefined, most = 0.5;
      for (const q of w.dead()) { if (q.being || q.laid?.how !== 'grave' || q.island !== p.island || w.now - (q.diedT ?? 0) > 12 * w.year) continue; const t = tieOf(p, q), n = (p.partners.includes(q.id) || p.parents.includes(q.id) || q.parents.includes(p.id) ? 2 : 0) + t.closeness + t.warmth; if (n <= most) continue; const s = [...w.store.t.structure.values()].find((x) => x.holds === q.id); if (s) { most = n; grave = s.pos; } }
      const s = grave && w.space.stand(grave[0], grave[2], 3); return s && { ref: spot(grave![0], grave![2]), go: spot(s[0], s[1]) };
    }
    case 'home': { const h = p.home ? w.store.t.structure.get(p.home) : undefined, d = h ? dist2(h.pos, at) : 0; return h && h.island === p.island && d > 45 && d < 380 && (light < 0.4 || chance(p.id, w.now, 'way') < 0.2) ? { ref: id(h.id) } : undefined; }
    case 'work': { if (light < 0.4) return undefined; if (b.aim !== 'person') return p.inside && deed === 'dig' ? undefined : here; const q = near((x) => w.age(x) >= 12, 25); return q && tieOf(p, q).warmth > 0.1 ? to(q.id) : undefined; }
    case 'idle': return b.aim === 'place' ? { ref: spot(at[0] + 3 * Math.sin(p.yaw), at[2] + 3 * Math.cos(p.yaw)) } : here;
    default: return undefined;
  }
}
