// What people know how to do beyond the everyday, and from whom they have it: at somebody's side, out of a book, from a thing taken apart, or by trying until it held.
// Nobody is born with any of it. When the last one who knows dies without a pupil, it is gone from that place until a page, a thing or patience brings it back.
import { DAY, HOUR, type Id } from '../shared/units.ts';
import type { Edition, Known, Person, Thing } from './state.ts';
import type { World } from './world.ts';
import { practise, practised } from './matter.ts';
import { GREAT_WORKS } from './plans.ts';
import { part } from './parts.ts';
import { findsOf, patienceOf, quickOf } from './wits.ts';
import { chance, clamp } from './util.ts';

/** Off, everybody can make everything as before, nothing is learned, forgotten or worn out by age, and an old world is left as it is. */
export const HANDING = { on: true };
/** Off, skills end where they always ended: no masters, techniques, duels, armour or orders. mastery.ts, forms.ts and knights.ts are all behind this one. */
export const MASTERY = part('mastery', 'CENTORIA_MASTERY');

/** A better way of doing something, found once and handed on like the craft itself. Factors on time and wear, share of yield on top. */
interface Find { name: string; line: string; mark: RegExp; time?: number; wear?: number; more?: number }
export interface Art {
  key: string; /** What somebody teaches, "smelting iron". */ doing: string; /** "smelt iron" */ to: string; skill: string; trades: string[];
  /** First names of the crafts that need it, from craft.ts. */ makes: string[]; /** Hours at a good hand's side until it is one's own. */ hours: number;
  /** The heart of it in writing. Whoever copies that sentence wrongly hands on nothing. */ line: string; mark: RegExp; /** Titles of older books that hold it. */ about?: RegExp; finds: Find[];
}
export const ARTS: Art[] = [
  { key: 'letters', doing: 'reading and writing', to: 'read and write', skill: 'writing', trades: ['teacher', 'keeper of records', 'priest', 'storyteller'], makes: [], hours: 9, line: 'Every sign stands for one sound, and the sounds said one after another are the word.', mark: /sign stands for one sound/, about: /\bletters\b|reader|primer/i, finds: [] },
  { key: 'cloth', doing: 'weaving cloth', to: 'weave cloth', skill: 'weaving', trades: ['weaver'], makes: ['cloth'], hours: 8, line: 'Hang the warp straight on the loom, pass the weft over and under, and beat every row close.', mark: /pass the weft over and under/, about: /\bloom\b|weaving|\bcloth\b/i, finds: [
    { name: 'soaking the flax twice', line: 'Soak the flax twice and let it dry between, then the thread runs without breaking.', mark: /soak the flax twice/i, time: 0.86 }, { name: 'weaving with a damp thread', line: 'Keep the weft damp, and the cloth comes out close and lasts longer.', mark: /keep the weft damp/i, wear: 0.6 }] },
  { key: 'clothes', doing: 'sewing clothes', to: 'sew clothes', skill: 'weaving', trades: ['weaver', 'mender'], makes: ['garment'], hours: 5, line: 'Cut the cloth to the shoulder first and fold every edge twice before you sew it.', mark: /cut the cloth to the shoulder/i, about: /sewing|garment/i, finds: [{ name: 'waxing the thread', line: 'Draw the thread over wax, and it slips through the cloth.', mark: /thread over wax/i, time: 0.88 }] },
  { key: 'nets', doing: 'knotting nets', to: 'knot nets', skill: 'weaving', trades: ['fisher', 'weaver'], makes: ['net'], hours: 4, line: 'Knot every mesh over the same stick, two fingers wide, and pull each knot wet.', mark: /every mesh over the same stick/, about: /\bknots?\b|\bnets?\b/i, finds: [{ name: 'doubling the edge of a net', line: 'Double the cord along the edge, for that is where a net tears.', mark: /double the cord along the edge/i, wear: 0.6 }] },
  { key: 'pottery', doing: 'shaping and firing pots', to: 'shape and fire pots', skill: 'shaping', trades: ['potter'], makes: ['jar', 'cooking pot', 'bowl', 'firing'], hours: 8, line: 'Press the air out of the clay, build the wall in rings, and let it dry in the shade before it sees the fire.', mark: /build the wall in rings/, about: /\bclay\b|potter|\bbowls\b/i, finds: [
    { name: 'mixing sand into the clay', line: 'Mix a handful of fine sand into the clay, and it does not crack in the heat.', mark: /fine sand into the clay/, wear: 0.55 }, { name: 'turning the pot on a round stone', line: 'Set the pot on a round stone and turn it with the foot, then both hands are free.', mark: /turn it with the foot/, time: 0.8 }] },
  { key: 'joinery', doing: 'joining wood', to: 'join wood', skill: 'joining', trades: ['carpenter', 'mender'], makes: ['stool', 'bench', 'table', 'shelf', 'bed', 'cot', 'chest', 'box'], hours: 8, line: 'Cut the peg a little too large, dry it by the fire, and drive it into the hole while the board is still green.', mark: /drive it into the hole/, about: /\bjoints?\b|carpent|timber work/i, finds: [
    { name: 'cutting joints like a dove’s tail', line: 'Cut the end of the board wide like the tail of a dove, and it cannot be pulled out.', mark: /like the tail of a dove/, wear: 0.55 }, { name: 'marking both boards at once', line: 'Lay both boards on one another and mark them with one stroke, so nothing is measured twice.', mark: /mark them with one stroke/, time: 0.85 }] },
  { key: 'bows', doing: 'making bows', to: 'make bows and arrows', skill: 'joining', trades: ['carpenter', 'hunter', 'guard'], makes: ['bow', 'arrows'], hours: 5, line: 'Take wood that grew slowly, leave the outer ring whole on the back, and shave the belly until both ends bend alike.', mark: /shave the belly/, about: /\bbows?\b/i, finds: [{ name: 'drying the stave in smoke', line: 'Hang the stave in the smoke for a season before you shave it.', mark: /stave in the smoke/, wear: 0.6 }] },
  { key: 'flutes', doing: 'making flutes', to: 'make flutes', skill: 'joining', trades: ['storyteller', 'carpenter'], makes: ['flute'], hours: 3, line: 'Burn the holes with a hot needle, the first a hand from the end and each next one a thumb further.', mark: /burn the holes with a hot needle/i, about: /\bflutes?\b/i, finds: [] },
  { key: 'smelting', doing: 'smelting iron', to: 'smelt iron', skill: 'smithing', trades: ['smith'], makes: ['iron bar'], hours: 7, line: 'Lay rusty earth and charcoal in turns, keep the fire closed and fed with wind until the lump glows white, and beat the dross out of it at once.', mark: /charcoal in turns/, about: /\biron\b|smith|\bore\b/i, finds: [{ name: 'giving the fire a second mouth', line: 'Give the fire a second mouth on the other side, and it takes half the wind.', mark: /second mouth on the other side/, time: 0.8 }, { name: 'roasting the ore first', line: 'Roast the ore in an open fire first, and the iron comes out cleaner.', mark: /roast the ore/i, time: 0.9, wear: 0.7 }] },
  { key: 'forging', doing: 'forging tools', to: 'forge tools', skill: 'smithing', trades: ['smith'], makes: ['axe', 'hammer', 'handsaw', 'hoe', 'spade', 'knife', 'needle'], hours: 9, line: 'Heat it bright red, never white, draw the edge out from the thick end, and cool it in one movement.', mark: /draw the edge out/, about: /\biron\b|smith|\banvil\b/i, finds: [
    { name: 'packing the edge in charcoal', line: 'Pack the edge in charcoal dust and leave it glowing for half a night, and it stays sharp.', mark: /edge in charcoal dust/, wear: 0.5 }, { name: 'striking with two hammers', line: 'Let a second one strike with the great hammer while you hold and turn.', mark: /strike with the great hammer/, time: 0.82 }] },
  { key: 'blades', doing: 'forging swords', to: 'forge swords and spearheads', skill: 'smithing', trades: ['smith'], makes: ['sword', 'iron spear'], hours: 7, line: 'Fold the bar and weld it seven times, and leave the back soft when you harden the edge.', mark: /weld it seven times/, about: /\bswords?\b|\bblades?\b/i, finds: [{ name: 'painting the back with clay', line: 'Paint the back with clay before you cool it, and it bends where it used to break.', mark: /paint the back with clay/i, wear: 0.5 }] },
  ...(MASTERY.on ? [{ key: 'armour', doing: 'making armour', to: 'make helmets and armour', skill: 'smithing', trades: ['smith'], makes: ['iron cap', 'closed helmet', 'ring coat', 'plate armour', 'leather cap', 'leather jerkin', 'padded coat'], hours: 6, line: 'Join every ring through four others, and let the shoulders carry the weight, not the neck.', mark: /every ring through four others/, about: /\barmour\b|\bhelmets?\b/i, finds: [{ name: 'letting the plates slide on straps', line: 'Hang the plates on straps so that each slides over the next, and the arm stays free.', mark: /each slides over the next/, wear: 0.6 }] } satisfies Art] : []),
  { key: 'lanterns', doing: 'making lanterns', to: 'make lanterns', skill: 'smithing', trades: ['smith', 'clock keeper', 'mender'], makes: ['lantern'], hours: 4, line: 'Leave air holes below and above the flame, never beside it, and bend the hood over the upper ones.', mark: /bend the hood over/, about: /lantern|\blamps?\b/i, finds: [{ name: 'riveting the hood', line: 'Rivet the hood and do not solder it, for the solder runs.', mark: /rivet the hood/i, wear: 0.6 }] },
  { key: 'paper', doing: 'making paper', to: 'make paper and ink', skill: 'writing', trades: ['keeper of records', 'teacher', 'priest'], makes: ['paper', 'ink'], hours: 4, line: 'Beat flax and rags to a pulp, lift it out of the water on a sieve, and press the sheets between cloths.', mark: /lift it out of the water on a sieve/, about: /\bpaper\b|\bink\b/i, finds: [{ name: 'sizing the sheets with bone broth', line: 'Brush the sheets with thin bone broth, and the ink does not run.', mark: /thin bone broth/, wear: 0.6 }] },
  { key: 'binding', doing: 'binding books', to: 'bind books', skill: 'writing', trades: ['keeper of records', 'teacher'], makes: ['book'], hours: 3, line: 'Fold the sheets in fours, sew them through the fold onto two cords, and lace the cords into the boards.', mark: /sew them through the fold/, about: /bookbind|binding/i, finds: [] },
  { key: 'bread', doing: 'baking bread', to: 'bake bread', skill: 'cooking', trades: ['cook'], makes: ['bread'], hours: 3, line: 'Knead flour and water until it lets go of the hands, keep a piece of the old dough back, and bake it on the hot stone.', mark: /piece of the old dough/, about: /\bbread\b|baking|\bovens?\b/i, finds: [{ name: 'leaving the dough overnight', line: 'Leave the dough standing overnight, and the same flour makes more bread.', mark: /dough standing overnight/, more: 0.12 }] },
  { key: 'cheese', doing: 'making cheese', to: 'make cheese', skill: 'cooking', trades: ['cook', 'herder'], makes: ['cheese'], hours: 3, line: 'Warm the milk no hotter than your hand, add sour whey, cut what sets, and press it under a stone.', mark: /press it under a stone/, about: /cheese|\bgoats?\b|\bmilk\b/i, finds: [{ name: 'rubbing the rind with salt', line: 'Rub the rind with salt every other day.', mark: /rub the rind with salt/i, more: 0.1 }] },
  { key: 'drying', doing: 'drying and smoking food', to: 'dry and smoke food', skill: 'cooking', trades: ['cook', 'fisher'], makes: ['dried food'], hours: 3, line: 'Cut it as thin as a finger, hang it where smoke or wind goes through, and turn it before the evening damp.', mark: /as thin as a finger/, about: /smok(?:e|ing)|drying|preserv/i, finds: [{ name: 'salting the fish before smoking it', line: 'Salt it for a night first, then less of it is lost.', mark: /salt it for a night/i, more: 0.08 }] },
  { key: 'herbs', doing: 'healing with herbs', to: 'heal with herbs', skill: 'care', trades: ['healer'], makes: [], hours: 8, line: 'Boil the cloth before you bind the wound, crush the round grey leaf fresh, and change it morning and evening.', mark: /crush the round grey leaf/, about: /\bherbs?\b|remed|medicine|\bleaves\b|healing/i, finds: [{ name: 'washing wounds with boiled salt water', line: 'Wash the wound with salt water that has boiled, before anything else.', mark: /salt water that has boiled/, more: 0.35 }] },
];
/** What it takes to raise something large. Nobody has it until somebody finds it out. */
if (GREAT_WORKS.on) ARTS.push(
  { key: 'stone', doing: 'dressing stone', to: 'dress stone', skill: 'masonry', trades: [], makes: [], hours: 8, line: 'Cut a line along the bed of the stone, set the wedges in it, and strike them one after another until it opens.', mark: /set the wedges in it/, about: /\bstonework\b|masonry|quarry/i, finds: [{ name: 'laying every course by a stretched cord', line: 'Stretch a cord for every course and lay no stone above it.', mark: /stretch a cord for every course/i }] },
  { key: 'plans', doing: 'drawing plans', to: 'draw plans', skill: 'masonry', trades: [], makes: [], hours: 6, line: 'Draw every wall as thick as a man is long for each three storeys it carries, and put the stairs where the wall turns.', mark: /put the stairs where the wall turns/, about: /\bplans? of\b/i, finds: [] },
);
/** The same hearts where people write Russian, and the words in titles and talk that mean the craft. The sentences themselves stand in the page's list of lines. */
const IN_RUSSIAN: Record<string, [mark: RegExp, about?: RegExp]> = {
  letters: [/знак значит один звук/i, /грамот|букв|азбук|чтени/i],
  cloth: [/уток то сверху, то снизу/i, /ткан|ткать|ткач|полотн|станк/i],
  'cloth.0': [/вымочи лён дважды/i],
  'cloth.1': [/держи уток влажным/i],
  clothes: [/раскрои ткань по плечу/i, /шить|шитьё|шитье|одежд/i],
  'clothes.0': [/нить через воск/i],
  nets: [/ячейку на одной и той же палочке/i, /узл|узел|сети|сетей/i],
  'nets.0': [/пусти верёвку вдвое/i],
  pottery: [/выведи стенку кольцами/i, /глин|гончар|горш|посуд|миск/i],
  'pottery.0': [/горсть мелкого песка/i],
  'pottery.1': [/верти его ногой/i],
  joinery: [/вбей в отверстие/i, /плотни|столяр|соединени|соединять дерево/i],
  'joinery.0': [/как ласточкин хвост/i],
  'joinery.1': [/разметь их одной чертой/i],
  bows: [/строгай с внутренней стороны/i, /(?:^|[^а-яё])лук(?:и|ов|а|ом)?(?:[^а-яё]|$)|стрелы/i],
  'bows.0': [/заготовку в дыму/i],
  flutes: [/прожги отверстия раскалённой иглой/i, /флейт|дудк/i],
  smelting: [/уголь слоями/i, /желез|руды|руду|плави/i],
  'smelting.0': [/второе устье с другой стороны/i],
  'smelting.1': [/обожги руду/i],
  forging: [/оттягивай лезвие/i, /кузне|ковать|ковк|наковальн/i],
  'forging.0': [/лезвие угольной пылью/i],
  'forging.1': [/бьёт большим молотом/i],
  blades: [/провари её семь раз/i, /меч(?:и|ей|а|ом)|клинк|клинок/i],
  'blades.0': [/обмажь обух глиной/i],
  armour: [/каждое кольцо пропусти через четыре/i, /доспех|кольчуг|шлем/i],
  'armour.0': [/пластины на ремни/i],
  lanterns: [/загни колпак/i, /фонар|светильник/i],
  'lanterns.0': [/колпак приклепай/i],
  paper: [/подними её из воды на сите/i, /бумаг|чернил/i],
  'paper.0': [/костным отваром/i],
  binding: [/прошивай по сгибу/i, /перепл/i],
  bread: [/кусок старого теста/i, /хлеб|выпеч/i],
  'bread.0': [/тесто стоять на ночь/i],
  cheese: [/положи под камень/i, /сыр(?:а|е|у|ы|ом)?(?:[^а-яё]|$)|сыровар|молок|о козах/i],
  'cheese.0': [/натирай корку солью/i],
  drying: [/не толще пальца/i, /копчен|коптить|сушк|сушить|впрок/i],
  'drying.0': [/ночь в соли/i],
  herbs: [/разотри круглый серый лист/i, /травы|травам|травах|лечить|лечени|снадоб|целеб/i],
  'herbs.0': [/солёной водой, которая вскипела/i],
  stone: [/вставь в неё клинья/i, /каменотёс|каменотес|каменщик|тесать камень/i],
  'stone.0': [/натягивай шнур для каждого ряда/i],
  plans: [/лестницы ставь там, где стена поворачивает/i, /чертёж|чертеж|чертить планы/i],
};
/** Whether words mean this craft, for people who speak Russian. */
export const meansArt = (key: string, words: string): boolean => !!IN_RUSSIAN[key]?.[1]?.test(words);
interface Entry { art: Art; find?: Find; name: string; line: string; mark: RegExp; hours: number }
/** Nobody learns a trade in a season. This many times over is what the hours above come to beside ordinary work. */
const SLOW = 3.2;
const ALL = new Map<string, Entry>(ARTS.flatMap((a) => [[a.key, { art: a, name: a.doing, line: a.line, mark: a.mark, hours: a.hours * SLOW }], ...a.finds.map((f, i) => [a.key + '.' + i, { art: a, find: f, name: f.name, line: f.line, mark: f.mark, hours: 2 * SLOW }] as const)] as [string, Entry][]));
const BY_CRAFT = new Map(ARTS.flatMap((a) => a.makes.map((m) => [m, a] as const)));
export const entry = (key: string): Entry | undefined => ALL.get(key);
export const artOf = (craft: string): Art | undefined => BY_CRAFT.get(craft);
export const knows = (p: Person, key: string): boolean => !HANDING.on || !!p.visitor || !!p.arts?.[key];
/** Nobody has to be shown an everyday thing. */
export const mayMake = (p: Person, craft: string): boolean => { const a = artOf(craft); return !a || knows(p, a.key); };
export const literate = (p: Person): boolean => knows(p, 'letters');
/** Somebody who has learned any craft of this hand. The others only get as far as lending one. */
export const inHand = (p: Person, skill: string): boolean => { let any = false; for (const a of ARTS) if (a.skill === skill) { if (knows(p, a.key)) return true; any = true; } return !any; };
/** What the better ways somebody has learned do for one piece of work. */
export function boon(p: Person, key: string | undefined): { time: number; wear: number; more: number } { const out = { time: 1, wear: 1, more: 0 }; ALL.get(key ?? '')?.art.finds.forEach((f, i) => { if (!p.arts?.[key + '.' + i]) return; out.time *= f.time ?? 1; out.wear *= f.wear ?? 1; out.more += f.more ?? 0; }); return out; }

