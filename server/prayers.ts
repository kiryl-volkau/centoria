// Prayer. Who prayed, where and when, what for, and how the matter went on. The need is read from how things stand with somebody and never made up,
// and nobody who prays is told whether anybody heard it. They only remember that they prayed, and later see how it came out.
import { DAY, HOUR, SECOND, type Id, type Vec3 } from '../shared/units.ts';
import type { NeedKind } from '../shared/god.ts';
import type { Person, Thing } from './state.ts';
import type { World } from './world.ts';
import type { Occupation } from './routine.ts';
import { id, type Habit } from './habit.ts';
import { DIVINE } from './divine-switch.ts';
import { literate } from './arts.ts';
import { sickness } from './illness.ts';
import { VERBS } from './verbs.ts';
import { nudge, way } from './ways.ts';
import { tieOf } from './ties.ts';
import { chance, dist2, newId } from './util.ts';

export interface Need { kind: NeedKind; about?: Id; says?: string }
/** One matter that somebody prays about, however often they do. */
export interface Prayer {
  id: Id; who: Id; why: Need; how: 'together' | 'alone' | 'words'; firstT: number; t: number; n: number; with?: number; words?: string; aloud?: true;
  pos: Vec3; island: Id; place: string; came?: 'well' | 'died' | 'over'; cameT?: number; answers: { t: number; how: string; text?: string }[];
}
/** So many matters are kept. The oldest everyday ones go first. */
const KEPT = 500;

const kin = (p: Person, q: Person): boolean => p.partners.includes(q.id) || p.parents.includes(q.id) || q.parents.includes(p.id) || p.parents.some((x) => q.parents.includes(x));
const dear = (p: Person, q: Person): number => { const t = tieOf(p, q); return Math.max(0, t.warmth) * t.closeness + (kin(p, q) ? 0.35 : 0); };
const ailing = (q: Person): number => Math.max(sickness(q), q.body.vitality < 55 ? 1 - q.body.vitality / 60 : 0);

/** What weighs on somebody most just now, from the plain state of the world and only as far as they know of it. */
export function need(w: World, p: Person): Need {
  let best: Need = { kind: 'day' }, v = 0.15; const take = (x: number, n: Need): void => { if (x > v) { v = x; best = n; } };
  for (const q of w.humans()) { if (q.id === p.id || q.visitor || q.island !== p.island) continue; const bad = ailing(q); if (bad < 0.3 || !(q.home && q.home === p.home) && w.now - (p.seen[q.id] ?? -1e12) > 2 * DAY) continue; take(dear(p, q) * (0.6 + bad), { kind: 'ill', about: q.id }); }
  if (ailing(p) > 0.35) take(0.3 + 0.4 * ailing(p), { kind: 'self' });
  for (const q of w.dead()) { const since = (w.now - (q.diedT ?? 0)) / w.year; if (since < 0 || since > 2 || !p.knows[q.id]) continue; take(dear(p, q) * (1 - since / 2.5), { kind: 'dead', about: q.id }); }
  if (p.body.food < 22) take(0.6, { kind: 'hungry' });
  for (const b of w.store.t.birth.values()) if (b.bearer === p.id || b.other === p.id) take(0.4, { kind: 'birth', ...(b.bearer === p.id ? {} : { about: b.bearer }) });
  for (const g of p.grudges ?? []) if (g.heat > 0.5) take(0.35 * g.heat, { kind: 'wrong', about: g.who });
  if (p.soul?.wish && chance(p.id, Math.floor(w.now / DAY), 'wish') < 0.35) take(0.2, { kind: 'longing', says: p.soul.wish.text }); return best;
}
const FOR: Partial<Record<NeedKind, (name: string) => string>> = { ill: (n) => 'I prayed for ' + n + ', who is ill.', self: () => 'I prayed to be well again.', dead: (n) => 'I prayed for ' + n + ', who is dead.', hungry: () => 'I prayed that there would be enough to eat.', birth: () => 'I prayed for the child that is to be born.', wrong: (n) => 'I prayed about what stands between me and ' + n + '.' };

