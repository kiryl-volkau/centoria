// How a voice or a made instrument sounds, reckoned as plain numbers without the browser, so that what is measured outside is exactly what is heard inside.
// Quiet and round: nothing steady above two and a half thousand hertz comes near the note itself, and nothing begins harder than a finger on a string.
import type { Sounding, Tone, Vowel } from '../../../shared/music.ts';
import { dice } from '../../../shared/music.ts';

export const RATE = 24000;
/** Loudness of one who sings or plays, as the mean over the time it sounds, and the highest peak. */
export const LEVEL = { mean: 10 ** (-27 / 20), peak: 10 ** (-13.6 / 20) } as const;
export interface Voice { /** Home note in Hz. */ home: number; skill: number; /** Anything that stays the same for one performance of one person. */ key: string; via?: Tone; pitch?: number; soft?: boolean; of?: number }
export interface Take { /** Seconds after the beginning of the piece. */ t: number; data: Float32Array<ArrayBuffer> }

const TABLE = 4096, SINE = Float32Array.from({ length: TABLE + 1 }, (_, i) => Math.sin((2 * Math.PI * i) / TABLE));
const sine = (turns: number): number => { const x = (turns - Math.floor(turns)) * TABLE, i = x | 0; return SINE[i]! + (SINE[i + 1]! - SINE[i]!) * (x - i); };
const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
/** The room of the mouth for each vowel: three heights in Hz and how strongly each is heard. */
const MOUTH: Record<Vowel, readonly [number, number, number, number, number]> = { a: [720, 1150, 2500, 0.55, 0.15], e: [480, 1750, 2450, 0.3, 0.16], i: [310, 2050, 2700, 0.16, 0.12], o: [480, 860, 2400, 0.5, 0.09], u: [330, 760, 2250, 0.3, 0.07], y: [340, 1400, 2300, 0.22, 0.1] };
const bump = (f: number, at: number, wide: number): number => 1 / (1 + ((f - at) / wide) ** 2);
const mouth = (v: Vowel, f: number, throat: number, f0: number): number => { const m = MOUTH[v], a = Math.max(m[0] * throat, f0 * 1.02); return bump(f, a, 110 * throat) + m[3] * bump(f, m[1] * throat, 130 * throat) + m[4] * bump(f, m[2] * throat, 200 * throat) + 0.05; };
/** Weight of high overtones. It falls away gently from two thousand hertz on. */
const soften = (f: number): number => 1 / (1 + (f / 2600) ** 4);

/** One phrase, or whatever part of a piece is asked for, as finished sound. */
export function take(l: readonly Sounding[], v: Voice): Take {
  const from = l[0]!.t, last = l[l.length - 1]!, kind = v.via?.kind, plucked = kind === 'lute' || kind === 'harp', struck = kind === 'drum' || kind === 'bell';
  const tail = plucked ? Math.min(2.2, v.via!.ring * 0.7) : struck ? Math.min(3.5, v.via!.ring) : 0.25, data = new Float32Array(Math.ceil((last.t + last.d - from + tail + 0.08) * RATE)), rnd = dice(v.key, from.toFixed(2)), wrong = 1 - clamp(v.skill, 0, 1);
  // Whoever is new to it misses the height by up to a third of a half tone and comes a little early or late.
  const off = l.map((_, i) => (i ? (rnd() - 0.5) * 0.09 * wrong ** 1.5 : 0)), miss = l.map(() => (rnd() + rnd() - 1) * (0.05 + 0.42 * wrong ** 1.6));
  if (plucked || struck) hit(l, v, data, from, off, miss, rnd); else blown(l, v, data, from, off, miss, rnd);
  // The same loudness for everybody, less for each of many, and no edge at either end.
  let sum = 0, n = 0, peak = 0, mean = 0; for (const x of data) mean += x; mean /= data.length || 1; for (let i = 0; i < data.length; i++) { const x = (data[i]! -= mean), a = Math.abs(x); peak = Math.max(peak, a); if (a > 1e-4) { sum += x * x; n++; } }
  const strong = l.reduce((a, x) => a + x.loud, 0) / l.length, g = Math.min((LEVEL.mean * (v.soft ? 0.6 : 1) * (0.8 + 0.2 * strong)) / Math.sqrt(sum / (n || 1) || 1), LEVEL.peak / (peak || 1)) * Math.min(1, 1.4 / Math.sqrt(Math.max(1, v.of ?? 1)));
  const fade = Math.round(0.03 * RATE), ease = Math.round(0.003 * RATE); for (let i = 0; i < data.length; i++) data[i] = data[i]! * g * Math.min(1, i / ease, (data.length - 1 - i) / fade); return { t: from, data };
}

