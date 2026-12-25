// What an animal does next. At every crossroads it weighs hunger, fear, attachment, curiosity and memory, and its nature tips the scale. No scene, no script, no mind.
import { DAY, HOUR, MINUTE, SECOND, type Id, type Vec3 } from '../shared/units.ts';
import type { Deed, Self } from '../shared/somebody.ts';
import { befriend, glide, hurried, isWild, startle } from './animals.ts';
import { ANIMALS, KNOWN, type Crossroads } from './animals-switch.ts';
import { alive, bond, did, left, mark, mayNip, selfOf, strange } from './somebody.ts';
import type { Person, Thing } from './state.ts';
import type { World } from './world.ts';
import { consume } from './matter.ts';
import { chance, clamp, dist2 } from './util.ts';
import { cap } from './verbs.ts';

const flat = (a: Vec3): [number, number] => [a[0], a[2]];
/** How somebody would speak of this animal: "the goat Button", else "a goat". */
export const spoken = (w: World, viewer: Person, q: Person): string => { const n = viewer.knows[q.id]; return n && !q.being!.form ? 'the ' + q.being!.kind + ' ' + n : w.nameFor(viewer, q); };
/** Something anybody near can see it do, told at most a few times a day. */
export function seen(w: World, p: Person, kind: string, text: string, tell: (q: Person) => string | null, o: { people?: Id[]; things?: Id[]; salience?: number; every?: number } = {}): void {
  const s = selfOf(w, p), last = (s.last ??= {}); if (w.now - (last.tells ?? -1e12) < (o.every ?? 5) * HOUR) return; last.tells = w.now;
  w.happen({ kind, filter: 'places', text, people: [p.id, ...(o.people ?? [])], ...(o.things ? { things: o.things } : {}), pos: w.at(p) }, { sight: 22, tell, salience: o.salience ?? 0.35, cues: [p.being!.kind, 'animals', ...(p.named ? [p.name] : [])] });
}
const plain = (p: Person): string => 'The ' + p.being!.kind + (p.named ? ' ' + p.name : '');
const NIPS: Record<string, [string, string]> = { goat: ['butts', 'butted'], dog: ['snaps at', 'snapped at'], cat: ['scratches', 'scratched'], hen: ['pecks at', 'pecked at'] };
/** It has had enough of somebody grown. It hurts for a moment and leaves no wound. */
export function nip(w: World, p: Person, q: Person): boolean {
  const s = selfOf(w, p), last = (s.last ??= {}); if (!mayNip(w, q) || w.now - (last.bites ?? -1e12) < 7 * HOUR) return false; last.bites = w.now; const [now, was] = NIPS[p.being!.kind] ?? NIPS.dog!; did(w, p, 'bites', 1, q.id); p.yaw = w.space.facing(w.at(p), w.at(q));
  q.body.stress = clamp(q.body.stress + 4, 0, 100); w.touch(q); w.tell(q, cap(spoken(w, q, p)) + ' ' + now + ' you.'); w.remember(q, cap(spoken(w, q, p)) + ' ' + was + ' me.', { salience: 0.4, cues: [p.being!.kind, 'animals'] });
  last.tells = undefined; seen(w, p, 'animal.bit', plain(p) + ' ' + was + ' ' + q.name, (x) => (x.id === q.id ? null : cap(spoken(w, x, p)) + ' ' + now + ' ' + w.nameFor(x, q) + '.'), { people: [q.id] }); return true;
}
/** A few straight stretches that hang together, as far as the ground lets it. */
function dash(w: World, p: Person, hops: [number, number][], speed: number, anim: 'run' | 'walk' = 'run'): number {
  const pts: [number, number][] = []; let from = w.at(p); for (const [x, z] of hops) { const l = Math.hypot(x, z); if (l < 0.3) continue; const e = w.space.straight(from, [x / l, z / l], l, false); if (Math.hypot(e.x - from[0], e.z - from[2]) < 0.4) continue; pts.push([e.x, e.z]); from = [e.x, from[1], e.z]; } return pts.length ? glide(w, p, pts, speed, anim) : 0;
}

