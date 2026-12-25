// How an ability or another body comes to somebody when nobody gives it at an altar: a page in an old chest that may be wrong, a thing that
// should have been left alone, a dream, an attempt that went otherwise, a teacher, somebody who dies, a machine. Each is rare. Whoever comes
// upon one knows what they saw, read or were told, and never what it costs.
import { DAY, type Id, type Vec3 } from '../shared/units.ts';
import type { Way } from '../shared/strange.ts';
import type { EventRecord, Person, Thing } from './state.ts';
import type { World } from './world.ts';
import { AFTER, bestow, boonsOf, copied, mine, withdraw, working, type Boon, type Invented } from './boons.ts';
import { FINDS, STRANGE } from './strange-switch.ts';
import { catches, composeNature, keepNature, natureOf, type Nature } from './natures.ts';
import { order } from './generator.ts';
import { MODULES } from './modules-switch.ts';
import { fromShelf, leads, setAside, type Lead } from './shelf.ts';
import { unthought } from './unthought.ts';
import { TECHNIQUES, cap } from './verbs.ts';
import { inDeeps } from '../shared/deeps.ts';
import { places } from './oldtimes.ts';
import { rise } from './found.ts';
import { spawn } from './matter.ts';
import { id as ref } from './habit.ts';
import { gettable } from './verbs.ts';
import type { Occupation } from './routine.ts';
import { soulOf } from './soul.ts';
import { tieOf } from './ties.ts';
import { chance, dist2, newId } from './util.ts';

const BY: Record<Way, string> = { given: 'at the altar', page: 'out of an old page', touch: 'from a thing they had touched', dream: 'in a dream', accident: 'by accident', taught: 'by being shown', taken: 'by taking it', dying: 'from somebody who died beside them', machine: 'out of a machine', caught: 'from another body', program: 'through what somebody did', wish: 'through what somebody did' };
const meta = (w: World) => w.store.meta.strange!, free = (w: World, p: Person | undefined): p is Person => !!p && p.alive && !p.being && !p.visitor && w.age(p) >= 16 && !(p.second && p.second.goneT === undefined);
/** Something nobody gave them is in them from now on. */
export function arrives(w: World, p: Person, way: Way, o: { from?: Person; kept?: Id; made?: Invented; says?: string; saysRu?: string; warned?: string } = {}): Boon | undefined {
  if (!STRANGE.on || !working() || !free(w, p)) return undefined; const made = o.made ?? fromShelf(w, p, o.kept) ?? (MODULES.on && !o.kept ? order(w, { for: p }) : undefined); if (!made) return undefined;
  const b = bestow(w, p, undefined, 'other', made, { way, ...(o.from ? { from: o.from.id } : {}), ...(o.says ? { says: o.says } : {}), ...(o.saysRu ? { saysRu: o.saysRu } : {}), ...(o.warned ? { warned: o.warned } : {}) }); if (typeof b === 'string') return undefined;
  w.store.emit({ kind: 'strange.came', filter: 'people', text: p.name + ' came upon an ability ' + BY[way] + (o.from && way !== 'dying' ? ', from ' + o.from.name : ''), people: [p.id, ...(o.from ? [o.from.id] : [])], pos: w.at(p) }); return b;
}
FINDS.arrives = (w, p, way) => !!arrives(w, p, way);
/** It leaves one and is in the other. */
FINDS.handed = (w, p, q, which) => { const b = which === 'found' ? p.second : p.boon, made = b && copied(w, b); if (!b || !made || !free(w, q)) return false; if (!arrives(w, q, 'taken', { from: p, made })) return false; withdraw(w, p, false, b); return true; };
/** Another body nobody has seen before, for whoever it takes hold in. */
const newBody = (w: World): Nature => keepNature(w, composeNature(w.seed, 'found ' + meta(w).n++), 'chance');
/** Sudden things keep their distance from one another. */
const sudden = (w: World): boolean => { const m = meta(w); if (w.now - (m.suddenT ?? m.sinceT) < (0.4 + 0.8 * chance(w.seed, m.suddenT ?? 0, 'gap')) * w.year) return false; m.suddenT = w.now; return true; };
/** Something came of it that nobody meant: mostly an ability, now and then another body. */
function unmeant(w: World, p: Person, way: Way, odds: number, k: string): void {
  if (!working() || p.visitor || p.being || !p.alive || w.age(p) < 16 || chance(w.seed, p.id, w.now, k) >= odds) return; const body = chance(p.id, w.now, 'which') < 0.25; if (body ? p.other : !free(w, p)) return; if (!sudden(w)) return;
  if (body) { const n = newBody(w); if (catches(w, p, n, { way, sure: true })) w.store.drop('strange', n.id); return; } arrives(w, p, way);
}
AFTER.missed = (w, p) => { if (STRANGE.on) unmeant(w, p, 'accident', 0.03, 'accident'); };

