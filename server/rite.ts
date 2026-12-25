// The giving. Whoever turns sixteen is called to the church of their place, the village gathers, and at the altar they receive an
// ability of their own, see boons.ts. The day, the light, the calling and the receiving are certain. Whether somebody comes, and how, is theirs.
import { DAY, HOUR, MINUTE, SECOND, dateOf, type Id, type Vec3 } from '../shared/units.ts';
import type { BoonView, ChurchView, RitePlace, RiteStage, RiteView } from '../shared/rite.ts';
import type { Power } from '../shared/visitor.ts';
import type { PersonRef } from '../shared/api.ts';
import type { Person, Structure, Thing } from './state.ts';
import type { World } from './world.ts';
import type { Occupation } from './routine.ts';
import { RITE, bestow, composed, drawn, meetings, mine, notice, teachVerb, theirs, working, type Boon, type Invented } from './boons.ts';
import { yearsAt } from '../shared/races.ts';
import { cap } from './verbs.ts';
import { spawn } from './matter.ts';
import { spot, type Habit } from './habit.ts';
import { soulOf } from './soul.ts';
import { tieOf } from './ties.ts';
import { drafted } from './programs.ts';
import { dress, selfOf } from './powers.ts';
import { chance, dist2, list, newId } from './util.ts';
import { ROOMS } from './rooms-switch.ts';

export { RITE, notice };
/** One evening at one church. */
interface Giving { site: Id; t: number; stage: RiteStage; since: number; /** In the order in which they step forward. */ called: { id: Id; own: boolean; given?: boolean; /** Written for them alone, from invent.ts. */ made?: Invented }[]; now?: Id; lead?: Id; hue: number }
export interface RiteState { sinceT: number; day: number; held: Record<Id, number>; altars: Record<Id, Id>; open: Record<Id, Giving> }
/** World hours. Under a roof at dusk, under the open sky after dark. */
const BEGINS = { house: 19, ground: 19.75 } as const, BEFORE = 35 * MINUTE, DAWN = 5.5, MANY = 6;

