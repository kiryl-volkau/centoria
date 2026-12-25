/** Shares of the full resolution. Each step is small enough to pass unseen. */
const STEPS = [1, 0.94, 0.88, 0.82, 0.76, 0.7, 0.64, 0.58];
/** Share of the time for one picture below which the chip's own work cannot be what makes it late. */
const CHEAP = 0.5;
/** Seconds that a decision looks back on. */
const SPAN = 2;

/** Fewer pixels before fewer frames. Follows the time between frames calmly: down soon, up late, and never because the window rested. */
export class Pacer {
  /** Share of the full resolution on each side. */
  get scale(): number { return STEPS[this.at]; }
  private at = 0;
  private last = 0;
  private gaps: number[] = [];
  private sum = 0;
  /** The same stretch as it really passed. A long gap counts as a short one in the mean, but a slow device must not have to wait longer for help. */
  private span = 0;
  /** Milliseconds between two pictures of the display, as learned from the best stretches. */
  private beat = 1000 / 60;
  private good = 0;
  /** Seconds of smooth running before a step up is tried. Doubles when a try fails. */
  private patience = 12;
  private rose = 1e9;
  /** Mean gap before the last steps down, and how many of them have not helped. */
  private before = 0;
  private vain = 0;
  /** Seconds in which fewer pixels are known to be of no use. */
  private rest = 0;
  private wait = 90;
  /** Seconds in which even this many pixels made a poor picture. Long enough, and the scene itself is too much for this device. */
  weary = 0;
  /** Steps that are being given back, one at a time. */
  private owed = 0;

  /** Forget what was measured. A new size, a hidden window or another quality makes it worthless. */
  reset(full = false): void {
    this.gaps.length = this.sum = this.span = this.last = this.good = 0;
    if (full) { this.weary = 0; this.at = this.vain = this.rest = this.owed = 0; this.patience = 12; this.wait = 90; this.rose = 1e9; }
  }

  /** Once a frame, with the time at which it began and what a picture costs the chip, if that is known. True when the resolution should change. */
  frame(now: number, shown: boolean, cost: number | null = null): boolean {
    const gap = now - this.last, first = this.last === 0;
    this.last = now;
    // A window in the background gets a picture now and then. That says nothing about the graphics chip.
    if (!shown || gap > 400) { this.reset(); this.last = shown ? now : 0; return false; }
    if (first || gap <= 0) return false;
    // One long stall counts, but it is not made better by fewer pixels.
    const g = Math.min(gap, 50);
    this.gaps.push(g);
    this.sum += g;
    this.span += gap;
    this.rest = Math.max(0, this.rest - gap / 1000);
    this.rose += gap / 1000;
    if (this.sum < SPAN * 1000) return false;

    const sorted = [...this.gaps].sort((a, b) => a - b), mean = this.sum / sorted.length, best = sorted[sorted.length >> 2], span = this.span / 1000;
    this.gaps.length = this.sum = this.span = 0;
    // Quick stretches tell the display's own beat at once, a slower display shows itself only over time.
    this.beat = Math.min(1000 / 58, Math.max(1000 / 165, best < this.beat ? best : this.beat + (best - this.beat) * 0.06));
    // Sixty pictures a second are worth many pixels. More than that, on a quick display, are worth a few.
    const poor = mean > 1000 / 60 * 1.16, uneven = mean > this.beat * 1.3;
    // The chip is quick with this picture and still late: somebody else keeps it busy, and coarse pixels would be given away for nothing.
    const room = CHEAP * (poor ? 1000 / 60 : this.beat);
    this.weary = mean > 1000 / 27 && (cost === null || cost > room) ? this.weary + span : 0;
    if (this.owed > 0) return this.give();
    if (cost !== null && cost < room && (poor || uneven)) {
      this.good = this.before = this.vain = 0;
      if (this.at === 0 || cost > room * 0.8) return false;
      this.at--;
      return true;
    }
    if (poor || uneven) {
      this.good = 0;
      if (this.rose < 45) { this.patience = Math.min(240, this.patience * 2); this.rose = 1e9; }
      if (this.rest > 0) return false;
      if (this.before && mean > this.before * 0.95) this.vain++; else this.vain = 0;
      this.before = mean;
      // Three steps without any gain: the time goes elsewhere, or the system itself shows fewer pictures.
      if (this.vain >= 3) { this.vain = this.before = 0; this.rest = this.wait; this.wait = Math.min(1500, this.wait * 2.5); this.owed = 3; }
      if (this.owed > 0) return this.give();
      if (this.at >= (poor ? STEPS.length - 1 : 3)) return false;
      this.at++;
      return true;
    }
    this.before = this.vain = 0;
    this.good += SPAN;
    if (this.at === 0 || this.good < this.patience || mean > this.beat * 1.12) return false;
    this.good = this.rose = 0;
    this.at--;
    return true;
  }
  private give(): boolean {
    this.owed--;
    if (this.at === 0) return false;
    this.at--;
    return true;
  }
}
