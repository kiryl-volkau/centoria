// Whom somebody has met: since when, when they last talked, and what that person did before their eyes. The lines of a talk fade like any other memory, this stays.
// Nothing stands here that they did not see or hear themselves, and nobody is told what to make of it.
import { DAY, HOUR, MINUTE, type Id } from '../shared/units.ts';
import type { Deed, Kith, Met, NewEvent, Person } from './state.ts';
import type { World } from './world.ts';
import { MEMORY } from './fading.ts';
import { feel } from './ties.ts';
import { madeOut } from './looks.ts';
import { likeness } from '../shared/looks.ts';
import { ago } from './util.ts';
import { isLight, lightOf, ownerOf } from './divine-switch.ts';

/** So many people keep a place of their own, and so many deeds of each. */
const MANY = 160, DEEDS = 6;
/** Talk after a pause like this counts as another one. */
const PAUSE = 30 * MINUTE;

// ------------------------------------------------------------ what a deed was, read from what they saw
/** The marks are the words of powers.ts, changed.ts and program-calls.ts. who is whoever did it, by the name or the looks they had for the one who saw it. */
const READ: [Deed['k'], RegExp, number][] = [
  ['turned', /^(?<who>.+?) holds out a hand towards you\. Then my body changed/, 1],
  ['turned', /^(?<who>.+?) holds out a hand towards (?<of>.+?)\. .+? changes before your eyes and is now (?<x>.+)\.$/, 0.95],
  ['restored', /^(?<who>.+?) holds out a hand(?: towards .+?)?\. .+? changes and is now (?<of>.+)\.$/, 0.9],
  ['rose', /^(?<who>.+?) (?:rises from the ground and hangs in the air|comes down to the ground)\.$/, 0.8],
  ['shone', /^(?:Light comes from the body of (?<who>.+)|(?<was>.+?) no longer gives off light)\.$/, 0.8],
  ['water', /^(?<who>.+?) walks on top of the water and does not sink\.$/, 0.85],
  ['wall', /^(?<who>.+?) comes through the solid wall\.$/, 0.85],
  ['gone', /^(?<who>.+?) (?:is gone from one moment to the next|is there, and then is not to be seen any more)\.$/, 0.8],
  ['changed', /^(?<who>.+?) changes and is now (?<x>.+)\.$/, 0.9],
];
/** A name, or the looks of a person. A gift can turn a loaf into bread with the same words. */
const SOMEBODY = /^\p{Lu}|\b(?:man|woman|person|child|boy|girl|baby|figure)\b/u;
export interface ReadDeed { k: Deed['k']; w: number; who: string; of?: string; x?: string }
export function deedIn(text: string): ReadDeed | undefined {
  for (const [k, re, w] of READ) { const g = re.exec(text)?.groups; if (g && (k !== 'restored' || SOMEBODY.test(g.of!)) && (k !== 'changed' || SOMEBODY.test(g.who!) && SOMEBODY.test(g.x!))) return { k, w, who: (g.who ?? g.was)!, ...(g.of ? { of: g.of } : {}), /* The first look at a body is enough to tell it by. */ ...(g.x ? { x: g.x.replace(/ with .+$/, '') } : {}) }; }
  return undefined;
}

