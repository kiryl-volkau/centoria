// The mind somebody is born with. It has two sides, drawn apart: how much they grasp, and how thoroughly they think before they act.
// Which model stands for a kind is worked out here, so that the world, the minds and the page all go by the same table.
import type { MindProfile, ProviderStatus } from './mind.ts';

/** 0 the common kind, 3 the rarest. */
export type Kind = 0 | 1 | 2 | 3;
/** 0 hasty, 1 considered, 2 thorough. */
export type Care = 0 | 1 | 2;
export const KINDS = ['Luna', 'Terra', 'Sol', 'Astra'] as const;
export const CARES = ['low', 'medium', 'high'] as const;
/** How many in a hundred are born with each, unless the operator chose otherwise. */
export const SHARES: readonly number[] = [80, 13, 6, 1], CARE_SHARES: readonly number[] = [50, 35, 15];

type Entry = { model: string; about?: string };
const NAMED: [RegExp, Kind][] = [[/luna|mini|nano/i, 0], [/terra/i, 1], [/astra|\bpro\b|\bmax\b/i, 3], [/sol\b/i, 2]];
const SAID: [RegExp, Kind][] = [[/high-volume|cost-sensitive|most affordable|smallest|lightweight/i, 0], [/hardest|most capable|most intelligent|flagship/i, 3], [/everyday|balanced/i, 1]];
/** The family in the name decides. The provider's own words are asked only about a name that tells nothing. */
export const kindOf = (m: Entry): Kind => NAMED.find(([re]) => re.test(m.model))?.[1] ?? (m.about ? SAID.find(([re]) => re.test(m.about!))?.[1] : undefined) ?? 1;
const version = (model: string): number => Number(/(\d+(?:\.\d+)?)/.exec(model)?.[1] ?? 0);

const EFFORT: Record<MindProfile['effort'], number> = { none: -2, minimal: -1, low: 0, medium: 1, high: 2 };
export const careOf = (e: MindProfile['effort']): Care => Math.max(0, EFFORT[e]) as Care;
/** What stands for a kind at this moment: its newest model that the operator approved and the account takes, thinking as thoroughly as wished or, where that was not approved, a little less. */
export function modelFor(kind: Kind, care: Care, s: Pick<ProviderStatus, 'approved' | 'catalog' | 'closed'>): MindProfile | undefined {
  const about = (model: string): Entry => { const x = s.catalog.find((c) => c.model === model)?.about; return { model, ...(x ? { about: x } : {}) }; }, mine = s.approved.filter((p) => kindOf(about(p.model)) === kind);
  for (const model of [...new Set(mine.map((p) => p.model))].sort((a, b) => version(b) - version(a))) {
    const l = mine.filter((p) => p.model === model && !s.closed?.some((c) => c.model === model && (c.effort === undefined || c.effort === p.effort))).sort((a, b) => EFFORT[a.effort] - EFFORT[b.effort]);
    const p = l.findLast((x) => EFFORT[x.effort] <= care) ?? l[0]; if (p) return { model: p.model, effort: p.effort, route: 'cloud' };
  }
  return undefined;
}

/** How much a question matters that is asked rarely and has to be answered well. deep: the plan and the rules of something new. firm: what carries it. light: filling in. */
export type Weight = 'light' | 'firm' | 'deep';
const LADDER: Record<Weight, readonly (readonly [Kind, Care])[]> = { deep: [[3, 2], [3, 1], [2, 2], [2, 1], [2, 0]], firm: [[2, 1], [2, 0]], light: [[2, 0]] };
/** Who of those the operator approved may answer it, the best first. Somebody of a common kind is never put in their place here. */
export function mindsFor(weight: Weight, s: Pick<ProviderStatus, 'approved' | 'catalog' | 'closed'>): MindProfile[] {
  const out: MindProfile[] = []; for (const [k, c] of LADDER[weight]) { const p = modelFor(k, c, s); if (p && !out.some((x) => x.model === p.model && x.effort === p.effort)) out.push(p); } return out;
}

/** What a million tokens cost by the provider's public table of December 2026, in its own credits: read, read again from its memory, written. Only how they relate to each other matters here. */
export const RATES: readonly (readonly [read: number, again: number, written: number])[] = [[2.5, 0.25, 12.5], [25, 1.25, 125], [50, 2.5, 250], [200, 10, 1000]];
/** One hasty thought of the common kind, as measured over a thousand of them. Everything is counted in these. */
const PLAIN = { read: 7650, again: 2200, written: [115, 450, 1300] } as const;
const credits = (kind: Kind, read: number, again: number, written: number): number => { const [a, b, c] = RATES[kind]!; return Math.max(0, read - again) * a + again * b + written * c; };
const UNIT = credits(0, PLAIN.read, PLAIN.again, PLAIN.written[0]);
/** By what the provider reports: read, read again from its memory, written with all the thinking before it. Input that it keeps for the next time costs a quarter more. */
export const costOf = (kind: Kind, u: { inputTokens: number; outputTokens: number; cachedTokens?: number; storedTokens?: number }): number => (credits(kind, u.inputTokens, u.cachedTokens ?? 0, u.outputTokens) + (u.storedTokens ?? 0) * RATES[kind]![0] * 0.25) / UNIT;
/** What a thought will probably cost before any was measured. How much more a thorough one writes is a guess until then. */
export const usualCost = (kind: Kind, care: Care): number => credits(kind, PLAIN.read, PLAIN.again, PLAIN.written[care]) / UNIT;

/** Why somebody thinks with less than their own mind just now. */
export type Lesser = 'missing' | 'refused' | 'limit' | 'allowance';
/** What the operator sees of one person's mind. */
export interface WitView {
  kind: Kind; care: Care;
  /** What they were born with, where the operator changed it later. */
  born?: { kind: Kind; care: Care };
  /** 0 to 1. Gifts that have nothing to do with how quick a head is. */
  hand: number; heart: number; sense: number;
  /** Who would think for them now, and why it is not their own mind. */
  now?: { model: string; effort: MindProfile['effort']; local?: boolean; lesser?: Lesser; untilWall?: number };
}
export interface WitsView {
  on: boolean; shares: number[]; care: number[];
  /** Nothing has happened in this world yet, so other shares would draw everybody anew. */
  fresh: boolean;
  /** Living people by kind, then by thoroughness. */
  people: number[][];
  kinds: { kind: Kind; /** Newest first. */ models: { model: string; efforts: MindProfile['effort'][]; closed?: 'refused' | 'limit'; untilWall?: number }[]; /** How many plain thoughts one costs, by thoroughness, and how many were measured. */ cost: number[]; measured: number[]; /** Thoughts and what they cost together. */ thoughts: number; units: number; lesser?: Lesser }[];
  /** In plain thoughts: used and allowed in five hours. */
  used: number; allowed: number;
  /** Those who think with less than their own mind now. */
  lesser: { id: string; name: string; kind: Kind; why: Lesser }[];
  /** The rarest heads, for whom the operator may want to look. */
  rare: { id: string; name: string; kind: Kind; care: Care }[];
}