/** Over open country towards a place far off, by the way people would take, or feeling its way round what stands before it. It swims where it has to. 0 when it cannot get on. */
export function trek(w: World, p: Person, to: [number, number], pace: number, most = 260): number {
  const at = w.at(p), far = Math.hypot(to[0] - at[0], to[1] - at[2]); if (far < 1) return 0; const pts: [number, number][] = [];
  const cutShort = (way: { x: number; z: number }[] | [number, number][]): [number, number][] => { const out: [number, number][] = []; let l = 0, x = at[0], z = at[2]; for (const s of way) { const q: [number, number] = Array.isArray(s) ? [s[0], s[1]] : [s.x, s.z]; l += Math.hypot(q[0] - x, q[1] - z); out.push(q); [x, z] = q; if (l > most) break; } return out; };
  // Out of the water first, whichever side is nearer.
  if (w.space.depth(at[0], at[2]) > 0.05) { let best: { x: number; z: number } | undefined, near = Infinity; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, e = w.space.straight(at, [Math.cos(a), Math.sin(a)], 45, true); for (const f of [0.15, 0.3, 0.5, 0.75, 1]) { const x = at[0] + (e.x - at[0]) * f, z = at[2] + (e.z - at[2]) * f; if (w.space.depth(x, z) > -0.15) continue; const n = Math.hypot(x - at[0], z - at[2]) + 0.4 * Math.hypot(to[0] - x, to[1] - z); if (n < near) { near = n; best = { x, z }; } break; } } if (best) return glide(w, p, [[best.x, best.z]], pace * 0.6, 'walk'); }
  const way = far > 14 ? w.space.route(at, { x: to[0], z: to[1] }, 3) as [number, number][] | undefined : undefined; if (way?.length) return glide(w, p, cutShort(way), pace, 'walk');
  let x = at[0], z = at[2], y = at[1];
  for (let walked = 0, i = 0; walked < Math.min(far, most) && i < 9; i++) {
    const rest = Math.hypot(to[0] - x, to[1] - z); if (rest < 2) break; const a = Math.atan2(to[1] - z, to[0] - x); let best: { x: number; z: number; l: number } | undefined, gain = 0.8;
    for (const swim of [false, true]) { if (best) break; for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6]) { const e = w.space.straight([x, y, z], [Math.cos(a + turn), Math.sin(a + turn)], Math.min(rest, 40), swim), l = Math.hypot(e.x - x, e.z - z), g = rest - Math.hypot(to[0] - e.x, to[1] - e.z) - (Math.abs(turn) > 1.2 ? -l * 0.12 : 0); if (g > gain) { gain = g; best = { x: e.x, z: e.z, l }; } if (turn === 0 && l > Math.min(rest, 40) * 0.9) break; } }
    if (!best) break; pts.push([best.x, best.z]); walked += best.l; x = best.x; z = best.z; y = w.space.ground(x, z);
  }
  return pts.length ? glide(w, p, pts, pace, 'walk') : 0;
}