// ------------------------------------------------------------ keeping it
const keeps = (w: World, p: Person): boolean => !p.being && !p.visitor && p.alive && w.age(p) >= 2.5;
/** The dead go on with what they had of people while they lived, and somebody who died is the same person there. */
const alive = (id: Id): Id => (id.startsWith('sh_') ? id.slice(3) : id);
export const metOf = (w: World, p: Person, q: Id): Met | undefined => (w.store.t.kith.get(p.id) ?? (p.shade && w.store.t.kith.get(p.shade.of)))?.of[alive(q)];
const heft = (m: Met): number => Math.max(0, ...(m.deeds ?? []).map((d) => d.w)) * 1000 + Math.min(m.n, 100) + (m.last ?? m.first ?? 0) / 1e12;
/** The place somebody has in another's memory, made when there is none. */
function place(w: World, p: Person, q: Id): Met {
  const s = w.store; let k: Kith | undefined = s.t.kith.get(p.id); q = alive(q); if (!k) k = s.put('kith', { id: p.id, of: structuredClone((p.shade && s.t.kith.get(p.shade.of)?.of) ?? {}) }); s.touch('kith', p.id); const had = k.of[q]; if (had) return had;
  // Only of somebody they had never set eyes on is the first time known. Neighbours were always there.
  const at = p.met?.[q] ?? (p.knows[q] || p.seen[q] !== undefined ? undefined : w.now), m: Met = { n: 0, ...(at === undefined ? {} : { first: at, new: true }) };
  k.of[q] = m; const all = Object.entries(k.of); if (all.length > MANY) { const least = all.filter(([id]) => id !== q).sort((a, b) => heft(a[1]) - heft(b[1]))[0]!; const of = { ...k.of }; delete of[least[0]]; k.of = of; }
  return m;
}
/** Whoever has just got a name is somebody they met. */
export function meet(w: World, p: Person, q: Id): void { if (keeps(w, p)) place(w, p, q); }
/** One deed of somebody. The same one again only keeps the first in mind. */
export function witnessed(w: World, p: Person, q: Id, d: Deed): void {
  if (q === p.id || !keeps(w, p)) return; const m = place(w, p, q), l = (m.deeds ??= []); if (l.some((x) => x.k === d.k && x.to === d.to && (d.k !== 'said' || x.x === d.x))) return;
  l.push(d); if (MEMORY.on) moved(w, p, q, d); if (l.length > DEEDS) l.splice(l.indexOf([...l].sort((a, b) => a.w - b.w || a.t - b.t)[0]!), 1);
}
/** What somebody did stands between the two from then on, and more so when it was done to them or to their own. */
function moved(w: World, p: Person, q: Id, d: Deed): void {
  const by = w.person(q), to = w.person(d.to), own = d.to === p.id || !!to && (p.partners.includes(to.id) || p.parents.includes(to.id) || to.parents.includes(p.id) || p.caregivers.includes(to.id)), v = d.k === 'turned' ? (own ? -0.65 : -0.35) : d.k === 'restored' ? (own ? 0.6 : 0.25) : d.k === 'said' ? -0.25 : 0; if (by && v) feel(w, p, by, v, 0.05);
}
/** What was just told to somebody who saw the one who did it. people are those of the occurrence. */
export function saw(w: World, p: Person, by: Id, text: string, people: NewEvent['people'] = []): void { const d = deedIn(text), q = w.person(by); if (d?.k === 'restored' && !people.some((x) => x !== by)) return; if (d?.k === 'changed' && q) known(w, p, q); if (d) witnessed(w, p, by, deedFrom(d, p.id, w.now, people.find((x) => x !== by))); }
const deedFrom = (d: ReadDeed, me: Id, t: number, to?: Id): Deed => ({ t, k: d.k, w: d.w, ...(d.k === 'turned' && !d.of ? { to: me } : (d.k === 'turned' || d.k === 'restored') && to ? { to } : {}), ...(d.of ? { of: d.of } : {}), ...(d.x ? { x: d.x } : {}) });
/** Words that passed between the two. grave: they announced great harm. */
export function spoke(w: World, p: Person, q: Person, words: string, mine: boolean, grave: boolean): void {
  if (!keeps(w, p)) return; const m = place(w, p, q.id); m.vague = undefined; if (m.other) { const name = p.knows[q.id]; if (!mine) m.voice = true; else if (name && words.toLowerCase().includes(name.toLowerCase().slice(0, Math.max(3, name.length - 1)))) known(w, p, q); } if (m.last === undefined || w.now - m.last > PAUSE) { m.n++; m.since = w.now; } m.last = w.now;
  if (grave && !mine) witnessed(w, p, q.id, { t: w.now, k: 'said', x: words.length > 130 ? words.slice(0, 130).replace(/\s+\S*$/, '') + '…' : words, w: 0.85 });
}

