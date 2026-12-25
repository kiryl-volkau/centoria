// Being together for its own sake: games that really move over the ground, songs, dances and arms around somebody.
import { HOUR, MINUTE, SECOND, type Id, type Vec3 } from '../shared/units.ts';
import type { Anim } from '../shared/scene.ts';
import type { Step } from '../shared/mind.ts';
import type { Person, Thing } from './state.ts';
import type { World } from './world.ts';
import { VERBS, cap, personOf, rise, thingOf, type Begin } from './verbs.ts';
import { befriend, glide, hurried, isBeast } from './animals.ts';
import { practise, practised } from './matter.ts';
import { feel, tieOf } from './ties.ts';
import { UPTAKE } from './catalog.ts';
import { chance, clamp, dist2, list, yawOf, yawTowards } from './util.ts';
import { surface } from './nature.ts';

export const GAMES = ['chase', 'hide', 'ball', 'hoop', 'dance', 'pretend', 'splash'] as const;
export type GameKind = (typeof GAMES)[number];
/** One game in progress. It lasts only while somebody plays, so nothing keeps it across a restart. */
export interface Game {
  id: number; kind: GameKind; members: Id[]; centre: [number, number]; r: number; startT: number; untilT: number;
  /** Whoever chases, seeks or has the next turn, and since when. */
  it: Id; itT: number; seen: Record<Id, number>; thing?: Id; rounds: number; done?: boolean;
  spots?: Record<Id, [number, number]>; found?: Id[]; phase?: 'count' | 'seek'; tried?: number;
}
const games = new WeakMap<World, Game[]>(); let count = 0;
const all = (w: World): Game[] => { let l = games.get(w); if (!l) games.set(w, (l = [])); return l; };
export const gameOf = (w: World, p: Person): Game | undefined => all(w).find((g) => !g.done && g.members.includes(p.id));
const people = (w: World, g: Game): Person[] => g.members.map((id) => w.person(id)).filter((q): q is Person => !!q?.alive);
const WORDS: Record<GameKind, string> = { chase: 'chase one another', hide: 'play hide and seek', ball: 'play with a ball', hoop: 'roll a hoop', dance: 'dance', pretend: 'play make-believe', splash: 'splash about at the shore' };
const DONE: Record<GameKind, string> = { chase: 'chased one another', hide: 'played hide and seek', ball: 'played with the ball', hoop: 'rolled a hoop', dance: 'danced', pretend: 'played make-believe', splash: 'splashed about at the shore' };
const needs = (k: GameKind): number => (k === 'chase' || k === 'hide' ? 2 : 1);

const upright = (w: World, p: Person): boolean => w.conscious(p) && !p.carriedBy && !p.riding && !w.swimming(p);
const spry = (p: Person): boolean => p.body.energy > 18 && p.body.food > 14 && p.body.water > 12 && p.body.vitality > 45 && !p.body.impairments.some((i) => i.region.includes('leg') && i.severity > 0.3);
const IDLE = new Set(['wait', 'rest', 'sit', 'look', 'play', 'gesture', 'stand', 'turn']);
const idle = (q: Person): boolean => !q.act || IDLE.has(q.act.step.verb);
/** Whether somebody nearby would join in: free, well, and not at odds with whoever asks. */
export function willing(w: World, p: Person, q: Person): boolean {
  if (q.id === p.id || q.being || q.visitor || w.age(q) < 3 || !upright(w, q) || !spry(q) || q.lease || (q.mind.urgent ?? -1e12) > w.now - MINUTE || gameOf(w, q)) return false;
  if (!idle(q) && !(q.routine?.auto && !q.routine.chosen && w.age(q) < 14) || dist2(w.at(p), w.at(q)) > 14 || !w.canSee(q, w.at(p), 16)) return false;
  const t = tieOf(q, p), a = w.age(q), said = q.dispositions.join(' '), keen = (a < 13 ? 0.9 : a < 18 ? 0.6 : 0.32) + t.warmth * 0.35 + (/laugh|restless|bored|generous|children/.test(said) ? 0.15 : 0) - (/private|slow to trust/.test(said) ? 0.12 : 0) - q.body.stress / 300;
  return t.warmth > -0.2 && chance(q.id, p.id, Math.floor(w.now / (10 * MINUTE)), 'play') < keen;
}

