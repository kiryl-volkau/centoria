// A windy village on terraces: a weaving hall, a reading house, homes with south walls, flax and grain.
import type { Meta } from '../state.ts';
import { chance } from '../util.ts';
import { RESERVE, type Settler, type Slot } from './settle.ts';

const HOMES: Slot[] = [
  { house: 'house1', at: [-16, -13], to: [-4, -5], roof: 'thatch', empty: 'the empty house by the hall' },
  { house: 'house2', at: [23, -15], to: [6, -6], roof: 'clay', empty: 'the empty house above the cliff' },
  { house: 'house3', at: [26, 1], to: [8, 1], roof: 'thatch', empty: 'the empty house on the east terrace' },
  { house: 'house4', at: [-34, -9], to: [-14, -4], roof: 'clay', empty: 'the empty house on the west terrace' },
  { house: 'house5', at: [-37, 8], to: [-26, 8], roof: 'thatch', empty: 'the empty house among the flax' },
  { house: 'house6', at: [1, 37], to: [0, 25], roof: 'clay', empty: 'the empty house on the low terrace' },
  { house: 'house7', at: [39, -18], to: [23, -9], roof: 'thatch', empty: 'the empty house on the windy edge' },
  { house: 'house8', at: [-50, -4], to: [-34, -3], roof: 'clay', empty: 'the empty house at the west end' },
];

