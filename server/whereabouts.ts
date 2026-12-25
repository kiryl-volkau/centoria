// What somebody knows about the place they live in: which buildings there are, what is in them, who works there and how far it is.
// Everything here is a fact that a neighbour could tell. What was just asked about comes first and in full, the rest in a few words.
import { DAY, MINUTE, type Id, type Vec3 } from '../shared/units.ts';
import type { ThingModel } from '../shared/scene.ts';
import type { Person, Structure } from './state.ts';
import type { Digging } from './delve.ts';
import type { World } from './world.ts';
import { tripOf } from './crossing.ts';
import { dist2 } from './util.ts';

type Topic = 'computer' | 'reading' | 'wood' | 'iron' | 'cloth' | 'food' | 'school' | 'prayer' | 'water' | 'healing' | 'animals' | 'sea' | 'fighting' | 'time' | 'graves' | 'castle' | 'mill' | 'below' | 'away';
/** What people call a thing when they ask for it, in both real languages. A stranger's word for it may be one nobody here uses. */
const ASKED: Record<Topic, RegExp> = {
  computer: /\b(?:computers?|internet|networks?|online|web|wi-?fi|desks?|screens?|machines?|e-?mails?|mail|letters?|programs?|apps?|sites?|pc|laptop|phone)\b|комп\p{L}{0,3}тер|ин?тернет|(?<!\p{L})(?:сет[ьи]|вайфай|комп|почт\p{L}*|письм\p{L}*|сайт\p{L}*)(?!\p{L})|экран|машин|программ|телефон/iu,
  reading: /\b(?:librar(?:y|ies)|books?|read(?:ing)?|writings?|records?|scripture)\b|библиот|книг|читат|почита|чтени|(?<!\p{L})(?:запис|писани)/iu,
  wood: /\b(?:wood|timber|carpenters?|tools?|workshop|saw|build)\b|мастерск|плотник|столяр|инструмент|пил[аиу]|дерев/iu, iron: /\b(?:smith(?:y|s)?|iron|forge|anvil|metal|sword|knife|knives)\b|кузн|желез|наковал|меч|нож/iu,
  cloth: /\b(?:cloth(?:es|ing)?|weav(?:e|er|ers|ing)|loom|coat)\b|ткан|ткач|одежд|станок/iu, food: /\b(?:food|eat|meals?|bread|hungry|cook|kitchen|dinner)\b|(?<!\p{L})(?:ед[аыу]|есть хо|поес|куша|хлеб|кухн|голод|повар)/iu,
  school: /\b(?:schools?|teach(?:er|ers)?|learn|lessons?)\b|школ|учител|учит|урок/iu, prayer: /\b(?:shrine|pray(?:er|ers)?|god|gods|priests?|church(?:es)?|temple|chapel|altar)\b|молит|молел|святил|храм|церк|часовн|алтар|священ|жрец/iu,
  water: /\b(?:water|wells?|drink|thirsty)\b|колод|(?<!\p{L})(?:вод[аыеу]|пить|попит)/iu, healing: /\b(?:heal(?:er|ers|ing)?|doctors?|ill|sick|hurt|medicine|herbs?)\b|лекар|врач|болен|больн|болит|лечи/iu,
  animals: /\b(?:animals?|goats?|hens?|eggs?|milk|herder)\b|живот|(?<!\p{L})(?:коз|кур|яйц|молок|пастух)/iu, sea: /\b(?:sea|fish(?:er|ing)?|boats?|raft|pier|shore|islands?)\b|рыб|лодк|плот(?!\p{L}*ник)|пристан|причал|берег|остров|(?<!\p{L})мор[ея]/iu,
  fighting: /\b(?:fight(?:ing|er)?|guards?|weapons?|warriors?|spar)\b|драк|дерут|оруж|воин|страж|боец/iu, time: /\b(?:clocks?|time|bell)\b|(?<!\p{L})(?:час[ыо]|врем|колокол)/iu,
  graves: /\b(?:graves?|graveyards?|cemeter(?:y|ies)|churchyards?|burials?|bur(?:y|ied)|funerals?|dead|died|tombs?)\b|кладбищ|погост|могил|хорон|покойн|м[её]ртв|(?<!\p{L})умер(?!енн)/iu,
  castle: /\b(?:castles?|fort(?:ress)?|gatehouse|towers?|dungeons?|prison|jail)\b|(?<!\p{L})зам(?:ок|к[аеиуо]\p{L}*)(?!\p{L})|крепост|башн|тюрьм|темниц/iu, mill: /\b(?:mills?|millers?|flour)\b|мельни|(?<!\p{L})мук[аиу](?!\p{L})/iu,
  below: /\b(?:(?:an?|any|the|your|old) mine|mines|mining|caves?|caverns?|shafts?|underground|ruins?|crypts?)\b|шахт|рудник|пещер|подземел|склеп|руин|развалин/iu, away: /\b(?:villages?|towns?|cit(?:y|ies)|settlements?)\b|деревн|деревен|пос[её]л|(?<!\p{L})город/iu,
};
/** Somebody who does not know the place asks for all of it. */
const ANYTHING = /\bwhere\b|\bwhat (?:is|else|places|can|do you have|is there)\b[^.?!]*\b(?:here|there|village|place|around|have|do)\b|\bshow me\b|\blost\b|\bwhich way\b|(?<!\p{L})(?:где|куда|покажи|проведи|заблуди\p{L}*)(?!\p{L})|что (?:тут|здесь|у вас|есть|а)|что есть/iu;
const TRADE: Record<string, Topic> = { carpenter: 'wood', mender: 'wood', woodcutter: 'wood', smith: 'iron', weaver: 'cloth', cook: 'food', gardener: 'food', teacher: 'school', priest: 'prayer', healer: 'healing', herder: 'animals', hunter: 'animals', fisher: 'sea', guard: 'fighting', 'clock keeper': 'time', 'keeper of records': 'reading', storyteller: 'reading' };
/** Trades that are tied to one kind of room. The others are where their work takes them. */
const BENCH: Record<string, Topic> = { carpenter: 'wood', mender: 'wood', smith: 'iron', weaver: 'cloth', cook: 'food', teacher: 'school' };
const DOES: Partial<Record<ThingModel, [Topic, string]>> = { saw: ['wood', 'wood is cut and joined there'], anvil: ['iron', 'iron is worked there'], loom: ['cloth', 'cloth is woven there'], slate_board: ['school', 'children are taught there'], oven: ['food', 'bread is baked and meals are cooked there'] };
const KINDS: Partial<Record<Structure['kind'], [Topic, string]>> = { shrine: ['prayer', 'people pray there'], chapel: ['prayer', 'people pray there'], well: ['water', 'water is drawn there'], pier: ['sea', 'people fish there'], fence: ['food', 'food grows there'], library: ['reading', ''], belltower: ['time', 'its bell is heard everywhere'], mill: ['mill', 'grain is ground there'], smithy: ['iron', ''], kitchen: ['food', ''], school: ['school', ''], workshop: ['wood', ''], cells: ['castle', 'somebody can be locked up there'] };
/** What a castle is made of. Its smithy, well and chapel are places of their own. */
const PARTS: Partial<Record<Structure['kind'], string>> = { gatehouse: 'a gatehouse', bridge: 'a drawbridge', keep: 'a great hall', tower: 'towers', cells: 'cells', stable: 'a stable', rampart: 'walls' };
const DUG: Partial<Record<Digging['what'], string>> = { mine: 'the mine', crypt: 'the crypt', well: 'the new shaft for a well', passage: 'the passage under the ground', room: 'the room under the ground', hall: 'the hall under the ground' };
/** What lies in a crate of electrical parts, as people call it. */
const LOOSE: Partial<Record<ThingModel, string>> = { wire: 'wire', lamp: 'small lamps', switch: 'switches', battery: 'batteries', motor: 'motors', light_sensor: 'light cells', controller: 'small green boards with numbered posts' };
const list = (l: string[]): string => (l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l.at(-1) : l[0] ?? '');
const PRIVATE = new Set(['house', 'hut', 'grave', 'ruin_wall', 'ruin_hall', 'ruin_tower', 'archive', 'banner', 'rampart', 'bridge', 'road']);