function toy(w: World, ps: Person[], model: Thing['model']): Thing | undefined {
  for (const p of ps) { const t = w.held(p).find((x) => x.model === model); if (t) return t; }
  const at = w.at(ps[0]!); let best: Thing | undefined; for (const t of w.around(at, 14)) if (t.model === model && !t.inside && !t.fixed && (!best || dist2(t.pos, at) < dist2(best.pos, at))) best = t; return best;
}
function waterline(w: World, at: Vec3, r = 22): [number, number] | undefined {
  for (let d = 0; d <= r; d += 1.5) for (let k = 0; k < 16; k++) { const x = at[0] + Math.cos((k / 16) * 6.283) * d, z = at[2] + Math.sin((k / 16) * 6.283) * d, deep = w.space.tide - w.terrain.height(x, z); if (deep > 0.08 && deep < 0.32 && w.space.footing(x, z) % 2 === 1) return [x, z]; }
  return undefined;
}
const open = (w: World, x: number, z: number): boolean => w.space.footing(x, z) % 2 === 1 && w.terrain.height(x, z) > w.space.tide - 0.3;
/** How far one can run from here in a direction. */
const run = (w: World, from: Vec3, a: number, far: number): [number, number, number] => { const e = w.space.straight(from, [Math.cos(a), Math.sin(a)], far, false); return [e.x, e.z, Math.hypot(e.x - from[0], e.z - from[2])]; };

/** Begin a game among these people. The first one starts it and takes nextPlayStep, the others are called over. */
export function startPlay(w: World, who: Person[], kind?: GameKind): Game | undefined {
  const ps = who.filter((p, i) => who.indexOf(p) === i && upright(w, p) && !gameOf(w, p)), p = ps[0]; if (!p) return undefined;
  const at = w.at(p), kids = ps.filter((q) => w.age(q) < 14).length, inside = !!w.space.insideOf(at[0], at[2]), dark = w.weather.daylight(w.now) < 0.15, warm = w.weather.at(w.now, at[0], at[2]).temperature;
  const ball = inside ? undefined : toy(w, ps, 'ball'), hoop = inside ? undefined : toy(w, ps, 'hoop'), shore = inside || warm < 12 ? undefined : waterline(w, at);
  const can: Record<GameKind, boolean> = { chase: !inside && ps.length > 1, hide: !inside && ps.length > 1 && !dark, ball: !!ball, hoop: !!hoop, dance: true, pretend: true, splash: !!shore };
  const weight: Record<GameKind, number> = { chase: kids > 1 ? 3 + kids : 0.4, hide: kids > 1 ? 2.5 : 0.2, ball: 4, hoop: 3, dance: kids ? 0.6 : 2.5, pretend: kids ? 1.6 : 0, splash: kids && warm > 16 ? 3 : 0.3 };
  if (!kind) { const from = GAMES.filter((k) => can[k] && weight[k] > 0); let x = chance(p.id, w.now, 'game') * from.reduce((n, k) => n + weight[k], 0); kind = from.find((k) => (x -= weight[k]) <= 0) ?? 'dance'; } if (!can[kind]) return undefined;
  let centre: [number, number] = [at[0], at[2]];
  if (kind === 'splash') centre = shore!;
  else if (!inside && kind !== 'dance' && kind !== 'pretend') {
    // Running games look for room nearby.
    let best = -Infinity; for (const [dx, dz] of [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8], [13, 13], [-13, 13], [13, -13], [-13, -13]] as const) { const x = at[0] + dx, z = at[2] + dz; if (!open(w, x, z) || w.space.insideOf(x, z)) continue; let room = -Math.hypot(dx, dz) * 0.8; for (let k = 0; k < 8; k++) room += run(w, [x, 0, z], (k / 8) * 6.283, 12)[2]; if (room > best) { best = room; centre = [x, z]; } }
  }
  const g: Game = { id: ++count, kind, members: ps.map((q) => q.id), centre, r: kind === 'chase' ? 17 : 13, startT: w.now, untilT: w.now + Math.round(((kind === 'dance' ? 5 : 8) + 14 * chance(p.id, w.now, 'long')) * MINUTE), it: ps[Math.floor(chance(p.id, w.now, 'it') * ps.length)]!.id, itT: w.now, seen: Object.fromEntries(ps.map((q) => [q.id, w.now + 20 * SECOND])), rounds: 0 };
  if (kind === 'ball' || kind === 'hoop') g.thing = (kind === 'ball' ? ball : hoop)!.id; if (kind === 'hide') hideRound(w, g);
  games.set(w, [...all(w).filter((x) => !x.done && x.untilT > w.now - MINUTE), g]); for (const q of ps) if (q !== p && !q.visitor && q.act?.step.verb !== 'play') beckon(w, q);
  w.happen({ kind: 'play.began', filter: 'people', text: list(ps.map((q) => q.name)) + ' began to ' + WORDS[kind], people: ps.map((q) => q.id), pos: at }, { sight: 45, sound: kids ? 40 : 15, tell: (q, seen) => (g.members.includes(q.id) ? null : seen ? (ps.length > 1 ? 'Some people begin' : cap(w.nameFor(q, p)) + ' begins') + ' to ' + WORDS[kind] + ', ' + w.where(q, at) + '.' : kids ? 'Children are laughing somewhere near.' : null) });
  return g;
}
export function joinPlay(w: World, p: Person, g: Game): void { if (g.done || g.members.includes(p.id)) return; g.members.push(p.id); g.seen[p.id] = w.now + 30 * SECOND; if (g.spots) g.spots[p.id] = g.centre; }
export function leavePlay(w: World, p: Person): void { const g = gameOf(w, p); if (g) { part(w, g, p); trim(w, g); } }
/** The next short step of the game this person is in, or undefined when it is over for them. */
export function nextPlayStep(w: World, p: Person): Step | undefined {
  const g = gameOf(w, p); if (!g) return undefined; trim(w, g); if (g.done || !g.members.includes(p.id)) return undefined;
  const at = w.at(p), air = w.weather.at(w.now, at[0], at[2]); if (w.now >= g.untilT || air.rain + air.snow > 0.6 && !p.inside) { end(w, g); return undefined; }
  if (!upright(w, p) || !spry(p)) { leavePlay(w, p); return undefined; }
  return { verb: 'play', manner: g.kind };
}
/** Whoever was called away has left the game. */
function trim(w: World, g: Game): void {
  for (const id of [...g.members]) { const q = w.person(id); if (!q?.alive) g.members = g.members.filter((x) => x !== id); else if ((g.seen[id] ?? 0) < w.now - 25 * SECOND && q.act?.step.verb !== 'play') part(w, g, q); }
  if (g.members.length < needs(g.kind)) return end(w, g);
  if (!g.members.includes(g.it)) { g.it = g.members[0]!; g.itT = w.now; if (g.kind === 'hide') hideRound(w, g); }
}
function cheer(w: World, p: Person, others: Person[], minutes: number): void { const k = clamp(minutes / 12, 0.05, 1); p.body.stress = clamp(p.body.stress - 22 * k, 0, 100); p.expression = 'smile'; for (const q of others) feel(w, p, q, 0.07 * k, 0.09 * k); w.touch(p); }
function part(w: World, g: Game, p: Person): void { const m = (w.now - g.startT) / MINUTE; if (p.alive && m > 1) cheer(w, p, people(w, g), m); g.members = g.members.filter((x) => x !== p.id); }
function end(w: World, g: Game): void {
  if (g.done) return; g.done = true; const ps = people(w, g), m = (w.now - g.startT) / MINUTE; if (!ps.length || m < 0.3) return;
  for (const p of ps) { cheer(w, p, ps, m); const o = ps.filter((q) => q.id !== p.id).map((q) => w.nameFor(p, q)); if (m > 2) w.remember(p, 'We ' + DONE[g.kind] + (o.length ? ' with ' + list(o) : '') + '.' + (g.rounds > 3 ? ' It was a long and merry game.' : ''), { salience: 0.35, cues: ['play', g.kind, ...o] }); }
  w.happen({ kind: 'play.ended', filter: 'people', text: list(ps.map((q) => q.name)) + ' ' + DONE[g.kind] + ' for ' + Math.max(1, Math.round(m)) + ' minutes', people: ps.map((q) => q.id), pos: [g.centre[0], w.terrain.height(...g.centre), g.centre[1]] }, { sight: 30 });
}

