// A village among pines: homes round a green, a bell house, a school, workplaces, plots and a landing place.
import type { Meta } from '../state.ts';
import { chance } from '../util.ts';
import { RESERVE, type Settler, type Slot } from './settle.ts';

const HOMES: Slot[] = [
  { house: 'house1', at: [3, -27], to: [3, -10], roof: 'slate', empty: 'the empty house by the green' },
  { house: 'house2', at: [-33, -4], to: [-10, -5], roof: 'slate', empty: 'the empty house on the slope' },
  { house: 'house3', at: [31, -23], to: [14, -8], roof: 'clay', empty: 'the empty house under the birches' },
  { house: 'house4', at: [32, -7], to: [12, -5], roof: 'slate', empty: 'the empty house by the orchard' },
  { house: 'house5', at: [-34, 11], to: [-8, 10], roof: 'slate', empty: 'the empty house on the west side' },
  { house: 'house6', at: [-18, 35], to: [-7, 16], roof: 'clay', empty: 'the empty house below the pines' },
  { house: 'house7', at: [22.5, -41], to: [8, -40], roof: 'slate', empty: 'the empty house by the landing' },
  { house: 'house8', at: [2, 45], to: [3, 30], roof: 'slate', empty: 'the empty house at the south end' },
  { house: 'house9', at: [-50, -9], to: [-30, -12], roof: 'clay', empty: 'the empty house at the wood’s edge' },
  { house: 'house10', at: [47, -14], to: [30, -14], roof: 'slate', empty: 'the empty house on the east side' },
];

