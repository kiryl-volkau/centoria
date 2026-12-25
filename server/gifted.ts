// What people make of their gifts from day to day: how one is found out, tried, used, hidden, shown and judged.
// Nothing here tells anybody to use one. Habit reaches for it where a hand would reach for a tool, and leaves it where others would mind.
import { DAY, HOUR, MINUTE, dateOf, type Id, type Vec3 } from '../shared/units.ts';
import type { EventRecord, GiftFamily, Person, Thing } from './state.ts';
import type { World } from './world.ts';
import type { Occupation } from './routine.ts';
import { AMONG, CRAFT, FELT, RANK, drift, hearts, lingering, reachOf, type Gift } from './gifts.ts';
import { giftFeeling } from './life.ts';
import { id, spot, type Habit } from './habit.ts';
import { practised } from './matter.ts';
import { readingOf, resolve, shunned } from './verbs.ts';
import { inFray, spent, temper } from './fight.ts';
import { feel, tieOf } from './ties.ts';
import { wordsFor } from './forms.ts';
import { soulOf, stir } from './soul.ts';
import { noticesOf } from './wits.ts';
import { ago, chance, clamp, dist2, fromBearing } from './util.ts';
/** Whether strong air and strong heat come into an ordinary day, and break out by themselves. They can set a village alight. Without this, slight ones, need and a mind's own decision remain. */
const BOLD: boolean = true;
const fierce = (g: Gift): boolean => RANK[g.tier] > 0 && (g.family === 'air' || g.family === 'heat');

/** One use of a gift, as it looked to those around. */
export interface Turn { p: Person; g: Gift; cold: boolean; slip: boolean; loose: boolean; at: Vec3; /** Who saw it. */ eyes: Person[]; hurt: Person[]; helped: Person[]; /** It put out a fire. */ saved?: boolean; /** Nothing of it could be seen from outside. */ inward?: boolean }
export const knows = (g: Gift): boolean => g.knownT !== undefined;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const last = (p: Person): Record<string, number> => (p.routine?.last ?? {});

// ------------------------------------------------------------ what others think of it
/** What somebody makes of such things before they have seen any: the curious and the bold are drawn to it, the devout and the stern are not. */
const bent = (w: World, q: Person): number => { const t = soulOf(w, q).temper, is = (d: string): number => Number(q.dispositions.includes(d)); return clamp(0.05 + 0.3 * t.wonder + 0.12 * t.nerve - 0.28 * is('devout') - 0.22 * is('stern') + (chance(w.seed, q.id, 'regard') - 0.5) * 0.5, -0.8, 0.8); };
export function regard(w: World, q: Person): number { if (q.regard === undefined) { q.regard = bent(w, q); w.touch(q); } return q.regard; }
/** Watching moves somebody only so far from their nature. What was done to them moves them further. */
const sway = (w: World, q: Person, by: number, most: number): void => { const n = bent(w, q), v = regard(w, q), to = clamp(v + by, -1, 1); if (Math.abs(to - n) <= most || Math.abs(to - n) < Math.abs(v - n)) q.regard = to; };
const AGAINST = /\b(?:sorcer\w*|witch\w*|enchant\w*|conjur\w*|magic\w*|cast\w* spells?|unnatural)\b/i, FOR = /\bgifts? (?:of|from) (?:the )?(?:spirit|heaven|god|lord|maker|sea|light)\b/i, HOLY = /scripture|bible|gospel|psalm|holy|sacred|testament|commandment/i;
/** A Scripture may hold them for something lent, to be shown and not to be used in anger. */
const LENT = /\bgifts?\b[^.!?]{0,40}\blent\b|\bgifts?\b[^]{0,90}\bnever\b[^.!?]{0,30}\banger\b/i;
interface Custom { t: number; v: number; word: number; lent: boolean }
const customs = new Map<string, Custom>();
/** Where a village stands on it: what its grown people make of it, and what its Scripture says if it has one that speaks of it. */
export function custom(w: World, site: Id): Custom {
  const k = w.seed + site, old = customs.get(k); if (old && w.now >= old.t && w.now - old.t < 6 * HOUR) return old;
  const all = w.humans().filter((q) => q.island === site && w.age(q) >= 16), mean = all.reduce((n, q) => n + regard(w, q), 0) / Math.max(1, all.length); let word = 0, lent = false;
  for (const t of w.store.t.thing.values()) { if (!t.text || t.gone) continue; const e = w.store.t.edition.get(t.text.edition), wk = e && w.store.t.work.get(e.work); if (!e || !wk || wk.island !== site || !HOLY.test(wk.title + ' ' + wk.kind + ' ' + t.name)) continue; const text = readingOf(w, e); lent ||= LENT.test(text); word = AGAINST.test(text) ? -0.3 : FOR.test(text) && !word ? 0.2 : word; }
  const c = { t: w.now, v: clamp(mean + word, -1, 1), word, lent }; customs.set(k, c); return c;
}
/** How much the word of the Scripture weighs with somebody, 0 to 1. */
const heeds = (p: Person): number => (p.trade === 'priest' ? 0.95 : p.dispositions.includes('devout') ? 0.85 : p.dispositions.includes('stern') ? 0.6 : 0.4);
/** Whether somebody would do it in front of others. */
const open = (w: World, p: Person): boolean => { const t = soulOf(w, p).temper; return 0.2 + 0.5 * regard(w, p) + 0.35 * t.nerve + 0.15 * t.heart + 1.1 * custom(w, p.island).v > 0; };
const watched = (w: World, p: Person): boolean => { const at = w.at(p); return w.humans().some((q) => q.id !== p.id && !q.asleep && w.age(q) > 8 && !(p.home && q.home === p.home) && dist2(w.at(q), at) < 14 && w.canSee(q, at, 14)); };