const COVERS = new Set(['pine', 'birch', 'bush']);
const trees = (w: World, x: number, z: number): boolean => w.store.plots.any(x, z, 1.6, (l) => Math.abs(l.x - x) < 1.6 && Math.abs(l.z - z) < 1.6 && COVERS.has(l.kind) && l.growth > 0.5);
function hideRound(w: World, g: Game): void {
  g.phase = 'count'; g.itT = w.now; g.found = []; g.spots = {}; g.tried = 0; const [cx, cz] = g.centre, c: Vec3 = [cx, w.terrain.height(cx, cz), cz], spots: { at: [number, number]; hidden: boolean }[] = [];
  // Good places are out of sight of the one who counts: behind walls and bushes, or simply further off.
  for (let k = 0; k < 28; k++) { const a = chance(g.id, g.rounds, k, 'a') * 6.283, d = 7 + 17 * chance(g.id, g.rounds, k, 'd'), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (open(w, x, z) && !w.space.insideOf(x, z)) spots.push({ at: [x, z], hidden: !w.space.sees(c, [x, w.terrain.height(x, z), z], 60) || trees(w, x, z) }); }
  spots.sort((a, b) => Number(b.hidden) - Number(a.hidden)); let i = 0; for (const id of g.members) if (id !== g.it) g.spots[id] = spots.length ? spots[i++ % spots.length]!.at : g.centre;
}

