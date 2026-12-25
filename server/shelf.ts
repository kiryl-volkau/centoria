// Abilities that are made before anybody needs them and wait on a shelf, so that no pace of the world is too fast for them.
// Most are put together by chance in unthought.ts and need no model at all. A few are written by a mind outside for those who will soon turn
// sixteen, out of a small share of what the owner allows. All of them were tried out on a copy of the world, in a process of its own.
import type { Minds } from '../shared/mind.ts';
import type { Id } from '../shared/units.ts';
import type { StrangeView } from '../shared/strange.ts';
import type { Person, Program } from './state.ts';
import type { World } from './world.ts';
import { roomForGreat, working, type Invented } from './boons.ts';
import { inventFor } from './invent.ts';
import { STRANGE } from './strange-switch.ts';
import { shownWhole, unthought, type Unthought } from './unthought.ts';
import { chance, newId } from './util.ts';
import { rehearse } from './wish.ts';

/** An ability that was tried out. for: whom it was written for. */
export interface Kept { id: Id; is: 'made'; t: number; source: 'chance' | 'mind'; made: Invented; for?: Id; usedT?: number; by?: Id }
/** Something lying about that carries an ability or another body to whoever reads or takes it. */
export interface Lead { id: Id; is: 'lead'; t: number; thing: Id; how: 'page' | 'touch'; made?: Id; nature?: Id; where: string; about: string; ru?: string; /** What a page wrongly says it does. */ says?: string; saysRu?: string; warned?: string; tried: Id[]; by?: Id; usedT?: number }

/** So many made by chance lie ready, and so many are put together for one trial. */
const READY = 8, BATCH = 8, FIVE = 5 * 3600_000;
export const kept = (w: World): Kept[] => [...w.store.t.strange.values()].filter((x): x is Kept => x.is === 'made');
export const leads = (w: World): Lead[] => [...w.store.t.strange.values()].filter((x): x is Lead => x.is === 'lead');
const waiting = (w: World, source: Kept['source']): Kept[] => { const laid = new Set(leads(w).flatMap((x) => (x.usedT === undefined && x.made ? [x.made] : []))); return kept(w).filter((x) => x.usedT === undefined && x.source === source && !laid.has(x.id)); };
/** Questions to a mind outside in five hours: one in a hundred of what the owner allows, and never more than six. */
export const mostAsked = (w: World): number => (w.store.meta.limits.decisionsPer5h > 0 ? Math.min(6, Math.max(1, Math.floor(w.store.meta.limits.decisionsPer5h / 100))) : 0);
const asked = (w: World): number[] => { const m = w.store.meta.strange!; return (m.asked = m.asked.filter((t) => t > Date.now() - FIVE)); };