/** The same words as somebody else would put them. */
const outward = (s: string): string => s.replace(/\byou (lean|call|never|do)\b/g, 'they $1').replace(/\byour\b/g, 'their').replace(/\byou\b/g, 'them');
/** And as whoever did it would put them. */
const inside = (s: string): string => s.replace(/\byour\b/g, 'my').replace(/\bYou\b/g, 'I').replace(/\b(from|into|to) you\b/g, '$1 me').replace(/\byou\b/g, 'I');
const first = (q: Person, k: string, now: number): boolean => { const was = q.seen[k]; q.seen[k] = now; return was === undefined; };
/** Everybody who saw it makes something of it, and it changes how they look at whoever did it. */
function seen(w: World, u: Turn, said: string): void {
  const { p, g } = u, r = RANK[g.tier], name = CRAFT[g.family]; if (u.slip && u.hurt.some((q) => q.id === p.id)) { sway(w, p, -0.05, 0.5); if (!u.loose) w.remember(p, 'I tried ' + name + ' and hurt myself. ' + inside(said), { salience: 0.6, cues: ['gift', g.family, 'mistake'] }); } else if (u.slip && !u.loose) w.remember(p, 'I tried ' + name + ' and it went wrong. ' + inside(said), { salience: 0.45, cues: ['gift', g.family, 'mistake'] });
  if (first(p, '*' + g.family, w.now) && !u.slip && !u.loose) w.remember(p, 'For the first time I meant it, and it answered. ' + inside(said), { salience: 0.75, cues: ['gift', g.family] });
  for (const q of u.hurt) if (q.id !== p.id && q.alive) { sway(w, q, -0.3, 1.5); feel(w, q, p, -0.35, 0, 'hurt you with a gift'); stir(w, q, -0.3, w.nameFor(q, p) + ' hurt you without touching you', { who: p.id }); stir(w, p, -0.2, 'you hurt ' + w.nameFor(p, q) + ' with your gift', { who: q.id }); w.remember(p, 'I hurt ' + w.nameFor(p, q) + ' with my gift. ' + inside(said), { salience: 0.8, cues: ['gift', g.family, w.nameFor(p, q)] }); }
  for (const q of u.helped) if (q.alive) { sway(w, q, 0.1, 0.5); const once = first(q, '+' + p.id, w.now); feel(w, q, p, once ? 0.1 : 0.03, once ? 0.04 : 0.01, 'eased your pain with a gift'); if (once) w.remember(q, cap(w.nameFor(q, p)) + ' laid a hand on me and it hurt less, without any herb.', { salience: 0.6, cues: ['gift', g.family, w.nameFor(q, p)] }); }
  if (!u.eyes.length) return; const home = custom(w, p.island).v; let turned = false, stared = false;
  for (const q of u.eyes) {
    if (q.being || q.visitor || !q.alive || w.age(q) < 4 || u.hurt.includes(q) || u.helped.includes(q)) continue;
    const t = soulOf(w, q).temper, near_ = dist2(w.at(q), u.at) < 16 + 14 * r; if (!near_ && !u.slip) continue; const fresh = first(q, '~' + p.id + g.family, w.now), harm = u.hurt.some((x) => x.id !== p.id), d = (harm ? -0.14 : u.saved ? 0.12 : 0.03 * (t.wonder + 0.35) - (/devout|stern/.test(q.dispositions.join()) ? 0.03 : 0)) * (fresh || harm || u.saved ? 1 : 0.15);
    sway(w, q, d, harm ? 0.6 : 0.2); if (w.age(q) < 60 && q.gifts.some((x) => x.family === g.family)) last(q)['?saw ' + g.family] = w.now;
    if (fresh && r < 3) w.remember(q, u.inward ? 'I saw ' + w.nameFor(q, p) + ' standing quite still with a hand held out, as if listening to something.' : 'I saw ' + w.nameFor(q, p) + ' at it, and nobody had touched anything. ' + outward(said), { salience: u.inward ? 0.25 : 0.3 + 0.12 * r, cues: ['gift', g.family, w.nameFor(q, p)] });
    // What was strong or went wrong stays on the mind of whoever saw it for the first time.
    if (fresh && w.age(q) > 6 && (r > 0 || u.slip || harm) && !u.inward) stir(w, q, harm ? -0.25 : clamp(regard(w, q) * 0.4, -0.2, 0.2) || 0.05, 'you saw what ' + w.nameFor(q, p) + ' can do without touching' + (u.slip ? ', and it went wrong' : ''), { who: p.id });
    if (harm) feel(w, q, p, -0.08); else if (u.saved) feel(w, q, p, 0.08, 0.01); else if (fresh) feel(w, q, p, clamp(regard(w, q) * 0.12, -0.08, 0.08));
    if (dist2(w.at(q), u.at) > 10 || w.age(q) < 10) continue;
    // A village that does not hold with it shows it, and so does one that marvels.
    const v = regard(w, q), kin = !!q.home && q.home === p.home; if (!turned && v < -0.15 && home < 0.3 && !kin && !u.helped.length && chance(q.id, w.now, 'frown') < 0.3) { turned = true; w.tell(p, cap(w.nameFor(p, q)) + ' sees it, stiffens and turns away.'); stir(w, p, -0.12, w.nameFor(p, q) + ' turned away from what you can do', { who: q.id }); sway(w, p, -0.03, 0.3); feel(w, q, p, -0.04); w.store.emit({ kind: 'gift.shunned', filter: 'people', text: q.name + ' turned away from the gift of ' + p.name, people: [q.id, p.id], pos: w.at(q) }); }
    else if (!stared && fresh && v > 0.35 && !kin && (r > 0 || v > 0.55)) { stared = true; w.tell(p, cap(w.nameFor(p, q)) + ' stares, and comes a step closer.'); stir(w, p, 0.12, w.nameFor(p, q) + ' marvelled at what you can do', { who: q.id }); sway(w, p, 0.03, 0.3); w.store.emit({ kind: 'gift.admired', filter: 'people', text: q.name + ' marvelled at the gift of ' + p.name, people: [q.id, p.id], pos: w.at(q) }); }
  }
  // Whoever carries the same thing without knowing it has now seen what it looks like.
  if (u.loose) notice(w, u, said);
}

