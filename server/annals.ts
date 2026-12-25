// What the journal adds up to: who did how much in which year, what somebody who was away would want to know, and two villages side by side.
// It reads the record once and from then on only what is new, so a world of any age answers at once. It never writes, and another process may use it on a running world.
import type { DatabaseSync } from 'node:sqlite';
import { DAY, type Id } from '../shared/units.ts';
import type { CompareRow, CompareView, NewsTheme } from '../shared/api.ts';
import type { EventRecord, Person, Site } from './state.ts';

/** What makes an entry news, and how much it weighs. A kind that is not here is everyday life. */
const NEWS: Record<string, [NewsTheme, number]> = {
  'person.died': ['lives', 4], 'person.born': ['lives', 3], 'birth.lost': ['lives', 5],
  'offer.agreed': ['bonds', 3.5], 'household.parted': ['bonds', 6],
  'structure.raised': ['built', 3], 'thing.joined': ['built', 4], 'bench.made': ['built', 6], 'device.wired': ['built', 5], 'firmware.installed': ['built', 7], 'firmware.replaced': ['built', 7], 'release.deployed': ['built', 7], 'repository.created': ['built', 4],
  'text.written': ['words', 4], 'text.revised': ['words', 4], 'text.copied': ['words', 4], 'text.bound': ['words', 5], 'text.issued': ['words', 6], 'text.disputed': ['words', 7], 'text.restricted': ['words', 5], 'document.saved': ['words', 4], 'post.published': ['words', 3], 'mail.sent': ['words', 2],
  'group.founded': ['circles', 8], 'order.founded': ['circles', 9], 'order.squire': ['circles', 3], 'order.ended': ['circles', 8], 'knight.made': ['circles', 8], 'knight.disgraced': ['strange', 8], 'mastery.proven': ['circles', 6], 'mastery.pupil': ['circles', 2.5], 'form.made': ['circles', 5], 'form.lost': ['circles', 6], 'form.stolen': ['strange', 5], 'form.botched': ['strange', 4], 'duel.fought': ['strange', 5], 'thing.named': ['built', 4], 'group.appointed': ['circles', 5], 'office.taken': ['circles', 4], 'group.joined': ['circles', 2], 'group.left': ['circles', 3], 'skill.taught': ['circles', 3], 'skill.learned': ['circles', 2], 'skill.improved': ['circles', 5], 'skill.found': ['circles', 7], 'skill.lost': ['circles', 7], 'text.lost': ['words', 6],
  'place.settled': ['lands', 9], 'place.named': ['lands', 5], 'place.reached': ['lands', 6], 'mechanism.moved': ['lands', 8], 'word.guessed': ['lands', 0.8],
  'person.killed': ['strange', 10], 'fight.struck': ['strange', 7], 'fight.shot': ['strange', 7], 'fight.yielded': ['strange', 5], 'fight.called': ['strange', 6], 'fight.warned': ['strange', 4], 'quarrel.blows': ['strange', 5], 'quarrel.ring': ['strange', 4], 'quarrel.inherited': ['strange', 6], 'quarrel.amended': ['bonds', 3], 'law.judged': ['circles', 5], 'law.enforced': ['circles', 6], 'custom.changed': ['circles', 7], 'warden.warned': ['strange', 6], 'warden.barred': ['strange', 6], 'warden.returned': ['strange', 5], 'person.collapsed': ['strange', 3], 'gift.drawn': ['strange', 3], 'gift.used': ['strange', 3], 'gift.found': ['strange', 3], 'gift.felt': ['strange', 4], 'power.used': ['strange', 3],
  'realm.known': ['lands', 9], 'rule.claimed': ['circles', 9], 'rule.crowned': ['circles', 9], 'rule.inherited': ['circles', 8], 'rule.regent': ['circles', 7], 'rule.grown': ['circles', 7], 'rule.vacant': ['circles', 7], 'rule.ended': ['circles', 9], 'rule.denied': ['circles', 6], 'rule.warned': ['strange', 6], 'rule.risen': ['strange', 10], 'rule.decreed': ['circles', 5],
  'bond.arms': ['bonds', 5], 'bond.house': ['bonds', 4], 'bond.inherited': ['bonds', 3], 'bond.fled': ['strange', 6], 'bond.seized': ['circles', 5], 'land.seized': ['circles', 5], 'land.granted': ['circles', 3.5], 'work.claimed': ['circles', 7], 'work.taken': ['strange', 8], 'work.denied': ['circles', 5], 'work.opened': ['circles', 7], 'land.claimed': ['lands', 2], 'estate.inherited': ['lives', 2.5], 'law.fined': ['circles', 2], 'law.spared': ['circles', 3],
};
export const THEMES: readonly NewsTheme[] = ['lives', 'bonds', 'built', 'words', 'circles', 'lands', 'strange'];
export interface Note { e: EventRecord; theme: NewsTheme; weight: number }
/** A hearth in a house that stands already. */
export const isHearth = (e: EventRecord): boolean => e.kind === 'structure.raised' && e.text.includes(' built a hearth in ');

