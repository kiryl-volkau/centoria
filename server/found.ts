// Turns a board into a world exactly once. A board is data. The layouts of settlements live in board/.
import type { Calendar, Id, Quat, Vec3 } from '../shared/units.ts';
import { DAY, HOUR } from '../shared/units.ts';
import type { Look, ThingModel } from '../shared/scene.ts';
import { COVER } from '../shared/scene.ts';
import type { LanguageEngine, LanguageSpec } from '../shared/language.ts';
import type { ChronicleFilter } from '../shared/api.ts';
import { pineVillage } from './board/pine.ts';
import { Settler, type Anchor } from './board/settle.ts';
import { terraceVillage } from './board/terrace.ts';
import { forest, ruin } from './board/wild.ts';
import { DENSITY, PRESETS, extents, volume } from './catalog.ts';
import { Space } from './space.ts';
import { SCHEMA, type Edition, type GiftFamily, type Memory, type Meta, type Person, type Plant, type Store, type Structure, type Thing, type Tier } from './state.ts';
import { Terrain, type Land, type LandStyle } from './terrain.ts';
import type { Trade } from './trades.ts';
import { chance, clamp, dist2, hash, lerp, turn, yawQuat, yawTowards } from './util.ts';
import { speechAt } from './tongues.ts';
import { bloodFrom, giftFor, lookFor, yearsAt } from './peoples.ts';
import { shapeOf } from '../shared/races.ts';
import { inherited } from '../shared/looks.ts';
import { LOOKS } from './looks-switch.ts';

export interface Board {
  name: string; seed: string; calendar: Calendar; languages: LanguageSpec[];
  sites: { id: Id; label: string; x: number; z: number; radius: number; style: LandStyle; settled: boolean; language?: string; service?: string; offset?: [number, number]; bay?: number; /** Metres of gently level ground around the centre. */ core?: number; /** Seed of the endless land this place lies on. */ on?: string; /** What else a settlement keeps: a sparring ring and a wall to hang weapons on (terrace only), a raft by the landing. */ features?: ('ring' | 'arms' | 'raft' | 'sunk' | 'trees')[]; /** How far the whole plan is turned from north, in radians. */ turned?: number }[];
  households: { id: Id; name: string; site: Id; house: string }[];
  /** years may be a fraction for the very young. Parents and partners may only name people of the board, anybody else belongs into life and kin. */
  people: {
    id: Id; name: string; years: number; hoursTo18?: number; bears: boolean; site: Id; household: Id; kin?: string; caregivers?: Id[]; parents?: Id[]; partners?: Id[]; trade?: Trade; aim?: string;
    ties?: { to: Id; warmth: number; closeness: number; note?: string }[];
    /** Name of the building or plot where they usually work, such as "smithy" or "garden". */
    workplace?: string;
    /** Buildings on other islands that they have been to, such as "cair.pier". */
    beenTo?: Id[];
    dispositions: string[]; life: string[]; skills?: Record<string, number>; fluency?: Record<string, number>;
    memories?: { text: string; kind?: Memory['kind']; source?: Memory['source']; certainty?: number; salience?: number; cues?: string[]; /** How long ago in local years. */ yearsAgo?: number }[];
    carries?: { id?: Id; model: ThingModel; name?: string; keyOf?: string; seal?: string; text?: Id; material?: Thing['material']; mass?: number }[]; look?: Partial<Look>;
  }[];
  works: { id: Id; title: string; kind: string; site: Id; by: string; year: number; editions: { id: Id; label: string; author: string; year: number; language: string; text: string; basedOn?: Id; official?: boolean; sketch?: string }[] }[];
  things: { id?: Id; model: ThingModel; name?: string; place: string; text?: Id; lock?: string; locked?: boolean; keyOf?: string; owner?: Id; inscription?: string; special?: { kind: string; data: Record<string, unknown> }; portions?: number; count?: number; shape?: Thing['shape']; material?: Thing['material']; mass?: number; /** Radians, only where it lies free. */ yaw?: number }[];
  groups: { id: Id; name: string; public: boolean; site: Id; year: number; note?: string; seal?: string; members: { person: Id; office?: string; year: number }[]; possessions?: Id[] }[];
  beings?: { id: Id; name: string; kind: 'warden' | 'creature'; role: string; place: string; range: number; language?: string; line?: string; phrase?: string }[];
  animals?: { id?: Id; kind: 'hen' | 'goat' | 'cat' | 'dog'; name: string; place: string; range?: number; bears?: boolean; /** Whom it follows. */ fondOf?: Id[] }[];
  /** Earlier generations buried here. */
  graves?: { site: Id; name: string; year: number }[];
  /** daysAgo takes the place of year for what happened lately. */
  prehistory?: { year?: number; daysAgo?: number; text: string; filter: Exclude<ChronicleFilter, 'all'>; site?: Id; certainty?: 'recorded' | 'claimed' | 'uncertain'; people?: Id[] }[];
  /** Ceiling for births. Without it 48. */
  maxPopulation?: number;
  /** Extra people per settled site for a long observation. Only read at founding. */
  larger?: { people: Board['people'] };
}

