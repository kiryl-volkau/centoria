/** One picture in so many is timed. */
const EVERY = 5;
const KEPT = 24;

/** What a picture costs the graphics chip itself, where the browser can tell. The time between two pictures also holds whatever else the chip is doing. */
export class Gauge {
  private gl: WebGL2RenderingContext;
  private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  private open: WebGLQuery | null = null;
  private asked: WebGLQuery[] = [];
  private times: number[] = [];
  private turn = 0;

  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.ext = gl.getExtension?.('EXT_disjoint_timer_query_webgl2') as Gauge['ext'] ?? null;
  }

  begin(): void {
    if (!this.ext || ++this.turn % EVERY || this.asked.length > 3) return;
    this.open = this.gl.createQuery();
    if (this.open) this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.open);
  }
  end(): void {
    const { gl, ext } = this;
    if (!ext) return;
    if (this.open) { gl.endQuery(ext.TIME_ELAPSED_EXT); this.asked.push(this.open); this.open = null; }
    while (this.asked.length && gl.getQueryParameter(this.asked[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = this.asked.shift() as WebGLQuery, ms = gl.getQueryParameter(q, gl.QUERY_RESULT) as number / 1e6;
      gl.deleteQuery(q);
      if (gl.getParameter(ext.GPU_DISJOINT_EXT) || ms <= 0) continue;
      this.times.push(ms);
      if (this.times.length > KEPT) this.times.shift();
    }
  }
  /** Milliseconds for one picture when nothing else is in the way, or null while that is unknown. */
  get cost(): number | null {
    if (this.times.length < 8) return null;
    return [...this.times].sort((a, b) => a - b)[this.times.length >> 3];
  }
  reset(): void { this.times.length = 0; }
}
