// Gifts act through the ordinary wind, heat, joints and sound. None of them knows what it is for.
import { DAY, HOUR, MINUTE, SECOND, type Id, type Vec3 } from '../shared/units.ts';
import type { Step } from '../shared/mind.ts';
import type { Form, GiftFamily, Person, Thing } from './state.ts';
import type { World } from './world.ts';
import { cellId, conduct, harm, impact } from './life.ts';
import type { Habit } from './habit.ts';
import { ignite, reachable, thingOf } from './verbs.ts';
import { FUEL, extents } from './catalog.ts';
import { practise, practised } from './matter.ts';
import { stir } from './soul.ts';
import { tieOf } from './ties.ts';
import type { Turn } from './gifted.ts';
import { bearingOf, chance, clamp, dist2, forward, fromBearing, pointOf } from './util.ts';

export type Gift = Person['gifts'][number];
/** What people make of it, and what being shown it comes to. Filled in by gifted.ts, which knows about habit and fights. */
export const AMONG: { seen?: (w: World, u: Turn, said: string) => void; receive?: (w: World, p: Person, q: Person, skill: string) => { ok: boolean; said: string } | undefined } = {};
/** Air held low and steady behind whatever carries somebody. It lasts longer than a gust. */
const tails = new WeakMap<Person, { until: number; f: number }>();
/** What it adds to the strokes of a paddle, in newtons. */
export const tail = (w: World, p: Person): number => { const t = tails.get(p); return t && t.until > w.now ? t.f : 0; };
export const RANK = { bronze: 0, silver: 1, gold: 2, legendary: 3 } as const;
/** What a practised hand at each of them is called. It is learned, shown and lost like any other skill. */
export const CRAFT: Record<GiftFamily, string> = { air: 'moving the air', heat: 'moving warmth', bond: 'drawing things together', echo: 'giving back sounds' };
/** Words that give a gift a shape, from forms.ts. Every number multiplies what the gift would do without them. */
export interface Shaped { id: Id; shape: NonNullable<Form['shape']>; reach: number; radius: number; power: number; ms: number; slip: number }
export const SHAPED: { by?: (w: World, p: Person, g: Gift, label: string | undefined) => Shaped | undefined; after?: (w: World, p: Person, g: Gift, by: Shaped, slip: boolean) => void } = {};
const REST = [10 * MINUTE, HOUR, 6 * HOUR, 2 * DAY], COST = [2, 6, 14, 30];
/** How easily it goes wrong in hands that never tried, by rank. The strong ones are the wild ones. */
const WILD = [0.09, 0.13, 0.2, 0.28];
const AIR = { reach: [1.6, 6, 22, 80], radius: [0.8, 2, 7, 30], push: [14, 40, 130, 320], ms: [2 * SECOND, 20 * SECOND, MINUTE, 5 * MINUTE] };
const HEAT = { reach: [1.2, 3, 7, 16], radius: [0.5, 1.5, 4, 11], warm: [6, 16, 34, 48], ms: [5 * MINUTE, 20 * MINUTE, HOUR, 3 * HOUR] };
const BOND = { reach: [1.5, 2.5, 6, 14], factor: [1, 1.7, 2.2, 4], ms: [0, HOUR, 2 * HOUR, 6 * HOUR] };
/** How far somebody dear can be felt, and how old a sound may be that still hangs in a place, in years. */
export const FELT = [60, 300, 3000, Infinity]; const HEARD = [2, 8, 30, Infinity];
export const reachOf = (g: Gift): number => ({ air: AIR, heat: HEAT, bond: BOND, echo: { reach: [3, 3, 3, 3] } })[g.family].reach[RANK[g.tier]]!;

/** The chance that it does something else than what was meant: little practice, much strength, tiredness and a racing heart. */
export const lapse = (p: Person, g: Gift, power: number): number => clamp(WILD[RANK[g.tier]]! * (1 - 0.88 * practised(p, CRAFT[g.family])) * (0.5 + power) * (1 + 1.5 * clamp((30 - p.body.energy) / 30, 0, 1) + p.body.stress / 70), 0.004, 0.6);