interface Spot { st: Structure; topics: Set<Topic>; /** What it is there for, as against what can be found there too. */ main: Set<Topic>; /** What is done there, for anybody who has been in. */ holds: string[]; /** What there is to read, told to whoever asks. */ shelves: string[]; desk?: Id; /** A name for several things that are one place to people. */ name?: string; /** All that stands there under that name. */ all?: Structure[]; /** Part of something larger, and named only when it is asked for. */ of?: string }
const surveys = new WeakMap<World, Map<Id, { t: number; n: number; spots: Spot[] }>>();
/** What there is on one island that is everybody's, looked through again after a while. */
function survey(w: World, site: Id): Spot[] {
  let all = surveys.get(w); if (!all) surveys.set(w, (all = new Map())); const had = all.get(site), n = w.store.t.structure.size; if (had && had.n === n && w.now >= had.t && w.now - had.t < 30 * MINUTE) return had.spots;
  const lived = new Set(w.humans().map((q) => q.home)), spots = new Map<Id, Spot>(), here = [...w.store.t.structure.values()].filter((st) => st.island === site && (st.built ?? 1) >= 1);
  for (const st of here) {
    const castle = !!st.of && !!PARTS[st.kind] && here.filter((x) => x.of === st.of).length > 2 ? st.of : undefined; if (!castle && PRIVATE.has(st.kind) || st.kind === 'building' && lived.has(st.id)) continue;
    const k = st.kind !== 'shrine' && /\bring\b/.test(st.name) ? (['fighting', 'people practise fighting there'] as const) : st.kind === 'pen' ? (['animals', 'animals are kept there'] as const) : st.kind === 'shed' && /\bstore(?:house)?\b/.test(st.name) ? (['food', 'food and goods are kept there'] as const) : KINDS[st.kind];
    spots.set(st.id, { st, topics: new Set(k ? [k[0]] : []), main: new Set(), holds: k ? (k[1] ? [k[1]] : []) : st.plan ? [...new Set(st.plan.rooms.flatMap((r) => (r.use ? ['a ' + r.use] : [])))].slice(0, 4) : [], shelves: [], ...(castle ? { of: castle } : {}) });
  }
  // A castle is one place, found by its gate, and the graves that lie together are another.
  for (const g of w.store.t.raising.values()) { const parts = [...spots.values()].filter((s) => s.of === g.id), door = parts.find((s) => s.st.kind === 'gatehouse') ?? parts.find((s) => s.st.kind === 'keep') ?? parts[0]; if (door) spots.set(g.id, { st: door.st, name: g.name.replace(/^an? /, 'the '), topics: new Set(['castle']), main: new Set(['castle']), holds: ['it has ' + list([...new Set(parts.map((s) => PARTS[s.st.kind]!))])], shelves: [], all: parts.map((s) => s.st) }); }
  const yards: Structure[][] = []; for (const g of here) if (g.kind === 'grave') { const near = yards.filter((l) => l.some((x) => dist2(x.pos, g.pos) < 30)), one = [g, ...near.flat()]; for (const l of near) yards.splice(yards.indexOf(l), 1); yards.push(one); }
  for (const l of yards) spots.set('graves ' + l[0]!.id, { st: l.find((g) => g.holds) ?? l[0]!, ...(l.length > 1 ? { name: 'the graveyard' } : {}), topics: new Set(['graves']), main: new Set(['graves']), holds: [], shelves: [], all: l });
  const pages = new Map<Id, number>(); for (const t of w.store.t.thing.values()) if (t.text && t.inside && !t.restricted && !t.special) pages.set(t.inside, (pages.get(t.inside) ?? 0) + 1);
  for (const t of w.store.t.thing.values()) {
    if (t.held || t.gone || !(DOES[t.model] || t.model === 'monitor' || t.model === 'shelf' || t.model === 'crate')) continue; const s = spots.get(w.space.insideOf(t.pos[0], t.pos[2])?.id ?? ''); if (!s || s.st.keyed) continue;
    if (t.model === 'monitor') { s.desk = t.id; s.topics.add('computer'); s.main.add('computer'); continue; }
    if (t.model === 'shelf') { const k = pages.get(t.id) ?? 0, lends = /\blending\b/.test(t.name); if (lends) { s.main.add('reading'); s.holds.unshift(t.name + ', the library of this place, where books are borrowed' + (k ? '' : ', though all of them are out just now')); } if (k) s.shelves.push(k + (k > 1 ? ' writings' : ' writing') + ' on ' + t.name); if (lends || k > 2) s.topics.add('reading'); continue; }
    if (t.model === 'crate') { const loose = t.owner ? [] : Object.entries(LOOSE).flatMap(([k, n]) => (w.contents(t).some((x) => x.model === k) ? [n] : [])); if (loose.length > 2) s.holds.push('a crate of parts that belong to nobody stands there: ' + list(loose)); continue; }
    const [topic, what] = DOES[t.model]!; s.topics.add(topic); s.main.add(topic); if (!s.holds.includes(what)) s.holds.push(what);
  }
  const spots_ = [...spots.values()]; all.set(site, { t: w.now, n, spots: spots_ }); return spots_;
}

