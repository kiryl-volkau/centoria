// Places without inhabitants: an old ruin and a forested landfall.
import { chance, turn } from '../util.ts';
import type { Settler } from './settle.ts';

export function ruin(v: Settler): void {
  const { id, s, seed, terrain, anchors } = v;
  v.build('court', 0, 0, 0.2, { kind: 'ruin_hall', name: 'the broken court', w: 14, d: 11, h: 2.4, roof: 'none', wall: 'stone', wear: 0.8, doors: [{ id: '', side: 0, offset: 1, width: 3, open: true }, { id: '', side: 1, offset: -2, width: 2.2, open: true }] });
  const tower = v.build('tower', -15, -9, 0.4, { kind: 'ruin_tower', name: 'the leaning tower', w: 4.6, d: 4.6, h: 7, roof: 'none', wall: 'stone', wear: 0.6, doors: [{ id: '', side: 0, offset: 0, width: 1.2, open: true }] });
  const archive = v.build('archive', 13, -10, 0.2, { kind: 'archive', name: 'the hollow under the court', w: 9, d: 7, h: 2.6, roof: 'none', wall: 'stone', wear: 0.55, doors: [{ id: '', side: 0, offset: 0, width: 1.3, open: false, locked: true }, { id: '', side: 1, offset: 1, width: 0.9, open: true }], keyed: 'mechanism' });
  for (let i = 0; i < 5; i++) v.build('wall' + i, [-9, 9, 20, -24, 4][i]!, [12, 10, 4, 4, -20][i]!, i * 0.8, { kind: 'ruin_wall', name: 'a fallen wall', w: 5 + i, d: 0.6, h: 1.4 + 0.3 * (i % 3), roof: 'none', wall: 'stone', wear: 0.85 });
  v.settle();
  v.put(tower, 'bell', 0, 0, { up: 4.6, id: id + '.bell', name: 'a cracked bell', wear: 0.5 }); anchors.set(id + '.tower.loft', { pos: tower.pos, inside: tower.id });
  const front = turn(1.6, -4.4, archive.yaw);
  v.thing('counterweight', [archive.pos[0] + front[0], archive.pos[1] + 0.8, archive.pos[2] + front[1]], { id: id + '.counterweight', special: { kind: 'counterweight', data: { door: archive.id + '.door1', raised: false, force: 900 } } });
  v.outdoors('lever', 5.5, -4.6, { wear: 0.7, name: 'a cracked iron lever' });
  v.put(archive, 'drawer', -3.6, 2.6, { anchor: 'archive.drawer1' }); v.put(archive, 'drawer', -2.4, 2.6, { anchor: 'archive.drawer2' }); v.put(archive, 'shelf', 2.8, 3, { name: 'a stone shelf', anchor: 'archive.shelf', material: 'stone' });
  v.put(archive, 'cradle', 1, 0.4, { id: id + '.cradle', anchor: 'archive.cradle', special: { kind: 'cradle', data: { charge: 12, stored: null, sand: 'smooth sand' } } });
  v.put(archive, 'drum', -1, -1.6, { anchor: 'archive.drum', special: { kind: 'drum', data: { strip: ['two bell strokes, close together'] } } });
  v.put(archive, 'resonator', 3.6, -1.8, { wear: 0.6 }); anchors.set(id + '.archive.floor', { pos: archive.pos, inside: archive.id });
  v.outdoors('relief', 0.6, -4.9, { id: id + '.relief', yaw: 0.2 }); anchors.set(id + '.court', { pos: [s.x, terrain.height(s.x, s.z), s.z] }); anchors.set(id + '.warmstone', { pos: [s.x - 18, terrain.height(s.x - 18, s.z + 16), s.z + 16] });
  v.path(3, [0, 24], [0, 8], [2, -4], [11, -6]);
  // Loose stones keep off every wall and the path, whatever the seed. Inside, only the open court has room for them.
  const walled = (x: number, z: number): boolean => { for (const st of v.store.t.structure.values()) { const [a, b] = turn(s.x + x - st.pos[0], s.z + z - st.pos[2], -st.yaw), out = Math.max(Math.abs(a) - st.w / 2, Math.abs(b) - st.d / 2); if (out < 0.7 && (st.kind !== 'ruin_hall' || out > -0.7)) return true; } return false; };
  for (let i = 0; i < 12; i++) { const x = -26 + 52 * chance(seed, i, 'rx'), z = -24 + 48 * chance(seed, i, 'rz'); if (Math.hypot(x - 0.6, z + 4.9) > 2 && Math.hypot(x - 5.5, z + 4.6) > 2 && !walled(x, z) && terrain.cover(s.x + x, s.z + z) !== 4) v.outdoors('boulder', x, z, { shape: { type: 'sphere', radius: 0.18 + 0.25 * chance(seed, i, 'rr') } }); }}
export function forest(v: Settler): void { v.outdoors('boulder', 4, -6, { name: 'a spring between stones', fixed: true, special: { kind: 'water', data: {} }, shape: { type: 'sphere', radius: 0.5 } }); }