export function cast(w: World, p: Person, s: Step, target: Vec3 | undefined, targetId: Id | undefined, /** It broke loose by itself, from a gift its bearer may not even know of. */ loose?: Gift): string {
  // The strongest gift that has recovered answers first.
  const cold = s.manner === 'cold', family = (cold ? 'heat' : s.manner!) as GiftFamily, g = loose ?? p.gifts.find((x) => x.family === family && x.knownT !== undefined && x.readyT <= w.now && x.stage === (s as Habit).stage) ?? p.gifts.filter((x) => x.family === family && (p.visitor || x.knownT !== undefined)).sort((a, b) => Number(a.readyT > w.now) - Number(b.readyT > w.now) || RANK[b.tier] - RANK[a.tier])[0]; if (!g) return 'Nothing in you answers.';
  const r = RANK[g.tier], at = w.at(p), span = target ? dist2(at, target) : 0, own = !p.visitor, skill = own ? practised(p, CRAFT[family]) : 1, form = loose || g.readyT > w.now && own ? undefined : SHAPED.by?.(w, p, g, s.label), F = form ?? { reach: 1, radius: 1, power: 1, ms: 1, slip: 1 }, meant = clamp((s.amount ?? (family === 'heat' && w.person(targetId) ? 0.28 : 0.5)) * F.power, 0.05, 1);
  // Sometimes it does something else. Most of that is harmless and embarrassing, and some of it is neither.
  const slip = own && chance(p.id, w.now, 'slip', g.stage) < (loose ? 0.5 : lapse(p, g, meant) * F.slip), power = slip ? clamp(meant * (form ? 2.4 : 1.9), 0.12, 1) : meant, swing = slip ? (chance(p.id, w.now, 'swing') < 0.5 ? -1 : 1) * (0.7 + 1.7 * chance(p.id, w.now, 'far')) : 0;
  const aim: [number, number] = s.bearing !== undefined ? fromBearing(s.bearing) : target && span > 0.05 ? [(target[0] - at[0]) / span, (target[2] - at[2]) / span] : forward(p.yaw), dir: [number, number] = [aim[0] * Math.cos(swing) - aim[1] * Math.sin(swing), aim[0] * Math.sin(swing) + aim[1] * Math.cos(swing)];
  /** Nobody under thirteen is hurt by it, whoever it comes from. */
  const spared = (q: Person): boolean => !q.being && !q.visitor && q.id !== p.id && w.age(q) < 13;
  const turn: Turn = { p, g, cold, slip, loose: !!loose, eyes: [], hurt: [], helped: [], at };
  /** Only what really happens costs strength and has to recover. A practised hand spends less. */
  const pay = (): void => {
    g.readyT = w.now + REST[r]! * (0.4 + 0.6 * power) * (1.2 - 0.5 * skill); p.body.energy = clamp(p.body.energy - COST[r]! * (0.4 + power) * (1.25 - 0.5 * skill), 0, 100);
    if (own) {
      // What lies unused for years grows strange to the hand again.
      const idle = g.usedT === undefined ? 0 : (w.now - g.usedT) / w.year; if (idle > 1) p.skills[CRAFT[family]] = (p.skills[CRAFT[family]] ?? 0) * 0.9 ** Math.min(20, idle - 1); if (!loose) practise(w, p, CRAFT[family], 0.5 + 0.25 * r); g.usedT = w.now; g.uses = (g.uses ?? 0) + 1;
    } w.touch(p);
  };
  const what = targetId && targetId !== p.id ? w.thing(targetId)?.name ?? w.person(targetId)?.name ?? w.store.t.structure.get(targetId)?.name : undefined;
  /** Inward is what only whoever does it can feel. Others see somebody standing still. */
  const show = (pos: Vec3, radius: number, ms: number, inward = false): number => {
    pay(); turn.inward = inward; w.effect({ kind: 'gift', family, tier: g.tier, pos: at, target: pos, radius, durationMs: ms, ...(cold ? { cold } : {}), ...(slip ? { slip } : {}), ...(form ? { form: form.shape } : {}) }); if (form) SHAPED.after?.(w, p, g, form, slip);
    const does = { air: slip ? 'The air breaks loose and goes where it wants.' : 'The air moves.', heat: cold ? 'It grows cold.' : slip || w.person(targetId)?.id !== p.id && !!w.person(targetId) && !spared(w.person(targetId)!) && HEAT.warm[r]! * power * 1.7 > 24 ? 'It grows hot, far too hot.' : 'It grows warm.', bond: slip ? 'Something creaks as if it were about to split.' : 'Something tightens with a low creak.', echo: 'A sound gathers.' }[family];
    // The small ones are everyday doings and are counted in time. The strong ones, and those that went wrong, stay in the record.
    return w.happen({ kind: r < 2 && !slip ? 'gift.used.slight' : 'gift.used', filter: 'people', text: loose ? 'A ' + g.tier + ' gift of ' + family + ' broke loose around ' + p.name : p.name + ' used a ' + g.tier + ' gift of ' + family + (cold ? ', drawing warmth away' : '') + (what ? (cold ? ' from ' : ' on ') + what : '') + (slip ? '. It went wrong' : ''), people: [p.id, ...(targetId && targetId !== p.id && w.person(targetId) ? [targetId] : [])], pos: at, things: targetId && w.thing(targetId) ? [targetId] : [] }, { sight: [14, 30, 60, 120][r]!, tell: (q, s_) => { if (!s_ || q.asleep || q.id === p.id) return null; turn.eyes.push(q); if (inward && !loose) return w.nameFor(q, p).replace(/^./, (x) => x.toUpperCase()) + ' stands quite still with a hand held out, as if listening.'; return (loose ? 'Something stirs around ' + w.nameFor(q, p) + ', though nobody has touched anything. ' : w.nameFor(q, p).replace(/^./, (x) => x.toUpperCase()) + ' holds out a hand' + (what && targetId ? ' towards ' + (targetId === q.id ? 'you' : w.person(targetId) ? w.nameFor(q, w.person(targetId)!) : what) : '') + '. ') + does; }, salience: r > 2 ? 0.8 : 0.2, cues: ['gift', family] });
  };
  /** What came of it, told once to whoever did it and once to those who watched. */
  const end = (said: string): string => { if (own && g.usedT === w.now) { g.last = said; AMONG.seen?.(w, turn, said); } return said; };
  const burnt = (q: Person, region: 'torso' | 'right hand', severity: number, cause: string, seq: number): void => {
    // What is done to somebody on purpose is an attack, with or without a hand laid on them. Whoever slept through the beginning sees who stands there when they wake.
    const slept = q.asleep, meant_ = q.id !== p.id && !slip && !loose, did = cause === 'burns' ? 'burned' : cause === 'cold' ? 'froze' : 'hurt'; if (meant_) conduct.scathed?.(w, p, q, severity, did + ' %');
    harm(w, q, region, severity, cause, seq); turn.hurt.push(q); if (!meant_ || !q.alive) return; const name = w.canSee(q, at, 45) ? w.nameFor(q, p) : undefined;
    if (slept && name && !q.asleep) w.tell(q, name.replace(/^./, (x) => x.toUpperCase()) + ' stands with a hand held out towards you.'); if (name && !q.visitor) stir(w, q, -(0.4 + 0.5 * severity), name + ' ' + did + ' you', { who: p.id, how: 'harm' });
  };

  if (family === 'air') {
    const long = AIR.reach[r]! * F.reach, lasts = Math.round(AIR.ms[r]! * F.ms), far = Math.min(long, target && !slip ? span : long), pos: Vec3 = [at[0] + dir[0] * far * 0.6, at[1] + 1, at[2] + dir[1] * far * 0.6], radius = (AIR.radius[r]! + far * 0.4) * F.radius, f = AIR.push[r]! * power, seq = show(pos, radius, lasts);
    w.physics.gusts = w.physics.gusts.filter((x) => x.untilT > w.now); w.physics.gusts.push({ pos, radius, force: [dir[0] * f, 0, dir[1] * f], untilT: w.now + lasts });
    // Only what a wind like this could stir is woken. Walls and roofs keep it out.
    let stirred = 0, dried = 0; for (const t of [...w.around(pos, radius)]) { if (t.inside || stirred > 140 || !w.space.sees(at, t.pos, 90)) continue; const e = extents(t.shape); if (t.wet > 0) { if (t.wet > 0.3) dried++; t.wet = clamp(t.wet - 0.12 * power * (r + 1), 0, 1); w.touchThing(t); } if (!t.fixed && f * (e[0] * e[1] + e[1] * e[2]) > 0.3 * t.mass) { w.physics.wake(t.id); stirred++; } }
    for (const c of [...w.store.t.cell.values()]) if (c.fire > 0 && Math.hypot(c.x - pos[0], c.z - pos[2]) < radius + 2) { c.fire = clamp(c.fire + 0.15 * power * (r + 1), 0, 1); w.store.touch('cell', c.id); if (r > 0) ignite(w, c.x + dir[0] * 4, c.z + dir[1] * 4, 0.12, p.id, seq); }
    // A draught makes a fire in a hearth burn bright and fast. Too much of it carries the embers out.
    const fire = [...w.around(pos, Math.min(radius, 4))].find((t) => (t.model === 'hearth' || t.model === 'oven') && (t.state?.burning ?? 0) > 0); if (fire) { w.effect({ kind: 'sparks', pos: [fire.pos[0], fire.pos[1] + 0.4, fire.pos[2]] }); if (r > 0 && slip) ignite(w, fire.pos[0] + dir[0] * 3, fire.pos[2] + dir[1] * 3, 0.1 * r, p.id, seq); }
    let felled = 0; for (const q of w.living()) {
      const b = w.at(q); if (q.id === p.id || spared(q) || dist2(b, pos) > radius || !w.space.sees(at, b, 90)) continue; const shove = (f / 60) * (55 / (30 + 45 * w.height(q))); if (shove <= 0.5) continue; w.tell(q, 'A hard gust strikes you.');
      if (shove > 1.1 && !q.visitor && !q.carriedBy && !q.riding) { felled++; w.halt(q, 'stagger'); q.seat = undefined; const end = w.space.straight(b, dir, Math.min(4, shove * 0.9), true), y = Math.max(w.space.ground(end.x, end.z), w.space.surface(end.x, end.z) - 0.4), drop = b[1] - y; q.pos = [end.x, y, end.z]; if (w.swimming(q)) { q.posture = 'swim'; q.anim = 'float'; } w.onMotion({ actor: q.id, anim: 'stagger', points: [{ t: w.now, pos: b, yaw: q.yaw }, { t: w.now + 700, pos: q.pos, yaw: q.yaw }] }); w.touch(q); turn.hurt.push(q); if (shove > 1.4) impact(w, q, 60 * shove + (w.swimming(q) ? 0 : Math.max(0, drop) * 500) + (end.stopped === 'blocked' ? 90 : 0), 'torso', 'a fall in a gust', seq); }
      w.interrupt(q, 'always');
    }
    const raft = p.riding && w.thing(p.riding); if (raft && !slip) tails.set(p, { until: w.now + 6 * AIR.ms[r]!, f: 5 * f }); if (raft && !slip) return end('The wind you call leans on the raft and carries it along.');
    return end(felled ? 'The air throws somebody off their feet.' : slip ? 'The air breaks loose from you and goes where it wants.' : fire ? 'The fire draws breath and burns bright.' : dried ? 'The air goes through it and takes the wet along.' : stirred ? 'What lies about there lifts and rolls away.' : r === 0 ? 'A breath of air goes where you lean.' : 'The air goes where you lean.');
  }

  if (family === 'heat') {
    const reach = HEAT.reach[r]! * Math.max(form ? 0.5 : 1, F.reach), lasts = Math.round(HEAT.ms[r]! * F.ms); if (target && span > reach + 1) return 'It is beyond your reach.'; const pos: Vec3 = target ?? [at[0] + dir[0] * Math.min(1, reach), at[1], at[2] + dir[1] * Math.min(1, reach)], sign = cold ? -1 : 1, warm = HEAT.warm[r]! * power * sign, radius = HEAT.radius[r]! * F.radius, seq = show(pos, radius, lasts), n = Math.ceil(radius / 4);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const x = pos[0] + i * 4, z = pos[2] + j * 4; if (Math.hypot(x - pos[0], z - pos[2]) > Math.max(radius, 2)) continue; const id = cellId(x, z), c = w.store.t.cell.get(id) ?? w.store.put('cell', { id, x: Math.floor(x / 4) * 4 + 2, z: Math.floor(z / 4) * 4 + 2, heat: 0, fuel: 0.3, fire: 0 }), blaze = c.fire > 0.1;
      c.heat = clamp(c.heat + warm * (r < 1 ? 0.25 : 1), -40, 90); c.by = p.id; c.event = seq; if (cold) { c.fire = Math.max(0, c.fire - 0.3 * power * (r + 1)); if (blaze) turn.saved = true; } w.store.touch('cell', id); w.store.after(lasts, 'cool', { cell: id });
    }
    const target_ = w.thing(targetId), warmed = new Set<Thing>([...(target_ ? [target_] : []), ...w.around(pos, radius + 0.3)]); let said = turn.saved ? 'The fire sinks as the warmth goes out of it.' : '';
    for (const t of warmed) {
      const straight = t === target_; if (!straight && t.inside && !reachable(w, t)) continue; t.wet = clamp(t.wet - (straight ? 0.4 * power * (r + 1) * sign : 0.012 * warm * (r + 1)), 0, 1);
      if (cold && t.state && ((t.state.burning ?? 0) > 0 || (t.state.lit ?? 0) > 0) && !t.device && warm < -2) { t.state = { ...t.state, burning: 0, lit: 0 }; if (straight) said = 'The flame shrinks and is gone.'; }
      // What is kept cool keeps longer. It never turns fresh again.
      if (cold && straight && t.model === 'food' && t.spoilT && t.spoilT > w.now) { t.spoilT = Math.min(t.spoilT + 10 * HOUR * power * (r + 1), w.now + (1.5 + r) * DAY); said = 'It is as cold as a cellar now, and will keep.'; }
      // A small careful warmth is enough for a wick or a laid hearth.
      if (straight && !cold && (t.model === 'hearth' || t.model === 'oven') && !((t.state?.burning ?? 0) > 0) && warm > 1.4) {
        const wood = [...w.held(p), ...w.around(t.pos, 3)].find((x) => x.model === 'firewood' && x.wet < 0.5);
        if ((t.fuel ?? 0) > 0.2 || wood) { if (!((t.fuel ?? 0) > 0.2) && wood) { t.fuel = wood.fuel ?? 6; w.destroy(wood, 'burned'); } t.state = { ...t.state, burning: 1 }; said = 'The wood takes light.'; }
        // Stones can be held hot for as long as the gift lasts, and not a moment longer.
        else if (r > 0) { t.fuel = 1.6 * (HEAT.ms[r]! / HOUR) * (0.7 + power + skill); t.state = { ...t.state, burning: 1 }; said = 'The stones glow without any wood.'; } else said = 'The stones grow warm, but there is no wood to catch.';
      }
      else if (straight && !cold && t.model === 'lantern' && (t.fuel ?? 0) > 0 && !(t.state?.lit)) { t.state = { ...t.state, lit: 1 }; said = 'The wick takes light.'; }
      else if (straight && !cold && warm > 7 && t.material === 'clay' && t.holds !== undefined && t.wet < 0.2) { t.material = 'fired_clay'; t.name = t.name.replace('a raw clay vessel', 'a clay jar').replace('raw ', ''); said = 'The clay hardens under your hands.'; }
      // Heat without an aim sets light only to what is right beside it.
      else if (warm > 28 && (straight || dist2(w.posOfThing(t), pos) < 1.5) && t.wet < 0.15 && FUEL[t.material] && !['hearth', 'oven', 'lantern'].includes(t.model)) { const b = w.posOfThing(t); ignite(w, b[0], b[2], 0.25 * power, p.id, seq); }
      // Too much of it scorches whatever it was meant for.
      if (straight && slip && !cold && r > 0 && FUEL[t.material] && !t.fixed && !['hearth', 'oven', 'lantern'].includes(t.model)) { t.wear = clamp(t.wear + 0.08 * (r + 1), 0, 0.95); said = 'It smokes and turns black at the edge.'; }
      if (straight && !said && !cold && t.wet < 0.05) said = 'It is dry and warm to the touch.'; w.touchThing(t);
    }
    for (const q of w.living()) {
      if (q.being || q.id === p.id && targetId !== p.id || dist2(w.at(q), pos) > radius + 0.4) continue; const felt = spared(q) ? clamp(warm, -6, 12) : warm, hit = targetId === q.id && !spared(q) ? felt * (r === 0 ? 1 : 1.7) : felt, chilled = q.body.warmth < 42; q.body.warmth = clamp(q.body.warmth + felt * 0.9, 0, 100); w.touch(q);
      if (hit > 24) burnt(q, 'torso', clamp((hit - 20) / 60, 0.05, 0.9), 'burns', seq); else if (hit < -26) burnt(q, 'torso', clamp((-hit - 22) / 80, 0.05, 0.7), 'cold', seq);
      else if (q.id === targetId && !slip) {
        // A gentle cold takes the fire out of a wound, and a gentle warmth goes into cold limbs. Neither closes anything at once.
        const sore = cold ? [...q.body.impairments].filter((i) => i.severity > Math.max(0.03, i.lasting) && i.cause !== 'cold').sort((a, b) => b.severity - a.severity)[0] : undefined;
        if (sore) { sore.severity = Math.max(sore.lasting, sore.severity - 0.025 * (r + 1) * (0.6 + skill)); q.body.stress = clamp(q.body.stress - 6, 0, 100); said = q.id === p.id ? 'The pain sinks away under the cold.' : 'The swelling goes down under your hand.'; if (q.id !== p.id) turn.helped.push(q); }
        else if (!cold && chilled) { said = q.id === p.id ? 'Warmth creeps back into your limbs.' : 'The shivering stops under your hand.'; if (q.id !== p.id) turn.helped.push(q); }
      }
      if (q.id === p.id) continue;
      w.tell(q, warm > 0 ? hit > 24 ? 'Burning heat washes over you.' : 'Warmth washes over you.' : turn.helped.includes(q) ? 'A coolness lies on the pain and eases it.' : 'Cold sinks into you.'); if (Math.abs(hit) > 12) w.interrupt(q, 'always');
    }
    // It goes through one's own hands first.
    if (slip && p.alive) { const young = w.age(p) < 13; burnt(p, 'right hand', young ? 0.05 : clamp(0.05 + 0.07 * r * power, 0.05, 0.3), cold ? 'cold' : 'burns', seq); if (cold) p.body.warmth = clamp(p.body.warmth - (young ? 5 : 8 + 6 * r), 5, 100); return end(cold ? 'The cold runs back up your own arm.' : said && said !== 'It is dry and warm to the touch.' ? said + ' It burns your own hand.' : 'It comes too hot and burns your own hand.'); }
    return end(said || (cold ? 'Warmth leaves it.' : 'Warmth gathers there.'));
  }

  if (family === 'bond') {
    const q = w.person(targetId), t = thingOf(w, p, s.target);
    if (q && q.id !== p.id && q.alive && dist2(at, w.at(q)) <= BOND.reach[r]!) {
      const cut = [...q.body.impairments].filter((i) => i.severity > Math.max(0.05, i.lasting) && i.cause !== 'burns' && i.cause !== 'cold').sort((a, b) => b.severity - a.severity)[0];
      if (cut) { const seq = show(w.at(q), 0.7, 8 * SECOND, r === 0); if (slip && !spared(q)) { burnt(q, 'torso', 0.05 + 0.03 * r, 'a grip that nobody could see', seq); return end('It grips too hard, and they cry out.'); } if (r === 0) return end('You feel where it is parted, and how far.'); cut.severity = Math.max(cut.lasting, cut.severity - 0.03 * (r + 1) * (0.6 + skill)); turn.helped.push(q); w.touch(q); w.tell(q, 'The edges of the wound are drawn together, and it hurts less.'); return end('The edges of the wound hold together under your hands.'); }
    }
    // Without anything at hand, or with somebody in mind, it goes out along what ties one person to another.
    if (!t) return dear(w, p, g, slip, q, show, end);
    if (dist2(at, w.posOfThing(t)) > BOND.reach[r]!) return 'There is nothing within reach to hold together.';
    const parts = r >= 2 ? new Set(w.assembly(t.id).map((x) => x.id)) : new Set([t.id]), links = [...w.store.t.link.values()].filter((l) => l.kind !== 'wire' && (parts.has(l.a) || !!l.b && parts.has(l.b)));
    if (!links.length) {
      if (t.wear < 0.08 && !loose) return 'It is one piece, and whole.'; show(w.posOfThing(t), 0.6, 6 * SECOND, r === 0 && !slip); if (slip) { t.wear = clamp(t.wear + 0.05 * (r + 1), 0, 0.95); w.touchThing(t); return end('It tightens too far, and a crack runs through it.'); }
      if (r === 0) return end(t.wear > 0.4 ? 'You feel a crack in it that nobody can see yet.' : 'You feel where it has been used, and that it holds.'); t.wear = Math.max(0.05, t.wear - 0.05 * (r + 1) * (0.5 + power * 0.5 + skill)); w.touchThing(t); return end('The crack draws together under your fingers.');
    }
    const worst = links.reduce((a, b) => (a.strain * (1 + a.wear) + a.wear * 0.3 > b.strain * (1 + b.wear) + b.wear * 0.3 ? a : b)), feel = worst.strain > 0.7 ? 'One joint is close to giving way.' : worst.strain > 0.35 || worst.wear > 0.4 ? 'One joint carries more than the rest.' : 'Every joint sits easily.';
    if (slip && r > 0) { show(t.pos, 1 + r, 6 * SECOND); worst.wear = clamp(worst.wear + 0.12 * (r + 1), 0, 1); worst.strain = clamp(worst.strain + 0.1 * r, 0, 1); w.store.touch('link', worst.id); w.physics.wake(t.id); w.effect({ kind: 'sound', sound: 'creak', pos: t.pos, loudness: 0.5 }); return end('It draws too tight, and something in the joint tears.'); }
    if (r === 0) { show(t.pos, 0.6, 4 * SECOND, true); return end(feel); }
    const factor = Math.max(1, BOND.factor[r]! * (0.6 + 0.4 * power)), until = w.now + BOND.ms[r]! * (0.7 + 0.6 * skill); for (const l of links) { if (l.boost && l.boost.untilT > w.now && l.boost.factor > factor) continue; l.boost = { factor, untilT: until }; if (r === 3) l.wear = 0; w.store.touch('link', l.id); }
    w.store.after(until - w.now + 1, 'bond_ends', { thing: t.id }); show(t.pos, 1 + r, until - w.now); return end('It draws tight under your hands. ' + feel);
  }

  const past = p.heard.filter((h) => h.surface), t = thingOf(w, p, s.target), house = w.store.t.structure.get(targetId ?? ''), kept = t?.special?.kind === 'echo' && dist2(at, w.posOfThing(t)) < 3 ? (t.special.data.sounds as { surface: string; lang: string }[]) : undefined;
  // Walls and stones have heard a great deal. What comes out of them was truly said there once.
  if (house && !slip || !past.length && !kept && !t) return murmur(w, p, g, show, end);
  if (kept && r < 2) { const h = kept[0]!; pay(); w.speak(p, h.surface, h.lang, 'normal', undefined, w.language.duration(h.surface), undefined, 'an echo from ' + t!.name); return end('It gives back what it kept.'); }
  if (!past.length && !kept) return 'Nothing you have heard comes back.'; if (r === 2 && t && !kept && t.special) return 'It will not take the sound.'; if (r === 2 && t && !kept && dist2(at, w.posOfThing(t)) > 3) return 'It is too far away to take the sound.'; const seq = show(at, [3, 8, 14, 30][r]!, 5 * SECOND);
  if (r === 2 && t && !kept && !slip) { t.special = { kind: 'echo', data: { sounds: past.slice(-3).map(({ surface, lang }) => ({ surface, lang })) } }; w.touchThing(t); return end('The sound settles into it.'); }
  // Given with full strength the sound carries as far as a shout. A slip gives away something else than was meant, whoever it was said to.
  const wrong = slip ? past[Math.floor(chance(p.id, w.now, 'wrong') * past.length)]! : undefined, back = wrong ? [wrong] : kept ?? past.slice(r === 3 ? -6 : -1), loud = r === 3 || r > 0 && power > 0.8 ? 'shout' : 'normal'; let delay = 0;
  for (const h of back) { const words = r === 0 ? h.surface.split(' ').slice(0, 4).join(' ') : h.surface; w.store.after(delay, 'echo', { person: p.id, surface: words, lang: h.lang, loud, parent: seq }); delay += w.language.duration(words) + 600; }
  return end(wrong ? 'Something comes back that you never meant to let out.' : 'The sound returns exactly as it was.');
}

