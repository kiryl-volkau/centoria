// What the record says of a life: the harm somebody did, what of it was made good, and the good they did.
// Nothing is made up. Every line points to something that was written down while they lived, and the same life always weighs the same.
import { MINUTE, type Id } from '../shared/units.ts';
import type { Reason } from '../shared/beyond.ts';
import type { EventRecord, Person } from './state.ts';
import type { World } from './world.ts';
import { clamp } from './util.ts';

/** Harm by kind of event. The first person named did it to the second. */
const HARM: Record<string, [kind: Reason['kind'], weight: number]> = {
  'person.killed': ['killed', 10], 'fight.struck': ['struck', 1.2], 'fight.shot': ['shot', 1.6], 'quarrel.blows': ['struck', 0.8], 'wrong.taken': ['took', 0.7], 'wrong.reaped': ['took', 0.4], 'land.reaped': ['took', 0.4],
  'quarrel.slighted': ['slighted', 0.25], 'quarrel.denied': ['denied', 0.6], 'quarrel.broken': ['broke', 1.1], 'debt.pressed': ['pressed', 0.5], 'land.seized': ['pressed', 0.9], 'fight.warned': ['threatened', 0.4],
};
/** Good by kind of event, and what one more of it still adds when there was a lot already. */
const GOOD: Record<string, [kind: Reason['kind'], weight: number]> = {
  'care.given': ['cared', 0.75], 'care.fed': ['fed', 0.6], 'alms.given': ['fed', 0.9], 'feast.held': ['fed', 0.8], 'person.buried': ['buried', 0.6], 'skill.taught': ['taught', 0.7], 'custom.taught': ['taught', 0.5], 'thing.given': ['gave', 0.45],
  'quarrel.answered': ['kept', 0.8], 'debt.paid': ['kept', 0.3], 'quarrel.faded': ['forgave', 0.8], 'plea.heard': ['spared', 0.8], 'law.spared': ['spared', 0.9], 'structure.raised': ['built', 0.45], 'text.written': ['wrote', 0.3], 'office.taken': ['served', 0.9], 'knight.made': ['served', 0.6], 'monster.fell': ['guarded', 1.2],
  'food.cooked': ['worked', 0.14], 'food.harvested': ['worked', 0.12], 'food.fished': ['worked', 0.12], 'food.gathered': ['worked', 0.08], 'crops.tended': ['worked', 0.07], 'bell.rung': ['worked', 0.05], 'place.tidied': ['worked', 0.05], 'contact.embraced': ['cared', 0.12], 'contact.carried': ['cared', 0.12],
};
/** Whoever did good to the one they had harmed has made some of it good. */
const MENDS = new Set(['care.given', 'care.fed', 'alms.given', 'thing.given', 'skill.taught']);
export interface Weighed { harm: number; good: number; reasons: Reason[] }
interface Deed { kind: Reason['kind']; who: Id; t: number; v: number }