/** Whoever grew up here, or has made a home here and knows most people, knows their way about. A guest knows what they have seen. */
function settled(w: World, p: Person): boolean {
  if (tripOf(p)?.stage === 'guest' || !p.home || w.store.t.structure.get(p.home)?.island !== p.island) return false;
  const others = w.humans().filter((q) => q.id !== p.id && !q.visitor && q.island === p.island); return others.length < 3 || others.filter((q) => p.knows[q.id]).length / others.length > 0.5;
}
/** A guest keeps in mind what came into sight. */
export function sighted(w: World, p: Person, seen: Id[]): void { if (p.visitor || p.being || settled(w, p)) return; for (const x of seen) if (p.seen[x] === undefined) { p.seen[x] = w.now; w.touch(p); } }

/** What the last few lines in somebody's ear were about. */
function asked(w: World, p: Person): { topics: Set<Topic>; any: boolean; words: string } {
  const lines = p.heard.filter((h) => h.from !== p.id && (h.toMe || w.person(h.from)?.visitor) && w.now - h.t < 5 * MINUTE).slice(-3).map((h) => (h.lang === 'visitor' ? h.surface : w.language.understand(h.lang, h.surface, w.ear(p, h.lang)) ?? '')), words = lines.join(' \n ');
  return { topics: new Set(words ? (Object.keys(ASKED) as Topic[]).filter((k) => ASKED[k].test(words)) : []), any: ANYTHING.test(words), words };
}
const day = (ms: number): string => (ms < DAY * 0.7 ? 'today' : ms < DAY * 1.7 ? 'yesterday' : ms < 9 * DAY ? 'some days ago' : 'long ago');
const MACHINE = 'at the computer';
/** An aim that has to do with telling, asking, keeping or finding out brings back what the computer is to people here, as a question about it would. */
export const TELLS = /\b(?:writ(?:e|ing|ten)|record\w*|everybody|everyone|the whole village|announce\w*|spread the word|count\w*|lists?|messages?|warn\w*|remind\w*|stories|outliv\w*|be remembered)\b|запис|напис|опис|объяв|оповест|сообщ|(?<!\p{L})(?:всем|всех|каждому)(?!\p{L})|вс(?:ей|ю) деревн|чтобы (?:все|никто|каждый|помнили|знали)|сосчит|подсчит|списо?к|предупред|истори[юи]|пережив[её]т|после себя/iu;
/** Something a person means to do, or has wanted for years, that has to do with telling many people, with counting or with what is kept. */
export const matter = (p: Person): boolean => [p.aim, p.soul?.wish?.text].some((x) => !!x && TELLS.test(x));
/** The one machine of the village, as far as this person has had to do with it. */
function machine(w: World, p: Person, desk: Id | undefined, full: boolean): string[] {
  if (!desk) return []; const age = w.age(p), sat = p.routine?.last[MACHINE], used = sat !== undefined || (p.skills.computing ?? 0) > 0; if (age < 9) return ['a computer, a thing with a bright glass that grown people sit at'];
  const mine = used ? 'you last sat at it ' + (sat === undefined ? 'long ago' : day(w.now - sat)) : 'you have never sat at it yourself'; if (!full && !matter(p)) return ['the computer', mine];
  const often = w.humans().filter((q) => q.id !== p.id && q.island === p.island && p.knows[q.id] && w.now - (q.routine?.last[MACHINE] ?? -1e12) < 2.5 * DAY).sort((a, b) => b.routine!.last[MACHINE]! - a.routine!.last[MACHINE]!).slice(0, 2).map((q) => w.called(p, q)!);
  return ['the computer, the only one here', 'whoever sits down at it is on the small network of this place, with letters to people here, a page where everybody writes, things to read and programs', ...(used ? ['on it you only ever met people from here'] : []), mine, ...(often.length ? [list(often) + ' sat at it these days'] : [])];
}

