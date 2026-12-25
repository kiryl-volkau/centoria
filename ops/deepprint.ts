// Whether what lies under the ground is still what it was. Makes the same levels and hidden places for two seeds and prints one line for each.
// node ops/deepprint.ts [seed ...]
import { KNOWN, hiddenIn, makeLevel, slotAt, type DeepPlan, type Fell, type Was } from '../shared/deeps.ts';

const WAS: Was[] = ['cave', 'city', 'school', 'works', 'temple', 'tomb', 'watch', 'store', 'camp', 'harbour'], FELL: Fell[] = ['fire', 'water', 'quake', 'sickness', 'sealed', 'left'];
for (const v of KNOWN) for (const word of process.argv.length > 2 ? process.argv.slice(2) : ['first-light', 'blue-heron']) {
  let h = 2166136261, n = 0; const put = (x: unknown): void => { const s = typeof x === 'number' ? x.toFixed(3) : typeof x === 'object' ? JSON.stringify(x, (_k, y: unknown) => (typeof y === 'number' ? Math.round(y * 1000) / 1000 : y)) : String(x); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); n++; };
  for (let i = 0; i < 20; i++) { const plan: DeepPlan = { v, id: 'relic_' + i, seed: word + i, was: WAS[i % 10]!, fell: FELL[(i * 7) % 6]!, deep: 1 + (i % 4), far: (i % 11) / 10 }; for (let k = 0; k < plan.deep; k++) { const l = makeLevel(plan, k); put([l.rooms, l.gates, l.props, l.lights, l.traps, l.spots, l.up, l.down, l.shaft, l.landing, l.danger]); for (let c = 0; c < l.cells.length; c += 97) { put(l.cells[c]); put(l.floor[c]); put(l.roof[c]); put(l.of[c]); } } }
  for (let i = -30; i < 30; i++) for (let j = -30; j < 30; j++) put(hiddenIn(v, word, i, j) ?? '-'); for (let i = 0; i < 1230; i += 41) put(slotAt(i)); console.log('way', v, JSON.stringify(word), n, 'values', (h >>> 0).toString(16).padStart(8, '0'));
}