// ------------------------------------------------------------ the church
interface Church extends ChurchView { kneel: [number, number]; beside: [number, number]; roofed: boolean }
const known = new WeakMap<World, { t: number; n: number; of: Map<Id, Church | null> }>();
const turned = (s: Structure, x: number, z: number): [number, number] => { const c = Math.cos(s.yaw), q = Math.sin(s.yaw); return [s.pos[0] + x * c + z * q, s.pos[2] - x * q + z * c]; };
/** A chapel is the church of its place as soon as one stands, before that the hall of the bell, and where there is none, the shrine. A place without any of them has no church yet. */
export function churchOf(w: World, site: Id): Church | undefined {
  const all = w.store.t.structure, old = known.get(w); let k = old; if (!k || k.n !== all.size || w.now - k.t > 6 * HOUR || w.now < k.t) known.set(w, (k = { t: w.now, n: all.size, of: new Map() }));
  let c = k.of.get(site); if (c === undefined) { const mine = [...all.values()].filter((s) => s.island === site && (s.built ?? 1) >= 1), tower = mine.find((s) => s.kind === 'belltower'), near = tower ? mine.filter((s) => s.kind === 'hall' && dist2(s.pos, tower.pos) < 30).sort((a, b) => dist2(a.pos, tower.pos) - dist2(b.pos, tower.pos)) : [], shrine = mine.find((s) => s.kind === 'shrine'), hall = mine.find((s) => s.kind === 'chapel') ?? ROOMS.chapel?.(w, site) ?? near.find((s) => /\b(?:bell|church|chapel|prayer|temple)/i.test(s.name)) ?? (shrine ? undefined : near[0]), holy = hall ?? shrine; c = (holy && laidOut(w, holy, hall ? 'house' : 'ground')) ?? null; k.of.set(site, c); }
  return c ?? undefined;
}
function laidOut(w: World, s: Structure, kind: 'house' | 'ground'): Church | undefined {
  const d = s.doors[0], side = d?.side ?? 0, n = ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const)[side]!, off = d?.offset ?? 0, edge = side % 2 === 0 ? s.d / 2 : s.w / 2, at = (deep: number, along = 0): [number, number] => turned(s, n[0] * (edge - deep) + (side % 2 === 0 ? off + along : 0), n[1] * (edge - deep) + (side % 2 === 1 ? off + along : 0));
  const a = at(0), b = at(-1), out = Math.atan2(b[0] - a[0], b[1] - a[1]), last = w.thing(w.store.meta.rite?.altars[s.island]), /* The altar stays behind when the village gets another church. */ kept = last && dist2(last.pos, s.pos) < Math.hypot(s.w, s.d) / 2 + 6 ? last : undefined, g = (x: number, z: number): number => w.space.ground(x, z);
  let altar: [number, number] | undefined = kept ? [kept.pos[0], kept.pos[2]] : undefined;
  if (!altar && (kind === 'ground' || s.kind === 'chapel')) { const t = w.around(s.pos, Math.max(3.5, s.d / 2)).find((x) => x.model === 'table' && x.fixed); altar = t ? [t.pos[0], t.pos[2]] : at(edge * 2 - 0.7); }
  // Under a roof it stands against the wall furthest from the door, where there is room for it and for somebody before it.
  if (!altar) { let best = -1e9; for (const room of [1.2, 0.95, 0.75]) { if (altar) break; for (let u = -s.w / 2 + 1; u <= s.w / 2 - 1; u += 0.25) for (let v = -s.d / 2 + 0.65; v <= s.d / 2 - 0.65; v += 0.25) { const p = turned(s, u, v), clear = (m: number): boolean => [[0, 0], [m, 0], [-m, 0], [0, 0.35], [0, -0.35]].every(([i, j]) => w.space.footing(...turned(s, u + i!, v + j!)) % 2 === 1 && w.space.insideOf(...turned(s, u + i!, v + j!))?.id === s.id); if (!clear(room)) continue; const behind = w.around([p[0], s.pos[1], p[1]], 1.5).some((t) => ['shelf', 'loom', 'oven', 'cupboard', 'hearth'].includes(t.model) || t.shape.type === 'box' && t.shape.size[1] > 1.25), f = Math.hypot(p[0] - a[0], p[1] - a[1]), wall = Math.min(s.d / 2 - Math.abs(v), s.w / 2 - Math.abs(u)), m = f - wall * 1.5 - Math.abs(u) * 0.3 - (behind ? 1.6 : 0); if (m > best) { best = m; altar = p; } } } }
  if (!altar) return undefined; const mid = kind === 'house' ? a : at(-1.2), l = Math.hypot(mid[0] - altar[0], mid[1] - altar[1]) || 1, u: [number, number] = [(mid[0] - altar[0]) / l, (mid[1] - altar[1]) / l], stand = (x: number, z: number, r = 1.2): [number, number] => { const p = w.space.stand(x, z, r); return p ? [p[0], p[1]] : [x, z]; };
  const door = kind === 'house' ? at(-0.35) : at(-0.9); const people = w.store.meta.sites.find((x) => x.id === s.island)?.people; return { id: s.id, site: s.island, kind, name: s.name, ...(people ? { people } : {}), altar: [altar[0], g(...altar), altar[1]], yaw: Math.atan2(u[0], u[1]), door: [door[0], g(...door), door[1]], out, kneel: stand(altar[0] + u[0] * 1.15, altar[1] + u[1] * 1.15), beside: stand(altar[0] + u[0] * 0.9 - u[1] * 1.05, altar[1] + u[1] * 0.9 + u[0] * 1.05), roofed: kind === 'house' };
}
/** A stone altar stands in the house from the first morning on. The ground has its low stone already. */
function setAltar(w: World, m: RiteState, c: Church): void {
  const was = w.thing(m.altars[c.site]); if (was && dist2(was.pos, c.altar) < 6) return; const has = w.around(c.altar, 0.8).find((t) => t.model === 'table' && t.fixed); if (has) { m.altars[c.site] = has.id; return; }
  const t: Thing = spawn(w, 'table', c.altar, { name: 'the stone altar', material: 'stone', shape: { type: 'box', size: [1.4, 0.95, 0.7] }, fixed: true, mass: 900 }); w.place(t, [c.altar[0], c.altar[1] + 0.475, c.altar[2]], [0, Math.sin(c.yaw / 2), 0, Math.cos(c.yaw / 2)]); m.altars[c.site] = t.id; w.space.rebuild(); known.delete(w);
}
/** Where the village stands: some inside, the others in half circles before the door, with a way left free. */
const places = new WeakMap<object, { at: [number, number]; inside: boolean }[]>();
function seats(w: World, g: Giving, c: Church): { at: [number, number]; inside: boolean }[] {
  const old = places.get(g); if (old) return old; const out: { at: [number, number]; inside: boolean }[] = [], s = ROOMS.chapel?.(w, c.site, c.id) ?? w.store.t.structure.get(c.id)!, ok = (x: number, z: number, room?: Id): boolean => w.space.footing(x, z) % 2 === 1 && w.space.insideOf(x, z)?.id === room && out.every((o) => Math.hypot(o.at[0] - x, o.at[1] - z) > 0.8), [ax, , az] = c.altar, [dx, , dz] = c.door, len = Math.hypot(dx - ax, dz - az) || 1;
  if (c.roofed) for (let u = -s.w / 2 + 0.8; u < s.w / 2 - 0.7; u += 0.95) for (let v = -s.d / 2 + 0.8; v < s.d / 2 - 0.7; v += 0.95) { const [x, z] = turned(s, u, v), along = ((x - ax) * (dx - ax) + (z - az) * (dz - az)) / len, off = Math.abs((x - ax) * (dz - az) - (z - az) * (dx - ax)) / len; if (Math.hypot(x - ax, z - az) < 1.9 || off < 0.75 && along > 0 || Math.hypot(x - c.beside[0], z - c.beside[1]) < 0.9 || !ok(x, z, c.id)) continue; out.push({ at: [x, z], inside: true }); }
  out.sort((a, b) => Math.hypot(a.at[0] - ax, a.at[1] - az) - Math.hypot(b.at[0] - ax, b.at[1] - az)); out.splice(14);
  const from: [number, number] = c.roofed ? [dx, dz] : [ax, az], first = c.roofed ? 3.4 : 4.2; for (let ring = 0; ring < 9; ring++) { const r = first + ring * 1.15, n = Math.floor((r * 2.5) / 1.05); for (let i = 0; i <= n; i++) { const k = (i % 2 ? 1 : -1) * Math.ceil(i / 2), a = c.out + (k / n) * 2.5, x = from[0] + Math.sin(a) * r, z = from[1] + Math.cos(a) * r; if (Math.abs(Math.sin(a - c.out) * r) < 0.7 || !ok(x, z)) continue; out.push({ at: [x, z], inside: false }); } }
  places.set(g, out); return out;
}

