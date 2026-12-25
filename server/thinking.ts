// Who thinks for somebody, where everybody was born with a mind of their own, and how the allowance is shared when one thought costs eighty times what another does.
// Everything is counted in plain thoughts, see costOf. A heavy mind is asked less often, but it is asked.
import { MINUTE, type Id } from '../shared/units.ts';
import type { MindProfile, MindRequest, MindResult, Minds, ProviderStatus, Step, Usage } from '../shared/mind.ts';
import { costOf, kindOf, modelFor, usualCost, type Care, type Kind, type Lesser } from '../shared/wits.ts';
import type { Person } from './state.ts';
import type { World } from './world.ts';
import { careNow, witOf, type Wit } from './wits.ts';
import { clamp } from './util.ts';

const H5 = 5 * 3600_000;
export interface Choice { profile: MindProfile; kind: Kind; care: Care; cost: number; lesser?: Lesser }
type Share = 'light' | 'heavy' | 'guest' | 'away';
export interface Spent { wall: number; cost: number; who?: Id; /** Whose share it is taken from. */ from?: Share; /** A thought of a dear mind, and not one of the common mind on a borrowed share. */ dear?: true }
/** What a moment is like for the one who thinks: with the visitor, near them, in talk with anybody, or quiet enough to wait for the own mind. */
export interface Occasion { visitor?: boolean; near?: boolean; talk?: boolean; /** Somebody has come in person, and this one lives out of their sight. */ away?: boolean; /** They sit at a computer with a page open. There is one seat in a settlement, so these are few. */ desk?: boolean }
/** A heavy thought may use up what the allowance gives in so many minutes, and one for the visitor in so many. */
const HEAVY = 20, GUEST = 45, AHEAD = 16;
/** The last twentieth of the allowance belongs to the common mind, answering whoever is here in person. That is hours of talk, and nothing else may touch it. */
export const KEPT = 0.95;
/** So far everybody else uses it. What lies between is there at once when somebody from outside begins to talk with a dear mind, about as much as AHEAD allows. */
const EVEN = 0.915;
/** What such a talk took beyond that is saved again over so long, so that nobody falls silent for it. */
const SAVED = 30 * MINUTE;
/** While somebody is here in person, those they cannot see share so much of what the common minds may use. The rest is for the people around them. */
const AWAY = 0.4;
/** Milliseconds without a word after which somebody quicker is asked beside a slow mind. */
const SOON = 2200;
/** So much longer for each step of thoroughness. Otherwise the quick one would always have the word before somebody who thinks things over. */
const UNHURRIED = 2600;
/** The share of the dear minds counts as unused while no more than so much of it is owed. */
const IDLE = 10_000;
/** Whoever has a quiet moment waits so long for their own mind before a lesser one will do. */
const WAIT = 45 * MINUTE;

export class Thinking {
  private readonly w: World; private readonly minds: Minds; private log: Spent[] = []; private total = 0;
  /** What each share is ahead of its time, in plain thoughts. It is worked off at the pace of the moment, so it stays right when the shares change. free: until when each person with a heavy mind has had their turn. */
  private readonly owed: Record<Share, number> = { light: 0, heavy: 0, guest: 0, away: 0 }; private at = Date.now(); private readonly free = new Map<Id, number>();
  constructor(w: World, minds: Minds, before: readonly { wall: number; person: string; cost: number | null; model: string | null }[]) {
    this.w = w; this.minds = minds;
    // Nothing is owed after a restart. What the five hours have seen is in the log, and the pace follows from it.
    for (const x of before) { const cost = x.cost ?? 1; this.log.push({ wall: x.wall, cost, who: x.person }); this.total += cost; }
  }