// ------------------------------------------------------------ who knows what
const homeOf = (w: World, p: Person): Id => w.store.t.structure.get(p.home ?? '')?.island ?? p.island;
const who = new WeakMap<World, { t: number; by: Map<string, Person[]> }>();
/** Everybody alive who knows it, in one place or anywhere. */
export function knowers(w: World, key: string, site?: Id): Person[] {
  let o = who.get(w); if (!o || w.now < o.t || w.now - o.t > 6 * HOUR) { who.set(w, (o = { t: w.now, by: new Map() })); for (const p of w.humans()) if (!p.visitor) for (const k in p.arts) { const l = o.by.get(k); if (l) l.push(p); else o.by.set(k, [p]); } }
  return (o.by.get(key) ?? []).filter((p) => p.alive && (!site || homeOf(w, p) === site));
}
/** What this one knows and that one does not. A better way means nothing to somebody without the craft. */
export const untaught = (from: Person, to: Person): string[] => Object.keys(from.arts ?? {}).filter((k) => ALL.has(k) && !to.arts?.[k] && (!k.includes('.') || !!to.arts?.[k.split('.')[0]!]));

/** What a lesson in the record was about: a craft of its own name, or else a plain skill, which is one word. */
export const craftSaid = (text: string, others: readonly string[] = []): string => [...[...ALL.values()].map((e) => e.name), ...others].find((x) => text.endsWith(' ' + x)) ?? text.split(' ').at(-1)!;
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** Time spent on learning one thing. It adds up over years, from whoever it comes, until it is their own. Returns true when that moment has come. */
export function learnArt(w: World, p: Person, key: string, hours: number, how: Known['how'], o: { from?: Person; of?: Id; name?: string } = {}): boolean {
  const e = ALL.get(key); if (!HANDING.on || !e || p.visitor || p.being || p.arts?.[key] || e.find && !p.arts?.[e.art.key] || hours <= 0) return false;
  const half = ((p.half ??= {})[key] ??= { h: 0, by: {} }); half.h += hours * (1 + 0.5 * practised(p, e.art.skill)) * quickOf(p, e.art.skill) * (how === 'book' || how === 'thing' ? patienceOf(p) : 1); if (o.from) half.by[o.from.id] = (half.by[o.from.id] ?? 0) + hours; w.touch(p); if (half.h < e.hours) return false;
  // They have it from whoever gave them most of it, though the last hour may have been with another.
  const main = Object.entries(half.by).sort((a, b) => b[1] - a[1])[0], from = main && main[1] >= 0.34 * half.h ? w.person(main[0]) : how === 'taught' ? o.from : undefined; delete p.half[key]; if (from) how = 'taught';
  const site = homeOf(w, p), gone = !knowers(w, key, site).length; (p.arts ??= {})[key] = { how, t: w.now, ...(from ? { from: from.id } : {}), ...(o.of && !from ? { of: o.of } : {}) }; who.delete(w);
  if ((p.skills[e.art.skill] ?? 0) < 10) practise(w, p, e.art.skill, 10 - (p.skills[e.art.skill] ?? 0));
  const thing = o.name ?? 'something old', mine = from ? cap(w.nameFor(p, from)) + ' taught me ' + e.name + '.' : how === 'book' ? 'I learned ' + e.name + ' out of ' + thing + '.' : how === 'thing' ? 'I took ' + thing + ' apart and saw how it is done: ' + e.name + '.' : 'Nobody showed me. I tried until it held: ' + e.name + '.';
  w.remember(p, mine, { kind: 'skill', salience: 0.75, cues: [e.art.skill, ...e.name.split(' ').filter((x) => x.length > 4), ...(from ? [w.nameFor(p, from)] : [])] }); w.tell(p, 'You know how it is done now: ' + e.name + '.');
  const text = from ? from.name + ' taught ' + p.name + ' ' + e.name : how === 'tried' ? p.name + ' found out ' + e.name + ' by trying' : p.name + ' learned ' + e.name + (how === 'book' ? ' from ' + thing : ' by taking ' + thing + ' apart');
  const work = how === 'book' && o.of ? w.store.t.edition.get(o.of)?.work ?? (w.store.t.work.has(o.of) ? o.of : undefined) : undefined;
  w.store.emit({ kind: from ? 'skill.taught' : gone && !e.find ? 'skill.found' : 'skill.learned', filter: 'knowledge', text, people: from ? [from.id, p.id] : [p.id], ...(how === 'thing' && o.of ? { things: [o.of] } : {}), ...(work ? { work } : {}), pos: w.at(p), site, witnesses: from?.alive ? [p.id, from.id] : [p.id] }); return true;
}
/** Good hands sometimes find a better way in the middle of ordinary work. */
export function improve(w: World, p: Person, craft: string): void {
  const a = artOf(craft); if (!HANDING.on || !a?.finds.length || p.visitor || !p.arts?.[a.key]) return; const keen = p.dispositions.some((d) => /curious|careful|proud|ambitious/.test(d)) ? 1.6 : 1; if (chance(p.id, w.now, 'better') > (a.skill === 'cooking' ? 0.004 : 0.045) * keen * findsOf(p) * practised(p, a.skill) ** 2) return;
  const open = a.finds.map((_, i) => a.key + '.' + i).filter((k) => !p.arts![k]), key = open[Math.floor(chance(p.id, w.now, 'which') * open.length)]; if (!key) return;
  // Where others do it already, one sees it from them long before finding it alone.
  if (knowers(w, key, homeOf(w, p)).length && chance(p.id, w.now, 'alone') > 0.12) return;
  const e = ALL.get(key)!, first = !knowers(w, key).length; p.arts[key] = { how: 'tried', t: w.now }; if (p.half) delete p.half[key]; who.delete(w); w.touch(p);
  w.remember(p, 'I found a better way of ' + a.doing + ': ' + e.name + '.', { kind: 'skill', salience: 0.8, cues: [a.skill, ...e.name.split(' ').filter((x) => x.length > 4)] }); w.tell(p, 'It goes better like this: ' + e.name + '.');
  w.store.emit({ kind: 'skill.improved', filter: 'knowledge', text: p.name + ' found a better way of ' + a.doing + ': ' + e.name + (first ? '' : ', as others had'), people: [p.id], pos: w.at(p), site: homeOf(w, p), witnesses: [p.id] });
}