// ------------------------------------------------------------ who
const state = (w: World): RiteState | undefined => (working() ? w.store.meta.rite : undefined);
const folk = (w: World, site: Id): Person[] => w.humans().filter((p) => p.island === site && !p.visitor);
/** What happens to somebody at sixteen is settled. What grown people of an older world do is their own choice, made anew each year. */
const dares = (w: World, p: Person): number => { const t = soulOf(w, p).temper; return 0.5 + 0.22 * t.nerve + 0.22 * t.wonder - (w.age(p) > 65 ? 0.15 : 0); };
const willing = (w: World, p: Person): boolean => chance(w.seed, p.id, 'steps forward', Math.floor(w.now / w.year)) < dares(w, p);
/** A few would rather be anywhere else, and stay away. */
const shy = (w: World, p: Person): boolean => { const s = soulOf(w, p); return chance(w.seed, p.id, 'stays away') < 0.06 + Math.max(0, -s.temper.nerve - 0.3) * 0.7 + (/laughed at/.test(s.fear) ? 0.25 : 0); };
function leadOf(w: World, site: Id, not: readonly Id[] = []): Person | undefined { const all = folk(w, site).filter((p) => w.conscious(p) && w.age(p) >= 18 && !not.includes(p.id)), g = [...w.store.t.group.values()].flatMap((x) => x.members.filter((m) => !m.untilT && /chief|elder/i.test(m.office ?? '')).map((m) => m.person)); return all.filter((p) => p.trade === 'priest').sort((a, b) => a.bornT - b.bornT)[0] ?? all.find((p) => g.includes(p.id)) ?? all.sort((a, b) => a.bornT - b.bornT)[0]; }

// ------------------------------------------------------------ the day
const later = (w: World, ms: number, d: Record<string, unknown>): void => { w.store.after(Math.max(1, Math.round(ms)), 'rite', d, 5); };
const hourOf = (w: World): number => { const d = dateOf(w.now, w.store.meta.calendar); return d.hour + d.minute / 60; };
/** Called when a world is opened. An older world learns of it one morning, like anybody else. Nothing about its past is changed. */
export function settleRite(w: World): void {
  if (!working()) return; teachVerb(); const m = (w.store.meta.rite ??= { sinceT: w.now, day: -1, held: {}, altars: {}, open: {} });
  if (![...w.store.t.timer.values()].some((t) => t.kind === 'rite' && t.data.step === 'dawn')) later(w, ((DAWN - hourOf(w) + 24) % 24) * HOUR + SECOND, { step: 'dawn' });
  // The light is shown again at once to whoever looks on, and a rite that a stop cut short goes on where it was.
  for (const t of [...w.store.t.timer.values()]) if (t.kind === 'rite' && t.data.step === 'glow') { w.store.cancel(t.id); later(w, 4 * SECOND, t.data); }
  for (const g of Object.values(m.open)) if (![...w.store.t.timer.values()].some((t) => t.kind === 'rite' && t.data.site === g.site && t.data.step === 'beat')) later(w, SECOND, { step: 'beat', site: g.site });
}
/** Something set for the rite has come. */
export function riteTick(w: World, d: Record<string, unknown>): void {
  const m = state(w); if (!m) { if (d.step === 'dawn') w.store.after(DAY, 'rite', d, 5); return; }
  if (d.step === 'dawn') { later(w, DAY, { step: 'dawn' }); meetings(w); return dawn(w, m); }
  const g = m.open[d.site as Id]; if (!g) return;
  if (d.step === 'morning') return morning(w, m, g);
  if (d.step === 'glow') { shine(w, g); if (g.stage !== 'end') later(w, GLOW * Math.max(1, Math.min(w.speed, 24)), d); return; }
  beat(w, m, g);
}
const shine = (w: World, g: Giving): void => { const c = churchOf(w, g.site); if (c && g.stage !== 'end') w.effect({ kind: 'rite', stage: g.stage === 'called' ? 'light' : 'gather', pos: c.altar, hue: g.hue, tier: c.roofed ? 0 : 1, durationMs: 2.2 * GLOW * Math.max(1, Math.min(w.speed, 1440)) }); };
/** The light is shown again so often that whoever begins to watch sees it soon. */
const GLOW = 25 * SECOND;
function dawn(w: World, m: RiteState): void {
  for (const site of w.store.meta.sites) {
    if (m.open[site.id]) continue; const all = folk(w, site.id); if (!all.length) continue; const c = churchOf(w, site.id), at = c ? BEGINS[c.kind] : 19, t = w.now + (at - DAWN) * HOUR, without = all.filter((p) => !p.boon && w.age(p, t) >= 16), due = without.filter((p) => w.age(p) < 17).sort((a, b) => a.bornT - b.bornT);
    // Without a church it is given where they are, without a village around them.
    if (!c) { for (const p of due) alone(w, p); continue; }
    const own = without.filter((p) => w.age(p) >= 17 && willing(w, p) && p.body.vitality > 40).sort((a, b) => dares(w, b) - dares(w, a)).slice(0, Math.max(0, MANY - due.length)); if (!due.length && !own.length) continue;
    setAltar(w, m, c); const g: Giving = { site: site.id, t, stage: 'called', since: w.now, called: [...due.map((p) => ({ id: p.id, own: false })), ...own.map((p) => ({ id: p.id, own: true }))], hue: 44 }; m.open[site.id] = g; m.day = Math.floor(w.now / DAY);
    later(w, 90 * MINUTE, { step: 'morning', site: site.id }); later(w, SECOND, { step: 'glow', site: site.id }); later(w, t - w.now - BEFORE, { step: 'beat', site: site.id });
    w.store.emit({ kind: 'rite.called', filter: 'people', text: 'A light stands over ' + c.name + '. In the evening ' + list(g.called.slice(0, 7).map((x) => w.person(x.id)!.name)) + (g.called.length > 1 ? ' are' : ' is') + ' to receive something there', people: g.called.map((x) => x.id), site: site.id, pos: c.altar });
  }
}
/** Peoples that ripen more slowly do not count sixteen years to it. */
const late = (p: Person): boolean => !!p.look.blood && yearsAt(p.look.blood, 16) > 16.5;
/** What everybody can see when they get up, and what those who are called know. */
function morning(w: World, m: RiteState, g: Giving): void {
  const c = churchOf(w, g.site); if (!c) return; const first = !m.held[g.site], slow = folk(w, g.site).some(late), young = g.called.filter((x) => !x.own).map((x) => w.person(x.id)).filter((p): p is Person => !!p);
  for (const p of folk(w, g.site)) {
    if (w.age(p) < 5) continue; const say = (s: string, salience: number): void => { w.tell(p, s); w.remember(p, s, { salience, cues: ['light', 'church'] }); };
    say(first ? 'Since dawn a light has been standing over ' + c.name + '. It was never there before.' + (c.roofed ? ' Inside, a stone altar stands where there was none last night.' : ' The low stone there is lit from within.') : 'A light has been standing over ' + c.name + ' since dawn, as on every day when somebody is given something there.', first ? 1 : 0.5);
    if (first && w.age(p) >= 16) say('Everybody ' + (slow ? 'who is grown' : 'of sixteen or more') + ' woke knowing the same thing: whoever goes to that altar at dusk once in their life receives something there that is theirs alone. Those who ' + (slow ? 'come of age' : 'turn sixteen') + ' are called to it.', 1);
    if (young.length && !young.includes(p)) say(list(young.map((q) => w.called(p, q) ?? w.looks(q))) + (young.length > 1 ? ' are' : ' is') + (slow ? ' of age' : ' sixteen') + ', and it is for ' + (young.length > 1 ? 'them' : 'that') + ' that the light stands there today.', 0.6);
    if (young.includes(p)) say((slow ? 'You are of age. ' : 'You are sixteen. ') + 'The light over ' + c.name + ' stands there for you. This evening, before the whole village, something will be given to you at the altar. Nobody knows what it will be.', 1);
    if (g.called.some((x) => x.id === p.id && x.own)) say('This evening you could step up to the altar too.', 0.8); w.need(p);
  }
}