// ------------------------------------------------------------ finding out
/** How often per waking hour an unknown gift stirs by itself. The strong ones do not stay quiet for long. */
const STIRS = [0.0009, 0.0018, 0.004, 0.009];
const WHEN: Record<string, string> = { lessons: 'at lessons', praying: 'at prayer', 'leading prayers': 'at prayer', playing: 'at play', cooking: 'over the cooking', eating: 'at a meal', sparring: 'in the ring', 'visiting a grave': 'at a grave', 'keeping company': 'among people', smithing: 'at the anvil', weaving: 'at the loom', fishing: 'by the water', sleeping: 'on the edge of sleep' };
/** The odds that one stirs just now: more in childhood, soon after the second one came, in fright, in cold, in play and after seeing somebody else do it. */
function restless(w: World, p: Person, g: Gift, hours: number): number {
  const age = w.age(p), saw = w.now - (last(p)['?saw ' + g.family] ?? -1e12) < DAY; return 1 - Math.exp(-hours * STIRS[RANK[g.tier]]! * (age < 15 ? 2.2 : 1) * (g.stage === 'adult' && w.now - g.drawnT < 2 * w.year ? 5 : 1) * (1 + p.body.stress / 25) * (g.family === 'heat' && p.body.warmth < 36 ? 3 : 1) * (p.routine?.name === 'playing' ? 1.6 : 1) * (saw ? 6 : 1));
}
/** It has broken loose, and perhaps its bearer understands where it came from. */
function notice(w: World, u: Turn, said: string): void {
  const { p, g } = u; if (knows(g)) return; if (chance(p.id, w.now, 'notice') > 1 - (RANK[g.tier] > 1 ? 0.1 : 0.35) * (1 - noticesOf(p))) { w.tell(p, 'Something odd happens close to you, and you cannot say why. ' + said); return; } learnOf(w, p, g, said);
}
export function learnOf(w: World, p: Person, g: Gift, said: string): void {
  if (knows(g) || !p.alive) return; g.knownT = w.now; const at = WHEN[p.routine?.name ?? ''], f = giftFeeling(g.family); w.touch(p);
  w.tell(p, said + ' Nobody else did it. It came from you. ' + f); w.remember(p, 'I found out ' + (at ? at + ' ' : '') + 'that there is something in me. ' + inside(said) + ' Nobody else did it, it came from me.', { salience: 0.95, cues: ['gift', g.family] });
  w.store.emit({ kind: 'gift.found', filter: 'people', text: p.name + ' found out' + (at ? ' ' + at : '') + ' about a ' + g.tier + ' gift of ' + g.family, people: [p.id], pos: w.at(p) }); stir(w, p, regard(w, p) > 0 ? 0.35 : -0.3, 'you found out what is in you'); if (custom(w, p.island).lent && chance(p.id, g.family, 'shows') < heeds(p)) last(p)['?shows'] = w.now; w.interrupt(p, 'always');
}
/** Once, when a world is opened: who among those already living has found out by now. Those who drew a second one in the course of the record were told so on the day. */
export function sortOut(w: World): void {
  if (w.store.meta.gifted) return; w.store.meta.gifted = 1; const young = w.now < 2 * DAY, used = new Set((w.store.db.prepare("SELECT v FROM event WHERE kind = 'gift.used'").all() as { v: string }[]).map((x) => (JSON.parse(x.v) as EventRecord).people[0]));
  for (const p of w.humans()) for (const g of p.gifts) {
    const years = w.age(p) - (g.stage === 'adult' ? 18 : 4); if (years <= 0) continue; const told = g.stage === 'adult' && g.drawnT > 0 && !young || used.has(p.id), odds = 1 - Math.exp(-years * [0.018, 0.045, 0.11, 0.3][RANK[g.tier]]!); if (!told && chance(w.seed, p.id, g.stage, 'known') > odds) continue;
    p.seen['*' + g.family] = w.now; if (!young) for (const q of w.humans()) if (q.id !== p.id && q.island === p.island && (q.home === p.home || tieOf(q, p).closeness > 0.35)) q.seen['~' + p.id + g.family] = w.now; g.knownT = told && g.stage === 'adult' ? g.drawnT : Math.round(w.now - years * chance(p.id, g.stage, 'since') * w.year); w.touch(p);
    // Whoever is there from the first day has a life behind them, and a hand that has done this before.
    if (young) p.skills[CRAFT[g.family]] = Math.round(Math.min(32, ((w.now - g.knownT) / w.year) * (0.3 + chance(p.id, g.family, 'hand')))) || 1;
  }
}

