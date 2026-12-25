// What the one who is God here can do, from inside the world or from outside it. Everything goes through the same acts as anybody's:
// light is really there, a wound really closes, a stone really stands. People get what they saw, heard or dreamt, and never who it was or what to feel.
import { z } from 'zod';
import type { CommandmentRow, GodAct, GodSelf, GodShape, GodView, HeartView, PrayerRow, SignKind } from '../shared/god.ts';
import { HOUR, type Id, type Vec3 } from '../shared/units.ts';
import type { EffectView } from '../shared/scene.ts';
import type { PowerEffect } from '../shared/visitor.ts';
import { scriptOf } from '../minds/language/natural.ts';
import { BEYOND, decree, entrance, pardon } from './beyond.ts';
import { bestow, stock, withdraw, working } from './boons.ts';
import { revive } from './changed.ts';
import { DIVINE, blessed, godPowers, godly, isLight, lightOf, ownerOf, wornBy, type Dream, type GodMeta } from './divine-switch.ts';
import { lookOf, newPerson } from './found.ts';
import { spawn } from './matter.ts';
import { givenName, learnName, trim } from './memory.ts';
import { become } from './kith.ts';
import { fullName } from './names.ts';
import { Effect, end, once, selfOf } from './powers.ts';
import { outcomes, type Prayer } from './prayers.ts';
import type { Person, Structure } from './state.ts';
import { way } from './ways.ts';
import { weigh } from './weigh.ts';
import type { World } from './world.ts';
import { dist2, newId, yawTowards } from './util.ts';

const meta = (w: World): GodMeta => (w.store.meta.god ??= { worn: {}, signs: [], dreams: {}, blessed: {} });
export const PLAIN: GodShape = { name: 'God', light: '#ffe2a0', size: 1.35 };
const shapeOf = (w: World, owner: Id): GodShape => wornBy(w, owner) ?? PLAIN;
const ROBE = 14;
/** The figure of light. It is there only while it is worn, and has no name for anybody until it is said. */
export function figure(w: World, owner: Id): Person {
  const id = lightOf(owner), g = shapeOf(w, owner), old = w.store.t.person.get(id); if (old) { old.name = g.name; return old; }
  const p = newPerson(w.seed, { id, name: g.name, named: false, island: '', bornT: w.now - 40 * w.year, bears: false, look: { ...lookOf(w.seed, id, false), /* A long robe, see cutOf in the page. */ seed: ROBE, garment: ['#fff3d2', g.light], skin: 0, hairDark: 0, beard: 0 }, tongue: 'visitor', pos: [0, 0, 0], calendar: w.store.meta.calendar });
  Object.assign(p, { visitor: true, alive: false }); w.store.put('person', p); return p;
}
export const landOf = (w: World, id: Id | undefined): { id: Id; name: string; pos: Vec3 } | undefined => { const s = w.store.meta.sites.find((x) => x.id === id); return s && { id: s.id, name: s.label, pos: [s.x, w.space.ground(s.x, s.z), s.z] }; };
/** The nearest building, for saying where something is. */
const by = (w: World, at: Vec3, r = 60): Structure | undefined => { let best: Structure | undefined, d = r; for (const s of w.store.t.structure.values()) { if ((s.built ?? 1) < 1 || s.kind === 'grave') continue; const n = dist2(s.pos, at); if (n < d) { d = n; best = s; } } return best; };
const placeName = (w: World, at: Vec3): string => by(w, at)?.name ?? landOf(w, w.space.islandOf(at[0], at[2]))?.name ?? '';

