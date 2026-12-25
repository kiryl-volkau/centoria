// What passes between the page and the server when God invents something and gives it to people. No resident ever receives any of this.
import type { Id } from './units.ts';
import type { ProgramFact } from './visitor.ts';
import type { Design, Module, ModuleRow } from './module.ts';

/** For whom. The last three wait: whoever takes the thing, enters the place or is born from then on. */
export type GrantWhom =
  | { kind: 'some'; ids: Id[] } | { kind: 'household'; id: Id } | { kind: 'land'; id: Id } | { kind: 'people'; id: string } | { kind: 'office'; id: string }
  | { kind: 'thing'; id: Id } | { kind: 'enters'; id: Id } | { kind: 'born'; id?: Id };
/** ms counts from now, years is the age at which it comes. death and return are those of the person it is meant for. */
export type GrantWhen = { at: 'now' } | { at: 'after'; ms: number } | { at: 'age'; years: number } | { at: 'death' } | { at: 'return' };
export type GrantHow = 'open' | 'dream' | 'silent' | 'priest' | 'effects';
/** What the person learns: all that it does, all but its price, the words of the giver, or nothing. */
export type GrantTells = 'all' | 'gift' | 'words' | 'nothing';
export interface GrantOrder { whom: GrantWhom; when: GrantWhen; how: GrantHow; tells: GrantTells; words?: string }

/** Written and tried on a copy, and not yet given to anybody. */
export interface GrantDraft {
  id: Id; name: string; wish: string; says: string[]; cannot: string[]; code: string; trial: ProgramFact[];
  /** They decide themselves when to use it. Without it, it only works by itself. */ use?: boolean; /** It has a price for whoever has it. */ costs?: boolean;
  /** For whom and when, as far as the wish itself said so. */ meant?: { kind: GrantWhom['kind']; words: string; ids?: Id[]; when?: GrantWhen };
  /** The invention that this one replaces. */ of?: Id;
  /** It is a module: a being, acts, a way of living and looks. */ mod?: ModuleRow;
}
/** One short question instead of an invention. */
export interface GrantAsked { ask: string }
export interface GrantBearer { /** They are up in the air just now and would fall. */ aloft?: true;
  id: Id; name: string; t: number; alive: boolean; how?: GrantHow; /** Whom they have it from, where it went from one to another. */ from?: { id: Id; name: string };
  /** It is still to come, at this age. */ waits?: number; asked?: boolean; deeds: { deed: ProgramFact['deed']; what?: string; n: number; t: number }[]; uses: number; fault?: string;
}
export interface GrantRow extends Omit<GrantDraft, 'of' | 'meant'> {
  t: number; bearers: GrantBearer[]; more?: number; ever: number; spread: number; ended?: boolean;
  /** What is still to come. n: how many it has reached so far. */ rules: { id: Id; order: GrantOrder; named: string; n: number; dueT?: number; open: number }[];
}
/** GET /api/god/grant */
export interface GrantView { on: boolean; /** Whole modules are written here, with a design first. */ modules?: true; why?: string; shelf: GrantRow[]; offices: string[]; peoples: string[]; things: { id: Id; name: string; land: string }[]; places: { id: Id; name: string; land: string }[]; animals: { id: Id; name: string; land: string }[]; desk?: GrantDesk; /** How long the last ones took from the words to the end, in the mean. */ tookMs?: number }
/** What is being thought up, or came of it. It goes on while nobody looks. */
export interface GrantDesk { text: string; of?: Id; /** design: it waits for the owner, who changes it, has it made harsher or has it written. */ stage: 'designing' | 'design' | 'writing' | 'trying' | 'mending' | 'done'; design?: Design; /** The part that is being written, and how many there are. */ part?: string; parts?: number; attempt: number; /** So long since it began. */ sinceMs: number; draft?: GrantDraft; asked?: GrantAsked; fault?: string }
/** POST /api/god/grant */
export type GrantAct =
  | { do: 'think'; text: string; of?: Id; /** The question that came back, and the answer. Empty: it is left open. */ asked?: { ask: string; answer: string } } | { do: 'keep'; draft: Id } | { do: 'give'; id: Id; order: GrantOrder }
  | { do: 'clear' } | { do: 'name'; id: Id; name: string } | { do: 'take'; id: Id; person: Id } | { do: 'drop'; id: Id; rule: Id } | { do: 'end'; id: Id } | { do: 'forget'; id: Id }
  /** The design as the owner left it: keep it so, have it made harsher, or have it written. */ | { do: 'design' | 'harsher' | 'write'; design: Design }
  /** What was given as a thin program becomes a whole module, for everybody who has it. */ | { do: 'fuller'; id: Id } | { do: 'bounds'; id: Id; bounds: Module['bounds'] };
/** n: how many have it now. waiting: how many are to have it later. fault: why somebody could not have it. */
export type GrantDone = GrantDraft | GrantAsked | { id: Id; n?: number; waiting?: number; faults?: string[] };