export function pineVillage(v: Settler): Meta['opening'] {
  const { id, s, terrain, seed } = v, heads = v.board.people.filter((p) => p.site === id).length, bay = s.bay ?? 0;
  const tower = v.build('tower', -21, -20, 0, { kind: 'belltower', name: 'the bell tower', w: 4.2, d: 4.2, h: 6.2, roof: 'copper', wall: 'open' });
  const hall = v.build('hall', -12, -27, Math.PI, { kind: 'hall', name: 'the bell house', w: 10, d: 7, h: 3.2, roof: 'slate', wall: 'plaster', hearth: true, doors: [{ id: '', side: 0, offset: 1.5, width: 1.4, open: true }], windows: [{ side: 0, offset: -2.5, lit: false }, { side: 1, offset: 0, lit: false }, { side: 2, offset: 2, lit: false }] });
  const clock = v.build('clockroom', -21.5, -29.5, Math.PI, { kind: 'shed', name: 'the clock room', w: 3.4, d: 3.8, h: 3, roof: 'copper', wall: 'stone', doors: [{ id: '', side: 0, offset: 0, width: 1, open: false, locked: true }], windows: [{ side: 1, offset: 0, lit: false }], keyed: id + '.clock' });
  const homes = new Map(HOMES.map((h) => [h.house, v.dwelling(h)]));
  const workshop = v.build('workshop', -14, 9, -Math.PI / 2 - 0.35, { kind: 'workshop', name: 'the workshop', w: 9, d: 6.5, h: 2.9, roof: 'slate', wall: 'open', doors: [{ id: '', side: 0, offset: 0, width: 7.5, open: true }], windows: [{ side: 2, offset: 0, lit: false }] });
  const kitchen = v.build('kitchen', 18, -17, v.face([18, -17], [8, -6]), { kind: 'kitchen', name: 'the kitchen', w: 8, d: 6.2, h: 2.8, roof: 'clay', wall: 'plaster', hearth: true, doors: [{ id: '', side: 0, offset: -0.6, width: 1.5, open: true }], windows: [{ side: 0, offset: 2.4, lit: false }, { side: 1, offset: -0.6, lit: false }, { side: 3, offset: 0, lit: false }] });
  const school = v.build('school', 9, 27, 0, { kind: 'school', name: 'the school', w: 9, d: 7, h: 3, roof: 'slate', wall: 'timber', hearth: true, doors: [{ id: '', side: 0, offset: 0, width: 1.4, open: true }], windows: [{ side: 0, offset: -2.8, lit: false }, { side: 0, offset: 2.8, lit: false }, { side: 1, offset: 0, lit: false }, { side: 3, offset: 1.4, lit: false }] });
  const smithy = v.build('smithy', -32, 27, v.face([-32, 27], [-16, 17]), { kind: 'smithy', name: 'the smithy', w: 6.6, d: 5.6, h: 2.7, roof: 'slate', wall: 'stone', doors: [{ id: '', side: 0, offset: 0, width: 3, open: true }], windows: [{ side: 1, offset: 0.2, lit: false }] });
  const looms = v.build('loomhouse', -36, -19, v.face([-36, -19], [-14, -13]), { kind: 'hall', name: 'the loom house', w: 7.6, d: 6.2, h: 2.8, roof: 'clay', wall: 'plaster', hearth: true, doors: [{ id: '', side: 0, offset: 0, width: 1.3, open: true }], windows: [{ side: 0, offset: -2.4, lit: false }, { side: 0, offset: 2.4, lit: false }, { side: 1, offset: 0, lit: false }] });
  const store = v.build('store', 29, 7, Math.PI / 2, { kind: 'shed', name: 'the storehouse', w: 6, d: 4.6, h: 2.5, roof: 'slate', wall: 'timber', doors: [{ id: '', side: 0, offset: 0, width: 1.4, open: false }] });
  const shrine = v.build('shrine', -35, -35, v.face([-35, -35], [-24, -22]), { kind: 'shrine', name: 'the small shrine', w: 3.4, d: 3.6, h: 2.6, roof: 'slate', wall: 'open', doors: [{ id: '', side: 0, offset: 0, width: 2.4, open: true }] });
  const pen = v.build('pen', 25, 42, Math.PI / 2, { kind: 'pen', name: 'the animal pen', w: 10, d: 12, h: 1.1, roof: 'none', wall: 'timber', doors: [{ id: '', side: 0, offset: 0, width: 1.6, open: true }] });
  const near = v.build('garden', 29, 23, 0, { kind: 'fence', name: 'the garden', w: 20, d: 11, h: 1, roof: 'none', wall: 'open', doors: [{ id: '', side: 3, offset: 0, width: 1.6, open: true }] });
  const far = v.build('garden2', 50, 6, 0, { kind: 'fence', name: 'the long garden', w: 13, d: 16, h: 1, roof: 'none', wall: 'open', doors: [{ id: '', side: 3, offset: 0, width: 1.6, open: true }] });
  const well = v.build('well', 8, 1, 0, { kind: 'well', name: 'the well', w: 1.6, d: 1.6, h: 1, roof: 'slate', wall: 'stone' }), well2 = v.build('well2', -22, 20, 0, { kind: 'well', name: 'the lower well', w: 1.6, d: 1.6, h: 1, roof: 'slate', wall: 'stone' });
  v.build('banner', -9, -13, 0.3, { kind: 'banner', name: 'the banner', w: 0.4, d: 0.4, h: 5, roof: 'none', wall: 'open' });
  const landing = v.pier('the pier', bay);
  v.graves([[-46, -29, 0.9], [-44, -32, 0.9], [-42.2, -35, 0.9], [-48.5, -31.5, 0.9], [-46.5, -34.5, 0.9], [-44.7, -37.5, 0.9], [-51, -34, 0.9], [-49, -37, 0.9]]);
  v.level(0, -3, 5, 5, 0.35); v.level(-24, 13.4, 5, 3); v.level(-9, 24, 7, 6);
  v.settle();

  v.put(tower, 'bell', 0, 0, { up: 3.7, id: id + '.bell', anchor: 'tower.bell' });
  v.put(hall, 'shelf', -2.2, 3.1, { name: 'the lending shelf', anchor: 'hall.shelf' });
  v.put(hall, 'table', -2.6, -0.6, { name: 'the reading table', anchor: 'hall.table' }); v.put(hall, 'bench', -2.6, -1.5); v.put(hall, 'bench', -2.6, 0.4);
  v.put(hall, 'cabinet', 4.4, 0.8, { name: 'the west cabinet', anchor: 'hall.cabinet', lock: { key: id + '.cabinet', locked: true }, turn: -Math.PI / 2 });
  v.put(hall, 'chest', 3.9, 2.9, { name: 'the medicine chest', anchor: 'hall.medicine' });
  v.put(hall, 'desk', 1.6, 2.7, { name: 'the register desk', anchor: 'hall.desk' }); v.put(hall, 'stool', 1.6, 1.8); v.put(hall, 'hearth', -4.2, 2.7, { state: { burning: 0 } }); v.put(hall, 'firewood', -4.6, 1.8, { turn: Math.PI / 2, fuel: 8 });
  v.put(hall, 'lantern', -3.3, -0.4, { up: 0.76, fuel: 12 });
  v.put(clock, 'clock', 0, 1.4, { id: id + '.clock', anchor: 'clockroom.clock', special: { kind: 'clock', data: { silenced: true, resonator: true } } });
  v.put(clock, 'box', -1.1, 1.3, { name: 'a sealed box', anchor: 'clockroom.box', lock: { key: id + '.clock', locked: true } });
  for (const h of HOMES) v.furnish(h, homes.get(h.house)!);
  v.workshop(workshop); v.school(school); v.smithy(smithy); v.looms(looms); v.shrine(shrine); v.pen(pen); if (landing) v.landing(landing.st); v.play(-9, 24, 0.5);
  v.kitchen(kitchen, Math.round(heads * RESERVE * 0.14));
  v.storehouse(store, ['a sack of grain', 'a second sack of grain', 'a crate of dried roots', 'a tub of salted greens', 'a box of dried fish'], ['roots', 'grain', 'greens', 'flax'], Math.round(heads * RESERVE * 0.6));
  v.garden(near, ['greens', 'roots', 'greens', 'grain', 'roots', 'grain', 'grain', 'greens', 'roots']); v.garden(far, ['grain', 'grain', 'roots', 'grain', 'flax', 'roots', 'grain', 'flax', 'grain', 'roots', 'grain', 'grain']);
  for (let i = 0; i < 9; i++) v.plant('berries', 20.5 + i * 2.1, 30.4 + 0.5 * (i % 2), i % 3 ? 1 : 0.6); for (let i = 0; i < 6; i++) v.plant('berries', -40 + 0.6 * (i % 2), 16 + i * 1.7, 1); for (let i = 0; i < 7; i++) v.plant('herb', -16 + i * 1.3, -36 + 0.4 * (i % 2), i % 4 ? 1 : 0.5);

  v.outdoors('table', 0, -3, { id: id + '.commons', name: 'the shared table', shape: { type: 'box', size: [2.6, 0.76, 1] }, mass: 60, yaw: 0.35 });
  for (const [x, z] of [[-0.4, -4.05], [0.4, -1.95]] as const) v.outdoors('bench', x, z, { yaw: 0.35, shape: { type: 'box', size: [2.6, 0.45, 0.35] }, mass: 20 });
  for (let i = 0; i < 7; i++) v.outdoors('log', -25 + (i % 2) * 0.05, 12.6 + (i % 4) * 0.27, { up: i < 4 ? 0 : 0.23, yaw: 0.1, wet: 0.1 }); for (let i = 0; i < 6; i++) v.outdoors('plank', -23.4, 14.2 + (i % 3) * 0.24, { up: Math.floor(i / 3) * 0.045, yaw: 0.1 });
  for (let i = 0; i < 8; i++) v.outdoors('boulder', [-57, -42, 14, 40, 60, 57, -27, -8][i]!, [4, 36, 53, 36, -8, 24, 44, 52][i]!, { shape: { type: 'sphere', radius: 0.25 + 0.2 * chance(seed, i, 'b') } });
  v.outdoors('jar', 9.4, 2.1, { name: 'a water jar', state: { fill: 1 } }); v.outdoors('bucket', 6.7, 1.8, { state: { fill: 0 } });
  v.seatOutside(7.5, -3.4, [0, -3]); v.seatOutside(-5.5, 1.6, [0, -3]); v.seatOutside(-14.2, 22.2, [-9, 24]); if (landing) v.seatOutside(landing.at[0] + 4.5, landing.at[1] + 2, [Math.sin(bay) * 120, -Math.cos(bay) * 120]); v.seatOutside(-49, -24, [-80, -70]); v.seatOutside(43, 20, [90, 60]);

  const at = (name: string, out = 1.3): [number, number] => v.door(homes.get(name) ?? ({ hall, clock, workshop, kitchen, school, smithy, looms, store, shrine, pen, near, far } as Record<string, typeof hall>)[name]!, out);
  // The green and the ways that leave it.
  v.path(2.4, [-9, -9], [-2, -12], [7, -11], [13, -5], [13, 4], [6, 10], [-4, 10], [-9, 1], [-9, -9]);
  v.path(2, at('hall'), [-13, -17], [-9, -9]); v.path(1.6, at('clock'), [-24, -23.5], [-24.5, -16.5], [-15, -13.5], [-9, -9]); v.path(1.8, at('house1'), [3, -16], [2, -12]); v.path(1.8, at('kitchen'), [7, -11]);
  v.path(1.8, at('house3'), [21, -10], [13, -5]); v.path(1.8, at('house4'), [21, -7], [13, -5]); v.path(1.8, at('house10'), [39, -14], [21, -10]);
  v.path(2, at('store'), [19, 6.5], [13, 4]); v.path(1.8, at('near', 0.8), [16, 18], [13, 4]); v.path(1.8, at('far', 0.8), [40.5, 1.5], [30, 0.5], [19, 2.5], [13, 4]);
  v.path(2, at('school'), [8, 16], [6, 10]); v.path(1.8, [8, 16], [15.6, 24], at('pen', 0.8)); v.path(1.8, [-4, 10], [-3, 20], [-3, 30], [1, 37], at('house8'));
  v.path(2, at('workshop', 0.6), [-8.6, 7.6], [-9, 1]); v.path(1.8, at('house2'), [-18, -4], [-9, -4]); v.path(1.8, at('looms'), [-25, -14], [-15, -13.5]); v.path(1.6, at('house9'), [-38, -11.5], [-25, -14]); v.path(1.6, at('shrine'), [-26, -27], [-24, -23.5]);
  v.path(1.8, at('house5'), [-24, 5], [-18, -4]); v.path(1.8, at('smithy'), [-19, 22], [-7, 17], [-3.6, 14]); v.path(1.8, at('house6'), [-12, 28.4], [-3, 28]);
  v.path(2, [3, -16], [11, -24], [10, -34], ...(landing ? [landing.at] : [])); v.path(1.8, at('house7'), [10, -40]); v.path(1.5, at('shrine'), [-36, -30], [-43, -27]);
  v.lanterns([-6.6, -11.4], [9.6, -12.6], [15, -1.2], [8.6, 11.2], [-7, 12.4], [-11, -2], [4.6, -19.3], [9.7, 21.5], [23, -8.6], [-22, -2.3], [-20, 24], [8.2, -36.5], [18, 8.4], [-26.8, -16.3]);
  if (s.features?.includes('trees')) v.trees(22);
  return { target: [s.x - 1, terrain.height(s.x, s.z) + 1.2, s.z - 5], eye: [s.x + 9, terrain.height(s.x, s.z) + 18, s.z + 36] };
}