/** Hearts that are tied together feel it when something happens to one of them, if either has the gift for it. */
export function heed(w: World, e: EventRecord): void {
  if (e.kind !== 'person.died' && e.kind !== 'person.collapsed' && e.kind !== 'person.hurt') return; const a = w.store.t.person.get(e.people[0] ?? ''); if (!a || a.being || a.visitor || e.kind === 'person.hurt' && a.body.vitality > 45) return;
  const pos = e.pos ?? a.pos, gone = e.kind === 'person.died';
  for (const q of w.humans()) {
    if (q.id === a.id || w.age(q) < 5 || e.witnesses.includes(q.id)) continue; const g = q.gifts.filter((x) => x.family === 'bond').sort((x, y) => RANK[y.tier] - RANK[x.tier])[0]; if (!g) continue; const t = tieOf(q, a), far = dist2(w.at(q), pos); if (t.closeness < 0.6 || t.warmth < 0.2 || far > FELT[RANK[g.tier]]! || w.now - (last(q)['?tug ' + a.id] ?? -1e12) < 6 * HOUR) continue;
    if (!knows(g) && chance(q.id, a.id, w.now, 'tug') > 0.35 + 0.2 * RANK[g.tier]) continue; last(q)['?tug ' + a.id] = w.now; const name = w.nameFor(q, a), said = gone ? 'Something between you and ' + name + ' is gone, all at once.' : 'Something between you and ' + name + ' pulls tight and thin, ' + drift(w.at(q), pos) + '.';
    if (q.asleep && !gone) q.asleep = false; w.tell(q, said); w.remember(q, 'Far from ' + name + ' I felt it: ' + (gone ? 'what tied us was gone, all at once.' : 'something was badly wrong, ' + drift(w.at(q), pos) + '.'), { salience: 0.85, cues: ['gift', 'bond', name] }); stir(w, q, gone ? -0.4 : -0.25, gone ? 'you felt ' + name + ' go' : 'you felt that something was wrong with ' + name, { who: a.id });
    w.store.emit({ kind: 'gift.felt', filter: 'people', text: q.name + ' felt from afar that something had happened to ' + a.name, people: [q.id, a.id], pos: w.at(q), parent: e.seq }); if (!gone) last(q)['?drawn ' + a.id] = w.now; if (!knows(g)) learnOf(w, q, g, said); else w.interrupt(q, 'always');
  }
}

// ------------------------------------------------------------ showing somebody
const familyOf = (skill: string): GiftFamily | undefined => (Object.keys(CRAFT) as GiftFamily[]).find((f) => CRAFT[f] === skill);
/** What being shown such a thing comes to. Undefined for every other skill. Nobody can be taught what is not in them. */
function receive(w: World, p: Person, q: Person, skill: string): { ok: boolean; said: string } | undefined {
  const f = familyOf(skill); if (!f) return undefined; const g = q.gifts.filter((x) => x.family === f).sort((a, b) => RANK[b.tier] - RANK[a.tier])[0];
  if (!g) { w.tell(q, cap(w.nameFor(q, p)) + ' shows you what they can do, and you try, and nothing in you answers.'); return { ok: false, said: 'They try, and nothing in them answers.' }; }
  if (!knows(g)) learnOf(w, q, g, w.nameFor(q, p).replace(/^./, (x) => x.toUpperCase()) + ' showed you, you tried it, and it answered.'); return { ok: true, said: 'They have it in them too.' };
}
AMONG.seen = seen; AMONG.receive = receive;
/** Somebody of the same kind who has less practice: known to be so, or a child of the house who might be. */
const pupil = (w: World, p: Person, g: Gift): Person | undefined => { const mine = practised(p, CRAFT[g.family]); if ((p.skills[CRAFT[g.family]] ?? 0) < 8) return undefined; const at = w.at(p); return w.humans().filter((q) => q.id !== p.id && q.island === p.island && w.age(q) >= 6 && w.conscious(q) && !q.lease && dist2(w.at(q), at) < 90 && (last(p)['?taught ' + q.id] ?? -1e12) < w.now - 2 * DAY && practised(q, CRAFT[g.family]) < mine - 0.1 && (q.gifts.some((x) => x.family === g.family && knows(x)) ? tieOf(p, q).warmth > 0.05 && regard(w, q) > -0.2 : w.age(q) < 20 && (q.caregivers.includes(p.id) || q.parents.includes(p.id)) && last(p)['?taught ' + q.id] === undefined)).sort((a, b) => tieOf(p, b).closeness - tieOf(p, a).closeness)[0]; };

// ------------------------------------------------------------ in the course of a day
const near = (w: World, at: Vec3, r: number, ok: (t: Thing) => boolean): Thing | undefined => { let best: Thing | undefined, d = r; for (const t of w.around(at, r)) { if (t.gone || t.inside) continue; const n = dist2(w.posOfThing(t), at); if (n < d && ok(t)) { best = t; d = n; } } return best; };
const SOFT = new Set(['cloth', 'blanket', 'firewood', 'log', 'plank', 'basket', 'rope']), QUIET = new Set(['resting', 'walking', 'looking round', 'visiting a grave', 'praying', 'keeping company', '']), TOYS = new Set(['ball', 'doll', 'hoop', 'basket', 'offcut', 'cloth', 'broom']);
const use = (manner: GiftFamily | 'cold', target?: string, amount = 0.45, more: Partial<Habit> = {}): Habit => ({ verb: 'gift', manner, ...(target ? { target } : {}), amount, ...more });
interface Chance { /** The steps as they become. */ plan: Habit[]; /** Need, not leisure: done whoever looks on. */ must?: boolean }
interface Day { w: World; p: Person; g: Gift; r: number; at: Vec3; steps: Habit[]; name: string; inside: boolean; roll(k: string): number }
const walk = (d: Day, ref: string, pos: Vec3): Habit[] => (dist2(d.at, pos) > Math.min(reachOf(d.g), 2.2) ? [{ verb: 'go', target: ref }] : []);
const before = (d: Day, i: number, ...x: Habit[]): Chance => ({ plan: [...d.steps.slice(0, i), ...x, ...d.steps.slice(i)] }), after = (d: Day, i: number, ...x: Habit[]): Chance => before(d, i + 1, ...x);
const at_ = (d: Day, ...verbs: string[]): number => d.steps.findIndex((s) => verbs.includes(s.verb));
const thing = (d: Day, s: Habit | undefined): Thing | undefined => (s ? d.w.thing(resolve(d.p, s.target)) : undefined), body = (d: Day, s: Habit | undefined): Person | undefined => (s ? d.w.person(resolve(d.p, s.target)) : undefined);

