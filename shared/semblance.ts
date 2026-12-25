// How something nobody thought of before looks, moves and sounds, as plain data. A module of an ability brings it, the server
// checks it, the page builds it. Nothing in it is ever run as code. Server and page read the same file.
//
// Places are given on a body that stands upright with hanging arms and is 100 tall: [right of its middle, up, ahead]. Its left
// side has a minus. Angles are in degrees.

import { MOVES } from './semblance-moves.ts';

export type At = [right: number, up: number, ahead: number];
/** '#rrggbb', a name from tones, or 'skin', 'hair', 'cloth', 'trim'. */
export type Tone = string;

/** Drawn by rule over a surface. */
export interface Pattern {
  kind: 'veins' | 'cracks' | 'scales' | 'stripes' | 'spots' | 'fur' | 'stone' | 'rot' | 'stars' | 'runes' | 'bark';
  tone: Tone;
  /** How large one piece of it is, on a body that is 100 tall. */ size?: number;
  /** 0 hardly seen to 1. */ much?: number;
  /** 0 to 1, shines by itself. */ glow?: number;
}

/** Where a piece is fastened. Pieces move with their joint. */
export type Joint = 'hips' | 'spine' | 'chest' | 'neck' | 'head' | 'armL' | 'foreL' | 'handL' | 'armR' | 'foreR' | 'handR' | 'legL' | 'shinL' | 'footL' | 'legR' | 'shinR' | 'footR' | (string & {});

interface Fastened {
  on?: Joint;
  /** The same once more on the other side, L and R changed over. */ both?: boolean;
  tone?: Tone;
  /** Second colour: the tip, the edge, the lining. */ tip?: Tone;
  /** 0 to 1, shines by itself. */ glow?: number;
  /** 1 solid to 0.05 hardly there. */ solid?: number;
  pattern?: Pattern;
}
/** Shapes from which anything can be put together. */
export type Shape =
  | { make: 'ball'; at: At; size: number | At }
  | { make: 'box'; at: At; size: At; turn?: At }
  /** Horn, thorn, tooth, claw: from its root to its point, bent on the way. */
  | { make: 'spike'; at: At; to: At; r: number; bend?: At }
  /** A soft limb, a rope, a root: through all points, each with its own thickness. */
  | { make: 'tube'; path: [right: number, up: number, ahead: number, r: number][]; flat?: number }
  /** Turned as on a lathe about an upright line through at. */
  | { make: 'turned'; at: At; profile: [r: number, up: number][]; turn?: At }
  /** A drawn outline with a thickness. The outline is seen from ahead: [right, up]. */
  | { make: 'plate'; at: At; outline: [right: number, up: number][]; thick?: number; turn?: At }
  /** A skin stretched between ribs, each rib a line of as many points. */
  | { make: 'sheet'; ribs: At[][]; hem?: 'ragged' | 'points' }
  | { make: 'tuft'; at: At; toward: At; long: number; many?: number; wide?: number }
  /** The same shape many times: along a line, in a ring, or scattered over a joint. */
  | { make: 'row'; of: Shape; many: number; step?: At; ring?: number; grow?: number };

/** Ready pieces that look well as they are. Everything in them may be left out. */
export type Block =
  | { make: 'fangs'; size?: number; lower?: boolean }
  | { make: 'ears'; kind?: 'pointed' | 'wolf' | 'cat' | 'fin'; size?: number }
  | { make: 'horns'; kind?: 'curved' | 'ram' | 'straight' | 'antlers' | 'back'; size?: number }
  | { make: 'muzzle'; size?: number }
  | { make: 'skull' }
  | { make: 'wings'; kind?: 'bat' | 'feather' | 'insect' | 'ragged' | 'light'; size?: number }
  | { make: 'tail'; kind?: 'whip' | 'fur' | 'spade' | 'fish' | 'sting' | 'bone' | 'lizard'; size?: number }
  | { make: 'claws'; size?: number; feet?: boolean }
  | { make: 'spines'; along?: 'head' | 'back' | 'arms'; size?: number }
  | { make: 'fins'; size?: number }
  | { make: 'halo'; kind?: 'ring' | 'rays' | 'broken'; size?: number }
  | { make: 'crown'; kind?: 'points' | 'bone' | 'thorns' | 'ice'; size?: number }
  | { make: 'coat'; kind?: 'long' | 'ragged' | 'robe'; size?: number; collar?: 'high' | 'fur' | 'none' }
  | { make: 'hood'; size?: number }
  | { make: 'mane'; size?: number }
  | { make: 'hair'; kind?: 'long' | 'wild' | 'floating'; size?: number }
  | { make: 'shell'; size?: number }
  | { make: 'crystals'; size?: number }
  | { make: 'chains'; size?: number }
  | { make: 'roots'; size?: number }
  | { make: 'gown'; size?: number }
  | { make: 'extra_arms'; size?: number }
  | { make: 'extra_eyes'; size?: number };
export type Piece = Fastened & (Shape | Block);

/** A joint of its own, for a part that moves by itself. */
export interface OwnJoint { name: string; on: Joint; at: At; /** How it moves when nothing else tells it to. */ does?: 'still' | 'sway' | 'trail' | 'beat' | 'twitch' | 'turn'; much?: number }

/** What the body itself is like. */
export interface BodyLook {
  /** What stands on the skeleton of a person: the dressed body as it was, or another one in its place. */
  as?: 'person' | 'beast' | 'bones' | 'stone' | 'shade' | 'insect' | 'none';
  /** Colour of the skin or the hide. by: 0 as it was to 1 entirely. */ skin?: { tone: Tone; by?: number };
  pattern?: Pattern;
  eyes?: { tone: Tone; white?: Tone; glow?: number; pupil?: 'round' | 'slit' | 'none' };
  hair?: { tone?: Tone; style?: 'short' | 'chin' | 'knot' | 'loose' | 'tail' | 'braids' | 'shaved' | 'curls' | 'none' };
  cloth?: { main?: Tone; trim?: Tone };
  /** Times as large as before, 1 the same. */ shape?: { tall?: number; head?: number; arms?: number; legs?: number; shoulders?: number; bulk?: number };
}
/** A body with a skeleton of its own, in place of that of a person. */
export interface FormLook {
  kind: 'wolf' | 'cat' | 'bear' | 'horse' | 'stag' | 'rat' | 'dragon' | 'bat' | 'bird' | 'serpent' | 'spider' | 'beetle' | 'swarm' | 'smoke';
  /** Metres to the top of the head. */ tall: number;
  tone?: Tone; belly?: Tone; mark?: Tone; pattern?: Pattern;
  eyes?: { tone: Tone; glow?: number };
  /** Times as large as usual for its kind. */ shape?: { neck?: number; legs?: number; tail?: number; bulk?: number; head?: number; wings?: number };
}