// ------------------------------------------------------------ things that carry it
interface Place { where: string; pos: Vec3; box?: Thing }
/** How often one lies in which kind of place, however many of them there are. */
const LIE: Record<string, number> = { house: 0.35, archive: 0.25, ruin: 0.2, dungeon: 0.2 };
/** So many may lie unfound below the ground, and so many above. Those that nobody goes down for do not keep others from being found. */
const DOWN = 3, UP = 3;
function hidingPlaces(w: World): Place[] {
  const out: Place[] = []; for (const t of w.store.t.thing.values()) if (t.model === 'chest' && !t.gone && !t.held && !t.lock?.locked && !t.special) out.push(inDeeps(t.pos[0], t.pos[2]) ? { where: 'dungeon', pos: t.pos, box: t } : { where: 'house', pos: t.pos, box: t });
  for (const s of w.store.t.structure.values()) if (s.kind === 'archive' || s.kind === 'ruin_tower') out.push({ where: s.kind === 'archive' ? 'archive' : 'ruin', pos: s.pos });
  if (w.store.meta.old) { const home = w.store.meta.sites.filter((s) => s.settled); for (const x of places(w).values()) if (home.some((s) => Math.hypot(s.x - x.x, s.z - x.z) < 900)) out.push({ where: 'ruin', pos: [x.x, w.space.ground(x.x, x.z), x.z] }); } return out;
}
const TOUCHED: readonly [string, string, string][] = [['bowl', 'a black bowl that is warm to the hand', 'чёрная миска, тёплая на ощупь'], ['doll', 'a doll with a face of bone', 'кукла с костяным лицом'], ['flute', 'a flute without holes', 'флейта без отверстий'], ['jar', 'a small jar sealed with wax', 'кувшинчик, залитый воском'], ['key', 'a key of bone with no teeth', 'костяной ключ без бородки'], ['knife', 'a knife of green glass', 'нож из зелёного стекла']];
/** Puts one more somewhere, when few enough lie about unfound. */
export function layLead(w: World): Lead | undefined {
  const m = meta(w), roll = (k: string): number => chance(w.seed, 'lead', m.n, k), lie = leads(w).filter((x) => x.usedT === undefined), below = lie.filter((x) => x.where === 'dungeon').length, all = hidingPlaces(w).filter((x) => (x.where === 'dungeon' ? below < DOWN : lie.length - below < UP)); if (!all.length) return undefined;
  const sorts = Object.keys(LIE).filter((k) => all.some((x) => x.where === k)); let r = roll('sort') * sorts.reduce((s, k) => s + LIE[k]!, 0); const sort = sorts.find((k) => (r -= LIE[k]!) < 0) ?? sorts[0]!, there = all.filter((x) => x.where === sort), at = there[Math.floor(roll('place') * there.length)]!;
  const kind = roll('kind'), page = kind < 0.6, body = kind > 0.84, k = body ? undefined : setAside(w); if (!body && !k) return undefined; m.n++; m.leadT = w.now; const n = body ? newBody(w) : undefined;
  let t: Thing, lead: Omit<Lead, 'id' | 'is' | 't' | 'thing' | 'tried'>; const down = (x: Thing): void => { if (at.box) w.store_(x, at.box); else { const s = w.space.stand(at.pos[0] + 1.5, at.pos[2] + 1, 12) ?? [at.pos[0], at.pos[2]]; x.pos = [s[0], w.space.ground(s[0], s[1]) + rise(x), s[1]]; w.physics.sync(x.id, false); } w.touchThing(x); };
  if (page) {
    // Whoever wrote it may have had it from hearsay. Then it describes something else.
    const wrong = roll('wrong') < 0.32 ? unthought(w.seed, 'hearsay ' + m.n).made : undefined, says = wrong ?? k!.made, near = w.humans().filter((p) => !p.visitor).sort((a, b) => dist2(w.at(a), at.pos) - dist2(w.at(b), at.pos))[0], lang = near?.tongue ?? w.store.meta.languages[0]!.id, ru = w.language.natural(lang) === 'ru', priced = k!.made.hides !== 'It costs nothing.' && roll('warned') < 0.5;
    const en = 'There is a way to ' + mine(says.can) + '. Stand still, hold out an empty hand and think of nothing else.' + (says.bound ? ' ' + mine(says.bound) : '') + (priced ? ' Something is asked for it. What it is I cannot write.' : ''), rus = 'Есть способ ' + (says.ru?.can ?? mine(says.can)) + '. Стой спокойно, протяни пустую руку и не думай ни о чём другом.' + (says.ru?.bound ? ' ' + says.ru.bound : '') + (priced ? ' За это что-то берут. Что именно, написать не могу.' : ''), id = newId('wk'), ed = newId('ed');
    w.store.put('work', { id, title: ru ? 'Лист без имени' : 'A page without a name', kind: 'old writing', madeT: w.now - 60 * w.year, by: 'somebody long ago', island: near?.island ?? w.store.meta.sites[0]!.id, readers: [] }); w.store.put('edition', { id: ed, work: id, label: 'as it was made', author: 'nobody knows who', t: w.now - 60 * w.year, official: false, lang, surface: ru ? rus : w.language.natural(lang) ? en : w.language.render(lang, en) });
    t = spawn(w, 'sheet', at.pos, { name: 'a yellowed page', text: { edition: ed }, wear: 0.5 }); lead = { how: 'page', made: k!.id, where: at.where, about: k!.made.name, ...(k!.made.ru ? { ru: k!.made.ru.name } : {}), ...(wrong ? { says: wrong.can, saysRu: wrong.ru!.can } : {}), ...(priced ? { warned: 'The page said that something is asked for it, and not what.' } : {}) };
  } else { const [model, name] = TOUCHED[Math.floor(roll('thing') * TOUCHED.length)]!; t = spawn(w, model as Thing['model'], at.pos, { name }); lead = { how: 'touch', ...(n ? { nature: n.id } : { made: k!.id }), where: at.where, about: n ? n.name.en : k!.made.name, ...(n ? { ru: n.name.ru } : k!.made.ru ? { ru: k!.made.ru.name } : {}) }; }
  down(t); const out: Lead = { ...lead, id: newId('ld'), is: 'lead', t: w.now, thing: t.id, tried: [] }; w.store.put('strange', out); return out;
}
export const TOUCHED_RU: Record<string, string> = Object.fromEntries([...TOUCHED.map(([, en, ru]) => [en, ru]), ['a yellowed page', 'пожелтевший лист']]);
/** Somebody read the page or took the thing into their hands. Each person gets one try. */
function met(w: World, p: Person, x: Lead): void {
  if (x.usedT !== undefined || x.tried.includes(p.id) || p.being) return; const wonder = soulOf(w, p).temper.wonder;
  if (x.nature) { const n = natureOf(w, x.nature); if (!n || !p.visitor && w.age(p) < 13) return; x.tried.push(p.id); w.store.touch('strange', x.id); const no = catches(w, p, n, { way: 'touch' }); if (!no && !p.visitor) { x.usedT = w.now; x.by = p.id; } return; }
  if (!free(w, p)) return; x.tried.push(p.id); w.store.touch('strange', x.id); if (chance(w.seed, p.id, x.id, 'takes') > (x.how === 'page' ? 0.4 + 0.25 * wonder : 0.6)) return;
  // A thing says nothing of itself. A page says what somebody took it for.
  if (arrives(w, p, x.how, { kept: x.made!, ...(x.how === 'touch' ? { says: 'do something {you} have no name for yet', saysRu: 'делать что-то, чему ещё нет названия' } : x.says ? { says: x.says, ...(x.saysRu ? { saysRu: x.saysRu } : {}) } : {}), ...(x.warned ? { warned: x.warned } : {}) })) { x.usedT = w.now; x.by = p.id; }
}

