// Pieces with a sign. Whoever can work metal can strike them, for themselves or for somebody who asks. What they are taken for is for others to say.
import { DAY, HOUR, type Id } from '../shared/units.ts';
import type { Coin } from '../shared/money.ts';
import type { Group, Person } from './state.ts';
import type { World } from './world.ts';
import type { Occupation } from './routine.ts';
import { id, type Habit } from './habit.ts';
import { MONEY } from './money-switch.ts';
import { coinOf, face, goodsOf, has, put, some } from './goods.ts';
import { belief, foodHour, learn, trusted, worthOf } from './worth.ts';
import { meta } from './barter.ts';
import { greed, has as is, near, ponder, wait } from './estate.ts';
import { crownOf, ruling } from './crown.ts';
import { hold } from './quarrel.ts';
import { practise, practised } from './matter.ts';
import { tieOf } from './ties.ts';
import { way } from './ways.ts';
import { cap } from './verbs.ts';
import { chance, clamp, newId } from './util.ts';

const SIGNS = ['a star', 'a fish', 'an ear of grain', 'a tree', 'a hammer', 'a sun', 'a bird', 'a wheel', 'a ship', 'a hand', 'a tower', 'an eye', 'a horn', 'a leaf', 'three hills', 'a knot'];
/** A sign nobody else has put on metal yet. */
export const signFor = (w: World, k: string): string => { const used = new Set(Object.values(meta(w).coins).map((c) => c.sign)), at = Math.floor(chance(w.seed, k, 'sign') * SIGNS.length); for (let i = 0; i < SIGNS.length; i++) { const s = SIGNS[(at + i) % SIGNS.length]!; if (!used.has(s)) return s; } return SIGNS[at]!; };
/** Turns metal into pieces. bits is how much metal goes in. Returns the coin and how many there are of it now, or why not. */
export function mint(w: World, p: Person, o: { metal: Coin['metal']; bits: number; sign: string; weight?: number; fine?: number; for?: Id; as?: Id }): { coin: Coin; n: number } | string {
  const weight = clamp(o.weight ?? 1, 0.3, 10), fine = clamp(o.fine ?? 1, 0.2, 1), take = Math.min(Math.floor(o.bits), Math.floor(has(p, o.metal))); if (take < 1) return 'You have no metal for that.'; const n = Math.floor(take / (weight * fine)); if (n < 1) return 'That is too little metal.';
  const m = meta(w), old = Object.values(m.coins).find((c) => c.by === p.id && c.sign === o.sign && c.metal === o.metal && c.weight === weight && c.fine === fine && c.for === o.for && c.as === o.as), c: Coin = old ?? { id: newId('cn'), sign: o.sign, by: p.id, ...(o.for ? { for: o.for } : {}), metal: o.metal, weight, fine, island: p.island, t: w.now, n: 0, ...(o.as ? { as: o.as } : {}) }; if (!old) m.coins[c.id] = c; c.n += n; put(w, p, o.metal, -take); put(w, o.for && w.person(o.for)?.alive ? w.person(o.for)! : p, 'c:' + c.id, n); practise(w, p, 'smithing', 1 + n / 40);
  if (o.as) w.store.emit({ kind: 'coin.copied', filter: 'work', text: `${p.name} struck ${n} pieces that pass for those with ${c.sign}`, people: [p.id], pos: w.at(p) }); else w.happen({ kind: old ? 'coin.struck' : 'coin.made', filter: 'work', text: `${p.name} struck ${n} pieces of ${o.metal === 'silver' ? 'silver' : 'copper'} with ${o.sign} on them${o.for ? ' for ' + (w.person(o.for)?.name ?? 'somebody') : ''}`, people: [p.id, ...(o.for ? [o.for] : [])], pos: w.at(p) }, { sight: 16, sound: 0.5, salience: old ? 0.2 : 0.55, cues: ['metal', o.sign], tell: (q) => (q.id === p.id ? null : `${cap(w.nameFor(q, p))} strikes ${o.sign} into small pieces of metal, one after another.`) });
  w.effect({ kind: 'sound', sound: 'hammer', pos: w.at(p), loudness: 0.5 }); return { coin: c, n };
}
/** Whether whoever is to take a piece finds out that it is not what it seems. Then everybody who stands there knows. */
export function detect(w: World, from: Person, to: Person, s: string): boolean {
  const c = coinOf(w, s); if (!c?.as || to.visitor) return false; const real = meta(w).coins[c.as], off = (1 - c.fine) + (real ? Math.max(0, 1 - c.weight / real.weight) : 0), sharp = clamp(0.03 + 0.25 * off + 0.7 * practised(to, 'smithing') * off + 0.1 * practised(to, 'dealing'), 0, 0.9); if (chance(from.id, to.id, w.now, s) >= sharp) return false;
  const seq = w.happen({ kind: 'coin.false', filter: 'people', text: `${to.name} found that a piece with ${c.sign} from ${from.name} was ${c.fine < 1 ? 'not good metal' : 'too light'}`, people: [to.id, from.id], pos: w.at(to) }, { sight: 14, salience: 0.6, cues: [c.sign], tell: (q) => (q.id === from.id ? 'They saw that the piece you gave was a bad one.' : `${cap(w.nameFor(q, to))} shows a piece with ${c.sign} that is ${c.fine < 1 ? 'not good metal' : 'too light'}.`) }), at = w.at(to);
  for (const q of w.humans()) if (!q.visitor && q.island === to.island && w.age(q) >= 8 && (q.id === to.id || Math.hypot(w.at(q)[0] - at[0], w.at(q)[2] - at[2]) < 14)) learn(w, q, s, undefined, q.id === to.id ? 3 : 1.5); if (!from.visitor) hold(w, to, from, 'promise', 0.3, 'gave {y} a bad piece', seq); return true;
}

