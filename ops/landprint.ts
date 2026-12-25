// Whether the endless land is still what it was. Reckons the same few thousand points of two seeds and prints one line for each.
// node ops/landprint.ts [seed ...]
import { FORM, homes, landKey, wide } from '../shared/wide.ts';

for (const seed of process.argv.length > 2 ? process.argv.slice(2) : ['first-light', 'blue-heron']) {
  const w = wide(landKey(seed)); let h = 2166136261, n = 0; const put = (v: number | string | undefined): void => { const s = typeof v === 'number' ? v.toFixed(4) : String(v); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); n++; };
  for (let i = 0; i < 4000; i++) { const a = i * 2.39996, r = 3 * i ** 1.12, x = Math.cos(a) * r, z = Math.sin(a) * r; put(w.height(x, z)); put(w.water(x, z)); put(w.biome(x, z)); if (i % 8 === 0) { const s = w.spot(x, z); put(s.soil); put(s.ore); put(w.road(x, z) ? 1 : 0); } }
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { for (const p of w.plants(i * 9, j * 9)) { put(p.id + p.kind + (p.form ?? '')); put(p.x); put(p.z); } const q = w.place(i, j); put(q ? q.id + q.x + ',' + q.z : '-'); }
  for (const r of w.relics(0, 0, 4000)) { put(r.id + r.kind); put(r.y); put(r.yaw); } for (const q of homes(seed)) { put(q.id + q.label); put(q.x); put(q.z); put(q.level); for (const room of w.rooms(q.x, q.z)) { put(room.x); put(room.floor); } }
  // Far out the ground must be as exact as near the middle.
  for (let i = 0; i < 400; i++) { const x = 120_000 + i * 7.3, z = -90_000 - i * 5.1; put(w.height(x, z)); put(w.water(x, z)); }
  console.log('form', FORM, JSON.stringify(seed), n, 'values', (h >>> 0).toString(16).padStart(8, '0'));
}