const quick = (w: World, p: Person): number => { const a = w.age(p); return (a < 12 ? 1.9 + a * 0.1 : a > 55 ? 1.9 : 3) * clamp(p.body.energy / 40, 0.6, 1); };
const face = (w: World, p: Person, x: number, z: number): void => { const a = w.at(p); if (p.visitor || Math.hypot(x - a[0], z - a[2]) < 0.05) return; p.yaw = yawTowards(x - a[0], z - a[2]); w.touch(p); };
/** Get to a place, straight when nothing stands between and by a real route otherwise. */
function reach(w: World, p: Person, x: number, z: number, speed: number, anim: Anim, most = 9): number {
  const at = w.at(p), l = Math.hypot(x - at[0], z - at[2]); if (l < 0.5) return 0; const far = Math.min(l, most), e = w.space.straight(at, [(x - at[0]) / l, (z - at[2]) / l], far, false);
  if (e.stopped === 'done' || Math.hypot(e.x - at[0], e.z - at[2]) > far * 0.6) return glide(w, p, [[e.x, e.z]], speed, anim);
  const pts = w.space.route(at, { x, z }, 1); if (!pts?.length) return 0; const cut: [number, number][] = []; let d = 0, [a, , b] = at; for (const q of pts) { cut.push(q); d += Math.hypot(q[0] - a, q[1] - b); [a, b] = q; if (d > most) break; } return glide(w, p, cut, speed, anim);
}
/** What this person does in the next few seconds of the game. */
function move(w: World, g: Game, p: Person): Begin {
  const at = w.at(p), [cx, cz] = g.centre, away = Math.hypot(at[0] - cx, at[2] - cz), n = g.members.length, v = quick(w, p), it = w.person(g.it)!, r = chance(p.id, w.now, 'm'), fast = hurried(w), mine = p.id === g.it;
  const rest = (ms: number, anim: Anim, data: Record<string, unknown> = {}): Begin => ({ ms, anim, data }), going = (ms: number, data: Record<string, unknown> = {}): Begin => ({ ms, data });
  if (p.visitor) return going(1200, { tag: mine && g.kind === 'chase', look: mine && g.kind === 'hide', kick: g.kind === 'ball' || g.kind === 'hoop' });
  if (away > g.r + 8) { const ms = reach(w, p, cx, cz, v * 0.8, 'run', 60); if (ms) return going(ms); }
  switch (g.kind) {
    case 'chase': {
      if (fast) { const pts: [number, number][] = []; let a: Vec3 = at; for (let k = 0; k < 9; k++) { const q = run(w, a, chance(p.id, w.now, k) * 6.283, 4 + 6 * chance(p.id, k, w.now)); if (Math.hypot(q[0] - cx, q[1] - cz) > g.r) continue; pts.push([q[0], q[1]]); a = [q[0], 0, q[1]]; } const ms = pts.length ? glide(w, p, pts, v * 0.8, 'run') : 0; return going(Math.max(ms, 20 * SECOND) + 15 * SECOND, { lap: true }); }
      if (mine) { const prey = people(w, g).filter((q) => q.id !== p.id).sort((a, b) => dist2(w.at(a), at) - dist2(w.at(b), at))[0]; if (!prey) return rest(SECOND, 'idle'); const ahead = w.at(prey, w.now + clamp((dist2(w.at(prey), at) / v) * 700, 200, 2200)); return going(reach(w, p, ahead[0], ahead[2], v * 1.12, 'run', 6) || 400, { tag: true }); }
      const chaser = w.at(it); if (dist2(at, chaser) > 9) { face(w, p, chaser[0], chaser[2]); return rest(900 + 900 * r, r < 0.4 ? 'laugh' : 'skip'); }
      // Nobody can run away for ever, so the one who chases does get there.
      const tired = w.now - g.itT > 40 * SECOND; let best: [number, number] | undefined, score = -Infinity; for (let k = 0; k < 10; k++) { const [x, z, l] = run(w, at, (k / 10) * 6.283 + r, tired ? 3 : 5 + 4 * r); if (l < 1.2) continue; const s = Math.hypot(x - chaser[0], z - chaser[2]) * 1.4 - Math.max(0, Math.hypot(x - cx, z - cz) - g.r) * 3 + l * 0.3; if (s > score) { score = s; best = [x, z]; } }
      return best ? going(glide(w, p, [best], v * (tired ? 0.8 : 1), 'run') + (tired ? 700 : 60)) : rest(600, 'skip');
    }
    case 'hide': {
      if (mine) {
        if (g.phase === 'count') { if (away > 1.5) { const ms = reach(w, p, cx, cz, v, 'run', 30); if (ms) return going(ms); } if (w.now - g.itT <= 16 * SECOND) return rest(5 * SECOND, 'kneel'); g.phase = 'seek'; }
        const left = g.members.filter((x) => x !== p.id && !g.found!.includes(x)), s = g.spots![left[g.tried! % Math.max(1, left.length)] ?? '']; if (!s) return rest(1500, 'look_around', { look: true });
        // Whoever seeks cannot know where to go, so about every other try leads to an empty place.
        const wrong = chance(g.id, g.rounds, g.tried!, 'w') < 0.45, x = wrong ? cx + (s[1] - cz) : s[0], z = wrong ? cz - (s[0] - cx) : s[1], ms = reach(w, p, x, z, v * 0.75, 'walk', 11); if (Math.hypot(x - at[0], z - at[2]) < 12 || !ms) g.tried!++; return ms ? going(ms, { look: true }) : rest(1200, 'look_around', { look: true });
      }
      const s = g.found!.includes(p.id) ? g.centre : g.spots![p.id] ?? g.centre; if (Math.hypot(at[0] - s[0], at[2] - s[1]) > 1.8) { const ms = reach(w, p, s[0], s[1], v, 'run', 30); if (ms) return going(ms); }
      return rest((4 + 4 * r) * SECOND, g.found!.includes(p.id) ? 'laugh' : 'kneel');
    }
    case 'ball': case 'hoop': {
      const t = w.thing(g.thing); if (!t || t.held && !g.members.includes(t.held.person) || t.inside) { end(w, g); return rest(500, 'idle'); } surface(w, t);
      if (t.held) { if (t.held.person === p.id) { w.place(t, [at[0] - Math.sin(p.yaw) * 0.6, at[1] + 0.4, at[2] - Math.cos(p.yaw) * 0.6]); g.it = p.id; } return rest(800, 'toss'); }
      if (dist2(t.pos, [cx, 0, cz]) > 34 || w.terrain.height(t.pos[0], t.pos[2]) < -0.5) { end(w, g); return rest(700, 'look_around'); }
      if (mine) { const ms = dist2(t.pos, at) > 1 ? reach(w, p, t.pos[0], t.pos[2], v, 'run', 12) : 0; return going(Math.max(ms, fast ? 20 * SECOND : 500), { kick: true }); }
      const slot = (g.members.indexOf(p.id) / n) * 6.283, x = cx + Math.cos(slot) * 5, z = cz + Math.sin(slot) * 5; if (Math.hypot(x - at[0], z - at[2]) > 2.5 && open(w, x, z)) { const ms = reach(w, p, x, z, v * 0.7, 'run'); if (ms) return going(ms); } face(w, p, t.pos[0], t.pos[2]); return rest((fast ? 20 : 1.5 + r) * SECOND, r < 0.5 ? 'skip' : 'idle');
    }
    case 'dance': {
      const R = n > 1 ? clamp(0.7 + n * 0.3, 1.1, 3.4) : 0.5, a = Math.atan2(at[2] - cz, at[0] - cx), side = g.id % 2 ? 1 : -1, slot = (g.members.indexOf(p.id) / n) * 6.283 + ((w.now - g.startT) / 9000) * side, off = Math.abs(Math.atan2(Math.sin(slot - a), Math.cos(slot - a)));
      if (r < 0.7 || away > R + 1.5) { const arc: [number, number][] = [], from = off > 1 || away > R + 1.5 ? slot : a; for (let k = 1; k <= 4; k++) { const b = from + side * k * 0.35, x = cx + Math.cos(b) * R, z = cz + Math.sin(b) * R; if (open(w, x, z)) arc.push([x, z]); } const ms = arc.length ? glide(w, p, arc, 0.9, 'dance') : 0; if (ms) return going(fast ? Math.max(ms, 40 * SECOND) : ms); }
      face(w, p, cx, cz); return rest((fast ? 40 : 4) * SECOND, 'dance');
    }
    case 'splash': { const x = cx + Math.cos(r * 6.283) * (1 + 3 * r), z = cz + Math.sin(r * 6.283) * (1 + 3 * r), deep = w.space.tide - w.terrain.height(x, z), ms = deep > -0.1 && deep < 0.4 && open(w, x, z) ? reach(w, p, x, z, v * 0.7, 'run', 6) : 0; return ms ? going(fast ? 40 * SECOND : ms, { wet: true }) : rest(fast ? 40 * SECOND : 1800, 'play', { wet: true }); }
    case 'pretend': {
      if (away > 2.2 + n * 0.3) { const ms = reach(w, p, cx + Math.cos(r * 6.283), cz + Math.sin(r * 6.283), v * 0.5, 'walk'); if (ms) return going(ms); }
      const q = people(w, g).find((x) => x.id !== p.id), o = q ? w.at(q) : undefined; if (o) face(w, p, o[0], o[2]); return rest((fast ? 60 : 9 + 10 * r) * SECOND, r < 0.55 ? 'sit_play' : r < 0.8 ? 'play' : 'laugh');
    }
  }
}
/** The end of a step is when things happen: somebody is caught or found, or the ball is kicked. */
function moment(w: World, g: Game, p: Person, d: Record<string, unknown>): string | undefined {
  const at = w.at(p), mine = p.id === g.it, others = people(w, g).filter((q) => q.id !== p.id);
  const caught = (q: Person): string => { g.it = q.id; g.itT = w.now; g.rounds++; q.expression = 'surprise'; w.touch(q); w.tell(q, cap(w.nameFor(q, p)) + ' catches you. Now it is your turn.'); return 'You catch ' + w.nameFor(p, q) + '.'; };
  if (d.lap && mine && others.length && chance(p.id, w.now, 'c') < 0.6) return caught(others[Math.floor(chance(p.id, w.now) * others.length)]!);
  if (d.tag && mine) { const q = others.filter((x) => dist2(w.at(x), at) < 1.5)[0]; if (q) return caught(q); }
  if (d.look && mine && g.phase === 'seek') {
    for (const q of others) { const b = w.at(q), l = dist2(b, at); if (!g.found!.includes(q.id) && l < 12 && (l < 2.6 || w.space.sees(at, b, 12) && !trees(w, b[0], b[2]))) { g.found!.push(q.id); q.expression = 'surprise'; w.tell(q, cap(w.nameFor(q, p)) + ' has found you.'); w.touch(q); } }
    if (others.every((q) => g.found!.includes(q.id)) || w.now - g.itT > 3 * MINUTE) { g.it = g.found!.find((x) => g.members.includes(x)) ?? others[0]!.id; g.rounds++; hideRound(w, g); return 'The round is over.'; }
  }
  if (d.kick && (mine || p.visitor)) {
    const t = w.thing(g.thing); if (!t || t.held || dist2(t.pos, at) > 1.9) return undefined; const q = others[Math.floor(chance(p.id, w.now, 'to') * others.length)], [cx, cz] = g.centre, lost = !q || dist2(t.pos, [cx, 0, cz]) > 12, a = lost ? w.now / 1000 : 0, to: Vec3 = lost ? [cx + 5 * Math.cos(a), 0, cz + 5 * Math.sin(a)] : w.at(q);
    const dx = to[0] - t.pos[0], dz = to[2] - t.pos[2], l = Math.hypot(dx, dz) || 1, speed = clamp(l * 0.75, 2, 6), m = t.mass * (1 + t.wet * UPTAKE[t.material]); w.physics.push(t.id, [(dx / l) * speed * m, (g.kind === 'ball' ? 0.45 : 0.05) * speed * m, (dz / l) * speed * m]); w.touchThing(t); g.rounds++; if (q) g.it = q.id;
  }
  if (d.wet) { w.effect({ kind: 'splash', pos: [at[0], w.space.tide, at[2]] }); p.body.warmth = clamp(p.body.warmth - 0.4, 30, 100); }
  return undefined;
}
/** Let somebody idle take up a step now, through the ordinary end of an action. */
function beckon(w: World, q: Person): void { if (q.act?.timer) w.store.cancel(q.act.timer); if (q.motion) w.halt(q); if (q.posture === 'sit' || q.posture === 'lie') { const a = w.at(q), s = w.space.stand(a[0], a[2]); if (s) q.pos = [s[0], w.space.ground(...s), s[1]]; q.posture = 'stand'; q.seat = undefined; } q.plan = []; q.act = { step: { verb: 'play' }, startT: w.now, endT: w.now + 400, data: { come: true }, timer: w.store.after(400, 'act', { person: q.id }, 3) }; w.touch(q); }

