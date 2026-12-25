// What people do about a body that is not as it was: keep it out of what hurts it, give it what it asks for, try what might end it, and watch at night
// when somebody was bitten. These are habits like any other. Whoever thinks for themselves can do all of it, or leave it, with the verb for gifts.
import { DAY, HOUR, MINUTE, type Id, type Vec3 } from '../shared/units.ts';
import type { Cure, Need } from '../shared/strange.ts';
import type { Person, Structure, Thing } from './state.ts';
import type { World } from './world.ts';
import type { Occupation } from './routine.ts';
import { nearest, shore } from './routine.ts';
import { BODY, STRANGE } from './strange-switch.ts';
import { CURES, NEEDS, NIGHTLY, REMEDIES, alarmAt, bite, changed, eased, agreedTo, exposure, knowsCure, natureOf, onlookers, want } from './natures.ts';
import { DEALS, VERBS, cap, gettable, peal, personOf, resolve } from './verbs.ts';
import { id, spot, type Habit } from './habit.ts';
import { soulOf } from './soul.ts';
import { tieOf } from './ties.ts';
import { chance, clamp, dist2 } from './util.ts';

const go = (t: string, manner?: string): Habit => ({ verb: 'go', target: t, ...(manner ? { manner } : {}) }), hold = (w: World, p: Person, a: number, b: number, anim: Habit['anim'], as: string, o: Partial<Habit> = {}): Habit => ({ verb: 'wait', minutes: (a + (b - a) * chance(p.id, w.now, as)) * (w.speed <= 1 ? 1 : w.speed < 3000 ? 3 : 6), anim, as, ...o }) as Habit;
const raw = (t: Thing): boolean => t.model === 'food' && (t.portions ?? 0) > 0 && t.special?.kind !== 'cooked' && /\b(?:fish|meat|trout|perch|pike|herring|cod|eel|mussels)\b/.test(t.name) && !/smoked|baked|dried|salted|stew|soup|roast/.test(t.name), iron = (t: Thing): boolean => t.material === 'iron' && t.model !== 'bell' && !t.device;
const graves = (w: World, at: Vec3, r: number): Structure | undefined => { let best: Structure | undefined, d = r; for (const s of w.store.t.structure.values()) if (s.kind === 'grave' && dist2(s.pos, at) < d) { d = dist2(s.pos, at); best = s; } return best; };
const wet = (w: World, at: Vec3, r = 5): boolean => { for (let i = 0; i < 12; i++) for (const d of [0, 1.5, 3, 5]) if (d <= r && w.space.depth(at[0] + Math.cos(i * 0.524) * d, at[2] + Math.sin(i * 0.524) * d) > 0.15) return true; return false; };
/** Somebody awake keeps watch close to a place. */
/** From the shore on to where the water begins, as far as there is dry ground to stand on. */
function edge(w: World, from: Vec3): [number, number] | undefined {
  const s = shore(w, from, 260); if (!s || wet(w, [s[0], 0, s[1]], 2)) return s;
  for (let d = 2; d < 15; d += 0.75) for (let i = 0; i < 16; i++) { const c = Math.cos(i * 0.3927), z = Math.sin(i * 0.3927); if (w.space.depth(s[0] + c * d, s[1] + z * d) <= 0.15) continue; for (let b = d - 0.5; b > 0; b -= 0.5) { const x = s[0] + c * b, y = s[1] + z * b; if (w.space.footing(x, y) % 2 === 1 && wet(w, [x, 0, y])) return [x, y]; } } return s;
}
const guarded = (w: World, p: Person, at: Vec3): boolean => w.humans().some((q) => q.id !== p.id && !q.asleep && q.routine?.name === 'keeping watch' && dist2(w.at(q), at) < 45);