/** One moment of a movement. What is left out stays as the body has it just then, so whoever walks goes on walking. */
export interface Key {
  /** 0 the beginning to 1 the end. */ at: number;
  /** Added to how the body stands: forward, turned to its left, to its left side. */ lean?: number; twist?: number; side?: number;
  /** Added place of the hips, while hands and feet stay. */ hips?: At;
  /** The whole body with hands and feet, up from the ground or down into it. */ lift?: number;
  /** Looks up, to its left, tilted to its left. */ head?: At;
  /** Places of hands and feet: outward on their own side, up, ahead. */ handL?: At; handR?: At; footL?: At; footR?: At;
  /** The whole body: falls forward, turns to its left, rolls. */ turn?: At;
  /** 0 to 1. */ mouth?: number; eyes?: number; wings?: number; fists?: number;
  /** Angles of own joints. */ joints?: Record<string, At>;
  /** How this moment is come to. */ ease?: 'soft' | 'snap';
}
export interface MoveLook {
  /** Real length in ms at ordinary pace. */ ms: number;
  loop?: boolean;
  keys: Key[];
  /** What the other person does meanwhile, and where they are beside whoever acts. */
  with?: { place: At; /** 180 looks at whoever acts, 0 the same way. */ facing?: number; keys: Key[] };
  /** Sounds and effects at moments of it, by the names given in this file or in this semblance. */
  sounds?: { at: number; name: string }[]; bursts?: { at: number; name: string }[];
}
/** Which movement stands in for an everyday one. */
export type Way = 'idle' | 'walk' | 'run' | 'sleep' | 'sit' | 'fly' | 'dead';
/** How the body is held and goes at all times. */
export interface Bearing { lean?: number; crouch?: number; head?: At; arms?: 'hang' | 'forward' | 'spread' | 'folded'; step?: number; sway?: number; stiff?: number; /** Above the ground, on a body that is 100 tall. */ float?: number }

export interface Aura {
  name?: string;
  make: 'motes' | 'embers' | 'mist' | 'smoke' | 'drops' | 'flakes' | 'leaves' | 'flies' | 'ring' | 'light' | 'dark' | 'trail' | 'sparks' | 'beam' | 'mark' | 'sky' | 'map';
  tone?: Tone; on?: Joint;
  /** 0 to 1. */ much?: number;
  /** Metres. */ wide?: number;
  /** up, down, out, in, round or still. */ way?: 'up' | 'down' | 'out' | 'in' | 'round' | 'still';
  when?: 'always' | 'night' | 'moving' | 'called';
}
/** Voices and noises it has. of is one of SOUNDS. */
export interface SoundLook { name?: string; of: string; /** 1 as it is, less is lower. */ pitch?: number; /** 0 to 1. */ loud?: number; when?: 'now and then' | 'moving' | 'near' | 'called' }

export interface Semblance {
  v: 1;
  tones?: Record<string, string>;
  /** For a thing: it stays as it is and the parts are added to it. Places on a thing go along its longest side from -50 to 50, up, and ahead. */ keep?: boolean;
  body?: BodyLook;
  /** Takes the place of body. */ form?: FormLook;
  parts?: Piece[];
  joints?: OwnJoint[];
  bearing?: Bearing;
  moves?: Record<string, MoveLook>;
  ways?: Partial<Record<Way, string>>;
  aura?: Aura[];
  sounds?: SoundLook[];
  /** What is seen when it dies. */ end?: { how: 'falls' | 'ash' | 'mist' | 'stone' | 'light' | 'crumbles' | 'swarm'; tone?: Tone };
  /** How it is seen to come and go. */ change?: { how: 'grows' | 'mist' | 'fire' | 'light' | 'shadow' | 'tears' | 'swarm'; ms?: number; tone?: Tone };
}

// ---------------------------------------------------------------- What may stand in it

export const JOINTS = ['hips', 'spine', 'chest', 'neck', 'head', 'armL', 'foreL', 'handL', 'armR', 'foreR', 'handR', 'legL', 'shinL', 'footL', 'legR', 'shinR', 'footR'] as const;
export const SOUNDS = ['howl', 'growl', 'roar', 'hiss', 'shriek', 'moan', 'whisper', 'breath', 'heart', 'wings', 'song', 'buzz', 'hum', 'bell', 'click', 'grind', 'creak', 'clank', 'rumble', 'fire', 'whoosh', 'earth', 'gnaw', 'water'] as const;
/** Effects every semblance may call by name without describing them. */
export const BURSTS = ['blood', 'soul', 'mist', 'dust', 'light', 'dark', 'fire', 'swarm', 'sparks', 'map'] as const;
/** Ceilings. What lies above is left out. */
export const MOST = { parts: 40, repeats: 48, joints: 24, moves: 14, keys: 14, auras: 6, sounds: 8, tones: 16, chars: 40_000 } as const;
const AURAS = ['motes', 'embers', 'mist', 'smoke', 'drops', 'flakes', 'leaves', 'flies', 'ring', 'light', 'dark', 'trail', 'sparks', 'beam', 'mark', 'sky', 'map'], FORMS = ['wolf', 'cat', 'bear', 'horse', 'stag', 'rat', 'dragon', 'bat', 'bird', 'serpent', 'spider', 'beetle', 'swarm', 'smoke'], WAYS = ['idle', 'walk', 'run', 'sleep', 'sit', 'fly', 'dead'];