// ------------------------------------------------------------ what a page or a thing gives away
const inside = new WeakMap<Edition, { of: string; keys: string[] }>();
/** What somebody can learn to do from this text. It stands or falls with the sentences that are really on the page. */
export function artsIn(w: World, e: Edition): string[] {
  const o = inside.get(e); if (o?.of === e.surface) return o.keys; const k = w.store.t.work.get(e.work), text = w.language.read(e.lang, e.surface).toLowerCase(), old = !!k && /^(?:book|recipes|sheet)$/.test(k.kind);
  const keys = [...ALL].filter(([key, x]) => x.mark.test(text) || !!IN_RUSSIAN[key]?.[0].test(text) || !x.find && old && (!!x.art.about?.test(k!.title) || meansArt(key, k!.title))).map(([key]) => key); inside.set(e, { of: e.surface, keys }); return keys;
}
/** An understood page, read by somebody who has the letters. */
export function studied(w: World, p: Person, e: Edition, name: string): void { if (HANDING.on) for (const k of artsIn(w, e)) if (!p.arts?.[k]) { const x = ALL.get(k)!; learnArt(w, p, k, x.hours * (0.1 + 0.2 * practised(p, x.art.skill)), 'book', { of: e.id, name }); } }
/** Which crafts made a thing, with the better ways of whoever made it. */
export function artsOf(w: World, t: Thing, craft: string | undefined): string[] { const a = craft ? artOf(craft) : undefined; if (!a) return []; const by = w.person(t.madeBy); return [a.key, ...a.finds.map((_, i) => a.key + '.' + i).filter((k) => !!by?.arts?.[k])]; }

