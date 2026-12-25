// What comes after death. Everybody who dies goes on in a land of their own, far outside the map: a bright country, a sunken one and the grey shore
// between them. Where somebody comes to is weighed from what the record says of their life, in weigh.ts, and it can change afterwards.
// The dead are shades: a body like the one they had, kept beside the untouched record of their life. They are stirred only while somebody looks.
import { DAY, HOUR, MINUTE, SECOND, type Id, type Vec3 } from '../shared/units.ts';
import type { ActionSpec, Identity, Observation, Seen } from '../shared/mind.ts';
import type { BeyondRow, BeyondView } from '../shared/api.ts';
import { CROWN, MID, PIT, WAYS, beyond, ground, pools, props, realmAt, type Prop, type Realm, type Reason } from '../shared/beyond.ts';
import type { EventRecord, Memory, Person } from './state.ts';
import type { World } from './world.ts';
import { spot, type Habit } from './habit.ts';
import { newPerson } from './found.ts';
import { fullName } from './names.ts';
import { asTold, whoIs } from './perception.ts';
import { tieOf } from './ties.ts';
import { weigh, type Weighed } from './weigh.ts';
import { BEYOND } from './beyond-switch.ts';
import { ago, chance, clamp, dist2, hash, newId, yawTowards } from './util.ts';
import { yearsAt } from './peoples.ts';

export { BEYOND };

/** What makes a body a shade. The person it was stays as they were when they died. */
export interface Shade {
  of: Id; realm: Realm; /** How far in, 0 at the edge to 1 at the heart. */ depth: number; sinceT: number; harm: number; good: number; reasons: Reason[]; weighedT: number;
  /** Where they were from the first day on, and what moved them. */ way: { t: number; realm: Realm; why: 'came' | 'years' | 'forgiven' | 'record' | 'decreed' }[];
  /** Said over them by whoever has the last word. Years and forgiveness do not move it. */ decreed?: { realm: Realm; t: number }; /** Everything they did until then is let go. */ pardonT?: number;
  /** Those they wronged who have let go of it here. */ forgiven?: Id[];
  /** Their usual place. */ spot: [number, number]; /** Years they had when they died. */ years: number; /** Whom they met here already. */ met: Id[];
  /** Standing at a thin place among the living, until then. */ abroad?: { site: Id; until: number }; abroadT?: number; /** Who dreamt of them last, and when. */ dreamt?: Record<Id, number>;
  /** Called back to life since then. */ gone?: number;
}
export const shadeId = (of: Id): Id => 'sh_' + of;
const shadeOf = (w: World, of: Id): Person | undefined => { const s = w.store.t.shade.get(shadeId(of)); return s?.shade && s.shade.gone === undefined ? s : undefined; };
/** Everybody who is there now. */
export const shades = (w: World): Person[] => { const out: Person[] = []; for (const s of w.store.t.shade.values()) if (s.shade!.gone === undefined) out.push(s); return out; };
const russian = (w: World, p: Person): boolean => w.language.natural(p.tongue) === 'ru';

// ---------------------------------------------------------------- the rule
/** A life that weighs less than this on the good side leaves its place open: the shore. */
const ENOUGH = 6;
/** No single harm as heavy as this lets anybody rise before it is forgiven or long past. */
const GRAVE = 8;
/** Years lighten what somebody carries, and on the shore and below they add a little good, for whoever keeps the lamps there. */
export function judge(x: Weighed, years: number, forgiven: readonly Id[], child: boolean, pardonT = -Infinity): { realm: Realm; depth: number; harm: number; good: number } {
  if (child) return { realm: 'high', depth: 0.75, harm: 0, good: x.good };
  const kept = (r: Reason): number => (r.who && forgiven.includes(r.who) || (r.t ?? -Infinity) <= pardonT && pardonT > -Infinity ? 0.12 : 1), harm = Math.max(0, x.reasons.reduce((n, r) => n - Math.min(0, r.v) * kept(r), 0) - 0.08 * years), heavy = x.reasons.some((r) => r.v * kept(r) <= -GRAVE) && 0.08 * years < 5;
  const good = x.good + 0.02 * years; if (heavy && harm >= 3 || harm >= 5 && harm > good * 0.7) return { realm: 'low', depth: clamp((harm - 2) / 18, 0.05, 1), harm, good };
  return harm < 1 + good * 0.1 && good >= ENOUGH && !heavy ? { realm: 'high', depth: clamp((good - ENOUGH) / 9 - harm / 10, 0, 1), harm, good } : { realm: 'shore', depth: 0.5, harm, good };
}

// ---------------------------------------------------------------- places to be
const dry = (x: number, z: number): boolean => ground(x, z) > 0.35;
let stands: { high: Prop[]; low: Prop[]; lamps: Prop[]; boats: Prop[] } | undefined;
const marks = (): NonNullable<typeof stands> => (stands ??= { high: props().filter((p) => p.kind === 'tree'), low: props().filter((p) => p.kind === 'stone'), lamps: props().filter((p) => p.kind === 'lamp'), boats: props().filter((p) => p.kind === 'boat') });
/** A place of one's own: the better the life, the nearer the old tree; the heavier, the nearer the black water. */
function placeFor(w: World, id: Id, realm: Realm, depth: number, beside?: [number, number]): [number, number] {
  const taken = shades(w).filter((s) => s.id !== id && s.shade!.realm === realm).map((s) => s.shade!.spot), free = (x: number, z: number): boolean => dry(x, z) && realmAt(z) === realm && w.space.footing(x, z) % 2 === 1 && taken.every((t) => Math.hypot(t[0] - x, t[1] - z) > 1.5);
  for (let k = 0; k < 400; k++) {
    const a = chance(id, k, 'a') * Math.PI * 2, f = chance(id, k, 'd'); let x: number, z: number;
    if (beside && k < 40) { const r = 1.8 + 2.5 * f; x = beside[0] + Math.cos(a) * r; z = beside[1] + Math.sin(a) * r; }
    else if (realm === 'shore') { x = MID.x + (f - 0.5) * 52; z = MID.z - 74 + 150 * chance(id, k, 'z'); }
    else { const [cx, cz] = realm === 'high' ? CROWN : PIT, r = realm === 'high' ? 31 + 140 * (1 - depth) * (0.45 + 0.55 * f) + 34 * f : 52 + 70 * (1 - depth) * (0.5 + 0.5 * f) + 14 * f; x = cx + Math.cos(a) * r; z = cz + Math.sin(a) * r; }
    if (free(x, z)) return [x, z];
  }
  const s = w.space.stand(realm === 'high' ? CROWN[0] + 32 : MID.x, realm === 'high' ? CROWN[1] : realm === 'low' ? PIT[1] - 60 : MID.z, 40); return s ? [s[0], s[1]] : [MID.x, MID.z];
}
const height = (w: World, x: number, z: number): Vec3 => [x, w.space.ground(x, z), z];
function settleAt(w: World, s: Person, x: number, z: number): void {
  for (let i = 0; i < 6 && shades(w).some((o) => o !== s && !o.shade!.abroad && Math.hypot(o.pos[0] - x, o.pos[2] - z) < 0.9); i++) { const p = w.space.stand(x + Math.cos(i * 1.7) * 1.4, z + Math.sin(i * 1.7) * 1.4, 2); if (p) [x, z] = p; }
  const d = s.shade!; if (s.act?.timer) w.store.cancel(s.act.timer); s.act = undefined; s.motion = undefined; s.plan = []; s.pos = height(w, x, z); s.posture = chance(s.id, Math.floor(w.now / DAY), 'sits') < 0.4 ? 'sit' : 'stand'; s.anim = 'idle';
  const to = d.realm === 'high' ? CROWN : d.realm === 'low' ? PIT : [MID.x + (x < MID.x ? -60 : 60), z]; s.yaw = yawTowards(to[0]! - x, to[1]! - z); w.touch(s);
}

