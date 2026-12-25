// Orders that people found under a vow, squires who are taken in, the accolade, and what it means to be struck from the roll.
// Nobody is appointed by the engine. An order begins with somebody who can fight and has a reason, lives as long as its people do, and judges its own.
import { DAY, HOUR, MINUTE, type Id } from '../shared/units.ts';
import type { Crest, Look } from '../shared/scene.ts';
import type { EventRecord } from './state.ts';
import type { Group, Person, Structure } from './state.ts';
import type { World } from './world.ts';
import type { Occupation } from './routine.ts';
import { VERBS, cap, offerable, type Deal } from './verbs.ts';
import { MASTERY, bind, deed, depth, handOf } from './mastery.ts';
import { SKILLED, best, temper } from './fight.ts';
import { id, spot, type Habit } from './habit.ts';
import { feel, tieOf } from './ties.ts';
import { stir } from './soul.ts';
import { ORDERS, VOWS } from '../client/src/ui/ru/hands.ts';
import { chance, clamp, dist2, newId } from './util.ts';

/** Whom somebody has sworn to serve with arms, and where watch is kept. Filled in by whoever knows about lords and walls. */
export const SERVICE: { lordOf?: (w: World, p: Person) => Person | undefined; /** Each with its height where it is not on the ground. */ posts?: (w: World, island: Id) => readonly (readonly [number, number, number?])[]; mayDub?: (w: World, p: Person) => boolean } = {};
const YOUNGEST = 18, SQUIRE = 14, YEARS = 2;
export const isKnight = (p: Person): boolean => MASTERY.on && p.knight?.rank === 'knight' && !p.knight.fallen;
export const isSquire = (p: Person): boolean => MASTERY.on && p.knight?.rank === 'squire' && !p.knight.fallen;
export const orderOf = (w: World, p: Person): Group | undefined => (p.knight && !p.knight.fallen ? w.store.t.group.get(p.knight.order) : undefined);
const brothers = (w: World, g: Id): Person[] => w.humans().filter((q) => q.knight?.order === g && isKnight(q));
/** Knights who have sworn to serve somebody. */
export const knightsOf = (w: World, lord: Id): Person[] => w.humans().filter((q) => isKnight(q) && SERVICE.lordOf?.(w, q)?.id === lord);
const orders = (w: World): Group[] => [...w.store.t.group.values()].filter((g) => g.order && brothers(w, g.id).length);