/** Whose greed outweighs what they hold of order. There are a few of them nearly everywhere. */
export const loose = (p: Person): boolean => greed(p) - 0.6 * way(p, 'order') > 0.1 && !is(p, 'honest', 'devout');
const metalOf = (w: World, p: Person): Coin['metal'] | undefined => (['silver', 'ring'] as const).filter((m) => has(p, m) >= 12 && trusted(w, p, m) > 0.35).sort((a, b) => has(p, b) * worthOf(w, p, b).v - has(p, a) * worthOf(w, p, a).v)[0];
/** What somebody at the anvil would strike today, if anything: what was asked for, pieces of their own, or bad ones after those of another. */
function plan(w: World, p: Person): Parameters<typeof mint>[2] | undefined {
  if (practised(p, 'smithing') < 0.22) return undefined; const m = meta(w), order = m.order?.[p.island], by = w.person(order?.by); if (order && by?.alive && has(by, order.metal) >= 12) return { metal: order.metal, bits: Math.min(200, has(by, order.metal) * 0.8), sign: order.sign, for: by.id };
  const x = metalOf(w, p); if (!x) return undefined; const mine = Object.values(m.coins).find((c) => c.by === p.id && !c.as && !c.for && c.metal === x), here = Object.values(m.coins).find((c) => c.metal === x && c.by !== p.id && !c.as && trusted(w, p, 'c:' + c.id) > 0.45);
  // Whoever is greedy and holds little with order may make what only looks right.
  if (here && loose(p)) return { metal: x, bits: Math.min(60, has(p, x)), sign: here.sign, weight: here.weight, fine: 0.6, as: here.id }; if (here) return undefined;
  return mine || chance(p.id, Math.floor(w.now / DAY), 'strikes') < 0.12 * (1 + greed(p)) ? { metal: x, bits: Math.min(120, has(p, x) * 0.8), sign: mine?.sign ?? signFor(w, p.id), weight: mine?.weight ?? 1 } : undefined;
}
export const MINTING: Occupation[] = [{ name: 'striking pieces', means: 'hammer metal into small pieces of one weight, with a sign on each', as: 'striking small pieces of metal', minutes: 70, listed: true,
  pull: (w, p, c) => (MONEY.on && c.age >= 16 && c.h > 7 && c.h < 19 && (p.purse?.silver || p.purse?.ring || meta(w).order?.[p.island]) && w.now - (p.routine?.last['striking pieces'] ?? -1e12) > 2 * DAY && plan(w, p) ? 1.3 : 0),
  lay(w, p, _c, r) { const d = (r.data ??= {}); if (d.done) return null; const a = w.store.near.closest(w.at(p), 130, (t) => t.model === 'anvil' && !t.held, ['anvil']); if (!a) return null; if (!near(w, p, a.pos, 2.4)) { if (d.went) return null; d.went = 1; return [go(id(a.id))]; } if (!d.at) { const x = plan(w, p); if (!x || ponder(w, p, r, `You have ${some(w, x.metal, has(p, x.metal))} and an anvil before you.`)) return null; d.at = w.now; return [wait(w, p, 45, 80, 'hammer', 'striking small pieces of metal')]; }
    d.done = 1; const x = plan(w, p); if (!x || w.now - (d.at as number) < 0.4 * HOUR) return null; const by = w.person(x.for); if (by) { const bits = Math.floor(x.bits); if (has(by, x.metal) < bits) return null; put(w, by, x.metal, -bits); put(w, p, x.metal, bits); const got = mint(w, p, x); if (typeof got !== 'string') { const fee = Math.max(1, Math.floor(got.n * 0.05)); put(w, by, 'c:' + got.coin.id, -fee); put(w, p, 'c:' + got.coin.id, fee); if (meta(w).order) meta(w).order![p.island] = undefined; } } else mint(w, p, x); return [wait(w, p, 1, 3, 'look_around', 'counting what they made')]; } }];