const UPRIGHT: Quat = [0, 0, Math.SQRT1_2, Math.SQRT1_2];
const FAMILIES: GiftFamily[] = ['air', 'heat', 'bond', 'echo'];
export function drawGift(seed: string, person: Id, stage: 'birth' | 'adult'): { family: GiftFamily; tier: Tier } {
  const r = chance(seed, person, stage, 'tier');
  return { family: FAMILIES[Math.floor(chance(seed, person, stage, 'family') * 4)]!, tier: r < 0.6 ? 'bronze' : r < 0.88 ? 'silver' : r < 0.98 ? 'gold' : 'legendary' };
}

const GARMENTS: [string, string][] = [['#4F6A52', '#D5AE65'], ['#7A4A35', '#F0E2C4'], ['#3E5A66', '#C98B4E'], ['#8A6A3E', '#2F4A44'], ['#5B4A66', '#D9C9A0'], ['#A55A41', '#EAD9B5'], ['#5E6F45', '#B5583C'], ['#2F4D57', '#D8B872']];
export function lookOf(seed: string, id: Id, bears: boolean, parents: Look[] = [], base: 'pine' | 'terrace' = 'pine'): Look {
  const c = (k: string): number => chance(seed, id, k);
  const mix = (k: 'skin' | 'hairHue' | 'hairDark' | 'eyeHue' | 'height' | 'build', free: number): number =>
    parents.length ? lerp(parents[Math.floor(c(k + 'p') * parents.length)]![k], free, 0.2 + 0.2 * c(k + 'm')) : free;
  let look: Look = {
    seed: hash(seed, id, 'look'), skin: mix('skin', base === 'pine' ? 0.15 + 0.35 * c('skin') : 0.35 + 0.4 * c('skin')),
    hairHue: mix('hairHue', 0.03 + 0.1 * c('hue')), hairDark: mix('hairDark', 0.25 + 0.7 * c('dark')), hairStyle: Math.floor(c('style') * 8),
    eyeHue: mix('eyeHue', c('eye')), height: mix('height', bears ? 1.56 + 0.18 * c('h') : 1.66 + 0.2 * c('h')), build: mix('build', 0.2 + 0.6 * c('b')),
    garment: GARMENTS[Math.floor(c('g') * GARMENTS.length)]!, beard: bears ? 0 : c('beard') > 0.45 ? 0.3 + 0.7 * c('beard2') : 0,
  }; const blood = bloodFrom(parents); if (LOOKS.on && parents.length) look = inherited(look, parents, c); return blood ? lookFor(look, blood, seed, id, bears, parents) : look;
}

export function newPerson(seed: string, input: { id: Id; name: string; named: boolean; island: Id; bornT: number; bears: boolean; look: Look; tongue: string; pos: Vec3; calendar: Calendar }): Person {
  const { id } = input, sound = input.look.blood && shapeOf(input.look.blood);
  return {
    ...input, lifespan: 68 + 26 * chance(seed, id, 'span'),
    voice: { seed: hash(seed, id, 'voice'), pitch: (input.bears ? 1.02 : 0.78) + 0.24 * chance(seed, id, 'pitch'), pace: (0.85 + 0.3 * chance(seed, id, 'pace')) * (sound ? sound.pace : 1), stage: 'adult', lower: !input.bears, ...(sound ? { tone: sound.pitch, throat: sound.throat } : {}) },
    dispositions: [], life: [], fluency: { [input.tongue]: 1 }, glossary: [], parents: [], caregivers: [], partners: [],
    gifts: [], yaw: 0, posture: 'stand', anim: 'idle', expression: 'neutral',
    body: { vitality: 100, energy: 88, food: 72, water: 78, warmth: 100, stress: 8, impairments: [], at: 0 }, skills: {}, hands: {},
    plan: [], interruptOn: [], since: [], outcome: [], heard: [], handles: {}, handleOf: {}, knows: {}, places: [], seen: {},
    mind: { need: true, decisions: 0, tokens: 0, rev: 1 }, asleep: false, alive: true,
  } as Person;
}

