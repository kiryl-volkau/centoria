import { randomUUID } from 'node:crypto';
import type { Quat, Vec3 } from '../shared/units.ts';

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, f: number): number => a + (b - a) * f;
export const smooth = (a: number, b: number, v: number): number => {
  const f = clamp((v - a) / (b - a), 0, 1);
  return f * f * (3 - 2 * f);
};

export function hash(...parts: (string | number)[]): number {
  let h = 2166136261;
  for (const part of parts) {
    const s = typeof part === 'number' ? part.toString(36) + ';' : part + ';';
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return h >>> 0;
}
/** Uniform 0..1 from a stable key. Used wherever a draw must never change after a restart. */
export const chance = (...parts: (string | number)[]): number => hash(...parts) / 4294967296;

function lattice(seed: number, ix: number, iz: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ seed;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Value noise, 0..1. */
export function noise(seed: number, x: number, z: number): number {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  return lerp(
    lerp(lattice(seed, ix, iz), lattice(seed, ix + 1, iz), sx),
    lerp(lattice(seed, ix, iz + 1), lattice(seed, ix + 1, iz + 1), sx), sz);
}
export const fbm = (seed: number, x: number, z: number): number =>
  noise(seed, x, z) * 0.55 + noise(seed + 7, x * 2.1, z * 2.1) * 0.3 + noise(seed + 13, x * 4.3, z * 4.3) * 0.15;

export const newId = (prefix: string): string => prefix + '_' + randomUUID().replaceAll('-', '').slice(0, 14);

export const dist2 = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[2] - b[2]);
export const dist3 = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);

/** Rotate a local ground offset by yaw about +Y. */
export const turn = (x: number, z: number, yaw: number): [number, number] => [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw)];
export const forward = (yaw: number): [number, number] => [-Math.sin(yaw), -Math.cos(yaw)];
export const yawTowards = (dx: number, dz: number): number => Math.atan2(-dx, -dz);
/** Degrees clockwise from north for a ground offset. */
export const bearingOf = (dx: number, dz: number): number => ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;
export const fromBearing = (deg: number): [number, number] => [Math.sin((deg * Math.PI) / 180), -Math.cos((deg * Math.PI) / 180)];

export const yawQuat = (yaw: number): Quat => [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)];
export function quatMul(a: Quat, b: Quat): Quat {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}
export const quatInv = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]];
export function rotate(q: Quat, v: Vec3): Vec3 {
  const u: Vec3 = [q[0], q[1], q[2]];
  const t = scale(cross(u, v), 2);
  return add(add(v, scale(t, q[3])), cross(u, t));
}
export const yawOf = (q: Quat): number => Math.atan2(2 * (q[3] * q[1] + q[0] * q[2]), 1 - 2 * (q[1] * q[1] + q[0] * q[0]));

export class Heap<T> {
  private a: T[] = [];
  private less: (x: T, y: T) => boolean;
  constructor(less: (x: T, y: T) => boolean) { this.less = less; }
  get size(): number { return this.a.length; }
  peek(): T | undefined { return this.a[0]; }
  push(v: T): void {
    const a = this.a;
    let i = a.push(v) - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.less(a[i]!, a[p]!)) break;
      [a[i], a[p]] = [a[p]!, a[i]!];
      i = p;
    }
  }
  pop(): T | undefined {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length && last !== undefined) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < a.length && this.less(a[l]!, a[m]!)) m = l;
        if (r < a.length && this.less(a[r]!, a[m]!)) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m]!, a[i]!];
        i = m;
      }
    }
    return top;
  }
}

const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const pointOf = (deg: number): string => POINTS[Math.round(deg / 45) % 8]!;
export function metres(d: number): string {
  if (d < 1.2) return 'within reach';
  if (d < 10) return `${Math.round(d)} steps away`;
  return `about ${Math.round(d / 5) * 5} steps away`;
}
export function ago(ms: number): string {
  const m = ms / 60000;
  if (m < 2) return 'just now';
  if (m < 60) return `${Math.round(m)} minutes ago`;
  if (m < 90) return 'an hour ago';
  if (m < 60 * 20) return `${Math.round(m / 60)} hours ago`;
  const d = Math.round(m / 1440);
  return d <= 1 ? 'yesterday' : `${d} days ago`;
}
export const list = (items: string[]): string => (items.length < 2 ? items.join('') : items.slice(0, -1).join(', ') + ' and ' + items.at(-1));
