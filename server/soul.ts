// What a person is like inside: the temper they were born with, what they long for, and what life makes of both.
// Everything here is something they could say about themselves. Nothing here says what they should do about it.
import { DAY, HOUR, type Id } from '../shared/units.ts';
import type { EventRecord, Person } from './state.ts';
import type { World } from './world.ts';
import { nameTo } from './names.ts';
import { LONGING } from './russian.ts';
import { ago, chance, clamp, list } from './util.ts';
import { temperOf } from './peoples.ts';
import { aheadOf, patienceOf } from './wits.ts';

/** Each from -1 to 1. fire: slow to anger or quick. light: heavy or merry. nerve: timid or bold. heart: apart or among people. hands: careless or careful. wonder: content or curious. give: keeping or giving. */
const AXES = ['fire', 'light', 'nerve', 'heart', 'hands', 'wonder', 'give'] as const;
export type Axis = (typeof AXES)[number];
export type Temper = Record<Axis, number>;
type Lean = Partial<Temper>;
export interface Wish { kind: string; text: string; t: number; /** They found the words themselves. */ own?: boolean; who?: Id }
export interface Mark { t: number; v: number; text: string; who?: Id }
export interface Soul {
  born: Temper; temper: Temper; loves: string[]; cannot: string; fear: string; flaw: string; speech: string;
  /** Wakes at twelve. */
  wish?: Wish; was?: Wish[]; story?: { text: string; t: number };
  /** What went deep, newest last. */
  marks: Mark[];
  mood?: { v: number; t: number; half: number; why: string };
}