interface Scene { w: World; p: Person; s: Self; c: Crossroads; at: Vec3; kin: { q: Person; d: number }[]; pal?: Person | undefined; dear?: Person | undefined; much: number; foe?: Person | undefined; lead: number; young: boolean }
const LEASH: Record<string, number> = { hen: 9, goat: 13, cat: 40, dog: 55 };
const lying = (x: Scene, k: number): number => { x.p.posture = 'lie'; x.p.anim = 'idle'; return x.c.pause * k; };
/** One way of spending the next while: how much it is drawn to it, and what comes of it. undefined when it is not to be had. */
const WAYS: { k: Deed; pull: (x: Scene) => number; go: (x: Scene) => number | undefined; /** How many minutes it stays at it while somebody looks on. */ min: number }[] = [
  { k: 'grazes', min: 3, pull: ({ p, s, c }) => (p.being!.kind === 'goat' || p.being!.kind === 'hen' ? 0.38 + (1 - p.body.food / 100) * 1.6 : 0.1 + (1 - p.body.food / 100) * (p.body.food < 22 ? 1.1 : 0.35)) + 0.28 * s.n.greed - (c.grown ? 0 : 0.1),
    go({ w, p, s, c, at, lead }) {
      const known = p.body.food < 90 || s.n.greed > 0.3 ? s.m.filter((m) => m.k === 'food' && m.at && Math.hypot(m.at[0] - at[0], m.at[1] - at[2]) < 40 && Math.hypot(m.at[0] - p.being!.home[0], m.at[1] - p.being!.home[2]) < lead + 6).sort((a, b) => left(w, s, b) * b.w - left(w, s, a) * a.w)[0] : undefined;
      if (known && Math.hypot(known.at![0] - at[0], known.at![1] - at[2]) > 3 && chance(p.id, w.now, 'known') < 0.35 + 0.3 * s.n.wit) { const ms = c.go(known.at![0], known.at![1], c.pace); if (ms) return ms + c.pause; }
      const a = chance(p.id, w.now, 'a') * 6.283, r = (c.calm ? 5 : 2.2) * (0.4 + chance(p.id, w.now, 'r')), ms = c.go(at[0] + Math.cos(a) * r, at[2] + Math.sin(a) * r, c.pace * 0.6); if (!ms) p.anim = 'eat'; return ms + c.pause;
    } },
  { k: 'rests', min: 6, pull: ({ w, p, s, c, at }) => 0.3 - 0.34 * s.n.play - 0.18 * s.n.wonder + (w.age(p) > c.years * 0.7 ? 0.25 : 0) + 0.3 * w.weather.at(w.now, at[0], at[2]).rain + (s.want?.k === 'mourn' ? 0.15 : 0),
    go(x) { const { w, p, s, c, at } = x, h = p.being!.home, a: [number, number] = [h[0] + s.bed[0], h[2] + s.bed[1]]; if (Math.hypot(a[0] - at[0], a[1] - at[2]) > 2.5 && Math.hypot(a[0] - at[0], a[1] - at[2]) < 40 && chance(w.seed, p.id, w.now, 'bed') < 0.6 - 0.2 * s.n.wonder) { const ms = c.go(a[0], a[1], c.pace * 0.7); if (ms) return ms + SECOND; } return lying(x, 2); } },
  // Whoever is set in its ways goes back to its own spot and stands there.
  { k: 'keeps', min: 4, pull: ({ s }) => 0.12 - 0.5 * s.n.wonder + 0.12 * s.n.will, go({ p, s, c, at }) { const h = p.being!.home, a: [number, number] = [h[0] - s.bed[0], h[2] - s.bed[1]]; return (Math.hypot(a[0] - at[0], a[1] - at[2]) > 1.2 ? c.go(a[0], a[1], c.pace * 0.7) : 0) + c.pause * 1.5; } },
  { k: 'joins', min: 3, pull: ({ s, pal, at, w }) => { if (!pal || pal.asleep) return -1; const d = dist2(w.at(pal), at); return d > 45 ? -1 : 0.2 + 0.5 * s.n.herd + (d > 5 ? 0.15 : 0); },
    go({ w, p, c, at, pal }) { const a = w.at(pal!), d = dist2(a, at); mark(w, p, 'beside', 0.3, { who: pal!, n: c.calm ? 2 : 1 }); if (d < 1.8) { p.yaw = w.space.facing(at, a); return c.pause; } const ms = c.go(a[0] + (chance(p.id, 'side') - 0.5) * 1.6, a[2] + (chance(p.id, 'aside') - 0.5) * 1.6, c.pace * (d > 8 ? 1.5 : 1)); return ms ? ms + c.pause * 0.6 : undefined; } },
  { k: 'parts', min: 3, pull: ({ s, kin, p }) => (kin.some((x) => x.d < 4.5 && x.q.being!.kind === p.being!.kind) ? 0.12 - 0.75 * s.n.herd : -1), go({ w, kin, at, c, p }) { const a = w.at(kin[0]!.q), l = dist2(a, at) || 1, away = chance(p.id, 'way') * 6.283, ux = l > 0.4 ? (at[0] - a[0]) / l : Math.cos(away), uz = l > 0.4 ? (at[2] - a[2]) / l : Math.sin(away), ms = c.go(at[0] + ux * 5.5, at[2] + uz * 5.5, c.pace * 0.9); return ms ? ms + c.pause : undefined; } },
  { k: 'follows', min: 5, pull: ({ w, p, s, dear, much, at }) => { if (!dear || dear.asleep) return -1; const d = dist2(w.at(dear), at), k = p.being!.kind; return d > 45 || dear.inside && k !== 'cat' && k !== 'dog' ? -1 : 0.08 + (k === 'dog' ? 0.8 : k === 'cat' ? 0.5 : k === 'goat' ? 0.6 : 0.4) * much + 0.22 * s.n.herd; },
    go({ w, p, s, c, at, dear, lead }) {
      const a = w.at(dear!, w.now + 2 * SECOND), d = dist2(a, at), k = p.being!.kind; s.seen = { t: w.now, x: Math.round(a[0]), z: Math.round(a[2]) }; if (Math.hypot(a[0] - p.being!.home[0], a[2] - p.being!.home[2]) > (k === 'dog' || k === 'cat' ? Math.max(p.being!.range, 40) * 1.6 : lead + 9)) return undefined;
      if (d > 2.2) { const ms = c.go(a[0], a[2], c.pace * (d > 6 ? 1.9 : 1.2), d > 6 ? 'run' : 'walk'); return ms ? ms + 1200 : undefined; } p.yaw = w.space.facing(at, a); if (chance(p.id, w.now, 'lean') < 0.25) { dear!.body.stress = clamp(dear!.body.stress - 1.5, 0, 100); w.touch(dear!); befriend(w, p, dear!, 0.01); } if (k === 'cat') p.posture = 'lie'; return c.calm ? c.pause : (3 + 6 * chance(p.id, w.now, 'by')) * SECOND;
    } },
  { k: 'roams', min: 2, pull: ({ w, s, at, young }) => 0.14 + 0.55 * s.n.wonder + 0.14 * s.n.nerve - 0.3 * w.weather.at(w.now, at[0], at[2]).rain - (young ? 0.1 : 0),
    go({ w, p, s, c, lead }) { const h = p.being!.home, reach = lead * clamp(0.75 + 0.35 * s.n.wonder + 0.15 * s.n.nerve, 0.4, 1.2); let at: [number, number] | undefined, far = -1; for (const i of [0, 1, 2]) { const a = chance(p.id, w.now, 'to', i) * 6.283, r = reach * (0.55 + 0.45 * chance(p.id, w.now, 'far', i)), t: [number, number] = [h[0] + Math.cos(a) * r, h[2] + Math.sin(a) * r], d = Math.hypot(t[0] - w.at(p)[0], t[1] - w.at(p)[2]); if (d > far) { far = d; at = t; } } const ms = c.go(at![0], at![1], c.pace * 1.1, 'walk', 24); return ms ? ms + c.pause * 0.7 : undefined; } },
  { k: 'plays', min: 1, pull: ({ w, p, s, c, young }) => (w.age(p) > c.years * 0.75 ? -0.2 : 0) + 0.06 + 0.6 * s.n.play + (young ? 0.32 : 0) - (s.want?.k === 'mourn' ? 0.5 : 0) - (p.body.food < 40 ? 0.3 : 0),
    go({ w, p, s, c, at, kin }) {
      const mate = kin.find((x) => x.d < 14 && !x.q.asleep && !x.q.being!.led && x.q.id !== s.foe && x.q.being!.self && (x.q.being!.self.n.play > -0.25 || w.age(x.q) < 1))?.q, a = chance(p.id, w.now, 'game') * 6.283, v = c.pace * 2.4, hop = (l: number, t: number): [number, number] => [Math.cos(a + t) * l, Math.sin(a + t) * l]; let ms = 0;
      if (mate) { mark(w, p, 'played', 0.35, { who: mate }); mark(w, mate, 'played', 0.3, { who: p }); const m = w.at(mate); if (s.game === 'chase' || s.game === 'ambush') { ms = dash(w, p, [[m[0] - at[0], m[2] - at[2]], hop(4, 0)], v); if (ms && !c.calm && !mate.motion) startleAside(w, mate, at, 4); } else ms = dash(w, p, [[m[0] - at[0] + 1, m[2] - at[2]], hop(3, 0), hop(3, 2.1), hop(3, 4.2)], v); }
      else ms = dash(w, p, s.game === 'circles' ? [hop(3, 0), hop(3, 1.25), hop(3, 2.5), hop(3, 3.75), hop(3, 5)] : s.game === 'leaps' ? [hop(2, 0), hop(2, 2.6), hop(2, 0.4)] : [hop(6, 0), hop(5, 2.6)], v); return ms ? ms + (c.calm ? c.pause : 1500) : undefined;
    } },
  { k: 'spars', min: 0.5, pull: ({ w, s, foe, at, c }) => { if (!foe || foe.asleep || !c.grown) return -1; const d = dist2(w.at(foe), at); return d > 16 ? -1 : 0.02 - 0.5 * s.n.gentle + 0.3 * s.n.nerve + 0.14 * s.n.will; },
    go({ w, p, s, c, at, foe }) {
      const q = foe!, a = w.at(q), d = dist2(a, at), ms = d > 1.4 ? c.go(a[0], a[2], c.pace * 2, 'run') : 0; if (d > 1.4 && !ms) return undefined; const o = selfOf(w, q), force = (x: Person, n: Self): number => w.height(x) * 1.5 + 0.35 * n.n.nerve + 0.2 * n.n.will - (w.age(x) > c.years * 0.8 ? 0.3 : 0), won = force(p, s) + chance(p.id, w.now, 'won') * 0.7 > force(q, o) + 0.35, loser = won ? q : p;
      mark(w, p, 'fought', 0.35, { who: q }); mark(w, q, 'fought', won ? 0.45 : 0.3, { who: p }); if (!c.calm && loser === q && !q.motion) startleAside(w, q, at, 6); seen(w, p, 'animal.sparred', plain(p) + (won ? ' drove off another ' : ' lost a fight with another ') + q.being!.kind, (x) => cap(spoken(w, x, p)) + ' goes for ' + (x.knows[q.id] ? spoken(w, x, q) : 'another ' + q.being!.kind) + (won ? ', which gives way.' : ' and gets the worst of it.'), { salience: 0.2, every: 20 }); return ms + c.pause * 0.8;
    } },
  { k: 'steals', min: 0.5, pull: ({ w, p, s, at }) => (s.n.greed < 0.05 || w.now - (s.last?.steals ?? -1e12) < 22 * HOUR || isWild(p) && s.n.nerve < 0 ? -1 : 0.1 + 0.6 * s.n.greed + 0.2 * s.n.nerve + 0.1 * s.n.wit + (1 - p.body.food / 100) + (morsel(w, p, at) ? 0 : -2)),
    go({ w, p, s, c, at }) {
      const t = morsel(w, p, at); if (!t) return undefined; const a = w.posOfThing(t); if (dist2(a, at) > 1.7) { const ms = c.go(a[0], a[2], c.pace * 1.2, 'walk', 24); if (!ms) { (s.last ??= {}).steals = w.now; return undefined; } if (!c.calm) return ms + 400; }
      const what = t.name; (s.last ??= {}).steals = w.now; consume(w, t, 1); p.body.food = clamp(p.body.food + 25, 0, 100); p.skills.fed = p.body.food; p.anim = 'eat'; mark(w, p, 'food', 0.55, { at: a }); seen(w, p, 'animal.stole', plain(p) + ' helped itself to ' + what, (x) => cap(spoken(w, x, p)) + ' is eating from ' + what + ' that nobody gave it.', { things: [t.id], every: 0 }); return c.pause;
    } },
  { k: 'watches', min: 3, pull: ({ s, c }) => (!c.near || c.far > 26 ? -1 : 0.06 + 0.3 * s.n.wit + 0.15 * s.n.wonder - 0.25 * s.n.play), go({ w, p, c, at }) { p.yaw = w.space.facing(at, w.at(c.near!)); p.posture = p.being!.kind === 'cat' || p.being!.kind === 'dog' ? 'sit' : 'stand'; return c.pause * 1.4; } },
];
/** Food that lies about where it can get at it. */
const morsel = (w: World, p: Person, at: Vec3): Thing | undefined => { const room = w.space.insideOf(at[0], at[2]); return w.store.near.closest(at, 16, (t) => !t.held && !t.fixed && !t.inside && !t.restricted && t.name !== 'eggs' && (t.portions ?? 0) >= 2 && w.space.insideOf(t.pos[0], t.pos[2]) === room, ['food']); };
/** Another animal gives way a few steps, without fright. */
function startleAside(w: World, q: Person, from: Vec3, l: number): void { const a = w.at(q), d = dist2(a, from) || 1; if (q.asleep || q.being!.led || q.carriedBy || q.riding) return; dash(w, q, [[((a[0] - from[0]) / d) * l, ((a[2] - from[2]) / d) * l]], w.height(q) * 2.2); }