function swing(w: World, p: Person, t: Thing, minutes = 3): Begin | string {
  if (dist2(w.at(p), t.pos) > 3) return 'The swing is too far away.'; if (w.living().some((q) => q.seat === t.id && q.id !== p.id)) return 'Somebody is on the swing.'; if (!p.visitor) { p.pos = [t.pos[0], w.terrain.height(t.pos[0], t.pos[2]) + 0.45, t.pos[2]]; p.yaw = yawOf(t.quat); p.seat = t.id; p.posture = 'sit'; w.touch(p); }
  return { ms: p.visitor ? 5 * SECOND : clamp(minutes, 1, 15) * MINUTE, anim: 'play', data: { swing: true } };
}
const ALONE: Record<GameKind, string> = { chase: 'Nobody near wants to run about.', hide: 'Nobody near wants to hide and seek.', ball: 'There is no ball at hand out of doors.', hoop: 'There is no hoop at hand out of doors.', splash: 'There is no warm shallow water here.', dance: 'There is no room.', pretend: 'There is no room.' };
VERBS.play = { means: 'Play with whoever is near and willing, or alone. Manner names the game.', fields: ['target', 'other', 'manner'], manners: [...GAMES], offered: (w, p) => upright(w, p) && w.age(p) >= 2.5,
  begin(w, p, s) {
    if (!upright(w, p)) return 'You cannot play like this.'; if (!spry(p)) { leavePlay(w, p); return 'You are too worn out to play.'; }
    const toy_ = thingOf(w, p, s.other) ?? thingOf(w, p, s.target); if (toy_?.model === 'swing' && !gameOf(w, p)) return swing(w, p, toy_, s.minutes);
    const kind = GAMES.find((k) => (s.manner ?? '').startsWith(k)) ?? (toy_ ? ({ ball: 'ball', hoop: 'hoop', doll: 'pretend' } as Partial<Record<Thing['model'], GameKind>>)[toy_.model] : undefined), at = w.at(p), q = personOf(w, p, s.target); let g = gameOf(w, p); if (g && kind && g.kind !== kind) { leavePlay(w, p); g = undefined; }
    if (!g) {
      g = all(w).find((x) => !x.done && x.untilT > w.now && (!kind || x.kind === kind) && Math.hypot(x.centre[0] - at[0], x.centre[1] - at[2]) < 20 && x.members.length < 9 && (!q || x.members.includes(q.id)));
      if (g) { for (const o of people(w, g)) w.tell(o, cap(w.nameFor(o, p)) + ' joins in.'); joinPlay(w, p, g); }
      else {
        const asked = (x: Person): boolean => x.id === q?.id && upright(w, x) && spry(x) && idle(x) && !gameOf(w, x) && tieOf(x, p).warmth > -0.2 && dist2(w.at(x), at) < 14, with_ = w.humans().filter((x) => x.id !== p.id && (willing(w, p, x) || asked(x))).slice(0, 7);
        g = startPlay(w, [p, ...with_], kind); if (!g) return ALONE[kind ?? 'chase']; for (const o of with_) w.tell(o, cap(w.nameFor(o, p)) + ' draws you into a game.');
      }
    }
    const b = move(w, g, p); if (w.speed >= 1000 && !p.visitor && b.ms > 0) b.ms = Math.max(b.ms, MINUTE); g.seen[p.id] = w.now + b.ms; return b;
  },
  finish(w, p, _s, a) {
    if (a.data?.swing) { rise(w, p); p.body.stress = clamp(p.body.stress - 7, 0, 100); p.expression = 'smile'; w.touch(p); return 'The ground tips and comes back.'; }
    if (p.motion) w.halt(p); const g = gameOf(w, p); if (!g) return a.data?.come ? undefined : 'The game is over.';
    const r = moment(w, g, p, a.data ?? {}); if (chance(p.id, w.now, 'k') < 0.1) practise(w, p, g.kind === 'dance' ? 'dancing' : 'play', 1);
    const next = nextPlayStep(w, p); if (!next) return 'The game comes to an end.'; if (p.visitor) return r; if (!p.plan.length) p.plan.unshift(next); return undefined;
  } };

