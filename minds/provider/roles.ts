import type { CloudRoles, MindProfile, ProviderStatus } from '../../shared/mind.ts';

// Which of the account's models is the quick one for common moments and talk, and which the strong one for what a life may turn on.
// The catalog's own description decides. Only a model without a telling description goes by the family in its name.

type Entry = ProviderStatus['catalog'][number];
/** 0 small and quick, 1 quick, 2 for everyday work, 3 the heaviest, which uses up a plan several times as fast. */
type Weight = 0 | 1 | 2 | 3;

const SAID: [RegExp, Weight][] = [
  [/high-volume|cost-sensitive|most efficient|most affordable|smallest|fastest|lightweight|\bmini\b|\bsmall(?:er)?\b/i, 0],
  [/hardest|most capable|most powerful|most intelligent|smartest|frontier|flagship/i, 3],
  [/everyday|balanced|go-to|at scale/i, 2],
  [/\bfast\b|\bquick\b|efficient/i, 1],
];
const NAMED: [RegExp, Weight][] = [[/luna|mini|nano/i, 0], [/terra/i, 1], [/sol\b/i, 2], [/astra|\bpro\b|\bmax\b/i, 3]];
const find = (list: [RegExp, Weight][], text: string): Weight | undefined => list.find(([re]) => re.test(text))?.[1];
const weigh = (m: Entry): Weight => (m.about ? find(SAID, m.about) : undefined) ?? find(NAMED, m.model) ?? 2;

/** The account lists its models in its own order of preference, so the first of a kind is taken. */
export function chooseRoles(catalog: readonly Entry[]): CloudRoles | undefined {
  const all = catalog.filter((m) => m.efforts.length).map((m) => ({ m, w: weigh(m) }));
  if (!all.length) return undefined;
  const quick = all.reduce((a, b) => (b.w < a.w ? b : a)).m;
  const strong = ([2, 3, 1, 0] as const).flatMap((w) => all.filter((x) => x.w === w))[0]!.m;
  return {
    quick: { model: quick.model, effort: quick.efforts[0]!, route: 'cloud' },
    // Thinking a little is what the stronger one is there for.
    strong: { model: strong.model, effort: strong.efforts.find((e) => e !== 'none' && e !== 'minimal') ?? strong.efforts[0]!, route: 'cloud' },
  };
}

/** The same choice among what the operator approved, with the efforts they approved. */
export function rolesAmong(approved: readonly MindProfile[], catalog: readonly Entry[]): CloudRoles | undefined {
  return chooseRoles(approved.map((p) => ({ label: p.model, ...catalog.find((m) => m.model === p.model), model: p.model, efforts: [p.effort] })));
}
