// Illness in bodies: how it begins, passes from one to another, runs its course and shows. What people make of it is in nursing.ts.
import { DAY, MINUTE, type Id } from '../shared/units.ts';
import type { Illness, Person, Structure, Thing } from './state.ts';
import type { World } from './world.ts';
import { blessed } from './divine-switch.ts';
import { consume, practise, practised } from './matter.ts';
import { chance, clamp, dist2 } from './util.ts';

/** Set to false to switch it off: nobody falls ill then and no well goes bad. Whoever is ill already still gets over it. */
export const ILLNESS = { on: true };
export type Ailment = Illness['kind'];
/** days and peak: the shortest and longest, the lightest and heaviest course. drain: strength lost an hour at its height. thirst: water lost besides. catching: chance an hour close to somebody at the height of it. immune: years it does not come back. */
interface Course { name: string; days: [number, number]; peak: [number, number]; drain: number; thirst: number; catching: number; immune: number; herb: number; cloth: number }
export const AILMENTS: Record<Ailment, Course> = {
  cold: { name: 'a cold', days: [1.2, 2.6], peak: [0.2, 0.45], drain: 0.35, thirst: 0.2, catching: 0.034, immune: 5, herb: 0.5, cloth: 0.15 },
  fever: { name: 'a fever', days: [1.5, 3], peak: [0.45, 0.9], drain: 1.15, thirst: 1.2, catching: 0.024, immune: 12, herb: 0.5, cloth: 0.4 },
  spots: { name: 'the spotted fever', days: [2, 3.4], peak: [0.5, 1], drain: 2.2, thirst: 1.4, catching: 0.04, immune: 200, herb: 0.12, cloth: 0.35 },
  flux: { name: 'a sickness of the belly', days: [0.9, 2], peak: [0.4, 0.8], drain: 1, thirst: 2.4, catching: 0.005, immune: 0.5, herb: 0.4, cloth: 0.1 },
  lungs: { name: 'a fever of the lungs', days: [2.4, 4], peak: [0.7, 1], drain: 2.1, thirst: 1, catching: 0.002, immune: 0.5, herb: 0.45, cloth: 0.2 },
  festering: { name: 'a festering wound', days: [2, 3.6], peak: [0.5, 0.9], drain: 1.15, thirst: 0.6, catching: 0, immune: 0, herb: 0.8, cloth: 0.35 },
  exhaustion: { name: 'exhaustion', days: [0.8, 1.6], peak: [0.35, 0.55], drain: 0.1, thirst: 0, catching: 0, immune: 1, herb: 0.15, cloth: 0.1 },
  wasting: { name: 'a wasting illness', days: [12, 26], peak: [0.55, 0.95], drain: 0.42, thirst: 0, catching: 0, immune: 200, herb: 0.1, cloth: 0.05 },
};
/** People's part in it, filled in by nursing.ts. */
export const bedside: { fell?: (w: World, p: Person, i: Illness) => void; rose?: (w: World, p: Person, i: Illness) => void } = {};

/** The one that shows most. */
export const worst = (p: Person): Illness | undefined => { let out: Illness | undefined; for (const i of p.body.ill ?? []) if (!out || i.v > out.v) out = i; return out; };
export const sickness = (p: Person): number => worst(p)?.v ?? 0;
const lying = (p: Person): boolean => p.asleep || p.posture === 'lie' || p.posture === 'collapsed' || ['rest', 'sleep', 'lie_down'].includes(p.act?.step.verb ?? '');
/** The old, the very small, the hungry, the cold and the weary bear less. Some are simply made of stronger stuff. */
export function frailty(w: World, p: Person): number {
  const a = w.age(p), b = p.body; return (0.75 + 0.5 * chance(w.seed, p.id, 'frame')) * (a < 1 ? 1.5 : a < 5 ? 1.3 : a > 55 ? 1 + (a - 55) * 0.025 : 1) * (b.food < 25 ? 1.35 : 1) * (b.warmth < 35 ? 1.35 : 1) * (b.energy < 12 ? 1.15 : 1);
}
export function fallIll(w: World, p: Person, kind: Ailment, o: { from?: Id; region?: string; cause?: string } = {}): Illness | undefined {
  if (blessed(w, p.id)) return undefined;
  if (!ILLNESS.on || !p.alive || p.being || p.visitor || p.body.ill?.some((i) => i.kind === kind) || (p.body.had?.[kind] ?? -1e15) + AILMENTS[kind].immune * w.year > w.now) return undefined;
  const c = AILMENTS[kind], r = (k: string): number => chance(w.seed, p.id, w.now, kind, k), i: Illness = { kind, t: w.now, days: c.days[0] + (c.days[1] - c.days[0]) * r('days'), peak: c.peak[0] + (c.peak[1] - c.peak[0]) * r('peak'), v: 0.02, help: 0, ...o }; (p.body.ill ??= []).push(i); w.touch(p); return i;
}