// ------------------------------------------------------------ the evening
const LEAST: Partial<Record<RiteStage, number>> = { step: 6 * SECOND, light: 9 * SECOND, given: 14 * SECOND, door: 26 * SECOND, end: 90 * SECOND };
const stage = (w: World, g: Giving, s: RiteStage): void => { g.stage = s; g.since = w.now; for (const x of [g.now, g.lead]) { const p = w.person(x); if (p && ours(p) && !p.act?.step.verb.startsWith('say')) w.free(p); } };
const OURS = ['going to the giving', 'receiving at the giving', 'holding the giving'], ours = (p: Person): boolean => !!p.routine?.name && OURS.includes(p.routine.name);
const coming = (w: World, g: Giving, c: Church): Person | undefined => { for (const x of g.called) { if (x.given) continue; const p = w.person(x.id); if (p?.alive && !p.being && w.conscious(p) && dist2(w.at(p), c.altar) < 28) return p; } return undefined; };
/** The evening goes on by looking every few seconds where everybody is. */
function beat(w: World, m: RiteState, g: Giving): void {
  const c = churchOf(w, g.site); if (!c) { delete m.open[g.site]; return; } const again = (ms = w.speed > 60 ? 12 * SECOND : 2 * SECOND): void => later(w, ms, { step: 'beat', site: g.site }), spent = w.now - g.since, p = w.person(g.now), show = (s: 'gather' | 'step' | 'given' | 'door' | 'end', pos: Vec3, o: { hue?: number; tier?: number; ms?: number } = {}): void => w.effect({ kind: 'rite', stage: s, pos, ...(p ? { person: p.id } : {}), hue: o.hue ?? g.hue, tier: o.tier ?? 0, durationMs: o.ms ?? 10_000 });
  switch (g.stage) {
    case 'called': {
      const lead = leadOf(w, g.site, g.called.map((x) => x.id)) ?? leadOf(w, g.site); if (lead) g.lead = lead.id; else delete g.lead; stage(w, g, 'gather'); show('gather', c.altar, { ms: Math.max(MINUTE, g.t - w.now) }); w.effect({ kind: 'sound', sound: c.roofed ? 'bell_double' : 'drum', pos: c.door, loudness: 1 });
      w.happen({ kind: 'rite.gather', filter: 'people', text: 'The village gathered at ' + c.name, people: lead ? [lead.id] : [], pos: c.door }, { sight: 90, sound: 320, tell: (q) => (q.id === lead?.id ? null : 'From ' + c.name + ' comes ' + (c.roofed ? 'the sound of the bell' : 'the sound of a drum') + '. The light over it has come down to the ' + (c.roofed ? 'roof' : 'stone') + ', and people are going there.'), interrupt: 'something_unfamiliar', salience: 0.3 });
      if (lead) { w.tell(lead, 'You are the one who stands beside the altar tonight. ' + list(g.called.map((x) => w.nameFor(lead, w.person(x.id)!))) + (g.called.length > 1 ? ' are' : ' is') + ' to step up.'); w.need(lead); } return again(20 * SECOND);
    }
    case 'gather': { if (w.now < g.t) return again(Math.min(30 * SECOND, g.t - w.now)); const next = coming(w, g, c); if (next) return forward(w, g, next, again); if (w.now < g.t + 12 * MINUTE) return again(10 * SECOND); return close(w, m, g, c); }
    case 'step': {
      if (!p?.alive || p.being || spent > 100 * SECOND && dist2(w.at(p), [c.kneel[0], 0, c.kneel[1]]) > 6) { onward(w, m, g, c); return; }
      if (dist2(w.at(p), [c.kneel[0], 0, c.kneel[1]]) > 1.5 || p.motion && p.motion.points.at(-1)!.t > w.now || spent < LEAST.step!) { if (spent > 40 * SECOND && ours(p) && !p.motion) w.free(p); return again(); } stage(w, g, 'light'); show('step', c.altar, { ms: LEAST.light! + 4000 }); return again(LEAST.light!);
    }
    case 'light': { if (!p?.alive) return onward(w, m, g, c); receive(w, g, c, p, 'church'); stage(w, g, 'given'); const b = p.boon; show('given', c.altar, { hue: b?.hue ?? 40, tier: b?.tier ?? 0, ms: LEAST.given! }); return again(LEAST.given!); }
    case 'given': stage(w, g, 'door'); return again(5 * SECOND);
    case 'door': {
      if (!p?.alive || spent > 80 * SECOND) return onward(w, m, g, c); if (dist2(w.at(p), c.door) > 1.1 && spent < 45 * SECOND) return again(); const x = g as Giving & { shown?: Id };
      if (x.shown !== p.id) { x.shown = p.id; show('door', w.at(p), { hue: p.boon?.hue ?? 40, tier: p.boon?.tier ?? 0, ms: 16 * SECOND }); w.happen({ kind: 'rite.shown', filter: 'people', text: p.name + (c.roofed ? ' stood in the door of ' : ' stood before the stone of ') + c.name + ' for the village to see', people: [p.id], pos: c.door }, { sight: 45, salience: 0.3, tell: (q, seen) => (seen && q.id !== p.id ? cap(w.nameFor(q, p)) + ' stands ' + (c.roofed ? 'in the open door' : 'before the stone') + ' with that light on them, for everybody to see.' : null) }); w.need(p); return again(18 * SECOND); }
      return onward(w, m, g, c);
    }
    case 'end': delete m.open[g.site]; return;
  }
}
function forward(w: World, g: Giving, p: Person, again: () => void): void { g.now = p.id; if (g.lead === p.id) { const other = leadOf(w, g.site, [p.id]); if (other) g.lead = other.id; else delete g.lead; } stage(w, g, 'step'); if (p.asleep || p.carriedBy) return again(); w.tell(p, 'It is your turn. The way to the altar is free.'); w.free(p); for (const q of kin(w, p)) if (w.conscious(q) && dist2(w.at(q), w.at(p)) < 40) w.need(q); again(); }
function onward(w: World, m: RiteState, g: Giving, c: Church): void {
  const x = g.called.find((q) => q.id === g.now), old = w.person(g.now); if (x) x.given = true; if (x && !x.own && old?.alive && !old.boon) alone(w, old, c); delete g.now; if (old && ours(old)) w.free(old); const next = coming(w, g, c); if (next) return forward(w, g, next, () => later(w, 2 * SECOND, { step: 'beat', site: g.site })); if (visitorAt(w, c)) visitorTakes(w, c, g); close(w, m, g, c);
}
/** Whoever was called and did not come receives it where they are, seen by few. Grown people who changed their minds can come another day. */
function close(w: World, m: RiteState, g: Giving, c: Church): void {
  for (const x of g.called) { const p = w.person(x.id); if (x.given || x.own || !p?.alive || p.being || p.boon) continue; x.given = true; alone(w, p, c); }
  m.held[g.site] = (m.held[g.site] ?? 0) + 1; delete g.now; stage(w, g, 'end'); w.effect({ kind: 'rite', stage: 'end', pos: c.altar, hue: g.hue, tier: 0, durationMs: 12_000 }); w.store.emit({ kind: 'rite.held', filter: 'people', text: 'The giving at ' + c.name + ' was over', people: g.called.filter((x) => w.person(x.id)?.boon).map((x) => x.id), site: g.site, pos: c.altar }); later(w, LEAST.end!, { step: 'beat', site: g.site });
}
const kin = (w: World, p: Person): Person[] => w.humans().filter((q) => q.id !== p.id && (p.parents.includes(q.id) || q.parents.includes(p.id) || p.partners.includes(q.id)));
function receive(w: World, g: Giving | undefined, c: Church | undefined, p: Person, how: Boon['how']): void {
  if (p.boon) return; const x = state(w)?.open[p.island]?.called.find((q) => q.id === p.id), b = bestow(w, p, undefined, how, x?.made); if (typeof b === 'string') return; delete x?.made; const at = c && how === 'church' ? c.altar : w.at(p), sign = theirs(b.sign);
  w.effect({ kind: 'sound', sound: b.tier > 2 ? 'thunder' : 'bell', pos: at, loudness: 0.5 + b.tier * 0.15 });
  w.happen({ kind: 'rite.given', filter: 'people', text: p.name + ' received something at the ' + (how === 'church' ? 'altar' : 'hands of the light, away from the church') + ': ' + sign, people: [p.id], pos: at }, { sight: how === 'church' ? 30 : 25, sound: how === 'church' ? 34 : 0, salience: 0.7, cues: ['altar', 'light'], tell: (q, seen) => (q.id === p.id ? null : seen ? 'Light falls on ' + w.nameFor(q, p) + (how === 'church' ? ' at the altar' : '') + '. At the same moment ' + sign + '.' : how === 'church' ? 'From inside somebody calls out what is to be seen: light on ' + w.nameFor(q, p) + ', and ' + sign + '.' : null) }); w.tell(p, 'Light fell on you. At the same moment ' + sign + '.'); w.need(p); if (g) { const l = w.person(g.lead); if (l) w.need(l); } for (const q of kin(w, p).slice(0, 3)) w.need(q);
}
/** The light goes to somebody who was called and is not there. */
function alone(w: World, p: Person, c?: Church): void {
  if (p.boon || w.age(p) < 16) return; const at = w.at(p); if (c) w.happen({ kind: 'rite.left', filter: 'people', text: p.name + ' did not come. The light left ' + c.name + ' and went to where they were', people: [p.id], pos: c.door }, { sight: 45, salience: 0.6, tell: (q, seen) => (seen && q.id !== p.id ? 'Nobody steps up. The light leaves ' + c.name + ' and goes away over the roofs, ' + w.where(q, at) + '.' : null) });
  w.effect({ kind: 'rite', stage: 'given', pos: at, person: p.id, hue: 44, tier: 1, durationMs: 14_000 }); if (p.asleep) w.remember(p, 'In your sleep light fell on you.', { salience: 0.9 }); receive(w, undefined, undefined, p, 'alone');
}