export const NATURE: Record<string, Lean> = {
  patient: { fire: -0.6, hands: 0.2 }, restless: { wonder: 0.4, hands: -0.3 }, 'curious about small things': { wonder: 0.7 }, 'slow to trust': { heart: -0.5, nerve: -0.2 }, 'quick to laugh': { light: 0.7 }, 'careful with tools': { hands: 0.7 },
  'fond of routine': { wonder: -0.6, hands: 0.3 }, blunt: { fire: 0.4, nerve: 0.3 }, 'easily moved': { light: -0.3, give: 0.4 }, stubborn: { fire: 0.4, nerve: 0.2 }, generous: { give: 0.8 }, private: { heart: -0.7 }, talkative: { heart: 0.7 }, watchful: { nerve: -0.3, hands: 0.4 },
  'easily bored': { wonder: 0.4, hands: -0.4 }, 'gentle with animals and children': { give: 0.4, fire: -0.4 }, 'proud of good work': { hands: 0.6 }, forgetful: { hands: -0.8 }, 'quick to anger': { fire: 0.9 }, peaceable: { fire: -0.8 }, fearless: { nerve: 0.9 }, timid: { nerve: -0.9 },
  fierce: { fire: 0.7, nerve: 0.4 }, loyal: { give: 0.3, wonder: -0.3 }, devout: { hands: 0.2, wonder: -0.2 }, merciful: { give: 0.7, fire: -0.3 }, stern: { fire: 0.3, light: -0.5 }, proud: { give: -0.3, nerve: 0.3 }, ambitious: { nerve: 0.4, hands: 0.3, give: -0.3 },
};
/** Low pole, then high pole. */
const TEMPER: Record<Axis, [string[], string[]]> = {
  fire: [['It takes a lot to make you angry, and then it lasts for weeks.', 'You let most things pass, even some you should not.', 'When others shout you go quiet.'], ['You flare up fast and are often sorry by evening.', 'You cannot let a wrong word go by.', 'Your temper is there before you are.']],
  light: [['You see first what can go wrong.', 'Some mornings everything feels heavy, for no reason you could name.', 'You find it hard to be as merry as the others.'], ['You find something to laugh about in almost anything.', 'You wake up in a good mood and it annoys people.', 'Trouble does not stick to you for long.']],
  nerve: [['You think of what could happen long before it does.', 'You would rather be called a coward than get hurt.', 'You hang back until you see how others fare.'], ['You go first when others hang back.', 'You do things before you have thought about being afraid.', 'You would rather be hurt than be laughed at for hiding.']],
  heart: [['People tire you after a while, even those you like.', 'You keep things to yourself until somebody asks twice.', 'You are most yourself when nobody is looking.'], ['You are no good at being alone.', 'You have to tell somebody a thing before it feels real.', 'You know who is not speaking to whom, and why.']],
  hands: [['You start a lot and finish little.', 'You lose things, forget things and get by all the same.', 'Good enough is good enough for you.'], ['You cannot leave a thing half done.', 'You notice at once when something stands crooked.', 'You do a thing twice rather than do it badly.']],
  wonder: [['You like things the way they have always been.', 'You do not see why anything should be changed that works.', 'New things can wait until they are old.'], ['You take things apart to see what is inside.', 'You want to know what is behind every hill and every silence.', 'You get bored with whatever you already know.']],
  give: [['What is yours is yours, and you know exactly where it lies.', 'You remember who owes you what.', 'You look after yourself first, since nobody else will.'], ['You give things away and miss them later.', 'You cannot eat while somebody near you is hungry.', 'You say yes before you know what it costs you.']],
};
type Part = string | [string, Lean];
const LOVES: Part[] = ['the smell of fresh cut wood', 'rain on the roof when you are inside', ['the first hour, before anybody is up', { heart: -1 }], 'warm stones under bare feet', 'bread that is still too hot', ['a blade that has just been sharpened', { hands: 1 }], ['a cat asleep on your things', { give: 0.5 }], ['old quarrels told as funny stories', { light: 1, heart: 0.6 }], ['loud evenings with too many people in one room', { heart: 1.4 }], 'the sea when it is flat and grey', ['knowing something nobody else knows yet', { give: -0.7, wonder: 0.5 }], ['a row of things put away in order', { hands: 1.2 }], 'the smell of smoke in wool', ['small stones and shells, of which you keep far too many', { wonder: 0.8 }], ['winning, even at children’s games', { fire: 0.7 }], ['being asked what you think', { heart: 0.5 }], 'the last light on the water', ['babies, as long as they do not cry', { give: 0.5 }], ['watching somebody who is really good at their work', { wonder: 0.6, hands: 0.6 }], 'berries eaten straight from the bush', ['goats, for their bad manners', { light: 0.8 }], 'thunder a long way off', ['a tune that will not leave your head', { light: 0.5 }], ['sitting with your back against a warm wall', { fire: -0.5 }], ['mud, digging and what turns up in it', { wonder: 0.4 }], ['a story you have heard many times', { wonder: -0.8 }], ['high places with a wide view', { nerve: 0.9 }], 'the sound of oars', ['clean hands after dirty work', { hands: 0.6 }], ['hens, who are all different if you look', { wonder: 0.5, give: 0.3 }], ['arguing for the fun of it', { fire: 0.9, heart: 0.5 }], 'soup on the second day', ['walking where there is no path', { nerve: 0.6, wonder: 0.7 }], ['a door that shuts well', { hands: 0.7, heart: -0.6 }], ['the letters of a page, even before you read them', { wonder: 0.8, heart: -0.3 }], 'the quiet when snow has fallen', ['dancing until you cannot stand', { light: 0.9, heart: 0.6 }], ['small children’s questions', { give: 0.6 }], ['doing nothing while others work', { hands: -1 }], 'the smell of herbs drying', ['fire, which you can watch for hours', { heart: -0.3 }], ['making somebody laugh who did not want to', { light: 1 }]];
const CANNOT: Part[] = [['people who talk while you are thinking', { heart: -1 }], ['being told what you already know', { fire: 0.8 }], ['food thrown away', { give: -0.4, hands: 0.4 }], ['whining', { fire: 0.6 }], ['somebody touching your things', { give: -1, heart: -0.5 }], ['being pitied', { nerve: 0.7 }], ['people who promise and do not come', { hands: 0.7 }], ['whispering that stops when you come in', { heart: 0.6 }], ['boasting', { heart: -0.4 }], ['cruelty to animals', { give: 0.8 }], ['long silences at table', { heart: 1 }], ['work done carelessly', { hands: 1.2 }], ['being hurried', { fire: -0.8 }], ['being laughed at', { light: -0.8 }], ['orders from people your own age', { fire: 0.7 }], ['a mess that somebody else made', { hands: 0.9 }], ['flattery', { heart: -0.5 }], ['children being shouted at', { give: 0.8 }], ['being left out', { heart: 0.9, nerve: -0.4 }], ['people who are always cheerful', { light: -1.1 }], ['people who never laugh', { light: 1.1 }], ['the same talk every evening', { wonder: 1 }], ['anything being moved from its place', { wonder: -1 }], ['having to ask for help', { heart: -0.7, nerve: 0.4 }], ['somebody deciding for you', { fire: 0.6, nerve: 0.5 }], ['wet clothes', {}], ['people who take the biggest piece', { give: 0.4 }], ['being stared at', { heart: -0.8 }]];
const FEARS: Part[] = [['deep water', { nerve: -0.6 }], ['being forgotten', { heart: 0.6 }], ['growing old without anybody', { heart: 0.7 }], ['having wasted your days', { hands: 0.5, light: -0.4 }], ['being found out as less than people think you are', { hands: 0.4, nerve: -0.4 }], ['fire in the night', { nerve: -0.4 }], ['a winter without enough to eat', { give: -0.6 }], ['losing the people you have', { heart: 0.6, light: -0.3 }], ['the dark beyond the last house', { nerve: -1.1 }], ['your own temper', { fire: 1.3 }], ['that nothing will ever change', { wonder: 1.1 }], ['that everything will change', { wonder: -1.1 }], ['being laughed at in front of everybody', { nerve: -0.6 }], ['going blind', {}], ['sickness, and other people’s coughing', { nerve: -0.7 }], ['blood', { nerve: -0.7 }], ['being shut in', { nerve: -0.2, wonder: 0.4 }], ['high places', { nerve: -0.8 }], ['dogs, though you hide it', { nerve: -0.6 }], ['being a burden', { give: 0.8 }], ['being like your parents', { fire: 0.4 }], ['storms at sea', { nerve: -0.3 }], ['that somebody will leave without a word', { heart: 0.6 }], ['graves, and what lies in them', { nerve: -0.6 }], ['making the one mistake that cannot be mended', { hands: 0.9 }]];
const FLAWS: Part[] = [['You are envious, and it shows when somebody else is praised.', { give: -1, light: -0.4 }], ['You hold a grudge longer than you admit.', { fire: 0.2, light: -0.8 }], ['You make yourself scarce when there is hard work.', { hands: -1.2 }], ['You tell small lies to get out of trouble.', { nerve: -0.9 }], ['You cannot say that you are sorry.', { fire: 0.7, heart: -0.4 }], ['You promise more than you can keep.', { give: 0.7, hands: -0.8 }], ['You meddle in what is not your business.', { heart: 1 }], ['You need the last word.', { fire: 1 }], ['You pass on what you were told in secret.', { heart: 0.9, hands: -0.4 }], ['You count favours, and you let people feel it.', { give: -1.1 }], ['You look down on people who work badly.', { hands: 1.1 }], ['You keep quiet when you should speak up, and hate yourself for it.', { nerve: -1.2 }], ['You feel sorry for yourself.', { light: -1.1 }], ['You take things that lie about, if nobody seems to need them.', { give: -0.7, hands: -0.4 }], ['You get jealous when a friend has other friends.', { heart: 0.6, light: -0.5 }], ['You say yes and then do as you like.', { nerve: -0.2, fire: -0.6 }], ['You show off when somebody is watching.', { nerve: 0.6, heart: 0.6 }], ['You are late for everything.', { hands: -1 }], ['You think you know better, and are not always wrong.', { fire: 0.4, wonder: 0.4 }], ['You can be spiteful when you are hurt.', { fire: 0.9, give: -0.4 }], ['You take risks that others have to pay for.', { nerve: 1.2 }], ['You put off what is unpleasant until it is worse.', { nerve: -0.5, hands: -0.5 }], ['You are mean with praise.', { give: -0.6, heart: -0.4 }], ['You let others take the blame.', { nerve: -0.9, give: -0.4 }], ['You are vain about your looks.', { heart: 0.4 }], ['You give up on people quickly.', { heart: -0.9 }]];
const PACE: Part[] = [['You use few words', { heart: -1.2 }], ['You talk a lot and drift from one thing to another', { heart: 1.2, hands: -0.5 }], ['You speak slowly and finish what you began', { fire: -0.8, hands: 0.6 }], ['You talk fast and in bits', { fire: 0.7, hands: -0.4 }], ['You talk softly', { nerve: -0.8 }], ['You talk loudly', { nerve: 0.7, heart: 0.5 }], ['You talk plainly', {}]];
const HABIT: Part[] = [['answer a question with a question', { wonder: 0.7, heart: -0.3 }], ['say no before you have thought about it', { fire: 0.6, wonder: -0.6 }], ['begin with what is wrong', { light: -1 }], ['make a dry joke when it gets serious', { light: 0.7 }], ['ask what a thing is good for', { hands: 0.5 }], ['say the hard thing first and soften it after', { fire: 0.6, nerve: 0.5 }], ['talk around what you really mean', { nerve: -0.9 }], ['break off when it is about yourself', { heart: -0.9 }], ['tease the people you like', { light: 0.8, heart: 0.5 }], ['have a saying for most things', { wonder: -0.5 }], ['curse under your breath', { fire: 0.9 }], ['say straight out what others only think', { nerve: 1, fire: 0.3 }], ['ask one question too many', { wonder: 1 }], ['make things a little bigger than they were', { light: 0.5, hands: -0.5 }], ['put a number on everything', { hands: 0.8 }], ['say "maybe" a lot', { nerve: -0.7 }], ['bring everything back to your own work', { hands: 0.6 }], ['ask after everybody', { give: 0.7, heart: 0.6 }]];

