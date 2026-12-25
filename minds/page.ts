// What of a moment goes on the page for a cloud mind, the same choice for either language.
// Whatever is the same for everybody stands in the book, which is part of the standing text and is cached. The page itself says nothing twice.
import { CALLED_UP, COMMITMENT_CUES, WITH_THEM } from './recall.ts';
import type { ActionSpec, Identity, MemoryItem, MindRequest, Observation, Ref, Seen, SeenPerson, Verb } from '../shared/mind.ts';
import { onlyOath } from './oaths.ts';
import { worn } from './plan.ts';
import { kindOf } from '../shared/wits.ts';

/** What any grown body does on an ordinary day. The rest is explained only to whoever could do it now, because the book must not tell of a computer to somebody who has never seen one. */
const EVERYDAY: ReadonlySet<Verb> = new Set<Verb>(['go', 'follow', 'turn', 'sit', 'lie_down', 'sleep', 'rest', 'wait', 'say', 'gesture', 'look', 'seek', 'groom', 'read', 'write', 'remember', 'take', 'put', 'give', 'open', 'close', 'use', 'hold', 'push', 'pull', 'carry', 'support', 'embrace', 'eat', 'drink', 'feed', 'gather', 'pour', 'kindle', 'douse', 'cut', 'shape', 'join', 'loosen', 'make', 'repair', 'build', 'clean', 'work', 'play', 'sing', 'propose', 'name', 'show_how', 'dwell', 'part', 'found_group', 'dispute', 'strike', 'guard', 'stand', 'guess_word']);
const GROWN_UP: ReadonlySet<Verb> = new Set<Verb>(['propose', 'found_group', 'dispute', 'strike', 'guard', 'dwell', 'part']);
const COMMON_WORK: ReadonlySet<string> = new Set(['resting', 'walking', 'keeping company', 'cleaning', 'cooking', 'gathering', 'fishing', 'gardening', 'woodcutting', 'carpentry', 'weaving', 'pottery', 'smithing', 'reading', 'playing', 'visiting a grave', 'minding the child', 'learning a trade']);
const THINGS = 12, SINCE = 8, SCRAPS = 3;
/** In a talk the other one and what is between the two fill the head. Of the rest a glance is enough, and it can be thought about right after. */
const TALK = { recall: 6, people: 4, things: 4, since: 3, places: 2, means: 150, said: 14, overheard: 2 } as const;
/** What people do while they talk. A reply has a book of its own with these alone. It is asked for so often that it stays known to the provider, and it is a good deal shorter. Everything else is still possible and only named. */
const TALKING: ReadonlySet<Verb> = new Set<Verb>(['say', 'gesture', 'look', 'go', 'follow', 'wait', 'sit', 'stand', 'embrace', 'support', 'give', 'take', 'put', 'work', 'play', 'sing', 'show_how', 'propose', 'strike', 'guard']);
/** Of somebody's life what has no bearing on a talk, unless the words bring it up. */
const ASIDE = /^At .+ you are (?:able|skilled|very skilled|as good)|^You (?:know how to|grasp new|learned|have often begun)|^New things do not come|^Your household has|^Today you|hours: \d|holds the castle|^You know .+?(?:, which you|, taught to you)|^(?:Ты умеешь (?!читать)|Ты схватываешь новое|Ты быстро схватываешь|Новое даётся|Сегодня ты|Умение: |Ты знаешь «|Ты часто начинал)|держит здесь замок/;
/** In a quiet moment what is near and what is theirs fill the head. It is a small part of the whole page and costs the dear minds a third of it. */
const QUIET = { recall: 6, people: 5, things: 6, around: 3, since: 4, places: 3, said: 6, overheard: 2, finds: 3, reading: 1500 } as const;
/** What an ordinary quarter of an hour is made of. Everything else that is possible stays possible and is named. */
const QUIETLY: ReadonlySet<Verb> = new Set<Verb>(['go', 'follow', 'sit', 'sleep', 'rest', 'wait', 'say', 'gesture', 'look', 'read', 'write', 'take', 'put', 'give', 'use', 'eat', 'drink', 'feed', 'gather', 'embrace', 'make', 'build', 'repair', 'clean', 'work', 'play', 'sing', 'show_how']);
/** What cannot be done by its name alone. An own art and a prayer come in quiet moments more than in others. */
const NEEDS_TELLING: ReadonlySet<Verb> = new Set<Verb>(['gift', 'answer', 'devise', 'pray']);
/** These stay on every page, because they are nobody else's. */
const THEIRS = /which you found yourself|собственная находка|^You can(?:not)? read|^Ты (?:не умеешь ни |умеешь )читать|^You are practised|^Рука у тебя набита|^You (?:owe|swore)/, FOUND = /which you found yourself|собственная находка/;
/** True of everybody here, or long settled. */
const SETTLED = /^Your people (?:are grown|take long)|^Твой народ|^У твоего народа взрослеют|castle here belongs to nobody|замок: никому не принадлежит|^You know some |^По-английски ты знаешь немного|^When somebody (?:comes of age|turns)|^Когда (?:кто-то становится|кому-то исполняется)|^The law here|^Закон здесь|rules here and asks|from lantern to lantern|от фонаря к фонарю|^You hold \d|^You carried water|^Ты носил/;
/** How their own people greet, thank and put things. It is of use only where somebody could hear it. */
const MANNERLY = /^Among your own you say|^The way of your people|^Среди своих говорят|^У твоего народа принято/;
/** Signs they have made out. Of use only with something written before them. */
const SIGNS = /^Words of the old writing/, WRITTEN = /paper|tablet|scroll|book|sign|lette|written|inscri|stone of/;
const COMING = / comes into view, |теперь (?:его|её|их) видно/;
/** Somebody's word, given or received. It holds until it is kept. */
const VOWED = /\b(?:my word|(?:his|her|their) word|swore|vowed|promised|owes?)\b/;
const root = (w: string): string => w.toLowerCase().replaceAll('ё', 'е').slice(0, 5), roots = (s: string): Set<string> => new Set((s.match(/\p{L}{4,}/gu) ?? []).map(root));
/** These are explained in full even in the middle of a talk: whoever is asked to show a gift, or offered something, has to know how. */
const TOLD: ReadonlySet<Verb> = new Set<Verb>(['gift', 'answer']);
const WHERE = /\bwhere\b|\bhow (?:do|can) i get\b|\bway to\b|(?<!\p{L})(?:где|куда|откуда|дорог\p{L}*|пройти|отвед\p{L}*|провод\p{L}*|покаж\p{L}*)(?!\p{L})/iu;
/** The first sentences of an explanation, as many as fit. */
const inShort = (s: string, max: number): string => { if (s.length <= max) return s; const l = s.split(/(?<=[.!?]) /); let out = l[0]!; for (const x of l.slice(1)) { if (out.length + x.length + 1 > max) break; out += ' ' + x; } return out; };