// ------------------------------------------------------------ the sign
const COLOURS: [string, string, RegExp][] = [['white', '#e9e4d6', /white|бел/], ['red', '#9c2f2a', /red|красн|ал/], ['blue', '#2f4f7f', /blue|син|голуб/], ['green', '#3f6b45', /green|зел/], ['black', '#25262b', /black|чёрн|черн/], ['yellow', '#d3a53c', /yellow|gold|жёлт|желт|золот/], ['grey', '#7d8186', /gr[ea]y|сер/], ['violet', '#5d4474', /violet|purple|фиолет|лилов/]], LIGHT = new Set(['white', 'yellow', 'grey']);
const SIGNS: [string, RegExp][] = [['cross', /cross|крест/], ['bend', /bend|stripe|полос/], ['chevron', /chevron|angle|roof|угол|стропил/], ['disc', /disc|sun|ring|круг|диск|солнц/], ['star', /star|звезд/], ['wave', /wave|sea|water|волн|мор/], ['tree', /tree|pine|дерев|сосн/], ['tower', /tower|gate|башн|ворот/]];
const tone = (hex: string): string => COLOURS.find((c) => c[1] === hex)?.[0] ?? 'plain';
export const crestSaid = (c: Crest): string => 'a ' + tone(c.charge) + ' ' + (SIGNS[c.sign]?.[0] ?? 'mark') + ' on ' + tone(c.field);
/** From words somebody said, "a white star on blue", or of its own accord, and never one that is worn already. */
export function crestFrom(w: World, words: string, key: string): Crest {
  const t = words.toLowerCase(), found = COLOURS.map((c) => ({ c, i: t.search(c[2]) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i).map((x) => x.c), sign = SIGNS.findIndex((s) => s[1].test(t)), taken = new Set([...w.store.t.group.values()].flatMap((g) => (g.order ? [g.order.crest.field + g.order.crest.sign] : [])));
  for (let i = 0; i < 40; i++) { const f = !i && found[1] ? found[1] : COLOURS[Math.floor(chance(w.seed, key, i, 'field') * COLOURS.length)]!, others = COLOURS.filter((c) => LIGHT.has(c[0]) !== LIGHT.has(f[0])), c = !i && found[0] && found[0] !== f ? found[0] : others[Math.floor(chance(w.seed, key, i, 'charge') * others.length)]!, s = sign >= 0 ? sign : Math.floor(chance(w.seed, key, i, 'sign') * SIGNS.length); if (!taken.has(f[1] + s) || i === 39) return { field: f[1], charge: c[1], sign: s }; }
  return { field: COLOURS[2]![1], charge: COLOURS[0]![1], sign: 4 };
}
/** A shield of their own carries the sign of the order. It stays on it whatever becomes of them. */
const paint = (w: World, p: Person): void => { const g = isKnight(p) ? orderOf(w, p) : undefined; if (!g?.order) return; for (const t of w.held(p)) if (t.model === 'shield' && (!t.owner || t.owner === p.id) && (t.crest?.field !== g.order.crest.field || t.crest?.sign !== g.order.crest.sign)) { t.crest = g.order.crest; w.touchThing(t); } };
/** What a knight is seen in. Squires wear the colour without the sign. */
export function dressed(w: World, p: Person): Partial<Look> | undefined { const g = MASTERY.on ? orderOf(w, p) : undefined; return g?.order ? isKnight(p) ? { over: 'surcoat', crest: g.order.crest } : { over: 'sash', crest: g.order.crest } : undefined; }

// ------------------------------------------------------------ founding, taking in, raising, striking off
const roll = (w: World, g: Group, p: Person, office: string): void => { for (const m of g.members) if (m.person === p.id && !m.untilT) m.untilT = w.now; g.members.push({ person: p.id, office, sinceT: w.now }); w.store.touch('group', g.id); };
export function found(w: World, p: Person, name: string, vow: string, sign: string): Group {
  const g = w.store.put('group', { id: newId('gr'), name, public: true, foundedT: w.now, island: p.island, members: [{ person: p.id, office: 'founder', sinceT: w.now }], possessions: [], order: { vow, crest: crestFrom(w, sign, p.id + name), by: p.id } }); p.knight = { order: g.id, rank: 'knight', t: w.now, madeT: w.now }; w.touch(p);
  w.remember(p, 'I founded ' + name + '. Its vow is ' + vow + ', and its sign is ' + crestSaid(g.order!.crest) + '.', { salience: 1, cues: ['order', 'vow', name] });
  w.happen({ kind: 'order.founded', filter: 'people', text: p.name + ' founded ' + name + ' under the vow ' + vow, people: [p.id], pos: w.at(p) }, { sight: 30, tell: (q, s) => (s && q.id !== p.id ? cap(w.nameFor(q, p)) + ' founds ' + name + ' and vows ' + vow + '.' : null), salience: 0.7, cues: ['order', p.name] }); return g;
}
export function takeIn(w: World, p: Person, by: Person): void {
  const g = orderOf(w, by); if (!g?.order) return; p.knight = { order: g.id, rank: 'squire', t: w.now, under: by.id }; roll(w, g, p, 'squire'); if (!p.learner && w.age(p) >= 13 && depth(by, 'fighting') > depth(p, 'fighting')) bind(w, p, by, 'fighting'); w.touch(p); feel(w, p, by, 0.1, 0.08);
  w.remember(p, 'I am a squire of ' + g.name + ' now, under ' + w.nameFor(p, by) + '. The vow is ' + g.order.vow + '.', { salience: 0.9, cues: ['order', 'squire', g.name] }); w.store.emit({ kind: 'order.squire', filter: 'people', text: by.name + ' took ' + p.name + ' into ' + g.name + ' as a squire', people: [by.id, p.id], pos: w.at(p), witnesses: [p.id, by.id] });
}
/** Two years at least, eighteen at least, and a hand that knows its work. Whoever saved or won something may be raised sooner by a ruler. */
export const readyFor = (w: World, p: Person): string | undefined => { const v = p.knight; if (isKnight(p)) return 'They are a knight already.'; if (w.age(p) < YOUNGEST && !p.visitor) return 'They are too young.'; if (!p.visitor && v && !v.fallen && w.now - v.t < YEARS * w.year) return 'Their time as a squire is not over.'; if (!p.visitor && handOf(p, 'fighting') < 0.4) return 'They do not know enough of arms yet.'; return undefined; };
export function accolade(w: World, p: Person, by: Person): boolean {
  const g = orderOf(w, p) ?? orderOf(w, by); if (!g?.order || readyFor(w, p)) return false; const squired = p.knight?.under; p.knight = { order: g.id, rank: 'knight', t: p.knight && !p.knight.fallen ? p.knight.t : w.now, madeT: w.now, by: by.id, ...(squired ? { under: squired } : {}) }; roll(w, g, p, 'knight'); w.touch(p); feel(w, p, by, 0.12, 0.08); const t = best(w, by); deed(w, by, t, 'laid on the shoulder of ' + p.name + ' when they became a knight'); if (!p.visitor) stir(w, p, 0.4, 'you were made a knight', { how: 'pride' });
  w.onMotion({ actor: by.id, anim: 'accolade', points: [{ t: w.now, pos: w.at(by), yaw: by.yaw }, { t: w.now + 4200, pos: w.at(by), yaw: by.yaw }] }); w.remember(p, w.nameFor(p, by) + ' made me a knight of ' + g.name + '. I vowed ' + g.order.vow + '.', { salience: 1, cues: ['knight', 'vow', g.name] });
  w.happen({ kind: 'knight.made', filter: 'people', text: by.name + ' made ' + p.name + ' a knight of ' + g.name, people: [by.id, p.id], ...(t ? { things: [t.id] } : {}), pos: w.at(p) }, { sight: 40, sound: 14, tell: (q, s) => (s && q.id !== p.id && q.id !== by.id ? cap(w.nameFor(q, by)) + (t ? ' lays ' + (t.model === 'sword' ? 'a blade' : 'a ' + t.model) : ' lays a hand') + ' on the shoulder of ' + w.nameFor(q, p) + ', who rises as a knight of ' + g.name + '.' : null), salience: 0.8, cues: ['knight', p.name] }); return true;
}
export function struckOff(w: World, p: Person, why: string, parent?: number): void {
  const g = orderOf(w, p), v = p.knight; if (!g?.order || !v) return; v.fallen = { t: w.now, why }; for (const m of g.members) if (m.person === p.id && !m.untilT) m.untilT = w.now; w.store.touch('group', g.id); w.touch(p); if (!p.visitor) stir(w, p, -0.5, 'you were struck from the roll of ' + g.name, { how: 'shame' });
  for (const q of brothers(w, g.id)) feel(w, q, p, -0.25, 0); w.remember(p, 'I was struck from the roll of ' + g.name + ', because I ' + why + '. I may not wear its sign any more.', { salience: 1, cues: ['order', 'disgrace', g.name] });
  w.happen({ kind: 'knight.disgraced', filter: 'people', text: g.name + ' struck ' + p.name + ' from its roll, because they ' + why, people: [p.id], pos: w.at(p), ...(parent ? { parent } : {}) }, { sight: 30, tell: (q, s) => (s && q.id !== p.id ? 'The sign of ' + g.name + ' is taken from ' + w.nameFor(q, p) + ', who ' + why + '.' : null), salience: 0.8, cues: ['order', 'disgrace', p.name] });
}
/** What weighs against a vow. The order hears of it when one of its own saw it or is told, and it does not always judge alike. */
const AGAINST: Record<string, [weight: number, why: string]> = { 'person.killed': [0.75, 'killed somebody'], 'wrong.taken': [0.45, 'took what belonged to others'], 'bond.broken': [0.55, 'broke a given word'], 'bond.fled': [0.7, 'ran away from a promise'], 'knight.struck_yielded': [0.8, 'struck somebody who had given in'] };
export function knightly(w: World, e: EventRecord): void {
  if (!MASTERY.on) return; const p = w.person(e.people[0]); if (e.kind === 'person.died' && p?.knight && !p.knight.fallen) { const g = w.store.t.group.get(p.knight.order); if (g?.order && !brothers(w, g.id).some((q) => q.id !== p.id)) w.store.emit({ kind: 'order.ended', filter: 'people', text: 'With ' + p.name + ' died the last knight of ' + g.name, people: [p.id], pos: w.at(p), parent: e.seq }); return; }
  const a = AGAINST[e.kind]; if (!a || !p?.alive || !isKnight(p) || !p.knight) return; const g = orderOf(w, p)!, judges = brothers(w, g.id).filter((q) => q.id !== p.id && (!e.veil?.[p.id] || e.veil[p.id]!.saw.includes(q.id))), q = w.person(e.people[1]); if (!judges.length) return; if (e.kind === 'person.killed' && (q?.being || q?.grudges?.some((x) => x.who === p.id && x.heat > 0.7))) return; const kind = judges.reduce((s, x) => s + tieOf(x, p).warmth, 0) / judges.length, strict = /given in|word|weak|truth/.test(g.order!.vow) ? 0.15 : 0;
  if (chance(w.seed, p.id, e.seq, 'roll') < clamp(a[0] + strict - 0.45 * kind, 0.05, 0.95)) struckOff(w, p, a[1], e.seq);
}
if (MASTERY.on) { SKILLED.yielded = (w, p, q) => { spared.set(q, { who: p.id, until: w.now + 10 * MINUTE }); }; SKILLED.struck = (w, p, q) => { const s = spared.get(p); if (s?.who !== q.id || s.until < w.now || !isKnight(p)) return; spared.delete(p); w.store.emit({ kind: 'knight.struck_yielded', filter: 'people', text: p.name + ' struck ' + q.name + ', who had given in', people: [p.id, q.id], pos: w.at(p) }); }; }
/** Whoever strikes somebody they had let go breaks the oldest rule there is. */
const spared = new WeakMap<Person, { who: Id; until: number }>();

// ------------------------------------------------------------ asked and offered
const SQUIRED: Deal = { words: 'to be taken as your squire', check: (w, p, q) => (!isKnight(q) ? 'They are no knight.' : p.knight && !p.knight.fallen ? 'You are sworn to an order already.' : w.age(p) < SQUIRE && !p.visitor ? 'You are too young for that.' : undefined), data: (w, _p, q) => ({ words: 'to be taken as your squire in ' + (orderOf(w, q)?.name ?? 'the order') }), agreed(w, o) { const p = w.person(o.from), q = w.person(o.to); if (p && q && isKnight(q)) takeIn(w, p, q); return undefined; }, leans: (w, p, q) => fits(w, q) && tieOf(p, q).warmth > -0.05 };
const DUBBED: Deal = { words: 'to make you a knight', check: (w, p, q) => (!isKnight(p) && !SERVICE.mayDub?.(w, p) ? 'Only a knight can do that.' : !orderOf(w, q) && !orderOf(w, p) ? 'They belong to no order.' : q.being ? 'That is not somebody to make a knight.' : readyFor(w, q)), data: (w, p, q) => { const g = orderOf(w, q) ?? orderOf(w, p)!; return { words: 'to make you a knight of ' + g.name + ', if you vow ' + g.order!.vow }; }, agreed(w, o) { const p = w.person(o.from), q = w.person(o.to); return p && q && accolade(w, q, p) ? 'You vow it, and rise as a knight.' : undefined; }, leans: () => true };
const fits = (w: World, q: Person): boolean => { const age = w.age(q); return age >= SQUIRE && age < 34 && !q.grudges?.some((g) => g.heat > 0.9) && !(q.knight?.fallen && w.now - q.knight.fallen.t < 3 * w.year); };
if (MASTERY.on) {
  offerable({ squire: SQUIRED, accolade: DUBBED }, 'With "squire" you ask a knight to take you in, with "accolade" a knight offers to make a squire a knight.');
  const plain = VERBS.found_group.begin; VERBS.found_group.means += ' Manner "order" founds an order of knights: the label is the vow its people make, other says what sign they wear, such as a white star on blue.'; VERBS.found_group.manners!.push('order'); VERBS.found_group.fields = [...(VERBS.found_group.fields ?? []), 'label', 'other'];
  VERBS.found_group.begin = (w, p, s) => { if (s.manner !== 'order') return plain(w, p, s); const [first, ...rest] = (s.text ?? '').split(':'), name = (s.label ? s.text ?? '' : first!).trim().slice(0, 60), vow = (s.label ?? rest.join(':')).trim().slice(0, 140); if (!name) return 'It needs a name.'; if (vow.length < 4) return 'An order needs a vow (label).'; if (p.knight && !p.knight.fallen) return 'You are sworn to an order already.'; if (!p.visitor && (w.age(p) < 20 || handOf(p, 'fighting') < 0.4)) return 'Nobody would follow you in arms yet.'; found(w, p, name, vow, s.other ?? ''); return { ms: 6000, anim: 'high_guard' }; };
}

// ------------------------------------------------------------ by habit
const go = (t: string): Habit => ({ verb: 'go', target: t }), still = (minutes: number, anim: Habit['anim'], as: string, q?: Person, more: Partial<Habit> = {}): Habit => ({ verb: 'wait', minutes, anim, as, ...(q ? { with: q.id } : {}), ...more }) as Habit;
const later = (p: Person, k: string): number => p.routine?.last[k] ?? 0, put = (w: World, p: Person, k: string, days: number): number => { if (p.routine) p.routine.last[k] = w.now + days * DAY; return 0; };
const NOBLE = /loyal|devout|merciful|just|honest|fearless|patient|stern|generous/;
const holy = (w: World, island: Id): Structure | undefined => { const all = [...w.store.t.structure.values()].filter((s) => s.island === island); return all.find((s) => s.kind === 'chapel') ?? all.find((s) => s.kind === 'shrine') ?? all.find((s) => s.kind === 'hall'); };
/** An order takes in only as many as a village can spare from the fields. */
const room = (w: World, g: Group | undefined): boolean => { if (!g) return false; let own = 0, grown = 0; for (const q of w.humans()) { if (q.island === g.island && w.age(q) >= 16) grown++; if (q.knight?.order === g.id && !q.knight.fallen) own++; } return own < 3 + grown / 10; };
const admired = (w: World, p: Person): Person | undefined => w.humans().filter((q) => isKnight(q) && q.island === p.island && !q.visitor && tieOf(p, q).warmth > -0.05 && w.humans().filter((x) => x.knight?.under === q.id && isSquire(x)).length < 2).sort((a, b) => depth(b, 'fighting') + tieOf(p, b).warmth - depth(a, 'fighting') - tieOf(p, a).warmth)[0];
const walks = (w: World, island: Id): readonly (readonly [number, number, number?])[] => { const own = SERVICE.posts?.(w, island); if (own?.length) return own; const c = w.store.meta.sites.find((s) => s.id === island); return c ? [[c.x + 34, c.z], [c.x, c.z + 34], [c.x - 34, c.z], [c.x, c.z - 34]] : []; };
export const KNIGHTS: Occupation[] = !MASTERY.on ? [] : [
  { name: 'founding an order', means: 'found an order of people who can fight, under a vow', as: 'speaking a vow before others', minutes: 30, listed: true,
    pull(w, p, c) { if (c.age < 26 || c.age > 60 || p.visitor || p.knight || c.h < 9 || c.h > 18 || later(p, '?order') > w.now) return 0; const hands = w.humans().filter((q) => q.id !== p.id && q.island === p.island && w.age(q) >= 14 && w.age(q) < 60 && tieOf(p, q).warmth > 0); if (handOf(p, 'fighting') < 0.5 || !p.dispositions.some((d) => NOBLE.test(d)) || orders(w).filter((g) => g.island === p.island).length > Math.floor(hands.length / 22) || hands.length < 4 || chance(p.id, Math.floor(w.now / w.year), 'order') > 0.07) return put(w, p, '?order', 1); return 1; },
    lay(w, p, _c, r) { const d = (r.data ??= {}); if (d.done) return null; if (!d.way) { d.way = 1; const s = holy(w, p.island); if (s) return [go(spot(s.pos[0], s.pos[2] + s.d / 2 + 2))]; } d.done = 1; put(w, p, '?order', 40); const free = ORDERS.filter(([n]) => ![...w.store.t.group.values()].some((g) => g.name === n)), name = free[Math.floor(chance(p.id, w.now, 'name') * free.length)]?.[0]; if (!name) return null; found(w, p, name, VOWS[Math.floor(chance(p.id, w.now, 'vow') * VOWS.length)]![0], ''); return [still(3, 'high_guard', 'speaking a vow before others')]; } },
  { name: 'asking to be a squire', means: 'ask a knight you look up to to take you in', as: 'asking to be taken as a squire', minutes: 25, listed: true,
    pull(w, p, c) { if (c.age < SQUIRE || c.age > 27 || p.visitor || p.knight && !p.knight.fallen || c.h < 8 || c.h > 19 || later(p, '?squire') > w.now) return 0; const q = admired(w, p); if (!q || !fits(w, p) || !room(w, orderOf(w, q)) || temper(p) + 0.8 * depth(p, 'fighting') + 0.5 * tieOf(p, q).warmth + (p.dispositions.some((d) => NOBLE.test(d) || d === 'ambitious') ? 0.25 : 0) + 0.3 * chance(p.id, q.id) < 0.4) return put(w, p, '?squire', 2); return 0.9; },
    lay(w, p, _c, r) { const d = (r.data ??= {}), q = w.person(d.q as Id | undefined) ?? admired(w, p); if (!q || d.done || !w.conscious(q)) return null; d.q = q.id; if (dist2(w.at(q), w.at(p)) > 2) return (d.way = ((d.way as number | undefined) ?? 0) + 1) as number > 4 ? null : [go(id(q.id))]; d.done = 1; put(w, p, '?squire', 4); if (w.speed <= 1) return [{ verb: 'propose', target: id(q.id), manner: 'squire' }]; if (SQUIRED.leans!(w, q, p, undefined as never)) takeIn(w, p, q); return [still(3, 'talk', 'asking to be taken as a squire', q)]; } },
  { name: 'keeping vigil', means: 'watch through the night before you are made a knight', as: 'keeping vigil', minutes: 300, listed: true,
    pull(w, p, c) { return isSquire(p) && !p.visitor && !readyFor(w, p) && (c.h > 19.5 || c.h < 2) && later(p, '?vigil') < w.now && w.humans().some((q) => isKnight(q) && q.island === p.island && q.knight!.order === p.knight!.order) ? 14 : 0; },
    lay(w, p, c, r) { const d = (r.data ??= {}), s = holy(w, p.island); d.n = ((d.n as number | undefined) ?? 0) + 1; if (d.n === 1 && s) return [go(spot(s.pos[0], s.pos[2] + s.d / 2 + 1.6))]; if ((d.n as number) > 5) put(w, p, '?vigil', 0.9); if (c.h > 4.6 && c.h < 12 || (d.n as number) > 16) return null; return [still(20, 'kneel', 'keeping vigil', undefined, s ? { face: s.pos } : {})]; } },
  { name: 'giving the accolade', means: 'make a squire a knight who has kept vigil', as: 'making somebody a knight', minutes: 20,
    pull(w, p, c) { if (!isKnight(p) || p.visitor || c.h < 5 || c.h > 19) return 0; return raised(w, p) ? 5 : 0; },
    lay(w, p, _c, r) { const d = (r.data ??= {}), q = w.person(d.q as Id | undefined) ?? raised(w, p); if (!q || d.done || !w.conscious(q)) return null; d.q = q.id; if (dist2(w.at(q), w.at(p)) > 1.7) return (d.way = ((d.way as number | undefined) ?? 0) + 1) as number > 6 ? null : [go(id(q.id))]; if (w.speed <= 1 && !q.visitor && !d.knelt) { d.knelt = 1; w.free(q); q.plan = [still(0.17, 'kneel', 'kneeling before a knight', p)]; return [still(0.045, 'salute', 'making somebody a knight', q)]; } d.done = 1; accolade(w, q, p); return [still(w.speed > 25 ? 2 : 0.07, 'accolade', 'making somebody a knight', q)]; } },
  { name: 'keeping a vow', means: 'do what your order has vowed', as: 'keeping a vow', minutes: 70, listed: true,
    pull(w, p, c) { const g = isKnight(p) && !p.visitor ? orderOf(w, p) : undefined; if (!g || c.h < 6 || c.h > 22 || later(p, 'keeping a vow') > w.now - 9 * HOUR) return 0; return 1.6 * (p.body.vitality < 60 ? 0.2 : 1) * (c.h > 18 && /watch/.test(g.order!.vow) ? 1.8 : 1); },
    lay(w, p, _c, r) {
      const d = (r.data ??= {}), g = orderOf(w, p), n = (d.n = ((d.n as number | undefined) ?? 0) + 1) as number; if (!g?.order || n > 6) return null; if (n === 1) { p.knight!.served = (p.knight!.served ?? 0) + 1; paint(w, p); }
      if (/weak|bread|truth/.test(g.order.vow)) { const q = w.person(d.q as Id | undefined) ?? w.humans().filter((x) => x.id !== p.id && x.island === p.island && w.conscious(x) && !x.visitor && (x.body.vitality < 55 || w.age(x) > 62 || x.body.food < 30)).sort((a, b) => a.body.vitality + a.body.food - b.body.vitality - b.body.food)[0]; if (q && n < 5) { d.q = q.id; if (dist2(w.at(q), w.at(p)) > 2) return [go(id(q.id))]; const food = w.held(p).find((t) => t.model === 'food'); return [food && q.body.food < 60 ? { verb: 'give', thing: id(food.id), target: id(q.id) } as Habit : still(8, 'listen', 'sitting with somebody who needs it', q, { gain: { tie: 0.01, stress: -2 } })]; } }
      if (/teach/.test(g.order.vow)) { const q = w.humans().find((x) => x.knight?.under === p.id && isSquire(x) && w.conscious(x) && x.island === p.island); if (q && n < 5) { if (dist2(w.at(q), w.at(p)) > 2) return [go(id(q.id))]; practiseWith(q); return [still(10, n % 2 ? 'high_guard' : 'cut_side', 'drilling a squire', q)]; } }
      const all = walks(w, p.island), at = all[(Math.floor(w.now / HOUR) + n) % Math.max(1, all.length)], s = at && (at[2] !== undefined ? spot(at[0], at[1]) + ',' + at[2].toFixed(2) : ((x) => x && spot(...x))(w.space.stand(at[0], at[1], 10))); return s ? [go(s), { verb: 'guard', minutes: w.speed > 25 ? 5 : 2 }] : null;
    } },
];
const practiseWith = (q: Person): void => { q.skills.fighting = clamp((q.skills.fighting ?? 0) + 0.12, 0, 100); if (q.deep?.fighting) q.deep.fighting.day = (q.deep.fighting.day ?? 0) + 0.12; };
/** One knight gives it: whoever had them as a squire, or else the best hand of the order in the village. */
const giver = (w: World, q: Person): Person | undefined => { const l = w.humans().filter((x) => isKnight(x) && !x.visitor && x.island === q.island && x.knight!.order === q.knight!.order && w.conscious(x)); return l.find((x) => x.id === q.knight!.under) ?? l.sort((a, b) => depth(b, 'fighting') - depth(a, 'fighting'))[0]; };
const raised = (w: World, p: Person): Person | undefined => w.humans().find((q) => isSquire(q) && !q.visitor && q.island === p.island && q.knight!.order === p.knight!.order && later(q, '?vigil') > w.now && !readyFor(w, q) && w.conscious(q) && giver(w, q)?.id === p.id);

// ------------------------------------------------------------ as others see it
export function vowsSaid(w: World, p: Person): string[] {
  if (!MASTERY.on || !p.knight) return []; const v = p.knight, g = w.store.t.group.get(v.order), under = w.person(v.under), lord = SERVICE.lordOf?.(w, p); if (!g?.order) return []; if (v.fallen) return ['You were a knight of ' + g.name + ' until it struck you from its roll, because you ' + v.fallen.why + '.'];
  return [v.rank === 'squire' ? 'You are a squire of ' + g.name + (under?.alive ? ' under ' + w.nameFor(p, under) : '') + '. Its vow is ' + g.order.vow + '. Its sign is ' + crestSaid(g.order.crest) + '.' : 'You are a knight of ' + g.name + '. You vowed ' + g.order.vow + '. You wear ' + crestSaid(g.order.crest) + (lord ? ', and serve ' + w.nameFor(p, lord) : ', and serve no lord') + '.'];
}
export const worn = (w: World, by: Person, q: Person): string | undefined => { const g = isKnight(q) ? orderOf(w, q) : undefined; if (!g?.order) return undefined; const knows = by.island === q.island || g.members.some((m) => m.person === by.id) || !!by.knows[q.id]; return 'bearing ' + crestSaid(g.order.crest) + (knows ? ', the sign of ' + g.name : ''); };
