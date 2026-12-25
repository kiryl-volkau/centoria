import { PACES, type ClockView } from '../../../shared/scene.ts';

/** Real milliseconds that a fast world is shown late. */
const LAG = 250;

/** Turns clock messages into a smooth simulation time that never runs backwards while the world runs. */
export class SimClock {
  view: ClockView | null = null;
  /** Current simulation time in ms. */
  now = 0;
  /** Simulated ms that passed in the last frame. */
  dt = 0;
  private skew = Infinity;
  private primed = false;
  /** The last pace above zero, to measure what is left to catch up with in a pause. */
  private last = 1;

  reset(): void {
    this.view = null;
    this.primed = false;
    this.skew = Infinity;
    this.dt = 0;
  }

  set(c: ClockView): void {
    // The smallest seen difference is the clock skew plus the best latency.
    this.skew = Math.min(this.skew, Date.now() - c.atWall);
    this.view = c;
    if (!this.primed) { this.now = c.t; this.primed = true; }
  }

  get running(): boolean { return this.view !== null && this.view.state === 'running' && this.view.rate > 0; }
  /** The server measures its rate over a while. Right after a change to a slower pace the old one is still in it. */
  get rate(): number { return this.running && this.view ? Math.min(this.view.rate, PACES[this.view.pace] * 1.25) : 0; }

  step(frameMs: number): void {
    const v = this.view;
    if (!v) { this.dt = 0; return; }
    const before = this.now, rate = this.rate, fast = rate > 60;
    if (rate > 0) this.last = rate;
    // What is shown at a fast pace lags a little, so that a slower stretch of the server is met by slowing down and not by turning back.
    const target = rate === 0 ? v.t : Math.max(v.t - LAG * rate, v.t + (Math.max(0, Date.now() - this.skew - v.atWall) - (fast ? LAG : 0)) * rate);
    const off = target - before, pace = Math.max(1, rate || this.last);
    // Seconds of real time apart are another moment, not drift. Back is only gone when waiting for it would take as long.
    if (off > 1500 * pace || off < -2500 * pace) this.now = target;
    else if (rate === 0) this.now = before + Math.max(0, off) * Math.min(1, frameMs / 120);
    else this.now = before + frameMs * rate * Math.min(3, Math.max(off < -20 * rate ? 0 : 0.5, 1 + (off / rate - frameMs) / 250));
    this.dt = Math.max(0, this.now - before);
  }
}
