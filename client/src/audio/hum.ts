// Out of somebody humming come the heights and lengths of what they hummed. Everything is reckoned on this page, and the sound itself goes nowhere.
export interface Hummed { hz: number; len: number }
const HOP = 0.016, FRAME = 0.056, LOW = 72, HIGH = 950;

/** Height at one place by laying the sound over itself, and how sure it is, 0 to 1. */
function height(d: Float32Array, from: number, n: number, rate: number): [hz: number, sure: number] {
  const least = Math.floor(rate / HIGH), most = Math.min(n - 8, Math.ceil(rate / LOW)), k = new Float32Array(most + 2);
  for (let lag = least - 1; lag <= most + 1; lag++) { let a = 0, b = 0; for (let i = 0; i < n; i++) { const x = d[from + i] ?? 0, y = d[from + i + lag] ?? 0; a += x * y; b += x * x + y * y; } k[lag] = b > 0 ? (2 * a) / b : 0; }
  let top = 0; for (let lag = least; lag <= most; lag++) if (k[lag]! > k[lag - 1]! && k[lag]! >= k[lag + 1]!) top = Math.max(top, k[lag]!);
  // The first peak that is nearly as high as the highest is the true length of the wave, the later ones are its double and treble.
  for (let lag = least; lag <= most; lag++) if (k[lag]! > k[lag - 1]! && k[lag]! >= k[lag + 1]! && k[lag]! > top * 0.93) { const a = k[lag - 1]!, b = k[lag]!, c = k[lag + 1]!, off = (a - c) / (2 * (a - 2 * b + c) || 1); return [rate / (lag + off), b]; }
  return [0, 0];
}
export function hummed(sound: Float32Array, given: number): Hummed[] {
  // Eight thousand a second are plenty for a voice, and the mean of neighbours takes away what lies above.
  const k = Math.max(1, Math.round(given / 8000)), rate = given / k, d = k === 1 ? sound : Float32Array.from({ length: Math.floor(sound.length / k) }, (_, i) => { let s = 0; for (let j = 0; j < k; j++) s += sound[i * k + j]!; return s / k; });
  const hop = Math.round(HOP * rate), n = Math.round(FRAME * rate), count = Math.floor((d.length - n) / hop), loud: number[] = [], at: number[] = [];
  for (let i = 0; i < count; i++) { let s = 0; for (let j = 0; j < n; j++) s += (d[i * hop + j] ?? 0) ** 2; loud.push(Math.sqrt(s / n)); }
  const full = [...loud].sort((a, b) => a - b)[Math.floor(loud.length * 0.9)] ?? 0; if (full < 0.002) return [];
  for (let i = 0; i < count; i++) { if (loud[i]! < full * 0.14) { at.push(NaN); continue; } const [hz, sure] = height(d, i * hop, n, rate); at.push(sure > 0.72 ? 12 * Math.log2(hz / 55) : NaN); }
  const calm = at.map((_, i) => { const l = at.slice(Math.max(0, i - 2), i + 3).filter((x) => !Number.isNaN(x)).sort((a, b) => a - b); return l.length > 2 && !Number.isNaN(at[i]!) ? l[l.length >> 1]! : NaN; });
  const notes: { from: number; to: number; l: number[] }[] = []; let now: { from: number; to: number; l: number[] } | undefined, away: number[] = [];
  const middle = (l: readonly number[]): number => [...l].sort((a, b) => a - b)[l.length >> 1]!, close = (): void => { if (now && now.to - now.from >= 4) notes.push(now); now = undefined; away = []; };
  for (let i = 0; i < count; i++) {
    const x = calm[i]!; if (Number.isNaN(x)) { if (now && i - now.to > 2) close(); continue; }
    if (!now) { now = { from: i, to: i, l: [x] }; continue; }
    // The same height again begins anew where the voice sank and rose: a new syllable.
    const dip = loud[i]! > 1.5 * Math.min(...loud.slice(Math.max(now.from, i - 6), i + 1)) && i - now.from > 9 && Math.min(...loud.slice(Math.max(now.from, i - 6), i)) < 0.62 * Math.max(...loud.slice(Math.max(now.from, i - 14), i));
    if (Math.abs(x - middle(now.l.slice(-24))) > 0.7) { away.push(i); if (away.length >= 4) { const f = away[0]!; now.to = f; close(); now = { from: f, to: i, l: calm.slice(f, i + 1).filter((y) => !Number.isNaN(y)) }; } continue; }
    away = []; if (dip) { now.to = i; close(); now = { from: i, to: i, l: [x] }; continue; } now.l.push(x); now.to = i;
  } close();
  // A note lasts until the next one begins, unless there was a real breath between them.
  return notes.map((x, i) => { const own = (x.to - x.from + 2) * HOP, next = notes[i + 1] ? (notes[i + 1]!.from - x.from) * HOP : own; return { hz: 55 * 2 ** (middle(x.l) / 12), len: next - own < 0.45 ? next : own }; });
}
/** A finished recording as the microphone hands it over: sixteen bit, one channel. */
export async function fromRecording(wav: Blob): Promise<Hummed[]> { const v = new DataView(await wav.arrayBuffer()), rate = v.getUint32(24, true), d = new Float32Array((v.byteLength - 44) >> 1); for (let i = 0; i < d.length; i++) d[i] = v.getInt16(44 + i * 2, true) / 32768; return hummed(d, rate); }