export function weigh(w: World, p: Person): Weighed {
  const { db } = w.store, died = p.diedT ?? w.now, all = (db.prepare('SELECT e.v FROM event_ref r JOIN event e ON e.seq = r.seq WHERE r.ref = ? ORDER BY r.seq').all(p.id) as { v: string }[]).map((r) => JSON.parse(r.v) as EventRecord).filter((e) => e.t <= died);
  // What a creature did that they had been turned into was not their doing.
  let other = -1; const spans: [number, number][] = []; for (const e of all) if (e.people[0] === p.id && e.kind === 'monster.turned') other = e.t; else if (other >= 0 && (e.kind === 'monster.restored' && e.people[0] === p.id || e.kind === 'monster.fell' && e.people[1] === p.id)) { spans.push([other, e.t]); other = -1; } if (other >= 0) spans.push([other, Infinity]);
  const self = (t: number): boolean => !spans.some(([a, b]) => t >= a && t <= b), deeds: Deed[] = [], counts = new Map<Reason['kind'], { n: number; v: number; who: Map<Id, number>; t: number }>();
  const add = (kind: Reason['kind'], n: number, weight: number, t: number, who?: Id): void => { let c = counts.get(kind); if (!c) counts.set(kind, (c = { n: 0, v: 0, who: new Map(), t })); c.n += n; c.v = Math.max(c.v, weight); c.t = t; if (who) c.who.set(who, (c.who.get(who) ?? 0) + n); };
  all.forEach((e, i) => {
    if (!self(e.t)) return; const second = w.person(e.people[1]);
    if (e.kind === 'knight.disgraced' && e.people[0] === p.id) deeds.push({ kind: 'broke', who: p.id, t: e.t, v: 2 });
    const h = HARM[e.kind]; if (h && e.people[0] === p.id && second && !second.being && !second.visitor && second.id !== p.id && w.age(p, e.t) >= 13) {
      let v = h[1]; const small = w.age(second, e.t) < 13; if (small) v *= 2;
      // Whoever only hit back did not begin it.
      const first = all.slice(Math.max(0, i - 40), i).find((x) => (x.kind.startsWith('fight.') || x.kind === 'quarrel.blows') && x.kind !== 'fight.sparred' && e.t - x.t < 10 * MINUTE && x.people.includes(second.id) && x.people.includes(p.id)); if (first?.people[0] === second.id) v *= 0.3;
      // The tenth blow of one fight weighs less than the first.
      const same = deeds.filter((d) => d.who === second.id && d.kind === h[0] && e.t - d.t < 60 * MINUTE).length; if (same) v *= 0.35 ** Math.min(3, same); deeds.push({ kind: h[0], who: second.id, t: e.t, v }); return;
    }
    if (e.kind === 'quarrel.promised' && e.people[0] === p.id && second) { for (const d of deeds) if (d.who === second.id) d.v *= 0.8; return; }
    const g = GOOD[e.kind]; if (!g || e.people[0] !== p.id) { if (e.kind === 'quarrel.faded' && second?.id === p.id) for (const d of deeds) if (d.who === e.people[0]) d.v *= 0.35; return; }
    if (e.kind === 'quarrel.answered' || e.kind === 'debt.paid') { for (const d of deeds) if (d.who === second?.id) d.v *= 0.4; } else if (second && MENDS.has(e.kind)) for (const d of deeds) if (d.who === second.id && d.kind !== 'killed') d.v *= 0.8;
    if (e.kind === 'structure.raised' && !/ finished /.test(e.text)) return; add(g[0], 1, g[1], e.t, second && !second.being && second.id !== p.id ? second.id : undefined);
  });
  for (const r of db.prepare('SELECT kind, sum(n) n FROM tally WHERE person = ? GROUP BY kind').all(p.id) as { kind: string; n: number }[]) { const g = GOOD[r.kind]; if (g) add(g[0], r.n, g[1], died); }
  const reasons: Reason[] = [], put = (kind: Reason['kind'], v: number, x: Partial<Reason> = {}): void => { if (Math.abs(v) >= 0.05) reasons.push({ kind, v: Math.round(v * 100) / 100, ...x }); };
  const harms = new Map<string, Deed & { n: number }>(); for (const d of deeds) { const k = d.kind + d.who, o = harms.get(k); if (o) { o.n++; o.v += d.v; o.t = d.t; } else harms.set(k, { ...d, n: 1 }); }
  for (const d of harms.values()) put(d.kind, -d.v, { n: d.n, t: d.t, ...(d.who !== p.id ? { who: d.who } : {}) });
  // A hundred meals weigh more than ten, though not ten times as much.
  for (const [kind, c] of counts) { const top = [...c.who].sort((a, b) => b[1] - a[1])[0]; put(kind, c.v * Math.log2(1 + c.n) * (kind === 'worked' ? 1 : 0.8), { n: c.n, t: c.t, ...(top && top[1] > 1 ? { who: top[0] } : {}) }); }
  const folk = [...w.store.t.person.values()].filter((q) => !q.being && !q.visitor && q.id !== p.id), young = folk.filter((q) => q.caregivers.includes(p.id) || q.parents.includes(p.id)).filter((q) => w.age(q, Math.min(q.diedT ?? w.now, died)) >= 13);
  if (young.length) put('raised', 0.9 * Math.log2(1 + young.length), { n: young.length });
  // How they are held in mind by those who knew them.
  let warm = 0, cold = 0; for (const q of folk) { const t = q.ties?.[p.id]; if (t) { const v = t.warmth * (0.3 + 0.7 * t.closeness); if (v > 0) warm += v; else cold -= v; } } const held = 1.1 * Math.log2(1 + warm) - 1.6 * Math.log2(1 + cold); if (Math.abs(held) > 0.15) put(held > 0 ? 'loved' : 'resented', clamp(held, -3, 4));
  for (const q of folk) for (const g of q.grudges ?? []) if (g.who === p.id && g.heat > 0.25 && !harms.has('struck' + q.id)) put('resented', -0.8 * g.heat, { who: q.id });
  reasons.sort((a, b) => Math.abs(b.v) - Math.abs(a.v)); return { harm: -reasons.reduce((n, r) => n + Math.min(0, r.v), 0), good: reasons.reduce((n, r) => n + Math.max(0, r.v), 0), reasons };
}