// ------------------------------------------------------------ what the body asks for
/** Takes it where it is. A sentence for the one who does it, or why it cannot be. */
function still(w: World, p: Person, ref: Id | undefined): string {
  const n = natureOf(w, p.other?.id), o = p.other; if (!o?.whole || !n?.needs) return 'Your body asks for nothing that others do not need.'; const at = w.at(p), fed = (say: string): string => { o.fedT = w.now; w.touch(p); w.store.emit({ kind: 'nature.fed', filter: 'health', text: p.name + ' gave their body what it asked for: ' + NEEDS[n.needs!.what].asks, people: [p.id], pos: at }); return say + ' The asking stops.'; };
  switch (n.needs.what as Need) {
    case 'blood': { const q = w.person(ref); return !q || q.id === p.id || dist2(w.at(q), at) > 2.6 ? 'There is nobody within reach.' : guarded(w, p, w.at(q)) && !q.being && chance(p.id, w.now, 'caught') < 0.6 ? seen(w, p, q) : bite(w, p, q); }
    case 'raw': { const t = [...w.held(p), ...w.around(at, 2.6)].find(raw); if (!t) return 'There is nothing raw here.'; t.portions = (t.portions ?? 1) - 1; if (t.portions <= 0) w.destroy(t, 'eaten raw'); else w.touchThing(t); return fed('You eat it as it is.'); }
    case 'sea': return wet(w, at) ? fed('You drink until it runs down your neck.') : 'There is no open water here.';
    case 'earth': return graves(w, at, 4) ? fed('You put a little of the earth in your mouth.') : 'There is no grave here.';
    case 'ash': return [...w.around(at, 3)].some((t) => ['hearth', 'oven', 'firewood'].includes(t.model)) ? fed('You lick the ash from your fingers.') : 'There is no ash here.';
    case 'moon': return !p.inside && !w.space.sheltered(at[0], at[2]) && w.weather.daylight(w.now) < 0.2 ? fed('You stand under the open sky until it is enough.') : 'It has to be night, and nothing over your head.';
    case 'iron': return [...w.held(p), ...w.around(at, 2.6)].some(iron) ? fed('You press your tongue to the iron.') : 'There is no iron here.';
    case 'breath': { const q = w.person(ref); if (!q || q.being || q.id === p.id || !q.asleep || dist2(w.at(q), at) > 2.6) return 'There is nobody asleep within reach.'; if (q.visitor || w.age(q) < 13) return 'Your body does not want it from them.'; q.body.energy = clamp(q.body.energy - 22, 5, 100); w.remember(q, 'I slept, and woke more tired than I lay down.', { salience: 0.5, cues: ['sleep'] }); w.touch(q); for (const x of onlookers(w, p, at, 12)) w.tell(x, cap(w.nameFor(x, p)) + ' bends low over ' + w.nameFor(x, q) + ', who is asleep, and breathes in.'); return fed('You breathe in what they breathe out.'); }
  }
}
/** Whoever keeps watch comes between. */
function seen(w: World, p: Person, q: Person): string { const g = w.humans().find((x) => x.id !== p.id && !x.asleep && x.routine?.name === 'keeping watch' && dist2(w.at(x), w.at(q)) < 45)!; p.body.energy = clamp(p.body.energy - 15, 0, 100); w.happen({ kind: 'nature.kept_off', filter: 'health', text: g.name + ', who kept watch, drove ' + p.name + ' away from ' + q.name, people: [g.id, p.id, q.id], pos: w.at(q) }, { sight: 30, sound: 40, salience: 0.8, cues: ['watch', p.name], tell: (x, s) => (x.id === p.id ? null : s ? cap(w.nameFor(x, g)) + ' shouts and drives ' + w.nameFor(x, p) + ' away.' : 'Somebody on watch shouts.') }); return 'Somebody who keeps watch comes with a light and shouts. You have to let go.'; }
/** Where habit goes for it. People come last, unless somebody is made that way. */
function source(w: World, p: Person): { go: string; ref?: string } | undefined {
  const n = natureOf(w, p.other!.id)!, at = w.at(p), t = soulOf(w, p).temper, lack = want(w, p, n), dark = w.weather.daylight(w.now) < 0.2, thing = (ok: (x: Thing) => boolean): { go: string } | undefined => { const x = nearest(w, at, 160, (y) => ok(y) && gettable(w, y)); return x && { go: id(x.id) }; };
  const sleeper = (): { go: string; ref: string } | undefined => { const q = w.humans().filter((x) => x.id !== p.id && !x.visitor && x.asleep && w.age(x) >= 13 && x.island === p.island && !x.other && (x.home !== p.home || lack > 2.4) && dist2(w.at(x), at) < 170 && !guarded(w, p, w.at(x)) && !onlookers(w, p, w.at(x), 12).length).sort((x, y) => dist2(w.at(x), at) - dist2(w.at(y), at))[0]; return q && { go: id(q.id), ref: id(q.id) }; };
  switch (n.needs!.what) {
    case 'blood': { const thin = (p.other!.thin ?? 0) >= 3, bold = dark && (lack > 2.2 || thin && lack > 0.85 || t.give < -0.2 && t.nerve > -0.2 && chance(p.id, Math.floor(w.now / DAY), 'bold') < 0.6), beast = w.living().filter((q) => q.being && ['goat', 'dog', 'hen', 'cat'].includes(q.being.kind) && dist2(w.at(q), at) < 220).sort((x, y) => dist2(w.at(x), at) - dist2(w.at(y), at))[0]; const q = bold ? sleeper() : undefined; return q ?? (beast ? { go: id(beast.id), ref: id(beast.id) } : dark && lack > 1.6 ? sleeper() : undefined); }
    case 'breath': return sleeper(); case 'raw': return thing(raw); case 'iron': return thing(iron); case 'ash': return thing((x) => x.model === 'hearth' || x.model === 'oven');
    case 'sea': { const s = edge(w, at); return s && { go: spot(...s) }; } case 'earth': { const g = graves(w, at, 400); return g && { go: id(g.id) }; }
    case 'moon': { if (!dark) return undefined; if (!p.inside && !w.space.sheltered(at[0], at[2])) return { go: spot(at[0], at[2]) }; const s = [9, 14, 20].flatMap((d) => [0, 1, 2, 3, 4, 5].map((k) => w.space.stand(at[0] + Math.cos(k) * d, at[2] + Math.sin(k) * d, 5))).find((x) => x && !w.space.sheltered(x[0], x[1])); return s && { go: spot(s[0], s[1]) }; }
  }
}