export function makeThing(id: Id, model: ThingModel, at: Vec3, extra: Partial<Thing> = {}): Thing {
  const p = PRESETS[model];
  const shape = extra.shape ?? p.shape, material = extra.material ?? p.material;
  return {
    id, model, name: p.name, shape, material, mass: extra.shape && extra.mass === undefined ? volume(shape) * DENSITY[material] : p.mass ?? volume(shape) * DENSITY[material],
    pos: at, quat: p.upright ? UPRIGHT : [0, 0, 0, 1], wet: 0, wear: 0, tint: (hash(id) % 1000) / 1000, rev: 1,
    ...(model === 'rope' ? { portions: 12 } : model === 'cord_reel' ? { portions: 30 } : model === 'fastener' ? { portions: 10 } : model === 'wire' ? { portions: 10 } : model === 'herb' ? { portions: 4 } : {}),
    ...(p.fixed ? { fixed: true } : {}), ...(p.holds ? { holds: p.holds } : {}), ...extra,
  };
}
/** Height of a thing's centre above the surface it rests on. */
export const rise = (t: { shape: Thing['shape']; model: ThingModel }): number => (PRESETS[t.model].upright ? extents(t.shape)[0] : extents(t.shape)[1]) / 2;

/** What somebody in a trade has practised, before the board says otherwise. */
const PRACTICE: Record<string, Record<string, number>> = {
  gardener: { growing: 38, timber: 6 }, woodcutter: { timber: 40, joining: 12 }, carpenter: { joining: 38, timber: 20, measuring: 16 }, weaver: { weaving: 40, measuring: 8 }, cook: { cooking: 40, growing: 8 }, healer: { care: 40, growing: 12 }, teacher: { teaching: 34, writing: 32, reckoning: 20 }, fisher: { fishing: 36, weaving: 10 },
  potter: { shaping: 38, measuring: 6 }, smith: { smithing: 38, measuring: 12, wiring: 8 }, herder: { care: 14, herding: 36 }, 'keeper of records': { writing: 38, reckoning: 18 }, 'clock keeper': { measuring: 32, wiring: 24, smithing: 12 }, mender: { joining: 26, weaving: 16, wiring: 12 }, storyteller: { music: 26, writing: 16 }, priest: { writing: 28, teaching: 20, care: 16, music: 14 }, guard: { fighting: 32, timber: 6 },
};
const WORKPLACE: Record<string, string> = { gardener: 'garden', carpenter: 'workshop', weaver: 'loomhouse', cook: 'kitchen', healer: 'hall', teacher: 'school', fisher: 'pier', smith: 'smithy', herder: 'pen', 'keeper of records': 'hall', 'clock keeper': 'clockroom', mender: 'workshop', priest: 'hall', guard: 'hall' };
const BEASTS = { hen: { height: 0.42, build: 0.4, range: 6 }, goat: { height: 0.85, build: 0.5, range: 7 }, cat: { height: 0.3, build: 0.3, range: 25 }, dog: { height: 0.6, build: 0.5, range: 35 } };
const agoOf = (years: number): string => (years < 0.3 ? 'a few days ago' : years < 0.9 ? 'earlier this year' : years < 1.8 ? 'last year' : years < 12 ? `${Math.round(years)} years ago` : 'long ago');

