import type { Vec3 } from '../shared/units.ts';
import type { Material, Shape, ThingModel } from '../shared/scene.ts';

export const DENSITY: Record<Material, number> = {
  pine: 480, driftwood: 520, fiber: 250, cloth: 320, stone: 2500, clay: 1800, fired_clay: 1900, copper: 8900, iron: 7800, bronze: 8700,
  paper: 700, leather: 860, glass: 2500, food: 800, plastic: 950, sand: 1600, water: 1000, ash: 500, resin: 1050,
};
/** Share of its own dry mass a material can take up as water. */
export const UPTAKE: Record<Material, number> = {
  pine: 0.35, driftwood: 0.3, fiber: 1.2, cloth: 1.6, stone: 0.01, clay: 0.15, fired_clay: 0.05, copper: 0, iron: 0, bronze: 0,
  paper: 1.1, leather: 0.4, glass: 0, food: 0.3, plastic: 0, sand: 0.25, water: 0, ash: 0.5, resin: 0,
};
/** Fuel energy per kg, scaled for coarse fire cells. */
export const FUEL: Partial<Record<Material, number>> = { pine: 1, driftwood: 0.9, fiber: 1.1, cloth: 1, paper: 1.2, resin: 1.6, leather: 0.3 };

export function volume(s: Shape): number {
  if (s.type === 'box') return s.worked ? s.worked.v : s.size[0] * s.size[1] * s.size[2];
  if (s.type === 'cylinder') return Math.PI * s.radius * s.radius * s.length;
  return (4 / 3) * Math.PI * s.radius ** 3;
}
export function extents(s: Shape): Vec3 {
  if (s.type === 'box') return s.size;
  if (s.type === 'cylinder') return [s.length, s.radius * 2, s.radius * 2];
  return [s.radius * 2, s.radius * 2, s.radius * 2];
}

export interface Preset { name: string; shape: Shape; material: Material; mass?: number; fixed?: boolean; holds?: number; upright?: boolean }
const box = (x: number, y: number, z: number): Shape => ({ type: 'box', size: [x, y, z] });
const rod = (radius: number, length: number): Shape => ({ type: 'cylinder', radius, length });
const ball = (radius: number): Shape => ({ type: 'sphere', radius });