/** Where, in what somebody is about to do anyway, each kind would come to hand. */
const COMES: Record<GiftFamily, (d: Day) => Chance | undefined> = {
  heat(d) {
    const { w, p, r, at, steps } = d, b = p.body, i = at_(d, 'kindle'), t = thing(d, steps[i]), air = w.weather.at(w.now, at[0], at[2]);
    if (r > 0) { const c = [...w.store.t.cell.values()].filter((x) => x.fire > 0.1 && Math.hypot(x.x - at[0], x.z - at[2]) < reachOf(d.g) + 0.8).sort((x, y) => y.fire - x.fire)[0]; if (c && soulOf(w, p).temper.nerve > -0.5) return { plan: [use('cold', spot(c.x, c.z), [0.9, 0.9, 0.7, 0.5][r]!), ...steps], must: true }; }
    if (b.warmth < 36) return { plan: [use('heat', id(p.id), 0.5), ...steps], must: true };
    if (t && d.roll('light') < 0.75) return { plan: [...steps.slice(0, i), ...walk(d, id(t.id), t.pos), use('heat', id(t.id), 0.45), ...steps.slice(i + 1)] };
    // Wood is far, and the stones are here.
    if (r > 0 && steps.some((s) => s.verb === 'take' && thing(d, s)?.model === 'firewood')) { const h = thing(d, steps.at(-1)); if (h && (h.model === 'hearth' || h.model === 'oven') && d.roll('stones') < 0.6) return { plan: [{ verb: 'go', target: id(h.id) }, use('heat', id(h.id), 0.6)] }; }
    const k = at_(d, 'support', 'feed', 'embrace'), q = body(d, steps[k]); if (q) { if (q.body.warmth < 46 && d.roll('warm') < 0.8) return before(d, k, use('heat', id(q.id), r > 1 ? 0.25 : 0.45)); if (q.body.impairments.some((x) => x.severity > 0.06 && x.cause !== 'cold') && steps[k]!.verb === 'support' && d.roll('cool') < 0.85) return before(d, k, use('cold', id(q.id), r > 1 ? 0.2 : r ? 0.35 : 0.6)); }
    if (b.impairments.some((x) => x.severity > 0.12 && x.cause !== 'cold') && b.warmth > 55 && d.roll('own') < 0.3) return { plan: [use('cold', id(p.id), r > 1 ? 0.2 : 0.4), ...steps] };
    const food = near(w, at, 3, (x) => x.model === 'food' && !!x.spoilT && x.spoilT > w.now && x.spoilT < w.now + 1.5 * DAY && (x.portions ?? 0) >= 2); if (food && !food.held && d.roll('keep') < (air.temperature > 14 ? 0.4 : 0.15)) return after(d, steps.length - 1, use('cold', id(food.id), 0.45));
    const clay = near(w, at, 3, (x) => x.material === 'clay' && x.holds !== undefined && x.wet < 0.2); if (clay && r > 0 && d.roll('fire') < 0.7) return { plan: [use('heat', id(clay.id), 0.6), ...steps] };
    const damp = near(w, at, 5, (x) => x.wet > 0.35 && SOFT.has(x.model) && !x.fixed); if (damp && (d.inside || air.rain < 0.1) && d.roll('dry') < 0.35) return { plan: [...walk(d, id(damp.id), damp.pos), use('heat', id(damp.id), 0.45), ...steps] };
    if (steps[0]?.verb === 'sleep' && air.temperature < 9 && b.warmth < 60 && d.roll('bed') < 0.6) return { plan: [use('heat', id(p.id), 0.35), ...steps] };
    if (air.temperature > 24 && b.warmth > 90 && d.roll('hot') < 0.25) return { plan: [use('cold', id(p.id), 0.3), ...steps] };
    // Children draw frost on whatever stands about, and melt it again.
    if (d.name === 'playing' && d.roll('frost') < 0.35) return { plan: [use(d.roll('which') < 0.6 ? 'cold' : 'heat', undefined, 0.35), ...steps] };
    return undefined;
  },
  air(d) {
    const { w, p, r, at, steps } = d, go = steps[0]; if (p.riding && go?.verb === 'go' && r > 0) { const m = /^@(.+),(.+)$/.exec(go.target ?? ''); if (m) { const x = Number(m[1]) - at[0], z = Number(m[2]) - at[2]; return { plan: [use('air', undefined, 0.8, { bearing: ((Math.atan2(x, -z) * 180) / Math.PI + 360) % 360 }), ...steps], must: true }; } }
    const i = at_(d, 'clean'); if (i >= 0 && d.roll('sweep') < 0.6) return { plan: [...steps.slice(0, i), use('air', undefined, 0.35), { ...steps[i]!, minutes: (steps[i]!.minutes ?? 6) * (r > 0 ? 0.4 : 0.7) }, ...steps.slice(i + 1)] };
    if (['smithing', 'cooking', 'pottery', 'getting warm'].includes(d.name) && r < 2) { const h = near(w, at, 3, (x) => (x.model === 'hearth' || x.model === 'oven') && (x.state?.burning ?? 0) > 0); if (h && d.roll('bellows') < 0.45) return { plan: [use('air', id(h.id), 0.3), ...steps] }; }
    const k = at_(d, 'harvest', 'tend'); if (k >= 0 && !d.inside && d.roll('chaff') < 0.3) return after(d, k, use('air', undefined, 0.35));
    const damp = near(w, at, 6, (x) => x.wet > 0.35 && SOFT.has(x.model) && !x.fixed); if (damp && w.weather.at(w.now, at[0], at[2]).rain < 0.1 && d.roll('dry') < 0.4) return { plan: [...walk(d, id(damp.id), damp.pos), use('air', id(damp.id), 0.4), ...steps] };
    if (d.name === 'playing' && d.roll('puff') < 0.5) { const toy = near(w, at, reachOf(d.g) + 1, (x) => TOYS.has(x.model) && !x.fixed && !x.held); return { plan: [use('air', toy && id(toy.id), r > 1 ? 0.2 : 0.45), ...steps] }; }
    if (!d.inside && w.weather.at(w.now, at[0], at[2]).temperature > 23 && d.roll('breeze') < 0.3) return { plan: [use('air', undefined, 0.25), ...steps] };
    return undefined;
  },
  bond(d) {
    const { w, p, r, at, steps } = d, i = at_(d, 'repair'), t = thing(d, steps[i]); if (t && d.roll('mend') < 0.8) return { plan: [...steps.slice(0, i), ...walk(d, id(t.id), w.posOfThing(t)), use('bond', id(t.id), 0.6), ...steps.slice(i)] };
    const aboard = steps.find((s) => s.verb === 'go' && s.manner === 'launch'), raft = thing(d, aboard); if (raft && d.roll('trust') < 0.85) return before(d, steps.indexOf(aboard!), { verb: 'go', target: id(raft.id) }, use('bond', id(raft.id), 0.8));
    const k = at_(d, 'support'), q = body(d, steps[k]); if (q && q.body.impairments.some((x) => x.severity > 0.12 && !['burns', 'cold'].includes(x.cause ?? '')) && d.roll('hold') < 0.8) return before(d, k, use('bond', id(q.id), 0.5));
    const m = at_(d, 'lay', 'build', 'join', 'make'); if (m >= 0) { const x = near(w, at, 2.6, (y) => !y.held && (y.wear > 0.1 || y.model === 'log' || y.model === 'plank' || y.model === 'bench' || y.model === 'stool')); if (x && d.roll('joint') < 0.45) return after(d, m, use('bond', id(x.id), 0.5)); }
    if (QUIET.has(d.name) || d.name === 'cleaning' || d.name === 'carpentry') { const x = near(w, at, 3, (y) => y.wear > 0.25 && !y.held); if (x && d.roll('crack') < 0.35) return { plan: [...walk(d, id(x.id), w.posOfThing(x)), use('bond', id(x.id), 0.5), ...steps] }; }
    // The thought of somebody who is not here.
    if (QUIET.has(d.name)) { const gone = hearts(w, p).slice(0, 6).filter((q_) => dist2(w.at(q_), at) > 40 && dist2(w.at(q_), at) <= FELT[r]!), over = gone.some((q_) => q_.island !== p.island); if (gone.length && d.roll('dear') < (over ? 0.4 : 0.1)) return { plan: [use('bond', id((gone.find((q_) => q_.island !== p.island) ?? gone[0]!).id), 0.4), ...steps] }; }
    if (d.name === 'playing' && d.roll('stack') < 0.3) { const x = near(w, at, 2.6, (y) => !y.held && !y.fixed); return x && { plan: [use('bond', id(x.id), 0.4), ...steps] }; }
    return undefined;
  },
  echo(d) {
    const { w, p, r, at, steps } = d, heard = p.heard.some((h) => h.surface), sung = at_(d, 'sing'), read = at_(d, 'say');
    if (d.name === 'visiting a grave') { const i = at_(d, 'wait'); if (i >= 0 && d.roll('grave') < 0.7) return after(d, i, use('echo', steps[0]?.verb === 'go' ? steps[0].target : undefined, 0.4)); }
    if (sung >= 0 && heard && d.roll('song') < 0.45) return after(d, sung, use('echo', undefined, 0.5)); if (read >= 0 && d.name === 'reading aloud' && d.roll('verse') < 0.5) return after(d, read, use('echo', undefined, r > 0 ? 0.9 : 0.5));
    if (['teaching', 'lessons'].includes(d.name) && heard && d.roll('lesson') < 0.15) return { plan: [use('echo', undefined, 0.4), ...steps] };
    if (d.name === 'playing' && heard && d.roll('mimic') < 0.45) return { plan: [use('echo', undefined, 0.4), ...steps] };
    if (QUIET.has(d.name) && d.roll('listen') < 0.1 && lingering(w, at, d.g.tier).length) { const st = p.inside ? w.store.t.structure.get(p.inside) : [...w.store.t.structure.values()].find((s) => dist2(s.pos, at) < Math.hypot(s.w, s.d) / 2 + 3); return { plan: [use('echo', st && id(st.id), 0.35), ...steps] }; }
    return undefined;
  },
};
const embers = (w: World, at: Vec3, r: number): boolean => !!near(w, at, r, (x) => (x.model === 'hearth' || x.model === 'oven') && (x.state?.burning ?? 0) > 0) || [...w.store.t.cell.values()].some((c) => c.fire > 0.05 && Math.hypot(c.x - at[0], c.z - at[2]) < r + 4);
/** Against somebody who attacks, before the next blow. Never against anybody under thirteen. */
function shove(d: Day): Chance | undefined {
  const { w, p, g, r } = d; if (r < 1 || g.family !== 'air' && g.family !== 'heat') return undefined; const q = inFray(w, p); if (!q || !q.alive || spent(w, q) || !q.being && w.age(q) < 13 || !d.steps.some((s) => ['strike', 'guard'].includes(s.verb)) || dist2(w.at(q), d.at) > reachOf(g) || d.roll('fray') > 0.6 + 0.3 * temper(p) || custom(w, p.island).lent && chance(p.id, 'in anger') < heeds(p)) return undefined;
  return { plan: [use(g.family, id(q.id), clamp(0.6 + 0.3 * temper(p), 0.3, 1)), ...d.steps], must: true };
}