// ---------------------------------------------------------------- the two bodies
const STEPS = ['motion', 'act', 'riding', 'rideAt', 'seat', 'grip', 'carriedBy', 'inside'] as const;
const startled = (w: World, at: Vec3, r: number): Id[] => w.humans().filter((q) => !q.asleep && !q.visitor && dist2(w.at(q), at) < r && w.canSee(q, at)).map((q) => q.id);
const FRESH = { vitality: 100, energy: 100, warmth: 100, food: 80, water: 80, impairments: [] };
/** Step out of the walker's body into the light. Whoever sees it sees the one become the other. */
export function reveal(w: World, p: Person): Person {
  if (p.motion) w.halt(p); const l = figure(w, p.id), g = shapeOf(w, p.id), at = w.at(p), was = new Map(w.humans().filter((q) => q.id !== p.id && w.canSee(q, at, 110)).map((q) => [q.id, w.nameFor(q, p)])), fly = !!w.lasting.get(p.id)?.fly, held = w.held(p).map((t) => [t, t.held!.slot] as const), room = p.inside; if (p.act?.timer) w.store.cancel(p.act.timer); end(w, p);
  for (const k of STEPS) { delete l[k]; delete p[k]; }
  Object.assign(l, { alive: true, asleep: false, name: g.name, pos: [...at], yaw: p.yaw, island: p.island, posture: 'stand', anim: 'idle', plan: [], outcome: [], since: [], seen: {}, bornT: w.now - 40 * w.year, body: { ...l.body, ...FRESH, at: w.now }, ...(room ? { inside: room } : {}) }); l.mind.need = false;
  w.lasting.set(l.id, { on: new Set(['god-whole', 'god-light', 'god-shape', ...(fly ? ['god-fly'] : [])]), unhurt: true, untiring: true, glow: true, ...(fly ? { fly } : {}), speed: 1, strength: 1, size: g.size });
  for (const [t, slot] of held) w.hold(l, t, slot); p.alive = false; p.pos = at; w.touch(p); w.touch(l);
  const near = startled(w, at, 30); hush(w, at); w.effect({ kind: 'sign', sign: 'pillar', pos: at, durationMs: 7000 });
  w.happen({ kind: 'god.revealed', filter: 'people', text: g.name + ' stood there as a figure of light', people: [l.id], pos: at }, { sight: 110, urgent: near, interrupt: 'something_unfamiliar', salience: 1, cues: ['light', l.id], tell: (q, seen) => (seen ? 'Light breaks out of ' + low(was.get(q.id) ?? 'somebody') + '. Where they stood there is now ' + w.looks(l) + '. The wind drops to nothing.' : null) });
  for (const id of was.keys()) { const q = w.person(id)!; become(w, q, l.id, p.id); q.seen[l.id] = w.now; } return l;
}
/** Back into the walker's body on the same spot. */
export function veil(w: World, l: Person): Person | undefined {
  const p = w.person(ownerOf(l.id)); if (!p) return undefined; if (l.motion) w.halt(l); const at = w.at(l), held = w.held(l).map((t) => [t, t.held!.slot] as const), room = l.inside; if (l.act?.timer) w.store.cancel(l.act.timer); end(w, l);
  const y = Math.max(w.space.ground(at[0], at[2]), w.space.depth(at[0], at[2]) > 0.55 ? w.space.surface(at[0], at[2]) : -99); for (const k of STEPS) { delete p[k]; delete l[k]; }
  Object.assign(p, { alive: true, asleep: false, name: selfOf(w, p.id).name, look: { ...selfOf(w, p.id).look }, pos: [at[0], y, at[2]], yaw: l.yaw, island: l.island, posture: 'stand', anim: 'idle', plan: [], outcome: [], since: [], body: { ...p.body, ...FRESH, at: w.now }, ...(room ? { inside: room } : {}) });
  for (const [t, slot] of held) w.hold(p, t, slot); l.alive = false; l.pos = at; w.touch(l); w.touch(p); whole(w, p);
  w.happen({ kind: 'god.veiled', filter: 'people', text: l.name + ' put the light away', people: [p.id], pos: p.pos }, { sight: 110, interrupt: 'something_unfamiliar', salience: 0.9, cues: ['light', l.id], tell: (q, seen) => (seen ? 'The light goes out. Where it was stands ' + low(w.nameFor(q, p)) + '.' : null) });
  for (const q of w.humans()) if (w.canSee(q, p.pos, 110)) { become(w, q, p.id, l.id); q.seen[p.id] = w.now; } return p;
}
/** The light leaves the world from where it stands. */
export function vanish(w: World, l: Person): void {
  const at = w.at(l); for (const t of w.held(l)) w.place(t, [at[0], at[1] + 0.3, at[2]]); if (l.act?.timer) w.store.cancel(l.act.timer); end(w, l); for (const k of STEPS) delete l[k]; l.pos = at; l.alive = false; w.touch(l);
  w.happen({ kind: 'god.gone', filter: 'people', text: l.name + ' was gone', people: [l.id], pos: at }, { sight: 110, interrupt: 'something_unfamiliar', salience: 0.9, cues: ['light', l.id], tell: (_q, seen) => (seen ? 'The figure of light is gone from one moment to the next. The place where it stood is empty.' : null) });
}
/** From one place to another at once. Whoever watches either of them sees that and no more. */
export function leap(w: World, p: Person, at: Vec3): string | undefined {
  const to = landing(w, at); if (!to) return 'There is no ground to stand on there.'; const from = [...w.at(p)] as Vec3, seen = new Set(w.humans().filter((q) => w.canSee(q, from, 90)).map((q) => q.id)), name = new Map(w.humans().map((q) => [q.id, w.nameFor(q, p)])), hidden = !!w.lasting.get(p.id)?.unseen; if (p.motion) w.halt(p); if (p.act?.timer) w.store.cancel(p.act.timer);
  for (const k of STEPS) delete p[k]; p.pos = to; p.posture = 'stand'; p.anim = 'idle'; p.island = w.space.islandOf(to[0], to[2]) ?? p.island; w.touch(p); if (hidden || dist2(from, to) < 4) return undefined;
  w.happen({ kind: 'god.gone', filter: 'people', text: p.name + ' was gone', people: [p.id], pos: from }, { sight: 90, interrupt: 'something_unfamiliar', salience: 0.8, cues: ['light', p.id], tell: (q) => (seen.has(q.id) ? cap(name.get(q.id)!) + ' is gone from one moment to the next.' : null) });
  w.happen({ kind: 'god.came', filter: 'people', text: p.name + ' stood at ' + (placeName(w, to) || 'another place'), people: [p.id], pos: to }, { sight: 90, urgent: startled(w, to, 25), interrupt: 'something_unfamiliar', salience: 0.9, cues: ['light', p.id], tell: (q, sees) => (sees && q.id !== p.id ? cap(name.get(q.id)!) + ' stands where a moment ago there was nobody.' : null) }); return undefined;
}
/** What is always so for whoever has the role. Nothing of it can be seen. */
export function whole(w: World, p: Person): void { if (!wornBy(w, p.id)) return; const l = w.lasting.get(p.id); if (l) { l.on.add('god-whole'); l.unhurt = true; l.untiring = true; } else w.lasting.set(p.id, { on: new Set(['god-whole']), unhurt: true, untiring: true, speed: 1, strength: 1, size: 1 }); }
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const low = (s: string): string => (/^(?:A|An|The|Somebody) /.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
/** The wind drops, and animals stand still and turn towards it. */
function hush(w: World, at: Vec3): void {
  const site = w.store.meta.sites.find((s) => s.id === w.space.islandOf(at[0], at[2])); if (site) w.store.meta.sky = [...(w.store.meta.sky ?? []).filter((s) => s.site !== site.id && s.untilT > w.now), { site: site.id, x: site.x, z: site.z, radius: site.radius, sky: 'still' as const, fromT: w.now, untilT: w.now + HOUR }].slice(-24);
  for (const q of w.living()) if (q.being && ['hen', 'goat', 'cat', 'dog'].includes(q.being.kind) && dist2(w.at(q), at) < 45) { if (q.motion) w.halt(q); const a = w.at(q); q.yaw = yawTowards(at[0] - a[0], at[2] - a[2]); w.onMotion({ actor: q.id, anim: 'idle', points: [{ t: w.now, pos: a, yaw: q.yaw }] }); w.touch(q); }
}
/** Do something at a place without being seen there. Whoever is in the light close by does it with their own hands. */
function hand<T>(w: World, owner: Id, at: Vec3, f: (p: Person) => T): T {
  const l = figure(w, owner); if (l.alive && dist2(w.at(l), at) < 60 && w.canSee(l, at)) return f(l); const keep = { alive: l.alive, pos: l.pos, asleep: l.asleep, posture: l.posture, yaw: l.yaw }, motion = l.motion, on = w.lasting.get(l.id);
  // A hair beside the place, because whoever goes unseen hides the exact spot they stand on.
  delete l.motion; Object.assign(l, { alive: true, asleep: false, posture: 'stand', pos: [at[0] + 0.013, at[1], at[2] + 0.013] }); l.body.vitality = 100; w.lasting.set(l.id, { on: new Set(), unseen: true, unhurt: true, speed: 1, strength: 1, size: 1 });
  try { return f(l); } finally { Object.assign(l, keep); if (motion) l.motion = motion; if (on) w.lasting.set(l.id, on); else w.lasting.delete(l.id); w.touch(l); }
}

// ---------------------------------------------------------------- word and dream
export const tongueOf = (w: World, text: string): string => { const n = scriptOf(text); return (n && w.language.tongueOf(n)) || 'visitor'; };
/** What somebody makes of words in a tongue they may not know. */
function takes(w: World, q: Person, text: string, lang: string, meant?: string): { words: string; lang: string; caught: string; sure: boolean } {
  const natural = w.language.natural(lang), other = natural && meant ? w.language.tongueOf(natural === 'ru' ? 'en' : 'ru') : undefined, through = !!other && w.ear(q, lang) < 0.7 && w.ear(q, other) > w.ear(q, lang), words = natural ? (through ? meant! : text) : meant ?? text, spoke = through ? other! : lang, meaning = w.language.understand(spoke, words, w.ear(q, spoke));
  return { words, lang: spoke, caught: meaning ?? (natural ? w.language.sounds(spoke, words, w.ear(q, spoke)) : words), sure: !!meaning || !natural };
}
/** Words beside somebody, with nobody there to say them. Whoever sleeps meets them in a dream. */
export function utter(w: World, owner: Id, all: readonly Person[], text: string, meant: string | undefined, one: boolean): number {
  const l = figure(w, owner), lang = tongueOf(w, text), hearers: Id[] = []; let first: Vec3 | undefined, n = 0;
  for (const q of all) {
    if (q.visitor || q.being || !q.alive || w.age(q) < 3) continue; n++; if (q.asleep || !w.conscious(q)) { dreamt(w, q, { t: w.now, text, lang, ...(meant ? { meant } : {}) }); continue; }
    const x = takes(w, q, text, lang, meant), seen = l.alive && w.canSee(q, w.at(l), 60); hearers.push(q.id); first ??= w.at(q); q.heard.push({ t: w.now, from: l.id, surface: x.words, lang: x.lang, toMe: one, ...(seen ? {} : { voice: true }) }); trim(q, w.now); const own = givenName(x.words); if (own) learnName(w, q, l, own);
    w.remember(q, (seen ? w.nameFor(q, l) : 'a voice beside me, with nobody there,') + ' said' + (one ? ' to me' : '') + ': "' + x.caught + '"', { source: 'told', salience: one ? 0.95 : 0.85, certainty: x.sure ? 0.9 : 0.4, cues: [l.id, 'voice', ...x.caught.toLowerCase().split(/[^\p{L}]+/u).filter((s) => s.length > 4).slice(0, 8)] }); q.struck = w.now; w.interrupt(q, one ? 'always' : 'spoken_to'); w.touch(q);
  }
  if (first) { const id = newId('sp'), natural = w.language.natural(lang); w.store.db.prepare('INSERT INTO speech(id, t, v) VALUES(?, ?, ?)').run(id, w.now, JSON.stringify({ surface: text, lang, person: l.id, loudness: 'normal', pos: first, ...(one ? { to: hearers[0] } : {}) })); w.onSpeech({ id, speaker: l.id, t: w.now, durationMs: w.language.duration(text), pos: first, loudness: 'normal', surface: text, ...(natural ? { tongue: natural } : {}), hearers }); }
  return n;
}
export const dreamt = (w: World, q: Person, d: Dream): void => { const m = meta(w).dreams; m[q.id] = [...(m[q.id] ?? []), d].slice(-3); };
/** Dreams come to those who sleep, once each. */
function dreams(w: World): void {
  const m = w.store.meta.god?.dreams; if (!m) return; for (const id in m) { const q = w.person(id); if (!q?.alive) { delete m[id]; continue; } if (!q.asleep) continue;
    for (const d of m[id]!) { const x = takes(w, q, d.text, d.lang, d.meant); w.remember(q, 'I dreamt of a light, and a voice in it said: "' + x.caught + '"', { salience: 0.9, certainty: 0.6, cues: ['dream', 'voice', 'light'] }); q.struck = w.now; w.tell(q, 'You dreamt of a light in the night, and a voice in it said: "' + x.caught + '"'); w.store.emit({ kind: 'dream.came', filter: 'people', text: q.name + ' dreamt of a light and a voice in it', people: [q.id], pos: w.at(q) }); } delete m[id]; }
}

// ---------------------------------------------------------------- signs
const SEEN: Record<SignKind, (place: string) => string> = { pillar: (p) => 'A pillar of light stands over ' + p + ', from the ground up into the sky.', ring: (p) => 'A ring of light hangs in the sky over ' + p + '.', star: (p) => 'A star stands low over ' + p + ', bright enough to be seen by day.', bow: (p) => 'A bow of colours stands over ' + p + ', though it has not rained.' };
/** Whoever is under the sky and near enough sees a sign once, also those who come later. */
function signs(w: World): void {
  const m = w.store.meta.god; if (!m?.signs.length) return; m.signs = m.signs.filter((s) => s.untilT > w.now);
  for (const s of m.signs) { const told = new Set(s.saw); for (const q of w.humans()) { if (told.has(q.id) || q.visitor || !w.conscious(q) || w.age(q) < 3 || q.inside || dist2(w.at(q), s.pos) > 1400) continue; const text = SEEN[s.sign](s.place || 'the land'); s.saw.push(q.id); w.tell(q, text); w.remember(q, text, { salience: 0.9, cues: ['sign', 'light', 'sky'] }); w.interrupt(q, 'something_unfamiliar'); } }
}
/** Signs that stand now, for a page that has just come. */
export const standing = (w: World): EffectView[] => (DIVINE.on ? w.store.meta.god?.signs ?? [] : []).filter((s) => s.untilT > w.now).map((s) => ({ id: s.id, t: s.fromT, kind: 'sign' as const, sign: s.sign, pos: s.pos, durationMs: s.untilT - s.fromT }));
/** Every few seconds. */
export function watchful(w: World): void { if (!DIVINE.on || !w.store.meta.god) return; dreams(w); signs(w); }
export function dailyDivine(w: World): void { if (!DIVINE.on) return; outcomes(w); const b = w.store.meta.god?.blessed; for (const id in b) if (b[id]! <= w.now || !w.person(id)?.alive) delete b[id]; }

// ---------------------------------------------------------------- acts
const id = z.string().min(1).max(80), num = z.number().finite(), words = z.string().trim().min(1).max(600), spot = z.tuple([num, num]), realm = z.enum(['high', 'shore', 'low']), hex = z.string().regex(/^#[0-9a-f]{6}$/i), sign = z.enum(['pillar', 'ring', 'star', 'bow']);
const Plain = [
  z.strictObject({ do: z.literal('go'), person: id.optional(), at: spot.optional(), realm: realm.optional() }), z.strictObject({ do: z.literal('voice'), to: z.enum(['one', 'land', 'all']), person: id.optional(), land: id.optional(), text: words }), z.strictObject({ do: z.literal('dream'), person: id.optional(), land: id.optional(), text: words }),
  z.strictObject({ do: z.literal('sign'), sign, person: id.optional(), land: id.optional(), at: spot.optional(), hours: num.min(0.1).max(96) }), z.strictObject({ do: z.literal('inscribe'), thing: id, text: z.string().trim().min(1).max(120) }), z.strictObject({ do: z.literal('command'), land: id, text: z.string().trim().min(3).max(2000), at: spot.optional() }),
  z.strictObject({ do: z.literal('power'), effect: Effect, person: id.optional(), thing: id.optional(), land: id.optional(), at: spot.optional() }), z.strictObject({ do: z.literal('bless'), person: id, years: num.min(0.1).max(100) }), z.strictObject({ do: z.literal('forgive'), person: id }), z.strictObject({ do: z.literal('verdict'), person: id, realm: realm.nullable() }),
  z.strictObject({ do: z.literal('revive'), person: id }), z.strictObject({ do: z.literal('boon'), person: id, key: z.string().max(60).optional() }), z.strictObject({ do: z.literal('unboon'), person: id }),
] as const;
export const ActBody = z.discriminatedUnion('do', [...Plain, z.strictObject({ do: z.literal('wear'), on: z.boolean() }), z.strictObject({ do: z.literal('shape'), name: z.string().trim().min(1).max(40), light: hex, size: num.min(0.8).max(6) }), z.strictObject({ do: z.literal('turn'), on: z.boolean() }), z.strictObject({ do: z.literal('seen') }), z.strictObject({ do: z.literal('answer'), prayer: id, act: z.discriminatedUnion('do', [...Plain]) })]) as unknown as z.ZodType<GodAct>;
/** What only somebody who is there can do. */
export interface Present { body(): Person | undefined; turn(on: boolean): string | undefined; go(at: Vec3): string | undefined }
export type Done = { fault: string } | { ok: true; n?: number };
const no = (fault: string): Done => ({ fault });
/** What can be done from afar. None of it does harm. Whatever can hurt needs God to be there, under the same bounds as everybody from outside. */
const GENTLE = new Set<PowerEffect['kind']>(['heal', 'mend', 'wake', 'sleep', 'grow', 'light', 'douse', 'weather', 'make', 'unmake', 'bestow', 'raise']);

export async function perform(w: World, owner: Id, m: GodAct, here: Present, meaning: (text: string) => Promise<string | undefined>): Promise<Done> {
  if (!godly(w, owner)) return no('This is not yours to do.'); const g = meta(w);
  if (m.do === 'wear') {
    if (m.on) { g.worn[owner] ??= { ...PLAIN }; const b = here.body(); if (b) whole(w, b); }
    else { if (isLight(here.body()?.id)) here.turn(false); const p = here.body(), l = p && w.lasting.get(p.id); if (p && l) { for (const x of [...l.on]) if (x.startsWith('god-')) l.on.delete(x); if (!l.on.size) end(w, p); else { delete l.unhurt; delete l.untiring; } } delete g.worn[owner]; }
    w.store.commit(); return { ok: true };
  }
  if (!g.worn[owner]) return no('The role is not worn.');
  if (m.do === 'shape') { g.worn[owner] = { name: m.name, light: m.light.toLowerCase(), size: m.size }; const l = figure(w, owner), on = w.lasting.get(l.id); l.look = { ...l.look, garment: ['#fff3d2', m.light.toLowerCase()] }; if (on) on.size = m.size; w.touch(l); w.store.commit(); return { ok: true }; }
  if (m.do === 'turn') { const why = here.turn(m.on); if (why) return no(why); w.store.commit(); return { ok: true }; }
  if (m.do === 'seen') { g.seenT = w.now; w.store.commit(); return { ok: true }; }
  if (m.do === 'answer') { if (!w.store.t.prayer.has(m.prayer)) return no('That prayer is no longer kept.'); const r = await perform(w, owner, m.act, here, meaning), x = w.store.t.prayer.get(m.prayer); if ('fault' in r || !x) return r; x.answers.push({ t: w.now, how: m.act.do === 'power' ? m.act.effect.kind : m.act.do, ...('text' in m.act ? { text: m.act.text } : {}) }); w.store.touch('prayer', x.id); w.store.commit(); return r; }
  const who = 'person' in m ? m.person : undefined, p = w.person(who), land = 'land' in m ? landOf(w, m.land) : undefined; if (who && (!p || p.visitor)) return no('Nobody like that is known here.');
  const at = (): Vec3 | undefined => ('at' in m && m.at ? [m.at[0], w.space.ground(...m.at), m.at[1]] : p ? w.at(p) : land?.pos), name = shapeOf(w, owner).name, log = (kind: string, text: string, people: Id[], pos?: Vec3): void => { w.store.emit({ kind, filter: 'people', text: name + ' ' + text, people: [lightOf(owner), ...people], ...(pos ? { pos } : {}) }); }; figure(w, owner);
  // The words are put into the other tongue before anything happens, so that nothing is half done while that takes its time.
  const meant = 'text' in m && m.do !== 'inscribe' ? await meaning(m.text) : undefined, r = ((): Done => { switch (m.do) {
    case 'go': { const to = m.realm ? (BEYOND.on ? entrance(w, m.realm) : undefined) : p && !p.alive ? w.store.t.shade.get('sh_' + p.id)?.pos ?? at() : at(); if (!to) return no('There is no such place.'); const why = here.go(to); return why ? no(why) : { ok: true }; }
    case 'voice': { const all = m.to === 'one' ? (p?.alive ? [p] : []) : w.humans().filter((q) => m.to === 'all' || q.island === m.land), n = utter(w, owner, all, m.text, meant, m.to === 'one'); if (!n) return no('There is nobody to hear it.'); log('god.spoke', (m.to === 'one' ? 'spoke to ' + p!.name : m.to === 'land' ? 'spoke to everybody on ' + (land?.name ?? '') : 'spoke to everybody') + ': ' + m.text, m.to === 'one' ? [p!.id] : [], m.to === 'one' ? w.at(p!) : land?.pos); return { ok: true, n }; }
    case 'dream': { const all = (p ? [p] : w.humans().filter((q) => !m.land || q.island === m.land)).filter((q) => q.alive && !q.being && !q.visitor && w.age(q) >= 3), lang = tongueOf(w, m.text); if (!all.length) return no('There is nobody who could dream it.'); for (const q of all) dreamt(w, q, { t: w.now, text: m.text, lang, ...(meant ? { meant } : {}) }); log('god.sent', 'sent a dream' + (p ? ' to ' + p.name : '') + ': ' + m.text, p ? [p.id] : []); dreams(w); return { ok: true, n: all.length }; }
    case 'sign': { const a = at(); if (!a) return no('There is no such place.'); const place = land?.name ?? placeName(w, a), s = { id: newId('sg'), sign: m.sign, pos: a, fromT: w.now, untilT: w.now + m.hours * HOUR, place, saw: [] as Id[] }; g.signs = [...g.signs, s].slice(-12); w.onEffect({ id: s.id, t: w.now, kind: 'sign', sign: m.sign, pos: a, durationMs: m.hours * HOUR }); log('god.sign', 'set a sign over ' + (place || 'the land'), [], a); signs(w); return { ok: true, n: s.saw.length }; }
    case 'inscribe': { const t = w.thing(m.thing); if (!t) return no('It is no longer there.'); t.inscription = m.text; w.touchThing(t); w.happen({ kind: 'god.wrote', filter: 'people', text: name + ' wrote on ' + t.name + ': ' + m.text, people: [lightOf(owner)], things: [t.id], pos: w.posOfThing(t) }, { sight: 40, interrupt: 'something_unfamiliar', salience: 0.9, cues: ['writing', 'light'], tell: (_q, seen) => (seen ? 'Letters appear on ' + t.name + ' by themselves, and for a moment they shine: "' + m.text + '"' : null) }); return { ok: true }; }
    case 'command': return command(w, owner, m, land, meant);
    case 'power': { const e = m.effect; if (!GENTLE.has(e.kind)) return no('That needs you to be there yourself.'); const t = w.thing(m.thing), a = t ? w.posOfThing(t) : at(); if (!a) return no('There is no such place.'); if (e.kind === 'bestow' && p && w.age(p) < 13) return no('That is a child.'); const [came, said] = hand(w, owner, a, (q) => once(w, q, e, { type: 'power', ref: '', id: '', at: a, ...(p ? { target: p.id } : t ? { target: t.id } : {}) })); return came ? { ok: true } : no(said); }
    case 'bless': { if (!p?.alive || p.being) return no('They are not among the living.'); const a = w.at(p); g.blessed[p.id] = w.now + m.years * w.year; p.body.ill = undefined; hand(w, owner, a, (q) => once(w, q, { kind: 'heal', radius: 0.5 }, { type: 'power', ref: '', id: '', target: p.id })); w.tell(p, 'A warmth goes through your whole body and stays there.'); w.remember(p, 'A warmth went through my whole body, and it stayed.', { salience: 0.8, cues: ['warmth', 'light'] }); w.interrupt(p, 'something_unfamiliar'); w.touch(p); log('god.blessed', 'blessed ' + p.name, [p.id], a); return { ok: true }; }
    case 'forgive': { if (!BEYOND.on) return no('There is no land of the dead in this world yet.'); if (!p || !pardon(w, p.id)) return no('There is nobody to forgive.'); log('god.forgave', 'forgave ' + p.name, [p.id]); return { ok: true }; }
    case 'verdict': { if (!BEYOND.on) return no('There is no land of the dead in this world yet.'); if (p?.alive && m.realm === 'low' && w.age(p) < 13) return no('A child does not go down there.'); if (!p || !decree(w, p.id, m.realm)) return no(m.realm === 'low' ? 'A child does not go down there.' : 'It could not be decided.'); log('god.judged', m.realm ? 'decided where ' + p.name + ' goes' : 'left it to the record where ' + p.name + ' goes', [p.id]); return { ok: true }; }
    case 'revive': { if (!p) return no('Nobody like that is known here.'); const why = hand(w, owner, w.at(p), (q) => revive(w, p, q)); if (why) return no(why); log('god.raised', 'brought ' + p.name + ' back from the dead', [p.id], w.at(p)); return { ok: true }; }
    case 'boon': { if (!working()) return no('There are no such abilities in this world yet.'); if (!p) return no('Nobody like that is known here.'); const b = bestow(w, p, m.key); if (typeof b === 'string') return no(b); log('god.gave', 'gave ' + p.name + ' an ability', [p.id], w.at(p)); return { ok: true }; }
    case 'unboon': { if (!working()) return no('There are no such abilities in this world yet.'); if (!p || !withdraw(w, p)) return no('They have none.'); log('god.took', 'took the ability of ' + p.name + ' away', [p.id], w.at(p)); return { ok: true }; }
  } })(); w.store.commit(); return r;
}

/** Words cut into a stone that stands where people pass. It is a text like any other: read, copied, read aloud, quoted, doubted. Nobody knows who wrote it. */
function command(w: World, owner: Id, m: Extract<GodAct, { do: 'command' }>, land: { id: Id; name: string; pos: Vec3 } | undefined, meant?: string): Done {
  if (!land) return no('There is no such place.'); const count = new Map<string, number>(); for (const q of w.humans()) if (q.island === land.id && !q.visitor) count.set(q.tongue, (count.get(q.tongue) ?? 0) + 1); const tongue = [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'visitor', own = tongueOf(w, m.text), other = tongue !== own && !!w.language.natural(tongue) && !!meant, lang = other || own === 'visitor' ? tongue : own, text = other ? meant! : m.text;
  const KINDS = ['hall', 'shrine', 'belltower', 'well'], hall = [...w.store.t.structure.values()].filter((s) => s.island === land.id && (s.built ?? 1) >= 1 && KINDS.includes(s.kind)).sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind))[0], near: readonly [number, number] = m.at ?? (hall ? [hall.pos[0] + Math.max(hall.w, hall.d) / 2 + 2.5, hall.pos[2]] : [land.pos[0], land.pos[2]]), s = w.space.stand(near[0], near[1], 20); if (!s) return no('There is no ground for it there.');
  const surface = w.language.natural(lang) ? text : w.language.render(lang, text), who = shapeOf(w, owner).name, at: Vec3 = [s[0], w.space.ground(...s), s[1]], place = placeName(w, at) || land.name, work = w.store.put('work', { id: newId('wk'), title: surface.replace(/\s+/g, ' ').slice(0, 40), kind: 'commandment', madeT: w.now, by: 'nobody knows', island: land.id, readers: [] }), ed = w.store.put('edition', { id: newId('ed'), work: work.id, label: 'cut in stone', author: 'nobody knows', t: w.now, official: false, lang, surface });
  const t = spawn(w, 'slate_board', [at[0], at[1] + 0.55, at[2]], { name: 'a standing stone with letters cut into it', fixed: true, text: { edition: ed.id }, madeBy: lightOf(owner) }); const g = meta(w); g.stones = [...(g.stones ?? []).filter((x) => !!w.thing(x)), t.id]; w.effect({ kind: 'sign', sign: 'pillar', pos: at, durationMs: 9000 });
  w.happen({ kind: 'god.commanded', filter: 'knowledge', text: who + ' set up a stone at ' + place + ': ' + m.text.slice(0, 300), people: [lightOf(owner)], things: [t.id], pos: at, work: work.id }, { sight: 90, urgent: startled(w, at, 25), interrupt: 'something_unfamiliar', salience: 1, cues: ['stone', 'letters', 'light'], tell: (_q, seen) => (seen ? 'Light falls on the ground, and where there was nothing stands a stone with letters cut into it.' : null) }); return { ok: true };
}

// ---------------------------------------------------------------- what God sees
const nameOf = (w: World, id: Id): string => { const p = w.person(id); return p ? fullName(p) : 'someone'; }, yearsOf = (w: World, p: Person): number => Math.floor(((p.diedT ?? w.now) - p.bornT) / w.year);
export function prayerRow(w: World, x: Prayer): PrayerRow {
  const p = w.person(x.who), q = w.person(x.why.about); return { id: x.id, who: x.who, name: nameOf(w, x.who), years: p ? yearsOf(w, p) : 0, ...(p?.bears ? { bears: true } : {}), ...(p && !p.alive ? { dead: true } : {}), why: x.why.kind, ...(q ? { about: { id: q.id, name: fullName(q) } } : {}), ...(x.why.says ? { says: x.why.says } : {}), ...(x.words ? { words: x.words } : {}), ...(x.aloud ? { aloud: true } : {}), how: x.how, ...(x.with ? { with: x.with } : {}), place: x.place, land: landOf(w, x.island)?.name ?? '', pos: x.pos, firstT: x.firstT, t: x.t, n: x.n, ...(x.came ? { came: x.came, cameT: x.cameT! } : {}), answers: x.answers, ...(x.firstT > (w.store.meta.god?.seenT ?? -1) && (x.why.kind !== 'day' || x.words) ? { fresh: true } : {}) };
}
const heavy = (x: Prayer): number => Number(!!x.words) * 2 + Number(x.why.kind !== 'day');
/** What became of a commandment. The rules a church has always kept are of the same kind, but have an author. Whoever carries its words without having read them has it from others, and often in other words. */
function commandments(w: World): CommandmentRow[] {
  const works = [...w.store.t.work.values()].filter((k) => k.kind === 'commandment' && k.by === 'nobody knows').sort((a, b) => b.madeT - a.madeT); if (!works.length) return []; const heard = new Map<Id, { n: number; as: Map<string, number> }>();
  for (const p of w.humans()) for (const m of w.store.recall.get(p.id) ?? []) { const key = m.kept?.key; if (!key?.startsWith('w:')) continue; const k = works.find((x) => key.startsWith('w:' + x.id)); if (!k || k.readers.some((r) => r.id === p.id)) continue; const h = heard.get(k.id) ?? { n: 0, as: new Map<string, number>() }; h.n++; h.as.set(m.kept!.core, (h.as.get(m.kept!.core) ?? 0) + 1); heard.set(k.id, h); }
  return works.map((k) => { const eds = [...w.store.t.edition.values()].filter((e) => e.work === k.id).sort((a, b) => a.t - b.t), first = eds[0], t = [...w.store.t.thing.values()].find((x) => x.fixed && x.text?.edition === first?.id), text = first ? w.language.read(first.lang, first.surface) || first.surface : k.title, h = heard.get(k.id), other = [...(h?.as ?? [])].filter(([s]) => !text.startsWith(s) && !s.startsWith(text)).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([s]) => s), who = [...new Map(k.readers.map((r) => [r.id, r])).values()];
    return { work: k.id, ...(t ? { thing: t.id } : {}), text: first?.surface ?? k.title, t: k.madeT, land: landOf(w, k.island)?.name ?? '', place: t ? placeName(w, t.pos) : '', stands: !!t && !t.gone, read: who.map((r) => ({ id: r.id, name: nameOf(w, r.id), t: r.t })).slice(-60), copies: Math.max(0, eds.length - 1), told: h?.n ?? 0, ...(other.length ? { as: other } : {}), disputed: eds.reduce((n, e) => n + (e.disputed?.length ?? 0), 0) }; });
}
export function godView(w: World, owner: Id, body: Person | undefined): GodView {
  if (!godly(w, owner)) return { on: false, prayers: [], fresh: 0, signs: [], commandments: [], lands: [], blessed: [], dreams: [], beyond: false, boons: false };
  const g = w.store.meta.god, worn = wornBy(w, owner), all = worn ? [...w.store.t.prayer.values()].sort((a, b) => heavy(b) - heavy(a) || b.t - a.t).slice(0, 240).map((x) => prayerRow(w, x)) : [];
  return { on: true, ...(worn ? { worn, form: body ? (isLight(body.id) ? 'revealed' as const : 'walking' as const) : 'away' as const } : {}), prayers: all, fresh: all.filter((x) => x.fresh).length, signs: (g?.signs ?? []).filter((s) => s.untilT > w.now).map(({ saw, ...s }) => ({ ...s, saw: saw.length })), commandments: worn ? commandments(w) : [],
    lands: w.store.meta.sites.filter((s) => w.humans().some((p) => !p.visitor && p.island === s.id)).map((s) => landOf(w, s.id)!), blessed: Object.entries(g?.blessed ?? {}).filter(([x]) => w.person(x)).map(([x, untilT]) => ({ id: x, name: nameOf(w, x), untilT })), dreams: Object.entries(g?.dreams ?? {}).flatMap(([x, l]) => l.map((d) => ({ id: x, name: nameOf(w, x), text: d.text }))).slice(0, 60), beyond: BEYOND.on, boons: working(), ...(worn && g?.said?.length ? { said: g.said.slice(-60).reverse().map((x) => ({ id: x.who, name: nameOf(w, x.who), t: x.t, text: x.text })) } : {}) };
}
/** What lies hidden in somebody: from their own record, for God alone. */
export function heart(w: World, owner: Id, who: Id): HeartView | undefined {
  const p = w.person(who); if (!wornBy(w, owner) || !p || p.being || p.visitor) return undefined; const s = p.soul, mine = w.store.recall.get(p.id) ?? [], mark = lightOf(owner), v = weigh(w, p), shade = w.store.t.shade.get('sh_' + p.id)?.shade, said = w.store.meta.beyond?.verdict?.[p.id]?.realm;
  return { id: p.id, name: fullName(p), years: yearsOf(w, p), ...(p.alive ? {} : { dead: true }), ...(p.trade ? { trade: p.trade } : {}), land: landOf(w, p.island)?.name ?? '', ...(blessed(w, p.id) ? { blessedT: w.store.meta.god!.blessed[p.id]! } : {}), ...(s ? { fear: s.fear, flaw: s.flaw, cannot: s.cannot, ...(s.wish ? { longing: s.wish.text } : {}), ...(s.story ? { story: s.story.text } : {}), ...(s.mood && Math.abs(s.mood.v) > 0.05 ? { mood: { v: s.mood.v, why: s.mood.why } } : {}) } : {}), marks: (s?.marks ?? []).slice(-8).map((x) => ({ t: x.t, text: x.text })), faith: way(p, 'faith'),
    grudges: (p.grudges ?? []).map((x) => ({ who: nameOf(w, x.who), text: x.text, heat: x.heat })), secrets: mine.filter((x) => x.kept && x.kept.of !== 'tale').map((x) => x.kept!.core).slice(-6),
    deeds: v.reasons.slice(0, 14).map((x) => ({ kind: x.kind, v: x.v, ...(x.t !== undefined ? { t: x.t } : {}), ...(x.n ? { n: x.n } : {}), ...(x.who && w.person(x.who) ? { who: nameOf(w, x.who) } : {}) })), harm: v.harm, good: v.good, ...(shade ? { realm: shade.realm } : {}), ...(shade?.decreed ? { decreed: shade.decreed.realm } : said ? { decreed: said } : {}),
    prayers: [...w.store.t.prayer.values()].filter((x) => x.who === p.id).sort((a, b) => b.t - a.t).slice(0, 12).map((x) => prayerRow(w, x)), recall: mine.filter((x) => x.cues.some((c) => c === mark || c === 'light' || c === 'sign' || c === 'voice' || c === 'prayer')).slice(-14).reverse().map((x) => ({ t: x.t, text: x.text })),
    ...(working() && p.boon ? { boon: { key: p.boon.key, name: p.boon.name } } : {}), ...(working() && p.alive ? { stock: stock(w, p).map((x) => ({ key: x.key, name: x.name, says: x.says })) } : {}) };
}
/** What the page of the owner is told with their body. */
export const godSelf = (w: World, owner: Id, body: Person | undefined): GodSelf | undefined => { const g = wornBy(w, owner); return g && { ...g, form: isLight(body?.id) ? 'revealed' : 'walking', powers: godPowers(g) }; };
/** Where to stand for whoever goes to a place at once. */
export const landing = (w: World, at: Vec3): Vec3 | undefined => { const s = w.space.stand(at[0] + 1.6, at[2] + 1.2, 6) ?? w.space.stand(at[0], at[2], 30); return s && [s[0], w.space.ground(...s), s[1]]; };