const listeners = (w: World, p: Person, r: number): Person[] => { const at = w.at(p); return w.living().filter((q) => q.id !== p.id && !q.being && (!q.asleep || w.age(q) < 3) && w.space.hears(at, w.at(q), r) > 0.12); };
/** Words of a song that this person has not sung within half a day. A song that is sung again is only told of. */
const sung = new WeakMap<Person, { words: string; t: number }>();
const fresh = (p: Person, words: string, t: number): boolean => { const had = sung.get(p); if (had?.words === words && t - had.t < 12 * HOUR) return false; sung.set(p, { words, t }); return true; };
const flute = (w: World, p: Person): boolean => w.held(p).some((t) => t.model === 'flute');
VERBS.sing = { means: 'Sing or hum, or play a flute you hold. Text gives the words, if any. Others may join.', fields: ['text', 'minutes', 'manner'], manners: ['softly', 'aloud'], offered: (w, p) => w.conscious(p) && !w.swimming(p) && w.age(p) >= 3,
  begin(w, p, s) {
    const pipe = flute(w, p), words = (s.text ?? '').trim().slice(0, 240), soft = s.manner === 'softly', reach = soft ? 9 : pipe ? 55 : 38, at = w.at(p), joins = listeners(w, p, reach).some((q) => q.act?.step.verb === 'sing');
    if (words && !pipe && w.speed <= 60) { const surface = w.language.render(p.tongue, words); w.speak(p, surface, p.tongue, soft ? 'whisper' : 'normal', undefined, Math.round(w.language.duration(surface) * 1.6), undefined, 'song'); }
    w.happen({ kind: 'song.begun', filter: 'people', text: p.name + (pipe ? ' played the flute' : joins ? ' joined in the singing' : ' sang') + (words && fresh(p, words, w.now) ? ': ' + words : ''), people: [p.id], pos: at }, { sight: 18, sound: reach, tell: (q, seen) => (seen ? cap(w.nameFor(q, p)) + (pipe ? ' plays a flute.' : joins ? ' joins in the song.' : ' is singing.') : joins ? null : (pipe ? 'A flute sounds, ' : 'Somebody is singing, ') + w.where(q, at) + '.') });
    return { ms: Math.round(clamp(s.minutes ?? 4, 1, 30) * MINUTE), anim: pipe ? 'flute' : 'sing', data: { reach } };
  },
  finish(w, p, _s, a) {
    const skill = practised(p, 'music'), long = clamp((a.endT - a.startT) / (5 * MINUTE), 0.3, 2), near = listeners(w, p, (a.data?.reach as number) ?? 30), choir = near.filter((q) => q.act?.step.verb === 'sing');
    practise(w, p, 'music', 1); p.body.stress = clamp(p.body.stress - 7 * long, 0, 100); p.expression = 'smile';
    for (const q of near) { const with_ = choir.includes(q); q.body.stress = clamp(q.body.stress - (3 + 4 * skill + (with_ ? 4 : 0)) * long, 0, 100); if (w.age(q) >= 3) feel(w, q, p, (0.008 + 0.015 * skill) * long, with_ ? 0.03 : 0.008); else if (dist2(w.at(q), w.at(p)) < 4 && q.body.energy < 75) { q.asleep = true; q.anim = 'sleep'; } if (with_) feel(w, p, q, 0.03, 0.03); w.touch(q); }
    if (choir.length) w.remember(p, 'I sang with ' + list(choir.slice(0, 4).map((q) => w.nameFor(p, q))) + '.', { salience: 0.4, cues: ['song', 'sing'] }); w.touch(p);
    return choir.length ? 'The voices go together well.' : flute(w, p) ? 'The last note hangs in the air.' : near.length ? 'Those near by have been listening.' : 'The song has done you good.';
  } };