/** Somebody saw the one become the other: whoever walks about and the figure of light are one for them from then on. */
export function become(w: World, p: Person, a: Id, b: Id): void { if (!MEMORY.on || !keeps(w, p)) return; const x = place(w, p, a), y = place(w, p, b); x.is = b; y.is = a; x.other = y.other = undefined; w.store.touch('kith', p.id); }
/** All that somebody has of another, with what they have of the other body they saw them step out of. */
function whole(w: World, p: Person, q: Id): Met | undefined {
  const m = metOf(w, p, q), o = m?.is ? metOf(w, p, m.is) : undefined; if (!m || !o) return m; const late = (m.last ?? -1) >= (o.last ?? -1) ? m : o, early = Math.min(m.first ?? Infinity, o.first ?? Infinity), old = m.first === early ? m : o, deeds: Deed[] = [];
  // Of the same deed only the latest time is told.
  for (const d of [...(m.deeds ?? []), ...(o.deeds ?? [])].sort((x, y) => y.t - x.t)) if (!deeds.some((x) => x.k === d.k && x.to === d.to && (d.k !== 'said' || x.x === d.x))) deeds.push(d);
  return { n: m.n + o.n, ...(early < Infinity ? { first: early, ...(old.new && m.new && o.new ? { new: true } : {}) } : {}), ...(late.last !== undefined ? { last: late.last, since: late.since ?? late.last } : {}), deeds, ...(m.vague && o.vague ? { vague: true } : {}), ...(m.nameless && o.nameless ? { nameless: true } : {}), ...(m.other ? { other: m.other } : {}), ...(m.voice ? { voice: true } : {}), is: m.is! };
}
/** Whether somebody whose body was changed has their own again, as far as p can know: it is p, or p has seen them in it since. */
function back(w: World, p: Person, d: Deed): boolean { const x = w.person(d.to); return !!x && !x.being && (x.id === p.id || (p.seen[x.id] ?? 0) > d.t + 1000 || x.alive && w.canSee(p, w.at(x))); }

/** Whether somebody has seen the other do a terrible thing to people, and has not come to like them since. */
export const dreads = (w: World, p: Person, q: Person): boolean => MEMORY.on && !mistaken(w, p, q) && Math.min(p.ties?.[q.id]?.warmth ?? 0, p.ties?.[metOf(w, p, q.id)?.is ?? '']?.warmth ?? 0) < -0.3 && !!whole(w, p, q.id)?.deeds?.some((d) => d.k === 'turned');

// ------------------------------------------------------------ faces
/** Whether they are taken for somebody else, because they came back with other looks. Only somebody from outside can put on another body. */
export const mistaken = (w: World, p: Person, q: Person): boolean => MEMORY.on && !!q.visitor && !!metOf(w, p, q.id)?.other;
/** They are who they were: somebody saw them change, heard their name or called them by it. */
export function known(w: World, p: Person, q: Person): void { const m = metOf(w, p, q.id); if (!m || !q.visitor || q.being) return; m.look = structuredClone(q.look); m.other = m.voice = undefined; w.store.touch('kith', p.id); }
/** From this likeness on somebody is the same person who changed their hair, and below the other one nobody would think of them. */
const SAME = 0.68, REMINDS = 0.5;
/** Somebody comes into sight. A face that cannot be made out from there tells nothing. */
export function facing(w: World, p: Person, q: Person): void {
  if (!MEMORY.on || !q.visitor || q.being || !madeOut(w, p, q)) return; const m = metOf(w, p, q.id) ?? (keeps(w, p) && p.seen[q.id] === undefined && !p.knows[q.id] ? place(w, p, q.id) : undefined); if (!m) return;
  const s = m.look ? likeness(m.look, q.look) : 1, other = s >= SAME ? undefined : s >= REMINDS ? 'half' as const : 'sure' as const; if (!other) { if (m.look && s === 1 && !m.other) return; m.look = structuredClone(q.look); m.other = m.voice = undefined; } else if (m.other === other) return; else m.other = other; w.store.touch('kith', p.id);
}

