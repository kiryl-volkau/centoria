// An endless land made from a seed, instead of the few islands of a board. Only what somebody changed is kept with the world, everything else is made again whenever it is needed.
import { randomBytes } from 'node:crypto';
import { homes, landKey, PLOT, wide } from '../shared/wide.ts';
import type { Id } from '../shared/units.ts';
import { manner, peoplesBoard } from './board/peoples.ts';
import { CROPS, type Board } from './found.ts';
import { part } from './parts.ts';
import type { Plant, Store } from './state.ts';
import type { World } from './world.ts';

export const LAND = part('land', 'CENTORIA_LAND');

/** A new world on the land of a seed, with one settlement at every home it offers. Without a seed one is drawn. With `realm` the first open home stays empty, for the ready realm to be set up there. */
export function landBoard(seed = randomBytes(5).toString('hex'), realm = false): ReturnType<typeof peoplesBoard> { const all = homes(seed), open = realm ? all.find((h) => h.land === 'open') : undefined, b = peoplesBoard(seed, all, [], open ? { free: [open.id] } : {}); for (const s of b.sites as Board['sites']) s.on = landKey(seed); return b; }
/** The ground as the seed alone gives it, in the middle of every home, among its houses and farther out. What people dig or build up later does not count. */
const marks = (key: string): number[] => { const w = wide(key); return w.homes.flatMap((h) => [0, 25, 50, 75, 120, 320].flatMap((r, i) => { const x = h.x + Math.cos(i * 2.4) * r, z = h.z + Math.sin(i * 2.4) * r; return [w.height(x, z), w.water(x, z)].map((v) => Math.round(v * 100) / 100); })); };
/** Before an old world opens: its land has to be the one its houses stand on. */
export function sameLand(store: Store): void {
  const { lands, mark } = store.meta.geo, on = lands.find((x) => x.on !== undefined)?.on; if (on === undefined || !mark) return; const now = marks(on);
  if (now.length !== mark.length || now.some((v, i) => Math.abs(v - mark[i]!) > 0.05)) throw new Error('The land of this world no longer comes out as it was founded: ground or water would lie elsewhere under its houses. The program was changed since then. Open the world with the program it was founded with.');
}
/** After founding. */
export function landed(store: Store, board: Board): void { const l = store.meta.geo.lands.find((x) => x.on !== undefined); if (l) store.meta.geo.mark = marks(l.on!); if ('peopled' in board) manner(store, board as ReturnType<typeof peoplesBoard>); }

// ---------------------------------------------------------------- what grows wild
/** Squares whose plants lie in the store just now, and when somebody last asked for them. */
const lent = new WeakMap<Store, Map<string, { ids: Id[]; t: number }>>();
/** A square is let go again after this long, a little more than people take for a day's work in one place. */
const KEEP = 4 * 3_600_000;
/** Have the wild plants round a place at hand. They count like any others, and are kept for good as soon as somebody changes one. */
export function wildNear(w: World, x: number, z: number, reach = 100): void {
  const { wide } = w.terrain; if (!wide) return; let all = lent.get(w.store); if (!all) lent.set(w.store, (all = new Map()));
  const a = Math.floor((x - reach) / PLOT), b = Math.floor((x + reach) / PLOT), c = Math.floor((z - reach) / PLOT), d = Math.floor((z + reach) / PLOT);
  for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) {
    const k = i + ',' + j, old = all.get(k); if (old) { old.t = w.now; continue; } const ids: Id[] = [], gone = new Set(w.store.meta.bare?.[k]?.map((g) => g[0]));
    for (const g of wide.plants(i, j)) {
      if (gone.has(Number(g.id.slice(g.id.lastIndexOf('_') + 1))) || w.store.t.plant.has(g.id)) continue;
      w.store.lend({ id: g.id, kind: g.kind, ...(g.form ? { form: g.form } : {}), island: w.terrain.landAt(g.x, g.z)?.id ?? '', x: g.x, y: g.y, z: g.z, yaw: g.yaw, scale: g.scale, growth: 1, ripe: !!CROPS[g.kind], plantedT: 0, ripeT: 0, yields: CROPS[g.kind]?.yields ?? 0 } satisfies Plant); ids.push(g.id);
    }
    all.set(k, { ids, t: w.now });
  }
}
/** Now and then: let go of squares where nobody has been, and of plants that are again as they were before somebody touched them. Ground laid bare long ago is wild again. */
export function wildRest(w: World): void {
  const { wide } = w.terrain; if (!wide) return; const all = lent.get(w.store); if (all) for (const [k, s] of all) if (w.now - s.t > KEEP) { for (const id of s.ids) w.store.unlend(id); all.delete(k); }
  for (const p of [...w.store.t.plant.values()]) if (p.id.startsWith('w_') && p.growth === 1 && p.ripeT < w.now && !TREES.has(p.kind) && p.kind !== 'stump' && p.ripe === !!CROPS[p.kind] && p.yields === (CROPS[p.kind]?.yields ?? 0) && !w.store.isLent(p.id)) { const [, i, j] = p.id.split('_'), s = all?.get(i + ',' + j); w.store.forget(p.id, !!s); if (s) s.ids.push(p.id); }
  const { bare } = w.store.meta; if (bare) for (const k in bare) { const left = bare[k]!.filter((g) => w.now - g[1] < 14 * w.year); if (!left.length) delete bare[k]; else if (left.length < bare[k]!.length) bare[k] = left; }
}
const TREES = new Set<Plant['kind']>(['pine', 'birch']);