  // ------------------------------------------------------------ what is there
  private seen?: { wall: number; s: ProviderStatus; weights: { all: number; heavy: number; of: (cost: number) => number }; least: Kind };
  /** Asked for many times a second, so it is looked up a few times a second. */
  private now(): NonNullable<Thinking['seen']> {
    const wall = Date.now(); if (this.seen && wall - this.seen.wall < 300) return this.seen;
    const s = this.minds.provider.status(), least = ([0, 1, 2, 3] as const).find((k) => modelFor(k, 0, s)) ?? 0, of = (cost: number): number => cost ** 0.65; let all = 0, heavy = 0;
    for (const p of this.w.humans()) { const x = witOf(p); if (!x || p.asleep || this.w.age(p) < 3) continue; const n = of(this.cost(x.kind, x.care)); all += n; if (x.kind > least) heavy += n; }
    return (this.seen = { wall, s, least, weights: { all: Math.max(1, all), heavy, of } });
  }
  /** The operator or the provider changed something. */
  forget(): void { delete this.seen; }
  /** What a thought of this sort costs, as far as it was measured. The first few measurements weigh little. */
  cost(kind: Kind, care: Care): number { const m = this.w.store.meta.wits, now = m?.lately?.[kind + '-' + care]; if (now !== undefined) return now; const u = m?.used?.[kind + '-' + care], guess = usualCost(kind, care); return u ? (u.units + 5 * guess) / (u.n + 5) : guess; }
  used(): number { const from = Date.now() - H5; while (this.log.length && this.log[0]!.wall < from) this.total -= this.log.shift()!.cost; return Math.max(0, this.total); }
  /** When enough of it is five hours old again. */
  frees(most: number): number | undefined { let n = this.used(); for (const x of this.log) { n -= x.cost; if (n < most) return x.wall + H5; } return undefined; }
  private get limit(): number { return this.w.store.meta.limits.decisionsPer5h; }
  /** Plain thoughts in a millisecond, if all were spent evenly. */
  private get income(): number { return Math.max(0.2, this.limit) / H5; }
  private paced?: { wall: number; limit: number; rate: number };
  /** What may be spent in a millisecond from now on, so that the allowance is used evenly and never runs dry: at no time from half an hour on more than is left and becomes free until then. */
  private pace(): number {
    const wall = Date.now(), { limit } = this; if (this.paced && wall - this.paced.wall < 5000 && this.paced.limit === limit) return this.paced.rate;
    const STEP = 5 * MINUTE, room = limit * EVEN - this.used(), freed = new Array<number>(H5 / STEP).fill(0); for (const x of this.log) { const i = clamp(Math.floor((x.wall + H5 - wall) / STEP), 0, freed.length - 1); freed[i]! += x.cost; }
    let sum = room, rate = Infinity; for (let i = 0; i < freed.length; i++) { sum += freed[i]!; if ((i + 1) * STEP >= SAVED) rate = Math.min(rate, sum / ((i + 1) * STEP)); }
    this.paced = { wall, limit, rate: clamp(rate, this.income * 0.03, this.income) }; return this.paced.rate;
  }
  /** What a share may spend in a millisecond. */
  private flow(of: Share): number { const part = this.part(); return (of === 'guest' ? this.income : this.pace()) * (of === 'heavy' || of === 'guest' ? Math.max(0.02, part) : (1 - part) * (of === 'away' ? AWAY : 1)); }
  /** How many milliseconds a share is ahead. */
  private ahead(of: Share): number {
    const wall = Date.now(), ms = wall - this.at; if (ms > 0) { this.at = wall; for (const k of ['light', 'heavy', 'guest', 'away'] as const) this.owed[k] = Math.max(0, this.owed[k] - ms * this.flow(k)); }
    return this.owed[of] / this.flow(of);
  }
  /** The dear minds leave their share alone just now. Then it is lent, and they have it back as soon as one of them wants to think. */
  private lent(): boolean { return this.ahead('heavy') <= IDLE; }