// ------------------------------------------------------------ day by day
/** Years a text lasts on a dry shelf, by what it is written on. */
const LASTS: Partial<Record<Thing['model'], number>> = { sheet: 46, register: 75, book: 85 };
const days = new WeakMap<World, number>();
/** Once a day: paper ages, and what nobody in a place knows any more is noticed as gone. */
export function handedDay(w: World): void {
  if (!HANDING.on) return;
  const day = Math.floor(w.now / DAY); if (days.get(w) === day) return; days.set(w, day); const s = w.store, year = w.year / DAY, copies = new Map<Id, number>(), worn: Thing[] = [];
  for (const t of s.t.thing.values()) { const y = t.text && !t.gone && !t.fixed ? LASTS[t.model] : undefined; if (!y || !t.text) continue; const work = s.t.edition.get(t.text.edition)?.work ?? ''; copies.set(work, (copies.get(work) ?? 0) + 1); t.wear = clamp(t.wear + ((t.wet > 0.4 ? 6 : 1) * (0.7 + 0.6 * chance(t.id, 'paper'))) / (y * year), 0, 1); s.touch('thing', t.id); if (t.wear >= 1) worn.push(t); }
  for (const t of worn) { const work = s.t.edition.get(t.text!.edition)?.work ?? '', left = (copies.get(work) ?? 1) - 1; copies.set(work, left); const pos = w.posOfThing(t); s.emit({ kind: left ? 'text.crumbled' : 'text.lost', filter: 'knowledge', text: cap(t.name) + (left ? ' fell to pieces' : ' fell to pieces, and there is no other copy'), things: [t.id], ...(work ? { work } : {}), pos, site: w.space.islandOf(pos[0], pos[2]) }); w.destroy(t, 'crumbled with age'); }
  const before = s.meta.arts; if (!before) return;
  for (const l of s.meta.sites) { const now = known(w, l.id), had = before[l.id]; if (!had && !now.length) continue; if (had && w.humans().filter((p) => !p.visitor && homeOf(w, p) === l.id).length > 3) for (const k of had) if (!now.includes(k) && !k.includes('.')) {
    const last = [...s.t.person.values()].filter((p) => !p.alive && p.arts?.[k] && homeOf(w, p) === l.id).sort((a, b) => (b.diedT ?? 0) - (a.diedT ?? 0))[0], e = ALL.get(k)!; s.emit({ kind: 'skill.lost', filter: 'knowledge', text: last && w.now - (last.diedT ?? 0) < 3 * DAY ? 'With ' + last.name + ' died the last in ' + l.label + ' who knew ' + e.name : 'Nobody in ' + l.label + ' knows ' + e.name + ' any more', people: last ? [last.id] : [], pos: [l.x, 0, l.z], site: l.id }); }
    if (!had || had.length !== now.length || had.some((k, i) => k !== now[i])) { before[l.id] = now; } }
}
const known = (w: World, site: Id): string[] => { const out = new Set<string>(); for (const p of w.humans()) if (!p.visitor && homeOf(w, p) === site) for (const k in p.arts) out.add(k); return [...out].sort(); };

