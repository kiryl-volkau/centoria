// What the operator sees of the minds people were born with, and what they may change. None of it reaches anybody in the world.
import type { Limits } from '../shared/api.ts';
import type { MindProfile, ProviderStatus } from '../shared/mind.ts';
import { CARES, kindOf, modelFor, type Kind, type WitView, type WitsView } from '../shared/wits.ts';
import type { Person } from './state.ts';
import type { Sim } from './sim.ts';
import { fullName } from './names.ts';
import { WITS, unlived, witOf } from './wits.ts';

const KIND = [0, 1, 2, 3] as const, CARE = [0, 1, 2] as const;
export function witView(sim: Sim, p: Person): WitView | undefined {
  const x = witOf(p); if (!x) return undefined; const cloud = !!sim.minds.provider.status().roles, here = sim.standIn(p), now: ReturnType<NonNullable<Sim['thinking']>['stands']> = !p.alive ? undefined : cloud ? sim.thinking?.stands(p) : here && { profile: here };
  return { kind: x.kind, care: x.care, ...(x.born ? { born: x.born } : {}), hand: x.hand, heart: x.heart, sense: x.sense, ...(now ? { now: { model: now.profile.model, effort: now.profile.effort, ...(cloud ? {} : { local: true }), ...(now.lesser ? { lesser: now.lesser } : {}), ...(now.untilWall ? { untilWall: now.untilWall } : {}) } } : {}) };
}
export function witsView(sim: Sim): WitsView {
  const { w, thinking } = sim, m = w.store.meta, s = sim.minds.provider.status(), of = (model: string): Kind => kindOf({ model, ...((a) => (a ? { about: a } : {}))(s.catalog.find((c) => c.model === model)?.about) }), all = [...w.humans()].filter((p) => witOf(p)), people = KIND.map((k) => CARE.map((c) => all.filter((p) => p.wit!.kind === k && p.wit!.care === c).length));
  const lesser = s.roles && thinking ? all.flatMap((p) => { const why = thinking.stands(p)?.lesser; return why ? [{ id: p.id, name: fullName(p), kind: p.wit!.kind, why }] : []; }) : [];
  return {
    on: WITS.on && !!m.wits, shares: m.wits?.shares ?? [], care: m.wits?.care ?? [], fresh: unlived(w), people, used: Math.round(thinking?.used() ?? 0), allowed: m.limits.decisionsPer5h, lesser: lesser.sort((a, b) => b.kind - a.kind).slice(0, 60),
    kinds: KIND.map((kind) => {
      const used = CARE.map((c) => m.wits?.used?.[kind + '-' + c] ?? { n: 0, units: 0 }), models = [...new Set(s.approved.filter((p) => of(p.model) === kind).map((p) => p.model))].sort((a, b) => Number(/\d+(?:\.\d+)?/.exec(b)?.[0] ?? 0) - Number(/\d+(?:\.\d+)?/.exec(a)?.[0] ?? 0)), why = s.roles && !modelFor(kind, 0, s) ? thinking?.gone(kind) : undefined;
      return { kind, models: models.map((model) => { const shut = s.closed?.find((c) => c.model === model); return { model, efforts: s.approved.filter((p) => p.model === model).map((p) => p.effort), ...(shut ? { closed: shut.why, ...(shut.untilWall ? { untilWall: shut.untilWall } : {}) } : {}) }; }), cost: CARE.map((c) => thinking?.cost(kind, c) ?? 0), measured: used.map((u) => u.n), thoughts: used.reduce((n, u) => n + u.n, 0), units: used.reduce((n, u) => n + u.units, 0), ...(why ? { lesser: why } : {}) };
    }),
    rare: all.filter((p) => p.wit!.kind >= 2).sort((a, b) => b.wit!.kind - a.wit!.kind || b.wit!.care - a.wit!.care).slice(0, 24).map((p) => ({ id: p.id, name: fullName(p), kind: p.wit!.kind, care: p.wit!.care })),
  };
}
/** Every model of the four kinds with each of the three ways of thinking, for the set-up in one step. The common kind first, because the first ones also do the small work around it. */
export const everyMind = (catalog: ProviderStatus['catalog']): MindProfile[] => catalog.map((m) => ({ m, k: kindOf(m) })).sort((a, b) => a.k - b.k).flatMap(({ m }) => CARES.filter((e) => m.efforts.includes(e)).map((effort) => ({ model: m.model, effort })));
/** What the allowance begins with there. It is counted in plain thoughts, and a single one of the rarest mind costs about eighty of them. */
const OWN = { decisionsPer5h: 3000, decisionsPerRun: 50_000, tokensPerRun: 500_000_000, concurrentDecisions: 6 };
export const ownLimits = (l: Pick<Limits, keyof typeof OWN>): typeof OWN => ({ decisionsPer5h: l.decisionsPer5h || OWN.decisionsPer5h, decisionsPerRun: l.decisionsPerRun || OWN.decisionsPerRun, tokensPerRun: l.tokensPerRun || OWN.tokensPerRun, concurrentDecisions: l.decisionsPer5h || l.decisionsPerRun || l.tokensPerRun ? l.concurrentDecisions : OWN.concurrentDecisions });