/** When they last set out to somebody they felt. Whoever finds no way there goes on with their day and tries again later. */
const drawn = new WeakMap<Person, number>();
/** The steps habit has just laid out, with a gift in them where one comes to hand, or breaks out by itself. */
export function touched(w: World, p: Person, steps: Habit[]): Habit[] {
  if (!steps.length || !p.gifts.length || p.being || p.visitor || p.asleep || p.carriedBy || p.posture === 'collapsed' || !p.routine || w.swimming(p) || steps.some((s) => s.verb === 'answer' || s.verb === 'propose')) return steps; const l = p.routine.last, age = w.age(p); if (age < 3) return steps;
  // Somebody dear is in trouble somewhere. Whoever felt it goes that way.
  for (const k of Object.keys(l)) if (k.startsWith('?drawn ')) { const q = w.person(k.slice(7)); if (!q?.alive || w.now - l[k]! > 2 * HOUR || q.island !== p.island || dist2(w.at(q), w.at(p)) < 5) { delete l[k]; continue; } if (age > 10 && drawn.get(p) !== w.now && !shunned(w, q.id, w.at(p))) { drawn.set(p, w.now); return [{ verb: 'go', target: id(q.id), manner: 'run' }, { verb: 'support', target: id(q.id), minutes: 5 }]; } }
  const quiet = w.now - (l['?stir'] ?? w.now); if (l['?stir'] === undefined || quiet >= 20 * MINUTE) { l['?stir'] = w.now; if (quiet && p.body.energy > 10) for (const g of p.gifts) if (!knows(g) && (BOLD || !fierce(g)) && chance(w.seed, p.id, g.stage, w.now, 'stirs') < restless(w, p, g, Math.min(3, quiet / HOUR))) return [bolt(w, p, g), ...steps]; }
  // Where the Scripture says that a gift is to be shown to the priest, those who heed it go there with it in the next days, by daylight.
  if (l['?shows'] !== undefined && age >= 5 && p.body.energy > 40 && !p.routine.name?.startsWith('getting')) { const at = w.at(p), g = p.gifts.find((x) => knows(x) && x.readyT <= w.now && (BOLD || !fierce(x))), h = dateOf(w.now, w.store.meta.calendar).hour, q = w.humans().filter((x) => x.trade === 'priest' && x.id !== p.id && x.island === p.island && !x.asleep && dist2(w.at(x), at) < 250).sort((x, y) => dist2(w.at(x), at) - dist2(w.at(y), at))[0]; if (w.now - l['?shows']! > 3 * DAY) delete l['?shows']; else if (g && q && h > 8 && h < 19 && chance(p.id, Math.floor(w.now / (30 * MINUTE)), 'now') < 0.35) { delete l['?shows']; l['?gift'] = w.now + HOUR; return [{ verb: 'go', target: id(q.id) }, use(g.family, undefined, [0.4, 0.3, 0.15, 0.08][RANK[g.tier]]!), { verb: 'wait', minutes: 3, anim: 'talk', with: q.id, as: 'showing the priest what is in them' }]; } }
  if (p.body.energy < 24 || (l['?gift'] ?? 0) > w.now && !inFray(w, p) && p.body.warmth > 36) return steps;
  const at = w.at(p), slot = Math.floor(w.now / (30 * MINUTE)), name = p.routine.name ?? ''; let shy: boolean | undefined;
  for (const g of p.gifts) {
    if (!knows(g) || g.readyT > w.now) continue; const r = RANK[g.tier], d: Day = { w, p, g, r, at, steps, name, inside: !!p.inside, roll: (k) => chance(p.id, g.family, k, slot) }, c = shove(d) ?? COMES[g.family](d); if (!c || c.plan === steps || !BOLD && !c.must && fierce(g)) continue;
    // A wind near an open fire carries embers. Whoever can raise one knows that and leaves it, except a sure hand, a child or somebody rash.
    if (r > 0 && g.family === 'air' && !c.must && !(r === 1 && practised(p, CRAFT.air) >= 0.3) && embers(w, at, 4 + 5 * r) && chance(p.id, slot, 'rash') > (age < 13 ? 0.15 : soulOf(w, p).temper.nerve > 0.5 ? 0.06 : 0.01)) continue;
    // Whoever carries something strong knows it, and uses little of it for ordinary things. The strong ones are not spent on small matters either, for they take days to come back.
    const near_ = r > 1 && g.family === 'heat' && !c.must && w.living().some((q) => q.id !== p.id && !q.being && dist2(w.at(q), at) < (r > 2 ? 13 : 6)); if (near_) continue; for (const s of c.plan) if (s.verb === 'gift' && !steps.includes(s) && !s.target?.startsWith('@') && !inFray(w, p)) s.amount = (s.amount ?? 0.4) * [1, 0.9, 0.35, 0.16][r]!;
    if (!c.must && r > 1 && chance(p.id, slot, 'spare', g.stage) > (r > 2 ? 0.12 : 0.5)) continue; if (!c.must && (shy ??= !open(w, p) && watched(w, p))) continue;
    for (const s of c.plan) if (s.verb === 'gift' && !steps.includes(s)) { s.stage = g.stage; const said = wordsFor(w, p, g); if (said) s.label = said; }
    l['?gift'] = w.now + (0.4 + 1.8 * chance(p.id, w.now, 'gap')) * HOUR * (age < 13 ? 1.6 : 1); return c.plan;
  }
  return steps;
}
/** A house has burned because of what somebody can do. They know it best themselves, and those of the house who saw it draw their own conclusions. */
export function kindled(w: World, by: Person, since: number, house: string, lived: Person[]): void {
  const g = by.gifts.find((x) => (x.family === 'heat' || x.family === 'air') && x.usedT !== undefined && Math.abs(x.usedT - since) < HOUR); if (!g) return;
  if (knows(g) && by.alive) { sway(w, by, -0.2, 0.8); stir(w, by, -0.45, house + ' burned because of what is in you', { how: 'shame' }); w.remember(by, cap(house) + ' burned, and it began with what is in me.', { salience: 0.9, cues: ['gift', g.family, 'fire', house] }); }
  for (const q of lived) if (q.id !== by.id && q.alive && (q.seen['~' + by.id + g.family] ?? -1e12) >= g.usedT! - MINUTE) { sway(w, q, -0.2, 0.8); feel(w, q, by, -0.12, 0, 'The fire in your house began with their gift'); w.remember(q, 'The fire in ' + house + ' began with what ' + w.nameFor(q, by) + ' can do.', { salience: 0.75, cues: ['gift', g.family, 'fire', w.nameFor(q, by)] }); }
}
/** What it does when it breaks out by itself depends on what lies near. Nothing about it is meant. */
function bolt(w: World, p: Person, g: Gift): Habit {
  const at = w.at(p), some = (ok: (t: Thing) => boolean): string | undefined => { const t = w.held(p)[0] ?? near(w, at, 1.8, ok); return t && id(t.id); }, how = { as: 'loose', amount: (0.35 + 0.4 * chance(p.id, w.now, 'burst')) * (g.family === 'heat' ? [1, 1, 0.62, 0.5] : [1, 1, 0.8, 0.55])[RANK[g.tier]]! };
  if (g.family === 'air') return { verb: 'gift', manner: 'air', bearing: 360 * chance(p.id, w.now, 'way'), ...how }; if (g.family === 'heat') { const t = some((x) => !x.fixed); return { verb: 'gift', manner: chance(p.id, w.now, 'cold') < 0.4 ? 'cold' : 'heat', ...(t ? { target: t } : {}), ...how }; }
  if (g.family === 'bond') { const t = some((x) => x.wear > 0.05) ?? some(() => true); return { verb: 'gift', manner: 'bond', ...(t ? { target: t } : {}), ...how }; } return { verb: 'gift', manner: 'echo', ...how };
}

