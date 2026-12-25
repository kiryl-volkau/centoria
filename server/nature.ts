// Weather on ground and goods, fire, growth, tides and the few beings that are not people.
import { DAY, HOUR, MINUTE, SECOND, type Id, type Vec3 } from '../shared/units.ts';
import { COVER } from '../shared/scene.ts';
import type { Cell, Person, Plant, Site, Structure, Thing } from './state.ts';
import type { World } from './world.ts';
import { UPTAKE, extents } from './catalog.ts';
import { growWild } from './found.ts';
import { wildRest } from './land.ts';
import { cellId, conduct, harm, impact, wake } from './life.ts';
import { cap, ignite, stacked, travel, arrive } from './verbs.ts';
import { spawn } from './matter.ts';
import { rest } from './graves.ts';
import { tellApart } from './names.ts';
import { heirs } from './village.ts';
import { handedDay } from './arts.ts';
import { strays, wild } from './crossing.ts';
import { roamed } from './roam.ts';
import { abroad, beacons, glimpse, washed } from './lore.ts';
import { animalTick, isBeast } from './animals.ts';
import { KNOWN } from './animals-switch.ts';
import { monsterTick } from './changed.ts';
import { kindled } from './gifted.ts';
import { sickness } from './illness.ts';
import { chance, clamp, dist2 } from './util.ts';
import { ROOMS } from './rooms-switch.ts';
import { masteryDay } from './mastery.ts';
import { formsDay } from './forms.ts';
import { burnt } from './works.ts';
import { GREAT } from '../shared/works.ts';