  // ------------------------------------------------------------ whether it can be afforded
  /** The part of the allowance that heavy minds may use, by how many there are. */
  private part(): number { const { all, heavy } = this.now().weights; return clamp(heavy / all, 0, 0.5); }
  /** share: how much more than an even spread this moment may take. */
  plain(o: Occasion, cost = 1, share = o.near ? 2.5 : o.talk ? 1.5 : 1): boolean {
    const used = this.used(); if (used + cost > this.limit * (o.visitor ? 1 : KEPT)) return false; if (o.visitor) return true;
    // Those out of sight of whoever is here have a part of their own. Beyond it they get only what nobody else wants.
    if (o.away) return this.ahead('away') <= 60_000 || this.ahead('light') <= 0;
    // Whoever sits before an open page is asked while it is still open, or habit turns it.
    if (o.desk && this.ahead('light') <= 10 * MINUTE) return true;
    const each = cost / this.flow('light'); return this.ahead('light') <= Math.max(0, share * Math.max(60_000, each) - each) || this.lent();
  }
  /** soon: a quiet moment does better to wait. */
  private rich(p: Person, cost: number, o: Occasion): 'now' | 'soon' | 'never' {
    const wall = Date.now(); if (this.used() + cost > this.limit * KEPT || cost / this.income > (o.visitor ? GUEST : HEAVY) * MINUTE) return 'never';
    // In a talk with somebody from outside a heavy mind has the word as long as the heavy ones together are not too far ahead of what they may use. After that the common one speaks, and it is just as quick.
    if (o.visitor) return this.ahead('guest') <= AHEAD * MINUTE ? 'now' : 'never';
    const all = this.ahead('heavy') - 5 * MINUTE, own = (this.free.get(p.id) ?? 0) - wall - (o.talk ? cost / this.rate(cost) : 0), left = Math.max(all, own); return left <= (o.desk ? 15 * MINUTE : 0) ? 'now' : left <= WAIT ? 'soon' : 'never';
  }
  /** What one person with a mind of this weight may use in a millisecond. */
  private rate(cost: number): number { const { all, of } = this.now().weights; return (this.pace() * 0.8 * of(cost)) / all; }
  /** Minutes from one quiet thought to the next. A heavy mind is slower to come back to things, though far less so than it costs more. While part of the allowance lies idle the common ones come back sooner. */
  interval(p: Person): number { const x = witOf(p), { least } = this.now(), cost = x ? this.cost(x.kind, x.care) : 1; if (x && x.kind > least) return clamp(cost / (this.rate(cost) * 0.75) / MINUTE, 3, 60); const n = clamp(cost / (this.rate(cost) * 0.75) / MINUTE, 3, 7.5); return this.lent() ? Math.max(3, n / 2) : n; }