// ------------------------------------------------------------ from one to another
const ODDS: Record<string, [Way, number]> = { 'desk.opened': ['machine', 0.05], 'bench.made': ['machine', 0.03], 'firmware.fault': ['machine', 0.06], 'old.struck': ['machine', 0.2], 'old.mended': ['machine', 0.25], 'gift.used': ['accident', 0.002], 'thing.made': ['accident', 0.0006] };
/** Told of everything that enters the record. */
export function occurred(w: World, e: EventRecord): void {
  if (!STRANGE.on || !w.store.meta.strange) return; const p = w.person(e.people[0]);
  if ((e.kind === 'text.read' || e.kind === 'thing.taken') && p && e.things[0]) { if (e.kind === 'text.read' && e.text.includes('without understanding')) return; for (const x of leads(w)) if (x.thing === e.things[0] && (x.how === 'page') === (e.kind === 'text.read')) met(w, p, x); return; }
  const o = ODDS[e.kind]; if (o && p) return unmeant(w, p, o[0], o[1], e.kind);
  if (e.kind === 'skill.taught' && p) { const q = w.person(e.people[1]), b = boonsOf(p).find((x) => x.goneT === undefined && x.uses >= 8); if (b && free(w, q) && tieOf(p, q).warmth > 0.2 && chance(w.seed, p.id, q.id, w.now, 'passes on') < 0.006) passOn(w, p, q, b); return; }
  if (e.kind === 'person.died' && p && !p.being) { const at = w.at(p), l = boonsOf(p).filter((x) => x.goneT === undefined); if (!l.length || chance(w.seed, p.id, 'last breath') > 0.22) return; const q = w.humans().filter((x) => x.id !== p.id && free(w, x) && !x.asleep && dist2(w.at(x), at) < 8 && w.canSee(x, at, 8)).sort((x, y) => tieOf(y, p).closeness - tieOf(x, p).closeness)[0], b = l.at(-1)!, made = copied(w, b); if (q && made) arrives(w, q, 'dying', { from: p, made }); }
}
function passOn(w: World, p: Person, q: Person, b: Boon): boolean { const made = copied(w, b); return !!made && !!arrives(w, q, 'taught', { from: p, made }); }
/** Somebody shows on purpose what they can do. It takes many hours, and the pupil gets the price without being told of it, unless the teacher says so. */
export function teachable(): void {
  const { named, teach } = TECHNIQUES; TECHNIQUES.named = (w, p, q, x) => { const s = x.toLowerCase(), b = STRANGE.on && s.length > 3 ? boonsOf(p).find((y) => y.goneT === undefined && (s.includes(y.name.toLowerCase()) || s.includes(mine(y.can).toLowerCase()))) : undefined; return b ? 'boon:' + b.prog : named?.(w, p, q, x); };
  TECHNIQUES.teach = (w, p, q, key, h) => {
    if (!key.startsWith('boon:')) return teach?.(w, p, q, key, h) ?? 'It is gone from your mind.'; const b = boonsOf(p).find((x) => 'boon:' + x.prog === key); if (!b) return 'It is gone from your mind.'; if (b.uses < 4) return 'You have not done it often enough yourself to show it.'; if (q.visitor || w.age(q) < 16) return 'It does not go over to them.'; if (!free(w, q)) return 'They have come upon something of their own already, and there is no room beside it.';
    const l = (b.pupils ??= {}); l[q.id] = (l[q.id] ?? 0) + h; w.touch(p); if (l[q.id]! < 10) { w.tell(q, cap(w.nameFor(q, p)) + ' shows you what they do when they ' + mine(b.can).replace(/\byourself\b/g, 'themselves').replace(/\byour\b/g, 'their').replace(/\byou\b/g, 'they') + '. You cannot do it yet.'); return 'They do not have it yet.'; }
    delete l[q.id]; return chance(w.seed, q.id, b.prog, 'able') < 0.6 && passOn(w, p, q, b) ? cap(w.nameFor(p, q)) + ' can do it now.' : 'They do everything as you do, and it does not come to them.';
  };
}
/** Something old lies close by that is nobody's, and today it catches their eye. What stands in a house is seen by those who live there. */
function lying(w: World, p: Person): { x: Lead; t: Thing } | undefined {
  if (!w.store.t.strange.size) return undefined; const at = w.at(p), wonder = soulOf(w, p).temper.wonder; for (const x of leads(w)) {
    if (x.usedT !== undefined || x.tried.includes(p.id)) continue; const t = w.thing(x.thing); if (!t || t.gone || t.held || !gettable(w, t)) continue; const pos = w.posOfThing(t); if (dist2(pos, at) > 35 || Math.abs(pos[1] - at[1]) > 6) continue;
    if (x.where === 'house') { const home = w.store.t.structure.get(p.home ?? ''); if (!home || dist2(home.pos, pos) > 12) continue; } if (chance(p.id, x.id, Math.floor(w.now / DAY), 'catches the eye') < 0.1 + 0.2 * Math.max(0, wonder)) return { x, t };
  } return undefined;
}
export const FIND_WAYS: Occupation[] = [{ name: 'looking at an old thing', means: 'look at something old that lies about', as: 'looking at something old', minutes: 15, listed: false,
  pull(w, p, c) { return !STRANGE.on || c.age < 13 || c.light < 0.2 || p.riding || w.now - (p.routine?.last['looking at an old thing'] ?? -1e15) < DAY || !lying(w, p) ? 0 : 5; },
  lay(w, p, _c, r) { if (r.data?.went) return null; (r.data ??= {}).went = 1; const l = lying(w, p); if (!l) return null; const t = ref(l.t.id); return [{ verb: 'go', target: t }, { verb: 'take', target: t }, ...(l.x.how === 'page' ? [{ verb: 'read', target: t } as const] : []), { verb: 'put', target: t }]; } }];
/** Once a day. */
export function dailyFinds(w: World): void {
  if (!STRANGE.on || !working() || !w.store.meta.strange) return; const m = meta(w), open = leads(w).filter((x) => x.usedT === undefined);
  for (const x of open) { const t = w.thing(x.thing); if (!t || t.gone) w.store.drop('strange', x.id); }
  if (w.now - (m.leadT ?? m.sinceT - w.year) > (0.5 + chance(w.seed, m.leadT ?? 0, 'next')) * w.year) layLead(w);
  if (chance(w.seed, w.now, 'dream') < DAY / (6 * w.year)) { const l = w.humans().filter((p) => free(w, p) && p.boon), p = l[Math.floor(chance(w.seed, w.now, 'dreams') * l.length)]; if (p && sudden(w)) { const right = chance(p.id, w.now, 'right') < 0.7; w.remember(p, 'I dreamt that I held out a hand and something answered.', { salience: 0.8, cues: ['dream'] }); arrives(w, p, 'dream', right ? {} : ((o) => ({ says: o.can, saysRu: o.ru!.can }))(unthought(w.seed, 'dream ' + m.n++).made)); } }
}