const sick = new WeakMap<World, { t: number; l: Person[] }>();
/** Those who could pass something on. Looked up now and then only. */
const carriers = (w: World): Person[] => { const o = sick.get(w); if (o && w.now >= o.t && w.now - o.t < 20 * MINUTE) return o.l; const l = w.humans().filter((q) => q.body.ill?.some((i) => AILMENTS[i.kind].catching > 0)); sick.set(w, { t: w.now, l }); return l; };
/** Everything a body may pick up in the time that passed. */
function exposed(w: World, p: Person, hours: number): void {
  const b = p.body, at = w.at(p), frail = frailty(w, p), snow = w.store.meta.sites.find((s) => s.id === p.island)?.snow ?? 0, r = (k: string): number => chance(w.seed, p.id, w.now, k), age = w.age(p);
  for (const q of carriers(w)) {
    if (q.id === p.id || !q.alive) continue; const d = dist2(w.at(q), at), room = !!p.inside && p.inside === q.inside; if (d > (room ? 7 : 3)) continue;
    for (const i of q.body.ill ?? []) { const c = AILMENTS[i.kind].catching; if (c && r('from ' + q.id + i.kind) < 1 - Math.exp(-c * i.v * (d < 3 ? 1 : 0.5) * (room ? 1.2 : 0.7) * frail * hours * 1.6)) fallIll(w, p, i.kind, { from: q.id }); }
  }
  // What comes of itself, or from nobody knows where.
  if (r('cold') < 0.0008 * (b.warmth < 35 ? 9 : b.warmth < 50 ? 3 : 1) * (snow > 0.1 ? 2.5 : 1) * frail * hours) fallIll(w, p, 'cold', { cause: b.warmth < 50 ? 'cold' : '' });
  if (r('fever') < 0.0001 * frail * hours) fallIll(w, p, 'fever'); if (r('spots') < 0.000005 * hours) fallIll(w, p, 'spots');
  if (age > 45 && r('wasting') < 0.000012 * (1 + (age - 45) * 0.04) * hours) fallIll(w, p, 'wasting');
  if (b.energy < 9 && !p.asleep && r('spent') < 0.03 * hours * frail) fallIll(w, p, 'exhaustion');
  for (const i of b.impairments) if (i.severity > 0.15 && r('wound ' + i.region) < 0.012 * i.severity * frail * hours) fallIll(w, p, 'festering', { region: i.region });
}
/** Run every illness on for some hours. Returns what it takes out of the body and what to call that. */
export function ail(w: World, p: Person, hours: number): { d: number; why: string } {
  const b = p.body; if (hours <= 0 || p.visitor || p.being) return { d: 0, why: '' }; if (ILLNESS.on) exposed(w, p, Math.min(hours, 2)); const all = b.ill; if (!all?.length) return { d: 0, why: '' };
  const rest = lying(p), frail = frailty(w, p); let d = 0, why = '', top = 0;
  for (const i of [...all]) {
    const c = AILMENTS[i.kind], x = (w.now - i.t) / (i.days * DAY), shape = x < 0.3 ? x / 0.3 : x > 0.65 ? clamp(1 - (x - 0.65) / 0.35, 0, 1) : 1, wound = i.kind === 'festering' ? b.impairments.find((y) => y.region === i.region) : undefined;
    i.help *= Math.exp(-hours / 16); i.v = clamp(i.peak * shape * (1 - 0.45 * i.help) * (0.85 + 0.15 * frail), 0, 1);
    // Whoever goes on as if nothing were the matter is ill for longer.
    if (x > 0.3 && x < 0.65 && !rest && i.v > 0.3 && i.days < c.days[1] * 1.5) i.days += (hours / 24) * 0.3; if (wound && i.v > 0.3) wound.severity = clamp(wound.severity + 0.008 * i.v * (1 - i.help) * hours, 0, 1);
    b.water = clamp(b.water - c.thirst * i.v * hours, 0, 100); b.energy = clamp(b.energy - 2.2 * i.v * hours * (rest ? 0.3 : 1), rest ? 4 : 0, 100);
    const take = c.drain * i.v * frail * (rest ? 0.75 : 1.2) * (1 - 0.4 * i.help); d += take; if (take > top) { top = take; why = c.name; }
    if (!i.told && i.v > (i.kind === 'cold' ? 0.12 : 0.18)) { i.told = true; const from = w.person(i.from); i.seq = w.store.emit({ kind: i.kind === 'cold' ? 'illness.slight' : 'illness.began', filter: 'health', text: p.name + ' fell ill with ' + c.name + (from ? ', caught from ' + from.name : ''), people: [p.id, ...(from ? [from.id] : [])], pos: w.at(p) }); bedside.fell?.(w, p, i); }
    // A cold or a fever may settle on the lungs.
    if ((i.kind === 'cold' || i.kind === 'fever' || i.kind === 'spots') && x > 0.4 && chance(w.seed, p.id, w.now, 'chest') < (i.kind === 'cold' ? 0.0008 : 0.0022) * frail * (b.warmth < 35 ? 2.5 : 1) * (rest ? 0.6 : 1.4) * (1 - 0.7 * i.help) * hours) fallIll(w, p, 'lungs');
    if (x >= 1 || i.kind === 'festering' && !wound && x > 0.3) { all.splice(all.indexOf(i), 1); (b.had ??= {})[i.kind] = w.now; if (i.told) { if (i.kind !== 'cold') w.store.emit({ kind: 'illness.passed', filter: 'health', text: p.name + ' got over ' + c.name, people: [p.id], pos: w.at(p), ...(i.seq ? { parent: i.seq } : {}) }); bedside.rose?.(w, p, i); } }
  }
  if (!all.length) delete b.ill; w.touch(p); return { d, why };
}

