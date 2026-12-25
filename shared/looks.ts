// How somebody looks, put into words. Every colour is named from the same numbers the page paints the body with, so that the words fit the picture.
// Which of the features are said is decided by what sets a person apart among those the speaker lives with. No feature says anything about what somebody is like.
import type { Look } from './scene.ts';
import { otherIn, raceIn, shapeOf } from './races.ts';

export type RGB = readonly [number, number, number];
export type Stage = 'infant' | 'child' | 'youth' | 'adult' | 'elder';
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v), lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const hex = (s: string): RGB => { const n = parseInt(s.replace('#', ''), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)], shade = (c: RGB, k: number): RGB => [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
const fromHsl = (h: number, s: number, l: number): RGB => { const f = (n: number): number => { const k = (n + h * 12) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; };
/** Hue in degrees, saturation and lightness from 0 to 1. */
const toHsl = ([r, g, b]: RGB): [h: number, s: number, l: number] => { const hi = Math.max(r, g, b), lo = Math.min(r, g, b), l = (hi + lo) / 2, d = hi - lo; if (d < 1e-6) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)), h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, s, l]; };

// ------------------------------------------------------------ the numbers of a body
/** Hair beyond the hues that run in families: from 1.5 to 3 it is grey, and from 3 to 4 any hue there is. */
const GREY = 1.5, ANY = 3, dyed = (look: Look): boolean => look.hairHue >= ANY && look.hairHue <= 4;
/** Numbers as the page paints them. Older bodies had hues in degrees, of which the page took the eyes round the circle and the hair for grey. They keep the look they have always had. */
export function settled(look: Look): boolean {
  let done = false; const eye = look.eyeHue, hair = look.hairHue;
  if (eye > 1 || eye < 0) { look.eyeHue = ((eye % 1) + 1) % 1; done = true; } if (hair > 4) { look.hairHue = 2; done = true; } return done;
}
/** A hue somebody asked for in degrees, on the scales of a body. Up to 1 it was meant on that scale already, and up to 3 hair is grey. */
export const eyeFrom = (v: number): number => (v <= 1 ? v : (v % 360) / 360);
export const hairFrom = (v: number): number => (v <= ANY ? v : v >= 7.2 && v <= 41.4 ? (v / 360 - 0.02) / 0.095 : ANY + Math.min(0.9999, (v % 360) / 360));