VERBS.embrace = { means: 'Put your arms around somebody. They may draw back.', fields: ['target'], reach: 1.8, offered: (w, p) => upright(w, p),
  begin(w, p, s) {
    const q = personOf(w, p, s.target); if (!q) return 'There is no one to embrace.'; const b = w.at(q); if (dist2(w.at(p), b) > 2) return 'They are not close enough.'; face(w, p, b[0], b[2]);
    if (!q.alive || q.being || q.visitor || !w.conscious(q) || w.age(q) < 3) return { ms: 5 * SECOND, anim: 'embrace' };
    const t = tieOf(q, p); if (t.warmth < -0.12) { feel(w, q, p, -0.03, 0.02); w.tell(q, cap(w.nameFor(q, p)) + ' reaches out to embrace you and you draw back.'); return 'They draw back.'; }
    if (!q.motion && idle(q)) { const a = w.at(p); face(w, q, a[0], a[2]); q.anim = 'embrace'; w.touch(q); } return { ms: 5 * SECOND, anim: 'embrace' };
  },
  finish(w, p, s) {
    const q = personOf(w, p, s.target); if (!q || dist2(w.at(p), w.at(q)) > 2.2) return 'The moment passed.'; if (q.anim === 'embrace') q.anim = 'idle'; w.touch(q);
    if (!q.alive) { p.body.stress = clamp(p.body.stress - 5, 0, 100); p.expression = 'sad'; w.remember(p, 'I held ' + w.nameFor(p, q) + ' one last time.', { salience: 0.9, cues: ['death', p.knows[q.id] ?? ''] }); return 'They are cold and do not stir.'; }
    if (isBeast(q)) { befriend(w, q, p, 0.08, 'stroked'); p.body.stress = clamp(p.body.stress - 6, 0, 100); w.touch(p); return 'It lets you, warm and patient.'; } if (q.being) return 'It is cold to the touch.';
    const grief = q.body.stress > 45; for (const [a, b] of [[p, q], [q, p]] as const) { const hard = a.body.stress > 45; a.body.stress = clamp(a.body.stress - (hard ? 18 : 9) * (0.6 + 0.6 * Math.max(0, tieOf(a, b).warmth)), 0, 100); a.body.warmth = clamp(a.body.warmth + 3, 0, 100); if (a.body.stress < 40) a.expression = 'smile'; if (a.knows[b.id]) feel(w, a, b, hard && a === q ? 0.08 : 0.04, 0.06); w.touch(a); }
    practise(w, p, 'care', 1); if (q.asleep) return 'They sleep on in your arms.'; w.tell(q, cap(w.nameFor(q, p)) + ' holds you close.'); if (grief) w.remember(q, cap(w.nameFor(q, p)) + ' held me when things were hard.', { salience: 0.6, cues: ['comfort', q.knows[p.id] ?? ''] });
    w.happen({ kind: 'contact.embraced', filter: 'people', text: p.name + ' embraced ' + q.name, people: [p.id, q.id], pos: w.at(p) }, { sight: 20, tell: (x) => (x.id === q.id ? null : cap(w.nameFor(x, p)) + ' embraces ' + w.nameFor(x, q) + '.') }); return grief ? 'They hold on to you for a while.' : 'You hold each other for a moment.';
  } };