const go = (target: string): Habit => ({ verb: 'go', target });
/** Whoever has many good pieces and few scruples cuts a little off the rim of each and passes them on as whole. */
function shave(w: World, site: Id): void {
  const m = meta(w); for (const c of Object.values(m.coins)) { if (c.as || c.island !== site || c.weight < 0.8) continue; const s = 'c:' + c.id, p = w.humans().find((q) => q.island === site && !q.visitor && w.age(q) >= 16 && has(q, s) >= 20 && loose(q) && chance(q.id, Math.floor(w.now / DAY), 'shaves') < 0.03); if (!p) continue;
    const n = Math.floor(has(p, s) * 0.7), old = Object.values(m.coins).find((k) => k.as === c.id && k.by === p.id && k.fine === c.fine), k: Coin = old ?? { id: newId('cn'), sign: c.sign, by: p.id, metal: c.metal, weight: Math.round(c.weight * 85) / 100, fine: c.fine, island: site, t: w.now, n: 0, as: c.id }; if (!old) m.coins[k.id] = k; k.n += n; put(w, p, s, -n); put(w, p, 'c:' + k.id, n); put(w, p, c.metal, Math.round(n * c.weight * 15) / 100); w.store.emit({ kind: 'coin.shaved', filter: 'work', text: `${p.name} cut a little off ${n} pieces with ${c.sign}`, people: [p.id], pos: w.at(p) }); } }