/** Voices, flutes, horns and fiddles: one line of sound that goes from note to note. */
function blown(l: readonly Sounding[], v: Voice, out: Float32Array, from: number, off: number[], miss: number[], rnd: () => number): void {
  const kind = v.via?.kind, sung = !kind, STEP = 96, throat = !v.pitch ? 1.06 : v.pitch > 290 ? 1.26 : v.pitch > 215 ? 1.16 : v.pitch > 165 ? 1.1 : v.pitch < 115 ? 0.95 : 1, bright = v.via?.bright ?? 0.5, wide = sung ? 0.24 : kind === 'fiddle' ? 0.16 : kind === 'flute' ? 0.07 : 0.03;
  const at = l.map((x, i) => x.t - from + off[i]!), end = (i: number): number => (l[i + 1] && !l[i]!.end ? at[i + 1]! : at[i]! + l[i]!.d), rate = 4.9 + rnd() * 0.8, blur = rnd() * 7; let phase = 0, f = 0, i = 0, noise = 0, noise2 = 0, seedN = Math.floor(rnd() * 1e9) | 1, was: Float32Array | undefined, level = 0;
  const HARM = 40, now = new Float32Array(HARM); const hiss = (): number => { seedN = Math.imul(seedN, 1664525) + 1013904223; return seedN / 2147483648; };
  for (let s = 0; s < out.length; s += STEP) {
    const t = s / RATE; while (i < l.length - 1 && t >= at[i + 1]!) i++; const x = l[i]!, since = t - at[i]!, left = end(i) - t, goal = v.home * 2 ** ((x.semi + miss[i]!) / 12), first = f === 0;
    // From one note to the next the line slides quickly, and a long note begins to swing after a moment.
    f = first || since < 0 ? goal * (sung ? 0.985 : 1) : f + (goal - f) * (1 - Math.exp(-STEP / RATE / (sung ? 0.028 : kind === 'fiddle' ? 0.02 : 0.008)));
    const swing = wide * (0.35 + 0.65 * v.skill) * clamp((since - 0.22) / 0.4, 0, 1), f0 = f * 2 ** ((swing * sine(t * rate) + 0.05 * sine(t * 0.7 + blur)) / 12);
    // Strength: a breath at the beginning, a swell on long notes, less towards the end of a phrase, and a dip for whatever closes the mouth.
    const rise = x.begin ? (sung ? 0.07 : kind === 'horn' ? 0.06 : 0.05) : 0.03, open = clamp(since / rise, 0, 1), shut = x.end ? clamp((left + 0.12) / 0.22, 0, 1) : 1; let g = x.loud * (0.82 + 0.18 * Math.sin(Math.PI * clamp(since / x.d, 0, 1))) * shut, nasal = 0, spit = 0; if (x.begin) g *= open * open * (3 - 2 * open); if (left < -0.15) g = 0;
    if (sung && !x.held) { if (x.on === 'hum') { nasal = clamp(1 - since / 0.085, 0, 1); g *= 1 - 0.45 * nasal; } else if (x.on === 'flow') g *= 1 - 0.4 * clamp(1 - since / 0.07, 0, 1); else if (x.on === 'stop') g *= 0.12 + 0.88 * clamp(since / 0.045, 0, 1); else if (x.on === 'hiss') { const c = clamp(1 - since / 0.08, 0, 1); g *= 1 - 0.8 * c; spit = c * 0.035; } if (!x.begin && x.on !== '' && x.on !== 'hum' && left > 0) g *= 1; }
    if (sung && x.off && left < 0.06 && !x.end) { if (x.off === 'hum') nasal = Math.max(nasal, 1 - left / 0.06); g *= 0.45 + 0.55 * clamp(left / 0.05, 0, 1); } if (!sung && !x.begin) g *= kind === 'horn' ? 0.55 + 0.45 * open : 0.72 + 0.28 * open;
    const next = l[i + 1], turn = next && !x.end && left < 0.06 ? 0.5 * (1 - left / 0.06) : 0, before = l[i - 1], back = before && !x.begin && since < 0.06 ? 0.5 * (1 - since / 0.06) : 0; let power = 0;
    for (let h = 0; h < HARM; h++) { const y = f0 * (h + 1); let a = 0; if (y < 5200) {
      if (sung) { let m = mouth(x.vowel, y, throat, f0); if (turn > 0) m += (mouth(next!.vowel, y, throat, f0) - m) * turn; else if (back > 0) m += (mouth(before!.vowel, y, throat, f0) - m) * back; if (nasal > 0) m += (bump(y, 260 * throat, 120) * 0.9 - m) * nasal; a = (m / (h + 1) ** (v.soft ? 0.8 : 0.5)) * soften(y); }
      else if (kind === 'flute') a = h === 0 ? 1 : h === 1 ? 0.16 + 0.12 * bright : h === 2 ? 0.07 * (0.5 + bright) : h === 3 ? 0.02 : 0;
      else if (kind === 'horn') a = (bump(y, 420, 420) + 0.12) * (h + 1) ** -(1.25 - 0.5 * bright * g) * soften(y * 1.15);
      else a = ((0.35 + bump(y, 290, 90) + 0.9 * bump(y, 480, 130) + 0.55 * bump(y, 1050, 280)) / (h + 1)) * soften(y * (1.25 - 0.3 * bright)); }
      now[h] = a; power += a * a; }
    const k = g / Math.sqrt(power || 1); for (let h = 0; h < HARM; h++) now[h]! *= k; const prev = was ?? new Float32Array(HARM), stop = Math.min(STEP, out.length - s), air = (kind === 'flute' ? 0.05 : kind === 'fiddle' ? 0.018 : sung ? 0.007 : 0.004) * g, airWas = level; level = air;
    for (let j = 0; j < stop; j++) { const w = j / STEP; phase += f0 / RATE; let y = 0; for (let h = 0; h < HARM; h++) { const a = prev[h]! + (now[h]! - prev[h]!) * w; if (a > 2e-5) y += a * sine(phase * (h + 1)); } const r = hiss(); noise += (r - noise) * 0.22; noise2 += (noise - noise2) * 0.1; y += (noise - noise2) * 2.2 * (airWas + (air - airWas) * w) + spit * x.loud * (r - noise) * 0.5 * Math.min(1, w + (since > 0.004 ? 1 : 0)); out[s + j] = y; }
    was = Float32Array.from(now);
  }
}