// ------------------------------------------------------------ somebody from outside
const visitorAt = (w: World, c: Church): Person | undefined => w.guests().find((q) => q.alive && dist2(w.at(q), c.altar) < 2.6);
/** Things that a power of a visitor cannot do with its owner, see program-calls.ts. */
const NOT_THEIRS = /charm\(u\.me|turn\(u\.me|age\(u\.me|sleep\(u\.me|keepsTo: u\.me|state\.when|children/, FITS = new Set(['none', 'ember', 'storms', 'comes', 'withers', 'tolls', 'unmade', 'missing', 'returned', 'brief', 'reopens']);
/** A visitor who stands at the altar when the last has gone receives something too, once. */
function visitorTakes(w: World, c: Church, g: Giving): void {
  const v = visitorAt(w, c); if (!v) return; const self = selfOf(w, v.id); if (self.powers.some((x: Power) => x.id.startsWith('given'))) return; const x = drawn(w, v, 'visitor', (d) => !NOT_THEIRS.test(d.code) && d.tier < 3, (k) => FITS.has(k.id)), { code, hides } = composed(w, v, x), fill = (s: string): string => s.replace(/\$(\d)/g, (_, i: string) => x.v[Number(i) - 1] ?? ''), id = newId('pg'), name = cap(fill(x.deed.name)), can = theirs(fill(x.deed.can));
  drafted({ id, name, wish: 'the giving', code, says: ['You can ' + mine(fill(x.deed.can)) + '.', ...(x.bound.says ? [mine(x.bound.says)] : [])], cannot: [], hides: [hides], madeT: w.now, uses: 0, hooks: [], faults: [], ...(v.id === 'pp_visitor' ? {} : { owner: v.id }) });
  dress(w, { ...self, powers: [...self.powers, { id: 'given-' + id.slice(-6), name, does: [], program: { id } } as unknown as Power].slice(-40) }, v, v.id); w.effect({ kind: 'rite', stage: 'given', pos: c.altar, person: v.id, hue: x.deed.hue, tier: x.deed.tier, durationMs: 14_000 }); w.effect({ kind: 'sound', sound: 'bell', pos: c.altar, loudness: 0.6 });
  const sign = theirs(fill(x.deed.sign)); w.happen({ kind: 'rite.given', filter: 'people', text: 'A visitor received something at the altar: they can ' + can, people: [v.id], pos: c.altar, site: g.site }, { sight: 30, salience: 0.9, interrupt: 'something_unfamiliar', tell: (q, seen) => (seen && q.id !== v.id ? 'Light falls on ' + w.nameFor(q, v) + ' at the altar. At the same moment ' + sign + '.' : null) });
}

// ------------------------------------------------------------ how people come
const giving = (w: World, p: Person): Giving | undefined => { const g = state(w)?.open[p.island]; return g && g.stage !== 'called' && g.stage !== 'end' ? g : undefined; };
const go = (at: readonly number[], manner?: string): Habit => ({ verb: 'go', target: spot(at[0]!, at.length > 2 ? at[2]! : at[1]!), ...(manner ? { manner } : {}) });
const hold = (w: World, s: number, anim: Habit['anim'], as: string, o: Partial<Habit> = {}): Habit => ({ verb: 'wait', minutes: (s / 60) * (w.speed > 60 ? 4 : 1), anim, as, ...o }) as Habit;
/** Whom somebody goes there for, or out of plain curiosity. Few stay at home. */
const comes = (w: World, p: Person, g: Giving): boolean => { if (g.lead === p.id) return true; const x = g.called.find((q) => q.id === p.id); if (x) return x.own || !shy(w, p); const age = w.age(p); if (age < 4 || p.body.vitality < 45) return false; const t = soulOf(w, p).temper; return kin(w, p).some((q) => g.called.some((y) => y.id === q.id)) || chance(w.seed, p.id, Math.floor(w.now / DAY), 'goes there') < 0.86 + 0.1 * t.heart + 0.06 * t.wonder; };
const pulls = (role: 'one' | 'lead' | 'all') => (w: World, p: Person): number => { const g = giving(w, p); if (!g) return 0; const r = g.now === p.id ? 'one' : g.lead === p.id ? 'lead' : 'all'; return r === role && (role === 'one' || comes(w, p, g)) ? 30 : 0; };
export const RITES: Occupation[] = [
  { name: 'receiving at the giving', means: 'step up to the altar and receive', as: 'at the altar', minutes: 12, pull: pulls('one'), lay(w, p) {
    const g = giving(w, p), c = g && churchOf(w, g.site); if (!g || !c || g.now !== p.id) return null; const at = w.at(p), far = dist2(at, [c.kneel[0], 0, c.kneel[1]]), altar = { face: c.altar };
    if (g.stage === 'step' || g.stage === 'light') return [...(far > 0.8 ? [go(c.kneel)] : []), hold(w, 40, 'kneel', 'kneeling at the altar', altar)]; if (g.stage === 'given') return [hold(w, 16, 'look_around', 'looking at their own hands', altar)];
    const o: Vec3 = [c.door[0] + Math.sin(c.out) * 6, c.door[1], c.door[2] + Math.cos(c.out) * 6]; return [...(dist2(at, c.door) > 0.7 ? [go(c.door)] : []), hold(w, 20, 'idle', 'standing before the village', { face: o })]; } },
  { name: 'holding the giving', means: 'stand beside the altar at the giving', as: 'standing beside the altar', minutes: 90, pull: pulls('lead'), lay(w, p) {
    const g = giving(w, p), c = g && churchOf(w, g.site); if (!g || !c || g.lead !== p.id) return null; const q = w.person(g.now); if (dist2(w.at(p), [c.beside[0], 0, c.beside[1]]) > 0.8) return [go(c.beside), hold(w, 10, 'idle', 'standing beside the altar', { face: c.door })];
    return [q ? hold(w, 8, g.stage === 'light' || g.stage === 'given' ? 'cast' : 'gesture', 'holding the giving', { face: w.at(q), with: q.id }) : hold(w, 25, 'idle', 'waiting beside the altar', { face: c.door })]; } },
  { name: 'going to the giving', means: 'go to the giving at the church with the others', as: 'at the giving', minutes: 90, listed: true, pull: pulls('all'), lay(w, p) {
    const g = giving(w, p), c = g && churchOf(w, g.site); if (!g || !c) return null; const l = seats(w, g, c), who = w.person(g.now), taken = new Set<number>(); for (const q of folk(w, g.site)) if (q.id !== p.id && q.routine?.name === 'going to the giving' && typeof q.routine.data?.seat === 'number') taken.add(q.routine.data.seat);
    const d = (p.routine!.data ??= {}); if (typeof d.seat !== 'number' || taken.has(d.seat) || !l[d.seat]) { const near = g.called.some((x) => x.id === p.id) || kin(w, p).some((q) => g.called.some((x) => x.id === q.id)) || w.age(p) > 62, order = l.map((_, i) => i).filter((i) => !taken.has(i)); const i = near ? order[0] : order.find((k) => !l[k]!.inside || chance(p.id, g.t, k) < 0.5); if (i === undefined) return null; d.seat = i; }
    const s = l[d.seat as number]!, at = w.at(p), eyes: Vec3 = s.inside || !c.roofed ? c.altar : c.door, warm = who ? tieOf(p, who) : undefined, child = w.age(p) < 12; if (dist2(at, [s.at[0], 0, s.at[1]]) > 0.9) return [go(s.at), hold(w, 6, 'look_around', 'at the giving', { face: eyes })];
    // The body shows what somebody may feel for whoever stands there. What they say is theirs.
    const shown = g.stage === 'door' || g.stage === 'given', roll = chance(p.id, w.now, 'crowd'), anim = shown && who ? (warm!.warmth > 0.45 ? (roll < 0.35 ? 'wave' : roll < 0.6 ? 'laugh' : roll < 0.7 ? 'cry' : 'point') : warm!.warmth < -0.2 ? (roll < 0.3 ? 'shake_head' : 'guard') : roll < 0.25 ? 'point' : roll < 0.4 ? 'talk' : 'look_around') : g.stage === 'light' ? (roll < 0.25 ? 'kneel' : 'listen') : roll < 0.2 ? 'talk' : roll < 0.3 && child ? 'point' : 'listen';
    return [hold(w, 9 + 14 * chance(p.id, w.now, 'stay'), anim === 'guard' ? 'listen' : anim, 'at the giving', { face: who && shown ? w.at(who) : eyes })]; } },
];
/** What does not wait until the present work is done, and keeps somebody there once it is begun. A plan somebody made for themselves goes before it. */
export function riteDue(w: World, p: Person): string | undefined { if (!working() || p.visitor || p.being) return undefined; const g = giving(w, p); if (!g) return undefined; const name = OURS[g.now === p.id ? 1 : g.lead === p.id ? 2 : 0]!; return (p.routine?.last['!' + name] ?? 0) > w.now ? undefined : name; }

// ------------------------------------------------------------ what is known of it
/** Facts of today and of the custom, for who somebody is. */
export function riteLines(w: World, p: Person): string[] {
  const m = state(w); if (!m || w.age(p) < 5) return []; const c = churchOf(w, p.island), held = m.held[p.island] ?? 0, g = m.open[p.island]; if (!c || !held && !g) return []; const out = held ? ['When somebody ' + (late(p) ? 'comes of age' : 'turns sixteen') + ', a light stands over ' + c.name + ', the village gathers there at dusk, and at the altar they receive something that only they can do. This is called the giving.'] : [];
  if (g && g.called.some((x) => x.id === p.id && !x.given)) out.push('Tonight you are to step up to the altar at ' + c.name + '.'); else if (!p.boon && w.age(p) >= 16) out.push('You have not stood at that altar yet.'); return out;
}
/** Boards for the page: the next evening, who is called, and everybody’s ability. */
export function viewRite(w: World, ref: (id: Id) => PersonRef): RiteView {
  const m = state(w); if (!m) return { on: false, places: [], boons: [] }; const place = (site: { id: Id; label: string }): RitePlace[] => {
    const c = churchOf(w, site.id), all = folk(w, site.id), g = m.open[site.id]; if (!c || !all.length) return []; const { kneel: _k, beside: _b, roofed: _r, ...church } = c, name = c.name;
    return [{ site: site.id, label: site.label, church, name, ...(g ? { t: g.t, stage: g.stage, ...(g.now ? { now: ref(g.now) } : {}), ...(g.lead ? { lead: ref(g.lead) } : {}) } : {}), called: (g?.called ?? []).map((x) => ({ person: ref(x.id), own: x.own, ...(x.given ? { given: true } : {}) })), next: all.filter((p) => !p.boon && w.age(p) < 16).sort((a, b) => w.ripeAt(a, 16) - w.ripeAt(b, 16)).slice(0, 5).map((p) => ({ person: ref(p.id), t: evening(w, w.ripeAt(p, 16), c.kind) })), without: all.filter((p) => !p.boon && w.age(p) >= 16).length, held: m.held[site.id] ?? 0 }]; };
  return { on: true, places: w.store.meta.sites.flatMap(place), boons: [...w.store.t.person.values()].flatMap((p) => viewBoon(w, p, ref) ?? []).sort((a, b) => b.t - a.t) };
}
/** What one person was given, with what they do not know about it. */
export function viewBoon(w: World, p: Person, ref: (id: Id) => PersonRef, b = p.boon): BoonView | undefined {
  const x = b && w.store.t.program.get(b.prog); if (!b) return undefined;
  return { person: ref(p.id), site: b.site, alive: p.alive, age: Math.floor(w.years(p)), name: b.name, can: theirs(b.can), bound: theirs(b.bound), tier: b.tier, hue: b.hue, t: b.t, how: b.how, uses: b.uses, ...(b.usedT !== undefined ? { usedT: b.usedT } : {}), readyT: b.readyT, ...(b.goneT !== undefined ? { goneT: b.goneT } : {}), ...(b.own ? { own: true } : {}), hides: x?.hides?.[0] ?? '', found: Object.values(b.found), due: [...b.due].reverse().map(({ t, text, seen }) => ({ t, text, seen })), ...(b.ru ? { ru: { [b.name]: b.ru.name, [theirs(b.can)]: b.ru.can, [theirs(b.bound)]: b.ru.bound ?? '', [x?.hides?.[0] ?? '']: b.ru.hides, ...Object.fromEntries([...Object.entries(b.found).map(([k, f]) => [k, f.text] as const), ...b.due.map((d) => [d.what, d.text] as const)].flatMap(([k, text]) => { const s = b.ru!.tells?.[k], who = /^([^:]+): /.exec(text)?.[1]; return s ? [[text, s.replace('{who}', who ?? 'другой')]] : []; })) } } : {}) };
}
/** The evening of the day on which somebody has turned sixteen by the time it begins. */
function evening(w: World, t: number, kind: 'house' | 'ground'): number { const o = w.store.meta.calendar.dawnOffset, d = Math.floor((t + o) / DAY) * DAY - o + BEGINS[kind] * HOUR; return Math.max(d >= t ? d : d + DAY, w.now); }
export const churches = (w: World): ChurchView[] => (state(w) ? w.store.meta.sites.flatMap((s) => { const c = churchOf(w, s.id); if (!c) return []; const { kneel: _k, beside: _b, roofed: _r, ...v } = c; return [v]; }) : []);