/** What a fright does with them. */
const FRIGHT: Part[] = [['In a fright you shout before you think.', { fire: 0.9 }], ['In a fright no word comes out of you.', { heart: -0.8, nerve: -0.5 }], ['In a fright you cannot stop talking.', { heart: 0.8, nerve: -0.4 }], ['In a fright you swear at whoever stands nearest.', { fire: 0.8, give: -0.5 }], ['In a fright you run first and look back later.', { nerve: -1.1 }], ['In a fright you grow quite cold and see every small thing.', { nerve: 1, fire: -0.4 }], ['In a fright you laugh, and you hate it.', { light: 0.9 }], ['In a fright you go for whatever frightened you.', { nerve: 0.9, fire: 0.7 }], ['In a fright you grab hold of somebody and do not let go.', { heart: 0.7, nerve: -0.6 }]];
/** And a loss. */
const GRIEF: Part[] = [['When you lose somebody you want everybody gone.', { heart: -1 }], ['When you lose somebody you cry in front of anybody.', { heart: 0.7, light: -0.3 }], ['When you lose somebody you look for whoever is to blame.', { fire: 1 }], ['When you lose somebody you work until your hands give out.', { hands: 0.9 }], ['When you lose somebody you will not hear of it for days.', { light: 0.6, nerve: -0.5 }], ['When you lose somebody you talk to them as if they were there.', { wonder: 0.5, heart: 0.4 }], ['When you lose somebody you say nothing about it, and snap at people.', { fire: 0.6, heart: -0.6 }]];
/** How they are with words towards others. */
const TONGUE: Part[] = [['Coarse words come easily to you.', { fire: 0.7, give: -0.3 }], ['A coarse word never passes your lips.', { fire: -0.7, hands: 0.3 }], ['You say what you want and forget to ask nicely.', { give: -0.7, nerve: 0.3 }], ['You call people by names you made up for them.', { light: 0.7, heart: 0.5 }], ['You contradict first and listen after.', { fire: 0.7 }], ['You nag, and you know it.', { light: -0.6, hands: 0.5 }], ['You flatter when you want something.', { give: -0.4, heart: 0.5 }], ['You ask what is none of your business.', { wonder: 0.8, heart: 0.4 }], ['You mumble, and people ask you twice.', { nerve: -0.8 }], ['You leave your sentences hanging.', { hands: -0.6, wonder: 0.3 }]];
/** What growing up in a place has left in the way somebody looks at others. */
const TAUGHT: Record<string, [string, string]> = { guests: ['You were brought up to keep an eye on strangers.', 'You were brought up to give a stranger bread first and ask later.'], honour: ['You were brought up never to raise a hand.', 'You were brought up to leave no wrong unanswered.'], amends: ['You were brought up to forget no wrong.', 'You were brought up to let a wrong be made good.'], faith: ['You were brought up to trust your hands more than prayers.', 'You were brought up to pray when nothing else is left.'] };
/** Nobody of ten lies awake over these. */
const LATER = /^(?:growing old|having wasted|being found out|being like your|being a burden|going blind|being forgotten)/;
const weigh = (temper: Temper, lean: Lean): number => Math.exp(1.5 * AXES.reduce((n, a) => n + (lean[a] ?? 0) * temper[a], 0));
/** A draw that stays the same whenever it is made again. */
function draw<T>(xs: readonly T[], weight: (x: T) => number, ...key: (string | number)[]): T { let best = xs[0]!, top = -1; for (let i = 0; i < xs.length; i++) { const w = weight(xs[i]!); if (w <= 0) continue; const v = chance(...key, i) ** (1 / w); if (v > top) { top = v; best = xs[i]!; } } return best; }
const word = (x: Part): string => (typeof x === 'string' ? x : x[0]);
const part = (xs: Part[], temper: Temper, skip: string[], ...key: (string | number)[]): string => word(draw(xs, (x) => (skip.includes(word(x)) ? 0 : weigh(temper, typeof x === 'string' ? {} : x[1])), ...key));

