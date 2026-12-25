import type { LangId, LanguageEngine, LanguageSpec, LexiconStore } from '../../shared/language.ts';
import { ADJECTIVES, analyse, COMMON_RANK, englishWords, FUNCTION_WORDS, inflect, looksEnglish, VERBS } from './words.ts';
import type { Mark } from './words.ts';
import { Called, heardAs, scriptOf } from './natural.ts';

// How the tongues sound is closed for worlds that exist. A world keeps the sounds of each language and every word that was
// ever used in it, but the endings, the small word for the order and each word nobody has used yet are reckoned anew from
// the seed of the language at every opening. If they came out otherwise, what is written there could no longer be read. So
// a change here, in the word lists of words.ts or in english.txt that moves any of them needs a new version beside the old
// one, kept with the language. Whether it still comes out the same: node ops/oldprint.ts, the lines on tongues.

// Every fact needed for reading sits in the visible surface: stems come from the durable word table,
// endings and the order particle are derived from the language itself.
// Endings are suffix-free and no stem may end in one, so a surface splits in exactly one way.

type Case = 'lower' | 'cap' | 'upper' | 'mixed';
interface Marks { s: string; d: string; g: string; agree: string; poss: string }
interface Parsed { stem: string; mark: Mark; poss: boolean; agree: boolean }
interface Tongue {
  spec: LanguageSpec;
  marks: Marks;
  endings: string[];
  particle: string;
  onsets: string[];
  vowels: string[];
  codas: string[];
  fixed: Map<string, string>;
  fixedForms: Set<string>;
  toSurface: Map<string, string>;
  parsed: Map<string, Parsed>;
}
interface Token { kind: 'word' | 'name' | 'literal'; raw: string; poss?: boolean }
interface Scan { tokens: Token[]; gaps: string[] }
/** One position inside a clause while it is being rendered or read. */
interface Slot { text: string; cased: Case; word?: Parsed; fixedCase?: boolean }