/** What anybody can see of it. */
export function symptoms(p: Person): string[] {
  const s = new Set<string>(); for (const i of p.body.ill ?? []) { if (i.v < 0.12) continue; const bad = i.v > 0.4;
    if (i.kind === 'cold') s.add('sniffing and coughing'); else if (i.kind === 'fever') s.add(bad ? 'flushed and trembling with fever' : 'flushed'); else if (i.kind === 'spots') s.add(bad ? 'covered in red spots and hot with fever' : 'flushed'); else if (i.kind === 'flux') s.add('holding their belly, pale'); else if (i.kind === 'lungs') s.add('coughing hard and short of breath'); else if (i.kind === 'festering') { if (bad) s.add('pale, with a swollen, dark wound'); } else if (i.kind === 'exhaustion') s.add('grey with weariness'); else if (bad) s.add('thin and grey in the face'); }
  return [...s];
}
/** How pale somebody looks and how much they cough, 0 to 1. Signs for the eye, not a measure of health. */
export const paleness = (p: Person): number => clamp(Math.max(0, ...(p.body.ill ?? []).map((i) => ({ cold: 0, fever: 0, spots: 0, flux: 1, lungs: 0.7, festering: 1, exhaustion: 1, wasting: 1 })[i.kind] * i.v)) * 1.3, 0, 1);
export const coughing = (p: Person): number => Math.max(0, ...(p.body.ill ?? []).map((i) => ({ cold: 1.2, fever: 0, spots: 0, flux: 0, lungs: 1, festering: 0, exhaustion: 0, wasting: 0 })[i.kind] * i.v));
/** What the body itself tells. */
export function complaints(p: Person): string[] {
  const s: string[] = []; for (const i of p.body.ill ?? []) { if (i.v < 0.1) continue; const bad = i.v > 0.4;
    s.push(i.kind === 'cold' ? 'Your nose runs and your throat is sore.' : i.kind === 'fever' ? (bad ? 'You are hot and shiver all the same, and every limb aches.' : 'Your head aches and your skin feels hot.') : i.kind === 'spots' ? (bad ? 'You burn with fever, and red spots cover your skin.' : 'Your head aches and your skin feels hot.') : i.kind === 'flux' ? (bad ? 'Your belly cramps and nothing stays in you.' : 'Your belly is uneasy.') : i.kind === 'lungs' ? 'Every breath hurts, and the cough will not stop.' : i.kind === 'festering' ? `The wound on your ${i.region ?? 'body'} is hot, swollen and throbbing.` : i.kind === 'exhaustion' ? 'You are tired in a way that sleep does not mend at once.' : bad ? 'You grow thinner, and a dull pain never quite leaves you.' : 'You tire at everything lately.');
    if (i.help > 0.35) s.push('It is easier since you were looked after.'); }
  return s;
}
/** Look after somebody who is ill, with a herb, a wet cloth or bare hands. Whoever knows herbs picks the right one more often. */
export function treat(w: World, p: Person, q: Person, t: Thing | undefined, knows: boolean): string | undefined {
  const i = worst(q); if (!i || i.v < 0.08) return undefined; const c = AILMENTS[i.kind], skill = practised(p, 'care'), herb = t?.model === 'herb', roll = chance(w.seed, p.id, q.id, w.now, 'treat'); if (t) consume(w, t, 1); practise(w, p, 'care', 2); if (!(i.by ??= []).includes(p.id)) i.by.push(p.id);
  const good = !herb || roll < (knows ? 0.75 : 0.35) + 0.2 * skill, ill = herb && !good && roll > (knows ? 0.97 : 0.86), by = (herb ? c.herb : t ? c.cloth : 0.12) * (0.7 + 0.5 * skill) * (good ? 1 : 0.1); q.body.water = clamp(q.body.water + 20, 0, 100); q.body.stress = clamp(q.body.stress - 10, 0, 100);
  if (ill) { q.body.vitality = clamp(q.body.vitality - 3, 1, 100); i.help = clamp(i.help - 0.1, 0, 1); i.cure = 'worse'; w.touch(q); return 'It did not agree with them. They are worse for it.'; }
  i.help = clamp(i.help + by, 0, 1); if (herb) i.cure = good && c.herb > 0.2 ? 'better' : (i.cure ?? 'nothing'); w.touch(q); return !herb || good && c.herb > 0.2 ? 'They seem a little easier.' : 'It makes no difference that you can see.';
}

