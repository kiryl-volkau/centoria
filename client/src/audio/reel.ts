const FROM = 24_000;

/** Turns PCM16 at 24 kHz, cut anywhere, into samples of the wanted rate without a seam between the pieces. */
export class Reel {
  private step: number;
  /** Samples still needed as neighbours, and where the next one is read between them. */
  private kept = new Float32Array(1);
  private at = 1;
  private odd: number | null = null;
  constructor(rate: number) { this.step = FROM / rate; }

  feed(b: Uint8Array): Float32Array<ArrayBuffer> {
    const lead = this.odd === null ? 0 : 1, n = (b.length + lead) >> 1, d = new Float32Array(this.kept.length + n), byte = (i: number): number => (lead ? (i ? b[i - 1] : (this.odd as number)) : b[i]);
    d.set(this.kept);
    for (let i = 0; i < n; i++) d[this.kept.length + i] = (((byte(i * 2) | (byte(i * 2 + 1) << 8)) << 16) >> 16) / 32_768;
    this.odd = (b.length + lead) % 2 ? byte(b.length + lead - 1) : null;
    return this.read(d);
  }
  end(): Float32Array<ArrayBuffer> { const d = new Float32Array(this.kept.length + 2); d.set(this.kept); return this.read(d); }

  private read(d: Float32Array): Float32Array<ArrayBuffer> {
    const n = Math.max(0, Math.ceil((d.length - 2 - this.at) / this.step)), out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = this.at + i * this.step, k = Math.floor(x), f = x - k, a = d[k - 1], b = d[k], c = d[k + 1], e = d[k + 2];
      out[i] = b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - e + f * (3 * (b - c) + e - a)));
    }
    const next = this.at + n * this.step, from = Math.max(0, Math.min(d.length, Math.floor(next) - 1));
    this.kept = d.slice(from);
    this.at = next - from;
    return out;
  }
}