export interface Work { name: string; means: string }
export interface Page {
  who: Identity;
  /** How they speak, which stands beside the state they are in and not among the facts of their life. */
  voice: string[];
  /** Of their life what the words just said bring up. */
  called: string[];
  /** What they have already said more than once in this talk, and how often. */
  again: { words: string; times: number }[];
  reading?: Observation['reading'];
  recall: MemoryItem[]; people: SeenPerson[];
  /** more: how many of the same kind lie further on. */
  things: (Seen & { more?: number })[];
  places: Observation['knownPlaces'];
  /** oath: nothing but a curse. twin: probably the same words as the line after it, caught differently by the ear. */
  heard: (Observation['heard'][number] & { oath?: true; twin?: true })[];
  surroundings: Seen[]; since: string[]; /** What the body and the heart say. */ feels: string[];
  /** Possible now and explained in the book, by name. */
  verbs: string[]; work: string[];
  /** Possible now, and in a talk only named. */
  others: string[];
  /** Possible now and explained here. */
  rare: ActionSpec[]; rareWork: Work[];
}
/** The two dearest kinds. A word costs them twenty to eighty times what it costs the common mind, and they know without being told what sitting down is. */
const dear = (r: MindRequest): boolean => r.profile.route === 'cloud' && kindOf({ model: r.profile.model }) > 1;
const PLAINLY: ReadonlySet<Verb> = new Set<Verb>(['go', 'follow', 'turn', 'sit', 'stand', 'lie_down', 'sleep', 'rest', 'wait', 'say', 'gesture', 'look', 'read', 'write', 'take', 'give', 'open', 'close', 'hold', 'push', 'pull', 'carry', 'embrace', 'eat', 'drink', 'feed', 'pour', 'kindle', 'douse', 'cut', 'clean', 'repair', 'sing', 'play', 'work']);
const lean = (a: ActionSpec): ActionSpec => { const s = short(a); return { ...s, means: PLAINLY.has(a.verb) ? '' : inShort(s.means, 60) }; };
/** The common book. Their person, the others and what they remember are the same whoever thinks, only the explanations differ. */
/** The everyday verbs in as few words as they can be told: which fields each has, and which manners. The same in either language. */
export function inRows(verbs: readonly ActionSpec[]): string[] {
  const rows = new Map<string, string[]>(), out: string[] = []; for (const a of verbs) { if (a.verb === 'make') { out.push('- make: target, text, manner (the thing by its English name: stool, basket, bow, bread, paper, knife and so on)'); continue; } if (a.manners?.length) { out.push(`- ${a.verb}: ${a.fields.join(', ')} (${a.manners.join(', ')})`); continue; } if (!a.fields.length) continue; const k = a.fields.join(', '); rows.set(k, [...(rows.get(k) ?? []), a.verb]); }
  return [...[...rows].map(([k, l]) => `- ${l.join(', ')}: ${k}`), ...out];
}
/** A long text before the eyes takes a head up, and so does danger. */
export const still = (r: MindRequest): boolean => !!r.quiet && r.moment === 'choose' && dear(r) && !r.observation.screen && !shaken(r) && (r.observation.reading?.meaning ?? r.observation.reading?.surface ?? '').length <= QUIET.reading;
export const bookOf = (r: MindRequest): { verbs: ActionSpec[]; work: Work[] } => { const b = whole(r); if (r.brief && still(r)) return { verbs: b.verbs.filter((a) => QUIETLY.has(a.verb)).map((a) => ({ ...lean(a), means: '' })), work: [] }; return dear(r) ? { verbs: b.verbs.map(lean), work: [] } : b; };
const whole = (r: MindRequest): { verbs: ActionSpec[]; work: Work[] } => { const b = r.shown?.book ?? r.book; const young = r.identity.stage === 'child'; if (r.moment === 'reply') return { verbs: b?.allowed.filter((a) => TALKING.has(a.verb) && !(young && GROWN_UP.has(a.verb))).map(short) ?? [], work: [] }; return { verbs: b?.allowed.filter((a) => EVERYDAY.has(a.verb) && !(young && GROWN_UP.has(a.verb))) ?? [], work: b?.pursuits.filter((x) => COMMON_WORK.has(x.name)) ?? [] }; };