export const PRESETS: Record<ThingModel, Preset> = {
  part: { name: 'a piece of wood', shape: box(1, 0.05, 0.15), material: 'pine' },
  throne: { name: 'a high seat', shape: box(0.9, 0.5, 0.75), material: 'pine', mass: 70, fixed: true },
  ashlar: { name: 'dressed stone', shape: box(1.1, 0.5, 0.8), material: 'stone' },
  sledge: { name: 'a sledge', shape: box(1.7, 0.3, 0.9), material: 'pine', mass: 34, holds: 12 },
  ram: { name: 'a ram', shape: rod(0.17, 3.4), material: 'pine', mass: 120 },
  log: { name: 'a log', shape: rod(0.12, 2.6), material: 'pine' },
  plank: { name: 'a plank', shape: box(2.4, 0.04, 0.2), material: 'pine' },
  offcut: { name: 'an offcut', shape: box(0.3, 0.04, 0.2), material: 'pine' },
  rope: { name: 'a coil of rope', shape: rod(0.18, 0.1), material: 'fiber', mass: 1.8 },
  cloth: { name: 'a length of cloth', shape: box(1.8, 0.02, 1.4), material: 'cloth', mass: 1.6 },
  boulder: { name: 'a stone', shape: ball(0.22), material: 'stone' },
  clay_lump: { name: 'a lump of clay', shape: ball(0.14), material: 'clay' },
  firewood: { name: 'a bundle of firewood', shape: box(0.5, 0.25, 0.3), material: 'pine', mass: 8 },
  table: { name: 'a table', shape: box(1.8, 0.76, 0.9), material: 'pine', mass: 38 },
  bench: { name: 'a bench', shape: box(1.6, 0.45, 0.35), material: 'pine', mass: 14 },
  stool: { name: 'a stool', shape: box(0.4, 0.45, 0.4), material: 'pine', mass: 5 },
  bed: { name: 'a bed', shape: box(0.95, 0.5, 2), material: 'pine', mass: 45, fixed: true },
  desk: { name: 'a desk', shape: box(1.4, 0.75, 0.7), material: 'pine', mass: 34, fixed: true },
  monitor: { name: 'a computer', shape: box(0.46, 0.42, 0.42), material: 'plastic', mass: 14, fixed: true },
  workbench: { name: 'a workbench', shape: box(2, 0.85, 0.8), material: 'pine', mass: 70, fixed: true },
  saw: { name: 'a bench saw', shape: box(0.6, 0.38, 0.45), material: 'iron', mass: 26, fixed: true },
  scale: { name: 'a balance scale', shape: box(0.4, 0.35, 0.25), material: 'bronze', mass: 5 },
  ruler: { name: 'a measuring rod', shape: box(1, 0.01, 0.04), material: 'pine' },
  shelf: { name: 'a shelf', shape: box(1.6, 1.9, 0.35), material: 'pine', mass: 40, fixed: true, holds: 30 },
  cabinet: { name: 'a cabinet', shape: box(0.9, 1.7, 0.45), material: 'pine', mass: 48, fixed: true, holds: 14 },
  chest: { name: 'a chest', shape: box(0.9, 0.5, 0.5), material: 'pine', mass: 20, holds: 12 },
  box: { name: 'a small box', shape: box(0.34, 0.2, 0.24), material: 'pine', mass: 1.6, holds: 6 },
  crate: { name: 'a crate', shape: box(0.6, 0.5, 0.5), material: 'pine', mass: 9, holds: 24 },
  barrel: { name: 'a barrel', shape: rod(0.29, 0.8), material: 'pine', mass: 17, upright: true, holds: 10 },
  basket: { name: 'a basket', shape: rod(0.22, 0.3), material: 'fiber', mass: 1, upright: true, holds: 10 },
  jar: { name: 'a clay jar', shape: rod(0.16, 0.42), material: 'fired_clay', mass: 5, upright: true, holds: 6 },
  bowl: { name: 'a bowl', shape: rod(0.09, 0.07), material: 'fired_clay', mass: 0.4, upright: true },
  hearth: { name: 'a hearth', shape: box(1.2, 0.9, 0.6), material: 'stone', mass: 600, fixed: true },
  lantern: { name: 'a lantern', shape: rod(0.08, 0.26), material: 'copper', mass: 1, upright: true },
  loom: { name: 'a loom', shape: box(1.6, 1.5, 0.9), material: 'pine', mass: 60, fixed: true },
  clock: { name: 'a clock', shape: box(0.7, 2, 0.5), material: 'pine', mass: 80, fixed: true },
  bell: { name: 'a bell', shape: rod(0.5, 0.9), material: 'bronze', mass: 420, upright: true, fixed: true },
  sword: { name: 'a sword', shape: box(0.95, 0.03, 0.12), material: 'iron', mass: 1.3 },
  spear: { name: 'a spear', shape: rod(0.016, 2.1), material: 'pine', mass: 1.5 },
  bow: { name: 'a bow', shape: box(1.5, 0.03, 0.05), material: 'pine', mass: 0.7 },
  // Counted in portions, one arrow each. A few together are carried like one thing.
  arrow: { name: 'arrows', shape: box(0.75, 0.04, 0.05), material: 'pine', mass: 0.05 },
  club: { name: 'a wooden club', shape: rod(0.035, 0.8), material: 'pine', mass: 1.5 },
  shield: { name: 'a round shield', shape: box(0.62, 0.05, 0.62), material: 'pine', mass: 3.6 },
  helmet: { name: 'a helmet', shape: box(0.24, 0.26, 0.28), material: 'iron', mass: 1.7 },
  armour: { name: 'a coat of iron rings', shape: box(0.5, 0.7, 0.3), material: 'iron', mass: 9 },
  axe: { name: 'an axe', shape: box(0.7, 0.05, 0.18), material: 'iron', mass: 1.8 },
  knife: { name: 'a knife', shape: box(0.24, 0.02, 0.04), material: 'iron', mass: 0.2 },
  handsaw: { name: 'a handsaw', shape: box(0.65, 0.03, 0.14), material: 'iron', mass: 0.7 },
  hammer: { name: 'a hammer', shape: box(0.34, 0.05, 0.13), material: 'iron', mass: 0.9 },
  spade: { name: 'a spade', shape: box(1.2, 0.05, 0.2), material: 'iron', mass: 2 },
  hoe: { name: 'a hoe', shape: box(1.3, 0.05, 0.16), material: 'iron', mass: 1.5 },
  needle: { name: 'a needle case', shape: box(0.12, 0.02, 0.03), material: 'bronze', mass: 0.05 },
  cord_reel: { name: 'a reel of cord', shape: rod(0.07, 0.12), material: 'fiber', mass: 0.6 },
  book: { name: 'a book', shape: box(0.2, 0.04, 0.27), material: 'paper', mass: 0.7 },
  sheet: { name: 'a sheet of paper', shape: box(0.2, 0.004, 0.28), material: 'paper', mass: 0.02 },
  register: { name: 'a register', shape: box(0.3, 0.06, 0.4), material: 'paper', mass: 2.2 },
  plaque: { name: 'a plate with markings', shape: box(0.4, 0.3, 0.03), material: 'bronze', mass: 4, fixed: true },
  relief: { name: 'a carved relief', shape: box(2.2, 1.5, 0.2), material: 'stone', fixed: true },
  key: { name: 'a key', shape: box(0.09, 0.01, 0.03), material: 'iron', mass: 0.06 },
  seal: { name: 'a seal', shape: rod(0.03, 0.08), material: 'bronze', mass: 0.3 },
  tally: { name: 'a tally', shape: box(0.22, 0.02, 0.06), material: 'pine', mass: 0.08 },
  food: { name: 'food', shape: box(0.3, 0.22, 0.24), material: 'food', mass: 3 },
  seed: { name: 'a pouch of seed', shape: box(0.12, 0.08, 0.1), material: 'food', mass: 0.4 },
  herb: { name: 'a bundle of herbs', shape: box(0.2, 0.06, 0.1), material: 'fiber', mass: 0.1 },
  drawer: { name: 'a stone drawer', shape: box(0.8, 0.4, 0.6), material: 'stone', fixed: true, holds: 6 },
  cradle: { name: 'an old bronze table with a tray of sand', shape: box(0.9, 0.8, 0.7), material: 'bronze', mass: 160, fixed: true },
  counterweight: { name: 'a hanging block of stone', shape: box(0.9, 1.1, 0.7), material: 'stone', fixed: true },
  lever: { name: 'an iron lever', shape: box(1.4, 0.08, 0.08), material: 'iron', mass: 9 },
  resonator: { name: 'a bronze fork in a frame', shape: box(0.3, 0.4, 0.2), material: 'bronze', mass: 6 },
  drum: { name: 'a cylinder with a crank', shape: rod(0.16, 0.5), material: 'bronze', mass: 12 },
  sign: { name: 'a board on a post', shape: box(0.8, 1.2, 0.08), material: 'pine', mass: 8 },
  ball: { name: 'a leather ball', shape: ball(0.11), material: 'leather', mass: 0.4 },
  doll: { name: 'a rag doll', shape: box(0.16, 0.08, 0.34), material: 'cloth', mass: 0.3 },
  hoop: { name: 'a wooden hoop', shape: rod(0.38, 0.03), material: 'pine', mass: 0.6, upright: true },
  // The frame as a whole. Its board hangs at sitting height, 0.45 above the ground.
  swing: { name: 'a swing', shape: box(2.2, 2.3, 1.2), material: 'pine', mass: 90, fixed: true },
  flute: { name: 'a wooden flute', shape: rod(0.014, 0.42), material: 'pine', mass: 0.1 },
  // Longest side and breadth give the sound, see toneOf in shared/music.ts.
  lute: { name: 'a lute', shape: box(0.84, 0.12, 0.3), material: 'pine', mass: 1.1 },
  harp: { name: 'a small harp', shape: box(0.78, 0.1, 0.42), material: 'pine', mass: 2.2 },
  horn: { name: 'a wooden horn', shape: rod(0.05, 0.9), material: 'pine', mass: 0.9 },
  fiddle: { name: 'a fiddle', shape: box(0.62, 0.1, 0.21), material: 'pine', mass: 0.6 },
  handdrum: { name: 'a hand drum', shape: rod(0.2, 0.09), material: 'leather', mass: 0.9 },
  handbell: { name: 'a hand bell', shape: rod(0.05, 0.12), material: 'bronze', mass: 0.5, upright: true },
  speaker: { name: 'a small box with a round mouth and two posts', shape: box(0.2, 0.2, 0.14), material: 'pine', mass: 0.8 },
  broom: { name: 'a broom', shape: box(1.3, 0.06, 0.26), material: 'pine', mass: 0.8 },
  bucket: { name: 'a bucket', shape: rod(0.15, 0.28), material: 'pine', mass: 1.6, upright: true, holds: 4 },
  fishing_rod: { name: 'a fishing rod', shape: rod(0.015, 1.3), material: 'pine', mass: 0.5 },
  fish: { name: 'a fish', shape: box(0.32, 0.07, 0.1), material: 'food', mass: 0.6 },
  pot: { name: 'an iron pot', shape: rod(0.17, 0.26), material: 'iron', mass: 3.5, upright: true, holds: 6 },
  // The height is that of the bedding, like a bed. The sides rise above it.
  cot: { name: 'a cot', shape: box(0.62, 0.4, 1.05), material: 'pine', mass: 14, fixed: true },
  anvil: { name: 'an anvil', shape: box(0.7, 0.62, 0.3), material: 'iron', mass: 120, fixed: true },
  oven: { name: 'a clay oven', shape: box(1.5, 1.4, 1.2), material: 'fired_clay', mass: 1400, fixed: true },
  egg_basket: { name: 'an egg basket', shape: rod(0.17, 0.16), material: 'fiber', mass: 0.5, upright: true, holds: 12 },
  slate_board: { name: 'a slate board', shape: box(1.6, 1, 0.05), material: 'stone', mass: 60, fixed: true },
  blanket: { name: 'a woollen blanket', shape: box(1.3, 0.05, 0.9), material: 'cloth', mass: 1.4 },
  controller: { name: 'a small green board with numbered posts', shape: box(0.1, 0.02, 0.07), material: 'plastic', mass: 0.05 },
  battery: { name: 'a sealed battery', shape: box(0.2, 0.18, 0.12), material: 'plastic', mass: 5 },
  generator: { name: 'a hand-sized generator with a shaft', shape: rod(0.1, 0.24), material: 'iron', mass: 6 },
  wire: { name: 'a length of wire', shape: rod(0.06, 0.05), material: 'copper', mass: 0.4 },
  switch: { name: 'a switch', shape: box(0.06, 0.04, 0.04), material: 'plastic', mass: 0.05 },
  lamp: { name: 'a small electric lamp', shape: rod(0.04, 0.1), material: 'glass', mass: 0.1, upright: true },
  light_sensor: { name: 'a light cell on a clip', shape: box(0.05, 0.02, 0.03), material: 'plastic', mass: 0.03 },
  compass: { name: 'a compass with two posts', shape: rod(0.05, 0.03), material: 'bronze', mass: 0.2, upright: true },
  motor: { name: 'a motor with a shaft', shape: rod(0.07, 0.2), material: 'iron', mass: 4 },
  actuator: { name: 'a sliding rod in a sleeve', shape: rod(0.04, 0.4), material: 'iron', mass: 2 },
  fastener: { name: 'a handful of bolts and pins', shape: box(0.1, 0.05, 0.08), material: 'iron', mass: 0.5 },
};