/** Keep a prayer. The same matter is one prayer, however often it is prayed. */
export function prayed(w: World, p: Person, how: Prayer['how'], words?: string, aloud = false): Prayer | undefined {
  if (!DIVINE.on || p.visitor || p.being || p.shade || !p.alive) return undefined; const why = need(w, p), all = w.store.t.prayer;
  let x: Prayer | undefined; for (const o of all.values()) if (o.who === p.id && !o.came && o.why.kind === why.kind && o.why.about === why.about && (!words || o.words === words) && (!x || o.t > x.t)) x = o;
  const at = w.at(p), st = w.space.insideOf(at[0], at[2]) ?? [...w.store.t.structure.values()].filter((s) => dist2(s.pos, at) < 25).sort((a, b) => dist2(a.pos, at) - dist2(b.pos, at))[0], island = w.space.islandOf(at[0], at[2]) ?? p.island, place = st?.name ?? '', others = how === 'together' ? w.humans().filter((q) => q.id !== p.id && q.island === p.island && /^(?:leading prayers|praying)$/.test(q.routine?.name ?? '')).length : 0;
  if (x) { if (w.now - x.t > 2 * HOUR) x.n++; x.t = w.now; x.pos = at; x.island = island; x.place = place; if (others) x.with = others; else delete x.with; if (words) { x.words = words; x.how = 'words'; } else if (!x.words) x.how = how; if (aloud) x.aloud = true; w.store.touch('prayer', x.id); return x; }
  x = w.store.put('prayer', { id: newId('pr'), who: p.id, why, how, firstT: w.now, t: w.now, n: 1, ...(others ? { with: others } : {}), ...(words ? { words } : {}), ...(aloud ? { aloud: true as const } : {}), pos: at, island, place, answers: [] });
  const q = w.person(why.about), name = q ? w.called(p, q) ?? w.looks(q) : '', line = words ? 'I prayed: "' + words.slice(0, 200) + '"' : FOR[why.kind]?.(name); if (line) w.remember(p, line, { salience: words ? 0.5 : 0.35, cues: ['prayer', ...(q ? [q.id, name] : [])] });
  if (words || why.kind !== 'day') w.store.emit({ kind: 'prayer.said', filter: 'people', text: p.name + ' prayed' + (why.kind === 'ill' && q ? ' for ' + q.name + ', who is ill' : why.kind === 'dead' && q ? ' for ' + q.name + ', who is dead' : ''), people: [p.id, ...(q ? [q.id] : [])], pos: at, site: island });
  if (all.size > KEPT) { const old = [...all.values()].sort((a, b) => Number(a.why.kind !== 'day' || !!a.words) - Number(b.why.kind !== 'day' || !!b.words) || a.t - b.t); for (const o of old.slice(0, all.size - KEPT)) w.store.drop('prayer', o.id); }
  return x;
}

/** Once a day: what became of the matters people prayed about. They see it for themselves, and nobody says why it came so. */
export function outcomes(w: World): void {
  if (!DIVINE.on) return; for (const x of w.store.t.prayer.values()) {
    if (x.came) continue; const p = w.person(x.who); if (!p?.alive) { x.came = 'over'; x.cameT = w.now; w.store.touch('prayer', x.id); continue; } const q = w.person(x.why.about), name = q ? w.called(p, q) ?? w.looks(q) : '', since = w.when(x.firstT); let said = '', good = false;
    if (x.why.kind === 'ill' && q) { if (!q.alive) said = 'I prayed for ' + name + ' ' + since + '. ' + name + ' died.'; else if (ailing(q) < 0.08) { good = true; said = 'I prayed for ' + name + ' ' + since + '. ' + name + ' is well again.'; } }
    else if (x.why.kind === 'self' && ailing(p) < 0.08) { good = true; said = 'I prayed to be well again ' + since + '. I am well.'; }
    else if (x.why.kind === 'hungry' && p.body.food > 60) { good = true; said = 'I prayed for enough to eat ' + since + '. I have eaten my fill.'; }
    else if (x.why.kind === 'dead' && q?.alive) { good = true; said = 'I prayed for ' + name + ', who was dead, ' + since + '. ' + name + ' is alive.'; }
    else if (w.now - x.t > 2 * w.year) { x.came = 'over'; x.cameT = w.now; w.store.touch('prayer', x.id); continue; }
    if (!said) continue; x.came = good ? 'well' : 'died'; x.cameT = w.now; w.store.touch('prayer', x.id); w.remember(p, said, { salience: 0.6, cues: ['prayer', ...(q ? [q.id, name] : [])] }); nudge(p, { faith: good ? 1 : -1 }, good ? 0.05 : 0.04);
  }
}