/** Strings, skins and bells: each stroke rings by itself and fades. */
function hit(l: readonly Sounding[], v: Voice, out: Float32Array, from: number, off: number[], miss: number[], rnd: () => number): void {
  const T = v.via!, kind = T.kind;
  l.forEach((x, i) => {
    const s0 = Math.max(0, Math.round((x.t - from + off[i]!) * RATE)), f = v.home * 2 ** ((kind === 'drum' || kind === 'bell' ? 0 : x.semi + miss[i]! * 0.35) / 12), loud = x.loud * (0.9 + 0.2 * rnd()); const parts: [ratio: number, amp: number, ring: number][] = [];
    if (kind === 'lute' || kind === 'harp') { const pick = kind === 'harp' ? 0.42 : 0.27 + 0.05 * rnd(), ring = T.ring * clamp((220 / f) ** 0.35, 0.45, 1.5); for (let h = 1; h <= 14 && f * h < 5000; h++) parts.push([h * Math.sqrt(1 + 0.00008 * h * h), (Math.abs(Math.sin(Math.PI * h * pick)) / h ** (1.5 - 0.45 * T.bright)) * soften(f * h), ring / (1 + (0.5 - 0.25 * T.bright) * (h - 1))]); }
    else if (kind === 'bell') for (const [r, a, q] of [[0.5, 0.35, 1], [1, 1, 0.75], [1.19, 0.4, 0.55], [1.5, 0.22, 0.4], [2, 0.3, 0.32], [2.52, 0.09, 0.2], [3.01, 0.05, 0.14]] as const) parts.push([r, a * soften(f * r) * (0.5 + 0.5 * T.bright), T.ring * q]);
    else { const rim = x.semi > 0; for (const [r, a, q] of rim ? [[1.6, 0.6, 0.4], [2.3, 0.5, 0.3], [3.2, 0.25, 0.2], [4.1, 0.1, 0.15]] as const : [[1, 1, 1], [1.59, 0.45, 0.55], [2.14, 0.2, 0.4], [2.65, 0.1, 0.3]] as const) parts.push([r, a, T.ring * q]); }
    const start = (kind === 'drum' ? 0.004 : kind === 'bell' ? 0.005 : 0.0035) * RATE, stopT = kind === 'lute' ? x.d + 0.5 : 99;
    for (const [r, a, ring] of parts) { const w = (2 * Math.PI * f * r) / RATE, fall = Math.exp(-6.9 / (ring * RATE)), long = Math.min(out.length - s0, Math.round(ring * RATE), Math.round(stopT * RATE)), c = 2 * Math.cos(w); let y1 = 0, y2 = -Math.sin(w), e = a * loud; const bend = kind === 'drum' ? 0.12 : 0;
      // A skin gives way under the hand, so it begins a little higher.
      if (bend) { let p = 0; for (let j = 0; j < long; j++) { p += (f * r * (1 + bend * Math.exp(-j / (0.03 * RATE)))) / RATE; e *= fall; out[s0 + j]! += sine(p) * e * Math.min(1, j / start); } } else for (let j = 0; j < long; j++) { const y = c * y1 - y2; y2 = y1; y1 = y; e *= fall; out[s0 + j]! += y * e * Math.min(1, j / start) * Math.min(1, (long - j) / 480); } }
    // The touch itself: a dull breath of the finger or the hand.
    let n = 0, m = 0; const touch = kind === 'drum' ? 0.5 : kind === 'bell' ? 0.02 : 0.06, len = Math.round((kind === 'drum' ? 0.03 : 0.012) * RATE); for (let j = 0; j < len && s0 + j < out.length; j++) { n += (rnd() * 2 - 1 - n) * 0.18; m += (n - m) * 0.25; out[s0 + j]! += m * touch * loud * Math.sin((Math.PI * j) / len); }
  });
}