/** The colours the page paints with. */
export function skinOf(look: Look): RGB { const s = clamp(look.skin, 0, 1), k = shapeOf(look.blood), c = (x: readonly number[]): RGB => [x[0]! / 255, x[1]! / 255, x[2]! / 255]; return s < 0.5 ? mix(c(k.pale), c(k.mid), s * 2) : mix(c(k.mid), c(k.dark), s * 2 - 1); }
export function hairOf(look: Look, stage: Stage): RGB {
  const c = dyed(look) ? fromHsl(look.hairHue - ANY, lerp(0.62, 0.34, look.hairDark), lerp(0.66, 0.125, look.hairDark)) : look.hairHue > GREY ? mix(hex('#dedad2'), hex('#5b5955'), look.hairDark) : fromHsl(0.02 + look.hairHue * 0.095, lerp(0.62, 0.34, look.hairDark), lerp(0.66, 0.125, look.hairDark));
  return stage === 'elder' ? mix(c, hex('#cfcac0'), 0.72 * shapeOf(look.blood).grey) : c;
}
/** What a grown body wears follows from its seed: 0 trousers and vest, 1 long skirt, 2 long tunic, 3 trousers and short tunic. The page asks here too. */
const draw = (seed: number): (() => number) => { let s = (Math.floor(seed) ^ 0x9e3779b9) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export function cutOf(seed: number): number { const r = draw(seed * 7919 + 13); r(); return Math.floor(r() * 4); }

// ------------------------------------------------------------ words for them
function hueWord(h: number): string { return h < 15 || h >= 345 ? 'red' : h < 45 ? 'brown' : h < 65 ? 'yellow' : h < 165 ? 'green' : h < 195 ? 'blue-green' : h < 250 ? 'blue' : h < 290 ? 'violet' : 'purple'; }
/** Cloth, by its dye. */
export function clothWord(c: string | RGB): string {
  const [h, s, l] = toHsl(typeof c === 'string' ? hex(c) : c); if (l < 0.13 || s < 0.14 && l < 0.22) return 'black'; if (s < 0.12) return l > 0.8 ? 'white' : 'grey';
  if (h >= 18 && h < 70 && l > 0.74) return 'cream'; if (h < 18 || h >= 345) return l > 0.68 ? 'pink' : s < 0.42 || l < 0.26 ? 'red-brown' : 'red'; if (h < 45) return l > 0.44 ? 'ochre' : 'brown'; if (h < 65) return l > 0.5 ? 'yellow' : 'olive'; return hueWord(h);
}
export function hairWord(look: Look, stage: Stage): string {
  if (stage === 'elder' && look.hairHue <= GREY && 0.72 * shapeOf(look.blood).grey < 0.6) return 'greying';
  const [h, s, l] = toHsl(hairOf(look, stage)); if (!dyed(look) && (look.hairHue > GREY || stage === 'elder')) return stage === 'elder' ? (l > 0.72 ? 'white' : 'grey') : l > 0.78 ? 'white' : l > 0.55 ? 'silver' : 'ash-grey';
  if (dyed(look)) return l < 0.17 || s < 0.1 ? 'black' : hueWord(h); if (l < 0.215) return 'black'; if (l < 0.33) return 'dark brown';
  return h < 18 ? (l > 0.47 ? 'red' : 'chestnut') : h < 27 ? (l > 0.5 ? 'sandy' : 'brown') : l > 0.5 ? (look.hairDark < 0.12 ? 'fair' : 'golden') : 'brown';
}
export function eyeWord(look: Look): string { const h = ((look.eyeHue % 1) + 1) % 1; return h < 0.035 || h >= 0.93 ? 'reddish' : h < 0.115 ? 'brown' : h < 0.16 ? 'amber' : h < 0.24 ? 'hazel' : h < 0.45 ? 'green' : h < 0.54 ? 'blue-green' : h < 0.69 ? 'blue' : 'violet'; }
/** From pale to dark, and green where the blood has it. */
export type Skin = 'pale' | 'fair' | 'swarthy' | 'dark' | 'very dark' | 'green' | 'greenish';
export function skinWord(look: Look): Skin { const [r, g, b] = skinOf(look), green = (g - (r + b) / 2) * 255; if (green > 13) return 'green'; if (green > 5 && look.blood) return 'greenish'; const s = look.skin; return s < 0.13 ? 'pale' : s < 0.42 ? 'fair' : s < 0.72 ? 'swarthy' : s < 0.9 ? 'dark' : 'very dark'; }
export const styleOf = (look: Look): number => ((Math.floor(look.hairStyle) % 8) + 8) % 8;
/** How much beard the page paints. */
export const beardOf = (look: Look, stage: Stage): 'long' | 'full' | 'short' | '' => { const k = shapeOf(look.blood).beard, v = stage === 'adult' || stage === 'elder' ? look.beard * Math.min(1, k) : 0; return v <= 0.12 ? '' : v > 0.25 && k > 1.4 ? 'long' : v < 0.45 ? 'short' : 'full'; };
/** Somebody of two peoples is seen as such where both show. */
export const kindOf = (look: Look): string => { const a = raceIn(look.blood), b = otherIn(look.blood); return !b ? a : 'half-' + (a === 'human' ? b : a); };

// ------------------------------------------------------------ what can be seen of somebody
export interface Bodily { look: Look; stage: Stage; /** Standing height in metres, now. */ height: number; seen: 'woman' | 'man' | 'person'; /** What they have on over their hair or their face. */ cover?: 'hood' | 'open' | 'closed' | undefined; /** Armour worn over the clothes hides them. */ clad?: boolean | undefined }
/** How well the eye gets at them. 3: an arm's length or two, face to face. 2: across a yard. 1: far off or in poor light. 0: hardly more than a shape. */
export interface View { near: 0 | 1 | 2 | 3; back?: boolean }
/** The people somebody lives among: how often each feature is met there, and how tall they are. */
export interface Among { n: number; of: ReadonlyMap<string, number>; she: number; he: number; /** Peoples they have a word for. */ words?: ReadonlySet<string> }
type Key = 'people' | 'skin' | 'height' | 'build' | 'hair' | 'beard' | 'eyes' | 'scar' | 'over' | 'cloth';
export interface Trait { k: Key; /** Counted among others under this. */ v: string; adj?: string; has?: string; wears?: string; w: number }

const USUAL = { she: 1.65, he: 1.76 };
const SIGNS: Record<string, string> = { elf: 'long-eared', dwarf: 'stocky', orc: 'tusked', human: 'round-eared' };
const article = (s: string): string => (/^[aeiou]/.test(s) ? 'an ' : 'a ') + s;
export const HAIRS: Record<number, (c: string) => string> = { 0: (c) => 'tousled ' + c + ' hair', 1: (c) => c + ' hair to the chin', 2: (c) => c + ' hair in a knot', 3: (c) => 'long ' + c + ' hair', 4: (c) => article(c + ' ponytail'), 5: (c) => c + ' braids', 6: (c) => c + ' hair shaved at the temples', 7: (c) => c + ' curls' };
const GARMENT = ['vest', 'long skirt', 'long tunic', 'tunic'] as const;
/** What a look wears that shows from afar. */
export function garmentOf(look: Look): string {
  if (look.over === 'mantle') return 'a white mantle'; if (look.over === 'surcoat') return article(clothWord(look.crest?.field ?? look.garment[0]) + ' surcoat'); if (look.over === 'hood') return article((toHsl(hex(look.garment[0]))[2] < 0.3 ? 'black' : 'dark') + ' hood');
  const cut = cutOf(look.seed), dyed = hex(look.garment[cut === 1 ? 1 : 0]), c = look.cloth === 'fine' ? mix(shade(dyed, 0.86), hex('#5a2038'), cut === 1 ? 0 : 0.3) : look.cloth === 'patched' ? mix(shade(dyed, 0.9), hex('#857a68'), 0.55) : dyed; return article(GARMENT[cut]!.replace(/(?=\S+$)/, clothWord(c) + ' '));
}
/** Where a mark is on the face and not on the body. */
export const FACE: ReadonlySet<string> = new Set(['left cheek', 'right cheek', 'forehead', 'chin']);
/** Everything about a body that has a word, seen from right before it. */
export function traits(b: Bodily, a?: Among): Trait[] {
  const { look, stage } = b, out: Trait[] = [], kin = shapeOf(look.blood), grown = stage === 'adult' || stage === 'elder', main = raceIn(look.blood), blood = main !== 'human' ? main : otherIn(look.blood), hair = hairWord(look, stage), style = styleOf(look);
  out.push({ k: 'people', v: kindOf(look), adj: SIGNS[blood ?? 'human']!, w: 3 });
  const skin = skinWord(look); out.push({ k: 'skin', v: skin, w: 1.1, ...(skin === 'very dark' || skin === 'greenish' ? { has: skin + ' skin' } : { adj: skin === 'pale' || skin === 'swarthy' ? skin : skin + '-skinned' }) });
  if (grown) { const usual = b.seen === 'woman' ? a?.she ?? USUAL.she : b.seen === 'man' ? a?.he ?? USUAL.he : (USUAL.she + USUAL.he) / 2, d = b.height - usual, v = d > 0.17 ? 'very tall' : d > 0 ? 'tall' : d < -0.17 ? 'very short' : 'short'; if (Math.abs(d) > 0.075) out.push({ k: 'height', v, adj: v, w: 1 }); }
  const breadth = look.build + kin.build * 0.35; if (stage !== 'infant' && (breadth > 0.7 || breadth < 0.26)) out.push({ k: 'build', v: breadth > 0.7 ? 'broad' : 'slight', adj: breadth > 0.7 ? 'broad' : 'slight', w: 0.75 });
  if (stage === 'infant') return out;
  if (b.cover !== 'closed') {
    out.push({ k: 'hair', v: hair + ' ' + (b.cover === 'hood' ? 'covered' : style), w: 1.2, has: b.cover === 'hood' || b.cover === 'open' && style !== 3 && style !== 5 ? hair + ' hair' : HAIRS[style]!(hair) }, { k: 'eyes', v: eyeWord(look), has: eyeWord(look) + ' eyes', w: 0.62 });
    if (grown && b.seen !== 'woman') { const l = beardOf(look, stage); if (l) out.push({ k: 'beard', v: l, has: 'a ' + l + ' beard', w: 0.95 }); else if (kin.beard > 0) out.push({ k: 'beard', v: 'none', adj: 'beardless', w: 0.6 }); }
  }
  for (const s of (look.scars ?? []).slice(-2)) if ((b.cover !== 'closed' || !FACE.has(s.at)) && !(s.at === 'chin' && beardOf(look, stage))) out.push({ k: 'scar', v: s.at + ' ' + s.of, has: (s.of === 'burn' ? 'a burn on the ' : 'a scar on the ') + s.at, w: FACE.has(s.at) ? 2.4 : 1.1 });
  if (b.clad && look.over === 'hood') { const g = garmentOf(look); out.push({ k: 'over', v: g, wears: g, w: 1.3 }); }
  if (!b.clad) { if (look.over === 'sash') out.push({ k: 'over', v: 'sash', has: article(clothWord(look.crest?.field ?? '#a5342c') + ' sash'), w: 0.9 }); const g = garmentOf(look), over = !!look.over && look.over !== 'sash'; out.push({ k: over ? 'over' : 'cloth', v: g, wears: g, w: over ? 1.3 : 0.45 }); }
  return out;
}
/** What the eye gets at from there. The way somebody is turned hides the face, distance and dark hide first the small things and then all colour. */
const reached = (t: Trait, v: View): boolean => { const face = t.k === 'eyes' || t.k === 'beard' || t.k === 'scar' && /cheek|forehead|chin/.test(t.v); if (v.back && (face || t.k === 'hair' && t.v.endsWith(' covered'))) return false; if (v.near === 3) return true; if (v.near === 2) return t.k !== 'eyes' && t.k !== 'scar'; if (v.near === 1) return ['height', 'build', 'over', 'cloth'].includes(t.k); return t.k === 'height' || t.k === 'build'; };
/** Bits by which a feature tells somebody from the people around, 0 for what everybody has. */
const strange = (t: Trait, a: Among | undefined): number => { if (!a || a.n < 5) return PLAIN[t.v] ?? 1.6; const n = a.of.get(t.k + ':' + t.v) ?? 0; return Math.max(0, -Math.log2((n + 0.4) / (a.n + 1))); };
const PLAIN: Record<string, number> = { human: 0, fair: 0.4, none: 0.4, swarthy: 1.1 };
/** Below this a thing is too common here to be worth a word. */
const WORTH = 1.25;
const NOUN: Record<Stage, Record<Bodily['seen'], string>> = { infant: { woman: 'baby', man: 'baby', person: 'baby' }, child: { woman: 'girl', man: 'boy', person: 'child' }, youth: { woman: 'young woman', man: 'young man', person: 'young person' }, adult: { woman: 'woman', man: 'man', person: 'person' }, elder: { woman: 'old woman', man: 'old man', person: 'old person' } };
export const nounOf = (stage: Stage, seen: Bodily['seen']): string => NOUN[stage][seen];
const worded4 = (b: Bodily, a: Among | undefined): boolean => { const x = raceIn(b.look.blood), y = otherIn(b.look.blood); return !!a?.words?.has(x) && (!y || a.words.has(y)); };

export interface Said { /** How many features are said, 2 or 3 as a rule. */ most?: number; /** So many more of them because somebody else here would be described with the same words. */ more?: number }
/** Somebody in a few words, as one says it to another: only what sets them apart here, and only what can be seen from there. */
export function saidOf(b: Bodily, v: View, a?: Among, o: Said = {}): string {
  const seen = traits(b, a).filter((t) => reached(t, v)).map((t) => { const odd = strange(t, a); return { t, odd, s: t.w * odd }; }), least = o.more ? 0.3 : WORTH;
  const pick = new Set(seen.filter((x) => x.odd >= least).sort((x, y) => y.s - x.s).slice(0, (o.most ?? (v.near >= 2 ? 3 : 2)) + (o.more ?? 0)).map((x) => x.t));
  // A person nobody could say one thing about has at least hair, and from afar at least a colour.
  if (v.near >= 2 && ![...pick].some((t) => t.has || t.wears)) { const h = seen.find((x) => x.t.k === 'hair') ?? seen.find((x) => x.t.k === 'beard' && x.t.has) ?? seen.find((x) => x.t.wears); if (h) pick.add(h.t); }
  if (v.near === 1 && ![...pick].some((t) => t.wears)) { const c = seen.find((x) => x.t.wears); if (c) pick.add(c.t); }
  return worded(b, v, [...pick], worded4(b, a));
}
const ORDER: Key[] = ['height', 'build', 'skin', 'beard', 'people'], SIGN = new Set(Object.values(SIGNS)), HAS: Key[] = ['skin', 'hair', 'beard', 'eyes', 'scar', 'over'];
function worded(b: Bodily, v: View, pick: Trait[], word: boolean): string {
  const people = pick.find((t) => t.k === 'people'), named = people && word, noun = v.near < 2 && b.stage !== 'infant' && b.stage !== 'child' ? 'figure' : nounOf(b.stage, b.seen), [age, sex] = noun.includes(' ') ? (noun.split(' ') as [string, string]) : ['', noun];
  const adj = pick.filter((t) => t.adj && !(named && t === people)).sort((x, y) => ORDER.indexOf(x.k) - ORDER.indexOf(y.k)).map((t) => t.adj!), signs = adj.filter((x) => SIGN.has(x)), plain = adj.filter((x) => !SIGN.has(x));
  const has = pick.filter((t) => t.has).sort((x, y) => HAS.indexOf(x.k) - HAS.indexOf(y.k)).map((t) => t.has!), wears = pick.find((t) => t.wears)?.wears, l = has.length < 2 ? has.join('') : has.slice(0, -1).join(', ') + ' and ' + has.at(-1);
  return article([...plain, ...(age ? [age] : []), ...signs, ...(named ? [people.v] : []), sex].join(' ')) + (l && ' with ' + l) + (wears ? (l ? ', in ' : ' in ') + wears : '');
}
/** All there is to say, for somebody who looks closely or has the person before them every day. */
export const fullyOf = (b: Bodily, a?: Among): string => worded(b, { near: 3 }, traits(b, a).filter((t) => t.v !== 'none' && t.v !== 'human' || !!a && strange(t, a) > WORTH), a ? worded4(b, a) : true);

/** Counted once for the people of a place. */
export function among(all: readonly Bodily[], words?: ReadonlySet<string>): Among {
  const of = new Map<string, number>(), high = { woman: [] as number[], man: [] as number[] }; for (const b of all) if ((b.stage === 'adult' || b.stage === 'elder') && b.seen !== 'person') high[b.seen].push(b.height);
  const mean = (l: number[], d: number): number => (l.length > 2 ? l.reduce((s, x) => s + x, 0) / l.length : d), a: Among = { n: all.length, of, she: mean(high.woman, USUAL.she), he: mean(high.man, USUAL.he), ...(words ? { words } : {}) }; for (const b of all) for (const t of traits(b, a)) { const k = t.k + ':' + t.v; of.set(k, (of.get(k) ?? 0) + 1); }
  return a;
}

// ------------------------------------------------------------ whose child
/** Eyes and hair come from one parent or the other and stay recognisable, skin lies between the two. A dye is not passed on. c draws from 0 to 1 by a key. */
export function inherited(look: Look, parents: readonly Look[], c: (k: string) => number): Look {
  const of = (k: string): Look => parents[Math.floor(c(k + 'p') * parents.length)]!, wrap = (x: number): number => ((x % 1) + 1) % 1, hair = of('hair'), root = hair.own ?? hair, a = parents[0]!, b = parents.at(-1)!;
  return { ...look, eyeHue: wrap(of('eyeHue').eyeHue + 0.05 * (c('eyeHuem') - 0.5)), skin: clamp(lerp(a.skin, b.skin, 0.2 + 0.6 * c('skinm')) + 0.08 * (c('skin') - 0.5), 0, 1),
    // Colour that was never born, white from a spell or green from a pot, leaves the draw of the child as it was.
    ...(root.hairHue > 1 && root.hairHue !== 1.6 ? {} : { hairHue: root.hairHue === 1.6 ? 1.6 : clamp(root.hairHue + 0.02 * (c('hairHuem') - 0.5), 0, 1), hairDark: clamp(root.hairDark + 0.14 * (c('hairDarkm') - 0.5), 0, 1) }) };
}

// ------------------------------------------------------------ one against the other
/** From 0 to 1: how alike two people are to the eye, whoever they are. */
export function likeness(a: Look, b: Look): number {
  const near = (d: number, wide: number): number => clamp(1 - Math.abs(d) / wide, 0, 1), rgb = (x: RGB, y: RGB, wide: number): number => near(Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]), wide), wheel = (x: number, y: number): number => { const d = Math.abs(x - y) % 1; return Math.min(d, 1 - d); }, kin = kindOf(a) === kindOf(b) ? 1 : raceIn(a.blood) === raceIn(b.blood) ? 0.6 : 0;
  const s = 0.18 * rgb(skinOf(a), skinOf(b), 0.35) + 0.24 * rgb(hairOf(a, 'adult'), hairOf(b, 'adult'), 0.4) + 0.12 * Number(styleOf(a) === styleOf(b)) + 0.10 * near(wheel(a.eyeHue, b.eyeHue), 0.18) + 0.14 * near(a.height - b.height, 0.2) + 0.10 * near(a.build - b.build, 0.5) + 0.12 * near(a.beard - b.beard, 0.6); return clamp(s * (0.35 + 0.65 * kin), 0, 1);
}
/** What is different about somebody from how they were, in words for whoever knew them before. */
export function changesOf(was: Bodily, is: Bodily): string[] {
  const out: string[] = [], a = was.look, b = is.look, h0 = hairWord(a, was.stage), h1 = hairWord(b, is.stage);
  if (is.stage !== 'infant' && was.stage !== 'infant') { if (h0 !== h1) out.push(was.stage !== is.stage && ['grey', 'white', 'greying'].includes(h1) ? 'their hair has gone ' + h1 : 'their hair is ' + h1 + ' now, it was ' + h0); if (styleOf(a) !== styleOf(b)) out.push('they wear their hair another way now: ' + HAIRS[styleOf(b)]!(h1)); }
  const b0 = beardOf(a, was.stage), b1 = beardOf(b, is.stage); if (is.seen !== 'woman' && !b0 !== !b1) out.push(b1 ? 'they have grown a beard' : 'their beard is gone');
  for (const s of b.scars ?? []) if (!a.scars?.some((x) => x.at === s.at && x.of === s.of)) out.push('there is a ' + (s.of === 'burn' ? 'burn' : 'scar') + ' on their ' + s.at + ' that was not there before');
  if (kindOf(a) !== kindOf(b)) out.push('their whole body is another'); else if (Math.abs(a.skin - b.skin) > 0.2 && skinWord(a) !== skinWord(b)) out.push('their skin is ' + skinWord(b) + ' now, it was ' + skinWord(a)); return out;
}