/** At night everybody goes to bed before anything else. A want that only the night can still comes before that. */
BODY.asks = (w, p) => {
  const o = p.other, n = o?.whole && STRANGE.on ? natureOf(w, o.id) : undefined; if (!o || !n?.needs || p.riding || !NIGHTLY.has(n.needs.what) || w.weather.daylight(w.now) >= 0.2) return undefined;
  const lack = want(w, p, n); if (lack < 0.85 || p.body.energy < 12 || w.now - (o.toldT?.sought ?? -1e15) < (lack > 2 ? 0.7 : 1.5) * HOUR) return undefined; (o.toldT ??= {}).sought = w.now; const s = source(w, p);
  return s && [go(s.go), { verb: 'gift', manner: 'need', ...(s.ref ? { target: s.ref } : {}) } as Habit];
};
/** Whether it is there at all, as far from home as habit goes for it. */
BODY.reach = (w, p, need) => {
  const at = w.store.t.structure.get(p.home ?? '')?.pos ?? w.at(p), thing = (ok: (x: Thing) => boolean): boolean => !!nearest(w, at, 160, (y) => ok(y) && gettable(w, y));
  switch (need) {
    case 'breath': case 'blood': return w.humans().some((x) => x.id !== p.id && !x.visitor && !x.other && w.age(x) >= 13 && x.island === p.island && dist2(w.store.t.structure.get(x.home ?? '')?.pos ?? w.at(x), at) < 170);
    case 'raw': return thing(raw) || !!shore(w, at, 260); case 'iron': return thing(iron); case 'ash': return thing((x) => x.model === 'hearth' || x.model === 'oven'); case 'sea': return !!edge(w, at); case 'earth': return !!graves(w, at, 400); case 'moon': return true;
  }
};