// ------------------------------------------------------------ bringing it to mind
/** Rounded, so that the page does not change with every breath of a talk. */
const about = (ms: number): string => { const m = ms / MINUTE; return m < 3 ? 'just now' : m < 50 ? 'about ' + Math.max(5, 5 * Math.round(m / 5)) + ' minutes ago' : ago(ms); };
const deedSaid = (p: Person, d: Deed): string => {
  const of = d.to === p.id ? 'you' : (d.to && p.knows[d.to]) || d.of || 'somebody';
  return ({ turned: of === 'you' ? 'They turned you into something with another body' : `They turned ${of} into ${d.x ?? 'a creature'} before your eyes`, restored: `They gave ${of} their own body back`, rose: 'They hung in the air, held by nothing', shone: 'Light came from their body', water: 'They walked on top of the water', wall: 'They came through a solid wall', gone: 'They were gone from one moment to the next', changed: `They changed before your eyes and became ${d.x ?? 'somebody else'}`, said: `They said to you: "${d.x}"` } satisfies Record<Deed['k'], string>)[d.k];
};
/** When two who live as neighbours last had to do with each other, if that was after their last words. In fast years people spend their days together without a word being written down, so the last words tell nothing about them. */
export function beside(w: World, p: Person, q: Person): number | undefined { const t = p.ties?.[q.id]?.t, last = metOf(w, p, q.id)?.last; return !q.visitor && !q.being && p.island === q.island && t && (last === undefined || t > last) ? t : undefined; }
/** What p remembers of somebody who is there, weightiest first, beginning with since when. full: they are talking with each other or have reason to look twice. */
export function pastOf(w: World, p: Person, q: Person, full: boolean): string[] {
  const m = whole(w, p, q.id); if (!m || q.being?.form && !q.being.was?.saw.includes(p.id)) return []; const { now } = w, deeds = [...(m.deeds ?? [])].sort((a, b) => b.w - a.w || a.t - b.t), heavy = deeds.some((d) => d.w >= 0.9); full ||= heavy;
  const talking = m.last !== undefined && now - m.last < 10 * MINUTE, started = m.new && m.first !== undefined && m.since !== undefined && m.since - m.first < 10 * MINUTE && m.n === 1, out: string[] = [];
  if (m.other) return m.voice && p.knows[q.id] ? [`Their voice is like that of ${p.knows[q.id]}, whom you know, and the face is another.`] : m.other === 'half' && p.knows[q.id] ? [`They remind you of ${p.knows[q.id]}, whom you know, and you are not sure.`] : [];
  const twin = m.is ? w.person(m.is) : undefined; if (twin) out.push(isLight(q.id) ? `You saw ${w.called(p, twin) ?? w.looks(twin, p)} become this figure of light.` : 'You saw the figure of light become them.');
  if (m.vague) out.push('You know this face from somewhere and cannot say from where.'); else if (m.nameless && !p.knows[q.id]) out.push('You have met before, and the name does not come to you.');
  if (m.first !== undefined) out.push((m.new && m.last === undefined && MEMORY.on ? `You first saw them ${about(now - m.first)}, never before that` : m.new ? `You met for the first time ${about(now - m.first)}, never before that` : `The first you remember of them is from ${about(now - m.first)}`) + (talking && started ? ', and you have been talking since' : '') + '.');
  if (m.last === undefined) { if (m.new && !m.vague) out.push('You have never talked with each other.'); } else if (!talking) { if (!beside(w, p, q) && !(p.home && p.home === q.home) && !p.partners.includes(q.id)) out.push(`You last talked ${about(now - m.last)}.`); } else if (!started && now - m.since! >= 3 * MINUTE) out.push(`This talk began ${about(now - m.since!)}.`);
  if (!full) return m.vague || m.nameless && !p.knows[q.id] || m.first !== undefined && now - m.first < 40 * DAY || m.last !== undefined && now - m.last > 3 * DAY ? out.slice(0, 1) : [];
  // When it was is only said where it was another day than that of the first meeting.
  const told: Deed[] = []; let room = 500 - out.join(' ').length; for (const d of deeds.slice(0, 3)) { const s = deedSaid(p, d) + (m.first !== undefined && Math.abs(d.t - m.first) < 12 * HOUR ? '' : ', ' + about(now - d.t)) + (d.k === 'said' ? '' : '.'); if (s.length > room) continue; room -= s.length + 1; out.push(s); told.push(d); }
  // How it ended belongs to it. Without that somebody asks for what was given back long ago.
  const ended = told.filter((d) => d.k === 'turned' && back(w, p, d)); if (ended.some((d) => d.to === p.id)) out.push('You have your own body again.');
  const others = ended.filter((d) => d.to !== p.id && !told.some((x) => x.k === 'restored' && x.to === d.to && x.t >= d.t)).map((d) => p.knows[d.to!] ?? d.of ?? 'somebody'); if (others.length) out.push(`You have seen ${others.length > 1 ? others.slice(0, -1).join(', ') + ' and ' + others.at(-1) : others[0]} in their own body since.`);
  return out;
}