/** The lines of the comparison. The one who acted decides whose line it is. "hunt" stands for whatever was done to an animal. */
const is = (...kinds: string[]) => (k: string): boolean => kinds.includes(k), starts = (...s: string[]) => (k: string): boolean => s.some((x) => k.startsWith(x));
export const ROWS: readonly (readonly [key: string, group: CompareRow['group'], label: string, is: (kind: string) => boolean])[] = [
  ['births', 'life', 'Births', is('person.born')], ['deaths', 'life', 'Deaths', is('person.died')], ['homes', 'life', 'Homes made', is('home.made')], ['parted', 'life', 'Households ended', is('household.parted')], ['hurt', 'life', 'Hurt', is('person.hurt')], ['crossings', 'life', 'Journeys over the water', is('sea.crossed')],
  ['killed', 'quarrel', 'Killed by somebody', is('person.killed')], ['blows', 'quarrel', 'Blows and shots', is('fight.struck', 'fight.shot', 'contact.struck')], ['missed', 'quarrel', 'Blows turned aside or missed', is('fight.parried', 'fight.missed')], ['yielded', 'quarrel', 'Gave in', is('fight.yielded')], ['sparred', 'quarrel', 'Bouts for practice', is('fight.sparred')], ['duels', 'quarrel', 'Duels by agreed rules', is('duel.fought')], ['called', 'quarrel', 'Calls for a guard', is('fight.called')], ['wardens', 'quarrel', 'Stopped by a warden', (k) => k.startsWith('warden.') && k !== 'warden.returned'], ['seized', 'quarrel', 'Pushed or seized', is('contact.pushed', 'contact.held', 'contact.pulled')], ['hunts', 'quarrel', 'Hunts, shots and blows at animals', is('hunt')], ['wrongs', 'quarrel', 'Wrongs that were minded', is('quarrel.slighted', 'wrong.taken', 'wrong.reaped')], ['words', 'quarrel', 'Had words with somebody', is('quarrel.words')], ['brawls', 'quarrel', 'Went for somebody in a quarrel', is('quarrel.blows')], ['rings', 'quarrel', 'Settled in the ring', is('quarrel.ring')], ['amends', 'quarrel', 'Made good or asked for pardon', is('quarrel.amended', 'quarrel.pardoned')], ['judged', 'quarrel', 'Judgements', is('law.judged')], ['feuds', 'quarrel', 'Quarrels taken over from the dead', is('quarrel.inherited')],
  ['care', 'kindness', 'Embraces and care', (k) => k === 'contact.embraced' || k.startsWith('care.') && k !== 'care.interrupted'], ['gifts', 'kindness', 'Gifts to others', is('thing.given')], ['offers', 'kindness', 'Offers made', is('offer.made')], ['agreed', 'kindness', 'Offers accepted', is('offer.agreed')], ['declined', 'kindness', 'Offers declined', is('offer.declined')], ['taught', 'kindness', 'Lessons in a craft', is('skill.taught')],
  ['made', 'work', 'Things made', is('thing.made')], ['raised', 'work', 'Buildings and hearths finished', is('structure.raised')], ['repairs', 'work', 'Repairs', (k) => k.endsWith('.repaired')], ['food', 'work', 'Food gathered, caught or harvested', is('food.gathered', 'food.fished', 'food.harvested')],
  ['speech', 'mind', 'Spoken sentences', is('speech.said')], ['songs', 'mind', 'Songs', is('song.begun')], ['reading', 'mind', 'Texts read', is('text.read')], ['writing', 'mind', 'Texts written, changed or copied', is('text.written', 'text.revised', 'text.copied')], ['aims', 'mind', 'Own resolutions', is('person.resolved')], ['groups', 'mind', 'Groups founded', is('group.founded')], ['forms', 'mind', 'Techniques and spoken words found', is('form.made')], ['masters', 'mind', 'Called a master', is('mastery.proven')], ['knights', 'mind', 'Made a knight', is('knight.made')], ['desks', 'mind', 'Sat down at a computer', is('desk.opened')], ['posts', 'mind', 'Posts', is('post.published')], ['letters', 'mind', 'Letters', is('mail.sent')], ['programs', 'mind', 'Programs published', is('release.deployed')], ['powers', 'mind', 'Use of gifts', starts('gift.used')],
];

