// Small things that are counted: who has how many, how they are come by, what they do, and what becomes of them. A purse and a heap are one entry with a count, however much is in them.
import { DAY, type Id, type Vec3 } from '../shared/units.ts';
import { GOODS, type Coin, type Goods } from '../shared/money.ts';
import type { Person, Thing } from './state.ts';
import type { World } from './world.ts';
import { spawn } from './matter.ts';
import { chance } from './util.ts';

export const coinOf = (w: World, s: string): Coin | undefined => (s.startsWith('c:') ? w.store.meta.money?.coins[s.slice(2)] : undefined);
/** What somebody takes a piece for: a false one for the one it is made after. */
export const face = (w: World, s: string): string => { const c = coinOf(w, s); return c?.as ? 'c:' + c.as : s; };
export function goodsOf(w: World, s: string): Goods {
  const c = coinOf(w, s); if (!c) return GOODS[s] ?? GOODS.shell!; const m = GOODS[c.metal]!, k = c.metal === 'silver' ? 'silver' : 'copper';
  return { one: `${k} piece with ${c.sign}`, many: `${k} pieces with ${c.sign}`, ru: [k === 'silver' ? 'серебряная монета' : 'медная монета', k === 'silver' ? 'серебряные монеты' : 'медные монеты', k === 'silver' ? 'серебряных монет' : 'медных монет'], mass: m.mass * c.weight, keeps: 1, splits: 1, plain: 0.85, material: m.material, tint: m.tint };
}
export const some = (w: World, s: string, n: number): string => { const g = goodsOf(w, s), k = Math.round(n * 10) / 10; return k === 1 ? (/^[aeiou]/.test(g.one) ? 'an ' : 'a ') + g.one : `${k} ${g.many}`; };

export const has = (p: Person, s: string): number => p.purse?.[s] ?? 0;
export function put(w: World, p: Person, s: string, n: number): void { const l = (p.purse ??= {}), v = Math.round(((l[s] ?? 0) + n) * 100) / 100; l[s] = v >= 0.05 ? v : undefined; w.touch(p); }
export const sortsOf = (p: Person): string[] => { const out: string[] = []; for (const k in p.purse) if ((p.purse[k] ?? 0) > 0) out.push(k); return out; };
/** What lies in the open as a heap of one sort. */
export function heap(w: World, at: Vec3, s: string, n: number, owner?: Id): Thing {
  const g = goodsOf(w, s), r = Math.min(0.6, 0.05 + 0.02 * Math.cbrt(n)); return spawn(w, 'part', [at[0], at[1] + 0.1, at[2]], { name: n > 60 ? 'a heap of ' + g.many : some(w, s, n), material: g.material, portions: n, mass: Math.max(0.02, g.mass * n), shape: { type: 'box', size: [r * 2, r * 0.7, r * 2] }, special: { kind: 'goods', data: { sort: s, tint: g.tint } }, ...(owner ? { owner } : {}) });
}
/** Of what sort a thing is that can be counted out: a heap from here, or one that came out of nothing under such a name. */
export function countable(t: Thing): { s: string; n: number } | undefined {
  if (t.special?.kind === 'goods') return { s: t.special.data.sort as string, n: t.portions ?? 1 }; if (t.special || t.text || t.inscription || t.fixed || t.holds) return undefined;
  const m = /\b(shells|salt|beads|copper rings|furs|silver)\b/i.exec(t.name); if (!m || !/\b(?:heap|pile|handful|pouch|hoard|bits|lumps?|cakes?) of\b/i.test(t.name) && !/^\d/.test(t.name)) return undefined;
  const s = { shells: 'shell', salt: 'salt', beads: 'bead', 'copper rings': 'ring', furs: 'fur', silver: 'silver' }[m[1]!.toLowerCase()]!; return { s, n: Math.max(1, Math.round(t.portions ?? t.mass / GOODS[s]!.mass)) };
}

// ------------------------------------------------------------ how it is come by
/** Hours of work for one piece near each place, missing where the ground has none. */
const found = new WeakMap<World, Map<Id, Partial<Record<string, number>>>>();
export function near(w: World, site: Id): Partial<Record<string, number>> {
  let all = found.get(w); if (!all) found.set(w, (all = new Map())); const old = all.get(site); if (old) return old; const s = w.store.meta.sites.find((x) => x.id === site), out: Partial<Record<string, number>> = {}; if (!s) return out;
  // A look round within a good walk. Only what really lies there can be brought home.
  let sea = Infinity, wood = 0, n = 0, clay = false; const ore: Partial<Record<string, number>> = {}, land = w.terrain.wide;
  for (let r = 60; r <= 900; r += 70) for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283 + r, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r, h = w.terrain.height(x, z); if (h < 0.4) sea = Math.min(sea, r); if (!land) continue; const k = land.spot(x, z); n++; if (k.biome === 'wood' || k.biome === 'pines' || k.biome === 'snow') wood++; if (k.ore) ore[k.ore] = Math.min(ore[k.ore] ?? Infinity, r); if (k.ore === 'clay') clay = true; }
  const way = (r: number): number => 1 + r / 900; if (sea < 900) { out.shell = 0.12 * way(sea); out.salt = 0.7 * way(sea); } if (ore.salt) out.salt = 0.3 * way(ore.salt); if (ore.copper) out.ring = 0.8 * way(ore.copper); if (ore.silver) out.silver = 1.1 * way(ore.silver);
  if (n && wood / n > 0.2) out.fur = 1.6 / Math.min(1, 0.4 + wood / n); if (clay || sea < 900 && ore.copper) out.bead = 0.5; if (land?.relics(s.x, s.z, 700).length) out.old = 2.6; all.set(site, out); return out;
}

// ------------------------------------------------------------ what it does by itself
/** Once a day: salt keeps food from spoiling, and what does not last grows less. */
export function wearOff(w: World): void {
  for (const p of w.humans()) {
    if (!p.purse) continue; for (const s of sortsOf(p)) { const k = goodsOf(w, s).keeps; if (k < 1) { const n = has(p, s), lost = n * (1 - Math.pow(k, 1 / w.store.meta.calendar.daysPerYear)); if (lost >= 0.05 || chance(p.id, s, w.now) < lost * 20) put(w, p, s, -Math.max(0.05, lost)); } }
  }
  for (const t of w.store.t.thing.values()) { if (t.model !== 'food' || t.gone || !t.owner || !t.spoilT || t.spoilT < w.now || t.spoilT - w.now > 2 * DAY || (t.portions ?? 0) < 4 || t.special?.data.salted) continue; const p = w.person(t.owner), n = t.portions! / 12; if (!p?.alive || has(p, 'salt') < n) continue; put(w, p, 'salt', -n); t.spoilT += 8 * DAY; t.special = { kind: t.special?.kind ?? 'salted', data: { ...t.special?.data, salted: 1 } }; w.touchThing(t); }
}