type Clean<T = unknown> = (v: unknown, at: string, f: string[]) => T | undefined;
const say = (f: string[], s: string): undefined => { if (f.length < 24) f.push(s); return undefined; };
const num = (lo: number, hi: number): Clean<number> => (v, at, f) => { const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v; if (typeof n !== 'number' || !Number.isFinite(n)) return say(f, at + ' has to be a number.'); return Math.round(Math.min(hi, Math.max(lo, n)) * 1000) / 1000; };
const bool: Clean<boolean> = (v, at, f) => (typeof v === 'boolean' ? v : say(f, at + ' has to be true or false.'));
const one = (list: readonly string[]): Clean<string> => (v, at, f) => (typeof v === 'string' && list.includes(v) ? v : say(f, at + ' has to be one of: ' + list.join(', ') + '.'));
const NAME = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/, word: Clean<string> = (v, at, f) => (typeof v === 'string' && NAME.test(v) ? v : say(f, at + ' has to be a short plain name.'));
const tone: Clean<string> = (v, at, f) => { const s = typeof v === 'string' ? v.trim() : '', m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(s); if (m) return ('#' + m[1] + m[1] + m[2] + m[2] + m[3] + m[3]).toLowerCase(); return /^#[0-9a-f]{6}$/i.test(s) ? s.toLowerCase() : NAME.test(s) ? s : say(f, at + ' has to be a colour such as #7a1f24, or the name of a tone.'); };
const spot = (lo: number, hi: number, n = 3): Clean<number[]> => (v, at, f) => { if (!Array.isArray(v) || v.length < n) return say(f, at + ' has to be ' + n + ' numbers in brackets.'); const q = num(lo, hi), o = v.slice(0, n).map((x, i) => q(x, at + '[' + i + ']', f)); return o.some((x) => x === undefined) ? undefined : (o as number[]); };
const list = <T>(c: Clean<T>, least: number, most: number): Clean<T[]> => (v, at, f) => { if (!Array.isArray(v)) return say(f, at + ' has to be a list.'); if (v.length > most) say(f, at + ' has more than ' + most + ', the rest is left out.'); const o = v.slice(0, most).map((x, i) => c(x, at + '[' + i + ']', f)).filter((x): x is Awaited<T> & {} => x !== undefined && x !== null) as T[]; return o.length < least ? say(f, at + ' needs at least ' + least + '.') : o; };
const own = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const obj = (shape: Record<string, Clean>, must: readonly string[] = []): Clean<Record<string, unknown>> => (v, at, f) => {
  if (!own(v)) return say(f, at + ' has to be an object.');
  const o: Record<string, unknown> = {};
  for (const k of Object.keys(v)) { const c = Object.hasOwn(shape, k) ? shape[k] : undefined; if (!c) { say(f, at + '.' + k.slice(0, 30) + ' is not known and is left out.'); continue; } if (v[k] === null || v[k] === undefined) continue; const x = c(v[k], at + '.' + k, f); if (x !== undefined) o[k] = x; }
  for (const k of must) if (o[k] === undefined) return say(f, at + ' needs ' + k + '.');
  return o;
};
const named = (c: Clean, most: number): Clean<Record<string, unknown>> => (v, at, f) => { if (!own(v)) return say(f, at + ' has to be an object with names.'); const o: Record<string, unknown> = {}; for (const k of Object.keys(v).slice(0, most)) { if (!NAME.test(k)) { say(f, at + ' has a name that is not plain: ' + k.slice(0, 30)); continue; } const x = c(v[k], at + '.' + k, f); if (x !== undefined) o[k] = x; } return o; };

const share = num(0, 1), place = spot(-260, 260), angle = spot(-360, 360), size = num(0.2, 4), thick = num(0.05, 60);
const pattern = obj({ kind: one(['veins', 'cracks', 'scales', 'stripes', 'spots', 'fur', 'stone', 'rot', 'stars', 'runes', 'bark']), tone, size: num(0.5, 60), much: share, glow: share }, ['kind', 'tone']);
const SHAPES: Record<string, [Record<string, Clean>, string[]]> = {
  ball: [{ at: place, size: (v, at, f) => (Array.isArray(v) ? spot(0.05, 90)(v, at, f) : num(0.05, 90)(v, at, f)) }, ['at', 'size']],
  box: [{ at: place, size: spot(0.05, 160), turn: angle }, ['at', 'size']],
  spike: [{ at: place, to: place, r: thick, bend: place }, ['at', 'to', 'r']],
  tube: [{ path: list(spot(-260, 260, 4), 2, 24), flat: num(0.05, 1) }, ['path']],
  turned: [{ at: place, profile: list(spot(-160, 160, 2), 2, 24), turn: angle }, ['at', 'profile']],
  plate: [{ at: place, outline: list(spot(-160, 160, 2), 3, 32), thick: num(0.1, 40), turn: angle }, ['at', 'outline']],
  sheet: [{ ribs: list(list(spot(-260, 260), 2, 12), 2, 12), hem: one(['ragged', 'points']) }, ['ribs']],
  tuft: [{ at: place, toward: place, long: num(0.3, 80), many: num(1, 40), wide: num(0, 40) }, ['at', 'toward', 'long']],
};
const kinds = (...k: string[]): Record<string, Clean> => ({ kind: one(k), size }), sized: Record<string, Clean> = { size };
const BLOCKS: Record<string, Record<string, Clean>> = {
  fangs: { size, lower: bool }, ears: kinds('pointed', 'wolf', 'cat', 'fin'), horns: kinds('curved', 'ram', 'straight', 'antlers', 'back'), muzzle: sized, skull: sized, wings: kinds('bat', 'feather', 'insect', 'ragged', 'light'),
  tail: kinds('whip', 'fur', 'spade', 'fish', 'sting', 'bone', 'lizard'), claws: { size, feet: bool }, spines: { size, along: one(['head', 'back', 'arms']) }, fins: sized, halo: kinds('ring', 'rays', 'broken'), crown: kinds('points', 'bone', 'thorns', 'ice'),
  coat: { ...kinds('long', 'ragged', 'robe'), collar: one(['high', 'fur', 'none']) }, hood: sized, mane: sized, hair: kinds('long', 'wild', 'floating'), shell: sized, crystals: sized, chains: sized, roots: sized, gown: sized, extra_arms: sized, extra_eyes: sized,
};
export const BLOCK_NAMES = Object.keys(BLOCKS), SHAPE_NAMES = [...Object.keys(SHAPES), 'row'];
const shape = (deep: boolean): Clean<Record<string, unknown>> => (v, at, f) => {
  if (!own(v)) return say(f, at + ' has to be an object.');
  const { make, ...rest } = v;
  if (make === 'row' && !deep) { const q = obj({ of: shape(true), many: num(1, MOST.repeats), step: place, ring: num(0, 200), grow: num(0.5, 1.5) }, ['of', 'many'])(rest, at, f); return q && { make, ...q }; }
  const s = typeof make === 'string' && Object.hasOwn(SHAPES, make) ? SHAPES[make] : undefined; if (!s) return say(f, at + '.make is not known: ' + String(make).slice(0, 30) + '. Shapes: ' + SHAPE_NAMES.join(', ') + '. Ready pieces: ' + BLOCK_NAMES.join(', ') + '.');
  const q = obj(s[0], s[1])(rest, at, f); return q && { make, ...q };
};
const FAST: Record<string, Clean> = { on: word, both: bool, tone, tip: tone, glow: share, solid: num(0.05, 1), pattern };
const piece: Clean<Record<string, unknown>> = (v, at, f) => {
  if (!own(v)) return say(f, at + ' has to be an object.');
  const common: Record<string, unknown> = {}, rest: Record<string, unknown> = {}; for (const k of Object.keys(v)) (Object.hasOwn(FAST, k) ? common : rest)[k] = v[k];
  const a = obj(FAST)(common, at, f), name = rest.make;
  if (typeof name === 'string' && Object.hasOwn(BLOCKS, name)) { const { make, ...mine } = rest, b = obj(BLOCKS[name]!)(mine, at, f); return b && { make, ...b, ...a }; }
  const b = shape(false)(rest, at, f); return b && { ...b, ...a };
};
const key = obj({ at: share, lean: num(-120, 120), twist: num(-120, 120), side: num(-90, 90), hips: place, lift: num(-120, 400), head: spot(-90, 90), handL: place, handR: place, footL: place, footR: place, turn: angle, mouth: share, eyes: num(0, 1.2), wings: share, fists: share, joints: named(angle, MOST.joints), ease: one(['soft', 'snap']) }, ['at']);
const cues = list(obj({ at: share, name: word }, ['at', 'name']), 0, 8), keysOf = list(key, 1, MOST.keys);
const move: Clean = obj({ ms: num(200, 20_000), loop: bool, keys: keysOf, with: obj({ place, facing: num(-360, 360), keys: keysOf }, ['place', 'keys']), sounds: cues, bursts: cues }, ['ms', 'keys']);
const TOP: Record<string, Clean> = {
  v: () => 1, tones: named(tone, MOST.tones), keep: bool,
  body: obj({ as: one(['person', 'beast', 'bones', 'stone', 'shade', 'insect', 'none']), skin: obj({ tone, by: share }, ['tone']), pattern, eyes: obj({ tone, white: tone, glow: share, pupil: one(['round', 'slit', 'none']) }, ['tone']), hair: obj({ tone, style: one(['short', 'chin', 'knot', 'loose', 'tail', 'braids', 'shaved', 'curls', 'none']) }), cloth: obj({ main: tone, trim: tone }), shape: obj({ tall: num(0.4, 2.2), head: num(0.6, 1.6), arms: num(0.7, 1.6), legs: num(0.7, 1.4), shoulders: num(0.7, 1.7), bulk: num(0.5, 2) }) }),
  form: obj({ kind: one(FORMS), tall: num(0.15, 9), tone, belly: tone, mark: tone, pattern, eyes: obj({ tone, glow: share }, ['tone']), shape: obj({ neck: num(0.4, 2.5), legs: num(0.4, 2), tail: num(0, 2.5), bulk: num(0.5, 2), head: num(0.5, 2), wings: num(0, 2) }) }, ['kind', 'tall']),
  parts: list(piece, 0, MOST.parts), joints: list(obj({ name: word, on: word, at: place, does: one(['still', 'sway', 'trail', 'beat', 'twitch', 'turn']), much: num(0, 3) }, ['name', 'on', 'at']), 0, MOST.joints),
  bearing: obj({ lean: num(-40, 70), crouch: share, head: spot(-60, 60), arms: one(['hang', 'forward', 'spread', 'folded']), step: num(0.4, 1.8), sway: num(0, 4), stiff: share, float: num(0, 120) }),
  moves: named(move, MOST.moves), ways: obj(Object.fromEntries(WAYS.map((k) => [k, word]))),
  aura: list(obj({ name: word, make: one(AURAS), tone, on: word, much: share, wide: num(0.05, 30), way: one(['up', 'down', 'out', 'in', 'round', 'still']), when: one(['always', 'night', 'moving', 'called']) }, ['make']), 0, MOST.auras),
  sounds: list(obj({ name: word, of: one(SOUNDS), pitch: num(0.4, 2.2), loud: share, when: one(['now and then', 'moving', 'near', 'called']) }, ['of']), 0, MOST.sounds),
  end: obj({ how: one(['falls', 'ash', 'mist', 'stone', 'light', 'crumbles', 'swarm']), tone }, ['how']), change: obj({ how: one(['grows', 'mist', 'fire', 'light', 'shadow', 'tears', 'swarm']), ms: num(200, 8000), tone }, ['how']),
};

/** Takes whatever was written and gives back only what the page can build. It never throws. ok is false when nothing of it can be seen. */
export function checkSemblance(raw: unknown): { ok: boolean; value: Semblance; faults: string[] } {
  const f: string[] = []; let value: Semblance = { v: 1 };
  try {
    if ((JSON.stringify(raw)?.length ?? 0) > MOST.chars) say(f, 'It is longer than ' + MOST.chars + ' characters.');
    else { const q = obj(TOP)(raw, 'semblance', f); if (q) value = { ...q, v: 1 } as unknown as Semblance; }
    const tones = new Set(['skin', 'hair', 'cloth', 'trim', ...Object.keys(value.tones ?? {})]), known = new Set<string>(JOINTS);
    // An own joint hangs on one that is named before it.
    if (value.joints) value.joints = value.joints.filter((j) => { if (known.has(j.name)) { say(f, 'There are two joints called ' + j.name + '.'); return false; } if (!known.has(j.on)) { say(f, 'The joint ' + j.name + ' is fastened to ' + j.on + ', which is not named before it.'); return false; } known.add(j.name); return true; });
    // The body of an animal has joints of its own, which are fitted when it is built.
    if (!value.form) for (const p of value.parts ?? []) if (p.on && !known.has(p.on)) { say(f, 'There is no joint called ' + p.on + '.'); delete p.on; }
    const walk = (o: unknown, at: string): void => { if (Array.isArray(o)) { o.forEach((x, i) => walk(x, at + '[' + i + ']')); return; } if (!own(o)) return; for (const [k, v] of Object.entries(o)) { if (['tone', 'tip', 'belly', 'mark', 'white', 'main', 'trim'].includes(k) && typeof v === 'string' && !v.startsWith('#') && !tones.has(v)) { say(f, at + '.' + k + ' names a tone that is not in tones: ' + v); if (k === 'tone') o[k] = '#808080'; else delete o[k]; } else if (k !== 'tones') walk(v, at + '.' + k); } };
    walk(value, 'semblance');
    for (const [k, v] of Object.entries(value.tones ?? {})) if (!v.startsWith('#')) { say(f, 'tones.' + k + ' has to be a colour such as #7a1f24.'); value.tones![k] = '#808080'; }
    for (const m of Object.values(value.moves ?? {})) { m.keys.sort((a, b) => a.at - b.at); m.with?.keys.sort((a, b) => a.at - b.at); }
    for (const [w, m] of Object.entries(value.ways ?? {})) if (!moveOf(value, m)) { say(f, 'ways.' + w + ' names a movement that is not there: ' + m); delete value.ways![w as Way]; }
  } catch { value = { v: 1 }; say(f, 'It could not be read.'); }
  return { ok: Object.keys(value).length > 1, value, faults: f };
}

/** The same content always has the same key. */
export function semblanceKey(s: Semblance): string {
  const flat = (v: unknown): string => (Array.isArray(v) ? '[' + v.map(flat).join(',') + ']' : own(v) ? '{' + Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => k + ':' + flat(v[k])).join(',') + '}' : JSON.stringify(v) ?? 'null'), t = flat(s);
  let a = 0x811c9dc5, b = 0x9e3779b9; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = Math.imul(b ^ (c + i), 0x85ebca6b); b ^= b >>> 13; }
  return 'g' + (a >>> 0).toString(36).padStart(7, '0') + (b >>> 0).toString(36).padStart(7, '0');
}
export function moveOf(s: Semblance | undefined, name: string): MoveLook | undefined { return s?.moves && Object.hasOwn(s.moves, name) ? s.moves[name] : Object.hasOwn(MOVES, name) ? MOVES[name] : undefined; }
/** How long a movement takes to look right, in ms at ordinary pace. */
export const lengthOf = (s: Semblance | undefined, move: string): number => moveOf(s, move)?.ms ?? 1500;