export function terraceVillage(v: Settler): Meta['opening'] {
  const { id, s, seed } = v, heads = v.board.people.filter((p) => p.site === id).length, bay = s.bay ?? 3.7;
  const hall = v.build('hall', 0, -21, Math.PI, { kind: 'hall', name: 'the weaving hall', w: 11, d: 7, h: 3, roof: 'thatch', wall: 'plaster', hearth: true, doors: [{ id: '', side: 0, offset: 0, width: 1.6, open: true }], windows: [{ side: 0, offset: -3.4, lit: false }, { side: 0, offset: 3.4, lit: false }, { side: 2, offset: 0, lit: false }] });
  const lib = v.build('library', -20, 4, -Math.PI / 2, { kind: 'library', name: 'the reading house', w: 6, d: 5, h: 2.7, roof: 'clay', wall: 'plaster', doors: [{ id: '', side: 0, offset: 0, width: 1.2, open: false }], windows: [{ side: 1, offset: 0, lit: false }, { side: 3, offset: 0, lit: false }] });
  const homes = new Map(HOMES.map((h) => [h.house, v.dwelling(h)]));
  const workshop = v.build('workshop', -4, 17, 0.2, { kind: 'workshop', name: 'the workshop', w: 9, d: 6.5, h: 2.9, roof: 'slate', wall: 'open', doors: [{ id: '', side: 0, offset: 0, width: 7.5, open: true }], windows: [{ side: 2, offset: 0, lit: false }] });
  const store = v.build('store', 14, 13, Math.PI / 2, { kind: 'shed', name: 'the storehouse', w: 5.6, d: 4.4, h: 2.4, roof: 'thatch', wall: 'timber', doors: [{ id: '', side: 0, offset: 0, width: 1.4, open: false }] });
  const school = v.build('school', -23, 22, v.face([-23, 22], [-12, 12]), { kind: 'school', name: 'the school', w: 9, d: 7, h: 2.9, roof: 'thatch', wall: 'plaster', hearth: true, doors: [{ id: '', side: 0, offset: 0, width: 1.4, open: true }], windows: [{ side: 0, offset: -2.8, lit: false }, { side: 0, offset: 2.8, lit: false }, { side: 1, offset: 0, lit: false }] });
  const kitchen = v.build('kitchen', 13, -31, v.face([13, -31], [7, -20]), { kind: 'kitchen', name: 'the kitchen', w: 8, d: 6.2, h: 2.7, roof: 'clay', wall: 'plaster', hearth: true, doors: [{ id: '', side: 0, offset: -0.6, width: 1.5, open: true }], windows: [{ side: 0, offset: 2.4, lit: false }, { side: 1, offset: -0.6, lit: false }] });
  const smithy = v.build('smithy', 19, 33, v.face([19, 33], [8, 24]), { kind: 'smithy', name: 'the smithy', w: 6.6, d: 5.6, h: 2.6, roof: 'clay', wall: 'stone', doors: [{ id: '', side: 0, offset: 0, width: 3, open: true }], windows: [{ side: 1, offset: 0.2, lit: false }] });
  const shrine = v.build('shrine', -15, -33, v.face([-15, -33], [-7, -24]), { kind: 'shrine', name: 'the small shrine', w: 3.4, d: 3.6, h: 2.5, roof: 'thatch', wall: 'open', doors: [{ id: '', side: 0, offset: 0, width: 2.4, open: true }] });
  const pen = v.build('pen', -44, 26, v.face([-44, 26], [-30, 26]), { kind: 'pen', name: 'the animal pen', w: 9, d: 11, h: 1.1, roof: 'none', wall: 'stone', doors: [{ id: '', side: 0, offset: 0, width: 1.6, open: true }] });
  const near = v.build('garden', 31, 20, 0, { kind: 'fence', name: 'the garden', w: 17, d: 12, h: 1, roof: 'none', wall: 'open', doors: [{ id: '', side: 3, offset: 0, width: 1.6, open: true }] });
  const far = v.build('garden2', 46, 0, 0, { kind: 'fence', name: 'the flax terrace', w: 12, d: 15, h: 1, roof: 'none', wall: 'open', doors: [{ id: '', side: 3, offset: 4, width: 1.6, open: true }] });
  const ring = s.features?.includes('ring') ? v.build('ring', -36, -25.5, v.face([-36, -25.5], [-26, -14]), { kind: 'pen', name: 'the fighting ring', w: 9, d: 9, h: 0.9, roof: 'none', wall: 'stone', doors: [{ id: '', side: 0, offset: 0, width: 1.8, open: true }] }) : undefined;
  v.build('well', 6, -1, 0, { kind: 'well', name: 'the well', w: 1.6, d: 1.6, h: 1, roof: 'thatch', wall: 'stone' });
  v.build('banner', -3.2, -13.4, 0, { kind: 'banner', name: 'the woven banner', w: 0.4, d: 0.4, h: 5, roof: 'none', wall: 'open' });
  const post = v.build('tower', 10, -21, 0, { kind: 'belltower', name: 'the bell post', w: 2.6, d: 2.6, h: 3.8, roof: 'thatch', wall: 'open' });
  const landing = v.pier('the landing', bay);
  v.graves([[-25, -33, 0.6], [-23.5, -36, 0.6], [-28, -34.5, 0.6], [-26.4, -37.6, 0.6], [-31, -36, 0.6], [-29.5, -39, 0.6]]);
  v.level(-1, -4, 5, 5, -0.2); v.level(-13, 21.3, 3, 2); v.level(-13, 34, 7, 6);
  v.settle();

  v.put(hall, 'loom', -3.2, 1.2, { anchor: 'hall.loom' }); v.put(hall, 'loom', 3.2, 1.2); v.put(hall, 'bench', -3.2, 0.1); v.put(hall, 'bench', 3.2, 0.1);
  v.put(hall, 'table', 0, -0.4, { anchor: 'hall.table' }); v.put(hall, 'hearth', 0, 3, { state: { burning: 0 } }); v.put(hall, 'firewood', 1.2, 3.1, { fuel: 8 }); v.put(hall, 'cabinet', 5, 2.4, { name: 'the ledger cabinet', anchor: 'hall.cabinet', turn: -Math.PI / 2 }); v.put(hall, 'chest', -4.7, 2.9, { name: 'the care chest', anchor: 'hall.medicine' });
  v.put(hall, 'cloth', -2.6, 2.7); v.put(hall, 'cloth', -2.6, 2.7, { up: 0.03 }); v.put(hall, 'lantern', 0, -0.4, { up: 0.76, fuel: 12 });
  const yarn = v.put(hall, 'shelf', -5.2, 0.2, { turn: Math.PI / 2, name: 'the yarn shelf', anchor: 'hall.yarn' }); v.yarn(yarn);
  if (s.features?.includes('arms')) v.put(hall, 'shelf', 5.2, -1.6, { turn: -Math.PI / 2, name: 'the weapon wall', holds: 24, shape: { type: 'box', size: [1.8, 1.9, 0.35] }, anchor: 'hall.wall' });
  if (ring) v.ring(ring);
  v.put(lib, 'shelf', -1.4, 2.1, { name: 'the lending shelf', anchor: 'hall.shelf' }); v.put(lib, 'shelf', 1.2, 2.1, { name: 'the back shelf', anchor: 'library.back' }); v.put(lib, 'table', 0, -0.2, { anchor: 'library.table' }); v.put(lib, 'stool', -0.8, -1.1); v.put(lib, 'stool', 0.8, -1.1); v.put(lib, 'lantern', 0.7, -0.1, { up: 0.76, fuel: 12 });
  for (const h of HOMES) v.furnish(h, homes.get(h.house)!);
  v.workshop(workshop); v.school(school); v.smithy(smithy); v.shrine(shrine); v.pen(pen); if (landing) v.landing(landing.st); v.play(-13, 34, -0.4);
  v.put(post, 'bell', 0, 0, { up: 2.2, id: id + '.bell', shape: { type: 'cylinder', radius: 0.32, length: 0.6 }, mass: 150, anchor: 'tower.bell' });
  v.kitchen(kitchen, Math.round(heads * RESERVE * 0.14));
  v.storehouse(store, ['a sack of grain', 'a tub of salted greens', 'a crate of dried roots', 'a box of dried fish'], ['grain', 'flax', 'roots', 'greens'], Math.round(heads * RESERVE * 0.6));
  v.garden(near, ['grain', 'grain', 'roots', 'greens', 'roots', 'greens', 'grain', 'roots', 'grain']); v.garden(far, ['flax', 'grain', 'grain', 'flax', 'roots', 'grain', 'flax', 'grain', 'roots', 'grain', 'flax']);
  for (let i = 0; i < 7; i++) v.plant('berries', 24.5 + i * 2.1, 28.4 + 0.5 * (i % 2), i % 3 ? 1 : 0.6); for (let i = 0; i < 6; i++) v.plant('herb', -28 + i * 1.3, -20 + 0.4 * (i % 2), i % 4 ? 1 : 0.5); for (let i = 0; i < 16; i++) v.plant('flax', -46 + (i % 4) * 1.1, 9 + Math.floor(i / 4) * 1.1, 0.4 + 0.6 * chance(seed, i, 'fx'));

  v.outdoors('table', -1, -4, { id: id + '.commons', name: 'the shared table', shape: { type: 'box', size: [2.4, 0.76, 1] }, mass: 55, yaw: -0.2 });
  for (const [x, z] of [[-1.2, -5.05], [-0.8, -2.95]] as const) v.outdoors('bench', x, z, { yaw: -0.2, shape: { type: 'box', size: [2.2, 0.45, 0.35] }, mass: 18 });
  for (let i = 0; i < 3; i++) v.outdoors('log', -13, 21 + i * 0.27, { shape: { type: 'cylinder', radius: 0.09, length: 2 }, material: 'driftwood', name: 'a driftwood log' }); for (let i = 0; i < 6; i++) v.outdoors('clay_lump', 9 + (i % 3) * 0.35, 23 + Math.floor(i / 3) * 0.35); for (let i = 0; i < 3; i++) v.outdoors('rope', -13.6 + i * 0.5, 22.4);
  for (let i = 0; i < 9; i++) v.outdoors('boulder', [-54, -49, -24, 44, 54, 40, -39, 7, 27][i]!, [-14, 14, 40, 36, -14, -27, 36, 49, -29][i]!, { shape: { type: 'sphere', radius: 0.22 + 0.2 * chance(seed, i, 'sb') } });
  v.outdoors('jar', 7.3, 0.2, { name: 'a water jar', state: { fill: 1 } }); v.outdoors('bucket', 4.8, 0.3, { state: { fill: 0 } });
  v.seatOutside(5.8, -5.6, [-1, -4]); v.seatOutside(-9.2, -3.4, [-1, -4]); v.seatOutside(-7, 30.5, [-13, 34]); if (landing) v.seatOutside(landing.at[0] + 4, landing.at[1] - 2, [Math.sin(bay) * 120, -Math.cos(bay) * 120]); v.seatOutside(33, -24, [80, -60]);

  const at = (name: string, out = 1.3): [number, number] => v.door(homes.get(name) ?? ({ hall, lib, workshop, kitchen, school, smithy, store, shrine, pen, near, far, ...(ring ? { ring } : {}) } as Record<string, typeof hall>)[name]!, out);
  v.path(2.3, [-5, -9], [5, -9], [10, -3], [7, 5], [-3, 7], [-9, 0], [-5, -9]);
  v.path(2, at('hall'), [0, -12], [0, -9]); v.path(1.8, at('kitchen'), [13.4, -22], [12.4, -15.5], [5, -9]); v.path(1.8, at('house1'), [-5, -9]); v.path(1.8, at('house2'), [13, -9], [5, -9]); v.path(1.8, at('house3'), [15, 1], [10, -3]);
  v.path(1.8, at('lib'), [-9, 2]); v.path(1.8, at('house4'), [-22, -5], [-9, -1]); v.path(1.8, at('house5'), [-30, 8], [-27, -5.5]); v.path(2, at('workshop', 0.6), [-3, 7]);
  v.path(1.8, at('store'), [7, 12], [5, 5.4]); v.path(1.8, at('near', 0.8), [21, 19], [10, 18], [7, 12]); v.path(1.8, at('far', 0.8), [35, 7.5], [20, 7], [7, 5]);
  v.path(1.8, at('school'), [-13, 11], [-8, 3]); v.path(1.8, [7, 12], [7, 24], [4, 28], at('house6')); v.path(1.8, at('smithy'), [7, 24]); v.path(1.6, [4, 28], [-6, 27], [-13, 29.4], [-22, 30], at('pen', 0.8));
  v.path(1.6, at('shrine'), [-8, -25], [-6.6, -16], [-5, -9]); v.path(1.5, at('shrine'), [-13.5, -28.2], [-19, -28.8], [-24, -31]); if (landing) v.path(1.8, [-22, 30], landing.at);
  v.path(1.8, at('house7'), [23, -8.5], [13, -9]); v.path(1.6, at('house8'), [-41, 1], [-30, 1], [-27.5, 0]); if (ring) v.path(1.8, at('ring', 0.8), [-24, -14], [-22, -5]);
  v.lanterns([-7.2, -7.4], [8.1, -10.2], [11.1, -0.7], [-10.6, 1.6], [2.4, 8], [1.7, -14], [17, -10.4], [-24, -6.6], [-13.6, 13.5], [8.6, 21], [22, 5.6], [-24.4, 31.4]);
  return undefined;
}