// ------------------------------------------------------------ what might end it
const TRIED: readonly Cure[] = REMEDIES;
/** Tries one thing on oneself or on somebody else. */
function remedy(w: World, p: Person, q: Person, by: string, ref?: Id): string {
  const c = [...TRIED, 'fasting' as const].find((x) => by.toLowerCase().includes(x) || CURES[x].en === by), o = q.other, at = w.at(q); if (!c) return 'You do not know how that would be done.'; if (dist2(w.at(p), at) > 4) return 'They are not here.'; const self = p.id === q.id;
  if (c === 'herbs') { if (self) return 'It has to come from another’s hand.'; const t = [...w.held(p), ...w.around(w.at(p), 2.6)].find((x) => x.model === 'herb'); if (!t) return 'You have no herbs.'; w.destroy(t, 'used up'); }
  if (c === 'sea' && !w.swimming(q) && !wet(w, at)) return 'There is no open water here.'; if (c === 'sun' && (q.inside || w.weather.daylight(w.now) < 0.7)) return 'There is no full daylight here.'; if (c === 'smoke' && ![...w.store.near.burning()].some((t) => dist2(t.pos, at) < 4)) return 'Nothing burns here.'; if (c === 'iron' && ![...w.held(p), ...w.around(at, 2.6)].some(iron)) return 'There is no iron here.'; if (c === 'name' && (self || tieOf(p, q).warmth < 0.4)) return 'It is only a word in your mouth.'; if (c === 'fasting') return 'That only needs time.';
  const bell = c === 'bells' ? [...w.around(at, 9)].find((t) => t.model === 'bell') : undefined; if (c === 'bells') { if (!bell) return 'There is no bell here.'; const had = o?.cured; peal(w, bell, 0.6, p); if (o && (q.other !== o || o.cured !== had)) return 'It does something.'; }
  if (!o) return 'Nothing happens.'; const n = natureOf(w, o.id); w.store.emit({ kind: 'nature.tried', filter: 'health', text: (self ? p.name : p.name + ' for ' + q.name) + ' tried whether this helps: ' + CURES[c].en, people: [p.id, q.id], pos: at }); if (eased(w, q, c, self ? undefined : p)) return q.other ? 'It does something. The signs are fainter than before.' : 'It is over. Their body is as it was.'; if (n?.cure?.by === c) return 'It did something before. Now it needs time.';
  knowsCure(p, o.id, c, -1); if (!self) knowsCure(q, o.id, c, -1); w.touch(p); w.touch(q); const s = 'Nothing changes: ' + CURES[c].en + ' did not help.'; if (!self) w.tell(q, s); w.remember(p, s, { salience: 0.5, cues: ['cure'] }); void ref; return s;
}
/** What is known to help, else something not tried twice yet. */
function next(p: Person, q: Person, k: number): Cure | undefined { const n = q.other!.id, l = { ...q.remedies?.[n], ...p.remedies?.[n] }, good = (Object.keys(l) as Cure[]).find((c) => l[c]! > 0); if (good) return good; const open = TRIED.filter((c) => (l[c] ?? 0) > -2 && (p.id === q.id ? c !== 'herbs' && c !== 'name' : true)); return open[Math.floor(k * open.length)]; }
/** The steps to where it can be tried on q. */
function way(w: World, p: Person, q: Person, c: Cure): Habit[] | null {
  const at = w.at(q), self = p.id === q.id, me = w.at(p), end = (target?: string): Habit => ({ verb: 'gift', manner: 'remedy', text: c, ...(target ? { target } : {}) }), on = self ? undefined : id(q.id), light = w.weather.daylight(w.now);
  switch (c) {
    case 'herbs': { const t = w.held(p).find((x) => x.model === 'herb') ?? nearest(w, me, 160, (x) => x.model === 'herb' && gettable(w, x)); return t && !self ? [...(t.held?.person === p.id ? [] : [{ verb: 'take', target: id(t.id) } as Habit]), go(on!), end(on)] : null; }
    case 'name': return self ? null : [go(on!), hold(w, p, 3, 8, 'talk', 'talking with somebody', { with: q.id }), end(on)];
    case 'iron': { const t = nearest(w, at, 60, (x) => iron(x) && gettable(w, x)); return t ? self ? [go(id(t.id)), end()] : [{ verb: 'take', target: id(t.id) } as Habit, go(on!), end(on)] : null; }
    case 'sea': { if (!self) return null; const s = edge(w, me); return s ? [go(spot(...s)), hold(w, p, 5, 12, 'wash', 'washing in open water'), end()] : null; }
    case 'bells': { if (!self) return null; const t = nearest(w, me, 260, (x) => x.model === 'bell', ['bell']); return t ? [go(id(t.id)), end()] : null; }
    case 'sun': return !self || light < 0.75 ? null : [...(p.inside ? [go(spot(at[0] + 9, at[2] + 9))] : []), hold(w, p, 15, 30, 'look_around', 'standing in the light'), end()];
    case 'smoke': { const t = [...w.store.near.burning()].filter((x) => dist2(x.pos, me) < 160).sort((a, b) => dist2(a.pos, me) - dist2(b.pos, me))[0]; return t && self ? [go(id(t.id)), hold(w, p, 5, 12, 'warm_hands', 'standing in the smoke'), end()] : null; }
    default: return null;
  }
}
/** Some would not have their own body back. Nobody decides that for them. */
const content = (w: World, p: Person): boolean => chance(w.seed, p.id, p.other!.id, 'keeps') < 0.25 + 0.2 * soulOf(w, p).temper.wonder && want(w, p) < 1.6;
const last = (w: World, p: Person, k: string): number => w.now - (p.routine?.last[k] ?? -1e15);