type Folk = Pick<Person, 'id' | 'name' | 'island' | 'alive' | 'bornT' | 'diedT' | 'parents' | 'tongue' | 'being' | 'visitor' | 'soul' | 'trade'>;
type Land = Pick<Site, 'id' | 'label' | 'x' | 'z' | 'radius' | 'settled' | 'settledT'>;
/** The world as the annals need it: everybody who ever lived, and the lands. */
export interface Source { db: DatabaseSync; person(id: Id): Folk | undefined; people(): Iterable<Folk>; sites(): readonly Land[]; now(): number; daysPerYear: number }
const add = <K>(m: Map<K, number>, k: K, n: number): void => { m.set(k, (m.get(k) ?? 0) + n); };
const nested = <K, V, L>(m: Map<K, Map<V, L>>, k: K): Map<V, L> => { let x = m.get(k); if (!x) m.set(k, (x = new Map())); return x; };

export class Annals {
  private s: Source; private seq = -1;
  /** Up to where small things were thinned out when the reading began. */
  private cut = 0;
  /** Person, kind and year. */
  private done = new Map<Id, Map<string, Map<number, number>>>();
  private crafted = new Map<Id, Map<string, number>>();
  private homes = new Map<Id, { t: number; land: Id }[]>();
  private pairs = new Map<string, { from: number; until?: number }>();
  private reached = new Set<Id>();
  private list: Note[] = [];
  private natives?: Map<string, Id>;
  constructor(s: Source) { this.s = s; }
  private get year(): number { return this.s.daysPerYear * DAY; }
  private human(id: Id | undefined): Folk | undefined { const p = id ? this.s.person(id) : undefined; return p && !p.being && !p.visitor ? p : undefined; }

  /** Everything newsworthy, oldest first. */
  notes(): readonly Note[] { this.refresh(); return this.list; }
  /** How often somebody did something in their life, small things of long ago included. */
  count(who: Id, kind: string): number { this.refresh(); let n = 0; for (const x of this.done.get(who)?.get(kind)?.values() ?? []) n += x; return n; }
  /** What somebody made with their hands, by name. */
  made(who: Id): [string, number][] { this.refresh(); return [...(this.crafted.get(who) ?? [])].sort((a, b) => b[1] - a[1]); }
  /** When two people began to share a household, and when they ended it. Unknown for couples from before the first morning. */
  pair(a: Id, b: Id): { from: number; until?: number } | undefined { this.refresh(); return this.pairs.get(a < b ? a + ' ' + b : b + ' ' + a); }
  /** Everybody this person once shared a household with. */
  mates(a: Id): Id[] { this.refresh(); return [...this.pairs.keys()].map((k) => k.split(' ') as [Id, Id]).filter((x) => x.includes(a)).map(([x, y]) => (x === a ? y : x)); }