export function found(store: Store, board: Board, source: 'public' | 'private', language: LanguageEngine): Terrain {
  const seed = board.seed, cal = board.calendar, year = cal.daysPerYear * DAY;
  const lands: Land[] = board.sites.map((s) => ({ id: s.id, style: s.style, x: s.x, z: s.z, cx: s.x + (s.offset?.[0] ?? 0), cz: s.z + (s.offset?.[1] ?? 0), radius: s.radius, ...(s.bay !== undefined ? { bay: s.bay } : {}), ...(s.settled || s.core ? { core: s.core ?? (s.style === 'pine' ? 50 : 44) } : {}), ...(s.on !== undefined ? { on: s.on } : {}) }));
  const terrain = new Terrain(hash(seed, 'terrain'), lands, new Map());
  const meta: Meta = {
    schema: SCHEMA, board: { name: board.name, source, seed, foundedWall: Date.now() }, calendar: cal, t: 0, seq: 0, order: 0,
    sites: board.sites.map((s) => ({ id: s.id, label: s.label, x: s.x, z: s.z, radius: s.radius, style: s.style, settled: s.settled, ...(s.service ? { service: s.service } : {}), snow: 0, wetness: 0.25, names: [] })),
    languages: board.languages,
    limits: { decisionsPerRun: 0, decisionsPer5h: 0, tokensPerRun: 0, concurrentDecisions: 2, localConcurrency: 3, maxPopulation: board.maxPopulation ?? 48, stopAtT: null, stopAtWall: null },
    usage: { decisions: 0, tokensIn: 0, tokensOut: 0 }, runUsage: { decisions: 0, tokens: 0 }, ackSeq: 0, ackT: 0, ackWall: Date.now(), away: false,
    serviceCursor: {}, generations: {}, geo: { lands, pads: [], paths: [] }, dug: {}, holds: [], population: 0, names: [],
  };
  store.meta = meta;
  // Only what is a name in it, such as in "the echo in the cliffs". Its plain words belong to every tongue.
  const called = (label: string): void => { for (const n of label.split(/\s+/)) if (/^\p{Lu}/u.test(n) && !/^(?:The|An?|Of|In|On|At|By)$/.test(n)) store.addName(n); };
  for (const x of [...board.people, ...(board.beings ?? []), ...(board.animals ?? []), ...(board.graves ?? [])]) called(x.name);
  for (const s of board.sites) called(s.label);

  const anchors = new Map<string, Anchor>(), beds = new Map<Id, Id>();
  const site = (id: Id): Board['sites'][number] => { const s = board.sites.find((x) => x.id === id); if (!s) throw new Error('Board names an unknown site ' + id); return s; };
  for (const s of board.sites) {
    const v = new Settler({ store, terrain, board, site: s, anchors, beds });
    if (s.settled) { const view = s.style === 'terrace' ? terraceVillage(v) : pineVillage(v); if (view) meta.opening ??= view; }
    else if (s.style === 'ruin') ruin(v); else if (s.style === 'forest') forest(v);
    if (s.on === undefined) growWild(store, terrain, lands.find((l) => l.id === s.id)!, seed);
  }

  // Written works, then their physical copies.
  for (const w of board.works) {
    store.put('work', { id: w.id, title: w.title, kind: w.kind, madeT: (w.year - cal.firstYear) * year, by: w.by, island: w.site, readers: [] });
    for (const e of w.editions) {
      const author = board.people.find((p) => p.name === e.author);
      store.put('edition', { id: e.id, work: w.id, label: e.label, author: e.author, ...(author ? { authorId: author.id } : {}), t: (e.year - cal.firstYear) * year, ...(e.basedOn ? { basedOn: e.basedOn } : {}), official: !!e.official, lang: e.language, surface: language.render(e.language, e.text), ...(e.sketch ? { sketch: e.sketch } : {}) } satisfies Edition);
    }
  }
  let n = 0;
  const thing = (model: ThingModel, at: Vec3, extra: Partial<Thing> = {}): Thing => store.put('thing', makeThing(extra.id ?? 'th_' + hash(seed, 'board', model, ++n).toString(36) + n, model, at, extra));
  const placed = (place: string): Anchor => { const a = anchors.get(place); if (!a) throw new Error('Board names an unknown place ' + place); return a; };
  const laid = new Map<string, number>();
  for (const b of board.things) for (let i = 0; i < (b.count ?? 1); i++) {
    const a = placed(b.place);
    const extra: Partial<Thing> = {
      ...(b.id ? { id: b.id + (i ? '_' + i : '') } : {}), ...(b.name ? { name: b.name } : {}), ...(b.text ? { text: { edition: b.text } } : {}), ...(b.lock ? { lock: { key: b.lock, locked: b.locked ?? true } } : {}),
      ...(b.keyOf ? { keyOf: b.keyOf } : {}), ...(b.owner ? { owner: b.owner } : {}), ...(b.inscription ? { inscription: b.inscription } : {}), ...(b.special ? { special: b.special.kind === 'guarded' ? { kind: 'guarded', data: { ...b.special.data, home: placed(String(b.special.data.home)).container } } : structuredClone(b.special) } : {}), ...(b.portions ? { portions: b.portions } : {}), ...(b.shape ? { shape: b.shape } : {}), ...(b.material ? { material: b.material } : {}), ...(b.mass ? { mass: b.mass } : {}),
    };
    if (a.container) thing(b.model, [...a.pos], { ...extra, inside: a.container });
    else {
      // Things left on the same table lie beside one another.
      const base = [...store.t.thing.values()].find((o) => o.pos === a.pos), k = laid.get(b.place) ?? 0, t = thing(b.model, [...a.pos], extra), room = base ? Math.max(0, extents(base.shape)[0] / 2 - 0.2) : 1.2; laid.set(b.place, k + 1);
      const off = base ? Math.min(room, 0.32 * Math.ceil(k / 2)) * (k % 2 ? 1 : -1) : 0.4 * k, yaw = base ? 2 * Math.atan2(base.quat[1], base.quat[3]) : 0, [ox, oz] = turn(off, base ? 0.1 : 0, yaw);
      t.pos = [a.pos[0] + ox, a.pos[1] + (base ? extents(base.shape)[1] / 2 : 0) + rise(t), a.pos[2] + oz]; if (b.yaw && !base) t.quat = yawQuat(b.yaw);
    }
  }

  for (const h of board.households) store.put('household', { id: h.id, name: h.name, home: h.site + '.' + h.house, members: board.people.filter((p) => p.household === h.id).map((p) => p.id), island: h.site });
  const byId = new Map(board.people.map((p) => [p.id, p])), age = (b: Board['people'][number]): number => (b.hoursTo18 !== undefined ? 18 - b.hoursTo18 / (24 * cal.daysPerYear) : b.years);
  const structures = store.t.structure, homeOf = (b: Board['people'][number]): Structure => { const h = board.households.find((x) => x.id === b.household), st = h && structures.get(h.site + '.' + h.house); if (!st) throw new Error('Board gives no house to ' + b.id); return st; };
  /** Parents come first, because children take after them. */
  const ordered: Board['people'] = [], add = (b: Board['people'][number], depth = 0): void => { if (ordered.includes(b)) return; if (depth < 9) for (const x of b.parents ?? []) { const q = byId.get(x); if (!q) throw new Error('Board names an unknown parent ' + x); add(q, depth + 1); } ordered.push(b); };
  for (const b of board.people) add(b);
  for (const b of ordered) {
    const s = site(b.site), home = homeOf(b), years = age(b), whole = Number.isInteger(b.years), parents = b.parents ?? [];
    const up = parents.map((x) => store.t.person.get(x)!.look), base = lookOf(seed, b.id, b.bears, up, s.style === 'terrace' ? 'terrace' : 'pine'), blood = b.look?.blood ?? base.blood;
    const look = { ...(blood && !base.blood ? lookFor(base, blood, seed, b.id, b.bears, []) : base), ...b.look };
    // The board counts by ripeness, the calendar of a long-lived people is longer.
    const span = (y: number): number => yearsAt(blood, y) * year, bornT = b.hoursTo18 !== undefined ? Math.round(b.hoursTo18 * HOUR - span(18)) : Math.round(-span(b.years + (whole ? 0.1 + 0.8 * chance(seed, b.id, 'birthday') : 0)));
    if (years >= 55) look.hairDark = Math.min(look.hairDark, 0.2);
    const p = newPerson(seed, { id: b.id, name: b.name, named: true, island: b.site, bornT, bears: b.bears, look, tongue: s.language!, pos: [...home.pos], calendar: cal });
    p.home = home.id; p.yaw = home.yaw; p.lifespan = Math.max(p.lifespan, b.years + 6);
    p.voice.stage = years < 12 ? 'child' : years < 18 ? 'youth' : years < 60 ? 'adult' : 'elder';
    Object.assign(p, { dispositions: b.dispositions, life: b.life, skills: { ...(b.trade ? PRACTICE[b.trade] : {}), ...b.skills }, parents, partners: [...new Set([...(b.partners ?? []), ...board.people.filter((q) => q.partners?.includes(b.id)).map((q) => q.id)])], caregivers: b.caregivers ?? (years < 16 ? parents : []) });
    if (b.kin) p.kin = b.kin; if (b.trade) p.trade = b.trade; if (b.aim) p.aim = b.aim; const bed = beds.get(b.id); if (bed) p.bed = bed;
    p.fluency = b.fluency ?? { [s.language!]: speechAt(years) };
    if (b.ties?.length) p.ties = Object.fromEntries(b.ties.map((t) => { if (!byId.has(t.to)) throw new Error('Board ties ' + b.id + ' to an unknown person ' + t.to); return [t.to, { warmth: t.warmth, closeness: t.closeness, t: 0, ...(t.note ? { note: t.note } : {}) }]; }));
    Object.assign(p.body, { energy: 80 + 14 * chance(seed, b.id, 'e'), food: 58 + 16 * chance(seed, b.id, 'f'), water: 62 + 18 * chance(seed, b.id, 'w'), stress: 4 + 14 * chance(seed, b.id, 's') });
    for (const stage of ['birth', 'adult'] as const) { const g = stage === 'birth' || b.hoursTo18 === undefined && b.years >= 18 ? giftFor(blood, seed, b.id, stage, drawGift(seed, b.id, stage)) : undefined; if (g) p.gifts.push({ ...g, drawnT: stage === 'birth' ? bornT : Math.round(bornT + span(18)), stage, readyT: 0 }); }
    // The smallest know nobody by name, toddlers their household, everybody else the village.
    if (years >= 1) for (const q of board.people) if (q.site === b.site && q.id !== b.id && (years >= 3 || q.household === b.household || parents.includes(q.id))) p.knows[q.id] = q.name;
    for (const t of b.ties ?? []) p.knows[t.to] ??= byId.get(t.to)!.name;
    if (years >= 3) p.places = placesOf(p, b.workplace ?? (b.trade && WORKPLACE[b.trade]), b.beenTo);
    if (years < 3) p.mind.need = false;
    store.put('person', p);
    for (const [i, m] of (b.memories ?? []).entries()) { const ago = Math.min(m.yearsAgo ?? Math.min(1 + i, years * 0.6), Math.max(0, years - 0.1)); store.put('memory', { id: b.id + '.m' + i, person: b.id, when: agoOf(ago), t: Math.round(-year * ago), text: m.text, kind: m.kind ?? 'belief', source: m.source ?? 'upbringing', certainty: m.certainty ?? 0.8, salience: m.salience ?? 0.6, cues: m.cues ?? [] }); }
    // A weapon hangs on the back, loose, so that a hand can take it and the engine counts it. Everything else is worn.
    for (const c of b.carries ?? []) { const arm = ['sword', 'spear', 'bow', 'club', 'shield'].includes(c.model) && !p.hands.back; const t = thing(c.model, [...p.pos], { ...(c.id ? { id: c.id } : {}), ...(c.name ? { name: c.name } : {}), ...(c.keyOf ? { keyOf: c.keyOf } : {}), ...(c.seal ? { special: { kind: 'seal', data: { group: c.seal } } } : {}), ...(c.text ? { text: { edition: c.text } } : {}), ...(c.material ? { material: c.material } : {}), ...(c.mass ? { mass: c.mass } : {}), owner: b.id, ...(arm ? {} : { attached: true }), held: { person: b.id, slot: 'back' } }); if (arm) p.hands.back = t.id; }
  }
  /** Home and work first, empty houses last. Only the first two dozen fit into a thought. */
  function placesOf(p: Person, work?: string, beenTo: Id[] = []): Person['places'] {
    const far = beenTo.map((x) => { const st = structures.get(x); if (!st) throw new Error('Board names an unknown place ' + x); return { id: st.id, name: `${st.name} of ${site(st.island).label}`, x: st.pos[0], z: st.pos[2] }; });
    const taken = new Set(board.households.map((h) => h.site + '.' + h.house));
    const rank = (st: Structure): number => (st.id === p.home ? 0 : st.id === p.island + '.' + work ? 1 : st.kind !== 'house' ? 2 : taken.has(st.id) ? 3 : 4);
    return [...structures.values()].filter((st) => st.island === p.island && !['banner', 'ruin_wall', 'grave'].includes(st.kind)).map((st) => ({ st, r: rank(st) })).sort((a, b) => a.r - b.r).slice(0, 24 - far.length).map(({ st }) => ({ id: st.id, name: st.name, x: st.pos[0], z: st.pos[2] })).concat(far);
  }
  for (const g of board.groups) store.put('group', { id: g.id, name: g.name, public: g.public, foundedT: (g.year - cal.firstYear) * year, island: g.site, members: g.members.map((m) => ({ person: m.person, ...(m.office ? { office: m.office } : {}), sinceT: (m.year - cal.firstYear) * year })), possessions: g.possessions ?? [], ...(g.note ? { note: g.note } : {}), ...(g.seal ? { seal: g.seal } : {}) });

  const space = new Space(store, terrain);
  for (const b of board.beings ?? []) {
    const a = placed(b.place);
    const look = lookOf(seed, b.id, false); look.height = b.kind === 'warden' ? 2.3 : 0.9;
    const p = newPerson(seed, { id: b.id, name: b.name, named: true, island: b.place.split('.')[0]!, bornT: -400 * year, bears: false, look, tongue: b.language ?? '', pos: [...a.pos], calendar: cal });
    if (a.inside) p.inside = a.inside;
    p.fluency = b.language ? { [b.language]: 1 } : {}; p.mind.need = false; p.lifespan = 1e9;
    p.being = { kind: b.kind, role: b.role, home: [...a.pos], range: b.range, energy: 100, nextT: 0, echoes: [], ...(b.line ? { line: b.line } : {}), ...(b.phrase ? { phrase: b.phrase } : {}) };
    store.put('person', p);
  }
  for (const [i, b] of (board.animals ?? []).entries()) {
    const a = placed(b.place), k = BEASTS[b.kind], id = b.id ?? 'an_' + hash(seed, b.kind, i).toString(36), island = b.place.split('.')[0]!, bears = b.bears ?? (b.kind === 'hen' || b.kind === 'goat' || chance(seed, id, 'b') < 0.5), look = lookOf(seed, id, bears); look.height = k.height; look.build = k.build;
    const angle = i * 2.4, far = 0.8 + 0.5 * (i % 4), pos = space.stand(a.pos[0] + Math.cos(angle) * far, a.pos[2] + Math.sin(angle) * far, 4) ?? [a.pos[0], a.pos[2]];
    const p = newPerson(seed, { id, name: b.name, named: true, island, bornT: Math.round(-year * (1 + 3 * chance(seed, id, 'age'))), bears, look, tongue: '', pos: [pos[0], space.ground(pos[0], pos[1]), pos[1]], calendar: cal });
    p.fluency = {}; p.mind.need = false; p.lifespan = 1e9; p.yaw = chance(seed, id, 'yaw') * 6.283; const st = space.insideOf(pos[0], pos[1]); if (st) p.inside = st.id;
    p.being = { kind: b.kind, role: 'a ' + b.kind, home: [...p.pos], range: b.range ?? k.range, energy: 100, nextT: 0, echoes: [] };
    if (b.fondOf) p.ties = Object.fromEntries(b.fondOf.map((x) => [x, { warmth: 0.7, closeness: 0.7, t: 0 }]));
    store.put('person', p);
    for (const q of board.people) if (q.site === island && age(q) >= 2) store.t.person.get(q.id)!.knows[id] = `${b.name} the ${b.kind}`;
  }
  settleIn(store, space, seed, ordered.map((b) => store.t.person.get(b.id)!), (p) => age(byId.get(p.id)!));
  meta.population = board.people.length;

  // Prehistory carries its own dates and stays separate from what play later records.
  const dated = (board.prehistory ?? []).map((e) => ({ e, t: Math.round(e.daysAgo !== undefined ? -e.daysAgo * DAY : ((e.year ?? cal.firstYear) - cal.firstYear) * year) })).sort((a, b) => a.t - b.t);
  for (const { e, t } of dated) {
    meta.t = Math.min(0, t);
    const s = e.site ? site(e.site) : undefined;
    store.emit({ kind: 'history.recorded', filter: e.filter, text: e.text, certainty: e.certainty ?? 'claimed', ...(e.people ? { people: e.people } : {}), ...(s ? { site: s.id, pos: [s.x, terrain.height(s.x, s.z), s.z] } : {}) });
  }
  meta.t = 0;
  store.emit({ kind: 'world.founded', filter: 'operator', text: `The board "${board.name}" was founded with ${board.people.length} people. The clock is paused.` });
  meta.ackSeq = meta.seq;
  meta.dug = Object.fromEntries(terrain.dug);
  return terrain;
}

