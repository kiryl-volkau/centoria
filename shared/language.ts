// Public surface forms. The working language of model text is English. Everything public is stored
// and shown in the surface of a local language. Only a fluent listener gets a reading.
import type { Id } from './units.ts';

/** Stable key of a language on the board, for example "upland". A visitor's typed text uses "visitor". */
export type LangId = string;

export interface LanguageSpec {
  id: LangId;
  label: string;
  seed: number;
  /** Sound inventory. Two languages on a board should sound and look distinct. */
  onsets: string[];
  vowels: string[];
  codas: string[];
  /** Word order and marking tweaks, applied reversibly. */
  order: 'plain' | 'verb_last' | 'adjective_after';
  plural: string;
  /** Fixed forms for some words, working word to surface word. */
  fixed?: Record<string, string>;
  /** No fluent living reader at the start. */
  dead?: boolean;
  /** A language that is spoken outside too. What people say in it is the sentence itself, not a surface made from English. */
  natural?: 'ru' | 'en';
}

/** Synchronous durable word table owned by the world. A pair never changes once stored. */
export interface LexiconStore {
  languages(): LanguageSpec[];
  /** Personal and place names that stay unchanged inside running text. */
  names(): ReadonlySet<string>;
  surfaceOf(lang: LangId, word: string): string | undefined;
  wordOf(lang: LangId, surface: string): string | undefined;
  /** Must fail if the surface is already taken by another word. */
  add(lang: LangId, word: string, surface: string): boolean;
}

/** One person's own uncertain guess about an unfamiliar word. */
export interface GlossEntry { surface: string; guess: string; certainty: number; examples: string[] }

export interface LanguageEngine {
  /** Working text to public surface. Digits, code spans in backticks, names and already-foreign words pass through. */
  render(lang: LangId, working: string): string;
  /** Complete reading by a fluent person or the Keeper. Unknown words stay as they are. */
  read(lang: LangId, surface: string): string;
  /**
   * What one listener gets. fluency 1 gives a complete meaning. Partial fluency gives a meaning with the
   * unknown words left in their surface form, stable per word. 0 gives none. Guesses never become facts.
   */
  understand(lang: LangId, surface: string, fluency: number): string | undefined;
  /** What reaches the ear or the eye of one listener: whole for whoever knows the language, otherwise with sounds in place of unknown words. Safe to show to a mind. */
  sounds(lang: LangId, surface: string, fluency: number): string;
  /** Which natural language this is, or undefined for one that exists only here. */
  natural(lang: LangId): 'ru' | 'en' | undefined;
  /** The local language that is spoken outside as this one. */
  tongueOf(natural: 'ru' | 'en'): LangId | undefined;
  /** Text from before its language became a natural one, as it reads now. Anything else comes back unchanged. */
  modern(lang: LangId, surface: string): string;
  /** Who puts sentences of the engine into Russian, exactly or not at all. */
  teach(russian: (english: string) => string | undefined): void;
  /** Which of the known languages a surface is mostly written in, or undefined. */
  detect(surface: string): LangId | undefined;
  /** Speaking time in ms. */
  duration(surface: string): number;
}
export type { Id };