// ---------------------------------------------------------------- who comes, and to where
/** Whoever died a child goes on growing up, and nobody grows old. */
function grow(w: World, s: Person): void { const d = s.shade!, died = d.way[0]!.t, years = d.years >= 20 ? d.years : Math.min(20, d.years + (w.now - died) / w.year); s.bornT = w.now - yearsAt(s.look.blood, years) * w.year; }
/** Somebody known in life is known here too, and so are those who were one's own. */
function link(s: Person, o: Person): boolean {
  const of = o.shade!.of; let some = false; if (s.knows[of] && s.knows[o.id] !== s.knows[of]) { s.knows[o.id] = s.knows[of]; some = true; } if (s.ties?.[of] && !s.ties[o.id]) { s.ties[o.id] = { ...s.ties[of] }; some = true; }
  for (const k of ['parents', 'partners', 'caregivers'] as const) if (s[k].includes(of) && !s[k].includes(o.id)) { s[k].push(o.id); some = true; }
  return some;
}
const recall = (w: World, s: Person, t: number, text: string, salience: number, cues: string[]): void => { w.store.put('memory', { id: newId('mm'), person: s.id, when: '', t, text, kind: 'episode', source: 'lived', certainty: 0.95, salience, cues: cues.map((c) => c.toLowerCase()) } satisfies Memory); };
const NAMED: Record<Realm, string> = { high: 'the bright country', shore: 'the grey shore', low: 'the sunken country' };
const dear = (s: Person, o: Person): number => { const t = tieOf(s, o); return t.warmth + t.closeness; };

function come(w: World, p: Person): Person {
  const old = w.store.t.shade.get(shadeId(p.id)), died = p.diedT ?? w.now, years = w.age(p, died), x = weigh(w, p), child = years < 13; if (child) x.reasons.unshift({ kind: 'child', v: ENOUGH });
  const s: Person = Object.assign(newPerson(w.seed, { id: shadeId(p.id), name: p.name, named: p.named, island: p.island, bornT: p.bornT, bears: p.bears, look: { ...p.look }, tongue: p.tongue, pos: [MID.x, 2, MID.z], calendar: w.store.meta.calendar }), structuredClone({
    voice: p.voice, dispositions: p.dispositions, life: p.life, fluency: p.fluency, parents: p.parents, partners: p.partners, caregivers: p.caregivers, knows: { ...old?.knows, ...p.knows }, ties: { ...old?.ties, ...p.ties }, glossary: p.glossary, skills: p.skills,
    ...(p.byname ? { byname: p.byname } : {}), ...(p.trade ? { trade: p.trade } : {}), ...(p.soul ? { soul: { ...p.soul, mood: undefined } } : {}), ...(p.ways ? { ways: p.ways } : {}), ...(p.profile ? { profile: p.profile } : {}), ...(p.kin ? { kin: p.kin } : {}),
  }));
  s.body = { ...s.body, vitality: 100, energy: 100, food: 100, water: 100, warmth: 100, stress: 0, impairments: [], at: w.now }; s.mind.need = false; s.trade = undefined; if (p.trade) s.trade = p.trade;
  const said = w.store.meta.beyond?.verdict?.[p.id], over = said?.realm && !(child && said.realm === 'low') ? said.realm : undefined, own = judge(x, 0, [], child, said?.pardonT), now = over ? { ...own, realm: over, depth: over === own.realm ? own.depth : 0.5 } : own; if (said) delete w.store.meta.beyond!.verdict![p.id]; s.shade = { of: p.id, realm: now.realm, depth: now.depth, sinceT: died, harm: now.harm, good: now.good, reasons: x.reasons, weighedT: w.now, way: [...(old?.shade?.way ?? []), { t: died, realm: now.realm, why: 'came' }], spot: [MID.x, MID.z], years, met: [], ...(over ? { decreed: { realm: over, t: died } } : {}), ...(said?.pardonT !== undefined ? { pardonT: said.pardonT } : {}), ...(old?.shade?.forgiven ? { forgiven: old.shade.forgiven } : {}) };
  // The way is told from this coming on.
  if (old) s.shade.way = [{ t: died, realm: now.realm, why: 'came' }];
  w.store.put('shade', s); for (const o of shades(w)) if (o !== s) { link(s, o); if (link(o, s)) w.touch(o); }
  recall(w, s, died, 'I died' + (p.causeOfDeath ? ' of ' + p.causeOfDeath : '') + ', and came to a grey shore where lamps stand. ' + (now.realm === 'shore' ? 'I stayed there.' : now.realm === 'high' ? 'From there I walked up into the bright country, above the clouds.' : 'From there my way went down into the sunken country.'), 1, ['death', 'shore']);
  for (const [i, why] of x.reasons.entries()) if (i < 3) void why; grow(w, s); return s;
}
/** Moves on what years and forgiveness change. until: the years that passed before anybody looked are gone through one by one, so that the dates are right. */
function pass(w: World, s: Person, since?: number): boolean {
  const d = s.shade!, from = d.way.at(-1)!.t, died = d.way[0]!.t, child = d.years < 13, x: Weighed = { harm: d.harm, good: d.reasons.reduce((n, r) => n + Math.max(0, r.v), 0), reasons: d.reasons }; let moved = false;
  for (let t = since ?? Math.max(died, Math.min(from, w.now)); t <= w.now; t += w.year / 4) {
    const j = judge(x, (t - died) / w.year, d.forgiven ?? [], child, d.pardonT); d.harm = j.harm; d.good = j.good; if (d.decreed) continue; if (j.realm === d.realm) { d.depth = j.depth; continue; }
    // What somebody was once found worthy of is not taken away because the living forget.
    if (d.realm === 'high') { if (j.realm !== 'low') continue; }
    d.way.push({ t, realm: j.realm, why: (d.forgiven?.length || d.pardonT !== undefined) && d.way.at(-1)!.realm === 'low' ? 'forgiven' : 'years' }); d.realm = j.realm; d.depth = j.depth; d.sinceT = t; moved = true;
    recall(w, s, t, (t - died < 1.5 * w.year ? 'After a year' : 'After ' + Math.round((t - died) / w.year) + ' years') + ' I walked ' + (j.realm === 'high' ? 'up from the grey shore into the bright country.' : j.realm === 'shore' ? 'up out of the sunken country to the grey shore.' : 'down into the sunken country.'), 0.95, ['shore', 'way']);
  }
  return moved;
}
/** The last word over where somebody goes, from whoever may say it. null takes it back, and the record decides again. Of the living it is kept until they die. Nobody who died under thirteen is sent below. */
export function decree(w: World, id: Id, realm: Realm | null): boolean {
  if (!BEYOND.on) return false; const p = w.store.t.person.get(id); if (!p || p.visitor || p.being) return false; const s = p.alive ? undefined : shadeOf(w, id);
  if (!s) { const m = (w.store.meta.beyond ??= { thin: {} }), v = ((m.verdict ??= {})[id] ??= {}); if (realm) v.realm = realm; else delete v.realm; return true; }
  const d = s.shade!; if (realm === 'low' && d.years < 13) return false; if (!realm) { d.decreed = undefined; w.touch(s); return true; }
  d.decreed = { realm, t: w.now }; if (d.realm === realm) { w.touch(s); return true; } d.way.push({ t: w.now, realm, why: 'decreed' }); d.realm = realm; d.sinceT = w.now; d.depth = realm === 'shore' ? 0.5 : 0.3; d.abroad = undefined; d.spot = placeFor(w, s.id, realm, d.depth); settleAt(w, s, ...d.spot);
  recall(w, s, w.now, 'A voice named ' + NAMED[realm] + ', and the way there lay open. I went.', 1, ['shore', 'way', 'voice']); return true;
}
/** Everything they did up to now is let go. Where they go then the rule decides, with that in mind. */
export function pardon(w: World, id: Id): boolean {
  if (!BEYOND.on) return false; const p = w.store.t.person.get(id); if (!p || p.visitor || p.being) return false; const s = p.alive ? undefined : shadeOf(w, id);
  if (!s) { const m = (w.store.meta.beyond ??= { thin: {} }); ((m.verdict ??= {})[id] ??= {}).pardonT = w.now; return true; }
  s.shade!.pardonT = w.now; recall(w, s, w.now, 'A voice said that what I did is let go.', 1, ['voice']); w.touch(s); return true;
}
/** Where one comes into each part of the land of the dead. */
export function entrance(w: World, realm: Realm): Vec3 {
  const at = realm === 'high' ? w.space.stand(CROWN[0] + 32, CROWN[1], 30) : realm === 'low' ? w.space.stand(MID.x, PIT[1] - 60, 30) : w.space.stand(MID.x, MID.z, 14); return at ? height(w, at[0], at[1]) : height(w, MID.x, MID.z);
}
/** Everybody dead who has no place yet gets one, by the same rule as anybody who dies today. Their own record is only read. */
export function settleBeyond(w: World): void {
  if (!BEYOND.on) return; let some = false; const alive = w.dead().filter((p) => !p.player && !shadeOf(w, p.id)).sort((a, b) => (a.diedT ?? 0) - (b.diedT ?? 0));
  for (const s of shades(w)) { const p = w.store.t.person.get(s.shade!.of); if (p?.alive) { leave(w, s); some = true; } }
  for (const p of alive) {
    const s = come(w, p), d = s.shade!, died = d.way[0]!.t; pass(w, s); some = true;
    // Those who were waiting met them on the shore. For somebody who died just now that is where they are.
    const kin = shades(w).filter((o) => o !== s && dear(s, o) > 0.9).sort((a, b) => dear(s, b) - dear(s, a)); for (const o of kin.slice(0, 6)) meet(w, s, o, Math.max(died, o.shade!.way[0]!.t) + 1);
    const near = d.realm === 'shore' ? undefined : kin.find((o) => o.shade!.realm === d.realm && Math.abs(o.shade!.depth - d.depth) < 0.4 && shades(w).filter((x) => x !== s && Math.hypot(x.shade!.spot[0] - o.shade!.spot[0], x.shade!.spot[1] - o.shade!.spot[1]) < 7).length < 4), fresh = w.now - died < DAY; d.spot = placeFor(w, s.id, d.realm, d.depth, near?.shade!.spot);
    if (fresh) { const boat = marks().boats[hash(s.id) % marks().boats.length]!, at = w.space.stand(boat.x * 0.8, boat.z, 14) ?? [MID.x, MID.z]; settleAt(w, s, at[0], at[1]); kin.slice(0, 2).forEach((o, i) => { if (o.act || o.shade!.abroad) return; const x = w.space.stand(at[0] + (i ? 1.6 : -1.6), at[1] + 1, 5); if (x) settleAt(w, o, x[0], x[1]); }); } else settleAt(w, s, ...d.spot);
  }
  if (some) { thin(w); if (w.stirring.length) w.stirring = shades(w); }
}
function meet(w: World, a: Person, b: Person, t: number): void {
  for (const [x, y] of [[a, b], [b, a]] as const) { if (x.shade!.met.includes(y.shade!.of)) continue; x.shade!.met.push(y.shade!.of); if (!x.knows[y.id]) continue; const first = x.shade!.way[0]!.t > y.shade!.way[0]!.t; recall(w, x, t, (first ? 'When I came to the grey shore, ' + fullName(y) + ' was there and knew me.' : fullName(y) + ' came over the water to the grey shore, and we saw each other again.'), 0.9, [y.id, y.shade!.of, y.name, 'shore']); w.touch(x); }
}