/** A plausible dawn: the smallest in their cots with somebody near, others at table, by the hearth, at the door or already on their way. */
function settleIn(store: Store, space: Space, seed: string, people: Person[], age: (p: Person) => number): void {
  const taken: [number, number][] = [...store.t.person.values()].filter((p) => p.being).map((p) => [p.pos[0], p.pos[2]]), seats = new Set<Id>(), done = new Set<Id>();
  const stand = (p: Person, x: number, z: number, room: Id | undefined, to?: [number, number]): boolean => {
    for (let i = 0; i < 40; i++) {
      const r = i * 0.09, a = i * 2.4 + 6.28 * chance(seed, p.id, 'spot'), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, f = space.footing(px, pz);
      if ((f !== 1 && f !== 3) || space.insideOf(px, pz)?.id !== room || taken.some(([u, v]) => Math.hypot(u - px, v - pz) < 0.75)) continue;
      p.pos = [px, space.ground(px, pz), pz]; if (room) p.inside = room; else p.inside = undefined; p.yaw = to ? yawTowards(to[0] - px, to[1] - pz) : 6.283 * chance(seed, p.id, 'yaw'); taken.push([px, pz]); done.add(p.id); return true;
    }
    return false;
  };
  const top = (t: Thing): number => t.pos[1] + extents(t.shape)[1] / 2;
  const homes = new Map<Id, Person[]>(); for (const p of people) { const l = homes.get(p.home!); if (l) l.push(p); else homes.set(p.home!, [p]); }
  for (const [id, folk] of homes) {
    const st = store.t.structure.get(id)!, within = [...store.t.thing.values()].filter((t) => !t.inside && !t.held && space.insideOf(t.pos[0], t.pos[2])?.id === id), table = within.find((t) => t.model === 'table'), hearth = within.find((t) => t.model === 'hearth');
    for (const p of folk) if (age(p) < 3) {
      const cot = store.t.thing.get(p.bed ?? ''); if (!cot) continue;
      p.pos = [cot.pos[0], top(cot), cot.pos[2]]; p.yaw = st.yaw; p.posture = 'lie'; p.anim = 'idle'; p.seat = cot.id; p.inside = id; done.add(p.id);
      if (age(p) < 1 || chance(seed, p.id, 'nap') < 0.4) { p.asleep = true; p.anim = 'sleep'; }
      const near = folk.filter((q) => !done.has(q.id) && age(q) >= 14 && (p.parents.includes(q.id) || p.caregivers.includes(q.id))).sort((a, b) => Number(b.bears) - Number(a.bears))[0] ?? folk.find((q) => !done.has(q.id) && age(q) >= 14);
      const [ox, oz] = turn(0.1, -1.05, st.yaw); if (near) stand(near, cot.pos[0] + ox, cot.pos[2] + oz, id, [cot.pos[0], cot.pos[2]]);
    }
    const stools = within.filter((t) => t.model === 'stool');
    folk.filter((p) => !done.has(p.id)).sort((a, b) => hash(seed, a.id, 'dawn') - hash(seed, b.id, 'dawn')).forEach((p, i) => {
      const way = age(p) < 7 ? [0, 0, 1][i % 3]! : (i + hash(seed, id, 'first')) % 5, sit = (): boolean => {
        const s = stools.find((t) => !seats.has(t.id)); if (!s) return false; seats.add(s.id); p.pos = [s.pos[0], top(s), s.pos[2]]; p.seat = s.id; p.posture = 'sit'; p.inside = id; if (table) p.yaw = yawTowards(table.pos[0] - s.pos[0], table.pos[2] - s.pos[2]); taken.push([s.pos[0], s.pos[2]]); done.add(p.id); return true;
      };
      const fire = (): boolean => !!hearth && ((): boolean => { const [ox, oz] = turn(0, -1.1, st.yaw); return stand(p, hearth.pos[0] + ox, hearth.pos[2] + oz, id, [hearth.pos[0], hearth.pos[2]]); })();
      const step = (): boolean => { const d = st.doors[0]!, [ox, oz] = turn(d.offset + 0.9 * (i % 2 ? 1 : -1), -st.d / 2 - 1.6, st.yaw); return stand(p, st.pos[0] + ox, st.pos[2] + oz, undefined); };
      const out = (): boolean => { const w = store.t.structure.get(p.places.find((x) => x.id !== p.home)?.id ?? ''); if (!w || !p.trade) return false; const k = dist2(w.pos, st.pos) || 1, x = lerp(st.pos[0], w.pos[0], Math.min(0.75, 1 - 5 / k)), z = lerp(st.pos[2], w.pos[2], Math.min(0.75, 1 - 5 / k)); return stand(p, x, z, undefined, [w.pos[0], w.pos[2]]); };
      const all = [sit, fire, step, out, sit]; for (let k = 0; k < 5; k++) if (all[(way + k) % 5]!()) return;
      stand(p, st.pos[0], st.pos[2], id);
    });
  }
}