const dreads = (x: Scene): Vec3 | undefined => {
  const { w, s, c, at, kin } = x; switch (s.dread) {
    case 'strangers': return c.near && c.far < 9 && !(x.p.ties?.[c.near.id]) ? w.at(c.near) : undefined; case 'children': return c.near && c.far < 7 && w.age(c.near) < 13 && !(bond(w, x.p, c.near) > 0.35) ? w.at(c.near) : undefined;
    case 'dogs': { const d = kin.find((k) => k.q.being!.kind === 'dog' && k.d < 9 && k.q.id !== s.pal); return d && w.at(d.q); } case 'fire': for (const id of w.store.near.glow) { const t = w.thing(id); if (t && (t.state?.burning ?? 0) > 0.1) { const a = w.posOfThing(t); if (dist2(a, at) < 7) return a; } } return undefined;
    case 'crowds': return c.near && c.far < 9 && w.humans().filter((q) => dist2(w.at(q), at) < 9).length > 4 ? w.at(c.near) : undefined; default: return undefined;
  }
};
/** What comes before any weighing: fright, a strange smell, a hand with food in it. */
function first(x: Scene): number | undefined {
  const { w, p, s, c, at } = x, { near, far } = c, { n } = s, away = (from: Vec3, l: number, k: Deed = 'shies'): number => { did(w, p, k, 0.3, near?.id); const d = dist2(from, at) || 1, ms = c.go(at[0] + ((at[0] - from[0]) / d) * l, at[2] + ((at[2] - from[2]) / d) * l, c.pace * 1.7, 'run'); s.at = undefined; return ms + 3 * SECOND; };
  if (near && !near.asleep) {
    const b = bond(w, p, near);
    if (strange(near) && far < 11 && w.now - (p.seen[near.id + ':scent'] ?? -1e12) > 20 * MINUTE) {
      p.seen[near.id + ':scent'] = w.now; mark(w, p, 'strange', 0.4, { who: near }); if (n.nerve + 0.6 * n.wonder > 0.25) { did(w, p, 'sniffs', 0.5, near.id); p.yaw = w.space.facing(at, w.at(near)); if (p.being!.kind === 'dog') voice(w, p); return far > 3.5 ? c.go(w.at(near)[0], w.at(near)[2], c.pace * 0.7, 'walk', far - 3) + 5 * SECOND : 6 * SECOND; } startle(w, p, w.at(near)); did(w, p, 'shies', 0.5, near.id); return 20 * SECOND;
    }
    if (b < -0.22 && far < 9 - 3 * n.nerve) { if (n.nerve > 0.15 && n.gentle < 0.1 && far < 2.6 && nip(w, p, near)) return 4 * SECOND; return away(w.at(near), 9); }
    if (isWild(p) && far < 9 - 3 * n.nerve && b < 0.25) { startle(w, p, w.at(near)); did(w, p, 'shies', 0.3, near.id); return 25 * SECOND; }
    if (p.being!.kind === 'dog' && far < 11 && (p.ties?.[near.id]?.warmth ?? 0) < 0.05 && w.now - (p.seen[near.id] ?? -1e12) > 6 * HOUR) { p.seen[near.id] = w.now; befriend(w, p, near, 0.06); if (n.nerve > -0.3) { p.yaw = w.space.facing(at, w.at(near)); did(w, p, 'barks', 0.5, near.id); voice(w, p); return 4 * SECOND; } return away(w.at(near), 7); }
  }
  const dread = dreads(x); if (dread && chance(p.id, w.now, 'dread') < 0.8 - 0.4 * n.nerve) return away(dread, 8);
  if (c.feeder && p.body.food < 97) { const a = w.at(c.feeder), d = dist2(a, at), b = bond(w, p, c.feeder); if (n.nerve + 0.8 * n.greed + 1.2 * b + (1 - p.body.food / 100) * 1.5 > -0.25) { did(w, p, 'begs', 0.3, c.feeder.id); if (d > 1.6) { const ms = c.go(a[0], a[2], c.pace * (n.greed > 0.2 ? 1.9 : 1.2), n.greed > 0.2 ? 'run' : 'walk'); if (ms) return ms + 2 * SECOND; } p.yaw = w.space.facing(at, a); return 6 * SECOND; } did(w, p, 'waits', 0.3, c.feeder.id); p.yaw = w.space.facing(at, a); return 8 * SECOND; }
  return undefined;
}
/** A dog that says so is heard. */
function voice(w: World, p: Person): void { const at = w.at(p); for (const q of w.living()) if (!q.being && !q.asleep && w.space.hears(at, w.at(q), 45) > 0.1) w.tell(q, cap(q.knows[p.id] ? spoken(w, q, p) : 'a dog') + ' barks' + (dist2(w.at(q), at) < 6 ? ' close by.' : ', ' + w.where(q, at) + '.')); }