/** Thin loose things can slip through the ground when they are struck. Lay them back on top of it. */
export function surface(w: World, t: Thing): boolean {
  if (t.held || t.inside || t.fixed) return false; const h = w.terrain.height(t.pos[0], t.pos[2]); if (t.pos[1] > h - 0.5) return false;
  w.physics.setVelocity(t.id, [0, 0, 0]); t.pos = [t.pos[0], h + extents(t.shape)[1] / 2 + 0.05, t.pos[2]]; t.quat = [0, 0, 0, 1]; w.physics.sync(t.id, false); w.touchThing(t); return true;
}
const STEP = 10 * MINUTE;
const storms = new WeakMap<World, boolean>();
export function weatherTick(w: World): void {
  const m = w.store.meta, before = w.space.tide, h = STEP / HOUR; w.space.tide = w.physics.tide = w.weather.tide(w.now); if ((before > -0.35) !== (w.space.tide > -0.35)) w.space.rebuild();
  const wet = new Map<Id, number>(); let rain = false;
  for (const s of m.sites) {
    const a = w.weather.at(w.now, s.x, s.z); s.snow = clamp(s.snow + a.snow * 0.05 * h - Math.max(0, a.temperature) * 0.006 * h, 0, 1.2); s.wetness = clamp(s.wetness + a.rain * 0.9 * h - (0.05 + Math.max(0, a.temperature) * 0.006 + a.windSpeed * 0.004) * h, 0, 1); wet.set(s.id, a.rain > 0.05 ? a.rain : -(0.03 + a.windSpeed * 0.006 + Math.max(0, a.temperature) * 0.004)); rain ||= a.rain > 0.05;
    const storm = a.cloud > 0.8 ? Math.max(a.rain, a.snow * 0.5) : 0, hit = w.weather.strike(Math.floor(w.now / STEP), s.id, storm, s.x, s.z, s.radius); if (hit) w.store.after(hit.delay, 'lightning', { x: hit.x, z: hit.z });
  }
  const near = (x: number, z: number): Site | undefined => m.sites.find((s) => Math.hypot(s.x - x, s.z - z) < s.radius * 1.5);
  for (const t of w.store.t.thing.values()) {
    if (t.pos[1] < -30 && !t.gone) surface(w, t);
    // Rain falls into whatever stands open under it. A barrel under the eaves gets what runs off the roof as well.
    if (rain && t.state?.fill !== undefined && t.state.fill < 1 && !t.gone && !t.held && !t.inside && ['barrel', 'bucket', 'jar'].includes(t.model) && !w.space.sheltered(t.pos[0], t.pos[2]) && !w.contents(t).length) { const s = near(t.pos[0], t.pos[2]), r = s ? wet.get(s.id)! : 0; if (r > 0) { const was = t.state.fill, fill = clamp(was + r * h * (t.name === 'a rain barrel' ? 0.3 : 0.02), 0, 1); t.state = { ...t.state, fill }; if (Math.floor(fill * 8) !== Math.floor(was * 8)) w.touchThing(t); else w.store.touch('thing', t.id); } }
    // Dry goods in dry air, and whatever is put away, need no look at all.
    if (t.gone || !UPTAKE[t.material] || t.wet <= 0 && (!rain && t.pos[1] > 1 || t.inside)) continue; const pos = t.held || t.inside ? w.posOfThing(t) : t.pos; let d: number;
    if (!t.held && !t.inside && pos[1] < w.space.surface(pos[0], pos[2]) + 0.05 && w.terrain.height(pos[0], pos[2]) < w.space.surface(pos[0], pos[2]) - 0.1) d = 0.25; else { const s = near(pos[0], pos[2]), r = s ? wet.get(s.id)! : -0.04; if (r > 0 && t.wet >= 1) continue; const roof = !!t.inside || w.space.sheltered(pos[0], pos[2]); d = r > 0 ? (roof ? -0.01 : r * 0.14) : r * (roof ? 0.5 : 1); }
    const next = clamp(t.wet + d, 0, 1); if (Math.abs(next - t.wet) > 0.004) { const jump = Math.floor(next * 8) !== Math.floor(t.wet * 8); t.wet = next; if (jump) w.touchThing(t); }
  }
  for (const id of [...w.store.near.glow]) {
    const t = w.thing(id); if (!t || t.device) continue;
    if ((t.state?.burning ?? 0) > 0) { t.fuel = Math.max(0, (t.fuel ?? 0) - h * 1.6); if (t.fuel <= 0) t.state = { ...t.state, burning: 0 }; w.touchThing(t); }
    if ((t.state?.lit ?? 0) > 0 && t.model === 'lantern') { t.fuel = Math.max(0, (t.fuel ?? 0) - h); if (t.fuel <= 0) { t.state = { ...t.state, lit: 0 }; w.touchThing(t); } else w.store.touch('thing', id); }
  }
  // A storm is news once, when it comes up.
  if (w.terrain.wide) { farStorms(w); roamed(w); } const a = w.weather.at(w.now, 0, 0), storm = !w.terrain.wide && (a.rain > 0.75 || a.windSpeed > 13); if (storm && !storms.get(w)) for (const p of w.humans()) { const q = w.at(p); if (!w.space.sheltered(q[0], q[2])) w.interrupt(p, 'weather_change'); } if (storm && !storms.get(w)) washed(w); storms.set(w, storm); beacons(w);
  for (const p of w.living()) if (!p.being) { const q = w.at(p); for (const l of w.terrain.landsNear(q[0], q[2])) reveal(w, l.id); } w.store.after(STEP, 'weather', {}, 3);
}
const blowing = new WeakMap<World, Set<Id>>();
/** On endless land every place has a storm of its own. */
function farStorms(w: World): void {
  const on = blowing.get(w) ?? blowing.set(w, new Set()).get(w)!; let fresh = false;
  for (const s of w.store.meta.sites) { const a = w.weather.at(w.now, s.x, s.z), storm = a.rain > 0.75 || a.windSpeed > 13; if (!storm) { on.delete(s.id); continue; } if (on.has(s.id)) continue; on.add(s.id); fresh = true; for (const p of w.humans()) { const q = w.at(p); if (Math.hypot(q[0] - s.x, q[2] - s.z) < s.radius * 1.6 && !w.space.sheltered(q[0], q[2])) w.interrupt(p, 'weather_change'); } }
  if (fresh) washed(w);
}
/** Give regional coast its plants and a stable record the first time somebody comes near. */
function reveal(w: World, id: Id): void {
  if (w.store.meta.sites.some((s) => s.id === id)) return;
  const l = w.terrain.landsNear(0, 0).find((x) => x.id === id) ?? [...w.living()].flatMap((p) => w.terrain.landsNear(w.at(p)[0], w.at(p)[2])).find((x) => x.id === id); if (!l) return;
  w.store.meta.sites.push({ id, label: 'unnamed coast', x: l.x, z: l.z, radius: l.radius, style: l.style, settled: false, snow: 0, wetness: 0.3, names: [] }); growWild(w.store, w.terrain, l, w.seed);
}