/** What somebody can wrongly say is not here, though it is. */
const DENIED: Partial<Record<Topic, [string, string]>> = { computer: ['(?:computers?|networks?)', '(?:комп\\p{L}{0,3}тер\\p{L}*|сет[ьи])'], reading: ['librar(?:y|ies)', 'библиотек\\p{L}*'], school: ['schools?', 'школ\\p{L}*'], iron: ['smith(?:y|ies)', 'кузн\\p{L}*'], prayer: ['shrines?', 'святилищ\\p{L}*'], water: ['wells?', 'колод\\p{L}*'], graves: ['(?:graves?|graveyards?|cemeter(?:y|ies))', '(?:кладбищ\\p{L}*|могил\\p{L}*)'], castle: ['castles?', '(?:замк\\p{L}*|замок|крепост\\p{L}*)'], mill: ['mills?', 'мельниц\\p{L}*'] };
/** Only that there is none of it here at all. That it is shut, busy or not in some room may well be true. */
const NONE = new Map((Object.keys(DENIED) as Topic[]).map((k) => { const [en, ru] = DENIED[k]!, here = '(?! (?:of|in|at|on|near|inside|by|for) (?!this (?:world|village|place|island)|our |the village))'; return [k, new RegExp(
  '(?<!\\bI have )(?<!\\bI had )\\bno (?:such thing as (?:an? |the )?)?' + en + '\\b' + here + '|\\b' + en + ' (?:is|are) (?:gone|not here)\\b|\\b' + en + ' (?:does|do)(?: not|n[\'’]t) exist|(?:\\bnot|n[\'’]t|\\bcannot) (?:find|have|know of) (?:an?|any) ' + en + '\\b' + here
  + '|(?<!\\p{L})(?<!у меня )нет (?:тут |здесь |у нас |никак\\p{L}* )*' + ru + '(?!\\p{L})(?! (?:в|на|у) )|(?<!\\p{L})(?<!(?:в|на|у|от|для) )' + ru + ' (?:тут |здесь |у нас )?(?:нет|не существует)(?!\\p{L})', 'iu')]; }));
