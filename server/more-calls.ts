// Calls for what is laid on people: senses, feelings, will, memory, dreams, luck, tongues, death and the passing on of a gift.
// Only something that God gave may use them. A resident feels what was done to them and acts by it as themselves.
// Whatever harms waits until somebody is thirteen, and nothing here can say yes for anybody to a home or a child.
import { z } from 'zod';
import { DAY, HOUR, MINUTE, SECOND, type Id, type Vec3 } from '../shared/units.ts';
import type { CreatureForm } from '../shared/scene.ts';
import type { ProgramFact } from '../shared/visitor.ts';
import type { Person, Program, Thing } from './state.ts';
import type { World } from './world.ts';
import { COMES, GRANTS, SENSES, SHAPES, lacks, type Laid } from './laid.ts';
import { die, schedule, wake } from './life.ts';
import { small } from './fight.ts';
import { No } from './sandbox.ts';
import { left, soulOf, stir } from './soul.ts';
import { routineOf } from './routine.ts';
import { id as ref, spot, type Habit } from './habit.ts';
import { dist2, newId } from './util.ts';

const ident = z.string().min(1).max(120), which = z.union([ident, z.looseObject({ id: ident })]), place = z.union([ident, z.looseObject({ x: z.number(), z: z.number() }), z.looseObject({ id: ident })]), hours = z.number().min(0.01).max(40_000).optional();
/** Words of the world outside have no place in anything a resident meets. */
const OUTSIDE = /\b(?:simulat\w*|programs?|scripts?|servers?|engines?|players?|keepers?|visitors?|operators?|video ?games?|language models?|artificial|computer code|AI|NPCs?)\b/i;
export const outside = (s: string): boolean => OUTSIDE.test(s);
const words = (most: number) => z.string().trim().min(2).max(most).refine((s) => !outside(s), 'People here know nothing of a world outside. Say only what somebody would see, hear or feel'), feltIt = words(240).refine((s) => /^(?:You|Your|It|Something|Everything|Nothing|A|An|The|From|In|When|Whenever|Each|Every|Behind|Before|Somebody|There)\b/.test(s), 'Write it to the person themselves, as what they feel or perceive, such as "You feel ..."');
export const MORE = {
  mind: [which], perceive: [which, feltIt], feel: [which, z.strictObject({ text: feltIt.optional(), mood: z.number().min(-1).max(1).optional(), why: words(160).optional(), toward: which.optional(), hours }).nullable()],
  senses: [which, z.strictObject(Object.fromEntries(SENSES.map((s) => [s, z.boolean().optional()])) as Record<(typeof SENSES)[number], z.ZodOptional<z.ZodBoolean>>), hours],
  compel: [which, z.strictObject({ do: z.enum(['go', 'follow', 'stay', 'flee', 'drop', 'give', 'take', 'strike', 'say', 'sit', 'lie']), to: place.optional(), what: which.optional(), words: words(200).optional(), minutes: z.number().min(0.1).max(600).optional() })],
  forget: [which, z.strictObject({ who: which.optional(), about: z.string().trim().min(3).max(80).optional(), hours, name: z.boolean().optional(), all: z.boolean().optional() })], remember: [which, words(300), z.strictObject({ who: which.optional(), days: z.number().min(0).max(400).optional() }).optional()], forgotten: [which],
  dream: [which, words(300)], luck: [which, z.number().min(-1).max(1), hours], tongue: [which, z.string().trim().min(2).max(40), z.number().min(0).max(1)], kill: [which, words(60).optional()], lifespan: [which, z.number().min(0).max(300)], guise: [which, z.looseObject({}).nullable(), hours], spread: [which], leave: [which], bearers: [],
} as const;
type Args<T extends readonly z.ZodType[]> = { -readonly [I in keyof T]: z.infer<T[I]> };
export interface Tools {
  w: World; prog: Program; me: Person | undefined; idOf(x: unknown): Id; point(x: unknown): Vec3; person(x: unknown): Person; resident(x: unknown): Person; named(p: Person): string; not(why: string): false; did(deed: ProgramFact['deed'], what?: string, ms?: number): void;
  /** Later, by the engine itself. */ wait(ms: number, handler: string, data: unknown): Id; against(p: Person, much: number, what: string): () => void; form(o: unknown): CreatureForm;
}
const TAME = ['hen', 'goat', 'cat', 'dog'] as const, CHILD = 'That is a child. Nothing will harm them.';
export function more({ w, prog, me, idOf, point, person, resident, named, not, did, wait, against, form }: Tools): { [K in keyof typeof MORE]: (...a: Args<(typeof MORE)[K]>) => unknown } {
  const alive = (x: unknown, /** Also for somebody from outside who said yes to it. */ yes = false): Person | string => { const p = person(x); if (p.visitor && !(yes && p.id === prog.owner)) return 'Somebody from outside keeps their own mind.'; return !p.alive ? 'They are dead.' : p.being ? 'That can only be done to people.' : p; }, laid = (p: Person): Laid => (p.spell ??= {});
  const until = (h: number | undefined) => (h === undefined ? {} : { untilT: w.now + Math.round(h * HOUR) }), sway = (p: Person, days: number): void => { const l = laid(p); l.swayedT = Math.max(l.swayedT ?? 0, w.now + days * DAY); };
  /** What lasts and would harm a child comes to them when they are thirteen. */
  const ripe = (p: Person, call: string, args: unknown[]): boolean => { wait(w.ripeAt(p, 13) - w.now + SECOND, '#again', { who: p.id, call, args }); did(call as ProgramFact['deed'], named(p)); return true; };
  const told = (p: Person, text: string, much = 0.85): void => { if (p.asleep) { w.remember(p, text, { salience: much }); return; } w.tell(p, text); w.remember(p, text, { salience: much }); w.interrupt(p, 'always'); };
  /** One after another, instead of whatever they were about to do. */
  const steps = (p: Person, l: Habit[]): void => { w.free(p); w.onCancelMind(p.id); if (p.asleep) wake(w, p); const r = routineOf(w, p); r.auto = true; r.chosen = false; r.untilT = w.now + 5 * MINUTE; p.plan = l; w.touch(p); w.onIdle(p.id); };
  return {
    mind: (x) => { const p = alive(x); if (typeof p === 'string') return null; const s = soulOf(w, p); return { mood: +left(w, s).toFixed(2), why: Math.abs(left(w, s)) < 0.14 ? '' : s.mood?.why ?? '', fear: s.fear, flaw: s.flaw, longing: s.wish?.text ?? '', holdsAgainst: (p.grudges ?? []).map((g) => ({ id: g.who, why: g.text })).slice(0, 6), cares: Object.entries(p.ties ?? {}).filter(([k]) => !!w.person(k)?.alive).sort((a, b) => b[1].warmth - a[1].warmth).slice(0, 5).map(([k, t]) => ({ id: k, warmth: +t.warmth.toFixed(2) })), hides: (w.store.recall.get(p.id) ?? []).filter((m) => m.kept && m.kept.of !== 'tale').map((m) => m.kept!.core).slice(-4), lately: (w.store.recall.get(p.id) ?? []).filter((m) => m.source === 'lived').slice(-3).map((m) => m.text.split('\n')[0]!) }; },
    perceive: (x, text) => { const p = alive(x, true); if (typeof p === 'string') return not(p); told(p, text, 0.75); did('perceive', named(p)); return true; },
    feel: (x, o) => {
      const p = alive(x); if (typeof p === 'string') return not(p); if (o === null) { if (!p.spell?.feels?.some((f) => f.by === prog.id)) return false; p.spell.feels = p.spell.feels.filter((f) => f.by !== prog.id); w.touch(p); did('feel', named(p)); return true; }
      if (!o.text && o.mood === undefined) throw new No('feel: give text, mood or both.'); if (small(w, p) && ((o.mood ?? 0) < -0.3 || o.toward)) { if (o.hours !== undefined || !o.text) return not(CHILD); return ripe(p, 'feel', [p.id, o]); }
      if (o.text) { const l = laid(p); l.feels = [...(l.feels ?? []).filter((f) => f.by !== prog.id || f.text !== o.text), { by: prog.id, text: o.text, ...(o.toward !== undefined ? { toward: person(o.toward).id } : {}), ...until(o.hours) }].slice(-6); told(p, o.text, 0.7); }
      if (o.mood !== undefined) stir(w, p, o.mood, (o.why ?? o.text ?? 'something came over you').replace(/\.$/, '').replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())); w.touch(p); did('feel', named(p)); return true;
    },
    senses: (x, o, h) => {
      const p = alive(x); if (typeof p === 'string') return not(p); const bad = SENSES.filter((s) => o[s] && (s === 'blind' || s === 'deaf' || s === 'mute' || s === 'painless' || s === 'sleepless')); if (small(w, p) && bad.length) { const { tasteless } = o; if (tasteless) { laid(p).senses = { ...laid(p).senses, tasteless: { by: prog.id, ...until(h) } }; w.touch(p); } return h === undefined ? ripe(p, 'senses', [p.id, o]) : not(CHILD); }
      let n = 0; for (const s of SENSES) { if (o[s] === undefined || !!o[s] === lacks(w, p, s)) continue; const l = laid(p); (l.senses ??= {})[s] = o[s] ? { by: prog.id, ...until(h) } : undefined; told(p, COMES[s][o[s] ? 0 : 1]); n++; } if (!n) return false; w.touch(p); did('senses', named(p)); return true;
    },
    compel: (x, o) => {
      const p = alive(x); if (typeof p === 'string') return not(p); if (small(w, p)) return not(CHILD); if (p.carriedBy || p.posture === 'collapsed' || p.riding || w.swimming(p)) return not('Their body cannot do that now.'); const at = w.at(p), to = o.to !== undefined ? point(o.to) : undefined, q = o.to !== undefined ? w.store.t.person.get(idOf(o.to)) : undefined, t: Thing | undefined = o.what !== undefined ? w.thing(idOf(o.what)) : undefined, min = o.minutes ?? 5, need = (what: string): never => { throw new No('compel: ' + o.do + ' needs ' + what + '.'); };
      const l = ((): Habit[] | string => { switch (o.do) {
        case 'go': return to ? [{ verb: 'go', target: q ? ref(q.id) : spot(to[0], to[2]) }, { verb: 'wait', minutes: min }] : need('to'); case 'follow': return q ? [{ verb: 'go', target: ref(q.id) }, { verb: 'follow', target: ref(q.id), minutes: min }] : need('to, a person');
        case 'stay': return [{ verb: 'wait', minutes: min }]; case 'sit': case 'lie': return [{ verb: 'wait', minutes: min, settled: true } as Habit]; case 'flee': { const c = to ?? at, d = dist2(at, c) || 1, far = 40, s = w.space.stand(at[0] + ((at[0] - c[0]) / d || 1) * far, at[2] + ((at[2] - c[2]) / d) * far, 25); return s ? [{ verb: 'go', target: spot(s[0], s[1]), manner: 'run' }] : 'There is nowhere to run to.'; }
        case 'drop': { const all = w.held(p).filter((y) => !y.attached && (!t || y.id === t.id)); return all.length ? all.slice(0, 4).map((y) => ({ verb: 'put', target: ref(y.id) }) as Habit) : 'They hold nothing.'; } case 'take': return t ? [{ verb: 'go', target: ref(t.id) }, { verb: 'take', target: ref(t.id) }] : need('what, a thing');
        case 'give': { const y = t ?? w.held(p).find((z_) => !z_.attached); return !q ? need('to, a person') : !y || y.held?.person !== p.id ? 'They hold nothing.' : [{ verb: 'go', target: ref(q.id) }, { verb: 'give', target: ref(y.id), other: ref(q.id) } as Habit]; }
        case 'strike': return !q ? need('to, a person') : q.id === p.id || small(w, q) || q.visitor ? 'Nobody will strike them.' : [{ verb: 'go', target: ref(q.id) }, { verb: 'strike', target: ref(q.id) }]; default: return o.words ? [{ verb: 'say', text: o.words, ...(q ? { target: ref(q.id) } : {}) }] : need('words');
      } })(); if (typeof l === 'string') return not(l); const after = o.do === 'strike' ? against(p, 0.3, 'moved %') : undefined; steps(p, l); sway(p, 1); told(p, 'Your body does it before you have thought of it: it was not you who wanted this.', 0.85); after?.(); did('compel', named(p) + ', ' + o.do); return true;
    },
    forget: (x, o) => {
      const p = alive(x); if (typeof p === 'string') return not(p); if (small(w, p)) return not(CHILD); if (!o.who && !o.about && o.hours === undefined && !o.name && !o.all) throw new No('forget: say what, with who, about, hours, name or all.'); const q = o.who !== undefined ? person(o.who) : undefined, called = q && (p.knows[q.id] ?? q.name).toLowerCase(), about = o.about?.toLowerCase(), since = o.hours === undefined ? undefined : w.now - o.hours * HOUR; let n = 0;
      const hit = (m: { text: string; cues: string[]; t: number }): boolean => !!o.all || since !== undefined && m.t >= since && !q && !about || (since === undefined || m.t >= since) && (!!q && (m.cues.includes(q.id) || m.text.toLowerCase().includes(called!)) || !!about && m.text.toLowerCase().includes(about));
      if (q || about || since !== undefined || o.all) for (const m of [...(w.store.recall.get(p.id) ?? [])]) if (hit(m)) { w.store.drop('memory', m.id); n++; }
      const lose = (k: Id): void => { if (p.knows[k] !== undefined) { delete p.knows[k]; n++; } if (p.ties?.[k]) delete p.ties[k]; delete p.seen[k]; if (p.met?.[k] !== undefined) delete p.met[k]; const kith = w.store.t.kith.get(p.id); if (kith?.of[k]) { const of = { ...kith.of }; delete of[k]; kith.of = of; w.store.touch('kith', p.id); n++; } if (p.grudges) p.grudges = p.grudges.filter((g) => g.who !== k); };
      if (q && since === undefined) lose(q.id); if (o.all) { for (const k of new Set([...Object.keys(p.knows), ...Object.keys(p.ties ?? {})])) if (k !== p.id) lose(k); p.heard = []; }
      // Whoever was first met in the hours that are gone is a stranger again.
      if (since !== undefined && !q && !about) for (const k of new Set([...Object.entries(w.store.t.kith.get(p.id)?.of ?? {}).filter(([, m]) => m.new && m.first !== undefined && m.first >= since).map(([k]) => k), ...Object.entries(p.met ?? {}).filter(([, t]) => t >= since).map(([k]) => k)])) lose(k);
      if (o.name) { p.nameless = true; n++; } if (p.soul?.mood && (o.all || q)) p.soul.mood = undefined; if (!n) return false; sway(p, 30);
      w.touch(p); told(p, o.name && !q && !o.all ? 'You reach for your own name, and it is not there.' : 'Something is missing in your head, like a tooth that is gone. You cannot say what it was.', 0.7); did('forget', named(p)); return true;
    },
    remember: (x, text, o) => { const p = alive(x); if (typeof p === 'string') return not(p); if (small(w, p)) return not(CHILD); const q = o?.who !== undefined ? person(o.who) : undefined; w.store.put('memory', { id: newId('mm'), person: p.id, when: '', t: w.now - Math.round((o?.days ?? 0) * DAY), text, kind: 'episode', source: 'lived', salience: 0.9, certainty: 0.95, cues: [...(q ? [q.id, (p.knows[q.id] ?? '').toLowerCase()] : []), ...text.toLowerCase().split(/[^\p{L}]+/u).filter((s) => s.length > 4).slice(0, 8)].filter(Boolean) }); sway(p, 30); w.need(p); w.touch(p); did('remember', named(p)); return true; },
    forgotten: (x) => { const q = resident(x); if (small(w, q)) return not(CHILD); let n = 0; for (const p of w.humans()) { if (p.id === q.id || p.visitor) continue; const had = p.knows[q.id] !== undefined || !!p.ties?.[q.id]; delete p.knows[q.id]; if (p.ties) delete p.ties[q.id]; delete p.seen[q.id]; const kith = w.store.t.kith.get(p.id); if (kith?.of[q.id]) { const of = { ...kith.of }; delete of[q.id]; kith.of = of; w.store.touch('kith', p.id); } const name = q.name.toLowerCase(); for (const m of [...(w.store.recall.get(p.id) ?? [])]) if (m.cues.includes(q.id) || m.cues.includes(name)) w.store.drop('memory', m.id); if (had) { n++; sway(p, 2); w.touch(p); } } if (!n) return false; did('forgotten', named(q)); return n; },
    dream: (x, text) => { const p = alive(x); if (typeof p === 'string') return not(p); if (!p.asleep) return not('They are awake.'); w.remember(p, 'I dreamt: ' + text, { salience: 0.8, certainty: 0.6, cues: ['dream'] }); w.tell(p, 'You dreamt: ' + text); w.store.emit({ kind: 'dream.came', filter: 'people', text: p.name + ' had a dream', people: [p.id], pos: w.at(p) }); did('dream', named(p)); return true; },
    luck: (x, v, h) => { const p = alive(x, true); if (typeof p === 'string') return not(p); if (v < 0 && small(w, p)) return h === undefined ? ripe(p, 'luck', [p.id, v]) : not(CHILD); laid(p).luck = v ? { by: prog.id, v, ...until(h) } : undefined; w.touch(p); did('luck', named(p)); return true; },
    tongue: (x, name, k) => { const p = alive(x); if (typeof p === 'string') return not(p); const all = w.store.meta.languages.filter((l) => name === 'all' || l.id === name || l.label.toLowerCase() === name.toLowerCase()); if (!all.length) throw new No('tongue: there is no such tongue. Known are all, ' + w.store.meta.languages.map((l) => l.label).join(', ') + '.'); for (const l of all) if (k >= (p.fluency[l.id] ?? 0) || !small(w, p)) p.fluency[l.id] = k; w.touch(p); told(p, k > 0.5 ? 'Words you never learned make sense to you.' : 'Words you used to know are only sounds to you now.', 0.8); did('tongue', named(p)); return true; },
    kill: (x, how) => { const p = resident(x); if (!p.alive) return not('They are dead.'); if (small(w, p)) return not(CHILD); did('kill', p.being ? w.looks(p) : named(p)); const after = against(p, 1, 'killed %'); die(w, p, how ?? 'no cause that anybody could see'); after(); return true; },
    lifespan: (x, years) => { const p = alive(x); if (typeof p === 'string') return not(p); if (small(w, p) && years < 60) return not(CHILD); p.lifespan = w.age(p) + years; for (const t of [...w.store.t.timer.values()]) if (t.data.person === p.id && ['age', 'old_age', 'body'].includes(t.kind)) w.store.cancel(t.id); schedule(w, p); w.touch(p); did('lifespan', named(p)); return true; },
    guise: (x, o, h) => {
      const p = alive(x); if (typeof p === 'string') return not(p); if (o === null) { if (!SHAPES.unwear?.(w, p)) return false; did('guise', named(p)); return true; } if (small(w, p)) return h === undefined ? ripe(p, 'guise', [p.id, o]) : not(CHILD); if ([...w.store.t.birth.values()].some((b) => b.bearer === p.id)) return not('She carries a child.');
      const kept = TAME.find((k) => k === o.kind), no = SHAPES.wear?.(w, p, kept ? { kind: kept } : { form: form(o) }, prog.id); if (no) return not(no); did('guise', named(p) + ', ' + w.looks(p)); if (h !== undefined) wait(h * HOUR, '#again', { who: p.id, call: 'guise', args: [p.id, null] }); return true;
    },
    spread: (x) => { const q = person(x); if (q.id === me?.id) return false; if (!q.being && !q.visitor && small(w, q)) { wait(w.ripeAt(q, 13) - w.now + SECOND, '#again', { who: q.id, call: 'spread', args: [q.id] }); did('spread', named(q)); return true; } if (!GRANTS.spread) return not('Nothing can be passed on here.'); const no = GRANTS.spread(w, prog, q); if (no) return not(no); did('spread', named(q)); return true; },
    leave: (x) => { const q = person(x); if (!GRANTS.leave?.(w, prog, q)) return false; did('leave', named(q)); return true; }, bearers: () => GRANTS.bearers?.(w, prog) ?? (me ? [me.id] : []),
  };
}