export const watersEdge = edge;
export const NATURE_WAYS: Occupation[] = [
  { name: 'keeping out of harm', means: 'stay where nothing hurts your body', as: 'staying under a roof', minutes: 70, listed: false,
    pull(w, p) { if (!p.other?.whole || p.riding) return 0; const n = natureOf(w, p.other.id); if (!n) return 0; let v = 0; const light = w.weather.daylight(w.now); for (const t of n.takes) { const now = exposure(w, p, t.what); if (t.what === 'bells') continue; v = Math.max(v, now * t.v > 0.12 ? 26 : 0, t.what === 'light' && light > 0.3 ? 14 * t.v : 0, t.what === 'cold' && exposure(w, p, 'cold') > 0.05 ? 8 * t.v : 0); } return v; },
    lay(w, p, c, r) {
      const n = natureOf(w, p.other?.id), d = (r.data ??= {}); if (!n || d.done) return null; const worst = n.takes.filter((t) => t.what !== 'bells').map((t) => ({ t, v: exposure(w, p, t.what) * t.v })).sort((a, b) => b.v - a.v)[0], at = w.at(p), rest = (as: string): Habit[] => { d.done = 1; return p.body.energy < 60 ? [{ verb: 'sleep', minutes: 180, as } as Habit] : [hold(w, p, 25, 60, 'idle', as)]; };
      if (worst && worst.v > 0.1 && worst.t.what === 'iron') { const t = w.held(p).find(iron); return t ? [{ verb: 'put', target: id(t.id) } as Habit] : null; }
      if (worst && worst.v > 0.1 && (worst.t.what === 'fire' || worst.t.what === 'crowd')) { const a = 6.283 * chance(p.id, w.now, 'off'), s = w.space.stand(at[0] + Math.cos(a) * 16, at[2] + Math.sin(a) * 16, 8); d.done = 1; return s ? [go(spot(s[0], s[1])), hold(w, p, 8, 20, 'look_around', 'keeping to themselves')] : null; }
      if (p.inside || w.space.sheltered(at[0], at[2])) return rest('staying under a roof'); if (!c.home || d.gone) return null; d.gone = 1; return [go(id(c.home.id), 'run')]; } },
  { name: 'looking for what the body asks for', means: 'give your body what it asks for', as: 'looking for something', minutes: 60, listed: false,
    pull(w, p) { if (!p.other?.whole || p.riding) return 0; const lack = want(w, p), l = last(w, p, 'looking for what the body asks for'); return lack < 0.85 || l < (lack > 2 ? 1 : 3) * HOUR ? 0 : clamp(7 * lack, 0, 24); },
    lay(w, p, _c, r) { if (r.data?.went) return null; (r.data ??= {}).went = 1; const s = source(w, p); return s ? [go(s.go), { verb: 'gift', manner: 'need', ...(s.ref ? { target: s.ref } : {}) } as Habit] : null; } },
  { name: 'trying what might help', means: 'try something that might give you your own body back', as: 'trying something', minutes: 50, listed: false,
    pull(w, p) { return !p.other?.whole || content(w, p) || last(w, p, 'trying what might help') < 1.2 * DAY || w.now - (p.other.easedT ?? -1e15) < 7 * HOUR ? 0 : 4; },
    lay(w, p, _c, r) { if (r.data?.went) return null; (r.data ??= {}).went = 1; const c = next(p, p, chance(p.id, w.now, 'try')); return c ? way(w, p, p, c) : null; } },
  { name: 'helping somebody who is changed', means: 'try something that might help somebody whose body is not as it was', as: 'looking after somebody', minutes: 50, listed: false,
    pull(w, p, c) { if (c.age < 14 || !p.remedies && !STRANGE.on || p.other || last(w, p, 'helping somebody who is changed') < 1.5 * DAY) return 0; const q = close(w, p); return q ? (p.trade === 'healer' ? 5 : 3) : 0; },
    lay(w, p, _c, r) { if (r.data?.went) return null; (r.data ??= {}).went = 1; const q = close(w, p), c = q && next(p, q, chance(p.id, w.now, 'help')); return q && c ? way(w, p, q, c) : null; } },
  { name: 'keeping watch', means: 'keep watch between the houses at night', as: 'keeping watch', minutes: 150, listed: false,
    pull(w, p, c) { const a = alarmAt(w, p.island); if (a < 0.4 || c.light > 0.25 || c.age < 18 || c.age > 62 || p.other?.whole || p.body.energy < 40 || p.body.vitality < 60 || p.riding) return 0; const here = w.humans().filter((q) => q.island === p.island), now = here.filter((q) => q.routine?.name === 'keeping watch' && q.id !== p.id).length; /* A large place can send more of its people. */ return now > 1 + a * Math.max(1, here.length / 50) ? 0 : (4 + 5 * Math.min(1, a / 3)) * (1 + 0.6 * soulOf(w, p).temper.nerve) * (p.trade === 'guard' ? 2 : 1); },
    lay(w, p, c, r) { const n = ((r.data ??= {}).rounds = ((r.data.rounds as number | undefined) ?? 0) + 1); if (n > 5 || c.light > 0.3) return null; const l = [...new Set(w.humans().filter((q) => q.island === p.island && q.home && q.asleep).map((q) => q.home!))], h = w.store.t.structure.get(l[Math.floor(chance(p.id, w.now, 'round') * l.length)] ?? ''); if (!h) return null; const a = 6.283 * chance(p.id, w.now, 'side'), s = w.space.stand(h.pos[0] + Math.cos(a) * 8, h.pos[2] + Math.sin(a) * 8, 8); return s ? [go(spot(s[0], s[1])), hold(w, p, 12, 25, 'look_around', 'keeping watch')] : null; } },
];
/** Somebody near who shows signs and whom they would help. */
const close = (w: World, p: Person): Person | undefined => { if (!w.store.t.strange.size) return undefined; const at = w.at(p); return w.humans().filter((q) => q.id !== p.id && !q.visitor && q.other?.whole && q.other.seen?.includes(p.id) && !content(w, q) && dist2(w.at(q), at) < 200 && w.now - (q.other.easedT ?? -1e15) > 7 * HOUR && (tieOf(p, q).warmth > 0.3 || p.trade === 'healer')).sort((x, y) => tieOf(p, y).warmth - tieOf(p, x).warmth)[0]; };