const TOKEN =
  /(```[\s\S]*?```|`[^`\n]*`)|([a-z][a-z0-9+.-]{0,15}:\/\/[^\s<>"'`]+|[\p{L}\p{N}][\p{L}\p{N}._-]{0,63}@[\p{L}\p{N}][\p{L}\p{N}.-]*)|([\p{L}\p{M}\p{N}_]+(?:['’][\p{L}\p{M}]+)*)/gu;
const WORD_CHAR = /[\p{L}\p{M}\p{N}_]/u;
const EXTENSIONS = new Set('txt md html htm css js mjs ts json csv py sh png jpg jpeg svg wav c h toml yaml yml xml log db'.split(' '));
const COMBOS: (keyof Marks)[][] = [[], ['s'], ['d'], ['g'], ['agree'], ['poss'], ['s', 'poss'], ['d', 'poss'], ['g', 'poss']];
const CACHE_LIMIT = 50_000;

function hash(seed: number, text: string): number {
  let h = (2166136261 ^ seed) >>> 0;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
}

function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <T>(from: readonly T[], next: () => number): T => from[Math.floor(next() * from.length)]!;

function caseOf(raw: string): Case {
  const lower = raw.toLowerCase();
  if (raw === lower) return 'lower';
  const letters = [...raw].filter((c) => /\p{L}/u.test(c)).length;
  if (letters > 1 && (raw === raw.toUpperCase() || /^\p{Lu}{2,}['’]s$/u.test(raw))) return 'upper';
  const [first = '', ...rest] = [...raw];
  const tail = rest.join('');
  return first !== first.toLowerCase() && tail === tail.toLowerCase() ? 'cap' : 'mixed';
}

function applyCase(word: string, c: Case): string {
  if (c === 'upper') return word.toUpperCase();
  if (c !== 'cap') return word;
  const [first = '', ...rest] = [...word];
  return first.toUpperCase() + rest.join('');
}

const clean = (parts: readonly string[]): string[] => parts.map((p) => p.toLowerCase().replace(/[^\p{L}]/gu, ''));

function buildTongue(spec: LanguageSpec): Tongue {
  const onsets = clean(spec.onsets);
  const vowels = clean(spec.vowels).filter(Boolean);
  const codas = clean(spec.codas);
  if (!onsets.some(Boolean) || !vowels.length) throw new Error(`Language ${spec.id} has no usable sounds`);
  if (!codas.length) codas.push('');
  const next = random(hash(spec.seed, 'endings'));
  const taken: string[] = [];
  const free = (m: string): boolean => m.length > 0 && taken.every((o) => !o.endsWith(m) && !m.endsWith(o));
  const shortOnsets = onsets.filter((o) => o.length === 1);
  const shortVowels = vowels.filter((v) => v.length === 1);
  const shortCodas = codas.filter((c) => c.length === 1);
  const closed = !codas.includes('') && shortCodas.length > 0;
  const syllable = (): string => {
    const v = pick(shortVowels.length ? shortVowels : vowels, next);
    return closed ? v + pick(shortCodas, next) : pick(shortOnsets.length ? shortOnsets : onsets.filter(Boolean), next) + v;
  };
  const ending = (): string => {
    for (let i = 0; ; i++) {
      const m = i < 200 ? syllable() : syllable() + syllable();
      if (free(m) && !englishWords().has(m)) { taken.push(m); return m; }
      if (i < 200 && i > 100 && free(m)) { taken.push(m); return m; }
      if (i > 2000) throw new Error(`Language ${spec.id} has too few sounds for its endings`);
    }
  };
  const plural = clean([spec.plural])[0]!;
  if (plural) taken.push(plural);
  const marks: Marks = { s: plural || ending(), d: ending(), g: ending(), agree: ending(), poss: ending() };
  let particle = '';
  for (let i = 0; !particle; i++) {
    const p = pick(onsets.filter(Boolean), next) + pick(vowels, next) + (closed ? pick(codas, next) : '');
    if (!looksEnglish(p) && !taken.some((m) => p.endsWith(m))) particle = p;
    else if (i > 500) particle = p + pick(onsets.filter(Boolean), next) + pick(vowels, next);
  }
  const fixed = new Map(Object.entries(spec.fixed ?? {}).map(([w, s]) => [w.toLowerCase(), s.toLowerCase()]));
  return {
    spec, marks, particle, onsets, vowels, codas, fixed,
    endings: Object.values(marks),
    fixedForms: new Set(fixed.values()),
    toSurface: new Map(), parsed: new Map(),
  };
}

export function createLanguageEngine(store: LexiconStore): LanguageEngine {
  const tongues = new Map<LangId, Tongue>();
  let known: LanguageSpec[] | undefined;

  function refresh(): void {
    const specs = store.languages();
    if (specs === known && specs.length === tongues.size) return;
    known = specs;
    for (const s of specs) {
      const have = tongues.get(s.id);
      if (!have || (have.spec !== s && JSON.stringify(have.spec) !== JSON.stringify(s))) tongues.set(s.id, buildTongue(s));
    }
  }
  function tongue(lang: LangId): Tongue | undefined {
    refresh();
    return tongues.get(lang);
  }

  let nameSet: ReadonlySet<string> | undefined;
  let nameCount = -1;
  let byFirst = new Map<string, string[]>();
  let nameWords = new Set<string>();
  function names(): ReadonlySet<string> {
    const now = store.names();
    if (now !== nameSet || now.size !== nameCount) {
      nameSet = now;
      nameCount = now.size;
      byFirst = new Map();
      nameWords = new Set();
      for (const n of now) {
        const parts = n.match(/[\p{L}\p{M}\p{N}_]+/gu);
        if (!parts || !n.startsWith(parts[0])) continue;
        const group = byFirst.get(parts[0]) ?? [];
        group.push(n);
        group.sort((a, b) => b.length - a.length);
        byFirst.set(parts[0], group);
        for (const p of parts) nameWords.add(p.toLowerCase());
      }
    }
    return now;
  }

  /** `possessive` is how a name carries it in this text: "'s" when working, a hyphenated ending in public. */
  function scan(text: string, possessive: RegExp): Scan {
    names();
    const tokens: Token[] = [];
    const gaps: string[] = [];
    const re = new RegExp(TOKEN.source, TOKEN.flags);
    let at = 0;
    for (let m = re.exec(text); m; m = re.exec(text)) {
      gaps.push(text.slice(at, m.index));
      let end = m.index + m[0].length;
      if (m[3] === undefined) tokens.push({ kind: 'literal', raw: m[0] });
      else {
        const first = /^[\p{L}\p{M}\p{N}_]+/u.exec(m[0])![0];
        const name = byFirst.get(first)?.find((n) => {
          if (!text.startsWith(n, m.index)) return false;
          const after = m.index + n.length;
          possessive.lastIndex = after;
          return possessive.test(text) || !/^(?:[\p{L}\p{M}\p{N}_]|['’]\p{L})/u.test(text.slice(after, after + 4));
        });
        if (name) {
          end = m.index + name.length;
          possessive.lastIndex = end;
          const p = possessive.exec(text);
          if (p) end += p[0].length;
          tokens.push({ kind: 'name', raw: name, poss: !!p });
        } else {
          const extension = m.index > 1 && text[m.index - 1] === '.' && WORD_CHAR.test(text[m.index - 2]!) && EXTENSIONS.has(m[0]);
          // Russian is a visitor's speech. It stays as it is and never enters an island's word table.
          const literal = extension || /\p{Script=Cyrillic}/u.test(m[0]) || /[\p{N}_]/u.test(m[0]) || caseOf(m[0]) === 'mixed';
          tokens.push({ kind: literal ? 'literal' : 'word', raw: m[0] });
        }
      }
      at = end;
      re.lastIndex = end;
    }
    gaps.push(text.slice(at));
    return { tokens, gaps };
  }

  const called = new Called(() => store.names());
  let russian: (english: string) => string | undefined = () => undefined;
  /** Sentences from before a language became a natural one are still in the record. Its word table can read them for good. */
  const old = new Map<string, string>();
  function modern(t: Tongue, surface: string): string {
    if (!t.spec.natural || !surface || /\p{Script=Cyrillic}/u.test(surface)) return surface;
    const key = `${t.spec.id}|${surface}`, had = old.get(key);
    if (had !== undefined) return had;
    const words = scan(surface.slice(0, 1500), /$^/uy).tokens.filter((k) => k.kind === 'word').map((k) => k.raw.toLowerCase());
    // A word that is English as well says nothing.
    const hits = words.filter((x) => !looksEnglish(x) && (x === t.particle || parse(t, x))).length, plain = words.filter((x) => looksEnglish(x)).length;
    const out = hits && hits > plain ? decode(t, surface, () => true).text : surface;
    if (old.size > 4000) old.clear();
    old.set(key, out);
    return out;
  }

  function parse(t: Tongue, lower: string): Parsed | undefined {
    const seen = t.parsed.get(lower);
    if (seen) return seen;
    const lang = t.spec.id;
    let found: Parsed | undefined;
    const whole = store.wordOf(lang, lower);
    if (whole !== undefined) found = { stem: whole, mark: '', poss: false, agree: false };
    else {
      let rest = lower;
      const poss = rest.endsWith(t.marks.poss);
      if (poss) rest = rest.slice(0, -t.marks.poss.length);
      let stem = poss ? store.wordOf(lang, rest) : undefined;
      if (stem !== undefined) found = { stem, mark: '', poss, agree: false };
      else {
        for (const k of ['s', 'd', 'g', 'agree'] as const) {
          if (!rest.endsWith(t.marks[k])) continue;
          stem = store.wordOf(lang, rest.slice(0, -t.marks[k].length));
          if (stem !== undefined) found = { stem, mark: k === 'agree' ? '' : k, poss, agree: k === 'agree' };
          break;
        }
      }
    }
    if (found) {
      if (t.parsed.size > CACHE_LIMIT) t.parsed.clear();
      t.parsed.set(lower, found);
    }
    return found;
  }

  function acceptable(t: Tongue, c: string): boolean {
    if (c.length < 2 || c.length > 18 || looksEnglish(c) || EXTENSIONS.has(c) || nameWords.has(c)) return false;
    if (/(.)\1\1/u.test(c) || t.fixedForms.has(c)) return false;
    if (t.endings.some((e) => c.endsWith(e))) return false;
    for (const other of tongues.values()) {
      if (c === other.particle || other.endings.includes(c)) return false;
      if (store.surfaceOf(other.spec.id, c) !== undefined) return false;
    }
    for (const combo of COMBOS) {
      const form = c + combo.map((k) => t.marks[k]).join('');
      if (combo.length && englishWords().has(form)) return false;
      for (const other of tongues.values()) if (parse(other, form)) return false;
    }
    return true;
  }

  function coin(t: Tongue, word: string): string {
    const lang = t.spec.id;
    const wanted = t.fixed.get(word);
    if (wanted && store.add(lang, word, wanted)) return wanted;
    const next = random(hash(t.spec.seed, word));
    const rank = COMMON_RANK.get(word) ?? (FUNCTION_WORDS.has(word) ? 150 : Infinity);
    const size = rank < 110 ? 1 : rank < Infinity || word.length < 8 ? 2 : 3;
    const inner = t.codas.filter((c) => c.length < 2);
    for (let attempt = 0; attempt < 4000; attempt++) {
      const syllables = size + Math.min(3, Math.floor(attempt / 24));
      let c = '';
      for (let i = 0; i < syllables; i++) {
        const last = i === syllables - 1;
        const onset = pick(i ? t.onsets.filter(Boolean) : t.onsets, next);
        // Two clusters in a row cannot be spoken.
        const coda = last ? pick(t.codas, next) : onset.length < 2 && inner.length && next() < 0.4 ? pick(inner, next) : '';
        c += onset + pick(t.vowels, next) + coda;
      }
      if (acceptable(t, c) && store.add(lang, word, c)) return c;
      const meanwhile = store.surfaceOf(lang, word);
      if (meanwhile !== undefined) return meanwhile;
    }
    throw new Error(`No free word form left in ${lang}`);
  }

  function stemSurface(t: Tongue, stem: string): string {
    let s = t.toSurface.get(stem);
    if (s === undefined) {
      s = store.surfaceOf(t.spec.id, stem) ?? coin(t, stem);
      if (t.toSurface.size > CACHE_LIMIT) t.toSurface.clear();
      t.toSurface.set(stem, s);
    }
    return s;
  }

  const foreign = (word: string): boolean => {
    for (const t of tongues.values()) if (parse(t, word)) return true;
    return false;
  };

  /** Runs of tokens separated by exactly one space. Ordering never crosses anything else. */
  function clauses(gaps: string[], count: number): [from: number, to: number][] {
    const out: [number, number][] = [];
    for (let i = 0; i < count; ) {
      let j = i + 1;
      while (j < count && gaps[j] === ' ') j++;
      out.push([i, j]);
      i = j;
    }
    return out;
  }

  const suffixed = (t: Tongue, s: Slot): string => {
    if (!s.word) return s.text;
    const w = s.word;
    const base = stemSurface(t, w.stem) + (w.agree ? t.marks.agree : w.mark ? t.marks[w.mark] : '') + (w.poss ? t.marks.poss : '');
    const shown = applyCase(base, s.cased);
    // A capital that would turn an ordinary word into somebody's name is dropped.
    return s.cased !== 'lower' && byFirst.has(shown) ? base : shown;
  };

  const startsSentence = (gap: string, index: number): boolean => index === 0 || /[.!?:\n][\s"'“”‘’(]*$/.test(gap);

  function render(lang: LangId, working: string): string {
    const t = tongue(lang);
    if (!t || !working) return working;
    // English is said as it is. For Russian the engine's own lines are known by heart, and whatever is not known yet stays as it is until it is.
    if (t.spec.natural) return t.spec.natural === 'ru' && scriptOf(working) === 'en' ? russian(working) ?? working : working;
    const { tokens, gaps } = scan(working, /['’]s(?![\p{L}\p{M}\p{N}_])/uy);
    const slots = tokens.map((tok, i): Slot => {
      if (tok.kind === 'literal') return { text: tok.raw, cased: 'lower' };
      if (tok.kind === 'name') return { text: tok.poss ? `${tok.raw}-${t.marks.poss}` : tok.raw, cased: 'lower' };
      const lower = tok.raw.toLowerCase().replaceAll('’', "'");
      const poss = lower.length > 2 && lower.endsWith("'s");
      const { stem, mark } = analyse(poss ? lower.slice(0, -2) : lower);
      if (!t.toSurface.has(stem) && (foreign(lower) || foreign(stem))) return { text: tok.raw, cased: 'lower' };
      let cased = caseOf(tok.raw);
      if (cased === 'cap' && /^i(?:'|$)/.test(lower) && !startsSentence(gaps[i]!, i)) cased = 'lower';
      return { text: '', cased, word: { stem, mark, poss, agree: false } };
    });
    let out = '';
    for (const [from, to] of clauses(gaps, slots.length)) {
      const clause = slots.slice(from, to);
      const joined = /[^\s]$/.test(gaps[from]!) && /[-/_.]$/.test(gaps[from]!) || /^[-/_]/.test(gaps[to]!);
      const parts = clause.length > 1 && !joined ? reorder(t, clause) : clause.map((s) => suffixed(t, s));
      out += gaps[from]! + parts.join(' ');
    }
    return out + gaps[slots.length]!;
  }

  function reorder(t: Tongue, clause: Slot[]): string[] {
    if (t.spec.order === 'adjective_after') {
      for (let i = 0; i + 1 < clause.length; i++) {
        const a = clause[i]!;
        const n = clause[i + 1]!;
        if (!a.word || !n.word || a.word.mark || a.word.poss || a.cased === 'upper' || n.cased !== 'lower') continue;
        if (!ADJECTIVES.has(a.word.stem) || ADJECTIVES.has(n.word.stem) || FUNCTION_WORDS.has(n.word.stem)) continue;
        if (n.word.mark === 'd' || n.word.mark === 'g') continue;
        clause[i] = { ...n, cased: a.cased };
        clause[i + 1] = { ...a, cased: 'lower', word: { ...a.word, agree: true } };
        i++;
      }
    } else if (t.spec.order === 'verb_last') {
      const at = clause.findIndex((s, i) => {
        const before = clause[i - 1]?.word;
        return i > 0 && i < clause.length - 1 && s.word && !s.word.poss && s.cased === 'lower' && VERBS.has(s.word.stem)
          && !(before && (before.poss || ADJECTIVES.has(before.stem) || /^(?:the|an?|my|your|his|her|its|our|their|this|that|these|those|no|some|any|of|to|for|with|in|on|at|by)$/.test(before.stem)));
      });
      if (at > 0) {
        const parts = clause.map((s) => suffixed(t, s));
        const [verb] = parts.splice(at, 1, t.particle);
        parts.push(verb!);
        return parts;
      }
    }
    return clause.map((s) => suffixed(t, s));
  }

  function decode(t: Tongue, surface: string, knows: (stem: string) => boolean): { text: string; understood: number } {
    const { tokens, gaps } = scan(surface, new RegExp(`-${t.marks.poss}(?![\\p{L}\\p{M}\\p{N}_])`, 'uy'));
    let understood = 0;
    const slots = tokens.map((tok): Slot => {
      if (tok.kind === 'name') return { text: tok.poss ? `${tok.raw}'s` : tok.raw, cased: 'lower', fixedCase: true };
      if (tok.kind === 'literal') return { text: tok.raw, cased: 'lower', fixedCase: true };
      return { text: tok.raw, cased: caseOf(tok.raw), word: parse(t, tok.raw.toLowerCase()) };
    });
    const show = (s: Slot): string => {
      const w = s.word;
      if (!w) return s.text;
      if (!knows(w.stem)) return s.text;
      understood++;
      const plain = inflect(w.stem, w.mark) + (w.poss ? "'s" : '');
      if (/^i(?:'|$)/.test(plain) && s.cased !== 'upper') return `I${plain.slice(1)}`;
      return applyCase(plain, s.cased);
    };
    let out = '';
    for (const [from, to] of clauses(gaps, slots.length)) {
      const clause = slots.slice(from, to);
      if (t.spec.order === 'verb_last' && clause.length > 2) {
        const at = clause.findIndex((s, i) => i > 0 && !s.fixedCase && s.text.toLowerCase() === t.particle);
        const last = clause.at(-1)!;
        if (at > 0 && at < clause.length - 1 && last.word && VERBS.has(last.word.stem)) {
          clause.pop();
          clause[at] = last;
        }
      } else if (t.spec.order === 'adjective_after') {
        for (let j = 1; j < clause.length; j++) {
          const a = clause[j]!;
          const n = clause[j - 1]!;
          if (!a.word?.agree || n.fixedCase) continue;
          clause[j - 1] = { ...a, cased: n.cased };
          clause[j] = { ...n, cased: 'lower' };
        }
      }
      out += gaps[from]! + clause.map(show).join(' ');
    }
    return { text: out + gaps[slots.length]!, understood };
  }

  /** 0 for the words everybody picks up first, near 1 for rare ones. Fixed for one word in one language. */
  function rarity(t: Tongue, stem: string): number {
    const h = hash(t.spec.seed ^ 0x5bd1e995, stem) / 4294967296;
    const rank = COMMON_RANK.get(stem);
    if (rank !== undefined) return 0.03 + 0.45 * (rank / COMMON_RANK.size) + 0.25 * h;
    return 0.4 + 0.58 * h;
  }

  function fits(t: Tongue, word: string): boolean {
    if (word.length > 32) return false;
    const reach = new Set([0]);
    for (let i = 0; i < word.length; i++) {
      if (!reach.has(i)) continue;
      for (const o of t.onsets) {
        if (!word.startsWith(o, i)) continue;
        for (const v of t.vowels) {
          if (!word.startsWith(v, i + o.length)) continue;
          const end = i + o.length + v.length;
          for (const c of t.codas) if (word.startsWith(c, end)) reach.add(end + c.length);
          if (end < word.length) reach.add(end);
        }
      }
    }
    return reach.has(word.length);
  }

  return {
    render,
    read(lang, surface) {
      const t = tongue(lang);
      if (t?.spec.natural) return modern(t, surface);
      return t && surface ? decode(t, surface, () => true).text : surface;
    },
    sounds(lang, surface, fluency) {
      const t = tongue(lang);
      return !t?.spec.natural ? surface : fluency >= 0.95 ? modern(t, surface) : heardAs(t.spec.natural, t.spec.seed, modern(t, surface), fluency, called).text;
    },
    natural: (lang) => tongue(lang)?.spec.natural,
    tongueOf: (natural) => store.languages().find((l) => l.natural === natural)?.id,
    modern(lang, surface) {
      const t = tongue(lang);
      return t ? modern(t, surface) : surface;
    },
    teach(by) { russian = by; },
    understand(lang, surface, fluency) {
      if (!(fluency > 0)) return undefined;
      const t = tongue(lang);
      if (!t) return surface;
      if (t.spec.natural) {
        if (fluency >= 0.95) return modern(t, surface);
        const half = heardAs(t.spec.natural, t.spec.seed, modern(t, surface), fluency, called);
        return half.understood ? half.text : undefined;
      }
      if (fluency >= 1) return decode(t, surface, () => true).text;
      const got = decode(t, surface, (stem) => rarity(t, stem) <= fluency);
      return got.understood ? got.text : undefined;
    },
    detect(surface) {
      refresh();
      if (/\p{Script=Cyrillic}/u.test(surface)) { const ru = store.languages().find((l) => l.natural === 'ru'); if (ru && scriptOf(surface) === 'ru') return ru.id; }
      const words = scan(surface.slice(0, 4000), /$^/uy).tokens.filter((k) => k.kind === 'word').map((k) => k.raw.toLowerCase());
      if (!words.length) return undefined;
      const scores = [...tongues.values()].map((t) => {
        let hits = 0;
        let shaped = 0;
        for (const w of words) {
          if (w === t.particle || parse(t, w)) hits++;
          else if (!looksEnglish(w) && store.surfaceOf(t.spec.id, w) === undefined && fits(t, w)) shaped++;
        }
        return { id: t.spec.id, hits, shaped, score: (hits + 0.35 * shaped) / words.length };
      }).sort((a, b) => b.score - a.score);
      const best = scores[0];
      if (!best) return undefined;
      const lead = best.score - (scores[1]?.score ?? 0);
      const english = store.languages().find((l) => l.natural === 'en');
      if (english && words.filter((x) => looksEnglish(x)).length > words.length * 0.5) return english.id;
      if (best.hits && best.score >= 0.4 && lead > 0) return best.id;
      return words.length >= 3 && best.shaped / words.length >= 0.8 && lead >= 0.12 ? best.id : undefined;
    },
    duration(surface) {
      let ms = 250;
      for (const w of surface.match(/[\p{L}\p{M}]+|\p{N}/gu) ?? []) {
        const beats = w.toLowerCase().replaceAll('й', '').normalize('NFD').match(/[aeiouy]+|[аеиоуыэюя]/g)?.length ?? Math.ceil(w.length / 3);
        ms += Math.max(1, beats) * 185 + 45;
      }
      ms += (surface.match(/[,;:]/g)?.length ?? 0) * 180 + (surface.match(/[.!?\n]+/g)?.length ?? 0) * 350;
      return Math.round(ms);
    },
  };
}