// ------------------------------------------------------------ worlds from before
const UNKNOWN = /^an? (?:(?:old|young|broad-shouldered) )*(?:person|child) with \w+ hair/i;
const STRANGER = new RegExp(UNKNOWN.source.slice(1), 'i');
const TALK = /^(?:I (?:said to|asked) |.{1,90}? (?:said to|asked) me)/;
/** Once for a world that gets this part: what people saw a guest do before stands between them now, unless they have a feeling of their own already. */
function felt(w: World): void {
  const s = w.store; if (!MEMORY.on || s.meta.kithFelt) return; s.meta.kithFelt = true;
  for (const k of s.t.kith.values()) { const p = w.person(k.id); if (!p?.alive) continue; for (const [q, m] of Object.entries(k.of)) if (w.person(q)?.visitor && !p.ties?.[q]) for (const d of m.deeds ?? []) moved(w, p, q, d); }
}
/** What an earlier reading took for a body given back, though it was a thing. */
function unread(w: World): void {
  for (const k of w.store.t.kith.values()) for (const m of Object.values(k.of)) { const l = m.deeds?.filter((d) => d.k !== 'restored' || !!d.to || SOMEBODY.test(d.of ?? '')); if (!l || l.length === m.deeds!.length) continue; m.deeds = l.length ? l : undefined; w.store.touch('kith', k.id); }
}
/** Whoever still has it in mind that the light broke out of somebody, or went out and somebody stood there, knows that the two are one. */
function joined(w: World): void {
  if (!MEMORY.on) return; for (const k of w.store.t.kith.values()) {
    const p = w.person(k.id), light = Object.keys(k.of).find((id) => isLight(id) && !k.of[id]!.is); if (!p?.alive || !light || !w.person(ownerOf(light))) continue;
    if ((w.store.recall.get(p.id) ?? []).some((x) => x.source === 'lived' && x.cues.includes(lightOf(light)) && /(?:^|\n)(?:Light breaks out of |The light goes out\. Where it was stands )/.test(x.text))) become(w, p, light, ownerOf(light));
  }
}
/** Once for a world: whom people met and what they saw of them, put together from the lines they still have and the record of the same moment. What cannot be told for certain stays as it was. */
export function carryKith(w: World, grave: (words: string) => boolean): void {
  const s = w.store, late = s.meta.kithT !== undefined; unread(w); joined(w); if (late && (!MEMORY.on || s.meta.kithFelt)) return;
  // With the part memory the dead get back whom they knew in life. Their lines were kept.
  const dead = new Set(MEMORY.on ? [...s.t.shade.values()].map((x) => x.shade?.of) : []); s.meta.kithT ??= w.now;
  const guests = [...s.t.person.values()].filter((q) => q.visitor), doings: { t: number; by: Id; saw: Set<Id> }[] = [], turned = new Map<number, Id>();
  if (guests.length) for (const r of s.db.prepare(`SELECT t, v FROM event WHERE kind IN ('power.used', 'speech.said') AND seq IN (SELECT seq FROM event_ref WHERE ref IN (${guests.map(() => '?').join(',')})) ORDER BY t`).iterate(...guests.map((q) => q.id)) as Iterable<{ t: number; v: string }>) { const e = JSON.parse(r.v) as { people?: Id[]; witnesses?: Id[] }, by = e.people?.[0]; if (by && guests.some((q) => q.id === by)) doings.push({ t: r.t, by, saw: new Set(e.witnesses ?? []) }); }
  for (const r of s.db.prepare("SELECT t, v FROM event WHERE kind IN ('monster.turned', 'monster.restored')").iterate() as Iterable<{ t: number; v: string }>) { const who = (JSON.parse(r.v) as { people?: Id[] }).people?.[0]; if (who) turned.set(r.t, who); }
  /** Somebody from outside whom p saw at something within the same minutes, if it can have been only one. */
  const guest = (p: Person, t: number): Id | undefined => { let a = 0, b = doings.length; while (a < b) { const c = (a + b) >> 1; if (doings[c]!.t <= t - 10 * MINUTE) a = c + 1; else b = c; } let one: Id | undefined; for (; a < doings.length && doings[a]!.t < t + 10 * MINUTE; a++) { const x = doings[a]!; if (!x.saw.has(p.id) || x.by === one) continue; if (one) return undefined; one = x.by; } return one; };
  for (const p of s.t.person.values()) {
    if (!(dead.has(p.id) && !p.alive && !s.t.kith.has(p.id)) && (late || !keeps(w, p))) continue; const byName = new Map<string, Id | null>(); for (const [id, n] of Object.entries(p.knows)) if (id !== p.id && w.person(id)) byName.set(n, byName.has(n) ? null : id);
    const found = new Map<Id, Met>(), get = (q: Id): Met => { let m = found.get(q); if (!m) found.set(q, (m = { n: 0 })); return m; };
    for (const x of s.recall.get(p.id) ?? []) {
      if (x.kind !== 'episode' || x.source === 'read') continue;
      const read = x.salience >= 0.75 ? deedIn(x.text) : undefined, by = read && (UNKNOWN.test(read.who) ? guest(p, x.t) : byName.get(read.who) ?? undefined);
      if (read && by) {
        const l = (get(by).deeds ??= []), d = deedFrom(read, p.id, x.t, turned.get(x.t)); if (!l.some((y) => y.k === d.k && y.to === d.to)) l.push(d);
        // The line gets the one who did it as well, so that it comes back with them.
        const name = p.knows[by]; if (name && UNKNOWN.test(read.who)) x.text = x.text.replace(read.who, () => name).replace(/^./, (c) => c.toUpperCase()); if (!x.cues.includes(by)) x.cues.push(by); if (name && !x.cues.includes(name.toLowerCase())) x.cues.push(name.toLowerCase()); s.touch('memory', x.id);
      }
      const first = /^I saw (.+) for the first time\.$/.exec(x.text), seen = first && UNKNOWN.test(first[1]!) ? guest(p, x.t) : undefined; if (seen) { const m = get(seen); if (m.first === undefined || x.t <= m.first) { m.first = x.t; m.new = true; } }
      if (TALK.test(x.text)) for (const c of x.cues) { const q = w.person(c); if (!q || q.id === p.id) continue; const m = get(c); if (m.last === undefined || x.t - m.last > PAUSE) { m.n++; m.since = x.t; } m.last = Math.max(m.last ?? 0, x.t); const said = /(?: said to me| and they said): "([^]*)"$/.exec(x.text)?.[1]; if (said && grave(said)) { if (x.salience < 0.8) { x.salience = 0.8; s.touch('memory', x.id); } if (!m.deeds?.some((y) => y.k === 'said')) (m.deeds ??= []).push({ t: x.t, k: 'said', w: 0.85, x: said.length > 130 ? said.slice(0, 130).replace(/\s+\S*$/, '') + '…' : said }); } }
    }
    const mood = p.soul?.mood, named = mood && STRANGER.test(mood.why) ? guest(p, mood.t) : undefined; if (mood && named && p.knows[named]) { mood.why = mood.why.replace(STRANGER, () => p.knows[named]!); s.touch('person', p.id); }
    for (const [q, m] of found) {
      const met = p.met?.[q], early = Math.min(...(m.deeds ?? []).map((d) => d.t), m.first ?? Infinity), g = w.person(q); if (met !== undefined && met <= early + PAUSE) { m.first = met; m.new = true; }
      // Of a guest the earliest line is all there is to go by. Neighbours were always there.
      else if (m.first === undefined && g?.visitor && early < Infinity) m.first = early; if (m.deeds) m.deeds = m.deeds.sort((a, b) => b.w - a.w || a.t - b.t).slice(0, DEEDS);
    }
    if (found.size) s.put('kith', { id: p.id, of: Object.fromEntries([...found].sort((a, b) => heft(b[1]) - heft(a[1])).slice(0, MANY)) });
  }
  felt(w);
}