let taught = false;
/** Who can use it learns of it in natureLines. Adds both to the verb for gifts, and the question that is put to somebody from outside. Called when a world with this part is opened. */
export function teachNatures(): void {
  if (taught) return; taught = true; DEALS.nature = { words: 'to become as they are now', agreed: (w: World, o: { data: Record<string, unknown>; to: Id }) => agreedTo(w, o.data, o.to) ?? 'It has begun.' } as (typeof DEALS)[string];
  const g = VERBS.gift, { offered, begin, finish } = g; g.manners = [...g.manners!, 'need', 'remedy']; if (!g.fields.includes('text')) g.fields = [...g.fields, 'text'];  g.offered = (w, p) => offered(w, p) || changed(p) || !!p.remedies || !!close(w, p);
  g.begin = (w, p, s) => (s.manner === 'need' ? (changed(p) ? { ms: natureOf(w, p.other!.id)?.needs?.what === 'moon' ? 40 * MINUTE : 60_000, anim: 'reach' } : 'Your body asks for nothing that others do not need.') : s.manner === 'remedy' ? { ms: 4 * MINUTE, anim: 'support' } : begin(w, p, s));
  g.finish = (w, p, s, a) => { if (s.manner === 'need') return still(w, p, resolve(p, s.target)); if (s.manner === 'remedy') return remedy(w, p, (s.target ? personOf(w, p, s.target) : undefined) ?? p, s.text ?? ''); return finish?.(w, p, s, a); };
}
