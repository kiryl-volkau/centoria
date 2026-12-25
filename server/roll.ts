// What the Keeper sees of masters, techniques, orders and named things. It only reads.
import type * as A from '../shared/api.ts';
import type { Id } from '../shared/units.ts';
import type { Deep, Form, Person, Thing } from './state.ts';
import type { World } from './world.ts';
import { MASTERY, pupilsOf } from './mastery.ts';
import { SERVICE, isKnight, isSquire } from './knights.ts';

type Ref = (id: Id) => A.PersonRef;
const depthOf = (w: World, ref: Ref, skill: string, d: Deep): A.ArtDepth => { const piece = d.proof?.thing ? w.store.t.thing.get(d.proof.thing) : undefined; return { skill, depth: Math.round(d.v * 1000) / 1000, ...((d.stuck ?? 0) > 6 ? { stuck: Math.round(d.stuck!) } : {}), ...(d.style ? { style: d.style } : {}), ...(d.from ? { of: ref(d.from) } : {}), ...(d.proof ? { master: { t: d.proof.t, by: d.proof.by.map(ref), ...(piece ? { piece: { id: piece.id, what: w.what(piece) } } : {}) } } : {}) }; };
const formOf = (f: Form, ref: Ref, holders: readonly Person[]): A.ArtsForm => ({ id: f.id, name: f.name, kind: f.kind, by: ref(f.by), t: f.t, ...(f.moves ? { moves: f.moves } : {}), ...(f.arm ? { arm: f.arm } : {}), ...(f.family ? { family: f.family } : {}), ...(f.shape ? { shape: f.shape } : {}), ...(f.words ? { words: f.words } : {}), ...(f.secret ? { secret: true as const } : {}), ...(f.lostT !== undefined ? { lostT: f.lostT } : {}), holders: holders.map((p) => ({ ...ref(p.id), how: p.forms![f.id]!.how })) });
const WON = 'won a duel';
export const renownOf = (t: Thing, ref: Ref): A.Renown | undefined => { const x = t.tale; return x && { ...(x.name ? { name: x.name } : {}), ...(x.namedBy ? { namedBy: ref(x.namedBy) } : {}), ...(x.by ? { maker: ref(x.by) } : {}), t: x.t, quality: Math.round(x.q * 100) / 100, ...(x.mark ? { mark: x.mark } : {}), deeds: x.deeds.filter((d) => !d.text.startsWith(WON)).map((d) => ({ t: d.t, who: ref(d.who), text: d.text })), won: [...new Set(x.deeds.filter((d) => d.text.startsWith(WON)).map((d) => d.who))].map((k) => { const l = x.deeds.filter((d) => d.who === k && d.text.startsWith(WON)); return { who: ref(k), n: l.length, fromT: l[0]!.t, toT: l.at(-1)!.t }; }), hands: x.hands.map(ref) }; };

/** What one person has made of it. */
export function artsOf(w: World, p: Person, ref: Ref): NonNullable<A.PersonDetail['arts']> | undefined {
  if (!MASTERY.on || p.being || !p.deep && !p.forms && !p.knight) return undefined;
  const v = p.knight, g = v && w.store.t.group.get(v.order), lord = SERVICE.lordOf?.(w, p), depths = Object.entries(p.deep ?? {}).filter(([, d]) => d.v > 0.05 || d.proof).sort((a, b) => b[1].v - a[1].v).map(([k, d]) => depthOf(w, ref, k, d));
  return { depths, pupils: pupilsOf(w, p).map((q) => ref(q.id)), ...(p.learner ? { learner: { of: ref(p.learner.of), skill: p.learner.skill } } : {}), forms: Object.keys(p.forms ?? {}).flatMap((k) => { const f = w.store.t.form.get(k); return f ? [formOf(f, ref, [p])] : []; }), ...(p.duels ? { duels: p.duels } : {}),
    ...(v && g?.order ? { order: { name: g.name, vow: g.order.vow, crest: g.order.crest, rank: v.rank, t: v.madeT ?? v.t, ...(v.under ? { under: ref(v.under) } : {}), ...(v.by ? { by: ref(v.by) } : {}), ...(lord ? { serves: ref(lord.id) } : {}), ...(v.fallen ? { fallen: v.fallen } : {}) } } : {}) };
}
export function artsView(w: World, ref: Ref, duels: A.ChronicleItem[]): A.ArtsView {
  if (!MASTERY.on) return { on: false, masters: [], forms: [], orders: [], blades: [], duels: [], pupils: 0 };
  const people = w.humans(), had = new Map<Id, Person[]>(); for (const p of people) for (const k of Object.keys(p.forms ?? {})) had.set(k, [...(had.get(k) ?? []), p]);
  const masters = people.flatMap((p) => Object.entries(p.deep ?? {}).filter(([, d]) => d.proof).map(([k, d]) => ({ ...depthOf(w, ref, k, d), person: ref(p.id), pupils: pupilsOf(w, p).filter((q) => q.learner?.skill === k).map((q) => ref(q.id)) }))).sort((a, b) => a.skill.localeCompare(b.skill) || b.depth - a.depth);
  const orders = [...w.store.t.group.values()].filter((g) => g.order).map((g): A.ArtsOrder => {
    const all = [...w.store.t.person.values()].filter((p) => p.knight?.order === g.id), alive = all.filter((p) => p.alive), who = (id?: Id): A.PersonRef | undefined => (id ? ref(id) : undefined);
    return { id: g.id, name: g.name, vow: g.order!.vow, crest: g.order!.crest, founder: ref(g.order!.by), foundedT: g.foundedT, dead: all.filter((p) => !p.alive && p.knight!.rank === 'knight' && !p.knight!.fallen).length,
      knights: alive.filter(isKnight).map((p) => { const by = who(p.knight!.by), serves = who(SERVICE.lordOf?.(w, p)?.id); return { person: ref(p.id), t: p.knight!.madeT ?? p.knight!.t, served: p.knight!.served ?? 0, ...(by ? { by } : {}), ...(serves ? { serves } : {}) }; }),
      squires: alive.filter(isSquire).map((p) => { const under = who(p.knight!.under); return { person: ref(p.id), t: p.knight!.t, ...(under ? { under } : {}) }; }), fallen: all.filter((p) => p.knight!.fallen).map((p) => ({ person: ref(p.id), ...p.knight!.fallen! })) };
  }).sort((a, b) => b.knights.length - a.knights.length || b.foundedT - a.foundedT);
  const done = (x: A.Renown): number => x.deeds.length + (x.won ?? []).reduce((n, y) => n + y.n, 0);
  const blades = [...w.store.t.thing.values()].filter((t) => t.tale && (t.tale.name || t.tale.deeds.length > 1)).map((t): A.ArtsBlade => ({ id: t.id, what: w.what(t), ...renownOf(t, ref)!, ...(t.held ? { holder: ref(t.held.person) } : {}) })).sort((a, b) => Number(!!b.name) - Number(!!a.name) || done(b) - done(a) || b.quality - a.quality).slice(0, 40);
  const forms = [...w.store.t.form.values()].map((f) => formOf(f, ref, had.get(f.id) ?? [])).sort((a, b) => Number(a.lostT !== undefined) - Number(b.lostT !== undefined) || b.holders.length - a.holders.length || b.t - a.t);
  return { on: true, masters, forms, orders, blades, duels, pupils: people.filter((p) => p.learner).length };
}
