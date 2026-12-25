import type { Matrix } from '@babylonjs/core/Maths/math.vector.js';

/** Rigid frame: images of the x, y and z axes, then the origin. */
export type Frame = Float64Array;

export const frame = (): Frame => Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0);

export function fset(o: Frame, x = 0, y = 0, z = 0): Frame {
  o[0] = 1; o[1] = 0; o[2] = 0; o[3] = 0; o[4] = 1; o[5] = 0; o[6] = 0; o[7] = 0; o[8] = 1; o[9] = x; o[10] = y; o[11] = z;
  return o;
}
export function fcopy(o: Frame, a: Frame): Frame { o.set(a); return o; }

export function fpoint(o: Float64Array | number[], f: Frame, x: number, y: number, z: number): void {
  o[0] = f[0] * x + f[3] * y + f[6] * z + f[9];
  o[1] = f[1] * x + f[4] * y + f[7] * z + f[10];
  o[2] = f[2] * x + f[5] * y + f[8] * z + f[11];
}
export function fmove(f: Frame, x: number, y: number, z: number): Frame {
  f[9] += f[0] * x + f[3] * y + f[6] * z;
  f[10] += f[1] * x + f[4] * y + f[7] * z;
  f[11] += f[2] * x + f[5] * y + f[8] * z;
  return f;
}
/** Rotate about the frame's own axis, right-handed. */
export function frotX(f: Frame, a: number): Frame {
  const c = Math.cos(a), s = Math.sin(a);
  for (let i = 0; i < 3; i++) { const y = f[3 + i], z = f[6 + i]; f[3 + i] = y * c + z * s; f[6 + i] = z * c - y * s; }
  return f;
}
export function frotY(f: Frame, a: number): Frame {
  const c = Math.cos(a), s = Math.sin(a);
  for (let i = 0; i < 3; i++) { const x = f[i], z = f[6 + i]; f[i] = x * c - z * s; f[6 + i] = z * c + x * s; }
  return f;
}
export function frotZ(f: Frame, a: number): Frame {
  const c = Math.cos(a), s = Math.sin(a);
  for (let i = 0; i < 3; i++) { const x = f[i], y = f[3 + i]; f[i] = x * c + y * s; f[3 + i] = y * c - x * s; }
  return f;
}
export function fquat(o: Frame, x: number, y: number, z: number, w: number, px: number, py: number, pz: number): Frame {
  o[0] = 1 - 2 * (y * y + z * z); o[1] = 2 * (x * y + z * w); o[2] = 2 * (x * z - y * w);
  o[3] = 2 * (x * y - z * w); o[4] = 1 - 2 * (x * x + z * z); o[5] = 2 * (y * z + x * w);
  o[6] = 2 * (x * z + y * w); o[7] = 2 * (y * z - x * w); o[8] = 1 - 2 * (x * x + y * y);
  o[9] = px; o[10] = py; o[11] = pz;
  return o;
}
/** o = a * b, b applied first. o must not alias a or b. */
export function fmul(o: Frame, a: Frame, b: Frame): Frame {
  for (let c = 0; c < 4; c++) {
    const x = b[c * 3], y = b[c * 3 + 1], z = b[c * 3 + 2];
    o[c * 3] = a[0] * x + a[3] * y + a[6] * z;
    o[c * 3 + 1] = a[1] * x + a[4] * y + a[7] * z;
    o[c * 3 + 2] = a[2] * x + a[5] * y + a[8] * z;
  }
  o[9] += a[9]; o[10] += a[10]; o[11] += a[11];
  return o;
}
/** Writes 16 floats in Babylon's order with an optional scale along the frame's axes. */
export function fwrite(f: Frame, out: Float32Array | number[], at: number, sx = 1, sy = 1, sz = 1): void {
  out[at] = f[0] * sx; out[at + 1] = f[1] * sx; out[at + 2] = f[2] * sx; out[at + 3] = 0;
  out[at + 4] = f[3] * sy; out[at + 5] = f[4] * sy; out[at + 6] = f[5] * sy; out[at + 7] = 0;
  out[at + 8] = f[6] * sz; out[at + 9] = f[7] * sz; out[at + 10] = f[8] * sz; out[at + 11] = 0;
  out[at + 12] = f[9]; out[at + 13] = f[10]; out[at + 14] = f[11]; out[at + 15] = 1;
}
const tmp = new Array<number>(16).fill(0);
export function fmatrix(f: Frame, m: Matrix, sx = 1, sy = 1, sz = 1): void {
  fwrite(f, tmp, 0, sx, sy, sz);
  m.copyFromFloats(tmp[0], tmp[1], tmp[2], tmp[3], tmp[4], tmp[5], tmp[6], tmp[7], tmp[8], tmp[9], tmp[10], tmp[11], tmp[12], tmp[13], tmp[14], tmp[15]);
}