const busy = new WeakMap<World, { chance?: Promise<void>; mind?: Promise<void> }>(), hopeless = new WeakMap<World, number>();
const program = (x: Unthought): Program => ({ id: newId('pg'), name: x.made.name, wish: 'the giving', code: x.made.code, says: [], cannot: [], madeT: 0, uses: 0, hooks: [], faults: [], state: '{"trial":true}' });
function keep(w: World, source: Kept['source'], made: Invented, whom?: Id): Kept { const k: Kept = { id: newId('ma'), is: 'made', t: w.now, source, made, ...(whom ? { for: whom } : {}) }; w.store.put('strange', k); return k; }
/** Puts some together and keeps those in which everything that is said of them was seen to happen. */
export async function byChance(w: World, n = BATCH): Promise<{ tried: number; kept: Kept[]; why: string[] }> {
  const m = w.store.meta.strange!, some = Array.from({ length: n }, () => unthought(w.seed, String(m.n++))), seen = await rehearse(w, program(some[0]!), undefined, { as: 'resident', many: some.map((x) => ({ program: program(x), parts: x.parts })), quiet: true }), out: Kept[] = [], why: string[] = [];
  (seen.all ?? []).forEach((s, i) => { const x = some[i]!; if (s.faults.length || !shownWhole(x, s.marks ?? [])) { why.push(x.made.name + ': ' + (s.faults[0] ?? 'only ' + (s.marks ?? []).join(', ') + ' of ' + x.parts.join(', ') + ' was seen')); return; } out.push(keep(w, 'chance', x.made)); });
  if (!seen.all) why.push(seen.faults[0] ?? 'the trial broke off'); return { tried: seen.all?.length ?? 0, kept: out, why };
}
/** For whoever turns sixteen next and has nothing written for them yet. */
async function byMind(w: World, read: Minds['read']): Promise<void> {
  const l = w.humans().filter((p) => !p.visitor && !p.boon && w.age(p) >= 14.5 && w.age(p) < 17), p = l.filter((q) => !kept(w).some((x) => x.for === q.id)).sort((a, b) => w.ripeAt(a, 16) - w.ripeAt(b, 16))[0]; if (!p) return;
  const counted: Minds['read'] = (async (...a: Parameters<Minds['read']>) => { if (asked(w).length >= mostAsked(w)) return null; w.store.meta.strange!.asked.push(Date.now()); return read(...a); }) as Minds['read'], made = await inventFor(w, p, counted, undefined, true);
  if (made && p.alive && !p.boon) keep(w, 'mind', { ...made, source: 'mind' }, p.id);
}
/** Called every few seconds of the owner's clock. Nothing waits for it. read is left out while no mind outside may be asked. */
export function restock(w: World, read?: Minds['read']): void {
  if (!STRANGE.on || !working()) return; const b = busy.get(w) ?? {}; busy.set(w, b);
  if (!b.chance && (hopeless.get(w) ?? 0) < Date.now() && waiting(w, 'chance').length < READY) b.chance = byChance(w).then((r) => { if (!r.kept.length) hopeless.set(w, Date.now() + 60_000); }, () => { hopeless.set(w, Date.now() + 300_000); }).finally(() => { delete b.chance; });
  if (!b.mind && read && asked(w).length < mostAsked(w)) b.mind = byMind(w, read).catch(() => {}).finally(() => { setTimeout(() => { delete b.mind; }, 60_000).unref?.(); });
}
export const resting = async (w: World): Promise<void> => { await busy.get(w)?.chance; };

function use(w: World, x: Kept, p: Person): Invented { x.usedT = w.now; x.by = p.id; w.store.touch('strange', x.id); return { ...x.made, source: x.source }; }
/** What stands ready for a giving: the one written for them, for somewhat less than half of the others one that chance made, and for the rest nothing, so that the stock gives. */
export function readyFor(w: World, p: Person): Invented | undefined {
  if (!STRANGE.on) return undefined; const own = kept(w).find((x) => x.for === p.id && x.usedT === undefined); if (own) return use(w, own, p); if (chance(w.seed, p.id, 'shelf') > 0.45) return undefined; return fromShelf(w, p);
}
export function fromShelf(w: World, p: Person, id?: Id): Invented | undefined {
  const great = roomForGreat(w, p), taken = new Set(w.living().flatMap((q) => [q.boon?.name, q.second?.name])), l = [...waiting(w, 'chance'), ...waiting(w, 'mind').filter((x) => !w.person(x.for)?.alive || !!w.person(x.for)?.boon)].filter((x) => (great || x.made.tier < 3)), x = id ? kept(w).find((k) => k.id === id && k.usedT === undefined) : l.find((k) => !taken.has(k.made.name)) ?? l[0]; return x && use(w, x, p);
}
/** Lays one aside for something that carries it. */
export const setAside = (w: World): Kept | undefined => { const l = waiting(w, 'chance').filter((x) => x.made.tier < 3); return l[Math.floor(chance(w.seed, w.now, 'aside') * l.length)]; };
export const shelfView = (w: World): Pick<StrangeView, 'ready' | 'asked' | 'most'> => ({ ready: { chance: waiting(w, 'chance').length, mind: waiting(w, 'mind').length }, asked: w.store.meta.strange ? asked(w).length : 0, most: mostAsked(w) });
/** Used ones are kept for the page only as long as their bearer has them. */
export function clearShelf(w: World): void { for (const x of [...kept(w), ...leads(w)]) if (x.usedT !== undefined && w.now - x.usedT > 2 * w.year) w.store.drop('strange', x.id); }
