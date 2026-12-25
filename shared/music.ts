// Pieces of music: a short plain notation, the check whether a piece can be sung or played, the shape a tune gets when somebody finds one, and the sound a made thing can give.
// Pure and the same on both sides: the server decides which piece is heard, by whom and since when, and the page plays exactly that.

/** Parts of a beat. A beat is a note without a sign behind it. */
export const TICK = 24;
/** Bounds of one piece, so that nothing grows without end. */
export const MOST = { notes: 96, phrases: 12, words: 420, seconds: 48, name: 60 } as const;

/** Steps above the home note in semitones. The names are what people see. */
export const SCALES = {
  bright: [0, 2, 4, 5, 7, 9, 11], dark: [0, 2, 3, 5, 7, 8, 10], open: [0, 2, 4, 7, 9], bare: [0, 3, 5, 7, 10], old: [0, 2, 3, 5, 7, 9, 10], high: [0, 2, 4, 6, 7, 9, 11], broad: [0, 2, 4, 5, 7, 9, 10], low: [0, 1, 3, 5, 7, 8, 10], still: [0, 2, 5, 7, 9],
} as const satisfies Record<string, readonly number[]>;
export type Scale = keyof typeof SCALES;
export const TUNES = ['lullaby', 'work', 'dance', 'march', 'lament', 'hymn', 'song', 'call'] as const;
export type TuneKind = (typeof TUNES)[number];

/** step counts along the scale from the home note, 0 is home, null is silence. len is in ticks. */
export interface Note { step: number | null; len: number }
export interface Piece { scale: Scale; metre: 2 | 3 | 4 | 6; /** Beats in a minute. */ pace: number; phrases: Note[][]; /** One line for every phrase. Fewer lines are begun again. */ words?: string[] }