type Show = (pos: Vec3, radius: number, ms: number, inward?: boolean) => number; type End = (said: string) => string;
/** Which way and roughly how far, as one feels it and not as one would measure it. */
export const drift = (from: Vec3, to: Vec3): string => { const d = dist2(from, to); return d < 25 ? 'close by' : (d < 90 ? 'not far, ' : d < 400 ? 'some way off, ' : 'very far away, ') + 'to the ' + pointOf(bearingOf(to[0] - from[0], to[2] - from[2])); };
/** People this person is truly close to, nearest to the heart first. */
export const hearts = (w: World, p: Person): Person[] => w.humans().filter((q) => q.id !== p.id && tieOf(p, q).closeness >= 0.55 && tieOf(p, q).warmth > 0.15).sort((a, b) => tieOf(p, b).closeness + tieOf(p, b).warmth - tieOf(p, a).closeness - tieOf(p, a).warmth);
/** Whom one is close to can be felt from afar: that they are there, which way, and whether something is wrong. Nothing more. */
function dear(w: World, p: Person, g: Gift, slip: boolean, meant: Person | undefined, show: Show, end: End): string {
  const at = w.at(p), r = RANK[g.tier], away = (q: Person): boolean => !w.canSee(p, w.at(q), 30) && dist2(at, w.at(q)) <= FELT[r]!, ill = (q: Person): boolean => q.posture === 'collapsed' || q.body.vitality < 45, all = hearts(w, p).filter(away), q = (meant && all.includes(meant) ? meant : undefined) ?? all.find(ill) ?? all[Math.floor(chance(p.id, w.now, 'whom') * Math.min(4, all.length))];
  if (!q) return hearts(w, p).length ? 'You feel nobody whom you do not see anyway.' : 'There is nobody you are close enough to.'; show(at, 1.2, 6 * SECOND, true); if (slip) return end('It slips away before you can tell who it is.'); const name = w.nameFor(p, q), where = drift(at, w.at(q)), how = ill(q) ? 'It is thin and slack, as if something were wrong.' : q.asleep ? 'It is slow and even.' : w.swimming(q) || q.riding ? 'It sways, as over water.' : 'It is steady.';
  // An even pull from somebody a street away is soon nothing to remember.
  const was = p.seen['=' + q.id]; p.seen['=' + q.id] = w.now; if (was === undefined || ill(q) || dist2(at, w.at(q)) > 400 && w.now - was > 3 * DAY) w.remember(p, 'Without seeing ' + name + ' I felt where they were, ' + where + '. ' + how, { salience: ill(q) ? 0.75 : 0.4, cues: ['gift', 'bond', name] }); if (ill(q)) { stir(w, p, -0.2, 'you felt that something was wrong with ' + name, { who: q.id }); if (p.routine) (p.routine.last ??= {})['?drawn ' + q.id] = w.now; }
  return end('You feel ' + name + ', ' + where + '. ' + how);
}