/** Once a day, with nobody looking. Nothing of it costs a thought. */
export function dailyBeyond(w: World): void {
  if (!BEYOND.on) return; settleBeyond(w); const met = (a: Person, b: Person): number => w.now - Math.max(a.shade!.way[0]!.t, b.shade!.way[0]!.t); const all = shades(w), day = Math.floor(w.now / DAY); if (!all.length) return;
  for (const s of all) {
    const d = s.shade!; grow(w, s);
    // Once a year whoever was wronged and whoever did it stand face to face on the shore. Some let go of it then, a death never within the first years.
    for (const r of d.reasons) { const o = r.v < -0.2 && r.who ? shadeOf(w, r.who) : undefined; if (!o || d.forgiven?.includes(r.who!) || hash(s.id, o.id, 'when') % w.store.meta.calendar.daysPerYear !== day % w.store.meta.calendar.daysPerYear || met(s, o) < (r.kind === 'killed' ? 5 : 1) * w.year) continue; const soft = clamp(0.1 + 0.18 * tieOf(o, s).warmth - 0.12 * (o.soul?.temper.fire ?? 0) + 0.12 * (o.soul?.temper.give ?? 0) + (/hold a grudge/.test(o.soul?.flaw ?? '') ? -0.08 : 0), 0.015, 0.4) * (r.kind === 'killed' ? 0.5 : 1); if (chance(w.seed, s.id, o.id, day, 'lets go') < soft) forgive(w, o, s); }
    if (pass(w, s, w.now)) { d.spot = placeFor(w, s.id, d.realm, d.depth); const p = w.person(d.of)!; w.store.emit({ kind: 'beyond.moved', filter: 'operator', text: fullName(p) + ', dead for ' + ago(w.now - d.way[0]!.t).replace(/ ago$/, '') + ', went ' + (d.realm === 'high' ? 'up into ' : d.realm === 'low' ? 'down into ' : 'over to ') + NAMED[d.realm], people: [s.id] }); }
    if (w.now - d.weighedT > w.year && chance(s.id, day, 'weighs') < 0.3) { const p = w.store.t.person.get(d.of), x = p && weigh(w, p); d.weighedT = w.now; if (x && x.harm > d.reasons.reduce((n, r) => n - Math.min(0, r.v), 0) + 0.3) { d.reasons = [...x.reasons.filter((r) => r.v < 0), ...d.reasons.filter((r) => r.v >= 0)].sort((a, b) => Math.abs(b.v) - Math.abs(a.v)); } w.touch(s); }
    if (!s.act && !d.abroad) { const other = chance(s.id, day, 'goes') < 0.25 ? all.filter((o) => o !== s && !o.shade!.abroad && dear(s, o) > 1).sort((a, b) => chance(s.id, day, b.id) - chance(s.id, day, a.id))[0] : undefined;
      if (other) { // Those who are apart come together on the shore.
        const same = other.shade!.realm === d.realm, c: [number, number] = same ? other.shade!.spot : placeFor(w, s.id + day, 'shore', 0.5), at = w.space.stand(c[0] + 1.4, c[1] + 0.8, 6); if (at) { settleAt(w, s, at[0], at[1]); if (!same && !other.act) { const b = w.space.stand(at[0] - 1.6, at[1], 5); if (b) { settleAt(w, other, b[0], b[1]); other.yaw = yawTowards(at[0] - b[0], at[1] - b[1]); s.yaw = other.yaw + Math.PI; } } meet(w, s, other, w.now); } }
      else if (dist2(s.pos, [d.spot[0], 0, d.spot[1]]) > 0.5) settleAt(w, s, ...d.spot); }
    if (d.realm !== 'low' && chance(s.id, day, 'water') < 0.06) glimpse(w, s);
    if (d.years < 20) w.touch(s);
  }
  dreams(w, all);
}
function forgive(w: World, o: Person, s: Person): void {
  const d = s.shade!; (d.forgiven ??= []).push(o.shade!.of); w.touch(s); w.touch(o); recall(w, o, w.now, 'I met ' + w.nameFor(o, s) + ' on the grey shore, and let go of what lay between us.', 0.95, [s.id, d.of, 'shore']); recall(w, s, w.now, 'I stood before ' + w.nameFor(s, o) + ' on the grey shore, and they let go of what I had done to them.', 1, [o.id, o.shade!.of, 'shore']);
  w.store.emit({ kind: 'beyond.forgave', filter: 'operator', text: fullName(o) + ' let go of what ' + fullName(s) + ' had done to them', people: [o.id, s.id] });
}
/** The still waters show, now and then, somebody one left behind. What is seen there really happened. */
const SEEN = ['person.born', 'home.made', 'structure.raised', 'office.taken', 'trade.taken', 'person.buried', 'skill.taught', 'text.written', 'gift.drawn', 'mastery.piece', 'knight.made'];
function glimpse(w: World, s: Person): string | undefined {
  const who = w.humans().filter((q) => s.knows[q.id] && dear(s, q) > 0.8).sort((a, b) => chance(s.id, w.now, b.id) * dear(s, b) - chance(s.id, w.now, a.id) * dear(s, a))[0], p = w.store.t.person.get(s.shade!.of); if (!who || !p) return undefined;
  const e = w.store.events({ ref: who.id, limit: 60 }).find((x) => SEEN.includes(x.kind) && x.people[0] === who.id && w.now - x.t < 2 * w.year), text = e && asTold(w, p, e), line = 'In the still water I saw ' + w.nameFor(s, who) + ', alive and ' + Math.floor(w.years(who)) + ' years old.' + (text ? ' ' + text + '.' : ''); recall(w, s, w.now, line, 0.55, [who.id, who.name, 'water']); return line;
}