// ------------------------------------------------------------ reading such words again
const list = (l: Iterable<string>): string => [...new Set(l)].sort((a, b) => b.length - a.length).join('|');
export const HAIR_WORDS = ['red', 'chestnut', 'dark brown', 'black', 'sandy', 'brown', 'golden', 'fair', 'grey', 'white', 'silver', 'ash-grey', 'greying', 'green', 'blue', 'blue-green', 'violet', 'purple', 'yellow', 'dark', 'pale'] as const;
export const EYE_WORDS = ['reddish', 'brown', 'amber', 'hazel', 'green', 'blue-green', 'blue', 'violet'] as const;
export const CLOTH_WORDS = ['black', 'white', 'grey', 'cream', 'pink', 'red-brown', 'red', 'ochre', 'brown', 'yellow', 'olive', 'green', 'blue-green', 'blue', 'violet', 'purple', 'dark'] as const;
export const ADJECTIVES = ['very tall', 'tall', 'very short', 'short', 'broad-shouldered', 'broad', 'slight', 'pale', 'fair-skinned', 'swarthy', 'dark-skinned', 'green-skinned', 'beardless', 'old', 'young', 'long-eared', 'stocky', 'tusked', 'round-eared'] as const;
export const KINDS = ['elf', 'dwarf', 'orc', 'human', 'half-elf', 'half-dwarf', 'half-orc'] as const;
const H = '(?:' + list(HAIR_WORDS) + ')', C = '(?:' + list(CLOTH_WORDS) + ')';
/** One thing somebody has, one thing they wear, and the whole phrase. The older and shorter descriptions are part of it, because people still remember by them. */
export const HAS_ONE = '(?:(?:tousled |long )?' + H + ' hair(?: to the chin| in a knot| shaved at the temples)?|an? ' + H + ' ponytail|' + H + ' (?:braids|curls)|a (?:(?:long|full|short) )?beard|(?:' + list(EYE_WORDS) + ') eyes|a (?:scar|burn) on the (?:(?:left|right) )?[a-z]+|an? ' + C + ' sash|(?:very dark|greenish) skin)';
export const WEARS_ONE = 'an? (?:' + C + ' (?:vest|tunic|mantle|hood|surcoat)|long ' + C + ' (?:skirt|tunic))';
const HEAD = '(?:(?:' + list(ADJECTIVES) + ') )*(?:(?:' + list(KINDS) + ') )?', ALL_HAS = HAS_ONE + '(?:, ' + HAS_ONE + ')*(?: and ' + HAS_ONE + ')?';
/** Loosely the same, and short, for patterns that are built by the hundred. What it finds is read by parseLooks. */
const LOOSE_HAS = "(?:(?:[a-z-]+ ){1,3}(?:hair(?: to the chin| in a knot| shaved at the temples)?|ponytail|braids|curls|beard|eyes|skin|sash)|a (?:scar|burn) on the (?:(?:left|right) )?[a-z]+)";
export const LOOSE = '(?:[Aa]n?|[Tt]he) (?:(?!with |who |of )[a-z-]+ ){0,7}(?:woman|man|person|girl|boy|child|baby|figure)(?![a-z-])(?: with ' + LOOSE_HAS + '(?:, ' + LOOSE_HAS + ')*(?: and ' + LOOSE_HAS + ')?)?(?:,? in an? (?:long )?[a-z-]+ (?:vest|skirt|tunic|mantle|hood|surcoat))?';
/** Anybody described by looks alone, the bare "a woman" among them. For use inside a larger expression, without a group of its own. */
export const LOOKS = '(?:[Aa]n?|[Tt]he) ' + HEAD + '(?:woman|man|person|girl|boy|child|baby|figure)(?![a-z-])(?: with ' + ALL_HAS + ')?(?:,? in ' + WEARS_ONE + ')?';
/** The same with at least one feature, so that "a man" in somebody's own words is left alone. */
export const DESCRIBED = '\\b(?:(?:an?|two|three|the) )?' + HEAD + '(?:persons?|wom[ae]n|m[ae]n|girls?|boys?|child(?:ren)?|bab(?:y|ies)|figures?)(?: with ' + ALL_HAS + '(?:, in ' + WEARS_ONE + ')?| in ' + WEARS_ONE + ')';
export interface Parsed { adj: string[]; kind?: string; noun: string; has: string[]; wears?: string }
const FIT = new RegExp('^' + LOOKS + '$'), WHOLE = new RegExp('^(?:an?|the) (' + HEAD + ')(woman|man|person|girl|boy|child|baby|figure)(?: with (' + ALL_HAS + '))?(?:,? in (' + WEARS_ONE + '))?$'), ADJ = new RegExp('(?:' + list(ADJECTIVES) + ')(?= )', 'g'), KIND = new RegExp('(?:^| )(' + list(KINDS) + ') $');
export function parseLooks(en: string): Parsed | undefined {
  const s = en.replace(/^[AT]/, (c) => c.toLowerCase()); if (!FIT.test(s)) return undefined; const m = WHOLE.exec(s); if (!m) return undefined; const head = m[1]!, kind = KIND.exec(head)?.[1];
  return { adj: head.match(ADJ) ?? [], ...(kind ? { kind } : {}), noun: m[2]!, has: m[3] ? m[3].split(/, | and /) : [], ...(m[4] ? { wears: m[4] } : {}) };
}

