// People beside somebody who has come in person: who thinks first and how often, and what can be seen of them before any word is found.
import { DAY, MINUTE, SECOND, type Id } from '../shared/units.ts';
import type { Person } from './state.ts';
import type { World } from './world.ts';
import { chance, clamp, dist2, yawTowards } from './util.ts';
import { sickness } from './illness.ts';
import { tieOf } from './ties.ts';

/** Within so many metres of a visitor people come first, because what they say and do is seen and heard. */
export const BESIDE = 25;
/** So many thoughts a minute are enough for a lively place. The more people stand about, the longer each of them is left to what they are doing. */
const LIVELY = 14;
/** Words that ask for more than the first thing that comes to mind: a reason, a choice, advice, a plan, a secret, a danger, a promise, life and death, something to be worked out. */
const DEEP = /\b(?:why|how come|should (?:i|we|you)|what if|advi[cs]e|choose|choice|decide|decision|plan|secrets?|trust|betray\w*|promise|swear|danger\w*|risk\w*|war|kill\w*|die|dying|dead|death|guilty|truth|believe|explain|solve|riddle|meaning|forgive|marry)\b|(?<!\p{L})(?:почему|зачем|отчего|стоит ли|как быть|что (?:мне |нам |тебе )?делать|что если|а если|посовет\p{L}*|совет\p{L}{0,2}|выб[иео]р\p{L}*|реши(?:ть|л|ла|ли|шь|те|м)?|план\p{L}{0,3}|тайн\p{L}*|секрет\p{L}*|довер\p{L}*|преда(?:ть|л|ла|ли|ст|тель\p{L}*)|обеща(?:й|ть|ешь|ете|л|ла|ли|ю|ние)|кля[нс]\p{L}*|опасн\p{L}*|риск\p{L}*|войн\p{L}*|уби[тйвл]\p{L}*|ум[её]?р\p{L}*|умира\p{L}*|смерт\p{L}*|воскре\p{L}*|винов\p{L}*|правд\p{L}*|вери(?:шь|те)|объясн\p{L}*|загадк\p{L}*|смысл\p{L}*|прост(?:и|ишь|ите)(?= мен)|как (?:ты |вы )?(?:думаешь|думаете|считаешь|считаете)|замуж|жени\p{L}*)(?!\p{L})/iu;
/** Whether somebody takes their own time over an answer, as thoroughly as they were born to think. Small talk gets the first words that come. */
export const weighty = (h: { surface: string } | undefined): boolean => { const n = h?.surface.match(/\p{L}+/gu)?.length ?? 0; return n > 1 && (DEEP.test(h!.surface) || n > 18); };
/** How long somebody a visitor can watch goes on from one thought of their own to the next. */
export const closeTurn = (p: Person, about: number): number => clamp(about / LIVELY, 0.6, 2.5) * (0.65 + 0.7 * chance(p.id, Math.floor(p.routine?.answered ?? 0), 'turn')) * MINUTE;

/** Not taken up for a look: whoever sleeps, is carried, rides or is on the ground. */
const steady = (w: World, p: Person): boolean => p.alive && !p.asleep && w.conscious(p) && !p.carriedBy && p.posture !== 'collapsed' && !p.riding && w.speed <= 1;
/** They stop where they are and face whoever speaks, while the sense of the words is still on its way to them. Returns for how long. */
export function face(w: World, p: Person, q: Person): number | undefined {
  if (!steady(w, p)) return undefined; const at = w.at(p), to = w.at(q); if (p.posture === 'stand' || p.posture === 'sit') p.yaw = yawTowards(to[0] - at[0], to[2] - at[2]); p.anim = 'listen'; w.touch(p); return 5 * SECOND;
}
const voiced = new WeakMap<Person, number>();
/** What somebody does who was spoken to and has not found the words yet. It differs from one to the next and from one time to the next, and it is never a word. Somebody makes a sound at most every other minute, unless the thinking takes long. */
export function ponderSign(w: World, p: Person, q: Person, long = false): { sound?: string } {
  const k = chance(p.id, w.now, 'ponders'), at = w.at(p), to = w.at(q), ru = w.language.natural(p.tongue) === 'ru', free = p.posture === 'stand' && (!p.act || p.act.step.verb === 'wait');
  p.expression = k < 0.35 ? 'focused' : k < 0.55 ? 'surprise' : k < 0.75 ? 'neutral' : 'focused'; if (free && k > 0.6) { p.yaw = yawTowards(to[0] - at[0], to[2] - at[2]) + (k > 0.8 ? 0.45 : -0.45); p.anim = 'look_around'; } w.touch(p);
  if (long ? w.now - (voiced.get(p) ?? -1e12) < 20 * SECOND : k > 0.55 || w.now - (voiced.get(p) ?? -1e12) < 2 * MINUTE) return {}; voiced.set(p, w.now); const l = ru ? ['Хм…', 'М-м…', 'Э-э…'] : ['Hm…', 'Mm…', 'Uh…']; return { sound: l[Math.floor((long ? k * 0.999 : k / 0.551) * l.length)]! };
}
/** Harm or a word from outside overtakes a thought, and so does anything while it has only begun. Any other thought is thought to its end: one that was stopped is paid for all the same, and in a crowd nobody would ever finish. */
export function overtaken(w: World, p: Person, a: { t: number; wall: number }): boolean {
  if (Date.now() - a.wall < 700 || p.body.lastHarm && p.body.lastHarm.t > a.t) return true; const last = p.heard.findLast((h) => h.toMe); return !!last && last.t > a.t && !!w.person(last.from)?.visitor;
}
const crowds = new WeakMap<World, { wall: number; n: number; ids: Set<Id> }>();
/** Who is awake around a visitor, looked up once a second. */
export function beside(w: World): { n: number; ids: ReadonlySet<Id> } {
  const had = crowds.get(w); if (had && Date.now() - had.wall < 1000) return had; const eyes = w.guests().map((q) => w.at(q)), ids = new Set<Id>(); if (eyes.length) for (const p of w.humans()) if (!p.visitor && !p.asleep && w.age(p) >= 3 && eyes.some((e) => dist2(e, w.at(p)) < BESIDE)) ids.add(p.id);
  const now = { wall: Date.now(), n: ids.size, ids }; crowds.set(w, now); return now;
}

const ailing = (q: Person): number => Math.max(sickness(q), q.body.vitality < 55 ? 1 - q.body.vitality / 60 : 0);
/** Somebody dear to them, or they themselves, is badly ill or hurt, as far as they know. Then nothing they do is only about what is near. */
export function anxious(w: World, p: Person): boolean {
  if (ailing(p) > 0.35) return true;
  return w.humans().some((q) => {
    if (q.id === p.id || q.visitor || q.island !== p.island || ailing(q) < 0.3) return false;
    const t = tieOf(p, q), kin = p.partners.includes(q.id) || p.parents.includes(q.id) || q.parents.includes(p.id) || p.parents.some((x) => q.parents.includes(x));
    return (kin || Math.max(0, t.warmth) * t.closeness >= 0.3) && (!!q.home && q.home === p.home || w.now - (p.seen[q.id] ?? -1e12) <= 2 * DAY);
  });
}