// ---------------------------------------------------------------- what reaches the living
/** Now and then somebody dreams of one they lost. It shows how things really are over there, and nobody can know that it does. */
function dreams(w: World, all: Person[]): void {
  let n = 0; const order = w.humans().filter((p) => w.age(p) >= 4).sort((a, b) => chance(a.id, w.now) - chance(b.id, w.now));
  for (const p of order) {
    if (n >= 2) return; const lost = all.filter((s) => p.knows[s.shade!.of] && !(p.id in (s.shade!.dreamt ?? {}) && w.now - s.shade!.dreamt![p.id]! < 2 * w.year)).map((s) => { const t = tieOf(p, w.store.t.person.get(s.shade!.of)!), since = (w.now - s.shade!.way[0]!.t) / w.year; return { s, v: Math.max(0, Math.abs(t.warmth) * t.closeness) * (since < 1 ? 0.05 : 0.006) }; }).filter((x) => x.v > 0.0015).sort((a, b) => b.v - a.v)[0];
    if (!lost || chance(w.seed, p.id, w.now, 'dream') > lost.v) continue; const { s } = lost, d = s.shade!, name = w.nameFor(p, w.store.t.person.get(d.of)!), said = lastWord(w, s); n++; (d.dreamt ??= {})[p.id] = w.now; w.touch(s);
    const where = d.realm === 'high' ? 'They stood in clear light on a high meadow, with clouds lying below' : d.realm === 'low' ? 'They stood in a dark hollow among stones, bent, as if they carried something' : 'They stood on a grey shore beside a lamp and looked out over still water';
    w.remember(p, 'I dreamt of ' + name + ', who is dead. ' + where + '.' + (said ? ' They said: "' + said + '"' : ' They said nothing.'), { certainty: 0.35, salience: 0.72, cues: ['dream', name, d.of] }); w.tell(p, 'You dreamt of ' + name + ' in the night.');
    w.store.emit({ kind: 'dream.came', filter: 'people', text: p.name + ' dreamt of ' + fullName(s) + ', who is dead', people: [p.id], pos: w.at(p) });
  }
}
/** What a shade last said or noted for themselves. */
const lastWord = (w: World, s: Person): string | undefined => (w.store.recall.get(s.id) ?? []).findLast((m) => m.kind === 'note')?.text.replace(/"/g, '').slice(0, 160);

/** One place on each land, beside the oldest grave there, where the border is thin. It is chosen once and stays. */
function thin(w: World): Record<Id, Vec3> {
  const m = (w.store.meta.beyond ??= { thin: {} }), graves = [...w.store.t.structure.values()].filter((s) => s.kind === 'grave');
  for (const site of w.store.meta.sites) { if (m.thin[site.id]) continue; const mine = graves.filter((g) => g.island === site.id), g = mine.sort((a, b) => (w.person(a.holds)?.diedT ?? 0) - (w.person(b.holds)?.diedT ?? 0))[0]; if (!g) continue; for (let k = 0; k < 40; k++) { const a = chance(g.id, k) * Math.PI * 2, r = 2.6 + k * 0.12, at = w.space.stand(g.pos[0] + Math.cos(a) * r, g.pos[2] + Math.sin(a) * r, 3); if (at && [...w.store.t.structure.values()].every((s) => s.kind === 'grave' ? Math.hypot(s.pos[0] - at[0], s.pos[2] - at[1]) > 1.1 : Math.hypot(s.pos[0] - at[0], s.pos[2] - at[1]) > Math.max(s.w, s.d) * 0.6 + (k < 24 ? 1.6 : 0.4)) && !w.space.insideOf(at[0], at[1])) { m.thin[site.id] = height(w, at[0], at[1]); break; } } }
  return m.thin;
}
export const thinPlaces = (w: World): Vec3[] => (BEYOND.on ? Object.values(w.store.meta.beyond?.thin ?? {}) : []);
const dim = (w: World): boolean => w.weather.daylight(w.now) < 0.3;
/** What anybody feels who stands there. */
export const chill = (w: World, p: Person): string[] => { if (!BEYOND.on || p.shade) return []; const at = w.at(p); return thinPlaces(w).some((x) => dist2(x, at) < 4) ? [dim(w) ? 'The air is colder here than a few steps away, and quite still. No sound seems to come from anywhere.' : 'The air is a little colder here than a few steps away.'] : []; };
/** After dark, where somebody stands who was close to one of the dead, that one may come to the border for a while. Anybody who is there can see and speak with them. */
export function atTheBorder(w: World): void {
  if (!BEYOND.on || w.speed > 60) return;
  for (const s of shades(w)) { const a = s.shade!.abroad; if (!a) continue; const near = w.living().some((q) => !q.being && dist2(w.at(q), s.pos) < 18 && w.conscious(q)); if (w.now < a.until && dim(w) && (near || w.now < a.until - 6 * MINUTE)) continue; withdraw(w, s); }
  // One chance in ten minutes, however often this is asked.
  if (!dim(w)) return; const turn = Math.floor(w.now / (10 * MINUTE)), places = w.store.meta.beyond?.thin ?? {};
  for (const [site, at] of Object.entries(places)) {
    const here = w.living().filter((q) => !q.being && w.conscious(q) && w.age(q) >= 5 && dist2(w.at(q), at) < 11 && w.canSee(q, at, 14)); if (!here.length || shades(w).some((s) => s.shade!.abroad?.site === site)) continue;
    const who = here[hash(turn, site) % here.length]!, s = shades(w).filter((x) => (!x.shade!.abroadT || w.now - x.shade!.abroadT > (who.visitor ? 2 * HOUR : w.year / 2)) && w.age(x) >= 6 && (who.visitor ? x.island === site : !!who.knows[x.shade!.of] && tieOf(who, w.store.t.person.get(x.shade!.of)!).closeness > 0.3)).sort((a, b) => chance(b.id, turn) - chance(a.id, turn))[0];
    if (!s || chance(w.seed, s.id, turn, 'comes') > (who.visitor ? 0.3 : 0.03)) continue; const d = s.shade!, spot_ = w.space.stand(at[0], at[2], 3); if (!spot_) continue;
    if (s.act?.timer) w.store.cancel(s.act.timer); s.act = undefined; s.motion = undefined; s.plan = []; s.pos = height(w, spot_[0], spot_[1]); s.posture = 'stand'; s.anim = 'idle'; const eye = w.at(who); s.yaw = yawTowards(eye[0] - s.pos[0], eye[2] - s.pos[2]); d.abroad = { site, until: w.now + 12 * MINUTE }; d.abroadT = w.now; if (!w.stirring.includes(s)) w.stirring = [...w.stirring, s]; w.touch(s);
    const saw = here.filter((q) => !q.visitor); for (const q of here) { const known = q.knows[d.of], line = known ? known + ', who is dead, stands ' + w.where(q, s.pos) + ', pale, and what is behind them shows through.' : 'A pale figure stands ' + w.where(q, s.pos) + ' where nobody was, and what is behind it shows through.'; w.tell(q, line); w.remember(q, line, { salience: 1, certainty: 0.8, cues: ['death', known ?? 'figure', d.of] }); w.interrupt(q, 'always'); }
    recall(w, s, w.now, 'I came to a place where the border is thin, beside the graves, and saw the living.', 0.9, ['border']); w.tell(s, 'You stand beside the graves in the land of the living. You see ' + here.map((q) => w.nameFor(s, q)).join(' and ') + '.');
    w.store.emit({ kind: 'beyond.seen', filter: 'people', text: (saw.map((q) => q.name).join(' and ') || 'A visitor') + ' saw ' + fullName(s) + ', who is dead, beside the graves', people: here.map((q) => q.id), pos: s.pos, site }); w.need(s);
  }
}
function withdraw(w: World, s: Person): void {
  const d = s.shade!, at = s.pos; for (const q of w.living()) if (!q.being && w.canSee(q, at, 40)) w.tell(q, cap(w.nameFor(q, s)) + ' is no longer there.'); d.abroad = undefined; w.onCancelMind(s.id); s.mind.need = false; settleAt(w, s, ...d.spot); if (!awake.has(w)) w.stirring = w.stirring.filter((x) => x !== s);
}
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

// ---------------------------------------------------------------- stirring while somebody looks
const awake = new WeakSet<World>();
/** While somebody is there, or looks in from outside, the dead walk about and answer. Otherwise they rest where they are, which costs nothing. */
export function waken(w: World, on: boolean): void {
  if (on === awake.has(w)) return;
  if (on) { awake.add(w); settleBeyond(w); w.stirring = shades(w); for (const s of w.stirring) { grow(w, s); const r = (s.routine ??= { startT: w.now, untilT: 0, last: {}, thinkT: 0 }); r.auto = true; r.thinkT = w.now + HOUR + chance(s.id, w.now, 'think') * DAY; r.untilT = 0; w.touch(s); } return; }
  awake.delete(w); for (const s of w.stirring) if (!s.shade!.abroad) lay(w, s); w.stirring = w.stirring.filter((s) => s.shade!.abroad);
}
function lay(w: World, s: Person): void { if (s.act?.timer) w.store.cancel(s.act.timer); if (s.motion) { s.pos = w.at(s); s.motion = undefined; } s.act = undefined; s.plan = []; s.mind.need = false; s.mind.request = undefined; w.onCancelMind(s.id); if (s.anim !== 'idle') s.anim = 'idle'; w.touch(s); }
/** Nothing half done survives a stop. */
export function openBeyond(w: World): void { if (!BEYOND.on) return; awake.delete(w); w.stirring = []; for (const s of shades(w)) { grow(w, s); if (s.shade!.abroad) { s.shade!.abroad = undefined; settleAt(w, s, ...s.shade!.spot); } lay(w, s); } settleBeyond(w); thin(w); }
/** Whoever has just thought does not think again before the next day, unless somebody speaks to them. */
export const seldom = (w: World, s: Person): number => w.now + (0.7 + 0.6 * chance(s.id, w.now, 'think')) * DAY;

/** How somebody there spends their time, from their own place and from where they belong. */
export function pastime(w: World, s: Person): Habit[] {
  const d = s.shade!, at = w.at(s), n = w.now, k = chance(s.id, n, 'what'), m = (a: number, b: number): number => a + (b - a) * chance(s.id, n, 'long'), face = (as: string, anim: Habit['anim'], minutes: number, to?: [number, number]): Habit => ({ verb: 'wait', minutes, as, ...(anim ? { anim } : {}), ...(to ? { face: [to[0], 0, to[1]] as Vec3 } : {}) });
  if (d.abroad) { const q = w.living().filter((x) => !x.being && dist2(w.at(x), at) < 20).sort((a, b) => dist2(w.at(a), at) - dist2(w.at(b), at))[0]; return [{ verb: 'wait', minutes: 1, as: 'standing still', ...(q ? { with: q.id } : {}) }]; }
  // Somebody who is being spoken with stays.
  const ear = s.heard.at(-1); if (ear && n - ear.t < 90 * SECOND) { const q = w.person(ear.from === s.id ? ear.to : ear.from); if (q && dist2(w.at(q), at) < 14) return [{ verb: 'wait', minutes: 0.5, as: 'listening', with: q.id, anim: 'listen' }]; }
  const go = (x: number, z: number, r = 3): Habit[] => { if (Math.hypot(x - at[0], z - at[2]) < 1.5) return []; // Nobody ends a way exactly where the next one does.
    const p = w.space.stand(x + (chance(s.id, 'aside') - 0.5) * 4, z + (chance(s.id, 'along') - 0.5) * 4, r + 3); return p && Math.hypot(p[0] - at[0], p[1] - at[2]) < 120 ? [{ verb: 'go', target: spot(p[0], p[1]) }] : []; }, close = (l: readonly Prop[], r = 55): Prop | undefined => l.filter((p) => Math.hypot(p.x - at[0], p.z - at[2]) < r).sort((a, b) => chance(s.id, n, b.seed) - chance(s.id, n, a.seed))[0];
  const home = go(...d.spot), far = Math.hypot(d.spot[0] - at[0], d.spot[1] - at[2]); if (far > 70) { const line = WAYS[d.spot[1] < MID.z ? 0 : 1]!, near = [...line].sort((a, b) => Math.hypot(a[0] - at[0], a[2] - at[2]) - Math.hypot(b[0] - at[0], b[2] - at[2]))[0]!, i = line.indexOf(near), want = [...line].sort((a, b) => Math.hypot(a[0] - d.spot[0], a[2] - d.spot[1]) - Math.hypot(b[0] - d.spot[0], b[2] - d.spot[1]))[0]!, j = line.indexOf(want), next = line[i + Math.sign(j - i)] ?? near; return [...go(next[0], next[2]), face('looking back', 'look_around', 0.4)]; }
  const mate = w.stirring.filter((o) => o !== s && !o.motion && !o.shade!.abroad && dist2(o.pos, at) < 45 && dear(s, o) > 0.8 && w.age(o) >= 3).sort((a, b) => chance(s.id, n, b.id) - chance(s.id, n, a.id))[0];
  if (mate && k < 0.3) { if (!mate.act || mate.act.step.verb === 'wait' && mate.routine?.auto) { const t = mate.act?.timer; if (t) { w.store.cancel(t); mate.act = undefined; } mate.posture = 'stand'; mate.plan = [{ verb: 'wait', minutes: 3, as: 'talking quietly', with: s.id, anim: 'listen' } as Habit]; w.touch(mate); w.onIdle(mate.id); } return [{ verb: 'go', target: '#' + mate.id }, { verb: 'wait', minutes: m(2, 5), as: 'talking quietly', with: mate.id, anim: 'talk' }]; }
  if (d.realm === 'high') {
    const pool = pools.filter((p) => Math.hypot(p.x - at[0], p.z - at[2]) < 70 + p.r)[hash(s.id, n) % 8 % Math.max(1, pools.filter((p) => Math.hypot(p.x - at[0], p.z - at[2]) < 70 + p.r).length)], tree = close(marks().high);
    if (k < 0.5 && pool) { const a = Math.atan2(at[0] - pool.x, at[2] - pool.z) + (chance(s.id, n, 'side') - 0.5) * 1.6; if (chance(s.id, n, 'sees') < 0.3) glimpse(w, s); return [...go(pool.x + Math.sin(a) * (pool.r + 1), pool.z + Math.cos(a) * (pool.r + 1)), face('looking into the still water', 'kneel', m(2, 6), [pool.x, pool.z])]; }
    if (k < 0.62 && tree) return [...go(tree.x + 1.6, tree.z + 1), face('tending a young tree', 'reach', m(1, 3), [tree.x, tree.z])]; if (k < 0.72) return [...home, face('singing softly', 'sing', m(1, 3))]; if (k < 0.78 && w.age(s) < 16) return [face('dancing', 'dance', m(0.5, 1.5))];
    return [...home, { verb: 'sit' }, face('looking out over the clouds', 'idle', m(3, 9))];
  }
  if (d.realm === 'low') {
    const stone = close(marks().low), r = Math.hypot(at[0] - PIT[0], at[2] - PIT[1]);
    if (k < 0.58 && stone) return [...go(stone.x + Math.sin(stone.yaw) * 1.3, stone.z + Math.cos(stone.yaw) * 1.3), face('standing before a stone', chance(s.id, n, 'bows') < 0.5 ? 'mourn' : 'idle', m(3, 8), [stone.x, stone.z])];
    if (k < 0.74 && r < 110) { const a = Math.atan2(at[0] - PIT[0], at[2] - PIT[1]), e = [54, 52, 50, 48, 46, 44].find((q) => ground(PIT[0] + Math.sin(a) * q, PIT[1] + Math.cos(a) * q) < 0.8) ?? 52; return [...go(PIT[0] + Math.sin(a) * (e + 1.5), PIT[1] + Math.cos(a) * (e + 1.5)), face('staring into the black water', 'kneel', m(3, 8), [PIT[0], PIT[1]])]; }
    if (k < 0.86) { const o = close(marks().low, 40); if (o) return [...go(o.x + 1.4, o.z), face('heaving at a stone', 'push', m(0.6, 1.6), [o.x, o.z])]; }
    return [...home, { verb: 'sit' }, face('sitting bent over', 'idle', m(4, 10))];
  }
  const lamp = close(marks().lamps); if (k < 0.55 && lamp) return [...go(lamp.x + 0.9, lamp.z + 0.4), face('tending a lamp', 'reach', m(0.6, 2), [lamp.x, lamp.z])];
  const boat = close(marks().boats, 60); if (k < 0.7 && boat) return [...go(boat.x * 0.92, boat.z), face('waiting beside a boat', 'look_around', m(2, 5), [boat.x * 1.4, boat.z])];
  return [...home, ...(k > 0.85 ? [{ verb: 'sit' } as Habit] : []), face('looking out over the water', 'idle', m(3, 8), [MID.x + (at[0] < MID.x ? -90 : 90), at[2]])];
}

// ---------------------------------------------------------------- what a shade perceives and knows
const VERBS_THERE = new Set(['go', 'follow', 'turn', 'sit', 'stand', 'say', 'gesture', 'look', 'embrace', 'sing', 'wait', 'rest', 'remember']);
const CAUSES: Record<string, [string, string]> = { 'old age': ['of old age', 'от старости'], burns: ['of burns', 'от ожогов'], weakness: ['of weakness', 'от слабости'], hunger: ['of hunger', 'от голода'], thirst: ['of thirst', 'от жажды'], cold: ['of cold', 'от холода'], drowning: ['by drowning', 'в воде'], 'a blow with a weapon': ['of a blow with a weapon', 'от удара оружием'], 'an arrow': ['of an arrow', 'от стрелы'] };
const some = (n: number, one: string, few: string, many: string): string => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : n % 10 > 1 && n % 10 < 5 && (n % 100 < 11 || n % 100 > 14) ? few : many}`, yearsRu = (n: number): string => some(n, 'год', 'года', 'лет'), timesRu = (n: number): string => some(n, 'раз', 'раза', 'раз');
/** One line of the weighing as the person themselves would know it. */
function own(w: World, s: Person, r: Reason): string | undefined {
  const o = w.person(r.who), ru = russian(w, s), n = r.n ?? 1, f = s.bears, who = o ? (o.id === s.shade!.of ? undefined : s.knows[o.id] ?? (ru ? 'кто-то' : 'somebody')) : undefined, e = (m: string, w_: string): string => (f ? w_ : m);
  if (!ru) { const x = who ?? 'somebody', t = n > 1 ? `${n} times` : 'once'; return ({ killed: `You killed ${x}.`, struck: `You struck ${x}, ${t}.`, shot: `You shot at ${x}, ${t}.`, took: `You took what belonged to ${x}, ${t}.`, slighted: `You hurt ${x} with words, ${t}.`, denied: `You wronged ${x} and would not hear of it.`, broke: r.who === s.shade!.of ? 'You broke the vow you had sworn.' : `You broke your word to ${x}.`, pressed: `You took from ${x} for a debt what they needed.`, threatened: `You threatened ${x}.`, resented: who ? `${x} never forgave you.` : undefined, cared: `You cared for others ${n > 1 ? n + ' times' : 'once'}${who ? ', most of all for ' + x : ''}.`, fed: `You fed others ${t}.`, buried: n > 1 ? `You buried ${n} of your dead.` : 'You buried somebody.', taught: 'You taught others what you knew.', gave: 'You gave away what was yours.', kept: 'You made good what you owed.', forgave: 'You let quarrels rest.', spared: 'You had power over somebody and let them off.', built: 'You built what others live in.', wrote: 'You left writing behind.', served: 'You held an office for the others.', guarded: 'You stood between the others and a creature.', worked: 'You worked for the food and light of the others all your days.', raised: n > 1 ? `You brought up ${n} children.` : 'You brought up a child.', loved: 'Many held you dear.' } as Partial<Record<Reason['kind'], string | undefined>>)[r.kind]; }
  const t = timesRu(n), x = who ?? 'кого-то'; return ({ killed: `На тебе смерть: ${who ?? 'человек'}. Это ${e('сделал', 'сделала')} ты.`, struck: `Ты ${e('бил', 'била')} другого человека: ${x}, ${t}.`, shot: `Ты ${e('стрелял', 'стреляла')} в человека: ${x}, ${t}.`, took: `Ты ${e('брал', 'брала')} чужое: ${x}, ${t}.`, slighted: `Твои слова ранили: ${x}, ${t}.`, denied: `Перед тобой стоит чужая обида: ${x}. Ты и слышать о ней не ${e('хотел', 'хотела')}.`, broke: r.who === s.shade!.of ? `Ты ${e('нарушил', 'нарушила')} клятву.` : `Ты не ${e('сдержал', 'сдержала')} слова: ${x}.`, pressed: `Ты ${e('забрал', 'забрала')} за долг последнее: ${x}.`, threatened: `Ты ${e('угрожал', 'угрожала')}: ${x}.`, resented: who ? `${x} так и не простит тебя при жизни.` : undefined, cared: `Ты ${e('заботился', 'заботилась')} о других ${t}.`, fed: `Ты ${e('кормил', 'кормила')} других ${t}.`, buried: `Ты ${e('хоронил', 'хоронила')} своих мёртвых.`, taught: `Ты ${e('учил', 'учила')} других тому, что ${e('умел', 'умела')}.`, gave: `Ты ${e('отдавал', 'отдавала')} своё другим.`, kept: `Ты ${e('возвращал', 'возвращала')} то, что ${e('был', 'была')} ${e('должен', 'должна')}.`, forgave: `Ты ${e('умел', 'умела')} оставить ссору.`, spared: `У тебя была власть над другим, и ты ${e('отпустил', 'отпустила')} его.`, built: `Ты ${e('построил', 'построила')} дома, где живут другие.`, wrote: 'После тебя остались записи.', served: `Ты ${e('служил', 'служила')} всем в своей должности.`, guarded: `Ты ${e('встал', 'встала')} между людьми и чудовищем.`, worked: `Ты всю жизнь ${e('работал', 'работала')} ради еды и света для всех.`, raised: n > 1 ? `Ты ${e('вырастил', 'вырастила')} детей: их ${n}.` : `Ты ${e('вырастил', 'вырастила')} ребёнка.`, loved: `Тебя многие любили.` } as Partial<Record<Reason['kind'], string | undefined>>)[r.kind];
}
/** What a life held, from the events that name it. Facts only: whoever has few memories left is not given invented ones. */
const HELD: Record<string, number> = { 'person.killed': 10, 'person.born': 8, 'home.made': 7, 'office.taken': 7, 'knight.made': 7, 'rule.claimed': 9, 'rule.crowned': 9, 'monster.turned': 9, 'monster.restored': 8, 'person.returned': 10, 'fight.struck': 5, 'gift.drawn': 6, 'trade.taken': 5, 'structure.raised': 5, 'mastery.piece': 6, 'text.written': 3.5, 'person.buried': 5, 'skill.taught': 4, 'person.resolved': 4, 'offer.agreed': 5, 'sea.crossed': 1.5, 'quarrel.blows': 4, 'person.hurt': 2 };
export function lifeOf(w: World, p: Person, most = 12): { t: number; text: string; weight: number; people: Id[] }[] {
  const end = p.diedT ?? w.now, seen = new Map<string, number>(), out: { t: number; text: string; weight: number; people: Id[] }[] = [];
  for (const m of p.soul?.marks ?? []) out.push({ t: m.t, text: cap(m.text) + '.', weight: 6 + 3 * Math.abs(m.v), people: m.who ? [m.who] : [] });
  const rows = (w.store.db.prepare(`SELECT e.v FROM event_ref r JOIN event e ON e.seq = r.seq WHERE r.ref = ? AND e.kind IN (${Object.keys(HELD).map(() => '?').join(',')}) ORDER BY r.seq`).all(p.id, ...Object.keys(HELD)) as { v: string }[]).map((r) => JSON.parse(r.v) as EventRecord);
  for (const e of rows) { if (e.t > end || (e.kind === 'offer.agreed' && !/: household\b/.test(e.text)) || e.kind === 'person.born' && e.people[1] !== p.id && out.some((x) => Math.abs(x.t - e.t) < HOUR)) continue; const n = seen.get(e.kind) ?? 0; seen.set(e.kind, n + 1); const text = e.kind === 'person.born' && e.people[1] === p.id ? undefined : asTold(w, p, e)?.replace(/^(you made up) their/i, '$1 your'); if (text) out.push({ t: e.t, text: cap(text) + '.', weight: HELD[e.kind]! * 0.8 ** n, people: e.people.filter((x) => x !== p.id) }); }
  return out.sort((a, b) => b.weight - a.weight).slice(0, most).sort((a, b) => a.t - b.t);
}
const since = (w: World, t: number): number => Math.floor((w.now - t) / w.year);
/** Who they are to themselves. */
export function selfThere(w: World, s: Person): Identity {
  const d = s.shade!, p = w.store.t.person.get(d.of)!, ru = russian(w, s), died = d.way[0]!.t, n = since(w, died), age = Math.floor(w.years(p, died)), cause = CAUSES[p.causeOfDeath ?? ''], e = (m: string, f: string): string => (s.bears ? f : m), all = shades(w), kin = all.filter((o) => o !== s && dear(s, o) > 0.75).sort((a, b) => dear(s, b) - dear(s, a)).slice(0, 10), by = (r: Realm): string[] => kin.filter((o) => o.shade!.realm === r).map((o) => w.nameFor(s, o));
  const PLACE = ru ? { high: 'в светлой стране', shore: 'на сером берегу', low: 'в низкой стране' } : { high: 'in the bright country', shore: 'on the grey shore', low: 'in the sunken country' }, life: string[] = [];
  life.push(ru ? `Ты ${e('умер', 'умерла')}${cause ? ' ' + cause[1] : ''}, когда тебе было ${yearsRu(age)}. С тех пор ${n < 1 ? 'не прошло и года' : some(n, 'прошёл', 'прошло', 'прошло').replace(/^\d+ /, '') + ' ' + yearsRu(n)}. Ты это знаешь и помнишь свою жизнь.` : `You died ${cause ? cause[0] : p.causeOfDeath ? 'of ' + p.causeOfDeath : ''}${cause || p.causeOfDeath ? ' ' : ''}when you were ${age}. That was ${n < 1 ? 'less than a year' : n + (n > 1 ? ' years' : ' year')} ago. You know this, and you remember your life.`);
  life.push(ru ? `Теперь ты ${PLACE[d.realm]}${d.way.length > 1 ? `, а до того ${e('был', 'была')} ${PLACE[d.way.at(-2)!.realm]}` : ''}.` : `You are ${PLACE[d.realm]} now${d.way.length > 1 ? `, and were ${PLACE[d.way.at(-2)!.realm]} before` : ''}.`);
  for (const r of [d.realm, ...(['high', 'shore', 'low'] as const).filter((x) => x !== d.realm)]) { const l = by(r); if (l.length) life.push((ru ? cap(PLACE[r]) + (r === d.realm ? ', как и ты: ' : ': ') : cap(PLACE[r]) + (r === d.realm ? ', like you: ' : ': ')) + l.join(', ') + '.'); }
  const left = w.humans().filter((q) => s.knows[q.id] && dear(s, q) > 1).sort((a, b) => dear(s, b) - dear(s, a)).slice(0, 6).map((q) => s.knows[q.id]!); if (left.length) life.push((ru ? 'Среди живых остались: ' : 'Still among the living: ') + left.join(', ') + '.');
  const lines = d.reasons.map((r) => own(w, s, r)).filter((x): x is string => !!x), bad = d.reasons.map((r) => (r.v < 0 ? own(w, s, r) : undefined)).filter((x): x is string => !!x); life.push((ru ? 'Здесь никому не надо говорить, что весит в прожитой жизни, это видно самому: ' : 'Nobody here has to be told what weighs of a life. You see it yourself: ') + [...new Set([...bad.slice(0, 5), ...lines])].slice(0, 7).join(' '));
  if (d.forgiven?.length) life.push((ru ? 'Здесь тебе простили: ' : 'Here you were forgiven by ') + d.forgiven.map((x) => s.knows[x] ?? (ru ? 'кто-то' : 'somebody')).join(', ') + '.');
  if (d.realm === 'low') life.push(ru ? 'Тебя никто не держит. Дорога на серый берег открыта, но пока сделанное лежит на тебе, ты каждый раз возвращаешься вниз. Легче становится, когда тот, кому ты причинил зло, отпускает это, или когда проходят долгие годы.' .replace('причинил', e('причинил', 'причинила')) : 'Nobody holds you. The way to the grey shore is open, but as long as what you did lies on you, you come back down every time. It grows lighter when whoever you harmed lets go of it, or when long years pass.');
  // What was said of them while they lived is said in the present. It is over.
  if (d.years >= 20) life.push(...s.life.slice(0, 6).map((x) => (ru ? 'Так было при жизни: ' : 'So it was while you lived: ') + x));
  if ((w.store.recall.get(d.of)?.length ?? 0) < 90) life.push(...lifeOf(w, p, 8).map((x) => (ru ? 'При жизни: ' : 'While you lived: ') + x.text)); return { ...whoIs(w, s), life };
}
/** The world as it is around a shade. What the ordinary senses report of weather, hunger and coasts does not hold there. */
export function there(w: World, s: Person, o: Observation): Observation {
  const d = s.shade!, at = w.at(s), ru = russian(w, s), home = beyond(at[0], at[2]), realm = realmAt(at[2]), T = (en: string, r: string): string => (ru ? r : en), way = (x: number, z: number): string => w.where(s, [x, 0, z]), seen: Seen[] = [];
  const allowed = (o.allowed as ActionSpec[]).filter((a) => VERBS_THERE.has(a.verb) && (home || !['go', 'follow', 'sit', 'embrace'].includes(a.verb)));
  if (!home) return { ...o, now: { ...o.now, place: T('beside the graves in the land of the living, where you do not belong any more. You feel that you cannot stay long', 'у могил, в земле живых, где тебе больше нет места. Ты чувствуешь, что долго здесь не пробыть') }, body: { ...o.body, sensations: [T('You feel neither cold nor hunger. Your hands pass through things.', 'Ты не чувствуешь ни холода, ни голода. Руки проходят сквозь вещи.')], holding: [] }, offers: [], pursuits: [], allowed };
  const spots: [string, string, number, number][] = [[T('the grey shore where both countries meet', 'серый берег, где сходятся обе страны'), 'pl_shore', MID.x, MID.z], [T('the old tree on the height of the bright country', 'старое дерево на вершине светлой страны'), 'pl_tree', CROWN[0], CROWN[1] + 34], [T('the black water in the sunken country', 'чёрная вода в низкой стране'), 'pl_water', PIT[0], PIT[1] - 54], [T('the place where you usually are', 'место, где ты обычно бываешь'), 'pl_own', ...d.spot]];
  s.places = spots.map(([name, id, x, z]) => ({ id, name, x, z })); const add = (id: string, what: string, x: number, z: number): void => { if (Math.hypot(x - at[0], z - at[2]) < 90) seen.push({ ref: w.ref(s, id), what, where: way(x, z) }); };
  const by = (l: readonly { x: number; z: number }[]): { x: number; z: number } | undefined => [...l].sort((a, b) => Math.hypot(a.x - at[0], a.z - at[2]) - Math.hypot(b.x - at[0], b.z - at[2]))[0], put = (id: string, what: string, p?: { x: number; z: number }): void => { if (!p) return; s.places.push({ id, name: what, x: p.x, z: p.z }); add(id, what, p.x, p.z); };
  if (realm === 'high') { put('pl_pool', T('still water that is clear to the bottom. Sometimes it shows somebody you left behind', 'тихая вода, прозрачная до дна. Иногда в ней видно кого-то из оставшихся'), by(pools)); put('pl_young', T('pale trees', 'светлые деревья'), by(marks().high)); if (dist2(at, [CROWN[0], 0, CROWN[1]]) < 90) add('pl_tree', T('the old tree, taller than any house', 'старое дерево выше любого дома'), CROWN[0], CROWN[1]); }
  else if (realm === 'low') { put('pl_stone', T('standing stones, one for each harm that was never made good', 'стоячие камни, по одному на каждое зло, которое не загладили'), by(marks().low)); if (Math.hypot(at[0] - PIT[0], at[2] - PIT[1]) < 95) add('pl_water', T('black water without a ripple', 'чёрная вода без единой волны'), PIT[0], PIT[1] - 50); }
  else { put('pl_lamp', T('a lamp on a post', 'лампа на столбе'), by(marks().lamps)); put('pl_boat', T('a boat on the sand. Whoever dies comes in one', 'лодка на песке. На таких приходят умершие'), by(marks().boats)); }
  const weather = realm === 'high' ? [T('clear light from everywhere', 'ясный свет отовсюду'), T('clouds lie far below', 'облака лежат далеко внизу')] : realm === 'low' ? [T('red dusk under a black sun', 'красные сумерки под чёрным солнцем'), T('ash falls', 'падает пепел')] : [T('grey light without a sun', 'серый свет без солнца'), T('no wind', 'ветра нет')];
  const bad = d.reasons.find((r) => r.v < -0.5 && !(r.who && d.forgiven?.includes(r.who))), heavy = bad && own(w, s, bad), feels = [T('You feel neither hunger nor pain. Nothing hurts any more.', 'Ты не чувствуешь ни голода, ни боли. Ничего больше не болит.'), ...(heavy ? [T('It lies on you like a stone: ', 'Это лежит на тебе камнем: ') + heavy] : [])];
  return { ...o, now: { time: T('there is neither day nor night here', 'здесь нет ни дня, ни ночи'), weather, place: realm === 'high' ? T('in the bright country, above the clouds', 'в светлой стране, над облаками') : realm === 'low' ? T('in the sunken country, behind the black ridge', 'в низкой стране, за чёрным гребнем') : T('on the grey shore', 'на сером берегу') }, body: { ...o.body, sensations: [...feels, ...o.body.sensations.filter((x) => /^You (?:are|feel) (?:glad|sad|moved)/.test(x))], holding: [], carryingRoom: T('your hands are empty', 'в руках ничего нет') }, surroundings: seen, knownPlaces: spots.map(([name, id, x, z]) => ({ ref: w.ref(s, id), name, where: way(x, z) })), things: [], offers: [], pursuits: [], allowed };
}

// ---------------------------------------------------------------- called back
/** They leave the place they were in. A little of it stays with them, as faint as a dream, and what the record knows of their life stands in for what they have lost. */
export function called(w: World, person: Id): void {
  if (!BEYOND.on) return; const p = w.store.t.person.get(person), s = shadeOf(w, person); if (!p?.alive) return;
  const mine = (w.store.recall.get(person) ?? []).length; if (mine <= 90) for (const x of lifeOf(w, { ...p, diedT: p.returned?.at(-1)?.diedT ?? w.now }, 14)) w.store.put('memory', { id: newId('mm'), person, when: '', t: x.t, text: x.text.replace(/\byou were\b/gi, 'I was').replace(/^Your\b/, 'My').replace(/\byour\b/g, 'my').replace(/^You\b/, 'I').replace(/\byou\b/g, 'me'), kind: 'episode', source: 'lived', certainty: 0.8, salience: 0.7, cues: ['record', ...x.people] } satisfies Memory);
  if (!s) return; for (const m of [...(w.store.recall.get(s.id) ?? [])].sort((a, b) => b.salience - a.salience).slice(0, 6)) w.store.put('memory', { ...m, id: newId('mm'), person, text: 'As if from a dream: ' + m.text, certainty: 0.4, salience: Math.min(0.8, m.salience), source: 'lived', cues: ['beyond', ...m.cues.filter((c) => !c.startsWith('sh_'))] } satisfies Memory); leave(w, s);
}
function leave(w: World, s: Person): void { lay(w, s); s.shade!.gone = w.now; s.shade!.abroad = undefined; w.stirring = w.stirring.filter((x) => x !== s); for (const o of shades(w)) if (dear(o, s) > 0.9) recall(w, o, w.now, w.nameFor(o, s) + ' was called away from here and is gone.', 0.85, [s.id, s.name]); w.touch(s); }

// ---------------------------------------------------------------- for the Keeper
export function rowOf(w: World, id: Id): BeyondRow | undefined {
  const s = w.store.t.shade.get(id.startsWith('sh_') ? id : shadeId(id)), d = s?.shade, p = d && w.store.t.person.get(d.of); if (!BEYOND.on || !s || !d || !p || d.gone !== undefined) return undefined; const at = w.at(s), who = (x: Id): { id: Id; name: string } => { const q = w.store.t.person.get(x); return { id: x, name: q ? fullName(q) : 'someone' }; };
  return { id: s.id, of: d.of, name: fullName(p), age: Math.floor(w.years(p, d.way[0]!.t)), diedT: d.way[0]!.t, ...(p.causeOfDeath ? { cause: p.causeOfDeath } : {}), look: s.look, ...(s.bears ? { she: true } : {}), realm: d.realm, depth: d.depth, sinceT: d.sinceT, harm: d.harm, good: d.good, reasons: d.reasons.map(({ who: x, ...r }) => ({ ...r, ...(x ? { who: who(x) } : {}) })), way: d.way, forgiven: (d.forgiven ?? []).map(who), with: shades(w).filter((o) => o !== s && dist2(w.at(o), at) < 5).map((o) => who(o.shade!.of)), pos: at, ...(d.abroad ? { abroad: d.abroad.site } : {}) };
}
export function viewOf(w: World): BeyondView {
  const rows = shades(w).map((s) => rowOf(w, s.id)!).sort((a, b) => b.diedT - a.diedT), m = w.store.meta; return { on: BEYOND.on, rows, thin: Object.entries(m.beyond?.thin ?? {}).map(([id, pos]) => ({ site: id, label: m.sites.find((x) => x.id === id)?.label ?? '', pos })), shore: [MID.x, 2, MID.z], crown: [CROWN[0], ground(...CROWN), CROWN[1]], pit: [PIT[0], ground(PIT[0], PIT[1] - 60), PIT[1] - 60] };
}

// ---------------------------------------------------------------- crossing over
/** Whether somebody from outside stands where they can go over, and to which side. */
export function border(w: World, p: Person): 'there' | 'back' | undefined {
  if (!BEYOND.on || !p.visitor) return undefined; const at = w.at(p); if (!beyond(at[0], at[2])) return thinPlaces(w).some((x) => dist2(x, at) < 3.2) ? 'there' : undefined; return marks().boats.some((b) => Math.hypot(b.x - at[0], b.z - at[2]) < 7) ? 'back' : undefined;
}
/** Puts them on the other side. Coming back leads to the thin place nearest to where they went over. */
export function cross(w: World, p: Person): Vec3 | undefined {
  const side = border(w, p), from = crossed.get(w)?.get(p.id); if (!side) return undefined; const home = thinPlaces(w).sort((a, b) => dist2(a, from ?? [0, 0, 0]) - dist2(b, from ?? [0, 0, 0]))[0]; if (side === 'there') (crossed.get(w) ?? crossed.set(w, new Map()).get(w)!).set(p.id, w.at(p));
  const boat = marks().boats[0]!, to: [number, number] = side === 'there' ? [boat.x * 0.8, boat.z] : home ? [home[0], home[2]] : [0, 0], at = w.space.stand(to[0], to[1], 20); return at && height(w, at[0], at[1]);
}
const crossed = new WeakMap<World, Map<Id, Vec3>>();