/** Which of the things that this person knows to be here a sentence says are missing. */
function denied(w: World, p: Person, text: string): Topic[] {
  let has: Set<Topic> | undefined; return [...NONE].filter(([k, no]) => no.test(text) && (has ??= new Set(survey(w, p.island).flatMap((s) => [...s.topics]))).has(k)).map(([k]) => k);
}
/** Whether words deny something that this person knows to stand here. */
export const untrue = (w: World, p: Person): (words: string) => boolean => (w.age(p) < 5 || !settled(w, p) ? () => false : (words) => denied(w, p, words).length > 0);
/** Words said or heard once that something is not here do not come to mind to somebody who knows where it stands. The record keeps them. */
export function mistaken(w: World, p: Person): (text: string) => boolean {
  const no = untrue(w, p); return (text) => { const m = /\b(?:said|asked|called out)\b[^"]*"(.*)"?$/s.exec(text); return !!m && no(m[1]!); };
}

/** Who lies there, the last to die first. That stands on the boards, and nobody has to have been at the burial. */
function lying(w: World, all: Structure[]): string[] {
  const dead = all.flatMap((g) => { const q = w.person(g.holds); return q && /^the grave of /.test(g.name) ? [q] : []; }).sort((a, b) => (b.diedT ?? 0) - (a.diedT ?? 0)), old = all.filter((g) => g.name.includes('old grave')).length, open = all.filter((g) => !g.holds && /\bopen\b/.test(g.name)).length;
  return ['the dead of this place are buried there', ...dead.slice(0, 4).map((q) => { const n = Math.floor((w.now - (q.diedT ?? w.now)) / w.year); return q.name + ' lies there, dead at ' + Math.floor(w.age(q, q.diedT)) + (n < 1 ? ', less than a year ago' : n === 1 ? ', a year ago' : ', ' + n + ' years ago'); }), ...(dead.length > 4 ? [dead.length - 4 + ' more lie there'] : []), ...(old ? ['some boards there can no longer be read'] : []), ...(open ? ['an open grave there is empty'] : [])];
}
/** Places in the order in which they matter now, each with what this person could say about it. */
export function whereabouts(w: World, p: Person): { id: Id; name: string; at: Vec3; about: string[] }[] {
  const at = w.at(p), age = w.age(p), ask = asked(w, p), knows = settled(w, p), wrong = new Set(age < 5 || !knows ? [] : p.heard.filter((h) => h.from === p.id).flatMap((h) => denied(w, p, w.language.understand(h.lang, h.surface, 1) ?? h.surface))), out: { id: Id; name: string; at: Vec3; about: string[]; rank: number }[] = [], had = new Set<Id>(), own = new Map(p.places.map((x) => [x.id, x.name]));
  const people = age < 5 ? [] : w.humans().filter((q) => q.id !== p.id && q.island === p.island && !q.visitor && p.knows[q.id] && w.age(q) >= 14);
  const spots = survey(w, p.island).filter((s) => { const d = dist2(s.st.pos, at); return age < 5 ? d < 40 && knows : knows || (s.all ?? [s.st]).some((x) => p.seen[x.id] !== undefined); }), said = ask.words.toLowerCase(), named = (n: string): boolean => said.includes(n.replace(/^the /, '').toLowerCase());
  for (const s of spots) {
    if (s.of && !named(s.st.name) && spots.some((x) => x.all?.includes(s.st))) continue; const its = s.name ?? s.st.name; if (s.topics.has('graves')) for (const g of s.all!) had.add(g.id);
    const d = dist2(s.st.pos, at), hit = [...ask.topics].some((k) => s.topics.has(k)) || named(its), about: string[] = [];
    if (age >= 5) {
      about.push(...machine(w, p, s.desk, hit && ask.topics.has('computer') || !!s.desk && d < 6 && ask.any), ...(s.topics.has('graves') ? (hit ? lying(w, s.all!) : ['the dead of this place are buried there']) : s.holds), ...(ask.topics.has('reading') ? s.shelves : []));
      if (hit && [...s.main].some((k) => wrong.has(k) && ask.topics.has(k))) about.splice(1, 0, 'a while ago you said there was none here, and that was not so');
      const crew = people.filter((q) => q.trade && BENCH[q.trade] && s.main.has(BENCH[q.trade]!) && (hit || d < 25)).slice(0, 3); if (crew.length) about.push('there ' + list(crew.map((q) => { const n = w.called(p, q)!; return n.endsWith(q.trade!) ? n : n + ' the ' + q.trade; })) + (crew.length > 1 ? ' work' : ' works'));
      if (hit) { const by = spots.filter((x) => x !== s && !x.of && !x.all && !s.all?.includes(x.st) && x.st.kind !== 'fence' && dist2(x.st.pos, s.st.pos) < 16).sort((a, b) => dist2(a.st.pos, s.st.pos) - dist2(b.st.pos, s.st.pos))[0]; if (by) about.push('it stands near ' + by.st.name); }
    }
    had.add(s.st.id); out.push({ id: s.st.id, name: s.name ? s.name : own.get(s.st.id) === undefined || own.get(s.st.id) === 'home' ? w.structureName(s.st, p) : own.get(s.st.id)!, at: s.st.pos, about, rank: (!hit ? 1000 : [...ask.topics].some((k) => s.main.has(k)) ? 0 : 300) + d });
  }
  // What was dug under the ground, for those who have been shown the way.
  if (age >= 5) for (const g of w.store.t.delve.values()) { const t = g.site === p.island && !g.home && DUG[g.what] && (g.known.includes(p.id) || g.crew.includes(p.id)) ? w.thing(['dv', g.id, 0, 'm' + g.kind].join('_')) : undefined; if (!t) continue; const d = dist2(t.pos, at), hit = ask.topics.has(g.what === 'crypt' ? 'graves' : g.what === 'well' ? 'water' : 'below') || ask.topics.has('below'); had.add(t.id); out.push({ id: t.id, name: DUG[g.what]!, at: t.pos, about: [...(g.begun ? ['it is only begun'] : []), ...(g.what === 'mine' ? ['stone is dug there'] : g.what === 'crypt' ? ['the dead are laid in its walls'] : []), ...(g.out.ore > 0 ? ['iron ore has come out of it'] : [])], rank: (hit ? 0 : 1000) + d }); }
  // Where somebody lives who was asked for by name.
  for (const q of people) if (q.named && q.home && !had.has(q.home) && ask.words.toLowerCase().includes(q.name.toLowerCase())) { const st = w.store.t.structure.get(q.home); if (!st || st.id === p.home) continue; had.add(st.id); out.push({ id: st.id, name: st.name, at: st.pos, about: [w.called(p, q)! + ' lives there'], rank: 500 }); }
  // Their own home and the names they gave. Of the graves the nearest, or whoever has buried many would know of nothing else.
  const site = new Map(w.store.meta.sites.map((s) => [s.id, s.label])); let graves = 0, asked_ = 0; for (const x of [...p.places].sort((a, b) => Math.hypot(a.x - at[0], a.z - at[2]) - Math.hypot(b.x - at[0], b.z - at[2]))) { if (had.has(x.id)) continue; const d = Math.hypot(x.x - at[0], x.z - at[2]), grave = w.store.t.structure.get(x.id)?.kind === 'grave' || /^the grave of /.test(x.name); const wanted = (named(site.get(x.id) ?? x.name) || ask.topics.has(grave ? 'graves' : site.has(x.id) ? 'away' : x.id.startsWith('dp_') ? 'below' : 'away') && (grave || site.has(x.id) || x.id.startsWith('dp_'))) && x.id !== p.island && asked_++ < 3; if (grave && !wanted && (d > 60 || graves++ > 1)) continue; out.push({ id: x.id, name: site.get(x.id) ?? x.name, at: [x.x, 0, x.z], about: [], rank: x.id === p.home ? 1000 : wanted ? 600 + d / 100 : grave ? 3000 + d : 1500 + d }); }
  out.sort((a, b) => a.rank - b.rank); const most = ask.any ? 16 : 10; return out.slice(0, most).map(({ rank: _r, ...x }) => x);
}
/** Who can do what, among the people somebody knows. One of each trade, or all of the trade that was asked for. */
export function crafts(w: World, p: Person): string | undefined {
  if (w.age(p) < 7) return undefined; const { topics } = asked(w, p), by = new Map<string, string[]>();
  for (const q of w.humans()) { const n = q.trade && q.id !== p.id && q.island === p.island && w.age(q) >= 14 ? w.called(p, q) : undefined; if (n) by.set(q.trade!, [...(by.get(q.trade!) ?? []), n.replace(' the ' + q.trade, '')]); }
  if (!by.size) return undefined; const first = [...by].filter(([t]) => topics.has(TRADE[t]!)), rest = [...by].filter(([t]) => !topics.has(TRADE[t]!));
  return 'People here who know a trade: ' + [...first.map(([t, l]) => t + ' ' + list(l.slice(0, 4))), ...rest.map(([t, l]) => t + ' ' + l[0])].join('; ') + '.';
}