// ---------------------------------------------------------------- growth
const TREES = new Set<Plant['kind']>(['pine', 'birch']);
const ROOTED = 0.99;
/** A felled tree leaves its roots. After some days they sprout, and within weeks a tree stands there again. */
export function regrow(w: World, l: Plant): void {
  if (l.kind === 'stump') {
    // A stump comes from the axe or the fire fully grown. Just below that means its roots are already at work.
    if (l.growth !== ROOTED) { l.growth = ROOTED; l.plantedT = w.now; l.ripeT = Math.round(w.now + (4 + 4 * chance(l.id, 'wake')) * DAY); w.store.touch('plant', l.id); return; } if (w.now < l.ripeT) return;
    const c = w.terrain.cover(l.x, l.z); if (c === COVER.floor || c === COVER.path || c === COVER.soil || w.space.insideOf(l.x, l.z)) return void w.store.drop('plant', l.id);
    const style = w.store.meta.sites.find((s) => s.id === l.island)?.style; l.kind = style === 'terrace' || style === 'cliff' || chance(l.id, 'kind') > 0.88 ? 'birch' : 'pine'; l.plantedT = w.now; l.ripeT = Math.round(w.now + (18 + 14 * chance(l.id, 'grow')) * DAY); l.growth = 0.3; l.scale = 0.25; l.ripe = false; l.yields = 0; w.store.touch('plant', l.id); return;
  }
  const f = clamp((w.now - l.plantedT) / (l.ripeT - l.plantedT), 0, 1); if (0.3 + 0.7 * f - l.growth < 0.03 && f < 1) return; l.growth = f >= 1 ? 1 : 0.3 + 0.7 * f; l.scale = 0.25 + (0.45 + 0.75 * chance(l.id, 'full')) * f; w.store.touch('plant', l.id);
}
/** Once a day. Old answers are let go after three years, the dead come to rest, and namesakes are told apart. */
function clear(w: World): void {
  const day = Math.floor(w.now / DAY); if (day === cleared.get(w)) return; cleared.set(w, day); for (const o of [...w.store.t.offer.values()]) if (o.state !== 'open' && w.now - o.t > 3 * w.year) w.store.drop('offer', o.id);
  // Of the dead nothing is taken away. Hands that have learned all there is learn no more.
  for (const p of w.store.t.person.values()) if (p.being) continue; else if (p.alive) { for (const k in p.skills) if (p.skills[k]! > 100) p.skills[k] = 100; }  strays(w); for (const t of w.store.t.thing.values()) if (t.model === 'firewood' && !t.gone && Math.max(...extents(t.shape)) > 1.3) stacked(w, t);
  rest(w); tellApart(w);
}
const cleared = new WeakMap<World, number>();
export function growTick(w: World): void {
  for (const p of [...w.store.t.plant.values()]) {
    if (p.kind === 'stump' || TREES.has(p.kind) && p.growth < 1) regrow(w, p);
    else if (p.growth < 1 && p.ripeT > p.plantedT) { const g = clamp((w.now - p.plantedT) / (p.ripeT - p.plantedT), 0.02, 1); if (g - p.growth > 0.04 || g >= 1) { p.growth = g; w.store.touch('plant', p.id); } }
  }
  wildRest(w); heirs(w); abroad(w); clear(w); handedDay(w); masteryDay(w); formsDay(w); w.store.after(3 * HOUR, 'grow', {}, 7);
}
/** The date may have moved since this was set, so an early call means nothing. */
export function ripen(w: World, id: Id): void { const p = w.store.t.plant.get(id); if (!p || p.ripe || p.ripeT > w.now || TREES.has(p.kind) || p.kind === 'stump') return; p.ripe = true; p.growth = 1; w.store.touch('plant', id); }

