import { mould } from './materials.ts';

/** One piece of a material, made beside the picture so that no sound costs a frame. */
export interface Wanted { name: string; v: number }
export interface Made extends Wanted { ears: Float32Array<ArrayBuffer>[] | null }
self.onmessage = (e: MessageEvent<Wanted>): void => {
  const { name, v } = e.data; let ears: Made['ears'] = null;
  try { ears = mould(name, v); } catch { /* It stays silent. */ }
  (self as unknown as Worker).postMessage({ name, v, ears } satisfies Made, ears ? ears.map((d) => d.buffer) : []);
};