export const CROPS: Partial<Record<Plant['kind'], { days: number; yields: number; gives: string }>> = {
  greens: { days: 1.5, yields: 1, gives: 'greens' }, roots: { days: 2.5, yields: 2, gives: 'roots' }, grain: { days: 3, yields: 3, gives: 'grain' }, flax: { days: 3, yields: 1, gives: 'flax fibre' },
  berries: { days: 2, yields: 3, gives: 'berries' }, herb: { days: 2, yields: 1, gives: 'herbs' }, reeds: { days: 2, yields: 1, gives: 'reeds' },
};

/** Trees and wild plants for one land. Deterministic, so unvisited coast costs nothing until somebody nears it. */
export function growWild(store: Store, terrain: Terrain, land: Land, seed: string): void {
  const density = { pine: 1, forest: 1.15, terrace: 0.22, ruin: 0.18, cliff: 0.2 }[land.style];
  const step = 4.6, r = land.radius * 1.2, clear = land.core ? land.core + 4 : 33, built = [...store.t.structure.values()].filter((s) => s.island === land.id);
  let i = 0;
  for (let x = land.cx - r; x < land.cx + r; x += step) for (let z = land.cz - r; z < land.cz + r; z += step) {
    i++;
    const c = (k: string): number => chance(seed, land.id, i, k);
    const px = x + step * 0.8 * c('x'), pz = z + step * 0.8 * c('z');
    const h = terrain.height(px, pz);
    if (h < 1.25 || terrain.slope(px, pz) > 0.9 || terrain.onPath(px, pz) || terrain.cover(px, pz) >= COVER.floor || terrain.cover(px, pz) === COVER.soil) continue;
    const core = land.wild || land.style === 'forest' || land.style === 'cliff' ? 99 : Math.hypot(px - land.x, pz - land.z);
    if (built.some((s) => Math.hypot(px - s.pos[0], pz - s.pos[2]) < Math.hypot(s.w, s.d) / 2 + 1.2)) continue;
    if (core < clear || terrain.onPath(px + 2, pz) || terrain.onPath(px, pz + 2)) { if (core > 12 && c('bush') < 0.09) add('bush'); continue; }
    // The bay stays open to the village.
    if (land.bay !== undefined && Math.cos(Math.atan2(px - land.cx, -(pz - land.cz)) - land.bay) > 0.93) continue;
    const forest = terrain.cover(px, pz) === COVER.forest ? 1 : 0.42;
    const v = c('v');
    if (v < 0.62 * density * forest) add(land.style === 'terrace' || land.style === 'cliff' ? (c('k') < 0.6 ? 'birch' : 'bush') : c('k') < 0.88 ? 'pine' : 'birch');
    else if (v > 0.965) add('berries'); else if (v > 0.94) add('herb'); else if (v > 0.9) add(land.style === 'terrace' ? 'flax' : 'bush'); else if (h < 1.7 && v > 0.8) add('reeds');
    function add(kind: Plant['kind']): void {
      store.put('plant', { id: 'pl_' + hash(seed, land.id, i).toString(36) + '_' + i, kind, island: land.id, x: px, z: pz, y: h, yaw: c('yaw') * 6.283, scale: 0.7 + 0.75 * c('scale'), growth: 1, ripe: !!CROPS[kind], plantedT: 0, ripeT: 0, yields: CROPS[kind]?.yields ?? 0 });
    }
  }
}