// ---------------------------------------------------------------- storm and fire
export function lightning(w: World, x: number, z: number): void {
  const pos: Vec3 = [x, Math.max(0, w.terrain.height(x, z)), z]; w.effect({ kind: 'lightning', pos }); w.effect({ kind: 'sound', sound: 'thunder', pos, loudness: 1 }); let tree: Plant | undefined; for (const p of w.store.t.plant.values()) if (TREES.has(p.kind) && Math.abs(p.x - x) < 9 && Math.hypot(p.x - x, p.z - z) < 9 && (!tree || p.scale > tree.scale)) tree = p;
  const seq = w.happen({ kind: 'weather.lightning', filter: 'places', text: 'Lightning struck' + (tree ? ' a ' + tree.kind : ''), pos }, { sight: 120, sound: 900, tell: (_p, seen) => (seen ? 'Lightning strikes close by.' : 'Thunder rolls.'), interrupt: 'loud_sound' }), land = w.space.islandOf(x, z); if (land && wild(w, land)) glimpse(w, land, pos, true);
  if (tree) { tree.scale *= 0.75; w.store.touch('plant', tree.id); if (![...w.around([tree.x, tree.y, tree.z], 60)].some((t) => t.name === 'a split branch')) spawn(w, 'log', [tree.x + 1, tree.y + 0.4, tree.z], { name: 'a split branch', shape: { type: 'cylinder', radius: 0.07, length: 2.2 }, wear: 0.3 }); if ((w.store.meta.sites.find((s) => Math.hypot(s.x - x, s.z - z) < s.radius * 1.4)?.wetness ?? 1) < 0.6) ignite(w, tree.x, tree.z, 0.3, undefined, seq); }
  for (const p of [...w.living()]) { const a = w.at(p), d = dist2(a, pos); if (d < 3 && !w.space.sheltered(a[0], a[2])) impact(w, p, 800 * (1 - d / 3) + 80, 'torso', 'lightning', seq); }
}
/** Ground that has burned keeps nothing to burn for a while. */
type Burnt = Cell & { burntT?: number };
const TINDER = new Map<number, number>([[COVER.grass, 0.22], [COVER.forest, 0.45], [COVER.meadow, 0.22], [COVER.floor, 0.4]]);
const FRONT = 26;
/** How much of the flames somebody has had since they last felt it. */
const singed = new WeakMap<Person, { dose: number; t: number }>();
/** Flames burn by the time spent in them, not by how long ago a body was last looked at. A run through them costs little, some minutes in them cost a life. */
function scorch(w: World, p: Person, c: Cell): void {
  if (p.being || p.visitor) return; const s = singed.get(p) ?? { dose: 0, t: w.now }; if (w.now - s.t > 2 * MINUTE) s.dose = 0; s.dose += c.fire * 0.07; s.t = w.now; singed.set(p, s); if (s.dose < 0.1) return; const dose = s.dose; s.dose = 0; harm(w, p, 'torso', dose, 'burns', c.event);
}
/** Whether smoke, heat or noise gets through to a sleeper just now. It takes longer from further off, and with the very young, the old, the ill and the worn out. */
const roused = (w: World, p: Person, c: Cell, d: number): boolean => { const age = w.age(p); return chance(p.id, c.id, w.now, 'smoke') < (d < 7 ? 0.08 + 0.35 * c.fire : 0.015 + 0.06 * c.fire) * (age < 10 || age > 70 ? 0.6 : 1) * (sickness(p) > 0.3 || p.body.energy < 12 ? 0.6 : 1); };
/** A building on fire: how worn it was before, since when, and by whom or what it began. Kept in memory only. */
interface Blaze { from: number; t: number; end: number; by?: Id; event?: number }
const blazes = new WeakMap<World, Map<Id, Blaze>>();
/** The fire in a building is out. Those who live there and those who saw it keep it in mind, and look differently at whoever it came from. */
function burnedOut(w: World, st: Structure, b: Blaze): void {
  if (st.wear - b.from < 0.06) return; const gone = st.wear > 0.8, lived = w.humans().filter((q) => q.home === st.id);
  w.happen({ kind: 'house.burned', filter: 'places', text: cap(st.name) + (gone ? ' burned out' : ' was damaged by fire'), pos: st.pos, ...(b.event ? { parent: b.event } : {}) }, { sight: 60, tell: (q) => (q.home === st.id ? null : cap(w.structureName(st, q)) + (gone ? ' has burned. Little of it is left.' : ' has burned, but it still stands.')), salience: 0.6, cues: ['fire', st.name] });
  for (const q of lived) w.remember(q, 'The house I live in burned. ' + (gone ? 'Little of it is left.' : 'It still stands, but part of it is charred.'), { salience: 0.85, cues: ['fire', 'home', st.name] });
  const by = w.person(b.by); if (by && !by.visitor) kindled(w, by, b.t, st.name, lived);
}
/** Coarse cells: heat, fuel, moisture and ventilation decide spread. A fire usually dies out by itself, a dry wind makes it dangerous, and bare ground stops it. */
export function fireTick(w: World): void {
  const alight = [...w.store.t.cell.values()].filter((c) => c.fire > 0) as Burnt[], houses = blazes.get(w) ?? blazes.set(w, new Map()).get(w)!; let going = 0; const folk = w.living().map((p) => ({ p, at: w.at(p) }));
  for (const c of alight) {
    const site = w.store.meta.sites.find((s) => Math.hypot(s.x - c.x, s.z - c.z) < s.radius * 1.5), a = w.weather.at(w.now, c.x, c.z), damp = clamp((site?.wetness ?? 0.3) + a.rain * 1.4 + (site?.snow ?? 0) * 3, 0, 1.5), h = w.terrain.height(c.x, c.z), st = w.space.insideOf(c.x, c.z);
    c.fuel -= 0.006 * c.fire; c.fire = clamp(c.fire + 0.02 * (1 - damp * 1.6) * (0.6 + a.windSpeed / 10) - (c.fuel <= 0 ? 0.12 : 0), 0, h < 0 ? 0 : 1); c.heat = clamp(c.fire * 85, 0, 90); w.store.touch('cell', c.id);
    if (c.fire <= 0) { if (c.fuel <= 0.02) { c.fuel = 0; c.burntT = w.now; } w.store.after(c.burntT ? 2 * DAY : 10 * MINUTE, 'cool', { cell: c.id }); continue; } going++;
    for (const t of [...w.around([c.x, 0, c.z], 3.1)]) {
      if (t.inside || Math.abs(t.pos[0] - c.x) > 2.2 || Math.abs(t.pos[2] - c.z) > 2.2 || !['pine', 'driftwood', 'fiber', 'cloth', 'paper', 'food', 'leather'].includes(t.material)) continue; t.wet = Math.max(0, t.wet - 0.05 * c.fire); if (t.wet >= 0.2) continue;
      // What is charred through feeds no fire any more.
      if (t.fixed && t.wear >= 0.95) continue; t.wear = clamp(t.wear + (t.fixed ? 0.008 : 0.016) * c.fire, 0, t.fixed ? 0.95 : 1); c.fuel = Math.min(0.6, c.fuel + 0.003); if (t.wear >= 1) { w.store.emit({ kind: 'thing.burned', filter: 'work', text: cap(t.name) + ' burned', things: [t.id], pos: t.pos, ...(c.event ? { parent: c.event } : {}) }); w.destroy(t, 'burned'); } else w.touchThing(t);
    }
    if (st && GREAT.has(st.kind)) { if (c.fire > 0.3) { /* Floors, panelling and rafters feed it, however thick the walls are. */ if (st.roof !== 'none' && (st.charred ?? 0) < 0.9) c.fuel = Math.min(0.6, c.fuel + 0.0042 * c.fire); burnt(w, st, 0.0012 * c.fire); } } else if (st && (st.plan || st.wall !== 'stone') && c.fire > 0.3) { const b = houses.get(st.id); if (b) b.end = w.now; else houses.set(st.id, { from: st.wear, t: w.now, end: w.now, ...(c.by ? { by: c.by } : {}), ...(c.event ? { event: c.event } : {}) }); if (st.wear < 0.95) c.fuel = Math.min(0.6, c.fuel + 0.002 * c.fire); if (st.plan) ROOMS.burned?.(w, st, 0.0012 * c.fire); else st.wear = clamp(st.wear + 0.0012 * c.fire, 0, 0.95); w.store.touch('structure', st.id); }
    if (c.fire > 0.5) for (const l of w.store.t.plant.values()) if (Math.abs(l.x - c.x) < 2.2 && Math.abs(l.z - c.z) < 2.2 && l.kind !== 'stump' && chance(l.id, w.now) < 0.02) { l.kind = 'stump'; l.ripe = false; l.growth = 1; l.plantedT = l.ripeT = 0; c.fuel = Math.min(0.6, c.fuel + 0.12); w.store.touch('plant', l.id); }
    // The larger a fire already is, the more of what is around it has burned.
    if (c.fire > 0.45 && chance(c.id, w.now) < 0.013 * (1 - damp) * (1 + a.windSpeed / 6) * clamp(1 - alight.length / FRONT, 0, 1)) { const b = a.windBearing + (chance(c.id, w.now, 'd') - 0.5) * 2.4; spread(w, c, c.x + Math.sin(b) * 4, c.z - Math.cos(b) * 4); }
    for (const { p, at } of folk) {
      if (!p.alive) continue; const dx = Math.abs(at[0] - c.x), dz = Math.abs(at[2] - c.z);
      if (dx < 2 && dz < 2 && c.fire > 0.2) { scorch(w, p, c); if (!p.alive || p.posture === 'collapsed') continue; if ((p.seen.flames ?? -1e12) > w.now - MINUTE) continue; p.seen.flames = w.now; w.tell(p, 'Flames are all around you.'); if (p.asleep) wake(w, p); else w.interrupt(p, 'always'); }
      else if (!p.being && c.fire > 0.12 && Math.hypot(dx, dz) < 45 && (p.seen.fire ?? -1e12) < w.now - 20 * MINUTE) { if (p.asleep && (Math.hypot(dx, dz) >= 24 || !roused(w, p, c, Math.hypot(dx, dz)))) continue; const smoke = Math.hypot(dx, dz) < 24; if (!smoke && !w.canSee(p, [c.x, h, c.z], 45)) continue; p.seen.fire = w.now; w.tell(p, (p.asleep ? 'You wake to the smell of smoke. ' : '') + 'Something is burning, ' + w.where(p, [c.x, 0, c.z]) + '.'); if (p.asleep) wake(w, p); else w.interrupt(p, 'always'); }
    }
  }
  for (const [id, b] of [...houses]) if (!going || w.now - b.end > 5 * MINUTE) { houses.delete(id); const st = w.store.t.structure.get(id); if (st) burnedOut(w, st, b); }
  if (going && ![...w.store.t.timer.values()].some((t) => t.kind === 'fire')) w.store.after(20 * SECOND, 'fire', {}, 3);
}
function spread(w: World, from: Cell, x: number, z: number): void {
  const tinder = TINDER.get(w.terrain.cover(x, z)); if (!tinder || w.space.depth(x, z) > -0.3) return; const id = cellId(x, z), old = w.store.t.cell.get(id); if (old && (old.fire > 0 || old.fuel <= 0.02)) return;
  const c = old ?? w.store.put('cell', { id, x: Math.floor(x / 4) * 4 + 2, z: Math.floor(z / 4) * 4 + 2, heat: 0, fuel: tinder, fire: 0 }); c.fire = 0.12; if (from.by) c.by = from.by; if (from.event) c.event = from.event; w.store.touch('cell', id);
}
export function coolCell(w: World, id: Id): void { const c = w.store.t.cell.get(id) as Burnt | undefined; if (!c || c.fire > 0 || c.burntT && c.burntT > w.now - 2 * DAY + MINUTE) return; w.store.drop('cell', id); }
/** Slow drift of the surface water in metres per second: the tide running in or out along the coast, and a little of the wind. */
export function current(w: World, x: number, z: number): Vec3 {
  const a = w.weather.at(w.now, x, z), run = (w.weather.tide(w.now + 20 * MINUTE) - w.weather.tide(w.now - 20 * MINUTE)) * 0.25, land = w.terrain.landsNear(x, z)[0], l = land ? Math.hypot(land.cx - x, land.cz - z) || 1 : 1;
  const [ix, iz] = land ? [(land.cx - x) / l, (land.cz - z) / l] : [0, 0]; return [Math.sin(a.windBearing) * a.windSpeed * 0.012 + (ix - iz * 0.8) * run, 0, -Math.cos(a.windBearing) * a.windSpeed * 0.012 + (iz + ix * 0.8) * run];
}