const short = (a: ActionSpec): ActionSpec => ({ ...a, means: inShort(a.means, TALK.means), ...(a.manners ? { manners: a.manners.map((m) => m.replace(/ \(.*\)$/, '')) } : {}) });
const steps = (where: string): number => (where.startsWith('within reach') ? 0 : Number(/(\d+) steps/.exec(where)?.[1] ?? 99));
const ABOUT_ME = /\b(?:you|your|yours)\b|never seen/i;

/** Somebody is being hurt, or has just been, and nothing else has room in a head. */
const HOT = /\bis attacking\b|\bthreatens\b|^Your heart is racing|^Your hands are shaking|\bis burnt\b|^Pain in your|^Terrible pain|Burning heat|Cold sinks|cries out for help|\bis (?:badly )?hurt\b|screams in pain|no longer breathing|\bcollapses\b|a blow and a cry/;
export const shaken = (r: MindRequest): boolean => r.moment !== 'ponder' && !r.observation.screen && [...r.observation.body.sensations, ...r.observation.since].some((s) => HOT.test(s));
const SKILL = /^You are practised at (.+)\.$/, VOICE = /^You (?:use few words|talk|speak slowly)\b/;
/** What nobody thinks of with their heart in their mouth. */
const IDLE = /^(?:People here who know a trade|You are practised|You know how to|You can(?:not)? read|You know of nobody|Today you|News of these days|On \d+ of the last|You went to the bell|You carried water|You worked the handle|You are called a master|At .+ you are (?:able|skilled|very skilled|as good)|You know .+?(?:, which you|, taught to you)|You have won|Your pupils are|You grasp new things|New things do not come|You look at a thing from|You have often begun|Your hands are deft)|other people live here|^(?:Кто здесь знает|Рука у тебя набита|Ты (?:не )?умеешь|Больше здесь никто|Сегодня ты|Новости последних|За последние восемь|Кроме тебя здесь|Ты признанный мастер|Умение: |Ты знаешь «|Поединков выиграно|У тебя учатся|Ты схватываешь новое|Ты быстро схватываешь|Новое даётся тебе|Прежде чем начать, ты|Ты часто начинал|У тебя ловкие)/;
const SMALL = /^You are (?:well fed|glad)|^You could tell everybody|^The child near you|^It still bothers you a little|^Your joints are stiff/;
/** The same life with less said around it: one line for all that the hands have learned, and in a fright only what a person is and whom they have. */
function lifeOf(r: MindRequest, hot: boolean): { who: Identity; voice: string[] } {
  const raw = r.identity, i = r.shown?.identity ?? raw, same = i.life.length === raw.life.length, plain = (n: number): string => (same ? raw.life[n]! : i.life[n]!), able = i.life.flatMap((_l, n) => (SKILL.test(plain(n)) ? [n] : []));
  const life = i.life.flatMap((l, n) => (hot && IDLE.test(plain(n)) ? [] : !able.includes(n) ? [l] : n !== able[0] ? [] : [l.replace(/\.$/, '') + able.slice(1).map((k) => ', ' + i.life[k]!.replace(/^You are practised at |^[^:]*: /, '').replace(/\.$/, '')).join('') + '.']));
  const self = i.self ?? [], own = raw.self ?? [], voiced = (l: string, n: number): boolean => VOICE.test(self.length === own.length ? own[n]! : l);
  return { who: { ...i, life, ...(i.self ? { self: self.filter((l, n) => !voiced(l, n)) } : {}) }, voice: self.filter(voiced) };
}