/** Trying it out, alone or with somebody who has the same in them. */
export const PRACTICE: Occupation = {
  name: 'practising a gift', means: 'try what you can do without touching', as: 'trying something with bare hands', minutes: 25, listed: true,
  pull(w, p, c) { if (c.age < 5 || c.h < 7.5 || c.h > 20 || p.body.energy < 45) return 0; const own = p.gifts.filter((g) => knows(g) && g.readyT <= w.now); if (!own.length) return 0; const s = soulOf(w, p).temper, low = 1 - Math.max(...own.map((g) => practised(p, CRAFT[g.family]))); return Math.max(0.05, (0.2 + 0.18 * s.wonder + 0.25 * regard(w, p)) * (0.5 + low) * (c.age < 18 ? 1.5 : c.age > 60 ? 0.6 : 1) + (own.some((g) => pupil(w, p, g)) ? 0.35 : 0)); },
  lay(w, p, _c, r) {
    const d = (r.data ??= {}), n = (d.tries as number | undefined) ?? 0, own = p.gifts.filter((g) => knows(g) && g.readyT <= w.now); if (n >= 3 || !own.length || p.body.energy < 35) return null; d.tries = n + 1; const g = own[Math.floor(chance(p.id, w.now, 'which') * own.length)]!, q = n ? undefined : pupil(w, p, g), at = w.at(p);
    if (q) { d.tries = 3; r.last['?taught ' + q.id] = w.now; return [{ verb: 'go', target: id(q.id) }, { verb: 'show_how', target: id(q.id), label: CRAFT[g.family], minutes: 20 }]; }
    // Away from the eyes of those who would mind.
    const away: Habit[] = []; if (!n && !open(w, p) && watched(w, p)) for (let i = 0; i < 8; i++) { const [x, z] = fromBearing(360 * chance(p.id, w.now, i)), k = 22 + 20 * chance(p.id, w.now, i, 'far'), a = at[0] + x * k, b = at[2] + z * k; if (w.space.footing(a, b) % 2 === 1 && w.terrain.height(a, b) > 0.35) { away.push({ verb: 'go', target: spot(a, b) }); break; } }
    const t = away.length ? undefined : near(w, at, reachOf(g), (x) => !x.fixed && !x.held && x.mass < 12), strong = RANK[g.tier]; if (g.family === 'bond' && !t && !hearts(w, p).length) return null; r.last['?gift'] = w.now + HOUR;
    return [...away, use(g.family === 'heat' && chance(p.id, w.now, 'cold') < 0.45 ? 'cold' : g.family, t && g.family !== 'echo' ? id(t.id) : undefined, [0.4, 0.35, 0.2, 0.1][strong]!), { verb: 'wait', minutes: 1 + 3 * chance(p.id, w.now, 'look'), anim: 'look_around', as: 'looking at their own hands' }];
  },
};

// ------------------------------------------------------------ what they know about it themselves
/** Only what they have found out, how strong it is, and what came of it so far. */
export function giftLines(w: World, p: Person): string[] {
  return p.gifts.filter(knows).map((g) => { const n = g.uses ?? 0, hand = p.skills[CRAFT[g.family]] ?? 0; return giftFeeling(g.family) + (g.tier === 'legendary' ? ' It is vast, and it empties you.' : g.tier === 'gold' ? ' It is strong and slow to return.' : g.tier === 'silver' ? '' : ' It is small and comes easily.') + (n && hand < 15 ? ' It still goes wrong now and then.' : '') + (g.usedT !== undefined && g.last ? ' You last did it ' + ago(w.now - g.usedT) + ': ' + g.last : n ? '' : ' You have hardly tried it.'); });
}