// ------------------------------------------------------------ what somebody longs for
interface Facts { trade?: string; child: boolean; name: (q: Person) => string; elders: Person[]; dead: Person[]; young: Person[]; kin: Person[]; mate?: Person; foe?: Person; home?: string; far?: string; devout: boolean }
const THINGS: Record<string, string> = { carpenter: 'chair', potter: 'jar', weaver: 'cloth', smith: 'blade', woodcutter: 'roof beam', mender: 'tool', cook: 'dish', storyteller: 'story', 'keeper of records': 'book', gardener: 'garden', 'clock keeper': 'clock' };
const WORK: Record<string, string> = { gardener: 'growing things', woodcutter: 'felling trees', carpenter: 'working wood', weaver: 'weaving', cook: 'cooking', healer: 'healing', teacher: 'teaching', fisher: 'fishing', potter: 'making pots', smith: 'working iron', herder: 'keeping animals', 'keeper of records': 'keeping records', 'clock keeper': 'keeping the clock', mender: 'mending', storyteller: 'telling stories', guard: 'keeping watch', priest: 'praying', hunter: 'hunting' };
type Said = string | { text: string; who: Id };
interface Kind { lean: Lean; /** Everyday doings it draws somebody to. */ to: string[]; say: (f: Facts) => (Said | false | undefined)[]; /** How it sounds in their own words. */ re: RegExp }
const of = (q: Person | undefined, text: (n: string) => string, f: Facts): Said | undefined => (q ? { text: text(f.name(q)), who: q.id } : undefined);
const MAKING = ['carpentry', 'pottery', 'weaving', 'smithing', 'learning a trade'];
const WISHES: Record<string, Kind> = {
  needed: { lean: { give: 0.9, heart: 0.6 }, to: ['healing', 'cooking', 'teaching', 'minding the child', 'visiting'], re: /\b(?:need(?:s|ed)? me|useful|without me|rely on me|count on me|help (?:people|others|them))\b/i, say: () => ['to be somebody people cannot do without', 'to be the one they send for when it is serious', 'to hear somebody say, just once, that they could not have managed without you'] },
  beyond: { lean: { wonder: 1, nerve: 0.8 }, to: ['crossing the water', 'lashing a raft', 'looking round', 'walking', 'fishing'], re: /\b(?:beyond|across|over the (?:water|sea)|far away|other (?:side|shore|island|land)|horizon|sail|travel)\b/i, say: (f) => ['to go where the water ends, or find out that it does not', 'to stand on a shore that nobody has given a name', 'to sail out once and not turn round when the others would', f.far && 'to see with your own eyes everything there is past ' + f.far] },
  lasting: { lean: { hands: 1.1 }, to: [...MAKING, 'building', 'raising a house'], re: /\b(?:last(?:s|ing)?|outlive|still (?:be )?(?:stand|use)|after I(?:'m| am) gone)\b/i, say: (f) => ['to make one ' + (THINGS[f.trade ?? ''] ?? 'thing') + ' so good that it is still there when nobody remembers who made it', 'to build something with your own hands that will stand longer than you', !f.child && 'to leave one thing behind that was not there before you'] },
  why: { lean: { wonder: 1.2, heart: -0.3 }, to: ['reading', 'lessons', 'looking round', 'walking', 'at the computer'], re: /\b(?:why|understand|find out|truth|know (?:how|what|where))\b/i, say: (f) => ['to find out what becomes of people when they die, and not just what is said about it', 'to find out where the gifts come from, and why you were given yours', f.home && f.far && 'to find out what really happened between ' + f.home + ' and ' + f.far, 'to understand one thing completely, right down to the bottom'] },
  own: { lean: { fire: 0.7, nerve: 0.6, heart: -0.3 }, to: ['raising a house', 'walking', 'building', 'learning a trade'], re: /\b(?:my own (?:way|house|door|master|life)|free|decide for myself|nobody tells? me)\b/i, say: (f) => ['never again to ask anybody before you do a thing', 'a door of your own that nobody opens without knocking', f.child && of(f.elders[0], (n) => 'to do one big thing your own way, without ' + n + ' looking over your shoulder', f)] },
  family: { lean: { heart: 0.7, give: 0.5, wonder: -0.5 }, to: ['minding the child', 'visiting', 'keeping company', 'cooking'], re: /\b(?:family|together|under one roof|my (?:people|children|sons?|daughters?))\b/i, say: (f) => ['to have all your people at one table, and nobody missing', of(f.dead[0], (n) => 'to keep together what is left of your family now that ' + n + ' is gone', f), of(f.kin[0], (n) => 'that you and ' + n + ' never come apart, whatever happens', f)] },
  loved: { lean: { heart: 0.9, light: -0.5 }, to: ['keeping company', 'visiting', 'playing'], re: /\b(?:loved?|chosen|true friend|somebody who|someone who)\b/i, say: (f) => ['to have one true friend who takes your side against everybody', !f.child && 'to be the first person somebody thinks of in the morning', !f.child && 'to be known by one person as you really are, and not be left for it'] },
  best: { lean: { hands: 0.8, give: -0.4, nerve: 0.4 }, to: [...MAKING, 'sparring', 'lessons'], re: /\b(?:best|better (?:at|than)|master|skill)\b/i, say: (f) => [f.trade !== undefined && 'to be better at ' + WORK[f.trade] + ' than whoever taught you, and to hear them say so', f.trade === undefined && 'to be really good at one thing, better than anybody here', 'to do one piece of work in which you yourself can find no fault'] },
  known: { lean: { light: 0.3, heart: 0.4, nerve: 0.4 }, to: ['reading aloud', 'keeping company', 'teaching', 'leading prayers'], re: /\b(?:remember(?:ed)?|my name|be known|tell about me)\b/i, say: () => ['that children who are not born yet will know your name and have something to tell about you', 'not to be forgotten the way most people are'] },
  quiet: { lean: { heart: -1.2, fire: -0.3 }, to: ['walking', 'reading', 'resting', 'fishing'], re: /\b(?:peace and quiet|quiet|alone|left in peace|nobody needs)\b/i, say: (f) => ['a place at the edge of everything where nobody wants anything from you', 'to be left in peace with ' + (WORK[f.trade ?? ''] ?? 'your own thoughts'), 'one whole year in which nothing happens'] },
  respect: { lean: { fire: 0.5, give: -0.5, nerve: 0.2 }, to: ['standing guard', 'sparring', 'keeping company', 'building'], re: /\b(?:respect|take me seriously|listen to me|a say)\b/i, say: () => ['to be taken seriously by the people who never did', 'to have a say when something is decided, and be listened to', 'to show them all, once, and never have to again'] },
  settle: { lean: { fire: 0.5 }, to: ['visiting', 'keeping company'], re: /\b(?:forgive|make up with|settle|make peace with)\b/i, say: (f) => [of(f.foe, (n) => 'to have it out with ' + n + ' and be done with it', f), of(f.foe, (n) => 'that ' + n + ' admits, once, to having been wrong about you', f)] },
  bridge: { lean: { fire: -0.7, give: 0.6 }, to: ['visiting', 'crossing the water', 'getting to know people'], re: /\b(?:both (?:shores|villages|islands)|between .{2,20} and .{2,20} peace)\b/i, say: (f) => [f.home && f.far && 'to see the people of ' + f.home + ' and ' + f.far + ' eat at one table and mean it'] },
  raise: { lean: { give: 0.6, heart: 0.3 }, to: ['minding the child', 'teaching', 'playing'], re: /\b(?:raise|my child|grow up)\b/i, say: (f) => [of(f.young[0], (n) => 'to see ' + n + ' have it better than you had it', f), of(f.young.at(-1), (n) => 'to live long enough to see what becomes of ' + n, f)] },
  grow: { lean: { hands: 0.3, fire: -0.5, heart: -0.2 }, to: ['gardening', 'gathering'], re: /\b(?:plant|grow (?:a|something|trees)|garden|orchard)\b/i, say: () => ['to grow something here that nobody has ever managed to grow', 'to plant trees that you will not live to sit under'] },
  keep: { lean: { hands: 0.4, wonder: 0.3, light: -0.3 }, to: ['reading', 'visiting', 'reading aloud'], re: /\b(?:write (?:it |them |this )?down|before (?:it|they)(?:'s| is| are) (?:gone|lost)|stories of)\b/i, say: () => ['to get down everything the old ones know before it is gone with them', 'that not one song or story of your people is lost while you live'] },
  beast: { lean: { give: 0.5, heart: -0.5 }, to: ['herding', 'walking'], re: /\b(?:animal|dog|goat|hen|cat)\b/i, say: () => ['to have an animal that comes to nobody but you'] },
  plenty: { lean: { give: -1.2, nerve: -0.2 }, to: ['gathering', 'fishing', 'gardening', 'carpentry'], re: /\b(?:never (?:go )?(?:hungry|short)|enough (?:food|for)|put by|store)\b/i, say: () => ['never to go short again, whatever kind of winter comes', 'to have more put by than anybody knows'] },
  holy: { lean: { wonder: 0.2 }, to: ['praying', 'reading', 'leading prayers'], re: /\b(?:pray|god|holy|the Book)\b/i, say: (f) => [f.devout && 'to be sure, just once, that somebody hears you when you pray'] },
  song: { lean: { light: 0.9 }, to: ['keeping company', 'playing'], re: /\b(?:song|sing|music|tune|laugh)\b/i, say: () => ['to make a song that people sing without knowing it is yours', 'to make this a place where people laugh more than they do now'] },
};
const TAILS = ['', '', '', ' You have never told anybody.', ' You would laugh if somebody asked you about it.', ' It comes back mostly at night.', ' You do not know where you have it from.'];

function facts(w: World, p: Person): Facts {
  const folk = (ids: Id[]): Person[] => ids.map((x) => w.person(x)).filter((q): q is Person => !!q), elders = folk(p.parents), all = [...w.store.t.person.values()].filter((q) => !q.being && !q.visitor), young = all.filter((q) => q.parents.includes(p.id)).sort((a, b) => a.bornT - b.bornT);
  const kin = all.filter((q) => q.alive && q.id !== p.id && q.parents.some((x) => p.parents.includes(x))).sort((a, b) => a.bornT - b.bornT), sites = w.store.meta.sites.filter((s) => s.settled || s.settledT !== undefined), here = sites.find((s) => s.id === (elders[0]?.island ?? p.island)), far = sites.find((s) => s.id !== here?.id);
  const mate = folk(p.partners).find((q) => q.alive), foe = Object.entries(p.ties ?? {}).filter(([k, t]) => t.warmth < -0.15 && p.knows[k] && w.person(k)?.alive).sort((a, b) => a[1].warmth - b[1].warmth)[0];
  return { ...(p.trade ? { trade: p.trade } : {}), child: w.age(p) < 18, name: (q) => nameTo(p, q), elders: elders.filter((q) => q.alive), dead: [...folk(p.partners), ...elders, ...young].filter((q) => !q.alive && q.named).sort((a, b) => (b.diedT ?? 0) - (a.diedT ?? 0)), young: young.filter((q) => q.alive && q.named), kin: kin.filter((q) => q.named && q.name !== p.name), ...(mate ? { mate } : {}), ...(foe ? { foe: w.person(foe[0])! } : {}), ...(here && far ? { home: here.label, far: far.label } : {}), devout: p.dispositions.includes('devout') || p.trade === 'priest' };
}
/** What has weighed most so far, in the words they remember it by. */
const past = (w: World, p: Person): string => [...p.life, p.aim ?? '', ...[...(w.store.recall.get(p.id) ?? [])].filter((m) => m.salience >= 0.6 && m.source !== 'read' && !/ (?:said|asked)(?: (?:to )?[^:"]{1,60})?: "/.test(m.text)).sort((a, b) => b.salience - a.salience || a.t - b.t).slice(0, 16).map((m) => m.text)].join(' ');
const SCARS: [RegExp, RegExp][] = [[/\b(?:drown|storm|capsiz|washed)/i, /water|storms/], [/\b(?:burn(?:t|ed)|on fire)\b/i, /^fire/], [/\b(?:hungry|hunger|starv|famine)/i, /^a winter/], [/\b(?:left us|went away|never came back|left me)\b/i, /leave without/], [/\b(?:sickness|fever|cough)/i, /^sickness/]];
/** What lay in them all along takes a shape. Children lean towards what moved their parents. */
function wake(w: World, p: Person, s: Soul, turn = 0): Wish {
  const f = facts(w, p), told = past(w, p), from = p.parents.map((x) => w.person(x)?.soul?.wish?.kind), able = Object.entries(WISHES).map(([kind, k]) => ({ kind, k, says: k.say(f).filter((x): x is Said => !!x) })).filter((x) => x.says.length);
  const x = draw(able, (x) => weigh(s.temper, x.k.lean) * (from.includes(x.kind) ? 2.2 : 1) * (x.k.re.test(told) ? 1.6 : 1) * (s.was?.some((o) => o.kind === x.kind) ? 0.3 : 1), w.seed, p.id, 'wish', turn), said = x.says[Math.floor(chance(w.seed, p.id, 'say', turn) * x.says.length)]!;
  return { kind: x.kind, t: w.now, ...(typeof said === 'string' ? { text: said } : said) };
}

// ------------------------------------------------------------ birth
/** Drawn once, from the seed, the parents and the nature somebody already shows. */
export function soulOf(w: World, p: Person): Soul {
  if (p.soul) return p.soul;
  const up = p.parents.map((x) => w.person(x)).filter((q): q is Person => !!q && q.id !== p.id).map((q) => soulOf(w, q)), born = {} as Temper, key = [w.seed, p.id, 'soul'] as const;
  for (const a of AXES) { const own = (chance(...key, a) + chance(...key, a, 2) + chance(...key, a, 3) - 1.5) * 1.1, given = up.length ? up.reduce((n, s) => n + s.born[a], 0) / up.length : 0; born[a] = clamp(own + 0.4 * given + p.dispositions.reduce((n, d) => n + (NATURE[d]?.[a] ?? 0), 0) * 0.8 + temperOf(p, a), -1, 1); }
  // What everybody already knows them for stays true.
  for (const d of p.dispositions) for (const a of AXES) { const v = NATURE[d]?.[a] ?? 0; if (Math.abs(v) >= 0.5) born[a] = v > 0 ? Math.max(born[a], 0.45) : Math.min(born[a], -0.45); }
  const told = w.now > p.bornT ? past(w, p) : '', hurts = SCARS.filter(([re]) => re.test(told)).map(([, x]) => x);
  // A love or a way of speaking is picked up at home as often as it is one's own.
  const home = (k: (s: Soul) => string, own: string, what: string, odds: number): string => (up.length && chance(...key, what, 'home') < odds ? k(up[Math.floor(chance(...key, what, 'whose') * up.length)]!) : own), pace = part(PACE, born, [], ...key, 'pace'), habit = part(HABIT, born, [], ...key, 'habit');
  const first = home((s) => s.loves[0]!, part(LOVES, born, [], ...key, 'love'), 'love', 0.3), s: Soul = { born, temper: { ...born }, loves: [first, part(LOVES, born, [first], ...key, 'love2')], cannot: home((x) => x.cannot, part(CANNOT, born, [], ...key, 'cannot'), 'cannot', 0.2), fear: word(draw(FEARS, (x) => weigh(born, typeof x === 'string' ? {} : x[1]) * (hurts.some((re) => re.test(word(x))) ? 4 : 1), ...key, 'fear')), flaw: part(FLAWS, born, [], ...key, 'flaw'), speech: home((x) => x.speech, pace + ', and you ' + habit + '.', 'speech', 0.2), marks: [] };
  p.soul = s;
  // Whoever has already lived brings along what happened to them.
  if (w.now > p.bornT) for (const q of w.store.t.person.values()) { if (q.being || q.visitor) continue; const near = kinship(p, q); if (!near) continue; if (!q.alive && q.diedT !== undefined && q.diedT > p.bornT + 3 * w.year && q.diedT <= (p.diedT ?? w.now)) mark(w, p, -near, mine(p, q) + ' died', q.id, q.diedT); if (q.parents.includes(p.id) && q.bornT <= (p.diedT ?? w.now)) mark(w, p, 0.6, mine(p, q) + ' was born', q.id, q.bornT); }
  s.marks.sort((a, b) => a.t - b.t); if (p.alive && w.age(p) >= 12) s.wish = wake(w, p, s); w.touch(p); return s;
}
/** What somebody lived to see. Souls written down long after a death once held what came later as well. */
export function lived(p: Person): Pick<Soul, 'temper' | 'marks'> & { after: boolean } {
  const s = p.soul!, end = p.diedT ?? Infinity, marks = s.marks.filter((m) => m.t <= end), after = !p.alive && (!s.wish ? !s.mood && !s.was?.length : s.wish.t > end); if (marks.length === s.marks.length) return { temper: s.temper, marks, after };
  const temper = { ...s.born }; for (const m of marks) bend(temper, s.born, m.v, m.v < 0 ? 'loss' : 'joy'); return { temper, marks, after };
}
/** How much of somebody's life goes with another. */
function kinship(p: Person, q: Person): number { if (p.partners.includes(q.id) || q.parents.includes(p.id)) return 1; if (p.parents.includes(q.id)) return 0.85; if (p.id !== q.id && q.parents.some((x) => p.parents.includes(x))) return 0.6; return 0; }

/** How they would name somebody they have lost or gained. */
function mine(p: Person, q: Person): string { const n = nameTo(p, q), as = p.partners.includes(q.id) ? (q.bears ? 'your wife ' : 'your husband ') : q.parents.includes(p.id) ? (q.bears ? 'your daughter ' : 'your son ') : p.parents.includes(q.id) ? (q.bears ? 'your mother ' : 'your father ') : q.parents.some((x) => p.parents.includes(x)) ? (q.bears ? 'your sister ' : 'your brother ') : ''; return (as + n).trim(); }

// ------------------------------------------------------------ life
const BENDS: Record<string, Lean> = { loss: { light: -0.12, nerve: -0.04 }, joy: { light: 0.08, heart: 0.06, give: 0.05 }, shame: { nerve: -0.06, heart: -0.05, fire: 0.03 }, pride: { nerve: 0.07, light: 0.04 }, harm: { nerve: -0.07, fire: 0.05, heart: -0.04 } };
function bend(temper: Temper, born: Temper, v: number, how: keyof typeof BENDS): void { for (const a of AXES) { const d = BENDS[how]![a]; if (d) temper[a] = clamp(temper[a] + d * Math.abs(v), Math.max(-1, born[a] - 0.5), Math.min(1, born[a] + 0.5)); } }
/** Something went deep enough to stay. */
function mark(w: World, p: Person, v: number, text: string, who?: Id, t = w.now, how: keyof typeof BENDS = v < 0 ? 'loss' : 'joy'): void {
  const s = p.soul!; s.marks.push({ t, v, text, ...(who ? { who } : {}) }); if (s.marks.length > 10) s.marks.splice(s.marks.indexOf([...s.marks].sort((a, b) => Math.abs(a.v) - Math.abs(b.v) || a.t - b.t)[0]!), 1);
  bend(s.temper, s.born, v, how);
}
export const left = (w: World, s: Soul): number => (s.mood ? s.mood.v * 0.5 ** ((w.now - s.mood.t) / s.mood.half) : 0);
/** Something happened and it does something to them. How long it stays depends on its weight and on who they are. */
export function stir(w: World, p: Person | undefined, v: number, why: string, o: { who?: Id; how?: keyof typeof BENDS } = {}): void {
  if (!p?.alive || p.being || p.visitor || w.age(p) < 3 || Math.abs(v) < 0.04) return; const s = soulOf(w, p), was = left(w, s), felt = v * (v < 0 ? 1 - 0.25 * s.temper.light : 1 + 0.25 * s.temper.light), sum = clamp(v <= -0.2 && was > 0 ? felt : was + felt, -1, 1); // A blow is not softened by a pleasant morning.
  const hold = (3 + 57 * Math.min(1, Math.abs(v)) ** 1.5) * HOUR * (v < 0 ? 1 - 0.4 * s.temper.light : 1 + 0.2 * s.temper.light) * (1 - 0.2 * s.temper.fire), kept = s.mood && Math.abs(was) > Math.abs(felt) && Math.sign(was) === Math.sign(sum);
  s.mood = { v: sum, t: w.now, half: kept ? s.mood!.half : hold, why: kept ? s.mood!.why : why }; if (Math.abs(v) >= 0.45) mark(w, p, v, why, o.who, w.now, o.how); w.touch(p);
}
/** Told of everything that enters the record. Only what touches somebody goes on from here. */
export function live(w: World, e: EventRecord): void {
  const f = FELT[e.kind]; if (!f) return; const [a, b, c] = e.people.map((x) => w.person(x)), name = (p: Person | undefined, q: Person | undefined): string => (p && q ? (w.veiled(p, q) ? undefined : p.knows[q.id]) ?? w.nameFor(p, q) : 'somebody'); f(w, e, a, b, c, name);
}
type Felt = (w: World, e: EventRecord, a: Person | undefined, b: Person | undefined, c: Person | undefined, name: (p: Person | undefined, q: Person | undefined) => string) => void;
const rise: Felt = (w, e, a) => stir(w, a, e.kind === 'office.taken' ? 0.5 : 0.35, e.text.replace(/^.*? became /, 'you became '), { how: 'pride' });
const blow: Felt = (w, _e, a, b, _c, name) => { stir(w, b, -0.5, name(b, a) + ' struck you', { ...(a && !(b && w.veiled(b, a)) ? { who: a.id } : {}), how: 'harm' }); };
const FELT: Record<string, Felt> = {
  'person.died': (w, _e, a, _b, _c, name) => { if (a) for (const q of w.humans()) { if (q.id === a.id || q.visitor) continue; const t = q.ties?.[a.id], near = kinship(q, a) || (t ? Math.max(0, t.warmth) * t.closeness * 0.7 : 0); if (near > 0.12) stir(w, q, -near, (mine(q, a) || name(q, a)) + ' died', { who: a.id }); } },
  'person.born': (w, _e, a, b, c) => { for (const q of [a, c]) stir(w, q, 0.7, 'your child was born', b ? { who: b.id } : {}); },
  'birth.lost': (w, _e, a) => stir(w, a, -0.8, 'the child you were expecting was lost'),
  'offer.agreed': (w, e, a, b, _c, name) => { const big = / offer: household\b/.test(e.text) ? 0.7 : / offer: child\b/.test(e.text) ? 0.4 : 0.08; for (const [p, q] of [[a, b], [b, a]] as const) stir(w, p, big, big === 0.7 ? 'you and ' + name(p, q) + ' made a home together' : big === 0.4 ? 'you and ' + name(p, q) + ' want a child' : name(p, q) + ' and you came to an agreement', q ? { who: q.id } : {}); },
  'offer.declined': (w, e, a, b, _c, name) => stir(w, b, / offer: (?:household|child)\b/.test(e.text) ? -0.3 : -0.08, name(b, a) + ' turned you down', { how: 'shame' }),
  'household.parted': (w, _e, a, b, _c, name) => { stir(w, b, -0.85, name(b, a) + ' left you', { how: 'shame', ...(a ? { who: a.id } : {}) }); stir(w, a, -0.45, 'you left ' + name(a, b), b ? { who: b.id } : {}); },
  'person.hurt': (w, _e, a) => stir(w, a, -0.25 - 0.35 * (1 - (a?.body.vitality ?? 100) / 100), 'you were hurt', { how: 'harm' }), 'fight.struck': blow, 'fight.shot': blow,
  'fight.yielded': (w, _e, a, b, _c, name) => { stir(w, a, -0.45, 'you had to give in to ' + name(a, b), { how: 'shame' }); stir(w, b, 0.25, name(b, a) + ' gave in to you', { how: 'pride' }); },
  'trade.taken': rise, 'office.taken': rise, 'structure.raised': (w, _e, a) => stir(w, a, 0.3, 'you finished building something that stands', { how: 'pride' }), 'place.settled': (w, _e, a) => stir(w, a, 0.6, 'you made a home where nobody had lived before'),
  'person.buried': (w, _e, a, b, _c, name) => stir(w, a, -0.15, 'you buried ' + name(a, b)), 'contact.embraced': (w, _e, a, b, _c, name) => { stir(w, a, 0.12, name(a, b) + ' was in your arms'); stir(w, b, 0.15, name(b, a) + ' embraced you'); }, 'care.given': (w, _e, a, b, _c, name) => { stir(w, b, 0.12, name(b, a) + ' looked after you'); stir(w, a, 0.06, 'you could help ' + name(a, b)); },
  'sea.crossed': (w, _e, a) => stir(w, a, 0.12, 'you crossed the water'), 'play.ended': (w, e) => { for (const x of e.people) stir(w, w.person(x), 0.08, 'you had a good time with the others'); }, 'person.killed': (w, _e, a, b, _c, name) => stir(w, a, -0.8, 'you killed ' + name(a, b), { how: 'harm', ...(b ? { who: b.id } : {}) }),
};
/** Once a day. A long peace heals, a longing wakes, and one that has lost its object looks for another. */
export function grow(w: World, p: Person): void {
  if (p.being || p.visitor) return; const s = soulOf(w, p); for (const a of AXES) s.temper[a] += (s.born[a] - s.temper[a]) * 0.008;
  if (!s.wish && w.age(p) >= 12) s.wish = wake(w, p, s); else if (s.wish && !s.wish.own && s.wish.who && !w.person(s.wish.who)?.alive) { (s.was ??= []).push(s.wish); s.wish = wake(w, p, s, s.was.length); if (s.was.length > 3) s.was.shift(); }
}

// ------------------------------------------------------------ thinking about oneself
/** Whether a quiet hour goes to the whole of life this time. */
export function due(w: World, p: Person): 'longing' | 'story' | undefined {
  const s = p.soul, age = w.age(p); if (!s?.wish || age < 14) return undefined; const deep = s.marks.filter((m) => Math.abs(m.v) >= 0.6).at(-1)?.t ?? 0;
  if (!s.wish.own || deep > s.wish.t && w.now - s.wish.t > 4 * DAY) return 'longing';
  return age >= 18 && w.now - Math.max(s.wish.t, s.story?.t ?? 0) > DAY && (!s.story || deep > s.story.t || w.now - s.story.t > 12 * DAY) ? 'story' : undefined;
}
/** From now on their own wording counts. */
export function own(w: World, p: Person, what: 'longing' | 'story', words: string): void {
  const s = soulOf(w, p), text = words.replace(/\s+/g, ' ').trim().slice(0, 320); if (text.length < 12) return;
  if (what === 'story') s.story = { text, t: w.now };
  else { const old = s.wish, kind = old && WISHES[old.kind]?.re.test(text) ? old.kind : Object.entries(WISHES).find(([, k]) => k.re.test(text))?.[0] ?? LONGING.find(([, re]) => re.test(text))?.[0] ?? old?.kind ?? 'own'; if (old?.own && old.text !== text) { (s.was ??= []).push(old); if (s.was.length > 3) s.was.splice(1, 1); } s.wish = { kind, text, t: w.now, own: true, ...(old?.who && kind === old.kind ? { who: old.who } : {}) }; }
  w.touch(p);
}

// ------------------------------------------------------------ as they would put it
/** What they know about themselves, more of it with the years. */
export function selfOf(w: World, p: Person): string[] {
  const s = p.soul, age = w.age(p); if (!s || age < 3) return [];
  const plain = (a: Axis): number => Math.abs(s.temper[a]) + (p.dispositions.some((d) => Math.abs(NATURE[d]?.[a] ?? 0) >= 0.5) ? 0.4 : 0), strong = [...AXES].sort((a, b) => plain(b) - plain(a)).slice(0, 2).map((a) => { const xs = TEMPER[a][s.temper[a] < 0 ? 0 : 1]; return xs[Math.floor(chance(w.seed, p.id, a) * xs.length)]!; });
  const out = [strong.join(' '), age < 7 ? 'You love ' + s.loves[0] + '.' : 'You love ' + list(s.loves) + '.' + (age < 12 ? '' : ' You cannot stand ' + s.cannot + '.')]; if (age < 7) return out;
  out.push([age < 16 && LATER.test(s.fear) ? '' : 'You are afraid of ' + s.fear.replace(/^that /, 'one thing, that ') + '.', age < 12 ? '' : s.flaw].filter(Boolean).join(' '), s.speech.replace(', and you ', ', and now and then you ')); if (!out[2]) out.splice(2, 1); const bent = (xs: Part[], what: string): string => part(xs, s.born, [], w.seed, p.id, what), bred = Object.entries(TAUGHT).map(([k, xs]) => ({ xs, v: (p.ways?.v as Record<string, number> | undefined)?.[k] ?? 0 })).sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0]!;
  out.push([bent(TONGUE, 'tongue'), bent(FRIGHT, 'fright'), age < 14 ? '' : bent(GRIEF, 'grief'), age >= 12 && Math.abs(bred.v) > 0.3 ? bred.xs[bred.v < 0 ? 0 : 1] : ''].filter(Boolean).join(' ')); if (!s.wish) return out;
  out.push(s.wish.own ? 'What you want most from life, as you once put it: "' + s.wish.text + '"' : (age < 18 ? 'Lately one wish keeps coming back: ' : 'One wish has never left you: ') + s.wish.text + '.' + TAILS[Math.floor(chance(w.seed, p.id, 'tail') * TAILS.length)]!);
  if (age >= 55 && s.was?.[0]) out.push('When you were younger it was something else: ' + (s.was[0].own ? '"' + s.was[0].text + '"' : s.was[0].text + '.'));
  if (s.story) out.push('How you told your life to yourself ' + ago(w.now - s.story.t) + ': "' + s.story.text + '"');
  const last = s.marks.filter((m) => m.t > (s.story?.t ?? 0) && Math.abs(m.v) >= 0.5 && w.now - m.t < 24 * DAY).slice(-2); if (last.length) out.push('This is still with you: ' + last.map((m) => m.text + ' (' + ago(w.now - m.t) + ')').join(', ') + '.');
  return out;
}
/** What the last hours or days have left behind, and why. */
export function moodOf(w: World, p: Person): string[] {
  const s = p.soul; if (!s?.mood) return []; const v = left(w, s), size = Math.abs(v); if (size < 0.14) return [];
  return [(v < 0 ? (size > 0.6 ? 'You can hardly think of anything else: ' : size > 0.3 ? 'It weighs on you that ' : 'It still bothers you a little that ') : size > 0.6 ? 'You could tell everybody: ' : size > 0.3 ? 'You are glad that ' : 'You are in a better mood than usual, because ') + s.mood.why + '.'];
}
/** Words that bring back what belongs to a longing. */
export const cuesOf = (p: Person): string[] => (p.soul?.wish ? [p.soul.wish.text, ...p.soul.marks.slice(-3).map((m) => m.text)] : []);
const stems = (s: string): Set<string> => new Set(s.toLowerCase().split(/[^\p{L}]+/u).filter((x) => x.length > 4).map((x) => x.slice(0, 5)));
/** Days an intention stays without being thought of again. What touches a longing outlasts a passing idea. */
export function holds(p: Person): number { const s = p.soul; if (!p.aim || !s) return 6 * aheadOf(p); const about = stems([s.wish?.text ?? '', s.story?.text ?? '', ...s.marks.map((m) => m.text)].join(' ')), hits = [...stems(p.aim)].filter((x) => about.has(x)).length; return (3 + 5 * Math.min(3, hits)) * (1 + 0.4 * s.temper.hands) * aheadOf(p); }

// ------------------------------------------------------------ habit
const DOINGS: Record<string, Lean> = {
  'keeping company': { heart: 0.5 }, visiting: { heart: 0.4, give: 0.2 }, playing: { light: 0.5, heart: 0.2 }, walking: { heart: -0.3, wonder: 0.2 }, reading: { wonder: 0.3, heart: -0.3 }, 'looking round': { wonder: 0.5, nerve: 0.2 }, resting: { hands: -0.3 }, cleaning: { hands: 0.4 }, carpentry: { hands: 0.3 }, pottery: { hands: 0.3 }, weaving: { hands: 0.3 }, smithing: { hands: 0.3 },
  sparring: { nerve: 0.4, fire: 0.3 }, hunting: { nerve: 0.3 }, 'crossing the water': { nerve: 0.3, wonder: 0.3 }, 'lashing a raft': { nerve: 0.3, wonder: 0.3 }, healing: { give: 0.4 }, teaching: { give: 0.3, heart: 0.2 }, 'visiting a grave': { light: -0.4 }, 'getting to know people': { heart: 0.4, nerve: 0.2 }, herding: { give: 0.2, heart: -0.2 },
};
/** What asks for sitting still a long time. */
const LONG = new Set(['reading', 'putting something on paper', 'carpentry', 'pottery', 'weaving', 'smithing', 'lessons', 'at the computer']);
/** How much more or less an everyday doing calls to this person than to others: between 0.65 and 1.6. */
export function tilt(w: World, p: Person, doing: string): number {
  const s = p.soul; if (!s) return 1; const lean = DOINGS[doing], v = left(w, s); let n = lean ? Math.exp(AXES.reduce((x, a) => x + (lean[a] ?? 0) * s.temper[a], 0) * 0.8) : 1;
  if (LONG.has(doing)) n *= patienceOf(p); if (s.wish && WISHES[s.wish.kind]?.to.includes(doing)) n *= 1.3; if (p.aim?.toLowerCase().includes(doing.slice(0, Math.max(4, doing.length - 3)))) n *= 1.3;
  if (v < -0.25) n *= doing === 'visiting a grave' && / died$/.test(s.mood!.why) ? 1.6 : doing === 'playing' ? 0.7 : doing === 'walking' || doing === 'resting' ? 1.2 : 1; else if (v > 0.25 && (doing === 'playing' || doing === 'keeping company' || doing === 'visiting')) n *= 1.2;
  return clamp(n, 0.65, 1.6);
}
/** Added to the warmth between two people when somebody looks for company. */
export function seek(w: World, p: Person, q: Person): number {
  const s = p.soul; if (!s) return 0; const low = left(w, s) < -0.25, t = p.ties?.[q.id]; return (s.wish?.who === q.id ? 0.25 : 0) + (low && t ? 0.2 * t.closeness : 0) + (q.soul ? 0.06 * (1 - Math.abs(s.temper.light - q.soul.temper.light)) : 0);
}
