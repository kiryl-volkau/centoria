// What the Keeper sees of exchange: what each place counts in and since when, how it came about, what a loaf and an hour of work were given for, who has much and who owes. Nobody in the world sees any of it.
import type { MoneyPlace, MoneyView } from '../shared/money.ts';
import type { World } from './world.ts';
import { MONEY } from './money-switch.ts';
import { goodsOf, has, sortsOf } from './goods.ts';
import { purseWorth } from './worth.ts';

export function moneyView(w: World): MoneyView {
  if (!MONEY.on) return { on: false, places: [], names: {} }; const m = w.store.meta.money, names: MoneyView['names'] = {}, call = (id: string): string => w.person(id)?.name ?? '?', use = (s: string): string => { if (!names[s] && s !== 'food' && s !== 'promise' && s !== 'debt' && s !== 'note') { const g = goodsOf(w, s); names[s] = { one: g.one, many: g.many, ru: g.ru, tint: g.tint }; } return s; }, places: MoneyPlace[] = [];
  for (const s of w.store.meta.sites) {
    const folk = w.humans().filter((p) => p.island === s.id && !p.visitor), x = m?.places[s.id]; if (folk.length < 2 || !x) continue; for (const y of x.years) for (const k in y.of) use(k); const spots = folk.map((p) => p.market?.spot?.[s.id]).filter((q) => !!q && q.n > 5), mid = (k: 'x' | 'z' | 'h' | 'n'): number => spots.reduce((n, q) => n + q![k], 0) / spots.length;
    places.push({ site: s.id, name: s.label, living: folk.length, ...(x.counts ? { counts: { ...x.counts, sort: use(x.counts.sort) } } : {}), past: x.past.map((q) => ({ ...q, sort: use(q.sort) })), first: x.first.map((q) => ({ ...q, sort: use(q.sort), byName: call(q.by), fromName: call(q.from) })), years: x.years.slice(-120),
      rich: folk.filter((p) => p.purse).map((p) => ({ id: p.id, name: p.name, purse: sortsOf(p).map((k): [string, number] => [use(k), has(p, k)]).sort((a, b) => b[1] - a[1]), hours: Math.round(purseWorth(w, p) * 10) / 10 })).filter((p) => p.purse.length).sort((a, b) => b.hours - a.hours).slice(0, 12),
      owes: [...w.store.t.bond.values()].filter((b) => !b.end && b.island === s.id && b.owed >= 1).sort((a, b) => b.owed - a.owed).slice(0, 14).map((b) => ({ under: b.under, underName: call(b.under), over: b.over, overName: call(b.over), owed: Math.round(b.owed), ...(b.of ? { of: use(b.of) } : {}) })),
      coins: Object.values(m!.coins).filter((c) => c.island === s.id).map((c) => { use('c:' + c.id); return { ...c, byName: call(c.by), ...(c.for ? { forName: call(c.for) } : {}), about: Math.round(w.humans().reduce((n, p) => n + has(p, 'c:' + c.id), 0)) }; }).sort((a, b) => a.t - b.t), ...(m!.dues?.[s.id] ? { dues: `${m!.dues[s.id]!.n}|${use(m!.dues[s.id]!.sort)}` } : {}), ...(spots.length > 2 ? { market: { x: Math.round(mid('x')), z: Math.round(mid('z')), h: Math.round(mid('h') * 2) / 2, n: Math.round(mid('n')) } } : {}) });
  }
  return { on: true, places, names };
}