/** Mourning, looking for somebody, the way home. These come before what a day offers, though hunger can be stronger. */
function wants(x: Scene): number | undefined {
  const { w, p, s, c, at } = x, h = p.being!.home; let t = s.want; const free = p.being!.kind === 'dog' || p.being!.kind === 'cat';
  if (!t && !p.riding && Math.hypot(h[0] - at[0], h[2] - at[2]) > Math.max(55, p.being!.range * 1.7)) {
    // Far from home. Whoever cannot get there at all belongs to where it is from now on.
    const l = Math.hypot(h[0] - at[0], h[2] - at[2]), was = (s.lost ??= { d: Math.round(l), n: 0 }); if (l < was.d - 8) { was.d = Math.round(l); was.n = 0; } else was.n++; if (was.n > 12) { s.lost = undefined; if (w.space.depth(at[0], at[2]) < 0) { p.being!.home = [...at]; const land = w.space.islandOf(at[0], at[2]); if (land) p.island = land; } return undefined; }
    const ms = trek(w, p, [h[0], h[2]], c.pace); if (!ms) return undefined; did(w, p, 'treks', c.calm ? 1 : 0.1); return ms + (c.calm ? c.pause * 0.3 : 4 * SECOND);
  }
  s.lost = undefined;
  if (!t) return undefined; const far = Math.hypot(t.at[0] - at[0], t.at[1] - at[2]), get = (k: Deed, most = 260): number | undefined => { const ms = trek(w, p, t!.at, c.pace, most); if (!ms && (t!.n = (t!.n ?? 0) + 1) > 6) s.want = undefined; did(w, p, k, c.calm ? 1 : 0.1, t!.who); return ms ? ms + (c.calm ? c.pause * 0.3 : 4 * SECOND) : undefined; };
  if (t.k === 'home') {
    if (far > 6) return get('treks'); s.want = undefined; s.old = undefined; p.being!.home = [...at]; const land = w.space.islandOf(at[0], at[2]); if (land) p.island = land; mark(w, p, 'came', 0.9, { at }); did(w, p, 'comes', 1);
    seen(w, p, 'animal.returned', plain(p) + ' found its way back to where it had lived', (q) => cap(spoken(w, q, p)) + ' that was taken away stands here again. It has come back by itself.', { salience: 0.6, every: 0 }); return c.pause;
  }
  if (t.k === 'seek') {
    const q = alive(w, t.who); if (!q || q.island !== p.island) { s.want = undefined; return undefined; } const d = dist2(w.at(q), at); if (d < 9) { s.want = undefined; s.seen = { t: w.now, x: Math.round(w.at(q)[0]), z: Math.round(w.at(q)[2]) }; mark(w, p, 'again', 0.75, { who: q, at }); did(w, p, 'comes', 1, q.id); const ms = c.go(w.at(q)[0], w.at(q)[2], c.pace * 2, 'run'); if (!q.being) { w.tell(q, cap(spoken(w, q, p)) + ' comes running to you.'); if (w.now - (s.last?.tells ?? -1e12) > 10 * HOUR) { (s.last ??= {}).tells = w.now; w.remember(q, cap(spoken(w, q, p)) + ' came looking for me.', { salience: 0.45, cues: [p.being!.kind, 'animals'] }); } } return ms + 5 * SECOND; }
    if (far < 5) { t.at = [Math.round(w.at(q)[0]), Math.round(w.at(q)[2])]; if ((t.n = (t.n ?? 0) + 1) > 6) s.want = undefined; return c.pause; } return get('seeks');
  }
  // Grief is no work: it comes and goes, and it grows less.
  const deep = clamp((t.untilT - w.now) / (6 * DAY), 0.15, 0.9); if (chance(p.id, Math.floor(w.now / (20 * MINUTE)), 'grief') > deep || p.body.food < 25) return undefined;
  if (far > 2.5) return far < (free ? 320 : 70) ? get('mourns', 120) : undefined; did(w, p, 'mourns', c.calm ? 1 : 0.1, t.who); if (t.as) { const who = t.as; seen(w, p, 'animal.mourned', plain(p) + ' lay where ' + who + ' was last', (q) => cap(spoken(w, q, p)) + (q.knows[t!.who!] ? ' lies where ' + q.knows[t!.who!] + ' was last, and will not come away.' : ' lies there and will not come away.'), { salience: 0.45, every: 30 }); }
  p.posture = 'lie'; p.anim = 'idle'; return c.pause * 2;
}

