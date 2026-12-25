import type { Tongue } from '../settings.ts';

type Answer = { type: 'heard'; text: string } | { type: 'unavailable' };
/** The words are wanted while they are still fresh. After this the recording goes the slower way. */
const PATIENCE = 5000;
/** A line that did not answer is left alone for a while, or every sentence would wait for it. */
const REST = 60_000;
/** Below this a stretch of sound is only the room. */
const QUIET = 0.008;

/** Words from the microphone while they are being said. One line for the visit, one sentence at a time. */
export class Live {
  private ws: WebSocket | null = null;
  private queue: (string | ArrayBuffer)[] = [];
  private on = false;
  private peak = 0;
  private settle: ((text: string | null) => void) | null = null;
  private timer = 0;
  private restUntil = 0;

  /** A sentence is on its way through the line. */
  get busy(): boolean { return this.on; }
  /** An answer is still owed, so another sentence has to wait. */
  get waiting(): boolean { return this.settle !== null; }

  begin(language: Tongue): void {
    if (this.settle) this.fail();
    if (performance.now() < this.restUntil) return;
    if (!this.ws) this.open();
    this.on = true;
    this.peak = 0;
    this.send(JSON.stringify({ type: 'start', language }));
  }
  push(pcm: ArrayBuffer): void {
    if (!this.on) return;
    const d = new Int16Array(pcm);
    let sum = 0;
    for (const v of d) sum += v * v;
    this.peak = Math.max(this.peak, Math.sqrt(sum / Math.max(1, d.length)) / 32_768);
    this.send(pcm);
  }
  /** What was heard, or null when the recording has to be asked instead. */
  end(): Promise<string | null> {
    if (!this.on || this.peak < QUIET) { this.drop(); return Promise.resolve(null); }
    this.on = false;
    return new Promise((done) => {
      this.settle = done;
      this.timer = window.setTimeout(() => { this.restUntil = performance.now() + REST; this.fail(); }, PATIENCE);
      this.send('{"type":"end"}');
    });
  }
  drop(): void {
    if (this.on) { this.on = false; this.send('{"type":"drop"}'); }
  }
  close(): void { this.fail(); this.restUntil = 0; }

  private open(): void {
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/live`);
    this.ws = ws;
    ws.onopen = () => { if (this.ws === ws) for (const m of this.queue.splice(0)) ws.send(m); };
    ws.onclose = () => { if (this.ws === ws) this.fail(); };
    ws.onmessage = (e: MessageEvent<unknown>) => {
      if (this.ws !== ws || typeof e.data !== 'string') return;
      let m: Answer;
      try { m = JSON.parse(e.data) as Answer; } catch { return; }
      if (m.type === 'unavailable') this.fail();
      else if (m.type === 'heard') this.answer(typeof m.text === 'string' ? m.text : '');
    };
  }
  private send(m: string | ArrayBuffer): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(m);
    else if (this.ws?.readyState === WebSocket.CONNECTING) this.queue.push(m);
    else this.fail();
  }
  private answer(text: string | null): void {
    const done = this.settle;
    window.clearTimeout(this.timer);
    this.settle = null;
    done?.(text);
  }
  /** Answers carry no name of their sentence, so a line with one still owed is closed rather than kept. */
  private fail(): void {
    const ws = this.ws;
    this.ws = null;
    this.queue = [];
    this.on = false;
    ws?.close();
    this.answer(null);
  }
}