VERBS.pray = { means: 'Say something to whoever you pray to, aloud or in silence.', fields: ['text', 'manner'], manners: ['silent', 'aloud'], offered: (w, p) => DIVINE.on && !p.visitor && !p.shade && w.age(p) >= 5 && w.conscious(p) && !w.swimming(p),
  begin(w, p, s) { const text = (s.text ?? '').trim().slice(0, 600); if (s.manner === 'aloud' && text) { const b = VERBS.say.begin(w, p, { verb: 'say', text }); return typeof b === 'string' ? b : { ms: Math.max(b.ms, 20 * SECOND), anim: 'kneel' }; } return { ms: 40 * SECOND, anim: 'kneel' }; },
  finish(w, p, s) { prayed(w, p, s.text?.trim() ? 'words' : 'alone', s.text?.trim().slice(0, 600) || undefined, s.manner === 'aloud'); return 'You prayed.'; } };

/** The newest stone near them that somebody has not read yet. */
const stone = (w: World, p: Person): Thing | undefined => { const l = w.store.meta.god?.stones; if (!l?.length) return undefined; for (let i = l.length - 1; i >= 0; i--) { const t = w.thing(l[i]!), e = t?.text && w.store.t.edition.get(t.text.edition); if (t && e && dist2(t.pos, w.at(p)) < 160 && !w.store.t.work.get(e.work)?.readers.some((x) => x.id === p.id)) return t; } return undefined; };
const last = (w: World, p: Person): number => w.now - (p.routine?.last['praying alone'] ?? -1e12);
/** Whoever has something on their heart and holds with prayer kneels down by themselves, away from the hours in the hall. */
export const PRAYING: Occupation[] = [{ name: 'praying alone', means: 'pray alone', as: 'praying', minutes: 8, listed: true,
  pull(w, p) { if (!DIVINE.on || w.age(p) < 6 || p.asleep || last(w, p) < 14 * HOUR) return 0; const f = way(p, 'faith'); if (f < -0.3) return 0; const why = need(w, p); return why.kind === 'day' || why.kind === 'longing' ? (f > 0.45 ? 0.5 : 0) : 2.6 * (0.4 + Math.max(0, f + 0.3)); },
  lay(w, p, _c, r) { const d = (r.data ??= {}); if (d.prayed) return null; d.prayed = 1; prayed(w, p, 'alone'); return [{ verb: 'wait', minutes: 3 + 5 * chance(p.id, w.now, 'alone'), anim: 'kneel', as: 'praying', gain: { stress: -5 } } satisfies Habit]; } },
  // A stone with letters on it, where there was none, is something to read like any other text that stands in the open.
  { name: 'reading a stone', means: 'go and read what is cut into the standing stone', as: 'reading a stone', minutes: 12, listed: true,
    pull: (w, p, c) => (DIVINE.on && c.age > 7 && c.h > 7.5 && c.h < 20 && c.rain < 0.3 && literate(p) && stone(w, p) ? 1.1 : 0),
    lay(w, p, _c, r) { const d = (r.data ??= {}); if (d.read) return null; const t = stone(w, p); if (!t) return null; d.read = t.id; return [{ verb: 'go', target: id(t.id) }, { verb: 'read', target: id(t.id) }]; } }];