/** Where nobody rules, whoever a guild, an order or a village meeting has put at its head, if they have metal for it. */
function headOf(w: World, site: Id): { p: Person; g: Group } | undefined {
  for (const g of w.store.t.group.values()) { if (!g.public || g.island !== site) continue; const l = g.members.filter((m) => { const q = w.person(m.person); return m.untilT === undefined && q?.alive && q.island === site; }); if (l.length < 4) continue; const p = w.person((l.find((m) => m.office) ?? l[0]!).person)!; if (!p.visitor && w.age(p) >= 18 && metalOf(w, p)) return { p, g }; } return undefined;
}
/** Those who rule look at what goes from hand to hand, and some want their own sign on it, or their part in it. */
export function dailyMint(w: World): void {
  const m = meta(w); if (w.speed <= 1) return; for (const s of w.store.meta.sites) { const c = crownOf(w, s.id), crowned = ruling(w, c), head = crowned ? undefined : headOf(w, s.id), r = crowned ?? w.humans().find((q) => q.trade === 'priest' && q.island === s.id && !q.visitor && w.age(q) >= 18 && !!metalOf(w, q)) ?? head?.p; shave(w, s.id); if (!r || r.visitor || r.island !== s.id) continue; const roll = chance(w.seed, r.id, Math.floor(w.now / DAY), 'mint'), x = metalOf(w, r);
    if (x && !(m.order ??= {})[s.id] && roll < 0.1 * (1 + greed(r))) { const own = Object.values(m.coins).find((k) => k.for === r.id && k.metal === x); m.order[s.id] = { by: r.id, sign: own?.sign ?? signFor(w, c && crowned ? c.id : head && r === head.p ? head.g.id : r.id), metal: x, t: w.now }; if (!own) w.store.emit({ kind: 'coin.ordered', filter: 'people', text: `${r.name} asked for pieces of ${x === 'silver' ? 'silver' : 'copper'} with ${m.order[s.id]!.sign} on them${head && r === head.p ? ' in the name of ' + head.g.name : ''}`, people: [r.id], pos: w.at(r), site: s.id }); }
    const o = m.order?.[s.id]; if (o && w.now - o.t > 12 * DAY) m.order![s.id] = undefined; if (!c || !crowned) continue;
    // Some want nothing taken but the pieces with their own sign. It holds as far as people stand by them.
    const mine = Object.values(m.coins).find((k) => k.for === r.id && !k.as && k.n > 40 && trusted(w, r, 'c:' + k.id) > 0.4), ban = m.only?.[s.id]; if (ban && ban.by !== r.id) m.only![s.id] = undefined; else if (!ban && mine && way(r, 'order') + greed(r) > 0.5 && roll > 0.85) { (m.only ??= {})[s.id] = { sort: 'c:' + mine.id, by: r.id, t: w.now }; w.happen({ kind: 'money.only', filter: 'people', text: `${r.name} wants nothing taken in payment but pieces with ${mine.sign}`, people: [r.id], pos: w.at(r), site: s.id }, { sight: 60, sound: 0.8, salience: 0.6, cues: ['ruler', mine.sign], tell: (q) => (q.id === r.id ? null : `${cap(w.nameFor(q, r))} wants nothing taken in payment but pieces with ${mine.sign}.`) }); }
    if (m.dues?.[s.id] || c.part <= 0 || roll < 0.8) continue;
    // A part of the harvest is heavy and spoils. Who trusts something lighter asks for that.
    const best = Object.keys(r.purse ?? {}).filter((k) => goodsOf(w, face(w, k)).splits > 0.6).sort((a, b) => trusted(w, r, b) - trusted(w, r, a))[0]; if (!best || trusted(w, r, best) < 0.55) continue; const v = belief(w, r, best)?.v ?? 0; if (v <= 0.01) continue; const n = Math.max(1, Math.round((c.part * 40 * foodHour(w, r)) / v)); (m.dues ??= {})[s.id] = { sort: face(w, best), n, v, t: w.now, paid: {} }; w.happen({ kind: 'dues.set', filter: 'people', text: `${r.name} asks every house for ${some(w, best, n)} a year instead of a part of the harvest`, people: [r.id], pos: w.at(r), site: s.id }, { sight: 60, sound: 0.8, salience: 0.6, cues: ['ruler'], tell: (q) => (q.id === r.id ? null : `${cap(w.nameFor(q, r))} says that every house is to give ${some(w, best, n)} a year, and no part of the harvest any more.`) });
  }
}
