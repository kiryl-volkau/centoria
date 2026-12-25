// Who an animal or a creature is: eight leanings it is born with, what it remembers, and how the owner's page is told of it. Both sides import these types.
import type { Id } from './units.ts';

/** From -1 to 1. nerve: shy to bold. wonder: set in its ways to curious. herd: a loner to fond of company. greed: easily content to greedy. will: yielding to stubborn. play: earnest to playful. gentle: quick to bite to gentle. wit: slow to clever. */
export const LEANS = ['nerve', 'wonder', 'herd', 'greed', 'will', 'play', 'gentle', 'wit'] as const;
export type Leaning = (typeof LEANS)[number];
export type Leanings = Record<Leaning, number>;

/** What an animal can keep in its memory. A place or somebody belongs to most of them. */
export const TRACES = ['grew', 'young', 'fed', 'stroked', 'milked', 'shorn', 'caught', 'given', 'freed', 'hit', 'scared', 'hurt', 'food', 'played', 'fought', 'beside', 'lost', 'again', 'strange', 'came'] as const;
export type TraceKind = (typeof TRACES)[number];
export interface Trace { k: TraceKind; t: number; /** How deep it went, 0 to 1. From 0.85 on it stays for life. */ w: number; /** How often. */ n: number; who?: Id; /** What they were called or looked like, for when they are gone. */ as?: string; at?: [x: number, z: number] }

/** What it can be seen doing. */
export const DEEDS = ['grazes', 'rests', 'keeps', 'joins', 'parts', 'follows', 'roams', 'plays', 'spars', 'steals', 'watches', 'begs', 'waits', 'shies', 'bites', 'barks', 'balks', 'sniffs', 'mourns', 'seeks', 'treks', 'comes', 'withdraws'] as const;
export type Deed = (typeof DEEDS)[number];
export const DREADS = ['strangers', 'dogs', 'fire', 'rain', 'children', 'crowds'] as const;
export type Dread = (typeof DREADS)[number];
export const GAMES = ['chase', 'circles', 'leaps', 'ambush'] as const;
export type Game = (typeof GAMES)[number];
export interface Want { k: 'mourn' | 'seek' | 'home'; who?: Id; as?: string; at: [x: number, z: number]; t: number; untilT: number; /** How often it did not get on. */ n?: number }
/** Kept with the animal itself. */
export interface Self {
  n: Leanings; t: number; m: Trace[]; did: Partial<Record<Deed, number>>;
  /** Among its own kind or other animals. */ pal?: Id; foe?: Id; /** The person it holds to. */ dear?: Id; dread?: Dread; game: Game;
  /** Where it likes to lie, as steps from its home. */ bed: [x: number, z: number];
  want?: Want; /** What it is at just now, so that it does not change its mind at every step. */ at?: { k: Deed; untilT: number };
  /** Where it lived before it was taken away. */ old?: { x: number; z: number; t: number }; /** When it last saw the one it holds to, and where. */ seen?: { t: number; x: number; z: number };
  /** On the way home from far off: the least that was left of it, and how often it got no nearer. */ lost?: { d: number; n: number };
  /** When it last did a thing that has to stay rare. */ last?: Partial<Record<'steals' | 'bites' | 'tells' | 'tale' | 'blow' | 'thinks', number>>; /** Thoughts of its own today, for the few that have such. */ asked?: { day: number; n: number };
  /** A thought it had, and how long it goes by it. */ mood?: { k: Deed; untilT: number };
}

export interface AnimalPerson { id: Id; /** Empty where an animal has none. */ name: string; /** What it is, for an animal or a creature. */ kind?: string; alive: boolean }
export interface AnimalTrace { k: TraceKind; t: number; n: number; left: number; life?: true; who?: AnimalPerson }
/** One animal as the owner sees it. Every word for it stands on the page, in both languages. */
export interface AnimalView {
  kind: string; /** It has a name that people gave it. */ named?: true; wild?: true; nature: { k: Leaning; v: number }[];
  loves: { who: AnimalPerson; how: 'dear' | 'pal' | 'likes'; v: number }[]; foe?: AnimalPerson; fears: ({ dread: Dread } | { who: AnimalPerson; v: number })[];
  game: Game; want?: { k: Want['k']; who?: AnimalPerson; t: number }; now?: Deed; did: { k: Deed; share: number }[]; remembers: AnimalTrace[];
}
/** One line of the list of animals. */
export interface AnimalRow { id: Id; name: string; kind: string; island: string; age: number; wild?: true; nature: { k: Leaning; v: number }[]; pos: [number, number, number] }
/** The leanings that stand out most, strongest first. */
export const marked = (n: Leanings, most = 3): { k: Leaning; v: number }[] => LEANS.map((k) => ({ k, v: Math.round(n[k] * 100) / 100 })).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).filter((x, i) => i === 0 || Math.abs(x.v) >= 0.22).slice(0, most);