interface Old { t: number; x: number; z: number; surface: string; lang: string; person: Id }
const said = new WeakMap<World, { t: number; list: Old[] }>();
/** Everything that was said aloud and can still hang in a place, looked through once a day. */
function sayings(w: World): Old[] {
  let c = said.get(w); if (!c || w.now < c.t || w.now - c.t > DAY) { const list = (w.store.db.prepare('SELECT t, v FROM speech ORDER BY t DESC LIMIT 9000').all() as { t: number; v: string }[]).flatMap((x) => { const v = JSON.parse(x.v) as { surface: string; lang: string; person: Id; pos: Vec3; echo?: true }; return v.surface && !v.echo && v.lang !== 'visitor' && !w.person(v.person)?.visitor && v.pos ? [{ t: x.t, x: v.pos[0], z: v.pos[2], surface: v.surface, lang: v.lang, person: v.person }] : []; }), once = new Set<string>(), all = list.filter((x) => { const k = x.surface + Math.round(x.x / 8) + Math.round(x.z / 8); return !once.has(k) && !!once.add(k); }); said.set(w, (c = { t: w.now, list: all })); } return c.list;
}
/** Words that were truly spoken on this spot long ago. */
export const lingering = (w: World, pos: Vec3, tier: Gift['tier']): Old[] => sayings(w).filter((o) => w.now - o.t > 1.5 * DAY && w.now - o.t < HEARD[RANK[tier]]! * w.year && Math.hypot(o.x - pos[0], o.z - pos[2]) < 6);
function murmur(w: World, p: Person, g: Gift, show: Show, end: End): string {
  const at = w.at(p), all = lingering(w, at, g.tier); if (!all.length) return 'It is quiet here, and always was.'; const close = new Set([...hearts(w, p).map((q) => q.id), ...p.parents, ...p.partners]), o = all.filter((x) => close.has(x.person) && !w.person(x.person)?.alive)[0] ?? all[Math.floor(chance(p.id, w.now, 'which') * all.length)]!, r = RANK[g.tier], seq = show(at, 2, 6 * SECOND, r < 2);
  const who = w.store.t.person.get(o.person), own = o.person === p.id, name = own ? 'your own voice' : who && (p.knows[who.id] ?? (close.has(who.id) ? w.nameFor(p, who) : undefined)), sense = w.language.understand(o.lang, o.surface, w.ear(p, o.lang)) ?? o.surface, dead = !!who && !who.alive && close.has(who.id), when = w.when(o.t);
  w.remember(p, 'Out of the quiet of this place I heard ' + (own ? 'my own voice' : name ?? 'a voice I did not know') + ' again, from ' + when + ': "' + sense + '"', { salience: dead ? 0.85 : 0.5, certainty: 0.8, cues: ['gift', 'echo', name ?? ''] }); if (dead) stir(w, p, 0.3, 'you heard the voice of ' + name + ' again', { who: o.person });
  if (r > 1) w.store.after(400, 'echo', { person: p.id, surface: o.surface, lang: o.lang, loud: 'normal', parent: seq });
  return end('Thin, as if through a wall, ' + (name ?? 'a voice you do not know') + ' says: "' + sense + '"');
}