/** Small bounded local policies. These are not minds and never pretend to be. */
/** A body woken by mere contact stays unknown to the record, yet every later step pays for it. It goes back to where the record has it. */
function hush(w: World): void {
  const { system, bodies } = w.physics as unknown as { system: { GetNumActiveBodies(kind: number): number }; bodies: Map<Id, { IsActive(): boolean }> }; if (!system.GetNumActiveBodies(0)) return;
  for (const [id, b] of [...bodies]) if (b.IsActive()) w.physics.sync(id, false);
}
const stirred = new WeakMap<World, Map<Id, number>>();
/** While weeks fly by, a float that nobody rides comes to rest after a minute, whoever stands on the shore. Otherwise one nudged raft bobs for hours and every wave of it is reckoned. */
function calm(w: World): void {
  if (w.speed < 1000) return; let m = stirred.get(w); if (!m) stirred.set(w, (m = new Map())); if (!w.physics.awake.size) { m.clear(); hush(w); return; }
  for (const id of [...w.physics.awake]) { const since = m.get(id); if (since === undefined || w.now - since > 10 * MINUTE) { m.set(id, w.now); continue; } if (w.now - since < MINUTE) continue; const all = w.assembly(id); if (w.living().some((q) => q.riding && all.some((t) => t.id === q.riding))) continue; for (const t of all) { w.physics.rest(t.id); m.delete(t.id); w.touchThing(t); } }
}
export function beingTick(w: World, p: Person): void {
  calm(w);
  if (isBeast(p)) return animalTick(w, p); if (p.being!.form) { const ms = monsterTick(w, p); if (ms !== undefined && w.person(p.id)) { w.touch(p); w.store.after(Math.max(300, ms), 'being', { person: p.id }, 6); } return; } if (p.motion) arrive(w, p);
  const b = p.being!, at = w.at(p), close = w.living().filter((q) => !q.being && dist2(w.at(q), at) < 40); b.energy = clamp(b.energy + (close.length ? -0.4 : 3), 0, 100);
  const seen = close.filter((q) => !w.hidden(q) && dist2(w.at(q), at) < (b.kind === 'warden' ? 10 : 14) && w.space.sees(at, w.at(q), 14)).sort((a, c) => dist2(w.at(a), at) - dist2(w.at(c), at))[0];
  const own = b.kind === 'warden' && close.length ? KNOWN.mood?.(w, p) : undefined; if (own) { w.touch(p); w.store.after(own, 'being', { person: p.id }, 6); return; }
  // Whoever comes too near a kept place is dealt with before anything else.
  if (b.kind === 'warden' && close.length) { const ms = conduct.warden?.(w, p); if (ms) { w.touch(p); w.store.after(ms, 'being', { person: p.id }, 6); return; } }
  let wait = close.length ? (w.speed > 60 ? 5 * MINUTE : 12 * SECOND) : 40 * MINUTE; const goto = (x: number, z: number): void => { const pts = w.space.route(at, { x, z }, 1, 'close'); if (pts?.length) wait = Math.max(wait, travel(w, p, pts) + 2000); };
  if (b.energy < 15) { p.anim = 'idle'; w.touch(p); w.store.after(HOUR, 'being', { person: p.id }, 6); return; }
  if (b.kind === 'warden') {
    const stray = [...w.around(at, 9)].find((t): t is Thing => t.special?.kind === 'guarded' && t.special.data.by === p.id && t.inside !== t.special.data.home && w.space.sees(at, w.posOfThing(t), 9));
    if (stray && b.energy > 30) { const s = w.posOfThing(stray); if (dist2(s, at) > 1.8) goto(s[0], s[2]); else { const home = w.thing(stray.special!.data.home as Id); if (home) { w.store_(stray, home); w.happen({ kind: 'warden.returned', filter: 'knowledge', text: p.name + ' put ' + stray.name + ' back into ' + home.name, people: [p.id], things: [stray.id], pos: at }, { sight: 14, tell: () => 'The grey figure lays ' + stray.name + ' back into ' + home.name + '.' }); b.energy -= 8; } } }
    else if (seen && !(b.saidT! > w.now - 3 * MINUTE)) { b.saidT = w.now; p.yaw = w.space.facing(at, w.at(seen)); const known = b.phrase && w.store.events({ ref: seen.id, limit: 6 }).some((e) => e.kind === 'speech.said' && e.text.toLowerCase().includes(b.phrase!.toLowerCase())); if (known) w.tell(seen, 'The grey figure lowers its head and steps aside.'); else if (b.line) { const s = w.language.render(p.tongue, b.line); w.speak(p, s, p.tongue, 'normal', seen.id, w.language.duration(s)); } }
    else if (!seen && chance(p.id, w.now) < 0.5) { const an = chance(p.id, w.now, 'a') * 6.283, r = b.range * chance(p.id, w.now, 'r'); goto(b.home[0] + Math.cos(an) * r, b.home[2] + Math.sin(an) * r); }
  } else if (b.role === 'echo') {
    if (seen && dist2(w.at(seen), at) < 3.5) { const a = w.at(seen), l = dist2(a, at) || 1; goto(at[0] + ((at[0] - a[0]) / l) * 7, at[2] + ((at[2] - a[2]) / l) * 7); } else if (seen && b.echoes.length && chance(p.id, w.now, 'e') < 0.25) { const e = b.echoes[Math.floor(chance(p.id, w.now, 'n') * b.echoes.length)]!; w.speak(p, e.surface, e.lang, 'normal', undefined, w.language.duration(e.surface), undefined, 'an echo'); b.energy -= 5; }
    else if (!seen && dist2(at, b.home) > b.range) goto(b.home[0], b.home[2]);
  } else {
    let warm: Thing | undefined; for (const id of w.store.near.glow) { const t = w.thing(id); if (t && (t.state?.burning ?? 0) > 0 && dist2(t.pos, at) < b.range && (!warm || dist2(t.pos, at) < dist2(warm.pos, at))) warm = t; }
    const goal = warm?.pos ?? (seen && b.energy < 60 ? w.at(seen) : b.home); if (dist2(goal, at) > 2) goto(goal[0], goal[2]); else { b.energy = clamp(b.energy + 6, 0, 100); if (warm) { warm.fuel = Math.max(0, (warm.fuel ?? 0) - 0.4); w.touchThing(warm); } for (const q of close) if (dist2(w.at(q), at) < 2.5) { q.body.warmth = clamp(q.body.warmth - 5, 20, 100); w.touch(q); if ((q.seen[p.id] ?? -1e12) < w.now - 10 * MINUTE) { q.seen[p.id] = w.now; w.tell(q, 'The air around the small pale creature is bitterly cold.'); w.interrupt(q, 'something_unfamiliar'); } } }
  }
  w.touch(p); w.store.after(wait, 'being', { person: p.id }, 6);
}