/** Somebody says a thing again because they were not understood. Which of the two was caught rightly shows only when they are seen together. */
function twin(l: Observation['heard'], i: number): boolean {
  const a = l[i]!, b = l.slice(i + 1, i + 6).find((h) => h.from === a.from); if (!b || !a.toMe || a.surface === b.surface) return false;
  const words = (s: string): string[] => [...new Set(s.toLowerCase().match(/\p{L}+/gu) ?? [])], x = words(a.surface), y = words(b.surface), both = x.filter((w) => y.includes(w)).length; const least = Math.min(x.length, y.length); return x.length < 9 && y.length < 9 && least > 2 && both >= least * 0.7;
}

/** The way home, the nearest places and whatever their aim speaks of. */
function near(o: Observation, raw: Observation): Observation['knownPlaces'] {
  const aim = roots(`${o.aim ?? ''} ${raw.aim ?? ''}`), far = new Map(raw.knownPlaces.map((p) => [p.ref, steps(p.where)])), close = new Set([...raw.knownPlaces].sort((a, b) => far.get(a.ref)! - far.get(b.ref)!).slice(0, QUIET.places).map((p) => p.ref)), home = raw.knownPlaces.find((p) => /^(?:your )?home$/.test(p.name))?.ref;
  return o.knownPlaces.filter((p) => close.has(p.ref) || p.ref === home || [...roots(p.name)].some((x) => aim.has(x))).map((p) => ({ ...p, where: p.where.split(/[:;]/)[0]! }));
}

