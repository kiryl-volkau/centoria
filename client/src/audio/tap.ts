// Runs on the audio thread. Hands on the microphone and, in the same pieces, what the page plays meanwhile: mono PCM16 at 24 kHz, 40 ms at a time.
declare const sampleRate: number;
declare function registerProcessor(name: string, kind: new () => AudioWorkletProcessor): void;
declare class AudioWorkletProcessor { readonly port: MessagePort; }

const RATE = 24_000, FRAME = 960;

class Tap extends AudioWorkletProcessor {
  private on = false;
  private over = false;
  private mic = new DataView(new ArrayBuffer(FRAME * 2));
  private out = new DataView(new ArrayBuffer(FRAME * 2));
  private n = 0;
  private step = sampleRate / RATE;
  private heard = 0;
  private played = 0;
  private full = 0;

  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<boolean | null>) => {
      if (e.data === null) { this.on = false; this.over = true; return; }
      if (e.data) { this.n = this.heard = this.played = this.full = 0; this.on = true; return; }
      // The last syllable is in the frame that is not full yet. The empty message says that nothing follows it.
      if (this.on) this.hand();
      this.on = false;
      this.port.postMessage(null);
    };
  }
  private hand(): void {
    if (this.n) { const a = this.mic.buffer.slice(0, this.n * 2) as ArrayBuffer, b = this.out.buffer.slice(0, this.n * 2) as ArrayBuffer; this.port.postMessage([a, b], [a, b]); }
    this.n = 0;
  }
  process(inputs: Float32Array[][]): boolean {
    if (this.over) return false;
    const d = inputs[0]?.[0], [left, right] = inputs[1] ?? [];
    if (!d || !this.on) return true;
    // Each new sample is the mean of the stretch it stands for, whatever the rate of the device.
    for (let i = 0; i < d.length; i++) for (let rest = 1, p = left ? (right ? (left[i] + right[i]) / 2 : left[i]) : 0; rest > 1e-9;) {
      const part = Math.min(rest, this.step - this.full);
      this.heard += d[i] * part;
      this.played += p * part;
      this.full += part;
      rest -= part;
      if (this.full < this.step - 1e-9) continue;
      this.mic.setInt16(this.n * 2, Math.max(-1, Math.min(1, this.heard / this.step)) * 32_767, true);
      this.out.setInt16(this.n++ * 2, Math.max(-1, Math.min(1, this.played / this.step)) * 32_767, true);
      this.heard = this.played = this.full = 0;
      if (this.n === FRAME) this.hand();
    }
    return true;
  }
}
registerProcessor('tap', Tap);