const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
/** Even numbers from 0 to 1 that always come the same for the same words. */
export function dice(...key: unknown[]): () => number { let h = 2166136261; for (const c of key.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); let a = h >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const draw = <T>(r: () => number, l: readonly (readonly [T, number])[]): T => { let n = r() * l.reduce((s, x) => s + x[1], 0); for (const x of l) if ((n -= x[1]) <= 0) return x[0]; return l[l.length - 1]![0]; };
const of = <T>(r: () => number, l: readonly T[]): T => l[Math.floor(r() * l.length)]!;

export const semis = (s: Scale, step: number): number => { const l = SCALES[s], n = l.length, o = Math.floor(step / n); return l[step - o * n]! + 12 * o; };
export const notesOf = (p: Piece): Note[] => p.phrases.flat();
export const beatsOf = (p: Piece): number => notesOf(p).reduce((n, x) => n + x.len, 0) / TICK;
/** Seconds of one time through. */
export const lengthOf = (p: Piece): number => (beatsOf(p) * 60) / p.pace;
export function spanOf(p: Piece): [low: number, high: number] { let lo = 99, hi = -99; for (const n of notesOf(p)) if (n.step !== null) { const s = semis(p.scale, n.step); lo = Math.min(lo, s); hi = Math.max(hi, s); } return lo > hi ? [0, 0] : [lo, hi]; }

// ---------------------------------------------------------------- the notation
// 1 is the home note, 2 the next of the scale and so on up to 7. 0 is silence. ' behind it is an octave higher and , an octave lower.
// - holds it one beat longer, / makes it half as long and // a quarter, . half as long again. | parts the bars and is only for the eye. A new line or ; ends a phrase.
const SIGN = /([0-7])([',]*)(-*)(\/{0,2})(\.?)/y;
export function read(text: string, o: { scale: Scale; metre: Piece['metre']; pace: number }): Piece | string {
  const n = SCALES[o.scale].length, phrases: Note[][] = [];
  for (const line of text.replace(/[’‘´]/g, "'").split(/[;\n]+/)) {
    const out: Note[] = []; let i = 0;
    while (i < line.length) {
      if (/[\s|]/.test(line[i]!)) { i++; continue; } if (line[i] === '-' && out.length) { out[out.length - 1]!.len += TICK; i++; continue; } SIGN.lastIndex = i; const m = SIGN.exec(line);
      if (!m) return 'The sign "' + line.slice(i, i + 6).trim() + '" does not belong to this way of writing notes.';
      i = SIGN.lastIndex; const d = Number(m[1]), up = [...m[2]!].reduce((s, c) => s + (c === "'" ? 1 : -1), 0), base = m[4] === '//' ? TICK / 4 : m[4] === '/' ? TICK / 2 : TICK;
      out.push({ step: d === 0 ? null : d - 1 + up * n, len: base * (m[5] ? 1.5 : 1) + m[3]!.length * TICK });
    }
    if (out.length) phrases.push(out);
  }
  return phrases.length ? { ...o, phrases } : 'There is not one note in it.';
}
const LEN: Record<number, string> = { 6: '//', 9: '//.', 12: '/', 18: '/.', 24: '', 36: '.' };
const size = (len: number): string => { for (let k = 0; k <= 8; k++) { const rest = len - k * TICK, s = LEN[rest]; if (s !== undefined && (k === 0 || rest <= 36)) return '-'.repeat(k) + s; } return '-'.repeat(Math.max(0, Math.round(len / TICK) - 1)); };
export function print(p: Piece): string {
  const n = SCALES[p.scale].length, bar = p.metre * TICK;
  return p.phrases.map((l) => { let at = 0; const out: string[] = []; for (const x of l) { if (at && at % bar === 0) out.push('|'); const o = x.step === null ? 0 : Math.floor(x.step / n); out.push((x.step === null ? '0' : String(x.step - o * n + 1) + (o > 0 ? "'".repeat(o) : ','.repeat(-o))) + size(x.len)); at += x.len; } return out.join(' '); }).join(' ; ');
}

// ---------------------------------------------------------------- can it be sung or played
/** What keeps a piece from being music that a body can make. Empty when nothing does. */
export function faults(p: Piece): string[] {
  const l = notesOf(p), sung = l.filter((x) => x.step !== null), out: string[] = [], [lo, hi] = spanOf(p); if (sung.length < 5) out.push('It has fewer than five notes.');
  if (l.length > MOST.notes || p.phrases.length > MOST.phrases) out.push('It is too long to keep in mind.'); else if (lengthOf(p) > MOST.seconds) out.push('Nobody could keep one time through in mind, it lasts ' + Math.round(lengthOf(p)) + ' seconds.');
  if (hi - lo > 19) out.push('It goes from lower to higher than one voice reaches.'); if (sung.length > 4 && new Set(sung.map((x) => x.step)).size < 2) out.push('It stays on one note.');
  if (l.some((x) => (x.len / TICK) * (60 / p.pace) < 0.085)) out.push('Some notes are too short to be heard as notes.'); return out;
}
/** Give what somebody wrote or hummed the last touch a singer gives by themselves: no leap wider than an octave, whole bars at the ends of phrases, and an end that rests. The line itself stays. */
export function settle(p: Piece): Piece {
  const n = SCALES[p.scale].length, bar = p.metre * TICK; let was: number | null = null;
  const phrases = p.phrases.slice(0, MOST.phrases).map((l) => { const out = l.map((x) => { if (x.step === null) return { ...x }; let s = x.step; if (was !== null) { while (s - was > n) s -= n; while (was - s > n) s += n; } was = s; return { step: s, len: x.len }; }); const over = out.reduce((s, x) => s + x.len, 0) % bar, last = out[out.length - 1]!; if (over) last.len += bar - over; return out; });
  const sung = phrases.flat().filter((x) => x.step !== null), end = sung[sung.length - 1]; if (end) { const rest = near(p.scale, end.step!, [0, 7]); if (Math.abs(rest - end.step!) <= 1) end.step = rest; }
  let left: number = MOST.notes; return { ...p, pace: clamp(Math.round(p.pace), 40, 200), phrases: phrases.map((l) => { const x = l.slice(0, left); left -= x.length; return x; }).filter((l) => l.length) };
}
/** The closest step whose sound is one of these above the home note. */
function near(s: Scale, step: number, to: readonly number[]): number { for (let d = 0; d < 8; d++) for (const x of [step - d, step + d]) if (to.includes(((semis(s, x) % 12) + 12) % 12)) return x; return step; }

// ---------------------------------------------------------------- manners
/** How a people makes its tunes: what it draws from. Whoever makes one draws at least as much from what they have heard, and so manners wander. */
export interface Manner { scales: readonly (readonly [Scale, number])[]; metres: readonly (readonly [Piece['metre'], number])[]; pace: number; /** How far a tune reaches, in steps. */ reach: number; /** Share of leaps. */ leap: number; /** Long notes against short ones. */ long: number; /** Falls at the end rather than rests high. */ fall: number }
export const MANNERS: Record<string, Manner> = {
  human: { scales: [['bright', 3], ['dark', 3], ['open', 3], ['old', 2]], metres: [[4, 4], [3, 3], [2, 2], [6, 1]], pace: 1, reach: 8, leap: 0.2, long: 0.4, fall: 0.6 },
  elf: { scales: [['high', 4], ['still', 3], ['old', 1]], metres: [[3, 4], [6, 3], [4, 1]], pace: 0.82, reach: 10, leap: 0.32, long: 0.65, fall: 0.35 },
  dwarf: { scales: [['old', 3], ['broad', 4], ['dark', 1]], metres: [[4, 6], [2, 2]], pace: 0.92, reach: 6, leap: 0.12, long: 0.45, fall: 0.85 },
  orc: { scales: [['bare', 5], ['low', 3]], metres: [[2, 4], [4, 3], [3, 1]], pace: 1.14, reach: 6, leap: 0.26, long: 0.2, fall: 0.75 },
};
interface Way { pace: number; metres?: readonly (readonly [Piece['metre'], number])[]; form: readonly string[]; bars: number; reach: number; long: number; dark?: boolean; shape: readonly ('arch' | 'fall' | 'rise' | 'wave')[] }
/** What a tune is for gives its pace and the order in which phrases come back. A letter is a phrase, and one with a stroke is the same with another end. */
const WAYS: Record<TuneKind, Way> = {
  lullaby: { pace: 72, metres: [[3, 3], [6, 3], [4, 1]], form: ["AA'BA", "ABAB'"], bars: 2, reach: -2, long: 0.7, shape: ['fall', 'wave'] },
  work: { pace: 92, metres: [[2, 2], [4, 3]], form: ["ABA'B", "AAB'B"], bars: 2, reach: -1, long: 0.35, shape: ['fall', 'arch'] },
  dance: { pace: 126, metres: [[2, 3], [3, 2], [6, 2]], form: ["AA'BB'", "AA'BA'"], bars: 4, reach: 1, long: 0.15, shape: ['arch', 'wave', 'rise'] },
  march: { pace: 104, metres: [[4, 3], [2, 2]], form: ["AA'BA'", "ABA'C"], bars: 2, reach: 0, long: 0.3, shape: ['rise', 'arch'] },
  lament: { pace: 58, metres: [[3, 2], [4, 3]], form: ["ABA'B'", "AA'BA'"], bars: 2, reach: -1, long: 0.7, dark: true, shape: ['fall'] },
  hymn: { pace: 76, metres: [[4, 4], [3, 2]], form: ["ABCA'", "AA'BC"], bars: 2, reach: 0, long: 0.6, shape: ['arch', 'rise'] },
  song: { pace: 96, form: ["AA'BA'", "ABA'C", "AABA'"], bars: 2, reach: 0, long: 0.4, shape: ['arch', 'wave', 'fall'] },
  call: { pace: 88, metres: [[4, 1]], form: ["AA'", "ABA'"], bars: 2, reach: 0, long: 0.6, shape: ['rise', 'arch'] },
};
/** Bars as people clap them, in beats. The second number says how much of it is long notes. */
const BARS: Record<Piece['metre'], readonly (readonly [readonly number[], number])[]> = {
  2: [[[1, 1], 0.6], [[0.5, 0.5, 1], 0.4], [[1, 0.5, 0.5], 0.3], [[1.5, 0.5], 0.6], [[0.5, 0.5, 0.5, 0.5], 0], [[2], 1]],
  3: [[[1, 1, 1], 0.4], [[2, 1], 0.8], [[1.5, 0.5, 1], 0.5], [[1, 0.5, 0.5, 1], 0.2], [[1, 1, 0.5, 0.5], 0.1], [[3], 1]],
  4: [[[1, 1, 1, 1], 0.4], [[2, 1, 1], 0.7], [[1.5, 0.5, 1, 1], 0.4], [[1, 0.5, 0.5, 1, 1], 0.2], [[1, 1, 2], 0.7], [[2, 2], 1], [[0.5, 0.5, 1, 0.5, 0.5, 1], 0], [[3, 1], 0.9]],
  6: [[[2, 1, 2, 1], 0.5], [[3, 3], 1], [[1, 1, 1, 3], 0.4], [[2, 1, 3], 0.7], [[3, 2, 1], 0.7], [[1, 1, 1, 2, 1], 0.1]],
};
const BARE = new Set<Scale>(['dark', 'bare', 'old', 'low']);
/** The rhythms of a tune somebody knows, bar by bar. */
function barsOf(p: Piece): number[][] { const bar = p.metre, out: number[][] = []; for (const l of p.phrases) { let at = 0, b: number[] = []; for (const x of l) { b.push(x.len / TICK); at += x.len / TICK; if (at === bar) { if (b.length > 1) out.push(b); b = []; at = 0; } else if (at > bar) break; } } return out; }

/** Somebody finds a tune while humming or trying the holes. It leans on the manner of their people and on what they have in their ear, and has a phrase that comes back and an end that rests. */
export function find(key: string, m: Manner, kind: TuneKind, heard: readonly Piece[] = [], /** Syllables of each line, if there are words already. */ lines?: readonly number[]): Piece {
  const r = dice(key, 'find'), way = WAYS[kind], ear = heard.length ? of(r, heard) : undefined, from = <T>(own: T | undefined, else_: () => T, much: number): T => { const k = r(), e = else_(); return own !== undefined && k < much ? own : e; };
  let scale = from(ear?.scale, () => draw(r, m.scales), 0.55); if (way.dark && !BARE.has(scale)) scale = m.scales.find((x) => BARE.has(x[0]))?.[0] ?? scale;
  const metre = from(ear && (!way.metres || way.metres.some((x) => x[0] === ear.metre)) ? ear.metre : undefined, () => draw(r, (way.metres ?? m.metres).map(([k, n]) => [k, n * (m.metres.find((x) => x[0] === k)?.[1] ?? 0.4)] as const)), 0.5);
  const n = SCALES[scale].length, five = n === 5, reach = Math.max(4, Math.round((m.reach + way.reach) * (five ? 0.75 : 1))), long = (m.long + way.long) / 2, stable = five ? [0, 3, 4, 7] : [0, 3, 4, 7];
  const pace = Math.round(clamp(way.pace * (0.5 + 0.5 * m.pace) * (0.92 + 0.16 * r()) * (metre === 6 ? 1.9 : 1), 44, 200)), learnt = ear?.metre === metre ? barsOf(ear) : [];
  const bar = (): readonly number[] => (learnt.length && r() < 0.45 ? of(r, learnt) : draw(r, BARS[metre].filter((x) => x[1] < 1).map(([b, l]) => [b, Math.exp(-6 * (l - long) ** 2)] as const))), first = bar(), second = bar(), low = r() < 0.4 ? -2 : -1;
  const line = (shape: Way['shape'][number], lift: number, beats: readonly (readonly number[])[], end: number): Note[] => {
    const out: Note[] = [], all = beats.reduce((s, b) => s + b.reduce((x, y) => x + y, 0), 0), top = reach + low; let at = 0, step = NaN;
    const where = (x: number): number => (shape === 'arch' ? Math.sin(Math.PI * (0.15 + 0.8 * x)) : shape === 'fall' ? 1 - x : shape === 'rise' ? 0.2 + 0.8 * x : 0.5 + 0.45 * Math.sin(Math.PI * (0.3 + 2 * x))) * (top - 1) * 0.75 + lift;
    beats.forEach((b, i) => { let inBar = 0; b.forEach((len, k) => {
      const lastBar = i === beats.length - 1, last = lastBar && k === b.length - 1, strong = inBar === 0 || inBar === metre / 2; let s: number;
      if (last) s = end; else {
        const goal = lastBar ? end + Math.sign(step - end || 1) * (b.length - 1 - k) : where(at / all); if (Number.isNaN(step)) s = near(scale, Math.round(goal), stable);
        else { const d = goal - step, leap = r() < m.leap && !lastBar; let go = Math.abs(d) < 0.7 ? of(r, [-1, 0, 1, 1, -1]) : Math.sign(d) * (leap ? of(r, [2, 3, 4]) : Math.abs(d) > 2.5 && r() < 0.5 ? 2 : 1); const was = out.length > 1 ? step - out[out.length - 2]!.step! : 0; if (Math.abs(was) > 2) go = -Math.sign(was); s = step + go; if (strong) s = near(scale, s, stable); if (out.length > 1 && s === step && was === 0) s += d >= 0 ? 1 : -1; }
        s = clamp(s, low, top); }
      out.push({ step: s, len: Math.round(len * TICK) }); step = s; at += len; inBar += len; }); });
    // What leads into the last note comes close to it.
    const a = out[out.length - 2]; if (a && Math.abs(a.step! - end) > 2) a.step = end + Math.sign(a.step! - end); return out;
  };
  const rest = (): readonly number[] => (metre === 4 ? of(r, [[1, 1, 2], [2, 2], [1, 3]]) : metre === 3 ? of(r, [[1, 2], [3], [0.5, 0.5, 2]]) : metre === 6 ? of(r, [[1, 1, 1, 3], [2, 1, 3], [3, 3]]) : of(r, [[1, 1], [0.5, 0.5, 1], [2]]));
  const body = (own: readonly number[], n_: number): (readonly number[])[] => { const out: (readonly number[])[] = []; for (let i = 0; i < n_ - 1; i++) out.push(i % 2 ? second : own); out.push(rest()); return out; };
  const five_ = five ? 3 : 4, half = r() < 0.6 ? five_ : 1, names = [...of(r, way.form).matchAll(/([A-C])('?)/g)], made = new Map<string, Note[]>(); let turned = bar(); if (turned === first) turned = bar();
  const make = (c: string): Note[] => made.get(c) ?? (made.set(c, c === 'A' ? line(of(r, way.shape), 0, body(first, way.bars), kind === 'call' ? five_ : half) : line(c === 'B' ? of(r, way.shape) : 'fall', c === 'B' ? 2 : 1, body(c === 'B' ? turned : first, way.bars), c === 'B' ? (half === 1 ? five_ : 1) : 0)), made.get(c)!);
  let phrases = names.map(([, c, stroke], i) => { const l = make(c!).map((x) => ({ ...x })), lastOne = i === names.length - 1; if (stroke || lastOne) { const end = lastOne || i === 1 && names.length < 4 ? 0 : m.fall > r() ? 0 : five_, a = l[l.length - 2]; l[l.length - 1]!.step = end; if (a && Math.abs(a.step! - end) > 2) a.step = end + (a.step! > end ? 1 : -1); if (lastOne) { const e = l[l.length - 1]!; if (e.len < TICK && a) { a.len += e.len - TICK > -a.len ? e.len - TICK : 0; if (a.len > 0) e.len = TICK; } } } return l; });
  if (lines?.length) phrases = fit(phrases, lines);
  return { scale, metre, pace, phrases };
}
/** Bend the notes so that every line of words has room. Notes are parted where there are too few and joined where far too many. */
function fit(phrases: Note[][], lines: readonly number[]): Note[][] {
  return phrases.map((l, i) => { const want = lines[i % lines.length]!, out = l.map((x) => ({ ...x })), sung = (): number => out.filter((x) => x.step !== null).length;
    for (let g = 0; g < 24 && sung() < want; g++) { let k = -1; out.forEach((x, j) => { if (x.step !== null && x.len >= 12 && (x.len / 2) % 6 === 0 && (k < 0 || x.len > out[k]!.len || x.len === out[k]!.len && j < out.length - 1 && k === out.length - 1)) k = j; }); if (k < 0) break; const x = out[k]!; out.splice(k, 1, { step: x.step, len: x.len / 2 }, { step: x.step, len: x.len / 2 }); }
    for (let g = 0; g < 24 && sung() > want * 2 && sung() > 3; g++) { let k = 1; for (let j = 1; j < out.length; j++) if (out[j]!.len < out[k]!.len) k = j; out[k - 1]!.len += out[k]!.len; out.splice(k, 1); } return out; });
}

// ---------------------------------------------------------------- change
/** The same tune as somebody else has it in their ear. Beginnings and ends hold longest, and what is changed once is changed wherever the phrase comes back. */
export function vary(p: Piece, key: string, much = 0.12): Piece {
  const r = dice(key, 'vary'), done = new Map<string, Note[]>(), n = SCALES[p.scale].length, [lo, hi] = ((): [number, number] => { const l = notesOf(p).filter((x) => x.step !== null).map((x) => x.step!); return [Math.min(...l), Math.max(...l)]; })();
  const phrases = p.phrases.map((l) => { const was = JSON.stringify(l.slice(0, -2)), h = done.get(was); if (h) return [...h.map((x) => ({ ...x })), ...l.slice(-2).map((x) => ({ ...x }))]; const out: Note[] = [];
    for (let i = 0; i < l.length - 2; i++) { const x = { ...l[i]! }, y = l[i + 1]!, k = r(); if (x.step === null || k > much) { out.push(x); continue; } const q = r();
      if (q < 0.45 && i) { x.step = clamp(x.step + (r() < 0.5 ? 1 : -1), lo, Math.min(hi, lo + 2 * n)); out.push(x); } else if (q < 0.7 && x.len >= 24 && x.len % 24 === 0) out.push({ step: x.step, len: x.len / 2 }, { step: y.step !== null && Math.abs(y.step - x.step) === 2 ? (x.step + y.step) / 2 : clamp(x.step + (r() < 0.5 ? 1 : -1), lo, hi), len: x.len / 2 }); else if (q < 0.9 && y.step !== null && i < l.length - 3) { out.push({ step: x.step, len: x.len + y.len }); i++; } else out.push(x); }
    done.set(was, out); return [...out.map((x) => ({ ...x })), ...l.slice(-2).map((x) => ({ ...x }))]; });
  return { ...p, pace: Math.round(clamp(p.pace * (0.96 + 0.08 * r()), 44, 200)), phrases };
}
/** A tune among another people: the same line, heard in the scale they are used to. */
export function carried(p: Piece, m: Manner): Piece { if (m.scales.some((x) => x[0] === p.scale)) return p; const to = [...m.scales].sort((a, b) => Number(BARE.has(b[0]) === BARE.has(p.scale)) - Number(BARE.has(a[0]) === BARE.has(p.scale)) || b[1] - a[1])[0]![0]; return { ...p, scale: to, pace: Math.round(clamp(p.pace * (0.5 + 0.5 * m.pace), 44, 200)), phrases: p.phrases.map((l) => l.map((x) => (x.step === null ? { ...x } : { step: closest(to, semis(p.scale, x.step)), len: x.len }))) }; }
export function closest(s: Scale, semi: number): number { const n = SCALES[s].length; let best = 0, d = 99; for (let k = Math.floor(semi / 12) * n - 1; k <= Math.floor(semi / 12) * n + n + 1; k++) { const e = Math.abs(semis(s, k) - semi); if (e < d - 1e-9) { d = e; best = k; } } return best; }
/** How far two pieces are the same tune, 0 to 1: the line of steps up and down, wherever the home note lies. */
export function likeness(a: Piece, b: Piece): number {
  const line = (p: Piece): number[] => { const l = notesOf(p).filter((x) => x.step !== null).map((x) => semis(p.scale, x.step!)); return l.slice(1).map((x, i) => x - l[i]!); }, x = line(a), y = line(b); if (!x.length || !y.length) return 0;
  let row = Array.from({ length: y.length + 1 }, (_, j) => j); for (let i = 1; i <= x.length; i++) { const next = [i]; for (let j = 1; j <= y.length; j++) { const d = Math.abs(x[i - 1]! - y[j - 1]!); next.push(Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (d === 0 ? 0 : d <= 1 ? 0.35 : d <= 2 ? 0.7 : 1))); } row = next; } return clamp(1 - row[y.length]! / Math.max(x.length, y.length), 0, 1);
}
/** Whether it has a form: something that comes back, steps rather than leaps, and an end at rest. Numbers for whoever judges by eye. */
export function form(p: Piece): { steps: number; back: number; home: boolean; notes: number; seconds: number; span: number } {
  const l = notesOf(p).filter((x) => x.step !== null), d = l.slice(1).map((x, i) => Math.abs(x.step! - l[i]!.step!)), heads = p.phrases.map((x) => x.slice(0, Math.max(2, x.length - 2)).map((y) => y.step + ':' + y.len).join(' ')), [lo, hi] = spanOf(p), end = l[l.length - 1];
  return { steps: d.filter((x) => x <= 1).length / Math.max(1, d.length), back: heads.filter((x, i) => heads.indexOf(x) < i).length / Math.max(1, heads.length - 1), home: !!end && ((semis(p.scale, end.step!) % 12) + 12) % 12 === 0, notes: l.length, seconds: lengthOf(p), span: hi - lo };
}
/** Tones somebody hummed, as a height in Hz and seconds, put into the closest scale and beat. */
export function fromTones(l: readonly { hz: number; len: number }[], bar?: Piece['metre']): Piece | null {
  const on = l.filter((x) => x.hz > 60 && x.hz < 1400 && x.len > 0.07).slice(0, MOST.notes); if (on.length < 5) return null; const last = on[on.length - 1]!, at = (hz: number): number => 12 * Math.log2(hz / last.hz);
  let scale: Scale = 'bright', off = 1e9; for (const s of Object.keys(SCALES) as Scale[]) { const e = on.reduce((n, x) => n + Math.abs(at(x.hz) - semis(s, closest(s, at(x.hz)))) * x.len, 0) + (7 - SCALES[s].length) * 0.05 * on.length; if (e < off) { off = e; scale = s; } }
  let beat = 0.5, worst = 1e9; for (let b = 0.32; b < 1.05; b += 0.01) { const e = on.reduce((n, x) => { const q = x.len / b, k = [0.5, 1, 1.5, 2, 3, 4].reduce((a, c) => (Math.abs(c - q) < Math.abs(a - q) ? c : a)); return n + Math.abs(k - q) / k; }, 0) + Math.abs(Math.log2(b / 0.6)) * 0.25 * on.length ** 0.5; if (e < worst) { worst = e; beat = b; } }
  const fits = [0.5, 1, 1.5, 2, 3, 4], round = (q: number): number => fits.reduce((a, c) => (Math.abs(c - q) < Math.abs(a - q) ? c : a)); if (on.map((x) => round(x.len / beat)).sort((a, b) => a - b)[on.length >> 1]! >= 2 && beat < 0.62) beat *= 2;
  // The last note lasts as long as its breath, which says nothing. The bar is the one on whose first beat the most and the longest notes begin.
  const notes = on.map((x) => ({ step: closest(scale, at(x.hz)), len: TICK * round(x.len / beat) })), begins = notes.reduce<number[]>((l, x) => [...l, l[l.length - 1]! + x.len], [0]);
  const weight = (m: number): number => { let n = 0, all = 0; notes.forEach((x, i) => { if (begins[i]! % (m * TICK) === 0) n += Math.sqrt(x.len); }); all = Math.ceil(begins[notes.length]! / (m * TICK)); return n / all; }; const metre = bar ?? ((weight(3) > weight(4) * 1.12 ? 3 : 4) as Piece['metre']), size_ = metre * TICK;
  const phrases: Note[][] = [[]]; let n = 0, was = 0;
  notes.forEach((x, i) => { phrases[phrases.length - 1]!.push(x); n += x.len; const end = n % size_ === 0, long = x.len >= TICK * 1.5 || x.len > (notes[i + 1]?.len ?? 0) && x.len >= TICK, bars = (n - was) / size_; if (i < notes.length - 1 && end && (bars >= 2 && long || bars >= 4)) { phrases.push([]); was = n; } });
  return settle({ scale, metre, pace: Math.round(60 / beat), phrases });
}

// ---------------------------------------------------------------- words under the notes
export type Vowel = 'a' | 'e' | 'i' | 'o' | 'u' | 'y';
/** One syllable as it is sung: what it begins with, its vowel, and whether it closes. */
export interface Syllable { text: string; vowel: Vowel; on: '' | 'hum' | 'hiss' | 'stop' | 'flow'; off: '' | 'hum' | 'hiss' | 'stop' | 'flow' }
const RU: Record<string, Vowel> = { а: 'a', я: 'a', э: 'e', е: 'e', и: 'i', ы: 'y', о: 'o', ё: 'o', у: 'u', ю: 'u' }, EN: Record<string, Vowel> = { a: 'a', e: 'e', i: 'i', o: 'o', u: 'u', y: 'i', ee: 'i', ea: 'i', oo: 'u', ou: 'a', ow: 'o', ai: 'e', ay: 'e', oa: 'o', ie: 'i', au: 'o', aw: 'o', oi: 'o', oy: 'o', ue: 'u', ew: 'u', ei: 'e', ey: 'e', ui: 'u', eu: 'u', io: 'o', ia: 'a', ye: 'e' };
const sort = (s: string): Syllable['on'] => (/[mnмн]/.test(s) ? 'hum' : /[lrwjлрй]/.test(s) ? 'flow' : /[szfvhcxсзшжщхфцчв]/.test(s) ? 'hiss' : /[pbtdkgqпбтдкг]/.test(s) ? 'stop' : '');
export function syllables(text: string): Syllable[] {
  const out: Syllable[] = [];
  for (const w of text.toLowerCase().normalize('NFC').match(/[\p{L}'’]+/gu) ?? []) {
    const ru = /[а-яё]/.test(w), word = ru ? w : w.replace(/([^aeiouy])e$/, '$1').replace(/([^aeiouydt])ed$/, '$1d') || w, re = ru ? /[аяэеиыоёую]/g : /[aeiouy]{1,2}/g, l = [...word.matchAll(re)].filter((m, i, a) => ru || m[0] !== 'y' || m.index > 0 || a.length === 1);
    if (!l.length) { if (out.length) out[out.length - 1]!.off ||= sort(word); continue; } let from = 0;
    l.forEach((m, i) => { const next = l[i + 1], end = m.index + m[0].length, stop = next ? end + Math.floor((next.index - end) / 2) : word.length, on = word.slice(from, m.index), off = word.slice(end, stop); out.push({ text: word.slice(from, stop), vowel: ru ? RU[m[0]]! : EN[m[0]] ?? EN[m[0][0]!] ?? 'a', on: sort(on.slice(0, 1)) || sort(on), off: sort(off) }); from = stop; });
  } return out;
}
/** Lines of a song out of what somebody wrote or said. */
export const linesOf = (text: string): string[] => text.slice(0, MOST.words).split(/\s*[\n/]\s*|(?<=[.!?;,…])\s+/).map((x) => x.trim()).filter((x) => /\p{L}/u.test(x)).slice(0, MOST.phrases * 2);
/** What people sing where there are no words. */
const EMPTY: Record<string, readonly string[]> = { human: ['la', 'la', 'na', 'la'], elf: ['a', 'li', 'e', 'lo'], dwarf: ['ho', 'dom', 'ho', 'rom'], orc: ['ha', 'gu', 'ha', 'ro'] };

/** One sound of a performance: when it begins and how long it lasts in seconds, how high above the home note in semitones, and what is sung on it. */
export interface Sounding { t: number; d: number; semi: number; loud: number; vowel: Vowel; on: Syllable['on']; off: Syllable['off']; /** A new breath before it, and the last before the next one. */ begin: boolean; end: boolean; /** It goes on from the one before without a new syllable. */ held: boolean; word?: string; phrase: number }
export type PartName = 'tune' | 'under' | 'over' | 'beat' | 'drone';
/** What one voice of a piece does in one time through. With several verses the words go on where they stopped. */
export function sounding(p: Piece, part: PartName = 'tune', o: { verse?: number; folk?: string; hum?: boolean } = {}): Sounding[] {
  const beat = 60 / p.pace, out: Sounding[] = [], words = p.words?.length ? p.words : undefined, empty = (EMPTY[o.folk ?? 'human'] ?? EMPTY.human!).map((x) => syllables(x)[0]!), one = (loud: number): Pick<Sounding, 'vowel' | 'on' | 'off' | 'held' | 'loud'> => ({ vowel: 'a', on: '', off: '', held: false, loud }); let at = 0;
  p.phrases.forEach((l, pi) => {
    const start = at, sung = l.filter((x) => x.step !== null), len = l.reduce((n, x) => n + x.len, 0);
    if (part === 'beat') { for (let b = 0; b < len / TICK; b++) { const k = b % p.metre, main = k === 0, half = p.metre >= 4 && k === p.metre / 2; out.push({ t: (start / TICK + b) * beat, d: beat * 0.9, semi: main ? 0 : 5, loud: main ? 1 : half ? 0.7 : 0.42, begin: b === 0, end: false, phrase: pi, vowel: 'a', on: '', off: '', held: false }); if (!main && !half && p.metre <= 3 && k === p.metre - 1 && p.pace > 88) out.push({ t: (start / TICK + b + 0.5) * beat, d: beat * 0.4, semi: 5, loud: 0.3, begin: false, end: false, phrase: pi, vowel: 'a', on: '', off: '', held: false }); } at += len; return; }
    if (part === 'drone' || part === 'under') { const bar = p.metre * TICK; for (let b = 0; b < len; b += bar) { let root = 0; if (part === 'under') { let x = 0; const w = new Map<number, number>(); for (const q of l) { if (q.step !== null && x < b + bar && x + q.len > b) { const s = ((semis(p.scale, q.step) % 12) + 12) % 12; w.set(s, (w.get(s) ?? 0) + (x === b ? 2 : 1) * Math.min(q.len, bar)); } x += q.len; } root = b + bar >= len && pi === p.phrases.length - 1 ? 0 : under(p.scale, w); } out.push({ ...one(0.6), t: ((start + b) / TICK) * beat, d: (Math.min(bar, len - b) / TICK) * beat, semi: root > 7 ? root - 12 : root, begin: b === 0, end: b + bar >= len, vowel: 'o', phrase: pi }); } at += len; return; }
    // Verses take the lines of words one after another, one line to a phrase.
    const verse = words ? words[((o.verse ?? 0) * p.phrases.length + pi) % words.length]! : undefined, syl = verse && !o.hum ? syllables(verse) : undefined, n = sung.length, laid: { note: number; syl: Syllable; k: number; of: number }[] = [];
    if (syl?.length) { if (syl.length <= n) { for (let i = 0; i < n; i++) { /* The first notes take one syllable each, and what is left over is held on the last strong one. */ const j = Math.min(syl.length - 1, syl.length === n ? i : Math.floor((i * syl.length) / n)); laid.push({ note: i, syl: syl[j]!, k: 0, of: 1 }); } } else { const each = Array.from({ length: n }, () => 1); for (let left = syl.length - n; left > 0; left--) { let k = 0; sung.forEach((x, i) => { if (x.len / each[i]! > sung[k]!.len / each[k]!) k = i; }); each[k]!++; } let j = 0; each.forEach((c, i) => { for (let k = 0; k < c; k++) laid.push({ note: i, syl: syl[j++]!, k, of: c }); }); } }
    else sung.forEach((_, i) => laid.push({ note: i, syl: empty[i % empty.length]!, k: 0, of: 1 }));
    const starts: number[] = []; let x = at; for (const q of l) { if (q.step !== null) starts.push(x); x += q.len; }
    laid.forEach((q, i) => { const note = sung[q.note]!, t = starts[q.note]! + (note.len * q.k) / q.of, inBar = (t - start) % (p.metre * TICK), before = laid[i - 1], held = !!syl?.length && !!before && before.syl === q.syl, step = part === 'over' ? third(p.scale, note.step!, i === laid.length - 1) : semis(p.scale, note.step!); out.push({ t: (t / TICK) * beat, d: (note.len / q.of / TICK) * beat, semi: step, loud: inBar === 0 ? 1 : 0.86, vowel: q.syl.vowel, on: held ? '' : q.syl.on, off: laid[i + 1]?.syl === q.syl && !!syl?.length ? '' : q.syl.off, begin: i === 0, end: i === laid.length - 1, held, ...(syl?.length && !held ? { word: q.syl.text } : {}), phrase: pi }); });
    at += len;
  }); return out;
}
/** The note below that carries what is sung in a bar: home, the fourth or the fifth, or what the scale has in their place. */
function under(s: Scale, w: ReadonlyMap<number, number>): number { let best = 0, top = -1; for (const root of [0, 5, 7, ...(BARE.has(s) ? [10, 3] : [9])]) { if (!(SCALES[s] as readonly number[]).includes(root)) continue; const third_ = [3, 4].find((k) => (SCALES[s] as readonly number[]).includes((root + k) % 12)) ?? 4; let n = root === 0 ? 0.6 : 0; for (const [k, v] of w) { const d = (((k - root) % 12) + 12) % 12; n += d === 0 ? v : d === 7 ? v * 0.8 : d === third_ ? v * 0.9 : -v * 0.5; } if (n > top) { top = n; best = root; } } return best; }
/** A second voice two steps above, and at the end on the fifth, so that both rest. */
function third(s: Scale, step: number, last: boolean): number { const own = semis(s, step), n = SCALES[s].length; if (last && ((own % 12) + 12) % 12 === 0) return own + 7; for (const d of n === 5 ? [2, 1] : [2]) { const x = semis(s, step + d) - own; if (x === 3 || x === 4 || x === 5) return own + x; } return own; }

// ---------------------------------------------------------------- who can sing or play it
export const INSTRUMENTS = ['flute', 'drum', 'lute', 'harp', 'horn', 'bell', 'fiddle'] as const;
export type InstrumentKind = (typeof INSTRUMENTS)[number];
/** What a made thing sounds like, out of its true size and matter. */
export interface Tone { kind: InstrumentKind; /** Its lowest note in Hz. */ low: number; /** Semitones from there up that it reaches. */ reach: number; /** Notes it can give, above the lowest. Without this every one. */ only?: number[]; /** 0 dull to 1 bright. */ bright: number; /** Seconds until a struck or plucked note has faded to a thousandth. */ ring: number; loud: number }
/** How fast sound runs through the matter in metres a second, how much it swallows, and how heavy it is by the cubic metre. */
const MATTER: Record<string, readonly [run: number, dull: number, heavy: number]> = { pine: [4800, 0.5, 520], oak: [4200, 0.45, 720], birch: [4700, 0.42, 640], driftwood: [3900, 0.6, 480], bone: [3400, 0.3, 1800], horn: [2500, 0.45, 1300], clay: [3000, 0.35, 1900], fired_clay: [3400, 0.3, 2000], stone: [3600, 0.25, 2600], iron: [5100, 0.05, 7800], bronze: [3500, 0.04, 8700], copper: [3600, 0.07, 8900], silver: [2700, 0.05, 10400], gold: [2100, 0.1, 19300], glass: [5300, 0.06, 2500], hide: [1500, 0.7, 900] };
const matter = (m: string | undefined): readonly [number, number, number] => MATTER[m ?? 'pine'] ?? (/iron|steel/.test(m ?? '') ? MATTER.iron! : /bronze|copper|brass|metal/.test(m ?? '') ? MATTER.bronze! : /clay|brick/.test(m ?? '') ? MATTER.fired_clay! : /stone|granite|slate/.test(m ?? '') ? MATTER.stone! : MATTER.pine!);
/** length is the longest side and width the next one, in metres. strings counts them. */
export function toneOf(kind: InstrumentKind, o: { length: number; width: number; material?: string; mass?: number; strings?: number; /** How well it was made, 0 to 1. */ made?: number }): Tone {
  const [run, dull] = matter(o.material), L = clamp(o.length, 0.05, 3), W = clamp(o.width, 0.008, 2), made = o.made ?? 0.6, bright = clamp(1 - dull + (made - 0.6) * 0.3, 0.1, 1);
  switch (kind) {
    // A pipe open at both ends: half a wave fits into it, and a little more than its length.
    case 'flute': return { kind, low: 343 / (2 * (L + 0.6 * W)), reach: 19 + Math.round(made * 5), bright: bright * 0.6, ring: 0.1, loud: 0.8 };
    // A horn gives only the notes that lie in its length, each a whole number of times its deepest.
    case 'horn': return { kind, low: 343 / (2 * (L * 1.55 + 0.3 * W)), reach: 36, only: [2, 3, 4, 5, 6, 8].map((n) => Math.round(12 * Math.log2(n))), bright: bright * 0.75, ring: 0.2, loud: 1 };
    // A skin over a hoop: the wider, the deeper.
    case 'drum': return { kind, low: clamp(0.766 * 38 / W, 45, 260), reach: 0, only: [0], bright: 0.35 * bright, ring: 0.35 + 0.5 * W, loud: 1 };
    case 'bell': { const w = Math.max(L, W); return { kind, low: clamp((run * 0.115 * 0.32) / w, 110, 1500), reach: 0, only: [0], bright: 1 - dull, ring: clamp((1 - dull) ** 2 * 14 * w ** 0.5, 0.5, 9), loud: 1 }; }
    // Strings of gut: about 210 metres a second when they are well drawn, slower the thicker they are.
    case 'lute': { const s = clamp(o.strings ?? 4, 1, 8), string = L * 0.62; return { kind, low: 175 / (2 * string), reach: 5 * (s - 1) + 9, bright: 0.35 + 0.35 * bright, ring: 1.6 + 1.6 * made, loud: 0.75 }; }
    case 'harp': { const s = clamp(o.strings ?? 12, 5, 22); return { kind, low: 235 / (2 * L * 0.85), reach: Math.round(((s - 1) * 12) / 7), bright: 0.4 + 0.3 * bright, ring: 2.4 + 2 * made, loud: 0.75 }; }
    case 'fiddle': return { kind, low: 170 / (2 * L * 0.55), reach: 7 * ((o.strings ?? 3) - 1) + 12, bright: 0.45 + 0.3 * bright, ring: 0.2, loud: 0.8 };
  }
}
/** The lowest and highest note of a sung voice in Hz, from the height at which somebody speaks. Practice widens it upwards. */
export const voiceReach = (pitch: number, skill = 0.3): [number, number] => [pitch * 0.84, pitch * (1.75 + 0.55 * clamp(skill, 0, 1))];
/** The home note in Hz at which a piece fits between a lowest and a highest note, or undefined where it does not. */
export function homeFor(p: Piece, low: number, high: number): number | undefined { const [a, b] = spanOf(p), lo = low * 2 ** (-a / 12), hi = high * 2 ** (-b / 12); return lo <= hi * 1.012 ? Math.sqrt(lo * Math.max(lo, hi)) : undefined; }
/** Octaves up or down that bring a piece with this home note into a reach, or undefined. */
export function octaveFor(p: Piece, home: number, low: number, high: number): number | undefined { const [a, b] = spanOf(p); let best: number | undefined; for (const o of [0, -1, 1, -2, 2]) { const x = home * 2 ** o; if (x * 2 ** (a / 12) >= low * 0.985 && x * 2 ** (b / 12) <= high * 1.015) { best = o; break; } } return best; }
/** Where the piece lies on this thing. A horn or a single bell can only play what is made of its own notes. */
export function homeOn(p: Piece, t: Tone): number | undefined {
  if (t.kind === 'drum' || t.kind === 'bell') return t.low; if (!t.only) return homeFor(p, t.low, t.low * 2 ** (t.reach / 12));
  const l = new Set(notesOf(p).filter((x) => x.step !== null).map((x) => semis(p.scale, x.step!))); for (const root of [24, 12, 19, 0]) if ([...l].every((s) => t.only!.includes(root + s))) return t.low * 2 ** (root / 12); return undefined;
}
/** A piece brought onto the few notes of a horn: each note goes to the closest one it has. */
export function forHorn(p: Piece): Piece { const own = [0, 4, 7, 12, 16, 19]; const at = notesOf(p).filter((x) => x.step !== null).map((x) => semis(p.scale, x.step!)), lift = Math.min(...at) < -2 ? 12 : 0; return { ...p, scale: 'bright', phrases: p.phrases.map((l) => l.map((x) => (x.step === null ? { ...x } : { step: closest('bright', own.reduce((a, c) => (Math.abs(c - semis(p.scale, x.step!) - lift) < Math.abs(a - semis(p.scale, x.step!) - lift) ? c : a))), len: x.len }))) }; }

/** One body's share in a piece that sounds now. It is part of what the page is told about a person or a thing. */
export interface Heard { /** The piece, asked for once at /api/music/ID and never changed. */ tune: string; /** World time at which the first note of the first verse sounds, and how often it comes round. */ t: number; times: number; /** The home note in Hz as this body sings or plays it. */ home: number; part: PartName; via?: Tone; /** 0 to 1: how true in height and time. */ skill: number; soft?: boolean; /** Without words. */ hum?: boolean; folk?: string; /** Height of the speaking voice in Hz. */ pitch?: number; /** How many sound together, so that many do not become loud. */ of?: number }

// ---------------------------------------------------------------- what the page is told
interface Named { id: string; name: string }
export interface TuneLine { id: string; kind: TuneKind; name?: string; by?: Named; about?: Named; t: number; site: string; folk: string; how: string; from?: string; root: string; sung: number; lastT: number; knows: number; scale: Scale; metre: number; pace: number; seconds: number; words?: string[]; notes: string; written?: true; lostT?: number; known?: true }
export interface TuneWho { person: Named; how: string; from?: Named; n: number; t: number }
export interface MusicView { tunes: TuneLine[]; singers: { person: Named; knows: number; made: number }[] }
export interface OwnTunes { on: boolean; /** The instrument in hand. */ holds?: string; tunes: TuneLine[] }