// ------------------------------------------------------------ whom somebody means
/** What is asked for when a person is described in free words, in English or in Russian. */
export interface Want { seen?: 'woman' | 'man'; age?: 'child' | 'young' | 'old'; want: { k: Key; ok: (t: Trait) => boolean }[]; n: number }
const W = (s: string): RegExp => new RegExp('(?<![\\p{L}])(?:' + s + ')', 'iu'), hairNear = (en: string, ru: string): RegExp => new RegExp('(?<![\\p{L}])(?:' + en + ')[- ](?:[a-z]+ )?(?:hair|braid|curl|ponytail|head)|(?<![\\p{L}])(?:' + ru + ')[\\p{L}]*[ -](?:[\\p{L}]+ )?(?:волос|кос(?:а|у|ы|ой|ам|ич)|кудр|хвост)|(?:волос|кос|кудр)[\\p{L}]* (?:[\\p{L}]+ )?(?:' + ru + ')', 'iu');
const SAYS: [RegExp, Key, (t: Trait) => boolean][] = [
  [W('el(?:f|ves|ven)|эльф|полуэльф|long[- ]ear|длинноух|остроух'), 'people', (t) => /elf/.test(t.v)], [W('dwar(?:f|ves)|гном|полугном|дворф'), 'people', (t) => /dwarf/.test(t.v)], [W('orc|half-orc|орк|орч|полуор|tusk|клыкаст|клык'), 'people', (t) => /orc/.test(t.v)], [W('human|человечеств|из людей'), 'people', (t) => /human/.test(t.v)],
  [W('tall|высок|рослы|рослая|здоровенн'), 'height', (t) => /tall/.test(t.v)], [W('short (?!hair|beard|tunic|braid)|small|невысок|низкоросл|низеньк|маленьк'), 'height', (t) => /short/.test(t.v)],
  [W('broad|stout|burly|широкоплеч|крепк|коренаст|грузн'), 'build', (t) => t.v === 'broad'], [W('slight|thin|slim|skinny|slender|худ(?:ой|ая|ую|ого|ощав)|тощ|стройн|щупл'), 'build', (t) => t.v === 'slight'],
  [new RegExp(hairNear('red|ginger|auburn', 'рыж|красн').source + '|(?<![\\p{L}])(?:red-?head|рыж)', 'iu'), 'hair', (t) => /^(?:red|chestnut|sandy) /.test(t.v)], [new RegExp(hairNear('black|dark', 'ч[её]рн|т[её]мн').source + '|(?<![\\p{L}])(?:брюнет|темноволос|черноволос)', 'iu'), 'hair', (t) => /^(?:black|dark brown) /.test(t.v)],
  [new RegExp(hairNear('brown|chestnut', 'каштан|русы|коричнев').source + '|(?<![\\p{L}])русоволос', 'iu'), 'hair', (t) => /brown|chestnut|sandy/.test(t.v)], [new RegExp(hairNear('fair|blond|blonde|golden|light|yellow', 'светл|золот|белокур|ж[её]лт').source + '|(?<![\\p{L}])(?:blond|блондин|светловолос|белокур)', 'iu'), 'hair', (t) => /^(?:fair|golden|sandy|yellow) /.test(t.v)],
  [new RegExp(hairNear('gr[ea]y|white|silver', 'сед|бел|серебр').source + '|(?<![\\p{L}])(?:седой|седая|седую|седого|седовлас|gr[ea]y-haired|white-haired)', 'iu'), 'hair', (t) => /^(?:grey|white|silver|ash-grey|greying) /.test(t.v)], [hairNear('green', 'зел[её]н'), 'hair', (t) => /^green /.test(t.v)], [hairNear('blue', 'син|голуб'), 'hair', (t) => /^blue/.test(t.v)],
  [W('braid|plait|косами|косы|косичк|с косой'), 'hair', (t) => / 5$/.test(t.v)], [W('curl|кудр|кучеряв'), 'hair', (t) => / 7$/.test(t.v)], [W('ponytail|хвост(?:ом|ик)'), 'hair', (t) => / 4$/.test(t.v)], [W('long hair|длинн[\\p{L}]+ волос'), 'hair', (t) => / [35]$/.test(t.v)],
  [W('beardless|безбород|без бороды|no beard|without a beard'), 'beard', (t) => t.v === 'none'], [W('(?<!без )бород|(?<!no |without a )beard'), 'beard', (t) => t.v !== 'none'],
  [W('dark[- ]skin|темнокож|чернокож|т[её]мн[\\p{L}]+ кож'), 'skin', (t) => /dark/.test(t.v)], [W('swarthy|смугл'), 'skin', (t) => /swarthy|^dark/.test(t.v)], [W('pale(?! hair)|fair[- ]skin|бледн|светлокож'), 'skin', (t) => /pale|fair/.test(t.v)], [W('green[- ]skin|зеленокож|зел[её]н[\\p{L}]+ кож'), 'skin', (t) => /green/.test(t.v)],
  [W('green[- ]eye|зеленоглаз|зел[её]н[\\p{L}]+ глаз'), 'eyes', (t) => /green/.test(t.v)], [W('blue[- ]eye|голубоглаз|синеглаз|(?:син|голуб)[\\p{L}]+ глаз'), 'eyes', (t) => /blue/.test(t.v)], [W('brown[- ]eye|кареглаз|кари[\\p{L}]+ глаз'), 'eyes', (t) => /brown|hazel|amber/.test(t.v)],
  [W('scar|шрам|рубц'), 'scar', (t) => / cut$/.test(t.v)], [W('burn(?:t| on)|ожог'), 'scar', (t) => / burn$/.test(t.v)], [W('hood|капюшон'), 'over', (t) => /hood/.test(t.v)], [W('white mantle|мантия|мантии'), 'over', (t) => /mantle/.test(t.v)],
];
const DYES: [RegExp, RegExp][] = [[W('red|красн'), /red|pink/], [W('blue|син|голуб'), /blue/], [W('green|зел[её]н'), /green|olive/], [W('brown|коричнев|бур'), /brown|ochre/], [W('black|ч[её]рн'), /black/], [W('white|бел'), /white|cream/], [W('gr[ea]y|сер'), /grey/], [W('yellow|ж[её]лт|охр'), /yellow|ochre/], [W('violet|purple|лилов|фиолет|пурпур'), /violet|purple/]];
const CLOTHES = /(?:in|wearing|wears|with) (?:an? )?([\p{L}-]+ (?:long )?(?:tunic|vest|skirt|shirt|cloak|dress|clothes))|(?:в|во) ([\p{L}-]+ (?:длинн[\p{L}]+ )?(?:туник|жилет|юбк|рубах|рубашк|плащ|плать|одежд)[\p{L}]*)/iu;
export function parseWant(text: string): Want | undefined {
  const cloth = CLOTHES.exec(text), rest = cloth ? text.replace(cloth[0], ' ') : text, want: Want['want'] = SAYS.filter(([re]) => re.test(rest)).map(([, k, ok]) => ({ k, ok })); const dye = cloth && DYES.find(([re]) => re.test(cloth[1] ?? cloth[2]!)); if (dye) want.push({ k: 'cloth', ok: (t) => dye[1].test(t.v) });
  const seen = W('wom[ae]n|girl|lady|she |женщин|девушк|девочк|девчонк|старух|бабк|эльфийк|орчанк|гномк').test(rest) ? 'woman' as const : W('man|men|boy|lad|bloke|guy|мужчин|мужик|пар(?:ень|ня)|мальчи|старик|юнош').test(rest) ? 'man' as const : undefined, age = W('child|kid|boy|girl|реб[её]н|мальчи|девочк|девчонк|малыш').test(rest) ? 'child' as const : W('old|elderly|стар|пожил').test(rest) ? 'old' as const : W('young|молод|юн|девушк|парень').test(rest) ? 'young' as const : undefined;
  return want.length ? { ...(seen ? { seen } : {}), ...(age ? { age } : {}), want, n: want.length } : undefined;
}
/** How much of it fits somebody as far as they can be seen from there. What cannot be told from there speaks neither for nor against. */
export function fitsOf(x: Want, b: Bodily, v: View, a?: Among): { s: number; all: boolean } {
  if (x.seen && v.near >= 1 && b.seen !== 'person' && b.seen !== x.seen) return { s: 0, all: false }; if (x.age && (x.age === 'child') !== (b.stage === 'child' || b.stage === 'infant')) return { s: 0, all: false }; if (x.age === 'old' && b.stage !== 'elder' || x.age === 'young' && b.stage === 'elder') return { s: 0, all: false };
  const have = traits(b, a); let n = 0, hit = 0; for (const { k, ok } of x.want) { const l = have.filter((t) => t.k === k || k === 'cloth' && t.k === 'over'); if (l.length && !l.some((t) => reached(t, v))) continue; if (!l.length && ['eyes', 'scar', 'beard'].includes(k) && !(v.near === 3 && !v.back)) continue; n++; if (l.some((t) => ok(t))) hit++; }
  return n ? { s: hit / n, all: hit === n } : { s: 0, all: false };
}

/** The sentence of the first engine, letter for letter but for red hair, which it called brown or pale. Faces were kept in it, see server/kith.ts. */
export function plainLooks(look: Look, stage: Stage, grown: string, bears: boolean, mark: string | undefined, guest: boolean): string {
  const hair = stage !== 'elder' && hairWord(look, stage) === 'red' ? 'red' : look.hairDark > 0.7 ? 'dark' : look.hairDark < 0.28 ? 'pale' : 'brown', m = mark ? mark + ' ' : '', who = stage === 'infant' ? 'a ' + m + 'baby' : stage === 'child' ? 'a ' + m + (guest ? 'child' : bears ? 'girl' : 'boy') : stage === 'youth' ? 'a young ' + m + grown : stage === 'elder' ? 'an old ' + m + grown : (mark ? 'a ' + m : look.build > 0.6 ? 'a broad-shouldered ' : 'a ') + grown;
  return who + ' with ' + hair + ' hair' + (look.beard > 0.3 && stage !== 'child' && stage !== 'infant' && stage !== 'youth' ? ' and a beard' : '');
}
