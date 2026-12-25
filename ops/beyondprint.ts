// Whether the lands of the dead are still what they were. They are the same in every world, and a world that exists keeps its dead there.
// node ops/beyondprint.ts    form 1 gives: 29756 values 18c773e0
import { MID, ground, onWay, props } from '../shared/beyond.ts';

let h = 2166136261, n = 0;
const put = (v: unknown): void => { for (const c of typeof v === 'number' ? v.toFixed(4) : String(v)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); n++; };
for (let x = -420; x <= 420; x += 10) for (let z = -760; z <= 760; z += 10) { put(ground(MID.x + x, MID.z + z)); put(onWay(MID.x + x, MID.z + z) ? 1 : 0); }
for (const p of props()) for (const k of ['kind', 'x', 'y', 'z', 'yaw', 'size', 'r', 'seed'] as const) put((p as unknown as Record<string, unknown>)[k]);
put(MID.x); put(MID.z);
console.log(`beyond form 1 ${n} values ${(h >>> 0).toString(16).padStart(8, '0')}`);