export function pageOf(r: MindRequest, brief = !!r.brief): Page {
  // The choice is made on the plain observation, whose wording is known, and holds for the other language too.
  const raw = r.observation, o = r.shown?.observation ?? raw, book = bookOf(r), plain = new Map(raw.things.map((t) => [t.ref, t]));
  const kinds = new Map<string, Seen[]>(), alone = new Set<Ref>();
  for (const t of raw.things) { if (steps(t.where) === 0 || t.signs?.length) { alone.add(t.ref); continue; } const l = kinds.get(t.what); if (l) l.push(t); else kinds.set(t.what, [t]); }
  const more = new Map<Ref, number>(); for (const l of kinds.values()) more.set([...l].sort((a, b) => steps(a.where) - steps(b.where))[0]!.ref, l.length - 1);
  let things = o.things.filter((t) => alone.has(t.ref) || more.has(t.ref)).map((t) => (more.get(t.ref) ? { ...t, more: more.get(t.ref)! } : t));
  if (brief && things.length > THINGS) {
    // What lies in an open crate is all equally near. It must not hide the room around it.
    const inside = (t: Seen): boolean => !!plain.get(t.ref)?.signs?.some((s) => s.startsWith('in ')), nearest = (l: Seen[]): Seen[] => [...l].sort((a, b) => steps(plain.get(a.ref)?.where ?? '') - steps(plain.get(b.ref)?.where ?? '')).slice(0, THINGS);
    const near = new Set([...nearest(things.filter((t) => !inside(t))), ...nearest(things.filter(inside))].map((t) => t.ref)); things = things.filter((t) => near.has(t.ref));
  }
  const places = new Set(o.knownPlaces.map((p) => p.ref)), known = new Set(book.verbs.map((a) => a.verb)), works = new Set(book.work.map((x) => x.name));
  // What happened to somebody themselves is always told. Of what merely happened about them the latest is enough.
  const others = raw.since.flatMap((s, i) => (ABOUT_ME.test(s) ? [] : [i])), late = new Set(others.slice(-Math.max(3, SINCE - (raw.since.length - others.length))));
  // What somebody said to somebody else in passing. Of that a few lines are enough, unless the moment itself brings them back.
  const hot = shaken(r), held = raw.reading && raw.body.holding.find((h) => raw.reading!.what.startsWith(h.what.split(', ')[0]!)), said = o.heard.filter((_h, i) => raw.heard[i]?.from === 'you').map((h) => h.meaning ?? h.surface);
  const passing = r.recall.flatMap((m, i) => (m.source === 'told' && m.salience < 0.3 && !m.cues.includes(WITH_THEM) && !m.cues.includes(CALLED_UP) ? [i] : [])), forgotten = new Set(brief ? passing.slice(0, -SCRAPS) : []);
  // Then only what is dear, grave or an hour old is in reach of the mind, and no line of a book.
  if (hot) r.recall.forEach((m, i) => { if (m.source === 'read' || m.source === 'told' && !/just now|minute|an hour ago/.test(m.when) && !m.cues.includes(WITH_THEM) || !(m.cues.includes(WITH_THEM) || m.cues.includes(CALLED_UP) || m.salience >= 0.6 || /just now|minute|an hour ago/.test(m.when))) forgotten.add(i); });
  if (hot) r.recall.map((_m, i) => i).filter((i) => !forgotten.has(i)).slice(0, -8).forEach((i) => forgotten.add(i));
  // Somebody has spoken to them: what is about that person or was called up by the words comes first, then what weighs most.
  const reply = r.moment === 'reply', talk = brief && reply && !hot && !raw.screen, asked = talk ? raw.heard.findLast((h) => h.toMe && h.from !== 'you') : undefined, words = asked ? `${asked.surface} ${asked.meaning ?? ''}` : '';
  if (talk) { const rank = (m: MemoryItem): number => (m.cues.includes(CALLED_UP) ? 4 : 0) + (m.cues.includes(WITH_THEM) ? 2 : 0) + m.salience, keep = new Set(r.recall.map((_m, i) => i).filter((i) => !forgotten.has(i)).sort((a, b) => rank(r.recall[b]!) - rank(r.recall[a]!)).slice(0, TALK.recall)); r.recall.forEach((_m, i) => { if (!keep.has(i)) forgotten.add(i); }); }
  if (talk && things.length > TALK.things) { const near = new Set([...things].sort((a, b) => steps(plain.get(a.ref)?.where ?? '') - steps(plain.get(b.ref)?.where ?? '')).slice(0, TALK.things).map((t) => t.ref)); things = things.filter((t) => near.has(t.ref) || words.includes(t.what)); }
  // Alone with themselves, or beside others who want nothing of them. What surfaced by itself stands last and always stays.
  const quiet = brief && still(r), last = r.recall.length - 1;
  if (quiet) { const weight = (m: MemoryItem): number => (m.cues.includes(CALLED_UP) ? 2 : 0) + (m.cues.includes(WITH_THEM) ? 0.6 : 0) + (m.cues.some((c) => COMMITMENT_CUES.has(c)) || VOWED.test(m.text) ? 0.6 : 0) + (m.source === 'read' || m.kind === 'note' ? 0.3 : 0) + (/just now|minute|hour/.test(m.when) ? 0.4 : /yesterday/.test(m.when) ? 0.25 : 0) + m.salience, keep = new Set([last, ...r.recall.map((_m, i) => i).filter((i) => !forgotten.has(i)).sort((a, b) => weight(r.recall[b]!) - weight(r.recall[a]!)).slice(0, QUIET.recall - 1)]); r.recall.forEach((_m, i) => { if (!keep.has(i)) forgotten.add(i); }); }
  if (quiet) { const near = new Set([...things].sort((a, b) => steps(plain.get(a.ref)?.where ?? '') - steps(plain.get(b.ref)?.where ?? '')).slice(0, QUIET.things).map((t) => t.ref)); things = things.filter((t) => near.has(t.ref)); }
  const folk = new Set(raw.people.filter((p) => p.knownAs || /\b(?:person|m[ae]n|wom[ae]n|girl|boy|child|baby)\b/.test(p.what)).map((p) => p.ref)), crowd = talk ? o.people.filter((p) => folk.has(p.ref)).slice(0, TALK.people) : quiet ? o.people.slice(0, QUIET.people) : brief ? o.people.slice(0, 8) : o.people, other = asked?.ref && !crowd.some((p) => p.ref === asked.ref) ? o.people.find((p) => p.ref === asked.ref) : undefined;
  // Places that were asked about stand before their own home, and what is known of them belongs to the answer, with or without the word where.
  const own = raw.knownPlaces.findIndex((p) => /^(?:your )?home$/.test(p.name)), meant = raw.knownPlaces.slice(0, own < 0 ? 2 : Math.min(3, own)).map((p) => p.ref);
  const far = new Map(raw.knownPlaces.map((p) => [p.ref, steps(p.where)])), ways = quiet ? near(o, raw) : !talk || WHERE.test(words) ? o.knownPlaces : [...o.knownPlaces.filter((p) => meant.includes(p.ref)), ...[...o.knownPlaces].sort((a, b) => (far.get(a.ref) ?? 99) - (far.get(b.ref) ?? 99)).slice(0, TALK.places).filter((p) => !meant.includes(p.ref)).map((p) => ({ ...p, where: p.where.split(/[:;]/)[0]! }))];
  // Of a long talk the last lines, and of what others said meanwhile a few.
  const ours = (i: number): boolean => { const h = raw.heard[i]; return !!h && (!!h.toMe || h.from === 'you'); }, lines = o.heard.map((_h, i) => i), told = talk || quiet ? new Set([...lines.filter(ours).slice(-(quiet ? QUIET : TALK).said), ...lines.filter((i) => !ours(i)).slice(-(quiet ? QUIET : TALK).overheard)]) : undefined;
  // The same cry heard again and again is one cry.
  const cries = raw.since.flatMap((s, i) => (/^Somebody screams in pain/.test(s) ? [i] : [])).slice(0, -2), echo = new Set(raw.since.flatMap((s, i) => (cries.includes(i) || raw.since.indexOf(s, i + 1) > 0 ? [i] : [])));
  // What is set aside of a life comes to mind when the words touch it. It stands apart, so that the beginning of the page stays the same through a talk.
  const mine = lifeOf(r, hot), called: string[] = [];
  if (talk) { const w = roots(words); mine.who = { ...mine.who, life: mine.who.life.filter((l) => { if (!ASIDE.test(l)) return true; if ([...roots(l)].some((x) => w.has(x))) called.push(l); return false; }) }; }
  if (quiet) { const w = roots([o.aim ?? '', ...things.map((t) => t.what), ...raw.since.slice(-3)].join(' ')); let finds = 0; const alone_ = !raw.people.some((p) => steps(p.where) < 9); mine.who = { ...mine.who, life: mine.who.life.filter((l) => { if (FOUND.test(l)) return ++finds <= QUIET.finds; if (SIGNS.test(l)) return !!raw.reading || raw.things.some((t) => steps(t.where) < 4 && WRITTEN.test(t.what)); if (THEIRS.test(l) || !(alone_ && MANNERLY.test(l) || ASIDE.test(l) || IDLE.test(l) || SETTLED.test(l))) return true; if (called.length < 3 && !SETTLED.test(l) && [...roots(l)].some((x) => w.has(x))) called.push(l); return false; }) }; }
  const events = quiet ? new Set([...raw.since.flatMap((s, i) => (COMING.test(s) ? [] : [i])).slice(-QUIET.since), ...raw.since.flatMap((s, i) => (COMING.test(s) ? [i] : [])).slice(-1)]) : undefined;
  return {
    ...mine, called, again: worn(said),
    // A sheet that has been put away is no longer before the eyes.
    ...(o.reading && !hot && held?.where !== 'packed away on you' ? { reading: o.reading } : {}),
    recall: (r.shown?.recall ?? r.recall).filter((_m, i) => !forgotten.has(i)), people: (other ? [...crowd, other] : crowd).map((p) => { if (!talk && !quiet || p.ref === asked?.ref || !p.signs || raw.people.find((q) => q.ref === p.ref)?.signs?.some((s) => /hurt|blood|bleed|burn|ill|sick|cry|weep|tired|exhaust/.test(s))) return p; const { signs, ...rest } = p; void signs; return rest; }), things, places: ways, heard: o.heard.map((h, i) => { const s = raw.heard[i]; return !s || s.from === 'you' ? h : { ...h, ...(onlyOath(s.surface) ? { oath: true as const } : {}), ...(twin(raw.heard, i) ? { twin: true as const } : {}) }; }).filter((_h, i) => !told || told.has(i)),
    surroundings: o.surroundings.filter((s) => !places.has(s.ref)).slice(0, quiet ? QUIET.around : undefined),
    // Nobody notices with burnt skin that they have eaten well.
    feels: [...o.body.sensations.filter((s, i) => !hot || !SMALL.test(o.body.sensations.length === raw.body.sensations.length ? raw.body.sensations[i]! : s)), ...(hot ? [] : [o.body.carryingRoom])],
    since: o.since.filter((_s, i) => !echo.has(i) && (!events || events.has(i) || ABOUT_ME.test(raw.since[i] ?? '')) && (!brief || late.has(i) && (!talk || others.indexOf(i) >= others.length - TALK.since) || !others.includes(i))),
    verbs: o.allowed.filter((a) => known.has(a.verb)).map((a) => a.verb), rare: o.allowed.filter((a) => !known.has(a.verb) && (quiet ? NEEDS_TELLING.has(a.verb) : !reply || TOLD.has(a.verb))).map((a) => (quiet && a.verb !== 'answer' ? { ...short(a), means: inShort(a.means, a.verb === 'gift' ? 130 : 60) } : dear(r) && !TOLD.has(a.verb) ? short(a) : a)), others: reply || quiet ? o.allowed.filter((a) => !known.has(a.verb) && !(quiet ? NEEDS_TELLING : TOLD).has(a.verb)).map((a) => a.verb) : [],
    work: o.pursuits.filter((x) => reply || quiet || dear(r) && COMMON_WORK.has(x.name) || works.has(x.name)).map((x) => x.name), rareWork: reply || quiet ? [] : o.pursuits.filter((x) => !works.has(x.name) && !(dear(r) && COMMON_WORK.has(x.name))),
  };
}

/** How many marks an answer to the full page used that the short page would not have shown. This is how the short page is judged. */
export function missedBy(r: MindRequest, used: readonly (Ref | undefined)[]): number {
  const all = (p: Page): Set<Ref> => new Set([...p.people, ...p.things].map((x) => x.ref)), full = all(pageOf(r, false)), short = all(pageOf(r, true));
  return new Set(used.filter((x) => x && full.has(x) && !short.has(x))).size;
}