// ---------------------------------------------------------------- What others see, in plain words

type Said = { en: string; ru: string };
const COLOURS: [en: string, stem: string, soft?: boolean][] = [['black', 'чёрн'], ['white', 'бел'], ['grey', 'сер'], ['red', 'красн'], ['orange', 'оранжев'], ['yellow', 'жёлт'], ['green', 'зелён'], ['blue', 'син', true], ['violet', 'фиолетов'], ['brown', 'коричнев']];
/** The name of a colour, 0 to 9 as in COLOURS. */
function colourOf(hex: string): number {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, hi = Math.max(r, g, b), lo = Math.min(r, g, b), d = hi - lo, l = (hi + lo) / 2;
  if (hi < 0.2) return 0; if (d < 0.1 || d / hi < 0.16) return l > 0.78 ? 1 : l < 0.2 ? 0 : 2;
  const h = (hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  if (h < 14 || h > 338) return 3; if (h < 45) return hi < 0.72 ? 9 : 4; if (h < 68) return hi < 0.5 ? 9 : 5; if (h < 170) return 6; if (h < 258) return 7; return 8;
}
/** In Russian after "с": of one that is feminine, or of several. */
const ruTone = (i: number, many: boolean): string => { const c = COLOURS[i]!; return c[1] + (many ? (c[2] ? 'ими' : 'ыми') : c[2] ? 'ей' : 'ой'); };
const FORM_WORDS: Record<FormLook['kind'], [string, string]> = { wolf: ['the body of a wolf', 'телом волка'], cat: ['the body of a great cat', 'телом большой кошки'], bear: ['the body of a bear', 'телом медведя'], horse: ['the body of a horse', 'телом лошади'], stag: ['the body of a stag', 'телом оленя'], rat: ['the body of a rat', 'телом крысы'], dragon: ['the body of a winged lizard', 'телом крылатого ящера'], bat: ['the body of a bat', 'телом летучей мыши'], bird: ['the body of a bird', 'телом птицы'], serpent: ['the body of a serpent', 'телом змеи'], spider: ['the body of a spider', 'телом паука'], beetle: ['the body of a beetle', 'телом жука'], swarm: ['a body that is a swarm', 'телом из роя'], smoke: ['a body of smoke', 'телом из дыма'] };
const AS_WORDS: Partial<Record<NonNullable<BodyLook['as']>, [string, string]>> = { beast: ['a body between person and beast, covered in hair', 'телом между человеком и зверем, в шерсти'], bones: ['bare bones instead of flesh', 'голыми костями вместо плоти'], stone: ['a body of stone', 'телом из камня'], shade: ['a body that is only shadow', 'телом из одной тени'], insect: ['a hard shell and jointed limbs like an insect', 'твёрдым панцирем и членистыми руками, как у насекомого'] };
const PART_WORDS: Record<string, [string, string]> = {
  fangs: ['long pointed teeth', 'длинными острыми клыками'], ears: ['long pointed ears', 'длинными острыми ушами'], horns: ['horns', 'рогами'], muzzle: ['a muzzle like an animal', 'звериной мордой'], skull: ['a skull for a face', 'черепом вместо лица'], wings: ['great wings', 'большими крыльями'], tail: ['a tail', 'хвостом'], claws: ['claws for nails', 'когтями вместо ногтей'], spines: ['spines growing out of the body', 'шипами на теле'], fins: ['fins on arms and back', 'плавниками на руках и спине'],
  halo: ['a ring of light behind the head', 'кругом света за головой'], crown: ['a crown', 'короной'], coat: ['a long coat', 'длинным плащом'], hood: ['a deep hood', 'глубоким капюшоном'], mane: ['a mane', 'гривой'], hair: ['long loose hair', 'длинными распущенными волосами'], shell: ['a hard shell on the back', 'твёрдым панцирем на спине'], crystals: ['crystals growing out of the skin', 'кристаллами, растущими из кожи'], chains: ['broken chains', 'обрывками цепей'], roots: ['roots and twigs growing out of the body', 'корнями и ветками, растущими из тела'], gown: ['a long gown', 'длинным платьем'], extra_arms: ['a second pair of arms', 'второй парой рук'], extra_eyes: ['more eyes than two', 'лишними глазами'],
};
const KIND_WORDS: Record<string, [string, string]> = { 'ears.wolf': ['ears like a wolf', 'волчьими ушами'], 'ears.cat': ['ears like a cat', 'кошачьими ушами'], 'ears.fin': ['fins for ears', 'плавниками вместо ушей'], 'horns.ram': ['horns curled like those of a ram', 'закрученными, как у барана, рогами'], 'horns.antlers': ['antlers', 'ветвистыми рогами'], 'wings.bat': ['great wings of skin', 'большими кожистыми крыльями'], 'wings.feather': ['great wings with feathers', 'большими крыльями в перьях'], 'wings.insect': ['clear wings like an insect', 'прозрачными крыльями, как у насекомого'], 'wings.ragged': ['great torn wings', 'большими рваными крыльями'], 'wings.light': ['wings of light', 'крыльями из света'], 'tail.fish': ['a tail like a fish', 'рыбьим хвостом'], 'tail.sting': ['a tail with a sting', 'хвостом с жалом'], 'tail.bone': ['a tail of bare bone', 'костяным хвостом'], 'tail.lizard': ['a tail like a lizard', 'хвостом, как у ящерицы'], 'halo.broken': ['a broken ring of light behind the head', 'расколотым кругом света за головой'], 'halo.rays': ['rays of light behind the head', 'лучами света за головой'], 'crown.bone': ['a crown of bone', 'короной из кости'], 'crown.thorns': ['a crown of thorns', 'короной из шипов'], 'crown.ice': ['a crown of ice', 'короной изо льда'], 'coat.ragged': ['a long torn coat', 'длинным рваным плащом'], 'coat.robe': ['a long robe', 'длинным одеянием'], 'hair.wild': ['wild hair', 'всклокоченными волосами'], 'hair.floating': ['hair that floats as if under water', 'волосами, которые плывут, как под водой'] };
const SKIN_PATTERN: Record<Pattern['kind'], [string, string]> = { veins: ['dark veins under the skin', 'тёмными венами под кожей'], cracks: ['cracks all over the skin', 'трещинами по всей коже'], scales: ['scales on the skin', 'чешуёй на коже'], stripes: ['stripes on the skin', 'полосами на коже'], spots: ['spots on the skin', 'пятнами на коже'], fur: ['hair all over the body', 'шерстью по всему телу'], stone: ['skin like stone', 'кожей, похожей на камень'], rot: ['rotting skin', 'гниющей кожей'], stars: ['small lights in the skin like stars', 'огоньками в коже, как звёзды'], runes: ['signs drawn on the skin', 'знаками на коже'], bark: ['skin like bark', 'кожей, похожей на кору'] };
const AURA_WORDS: Record<Aura['make'], [string, string]> = { motes: ['small lights in the air around', 'огоньками в воздухе вокруг'], embers: ['embers rising around', 'искрами, что поднимаются вокруг'], mist: ['mist around the feet', 'туманом у ног'], smoke: ['smoke around the body', 'дымом вокруг тела'], drops: ['drops falling from the body', 'каплями, что падают с тела'], flakes: ['ash falling around', 'пеплом, что падает вокруг'], leaves: ['leaves turning in the air around', 'листьями, что кружат вокруг'], flies: ['flies around the body', 'мухами вокруг тела'], ring: ['a ring of light around', 'кольцом света вокруг'], light: ['light coming from the body', 'светом, что идёт от тела'], dark: ['darkness close around the body', 'темнотой вплотную к телу'], trail: ['a trail left behind in the air', 'следом, что остаётся в воздухе'], sparks: ['sparks jumping from the body', 'искрами, что срываются с тела'], beam: ['a beam of light above', 'столбом света сверху'], mark: ['a drawn sign on the ground below', 'знаком на земле под ногами'], sky: ['a darker sky above', 'потемневшим небом над головой'], map: ['a map of light in the air', 'картой из света в воздухе'] };
/** The same on a thing. */
const THING_WORDS: Partial<Record<Aura['make'], [string, string]>> = { motes: ['small lights in the air around it', 'огоньками в воздухе вокруг'], embers: ['embers rising from it', 'искрами, что поднимаются от него'], smoke: ['smoke that rises from it', 'дымом, что поднимается от него'], drops: ['drops falling from it', 'каплями, что падают с него'], light: ['light coming from it', 'светом, что идёт изнутри'], dark: ['darkness close around it', 'темнотой вплотную вокруг'], sparks: ['sparks jumping from it', 'искрами, что срываются с него'], flies: ['flies around it', 'мухами вокруг'] };
/** What an onlooker sees, each to be put after "with" and "с", the most striking first. It says what the picture shows and nothing else. */
export function wordsOf(s: Semblance): Said[] {
  const out: (Said & { w: number })[] = [], add = (w: number, x: readonly [string, string] | undefined): void => { if (x && !out.some((o) => o.en === x[0])) out.push({ w, en: x[0], ru: x[1] }); }, hex = (t?: string): string | undefined => { const v = t && (t.startsWith('#') ? t : s.tones?.[t]); return v && /^#[0-9a-f]{6}$/.test(v) ? v : undefined; }, b = s.body, person = !s.form && (!b?.as || b.as === 'person');
  if (s.form) { const f = FORM_WORDS[s.form.kind], c = hex(s.form.tone); add(10, f); if (c) { const i = colourOf(c), hide = s.form.kind === 'smoke' || s.form.kind === 'swarm' ? undefined : s.form.pattern?.kind === 'scales' || s.form.kind === 'dragon' || s.form.kind === 'serpent' ? ['scales', 'чешуёй'] as const : s.form.kind === 'spider' || s.form.kind === 'beetle' ? ['shell', 'панцирем'] as const : ['coat', 'шкурой'] as const; if (hide) add(6, ['a ' .slice(0, hide[0] === 'scales' ? 0 : 2) + COLOURS[i]![0] + ' ' + hide[0], (hide[0] === 'shell' ? COLOURS[i]![1] + (COLOURS[i]![2] ? 'им' : 'ым') : ruTone(i, false)) + ' ' + hide[1]]); } }
  else if (b?.as) add(10, AS_WORDS[b.as]);
  const e = s.form?.eyes ?? b?.eyes, ec = hex(e?.tone); if (e && ec) { const i = colourOf(ec), g = (e.glow ?? 0) > 0.25, slit = b?.eyes?.pupil === 'slit' && !g; add(8.5, [(g ? 'glowing ' : '') + COLOURS[i]![0] + ' eyes' + (slit ? ' with slit pupils' : ''), (g ? 'светящимися ' : '') + ruTone(i, true) + ' глазами' + (slit ? ' и узкими зрачками' : '')]); }
  if (person && b?.skin && (b.skin.by ?? 1) > 0.3) { const c = hex(b.skin.tone); if (c) { const i = colourOf(c), n = parseInt(c.slice(1), 16), light = ((n >> 16) + ((n >> 8) & 255) + (n & 255)) / 765; add(7.5, i === 1 || (i === 2 && light > 0.6) || (light > 0.74 && i !== 5) ? ['deathly pale skin', 'мертвенно бледной кожей'] : [COLOURS[i]![0] + ' skin', ruTone(i, false) + ' кожей']); } }
  if (b?.pattern && (b.pattern.much ?? 0.5) > 0.12 && b.as !== 'shade') { const p = SKIN_PATTERN[b.pattern.kind]; add(person ? 6.5 : 4.5, (b.pattern.glow ?? 0) > 0.3 ? [p[0] + ' that glow', p[1] + ', которые светятся'] : p); }
  if (b?.shape) { const q = b.shape; if ((q.tall ?? 1) > 1.18) add(8, ['a body far taller than anybody', 'ростом куда выше любого']); else if ((q.tall ?? 1) < 0.8) add(6, ['a very small body', 'очень маленьким ростом']); if ((q.arms ?? 1) > 1.15) add(5.5, ['arms that are too long', 'слишком длинными руками']); if ((q.bulk ?? 1) > 1.35) add(4.5, ['a massive body', 'могучим телом']); else if ((q.bulk ?? 1) < 0.72) add(4.5, ['a wasted body', 'истощённым телом']); }
  for (const p of s.parts ?? []) { const k = 'kind' in p ? p.make + '.' + String(p.kind) : p.make, w = KIND_WORDS[k] ?? PART_WORDS[p.make]; if (w) add(({ wings: 9.5, horns: 9, skull: 9.4, muzzle: 8.8, fangs: 8.2, extra_arms: 9.2, extra_eyes: 8.6, tail: 7, halo: 7.6, claws: 6.2, crown: 6, crystals: 6.4, roots: 6.4, coat: 3, gown: 2.5, hood: 3.2, hair: 4 } as Record<string, number>)[p.make] ?? 5, w); }
  for (const a of s.aura ?? []) if (a.when !== 'called' && a.when !== 'moving') add(a.make === 'light' || a.make === 'mark' || a.make === 'sky' ? 5.2 : 4.2, (s.keep && THING_WORDS[a.make]) || AURA_WORDS[a.make]);
  if (s.keep && !out.length && s.parts?.some((p) => (p.glow ?? 0) > 0.2)) { const p = s.parts.find((q) => (q.glow ?? 0) > 0.2)!, c = hex(p.tone); add(3, c ? ['a faint ' + COLOURS[colourOf(c)]![0] + ' glow', 'слабым свечением'] : ['a faint glow', 'слабым свечением']); }
  if ((s.bearing?.float ?? 0) > 2) add(8.4, ['feet that do not touch the ground', 'ногами, что не касаются земли']);
  return out.sort((x, y) => y.w - x.w).map(({ en, ru }) => ({ en, ru }));
}

// ---------------------------------------------------------------- For whoever writes one

/** The whole language in short, for a model that writes a semblance. */
export const SEMBLANCE_GUIDE = `A semblance is JSON: how a being or a thing looks, moves and sounds. Data only. Leave out whatever stays as it is.
Measure: a person stands upright, arms hanging, 100 tall, feet at 0. A place is [right, up, ahead]; its left side has a minus. Hips 49, waist 57, chest 66, shoulders [±11,76,0], neck 79, chin 83, mouth [0,86,7], eyes [±3,90,7], top of the head 100, elbows 60, hands 45, knees 26. The back is ahead -6. Degrees for angles. Colours are #rrggbb or a name from tones; 'skin', 'hair', 'cloth', 'trim' are the person's own.

{ "tones": {"blood":"#8d1020"},
  "body": { "as": person (keeps face and clothes) | beast (hairy, strong) | bones | stone | shade (a shadow) | insect | none,
    "skin": {"tone","by":0..1}, "pattern": {"kind": veins|cracks|scales|stripes|spots|fur|stone|rot|stars|runes|bark, "tone","size":1..20,"much":0..1,"glow":0..1},
    "eyes": {"tone","white","glow":0..1,"pupil": round|slit|none}, "hair": {"tone","style": short|chin|knot|loose|tail|braids|shaved|curls|none}, "cloth": {"main","trim"},
    "shape": {"tall","head","arms","legs","shoulders","bulk"} (times as large, 1 the same) },
  "form": instead of body, a skeleton of its own: { "kind": wolf|cat|bear|horse|stag|rat|dragon|bat|bird|serpent|spider|beetle|swarm|smoke, "tall": metres, "tone","belly","mark","pattern","eyes","shape":{"neck","legs","tail","bulk","head","wings"} },
  "parts": [...], "bearing": {...}, "moves": {...}, "ways": {...}, "aura": [...], "sounds": [...], "end": {...}, "change": {...} }

parts, ready pieces first, they fit every body by themselves. All take size (1 usual), tone, tip (second colour), glow 0..1, solid 0.05..1, pattern:
fangs(lower) ears(pointed|wolf|cat|fin) horns(curved|ram|straight|antlers|back) muzzle skull wings(bat|feather|insect|ragged|light) tail(whip|fur|spade|fish|sting|bone|lizard) claws(feet) spines(along head|back|arms) fins halo(ring|rays|broken) crown(points|bone|thorns|ice) coat(long|ragged|robe; collar high|fur|none) hood mane hair(long|wild|floating) shell crystals chains roots gown extra_arms extra_eyes. Example {"make":"wings","kind":"bat","size":1.1,"tone":"#1c1418","tip":"#5a1020"}.
Free shapes, for what the pieces lack; fasten with on: hips spine chest neck head armL foreL handL armR foreR handR legL shinL footL legR shinR footR; "both":true makes the same on the other side:
ball{at,size or [x,y,z]} box{at,size[],turn} spike{at,to,r,bend} tube{path:[[x,y,z,r]..],flat} turned{at,profile:[[r,up]..]} plate{at,outline:[[x,up]..],thick,turn} sheet{ribs:[[[x,y,z]..]..],hem ragged|points} tuft{at,toward,long,many,wide} row{of:shape,many,step[] or ring,grow}. Few large clear shapes look better than many small ones; shapes that touch the body should reach a little into it.
A part that moves by itself: "joints":[{"name":"tailtip","on":"hips","at":[..],"does": still|sway|trail|beat|twitch|turn,"much":1}], then "on":"tailtip".
A thing instead of a person: "keep":true and parts; free shapes only, no ready pieces. Places go along its longest side from -50 (the grip of a weapon) to 50 (its point), then up, then ahead; what stands upright has its foot at -50. aura may have on: tip or root. Without keep the parts take the place of the thing. A plant or a building: [right, up, ahead], up from 0 at the ground to 100 at its top. A thing that wakes in the right hand has a second form with the same name and _awake.

bearing, at all times: lean, crouch 0..1, head[up,left,tilt], arms hang|forward|spread|folded, step 0.4..1.8, sway, stiff 0..1, float.
moves: these exist, name them in an act: bite drain embrace_throat carry_off lift_and_fly choke petrify_touch bless | rise_from_grave raise_dead command summon turn_to_mist turn_to_stone shed_skin swarm_out | howl hiss stalk pounce claw feed_kneel take_wing breathe_fire sing_lure shamble | raise_sword cast_out curse bow_down still_time prophesy. Write your own only for what is missing: {"name":{"ms":3000,"loop":false,"keys":[{"at":0..1,"lean","twist","side","hips":[..],"lift":up from the ground,"head":[..],"handL":[outward,up,ahead],"handR","footL","footR","turn":[..],"mouth":0..1,"eyes","wings","fists","joints":{},"ease":"snap"}],"with":{"place":[..],"facing":180,"keys":[..]},"sounds":[{"at":0.3,"name"}],"bursts":[{"at":0.3,"name"}]}}. with is what the other person does.
ways: which movement stands in for idle|walk|run|sleep|sit|fly|dead, such as {"walk":"stalk"}.
aura: [{"make": motes|embers|mist|smoke|drops|flakes|leaves|flies|ring|light|dark|trail|sparks|beam|mark|sky|map,"tone","on","much":0..1,"wide":metres,"way": up|down|out|in|round|still,"when": always|night|moving|called}]. One or two are enough.
bursts by name: blood soul mist dust light dark fire swarm sparks map, or an aura of yours that has a name and "when":"called".
sounds: [{"of": howl|growl|roar|hiss|shriek|moan|whisper|breath|heart|wings|song|buzz|hum|bell|click|grind|creak|clank|rumble|fire|whoosh|earth|gnaw|water,"pitch":0.4..2.2,"loud":0..1,"when": now and then|moving|near|called}]. Keep them soft.
end: {"how": falls|ash|mist|stone|light|crumbles|swarm}. change (how it comes and goes): {"how": grows|mist|fire|light|shadow|tears|swarm,"ms"}.

Example, somebody who drinks blood: {"tones":{"night":"#17131c","blood":"#7d0f1e"},"body":{"as":"person","skin":{"tone":"#e6e2e4","by":0.85},"pattern":{"kind":"veins","tone":"#4b2f55","size":9,"much":0.45},"eyes":{"tone":"#c4101c","glow":0.55,"pupil":"slit"},"hair":{"tone":"#15121a"},"cloth":{"main":"night","trim":"blood"}},"parts":[{"make":"fangs"},{"make":"claws","size":0.6,"tone":"#2a2026"},{"make":"coat","kind":"long","collar":"high","tone":"night","tip":"blood"}],"bearing":{"lean":-2,"head":[-4,0,0],"step":1.1,"sway":0.4},"aura":[{"make":"mist","tone":"#3a3040","much":0.3,"when":"night"}],"sounds":[{"of":"heart","loud":0.3,"when":"near"}],"end":{"how":"ash"},"change":{"how":"shadow","ms":2200}}`;
