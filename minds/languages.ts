// Original sound inventories for a public board. None is derived from a living language.
import type { LanguageSpec } from '../shared/language.ts';

export { createLanguageEngine } from './language/engine.ts';

/** On, one village speaks Russian and the other English, and an old world is carried over once when it is opened. Off, both speak invented tongues as before. */
export const REAL_TONGUES = { on: true };

/** Open syllables, soft consonants. */
export const MALENO: LanguageSpec = {
  id: 'maleno',
  label: 'Maleno',
  seed: 40961,
  onsets: ['m', 'n', 'l', 'v', 's', 'r', 'h', 'w', 'y', 'f', 'ny', 'l', 'm', 'v'],
  vowels: ['a', 'e', 'i', 'o', 'u', 'ia', 'ei', 'a', 'o'],
  codas: [''],
  order: 'adjective_after',
  plural: 'lu',
};

/** Clipped syllables, consonant clusters. */
export const BREKT: LanguageSpec = {
  id: 'brekt',
  label: 'Brekt',
  seed: 73561,
  onsets: ['k', 't', 'p', 'b', 'd', 'g', 'kr', 'tr', 'dr', 'gr', 'br', 'sk', 'st', 'zg', 'kt', 'pr'],
  vowels: ['a', 'e', 'o', 'u', 'i'],
  codas: ['k', 't', 'p', 'g', 'd', 'sk', 'rk', 'kt', 'rt', 'lk', 'nt', 'rg', 'st', 'pt'],
  order: 'verb_last',
  plural: 'ek',
};

/** Long vowels and breathy stops, for old inscriptions without a living reader. */
export const ITHUOR: LanguageSpec = {
  id: 'ithuor',
  label: 'Ithuor',
  seed: 11717,
  onsets: ['th', 'q', 'z', 'ph', 'kh', 'gh', 'zh', 'm', 'r', 'th', 'q', ''],
  vowels: ['uu', 'ae', 'oa', 'i', 'u', 'a'],
  codas: ['', 'm', 'r', 'sh', 'th', 'l', 'n'],
  order: 'verb_last',
  plural: 'aeth',
  dead: true,
};

export const PRESETS: readonly LanguageSpec[] = [MALENO, BREKT, ITHUOR];