  /** Reads a long record a slice at a time, so that nobody waits for it. */
  async warm(): Promise<void> { let before: number; do { before = this.seq; this.refresh(2000); await new Promise((r) => setImmediate(r)); } while (before !== this.seq); }
  private refresh(most = -1): void {
    // Whatever was thinned out before it was read here is found among the yearly sums, so the reading starts over.
    const { db } = this.s, thinned = Number((db.prepare("SELECT v FROM meta WHERE k = 'thinned'").get() as { v: string } | undefined)?.v ?? 0);
    if (this.seq < 0 || thinned > Math.max(this.seq, this.cut)) {
      this.cut = thinned;
      this.done.clear(); this.crafted.clear(); this.homes.clear(); this.pairs.clear(); this.reached.clear(); this.list = []; this.seq = 0; delete this.natives;
      if (db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'tally'").get()) for (const r of db.prepare('SELECT year, person, kind, n FROM tally').iterate() as Iterable<{ year: number; person: Id; kind: string; n: number }>) add(nested(nested(this.done, r.person), r.kind), r.year, r.n);
    }
    for (const r of db.prepare('SELECT seq, v FROM event WHERE seq > ? ORDER BY seq LIMIT ?').iterate(this.seq, most) as Iterable<{ seq: number; v: string }>) { this.seq = r.seq; this.read(JSON.parse(r.v) as EventRecord); }
  }
  private read(e: EventRecord): void {
    if (e.filter === 'operator' || e.kind === 'history.recorded') return;
    const by = e.people.find((x) => this.human(x)), prey = e.kind.startsWith('fight.') && !!e.people[1] && !this.human(e.people[1]);
    if (by) add(nested(nested(this.done, by), prey ? 'hunt' : e.kind), Math.floor(e.t / this.year), 1);
    if (e.kind === 'thing.made' && by) { const what = / made (.+)$/.exec(e.text)?.[1]; if (what) add(nested(this.crafted, by), what, 1); }
    if (e.kind === 'home.made' || e.kind === 'home.taken' || e.kind === 'place.settled') { const land = e.site ?? this.land(e.pos); if (land) for (const q of e.people) { const l = this.homes.get(q) ?? []; this.homes.set(q, l); l.push({ t: e.t, land }); } }
    const two = e.people.length > 1 ? [...e.people.slice(0, 2)].sort().join(' ') : '', house = e.kind === 'offer.agreed' && / offer: household\b/.test(e.text);
    if (house) this.pairs.set(two, { from: e.t }); else if (e.kind === 'household.parted') this.pairs.set(two, { from: this.pairs.get(two)?.from ?? -1, until: e.t });
    const n = NEWS[e.kind]; if (!n || prey || e.kind === 'offer.agreed' && !house || (e.kind === 'gift.drawn' || e.kind === 'gift.found') && / bronze /.test(e.text)) return;
    // Only the first foot on a shore is news.
    if (e.kind === 'place.reached') { const land = e.site ?? this.land(e.pos); if (!land || this.reached.has(land)) return; this.reached.add(land); if (this.s.sites().find((x) => x.id === land)?.settled) return; }
    this.list.push({ e, theme: n[0], weight: isHearth(e) ? 1 : n[1] });
  }
  private land(at?: readonly number[]): Id | undefined { let best: Id | undefined, near = Infinity; if (at) for (const s of this.s.sites()) { const d = Math.hypot(at[0]! - s.x, at[2]! - s.z) - s.radius; if (d < near) { near = d; best = s.id; } } return near < 60 ? best : undefined; }

  /** Where somebody lived at a time: their last home by then, else where their mother lived when they were born, else where their language is at home. */
  dwelt(p: Folk, t: number, deep = 0): Id {
    let at: Id | undefined; for (const h of this.homes.get(p.id) ?? []) if (h.t <= t) at = h.land; if (at) return at;
    const mother = deep < 40 ? this.human(p.parents[0]) : undefined; if (mother && p.bornT > 0) return this.dwelt(mother, p.bornT, deep + 1);
    if (!this.natives) { const n = new Map<string, Map<Id, number>>(); for (const q of this.s.people()) if (!q.being && !q.visitor && q.bornT <= 0) add(nested(n, q.tongue), q.island, 1); this.natives = new Map([...n].map(([tongue, m]) => [tongue, [...m].sort((a, b) => b[1] - a[1])[0]![0]])); }
    return this.natives.get(p.tongue) ?? p.island;
  }

  /** Two or more villages side by side over the last years, or over all of them. */
  compare(years?: number): CompareView {
    this.refresh(); const { year } = this, now = this.s.now(), last = Math.floor(now / year), first = years ? Math.max(0, last - years + 1) : 0, from = first * year, sites = this.s.sites();
    const folk = [...this.s.people()].filter((p) => !p.being && !p.visitor), ends = (p: Folk): number => (p.alive ? now : p.diedT ?? p.bornT), lands = sites.filter((s) => s.settled || s.settledT !== undefined), at = new Map(lands.map((s, i) => [s.id, i]));
    const zero = (): number[] => lands.map(() => 0), sums = new Map<string, number[]>(), lived = zero(), row = (key: string): number[] => { let r = sums.get(key); if (!r) sums.set(key, (r = zero())); return r; };
    const step = Math.max(1, Math.ceil((last - first + 1) / 160)), marks = Array.from({ length: Math.floor((last - first) / step) + 1 }, (_, i) => (first + i * step) * year); if (marks.at(-1)! < now) marks.push(now);
    const curve = lands.map(() => marks.map(() => 0));
    for (const p of folk) {
      const end = ends(p); if (end < from) continue; const moves = (this.homes.get(p.id) ?? []).length > 0, fixed = moves ? undefined : at.get(this.dwelt(p, now)), place = (t: number): number | undefined => (moves ? at.get(this.dwelt(p, t)) : fixed);
      for (let y = Math.max(first, Math.floor(Math.max(0, p.bornT) / year)); y * year < end && y <= last; y++) { const i = place(Math.min(end, (y + 0.5) * year)); if (i !== undefined) lived[i]! += (Math.min(end, (y + 1) * year) - Math.max(p.bornT, y * year)) / year; }
      marks.forEach((t, k) => { if (p.bornT <= t && (p.alive || end > t)) { const i = place(t); if (i !== undefined) curve[i]![k]!++; } });
      for (const [kind, by] of this.done.get(p.id) ?? []) { const line = ROWS.find((r) => r[3](kind)); if (line) for (const [y, n] of by) if (y >= first) { const i = place(Math.min(end, (y + 0.5) * year)); if (i !== undefined) row(line[0])[i]! += n; } }
    }
    const living = lands.map((_, i) => folk.filter((p) => p.alive && at.get(this.dwelt(p, now)) === i)), age = (p: Folk): number => (now - p.bornT) / year, mean = (l: number[]): number | undefined => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : undefined);
    const axes = Object.keys(folk.find((p) => p.soul)?.soul?.temper ?? {});
    return {
      fromT: from, toT: now, marks, places: lands.map((s, i) => {
        const l = living[i]!, trades = new Map<string, number>(), died = mean(folk.filter((p) => !p.alive && p.diedT !== undefined && p.diedT >= from && at.get(this.dwelt(p, p.diedT)) === i).map((p) => (p.diedT! - p.bornT) / year)); for (const p of l) if (p.trade) add(trades, p.trade, 1);
        return { id: s.id, label: s.label, living: l.length, under16: l.filter((p) => age(p) < 16).length, over60: l.filter((p) => age(p) >= 60).length, lived: lived[i]!, ...(died !== undefined ? { diedAt: died } : {}), curve: curve[i]!, trades: [...trades].sort((a, b) => b[1] - a[1]).map(([trade, n]) => ({ trade, n })) };
      }).filter((x) => x.lived > 0),
      rows: ROWS.map(([key, group]) => ({ key, group, n: (sums.get(key) ?? zero()).filter((_, i) => lived[i]! > 0) })),
      temper: axes.map((axis) => ({ axis, mean: living.map((l) => mean(l.filter((p) => p.soul).map((p) => p.soul!.temper[axis as keyof NonNullable<Folk['soul']>['temper']])) ?? 0).filter((_, i) => lived[i]! > 0) })),
    };
  }
}