function chooses(w: World, p: Person, c: Crossroads): number | undefined {
  const s = selfOf(w, p), at = w.at(p), kin: Scene['kin'] = []; for (const q of w.beings()) { if (q === p || q.being!.form || !q.alive) continue; const a = w.at(q), dx = a[0] - at[0], dz = a[2] - at[2]; if (dx > 30 || dx < -30 || dz > 30 || dz < -30) continue; const d = Math.hypot(dx, dz); if (d < 30) kin.push({ q, d }); } if (kin.length > 1) kin.sort((a, b) => a.d - b.d);
  const dear = alive(w, s.dear), foe = alive(w, s.foe), pal = alive(w, s.pal), x: Scene = { w, p, s, c, at, kin, pal, dear, much: dear ? Math.max(0, bond(w, p, dear)) : 0, foe, lead: isWild(p) ? p.being!.range : LEASH[p.being!.kind] ?? 12, young: w.age(p) < 1.2 };
  if (dear && dist2(w.at(dear), at) < 20) s.seen = { t: w.now, x: Math.round(w.at(dear)[0]), z: Math.round(w.at(dear)[2]) };
  if (!c.calm) { const ms = first(x); if (ms !== undefined) return ms; }
  const due = wants(x); if (due !== undefined) return due;
  if (Math.hypot(p.being!.home[0] - at[0], p.being!.home[2] - at[2]) > x.lead + 14) { const ms = c.go(p.being!.home[0] + s.bed[0], p.being!.home[2] + s.bed[1], c.pace, 'walk', 30) || trek(w, p, flat(p.being!.home), c.pace); if (ms) return ms + (c.calm ? c.pause * 0.4 : 3 * SECOND); }
  const busy = s.at && s.at.untilT > w.now ? s.at.k : undefined, mood = s.mood && s.mood.untilT > w.now ? s.mood.k : undefined, all = WAYS.map((v) => ({ v, n: v.pull(x) + 0.42 * chance(p.id, w.now, v.k) + (busy === v.k ? 0.5 : 0) + (mood === v.k ? 0.5 : 0) })).sort((a, b) => b.n - a.n);
  for (const { v, n } of all) { if (n < 0) break; const ms = v.go(x); if (ms === undefined) continue; if (busy !== v.k || c.calm) { did(w, p, v.k, c.calm ? 1 : 0.1, v.k === 'follows' ? s.dear : v.k === 'joins' ? s.pal : v.k === 'spars' ? s.foe : undefined); s.at = { k: v.k, untilT: w.now + (c.calm ? 0 : v.min * (0.6 + 0.8 * chance(p.id, w.now, 'long')) * MINUTE) }; } return Math.max(ms, c.calm ? 0 : 1200); }
  return c.pause;
}

if (ANIMALS.on) {
  KNOWN.chooses = chooses;
  KNOWN.balks = (w, p, by) => { const s = selfOf(w, p); if (hurried(w) || s.n.will < 0.15 || chance(p.id, w.now, 'balk') > 0.16 * s.n.will + 0.12 * Math.max(0, -bond(w, p, by))) return false; did(w, p, 'balks', 0.5, by.id); if (w.now - (s.last?.tells ?? -1e12) > 3 * HOUR) { (s.last ??= {}).tells = w.now; w.tell(by, cap(spoken(w, by, p)) + ' digs in its feet and will not come on.'); } return true; };
  const felt = KNOWN.felt!; KNOWN.felt = (w, p, q, by, why) => { felt(w, p, q, by, why); const s = selfOf(w, p); if ((why === 'milked' || why === 'shorn' || why === 'caught' || why === 'stroked') && s.n.gentle < -0.2 && bond(w, p, q) < 0.35 && chance(p.id, w.now, 'nips') < 0.25 - 0.5 * s.n.gentle) nip(w, p, q); };
}