/** Worlds know from their first day who can do what. One that has lived without it gets it back from the trades and hands people really had, along the line of those who lived or worked side by side. Nothing of this enters the record. */
export function settleArts(w: World): void {
  const s = w.store; if (!HANDING.on || s.meta.arts) return; const Y = w.year, end = (p: Person): number => (p.alive ? w.now : p.diedT ?? w.now), all = [...s.t.person.values()].filter((p) => !p.being && !p.visitor).sort((a, b) => a.bornT - b.bornT);
  for (const p of all) {
    const grown = w.age(p, end(p)), first = p.bornT <= 0, arts: Record<string, Known> = (p.arts ??= {});
    for (const a of ARTS) {
      if (arts[a.key] || grown < 8) continue; const n = p.skills[a.skill] ?? 0, trade = !!p.trade && a.trades.includes(p.trade), home = ['bread', 'drying', 'nets', 'clothes'].includes(a.key);
      const can = a.key === 'letters' ? n >= 8 || first && grown > 14 && chance(w.seed, p.id, 'letters') < 0.75 : trade && grown > 15 || grown > 13 && n >= 24 && chance(w.seed, p.id, a.key, 'hand') < (home ? 0.45 : 0.22); if (!can) continue;
      // Somebody who knew it, was grown when they were young, and lived long enough beside them.
      const near = first && w.now < Y ? [] : all.filter((q) => q !== p && q.arts?.[a.key] && w.age(q, p.bornT) > 14 && end(q) > w.ripeAt(p, 11) && q.island === p.island), kin = (q: Person): number => (p.parents.includes(q.id) || p.caregivers.includes(q.id) ? 3 : q.home && q.home === p.home ? 1.5 : 0) + (p.knows[q.id] ? 2 : 0) + (q.trade && a.trades.includes(q.trade) ? 2 : 0) + chance(w.seed, p.id, q.id, a.key), from = near.sort((x, y) => kin(y) - kin(x))[0];
      arts[a.key] = { how: from ? 'taught' : 'before', t: Math.min(w.now, Math.round(w.ripeAt(p, Math.min(grown, (a.key === 'letters' ? 8 : 14) + 6 * chance(p.id, a.key, 'when'))))), ...(from ? { from: from.id, about: true as const } : {}) };
      a.finds.forEach((_, i) => { const k = a.key + '.' + i; if (from?.arts?.[k] ? chance(w.seed, p.id, k) < 0.7 : first && n >= 30 && chance(w.seed, p.id, k) < 0.18) arts[k] = { ...arts[a.key]! }; });
    }
    s.touch('person', p.id);
  }
  for (const t of s.t.thing.values()) if (t.text && !t.gone && !t.fixed && LASTS[t.model]) { t.wear = Math.max(t.wear, 0.05 + 0.6 * chance(t.id, 'age')); s.touch('thing', t.id); }
  s.meta.arts = Object.fromEntries(s.meta.sites.map((l) => [l.id, known(w, l.id)])); who.delete(w);
}
/** What a person can say about their own hands, for their own eyes. */
export function handsOf(w: World, p: Person): string[] {
  if (!HANDING.on) return [];
  const own = Object.entries(p.arts ?? {}).filter(([k]) => ALL.has(k)); if (!own.length && w.age(p) < 6) return []; const site = homeOf(w, p), out: string[] = [], craft = own.filter(([k]) => !k.includes('.') && k !== 'letters'); out.push(literate(p) ? 'You can read and write.' : 'You cannot read or write.');
  for (const [k, v] of craft.slice(0, 7)) { const q = w.person(v.from), better = own.filter(([x]) => x.startsWith(k + '.')).map(([x]) => ALL.get(x)!.name), alone = knowers(w, k, site).every((x) => x.id === p.id); out.push('You know how to ' + ALL.get(k)!.art.to + (q && p.knows[q.id] ? ', and have it from ' + p.knows[q.id] : v.how === 'book' ? ', and have it from a book' : v.how === 'thing' ? ', since you took one apart' : '') + (better.length ? '. You do it by ' + better.join(' and ') : '') + '.' + (alone ? ' You know of nobody else here who can.' : '')); } return out;
}