  // ------------------------------------------------------------ the choice
  /** Their own mind, or the next smaller one while that is out of reach. Only if there is nothing smaller either, a larger one. Undefined: nobody now, habit goes on. */
  choose(p: Person, o: Occasion, care = p.shade ? this.mind(p)?.care ?? 0 : careNow(this.w, p)): Choice | undefined {
    const x = this.mind(p); if (!x) return undefined; const { s, least } = this.now(); let lesser: Lesser | undefined;
    for (const kind of this.order(x.kind)) {
      const profile = modelFor(kind, care, s); if (!profile) { lesser ??= this.gone(kind); continue; } const cost = this.cost(kind, care), mine = kind === x.kind ? {} : { lesser: lesser ?? 'missing' as const };
      if (kind <= least) return this.plain(o, cost) ? { profile, kind, care, cost, ...mine } : undefined;
      const can = this.rich(p, cost, o); if (can === 'now') return { profile, kind, care, cost, ...mine }; if (can === 'soon' && !o.talk && !o.near && !o.desk) return undefined; lesser ??= 'allowance';
    }
    return undefined;
  }
  /** The dead think with the mind they had. */
  private mind(p: Person): Wit | undefined { return witOf(p) ?? (p.shade ? witOf(this.w.store.t.person.get(p.shade.of)) : undefined); }
  private order(own: Kind): Kind[] { return ([3, 2, 1, 0] as Kind[]).filter((k) => k <= own).concat(([1, 2, 3] as Kind[]).filter((k) => k > own)); }
  /** Why nothing stands for a kind. */
  gone(kind: Kind): Lesser { const { s } = this.now(), l = (s.closed ?? []).filter((c) => kindOf({ model: c.model }) === kind && s.approved.some((a) => a.model === c.model)); return !l.length ? 'missing' : l.some((c) => c.why === 'limit') ? 'limit' : 'refused'; }
  /** Who could speak sooner if their own mind takes long: the common one after a short while, and where it is the common one itself that does not come, the same once more. */
  spares(c: Choice): Spare[] {
    const { s, least } = this.now(), soon = SOON + UNHURRIED * c.care, out: Spare[] = [], add = (ms: number, kind: Kind): void => { const profile = modelFor(kind, 0, s); if (profile && !(profile.model === c.profile.model && profile.effort === c.profile.effort)) out.push({ ms, choice: { profile, kind, care: 0, cost: this.cost(kind, 0), lesser: 'allowance' } }); };
    if (c.kind > least) add(soon, least); else if (c.care > 0) add(soon, c.kind); if (!out.length) out.push({ ms: SOON + 600, choice: { profile: c.profile, kind: c.kind, care: c.care, cost: c.cost } }); return out;
  }
  /** The common mind, for work that is nobody's thinking: what a night settles, and words put into another language. */
  least(care: Care = 0): Choice | undefined { const { s, least } = this.now(), profile = modelFor(least, care, s); return profile && { profile, kind: least, care, cost: this.cost(least, care) }; }
  /** What the page shows: who would think for them in a quiet moment, whatever was spent in the last minutes. */
  stands(p: Person): { profile: MindProfile; lesser?: Lesser; untilWall?: number } | undefined {
    const x = witOf(p); if (!x) return undefined; const { s, least } = this.now(), room = this.limit * KEPT - this.used(); let lesser: Lesser | undefined;
    for (const kind of this.order(x.kind)) {
      const profile = modelFor(kind, x.care, s); if (!profile) { lesser ??= this.gone(kind); continue; }
      const cost = this.cost(kind, x.care); if (kind > least && (cost / this.income > HEAVY * MINUTE || cost > room)) { lesser ??= 'allowance'; continue; }
      const until = lesser === 'limit' ? Math.max(0, ...(s.closed ?? []).filter((c) => kindOf({ model: c.model }) === x.kind).map((c) => c.untilWall ?? 0)) : 0; return { profile, ...(kind === x.kind ? {} : { lesser: lesser ?? 'missing' }), ...(until ? { untilWall: until } : {}) };
    }
    return undefined;
  }

  // ------------------------------------------------------------ the books
  private pay(x: Spent, cost: number, away = false): void {
    this.ahead('light'); this.owed[x.from!] += cost; if (away) this.owed.away += cost;
    // A talk with somebody from outside takes nobody's own turn away.
    if (x.from === 'heavy' && x.who && x.dear) this.free.set(x.who, Math.max(this.free.get(x.who) ?? 0, x.wall) + cost / this.rate(cost));
  }
  /** Counted before it leaves, by what it usually costs. away: for somebody out of sight of whoever is here in person. guest: an answer to them. */
  book(cost: number, kind: Kind, who?: Id, away = false, guest = false): Spent {
    const dear = kind > this.now().least, x: Spent = { wall: Date.now(), cost, ...(who ? { who } : {}), ...(dear ? { dear: true as const } : {}), from: dear && guest ? 'guest' : dear || this.ahead('light') > 60_000 - cost / this.flow('light') && this.lent() ? 'heavy' : 'light' };
    this.log.push(x); this.total += cost; this.pay(x, cost, away && !dear); return x;
  }
  /** Put right once it is known. Returns by how much it was wrong. A thought that never took place costs nothing. */
  settle(x: Spent, kind: Kind, care: Care | undefined, usage: Usage | undefined): number {
    if (!usage) { const was = x.cost; if (this.log.includes(x)) this.total -= was; this.log = this.log.filter((y) => y !== x); this.back(x, was); return -was; }
    const real = costOf(kind, usage), off = real - x.cost; x.cost = real; if (x.wall >= Date.now() - H5) this.total += off; if (off < 0) this.back(x, -off); else this.pay(x, off);
    const m = this.w.store.meta.wits; if (m && care !== undefined) { const u = ((m.used ??= {})[kind + '-' + care] ??= { n: 0, units: 0 }); u.n++; u.units += real; const l = (m.lately ??= {}), k = kind + '-' + care; l[k] = l[k] === undefined ? real : l[k] * 0.8 + real * 0.2; } return off;
  }
  private back(x: Spent, cost: number): void { this.ahead('light'); this.owed[x.from!] = Math.max(0, this.owed[x.from!] - cost); if (x.from === 'heavy' && x.dear && x.who) this.free.set(x.who, (this.free.get(x.who) ?? 0) - cost / this.rate(x.cost || cost)); }
}