// ------------------------------------------------------------ water and food
const well = (w: World, p: Person): Structure | undefined => { const at = w.at(p); let out: Structure | undefined, near = 260; for (const s of w.store.t.structure.values()) if (s.kind === 'well') { const d = dist2(s.pos, at); if (d < near) { near = d; out = s; } } return out; };
/** How foul a well is, 0 to 1. Animals kept close by, the dead left lying and heavy rain spoil it, time and cleaning mend it. */
export function foulness(w: World, s: Structure): number {
  if (!ILLNESS.on) return 0;
  const was = s.foulT ?? w.now, days = clamp((w.now - was) / DAY, 0, 6); if (s.foulT !== undefined && days < 0.1) return s.foul ?? 0; let by = 0; for (const q of w.store.t.person.values()) { const d = q.alive && q.being && !q.being.led ? dist2(q.being.home, s.pos) : Infinity; if (d < 16) by += 0.012; if (!q.alive && !q.laid && dist2(q.pos, s.pos) < 25) by += 0.3; }
  const rain = w.weather.at(w.now, s.pos[0], s.pos[2]).rain; let v = clamp((s.foul ?? 0) * Math.exp(-0.16 * days) + (by + (rain > 0.5 ? 0.25 : 0)) * days, 0, 1); if (days && chance(w.seed, s.id, Math.floor(w.now / DAY), 'well') < 0.012 * Math.max(1, days)) v = Math.max(v, 0.75); s.foul = v; s.foulT = w.now; w.store.touch('structure', s.id); return v;
}
export const foulWell = (w: World, p: Person): Structure | undefined => { const s = well(w, p); return s && s.island === p.island && foulness(w, s) > 0.4 ? s : undefined; };
/** Somebody drank. What comes in jars and buckets came out of the same well. */
export function drank(w: World, p: Person, fresh: boolean): string | undefined {
  const s = well(w, p), foul = s && s.island === p.island ? foulness(w, s) : 0; if (foul < 0.25 || p.visitor) return undefined; if (chance(w.seed, p.id, w.now, 'drink') < 0.035 * foul * frailty(w, p)) fallIll(w, p, 'flux', { cause: 'water' }); if (foul <= 0.4 || !fresh) return undefined; (p.body.lately ??= {}).water = w.now; return 'The water is cloudy and smells.';
}
export function ateSpoiled(w: World, p: Person, n: number): void { if (p.visitor) return; (p.body.lately ??= {}).food = w.now; if (chance(w.seed, p.id, w.now, 'eat') < 0.16 * n * frailty(w, p)) fallIll(w, p, 'flux', { cause: 'food' }); }