/** Somebody else who could answer in time, if the first has not begun to speak by then. */
export interface Spare { ms: number; choice: Choice }
/**
 * The visitor stands there and waits. Their own mind is asked first. If it has not come to its first sentence after a while, a quicker one is asked as well,
 * and whoever speaks first has the word. The others are stopped. asked is told of every further one before it leaves.
 * again: who thinks for them now, asked when a model was not to be had.
 */
export function race(minds: Minds, request: MindRequest, first: Choice, spares: readonly Spare[], signal: AbortSignal, begun: (step: Step) => void, o: { hesitates: { ms: number; do: () => void }; asked: (c: Choice) => void; again: () => Choice | undefined }): Promise<{ result: MindResult; by: Choice; stopped: Choice[] }> {
  return new Promise((resolve) => {
    const runs: { c: Choice; stop: AbortController; over?: true }[] = [], left = [...spares], timers: ReturnType<typeof setTimeout>[] = []; let spoke: (typeof runs)[number] | undefined, done = false;
    const end = (run: (typeof runs)[number], result: MindResult): void => { if (done) return; done = true; for (const t of timers) clearTimeout(t); const stopped = runs.filter((x) => x !== run && !x.over); for (const x of stopped) x.stop.abort(); resolve({ result, by: run.c, stopped: stopped.map((x) => x.c) }); };
    const same = (a: Choice, b: Choice): boolean => a.profile.model === b.profile.model && a.profile.effort === b.profile.effort;
    const next = (): void => { const s = left.shift(); if (!done && !spoke && s && !signal.aborted) { o.asked(s.choice); go(s.choice); } };
    const go = (c: Choice): void => {
      const run: (typeof runs)[number] = { c, stop: new AbortController() }; runs.push(run);
      minds.decide({ ...request, profile: c.profile }, AbortSignal.any([signal, run.stop.signal]), (step) => { if (done || spoke) return; spoke = run; for (const x of runs) if (x !== run) x.stop.abort(); begun(step); }).catch((e: unknown): MindResult => ({ id: request.id, outcome: 'failed', fault: { code: 'internal', message: String(e).slice(0, 200) } })).then((r) => {
        // Whoever has begun to speak also finishes, even badly. Otherwise the first whole answer counts, and a failure only if nobody is left.
        if (spoke ? spoke === run : r.outcome === 'completed') return end(run, r); if (spoke || done) return; run.over = true; const other = r.outcome === 'waiting' && r.reason === 'not_approved' && !signal.aborted ? o.again() : undefined; if (other && !runs.some((x) => same(x.c, other))) { o.asked(other); go(other); } else if (left.length) next(); else if (runs.every((x) => x.over)) end(run, r);
      });
    };
    timers.push(setTimeout(() => { if (!done && !spoke) o.hesitates.do(); }, o.hesitates.ms)); for (const s of spares) timers.push(setTimeout(() => { if (left[0] === s) next(); }, s.ms)); go(first);
  });
}
