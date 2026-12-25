// What a person can do, written as short sentences a small model can both read and write.
// One table gives the lines shown in the prompt, the pattern the answer must match, and the way back to a Step.
import type { ActionSpec, Identity, Observation, Step, Verb } from '../../shared/mind.ts';
import { namesOf, resolveName, type Named } from './names.ts';

type Slot = 'person' | 'foe' | 'prey' | 'weapon' | 'needy' | 'skill' | 'group' | 'grown' | 'single' | 'partner' | 'held' | 'thing' | 'piece' | 'loose' | 'any' | 'away' | 'sight' | 'novel' | 'solid' | 'growing' | 'plant' | 'food' | 'text' | 'seat' | 'bed' | 'written' | 'lid' | 'fire' | 'offer' | 'element' | 'field' | 'n' | 'long' | 'far' | 'dir' | 'manner' | 'pursuit' | 'gift' | 'word' | 'strange' | 'path' | 'file' | 'folder' | 'page' | 'reader' | 'board' | 'technique' | 'spoken' | 'known' | 'knight' | 'raised';
interface Piece { field: keyof Omit<Step, 'verb'>; slot: Slot }
/** Braces hold field:slot. Words outside them are written as they stand. */
interface Form { verb: Verb; form: string; show?: string; set?: Partial<Step>; grown?: boolean; /** Shown only when somebody thinks at length or follows an aim. It is understood at any time. */ wander?: boolean }

const MATERIAL: Partial<Record<Slot, RegExp>> = {
  food: /\b(?:food|bread|meal|stew|soup|fish|shellfish|greens|roots|grain|berr(?:y|ies)|fruit|cheese|portions?|flour|meat|eggs?|nuts?|beans?|porridge|sack)\b/i,
  seat: /\b(?:stool|bench|seat|chair|desk|table|log|mat)\b/i,
  bed: /\b(?:bed|cot|mat|cradle|hammock)\b/i,
  written: /\b(?:writing|written|book|register|ledger|sheet|letter|sign|board|note|diary|plate|plaque|page|marked|tray)\b/i,
  lid: /\b(?:door|chest|crate|barrel|cabinet|drawer|box|shut|house|home|cottage|room|hall|shelf|jar|workshop|storehouse|gate)\b/i,
  fire: /\b(?:hearth|lantern|fire|lamp|candle|wood|burning|lit|fuel|stove|kiln|oven)\b/i,
};
/** Too heavy or too much part of a place to walk off with. */
const FIXTURE = /\b(?:table|bench|bell|barrel|chest|bed|desk|hearth|shelf|cabinet|workbench|loom|kiln|oven|stove|well|banner|monitor|cradle|counter)\b/i;
const NEEDY = /\b(?:shivering|limping|guarding|pale and|unsteady|collapsed|worn out|lying on the ground|baby|infant|crying|weeping|hurt|bleeding|ill|sick|wounded)\b/i;
const GROWING = /\b(?:garden|field|plant|animal|goat|sheep|hen|chicken|dog|cat|fire|hearth|burning)\b/i;
const DIRECTIONS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const MINOR = /\b(?:child|baby|infant|girl|boy|young (?:person|woman|man))\b/i;

/** Said of people one holds dear or gets on with. Nobody raises a hand against them by a slip of the pen. */
/** Near enough to think of a life together. Getting on well with a neighbour is not. */
const CLOSE = /\b(?:dear to you|fond of them|close to you|like them)\b/i;
const LIKED = /\b(?:dear to you|fond of them|close to you|like them|get on well|shares your household|your (?:parent|child)|in your care|looks after you)\b/i;
const ANGRY = /\b(?:bad blood|cannot stand)\b/i, BEAST = /\b(?:hen|goat|chick|kid goat|pale creature)\b/i;
/** In the hands, not slung on the back: half a village may go about with something on the back and mean nothing by it. */
const drawn = (l: Lexis, n: Named): boolean => ARMED.test(n.about) && !/packed away/.test(l.o.body.holding.find((h) => h.ref === n.ref)?.where ?? '');
const ARMED = /\b(?:sword|spear|bow|club|cudgel)\b/i, WEAPON = /\b(?:sword|spear|club|cudgel|axe|knife|hammer|shield)\b/i;
const FORMS: Form[] = [
  { verb: 'say', form: 'say to {target:person}: {text:text}', show: 'say to PERSON: your exact words' },
  { verb: 'say', form: 'whisper to {target:person}: {text:text}', set: { manner: 'whisper' }, show: '' },
  { verb: 'say', form: 'say aloud: {text:text}', show: '' },
  { verb: 'say', form: 'shout: {text:text}', set: { manner: 'shout' }, show: 'shout: your exact words' },
  { verb: 'gesture', form: 'show {target:person} by signs: {text:text}', show: 'show PERSON by signs: the sign, such as nod or point' },
  { verb: 'work', form: 'work at {manner:pursuit} for {minutes:long} minutes' },
  { verb: 'go', form: 'go to {target:away}' },
  { verb: 'go', form: 'run to {target:away}', set: { manner: 'run' }, show: '' },
  { verb: 'go', form: 'walk {bearing:dir} {amount:far} steps' },
  { verb: 'go', form: 'swim {bearing:dir} {amount:far} steps', set: { manner: 'swim' }, wander: true },
  { verb: 'go', form: 'climb onto {target:thing}', set: { manner: 'onto' }, show: '' },
  { verb: 'go', form: 'lead {other:person} to {target:away}', set: { manner: 'lead' }, show: 'lead PERSON to PLACE (you walk there together)' },
  { verb: 'follow', form: 'follow {target:person} for {minutes:n} minutes' },
  { verb: 'turn', form: 'turn to {target:any}', show: '' },
  { verb: 'embrace', form: 'embrace {target:person}' },
  { verb: 'play', form: 'play with {target:person}' },
  { verb: 'play', form: 'play alone' },
  { verb: 'sing', form: 'sing' },
  { verb: 'sing', form: 'sing: {text:text}', show: '' },
  { verb: 'compose', form: 'make up a tune' },
  { verb: 'seek', form: 'look about for somebody like this: {text:text}', show: 'look about for somebody like this: how they look, such as a tall man with red braids', wander: true },
  { verb: 'groom', form: 'draw a cloth over your head as a hood', set: { manner: 'hood' }, show: '', wander: true },
  { verb: 'groom', form: 'shave your beard', set: { manner: 'shave' }, show: '', wander: true },
  { verb: 'groom', form: 'dye your hair {label:text}', set: { manner: 'dye' }, show: 'dye your hair black, brown, red, fair, grey, blue or green', wander: true },
  { verb: 'tend', form: 'tend {target:growing}' },
  { verb: 'fish', form: 'fish' },
  { verb: 'clean', form: 'clean {target:solid}' },
  { verb: 'clean', form: 'clean up here' },
  { verb: 'repair', form: 'repair {target:solid}' },
  { verb: 'bury', form: 'bury {target:sight}' },
  { verb: 'eat', form: 'eat {target:food}' },
  { verb: 'eat', form: 'eat', show: '' },
  { verb: 'drink', form: 'drink' },
  { verb: 'cook', form: 'cook {target:food}' },
  { verb: 'feed', form: 'feed {target:person}' },
  { verb: 'feed', form: 'feed {target:person} with {other:food}', show: '' },
  { verb: 'gather', form: 'gather {target:plant}' },
  { verb: 'gather', form: 'gather at the shore', show: '' },
  { verb: 'harvest', form: 'harvest {target:plant}' },
  { verb: 'plant', form: 'sow {target:held}' },
  { verb: 'take', form: 'take {target:loose}' },
  { verb: 'put', form: 'put down {target:held}' },
  { verb: 'put', form: 'put {target:held} {manner:manner} {other:thing}' },
  { verb: 'give', form: 'give {target:held} to {other:person}' },
  { verb: 'look', form: 'look at {target:novel}' },
  { verb: 'read', form: 'read {target:written}' },
  { verb: 'write', form: 'write on {target:written}: {text:text}', show: 'write on WRITING: what you want to put down' },
  { verb: 'write', form: 'write on a fresh sheet: {text:text}', show: 'write on a fresh sheet: what you want to put down' },
  { verb: 'copy', form: 'copy {target:written}', wander: true },
  { verb: 'open', form: 'open {target:lid}', show: '' },
  { verb: 'close', form: 'close {target:lid}', show: '' },
  { verb: 'lock', form: 'lock {target:lid}', show: '' },
  { verb: 'unlock', form: 'unlock {target:lid}', show: '' },
  { verb: 'use', form: 'use {target:thing}' },
  { verb: 'use', form: 'use {target:held} on {other:any}', show: '' },
  { verb: 'turn_handle', form: 'turn the handle of {target:thing}' },
  { verb: 'kindle', form: 'light {target:fire}' },
  { verb: 'douse', form: 'put out {target:fire}' },
  { verb: 'sit', form: 'sit down' },
  { verb: 'sit', form: 'sit at {target:seat}' },
  { verb: 'stand', form: 'stand up' },
  { verb: 'lie_down', form: 'lie down', show: '' },
  { verb: 'sleep', form: 'sleep in {target:bed}' },
  { verb: 'sleep', form: 'sleep' },
  { verb: 'rest', form: 'rest for {minutes:n} minutes' },
  { verb: 'wait', form: 'wait {minutes:n} minutes' },
  { verb: 'support', form: 'care for {target:needy}', show: 'care for PERSON (steady, warm or tend somebody weak, cold or hurt)' },
  { verb: 'support', form: 'care for {target:needy} with {other:held}', show: '' },
  { verb: 'hold', form: 'take hold of {target:sight}', show: '' },
  { verb: 'release', form: 'let go' },
  { verb: 'carry', form: 'carry {target:person}', show: '' },
  { verb: 'guard', form: 'guard yourself for {minutes:n} minutes' },
  { verb: 'strike', form: 'strike {target:foe} with {other:weapon}', set: { manner: 'full' } },
  { verb: 'strike', form: 'strike {target:foe}', set: { manner: 'full' } },
  { verb: 'strike', form: 'strike {target:foe} with the technique {label:technique}', set: { manner: 'full' } },
  { verb: 'strike', form: 'threaten {target:foe}', set: { manner: 'warn' } },
  { verb: 'strike', form: 'practise blows with {target:foe}', set: { manner: 'hold back' }, show: '' },
  { verb: 'strike', form: 'kill {target:prey} for meat', set: { manner: 'full' } },
  { verb: 'shoot', form: 'shoot at {target:foe}', set: { manner: 'full' } },
  { verb: 'shoot', form: 'shoot {target:prey}', set: { manner: 'full' } },
  { verb: 'push', form: 'push {target:sight}, {manner:manner}' },
  { verb: 'pull', form: 'pull {target:sight}, {manner:manner}', show: '' },
  { verb: 'cut', form: 'cut {target:piece} {manner:manner}' },
  { verb: 'cut', form: 'cut down {target:plant}', show: '' },
  { verb: 'shape', form: 'shape {target:piece} {manner:manner}' },
  { verb: 'join', form: '{manner:manner} {target:thing} to {other:thing}', show: 'lash|pin|pivot THING to THING (fastens two pieces that touch, for good or, with pivot, so that one turns on the other)' },
  { verb: 'loosen', form: 'loosen {target:thing}', show: '' },
  { verb: 'dig', form: 'dig here' },
  { verb: 'delve', form: 'dig under the ground: {text:text}', show: 'dig under the ground: what it is to be and where it leads (a cellar 4 by 3, a passage north, deeper, a prop, a door)' },
  { verb: 'pour', form: 'fill {target:thing}', show: '' },
  { verb: 'pour', form: 'pour {target:thing} over {other:any}' },
  { verb: 'measure', form: 'measure {target:thing}', show: '' },
  { verb: 'answer', form: 'agree to {target:offer}', set: { manner: 'agree' } },
  { verb: 'answer', form: 'decline {target:offer}', set: { manner: 'decline' } },
  { verb: 'propose', form: 'ask {target:single} to share a household: {text:text}', set: { manner: 'household' }, grown: true, show: 'ask PERSON to share a household: your words' },
  { verb: 'propose', form: 'ask {target:partner} to have a child together: {text:text}', set: { manner: 'child' }, grown: true, show: 'ask PERSON to have a child together: your words' },
  { verb: 'propose', form: 'ask {target:grown} to share care of a child: {text:text}', set: { manner: 'care' }, grown: true, show: '' },
  { verb: 'propose', form: 'offer {target:person} a trade: {text:text}', set: { manner: 'trade' }, show: 'offer PERSON a trade: what for what' },
  { verb: 'propose', form: 'offer {target:person} this: {text:text}', set: { manner: 'other' }, show: '' },
  { verb: 'propose', form: 'ask {target:person} to take you into service: {text:text}', set: { manner: 'serve' }, grown: true },
  { verb: 'propose', form: 'offer {target:person} a place in your service: {text:text}', set: { manner: 'hire' }, grown: true },
  { verb: 'propose', form: 'ask {target:person} for ground to work for a share: {text:text}', set: { manner: 'tenancy' }, grown: true },
  { verb: 'propose', form: 'offer {target:person} your ground to work for a share: {text:text}', set: { manner: 'lease' }, grown: true },
  { verb: 'propose', form: 'swear to {target:person} to stand by them with arms: {text:text}', set: { manner: 'oath' }, grown: true },
  { verb: 'propose', form: 'ask {target:person} to stand by you with arms: {text:text}', set: { manner: 'retain' }, grown: true },
  { verb: 'propose', form: 'ask {target:person} to lend you food: {text:text}', set: { manner: 'borrow' }, grown: true },
  { verb: 'propose', form: 'offer {target:person} food as a loan: {text:text}', set: { manner: 'lend' }, grown: true },
  { verb: 'propose', form: 'ask {target:person} to let you off what you owe: {text:text}', set: { manner: 'relief' }, grown: true },
  { verb: 'propose', form: 'ask {target:person} to take you as a pupil in {text:text}', set: { manner: 'pupil' }, show: 'ask PERSON to take you as a pupil in WHICH CRAFT', wander: true },
  { verb: 'propose', form: 'ask {target:grown} to judge whether you are a master of {text:text}', set: { manner: 'proof' }, grown: true, show: 'ask PERSON to judge whether you are a master of WHICH CRAFT', wander: true },
  { verb: 'propose', form: 'ask {target:grown} for a duel: {text:text}', set: { manner: 'duel' }, grown: true, show: 'ask PERSON for a duel: sticks, covered blades or bare steel, to the first touch or to three touches', wander: true },
  { verb: 'propose', form: 'ask {target:knight} to take you as a squire' , set: { manner: 'squire' } },
  { verb: 'propose', form: 'offer to make {target:raised} a knight', set: { manner: 'accolade' }, grown: true },
  { verb: 'devise', form: 'work out a technique called {text:word}: {label:text}', set: { manner: 'blow' }, show: 'work out a technique called NAME: two to four of high cut, low cut, side cut, rising cut, turning cut, lunge, parry, shield push, step back, feint, high guard, low guard', wander: true },
  { verb: 'devise', form: 'find words called {text:word} for your gift of {manner:gift}: {label:text}', show: 'find words called NAME for your gift of GIFT: thread|wall|ring|point|veil, then the words you will speak', wander: true },
  { verb: 'claim', form: 'say that {manner:manner} here is yours', grown: true, show: 'say that ground|house|rule here is yours' },
  { verb: 'claim', form: 'say that the great building here is yours', set: { manner: 'work' }, grown: true },
  { verb: 'claim', form: 'say that the great building here belongs to everybody', set: { manner: 'open' }, grown: true },
  { verb: 'acknowledge', form: 'acknowledge who rules here', set: { manner: 'yes' }, grown: true },
  { verb: 'acknowledge', form: 'refuse to be ruled', set: { manner: 'no' }, grown: true },
  { verb: 'acknowledge', form: 'stand up against the ruler', set: { manner: 'stand up' }, grown: true },
  { verb: 'decree', form: 'decree {manner:manner}', grown: true, show: 'decree part|peace|theft|arms|land|free' },
  { verb: 'quit', form: 'end the {manner:manner} between you and {target:person}', grown: true, show: 'end the service|oath|lease|debt between you and PERSON' },
  { verb: 'grant', form: 'give {target:person} {manner:manner} to hold', grown: true, show: 'give PERSON ground|house|work|rule|crown to hold' },
  { verb: 'show_how', form: 'teach {target:person} {label:skill}' },
  { verb: 'show_how', form: 'show {target:person} how {label:known} is done', wander: true },
  { verb: 'name', form: 'name {target:any} {text:word}', show: '' },
  { verb: 'remember', form: 'remember: {text:text}', show: '' },
  { verb: 'guess_word', form: 'guess that {label:strange} means {text:text}', show: 'guess that WORD means MEANING (for a strange word)' },
  { verb: 'found_group', form: 'start {manner:manner} group: {text:text}', show: 'start open|private group: its name', wander: true },
  { verb: 'found_group', form: 'found an order of knights: {text:text}', set: { manner: 'order' }, grown: true, show: 'found an order of knights: its name, a colon, and the vow of its people', wander: true },
  { verb: 'invite', form: 'invite {target:person} into {label:group}' },
  { verb: 'resign', form: 'leave the group {label:group}', wander: true },
  { verb: 'appoint', form: 'appoint {target:person} in {label:group} as {text:text}', show: '' },
  { verb: 'issue', form: 'seal {target:written}' },
  { verb: 'dispute', form: 'mark {target:written} as disputed: {text:text}', show: '' },
  { verb: 'restrict', form: 'set aside {target:thing} for {label:group}', wander: true },
  { verb: 'gift', form: 'speak {label:spoken} at {target:sight} with your gift of {manner:gift}' },
  { verb: 'gift', form: 'draw warmth into {target:sight}', set: { manner: 'heat' } },
  { verb: 'gift', form: 'draw the warmth out of {target:sight}', set: { manner: 'cold' } },
  { verb: 'gift', form: 'send a breath of wind at {target:sight}', set: { manner: 'air' } },
  { verb: 'gift', form: 'draw {target:thing} tighter together', set: { manner: 'bond' } },
  { verb: 'gift', form: 'feel for somebody dear who is far away', set: { manner: 'bond' } },
  { verb: 'gift', form: 'give back the last words you heard', set: { manner: 'echo' } },
  { verb: 'gift', form: 'listen for old sounds in {target:solid}', set: { manner: 'echo' } },
  { verb: 'gift', form: 'use your gift of {manner:gift} on {target:any}', show: '' },
  { verb: 'gift', form: 'use your gift of {manner:gift}', show: '' },
  { verb: 'visit', form: 'open the page {text:page}' },
  { verb: 'visit', form: 'write a letter to {text:reader}', show: 'write a letter to PERSON (opens an empty letter to them)' },
  { verb: 'click', form: 'click {target:element}' },
  { verb: 'type', form: 'type into {target:field}: {text:text}', set: { manner: 'submit' }, show: 'type into FIELD: what you want to write there' },
  { verb: 'type', form: 'fill in {target:field}, not sending yet: {text:text}', set: { manner: 'plain' }, show: '' },
  { verb: 'press', form: 'press {text:word}', show: 'press Enter | Tab | Escape' },
  { verb: 'scroll', form: 'scroll down', set: { amount: 1 } },
  { verb: 'scroll', form: 'scroll up', set: { amount: -1 }, show: '' },
  { verb: 'terminal', form: 'enter the command: {text:text}', show: 'enter the command: one line (the shell of this computer, with node, python3 and git)' },
  { verb: 'open_file', form: 'open the file {label:file}', show: 'open the file NAME.txt' },
  { verb: 'save_file', form: 'save the file {label:file}: {text:text}', show: 'save the file NAME.txt: what it should contain (.txt for plain words, .html for a page, .js for a program)' },
  { verb: 'publish', form: 'publish what is open as {label:word}' },
  { verb: 'publish', form: 'publish the folder {text:folder} as {label:word}' },
  { verb: 'withdraw', form: 'withdraw the program {label:word}', show: '' },
  { verb: 'install', form: 'put the program {label:text} on {target:board}', show: 'put the program PROGRAM on BOARD (one line of JavaScript, run again and again. On a board in1 to in4 and out1 to out4 are plain numbers from 0 to 1, and a program assigns to an out with =, with ; between two assignments. There is no page and no document on a board)' },
  { verb: 'install', form: 'install the file {label:file} on {target:board}', show: 'install the file NAME.js on BOARD' },
  { verb: 'load', form: 'fix {target:piece} on the workbench' },
  { verb: 'unload', form: 'free the piece on the workbench' },
  { verb: 'allow', form: 'allow {amount:n} operations', show: 'allow N operations (lets a program at this desk work the piece that is fixed to the workbench: saw it, mill holes and hollows, cut an outline, turn it round, engrave it)' },
  { verb: 'allow', form: 'allow {amount:n} cuts', show: '' },
  { verb: 'connect', form: 'wire {target:thing} post {label:path} to {other:thing}', show: 'wire THING post FROM>TO to THING' },
  { verb: 'disconnect', form: 'pull the wires off {target:thing}', show: '' },
];
const COVERED = new Set(FORMS.map((f) => f.verb));
/** Verbs without an own entry are built from the fields their spec names. */
function formsFor(a: ActionSpec): Form[] {
  if (COVERED.has(a.verb)) return FORMS.filter((f) => f.verb === a.verb && (a.verb !== 'propose' && a.verb !== 'found_group' || !a.manners || !f.set?.manner || a.manners.includes(f.set.manner)));
  const verb = a.verb.replaceAll('_', ' ');
  const has = (f: keyof Omit<Step, 'verb'>): boolean => a.fields.includes(f);
  const tail = `${a.manners?.length && has('manner') ? ' {manner:manner}' : ''}${has('label') ? ' {label:text}' : has('text') ? ': {text:text}' : ''}`;
  const means = a.means.length > 110 ? `${a.means.slice(0, 110)}…` : a.means;
  const forms: Form[] = [];
  if (tail || !has('target')) forms.push({ verb: a.verb, form: verb + tail });
  if (has('target')) forms.push({ verb: a.verb, form: `${verb} {target:any}${tail && !has('label') && !has('text') ? tail : ''}` });
  if (has('target') && has('other')) forms.push({ verb: a.verb, form: `${verb} {target:any} with {other:any}`, show: '' });
  if (forms[0]) forms[0].show ??= `${shown(forms[0].form, a).replace(/ words$/, ' WHAT')} (${means.replace(/\.$/, '')})`;
  return forms;
}

const SHOWN: Record<Slot, string> = {
  person: 'PERSON', foe: 'PERSON', prey: 'ANIMAL', weapon: 'HELD THING', grown: 'PERSON', single: 'PERSON', partner: 'PERSON', held: 'HELD THING', thing: 'THING', piece: 'THING', loose: 'THING', any: 'PERSON or THING', away: 'PERSON, THING or PLACE', sight: 'PERSON or THING', novel: 'PERSON or THING', needy: 'PERSON', skill: '', group: 'GROUP', solid: 'THING or PLACE', growing: 'PLANT, ANIMAL or FIRE', plant: 'PLANT', food: 'FOOD', text: 'what you mean', seat: 'SEAT', bed: 'BED', written: 'WRITING', lid: 'THING', fire: 'FIRE',
  offer: 'OFFER', element: 'ELEMENT', field: 'FIELD', n: 'N', long: 'N', far: 'N', dir: 'DIRECTION', manner: 'HOW', pursuit: '', gift: 'GIFT', word: 'WORD', strange: 'WORD', path: 'PATH', file: 'NAME', folder: 'FOLDER', page: 'PAGE', reader: 'PERSON', board: 'BOARD', technique: 'TECHNIQUE', spoken: 'WORDS', known: 'TECHNIQUE', knight: 'KNIGHT', raised: 'PERSON',
};
const PIECE = /\{(\w+):(\w+)\}/g;
const piecesOf = (form: string): Piece[] => [...form.matchAll(PIECE)].map((m) => ({ field: m[1] as Piece['field'], slot: m[2] as Slot }));
function shown(form: string, a: ActionSpec, l?: Lexis): string {
  return form.replace(PIECE, (_m, _f, slot: Slot) => (slot === 'manner' ? (a.manners ?? []).join('|') : slot === 'pursuit' ? (l?.o.pursuits ?? []).map((p) => p.name).join('|') : slot === 'page' && l ? pagesFor(l).join('|') : slot === 'skill' && l ? own(l, /^You are practised at ([^.]+)\.?$/).join('|') : SHOWN[slot]));
}

export const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\/-]/g, '\\$&');
/** The alphabet of what people here say and write. Anything else is a slip of the model. */
export const LATIN = "[A-Za-z0-9 .,;:!?'’()/%&+=<>*#@_-]";
export const RUSSIAN = '[А-Яа-яЁё0-9 .,;:!?()–—-]';

export interface Lexis { names: Named[]; o: Observation; identity: Identity | undefined; textLimit: number; /** The real language of whoever speaks. */ tongue?: 'ru' | 'en' }

function candidates(slot: Slot, l: Lexis): Named[] {
  const { names } = l;
  const of = (...kinds: Named['kind'][]): Named[] => names.filter((n) => kinds.includes(n.kind));
  const goods = of('held', 'thing').filter((n) => n.steps <= 15);
  const relation = (n: Named): string => l.o.people.find((p) => p.ref === n.ref)?.relation ?? '';
  const matching = (from: Named[]): Named[] => { const re = MATERIAL[slot]!; return from.filter((n) => re.test(n.about)); };
  switch (slot) {
    case 'person': return of('person');
    // Violence is open to everybody, but a small model only sees it when there is a reason: somebody attacks, is hated, or the hands hold a weapon.
    case 'foe': {
      const now = l.o.body.sensations.join(' '), seen = (n: Named) => l.o.people.find((p) => p.ref === n.ref), under = /\b(?:is attacking|threatens you|raised a hand against)\b/.test(now), all = of('person').filter((n) => seen(n) && !MINOR.test(n.about) && !BEAST.test(n.about) && !/\ba (?:cat|dog)\b/i.test(n.about));
      const named = (n: Named): boolean => [n.name, seen(n)!.knownAs, seen(n)!.what].some((x) => !!x && now.toLowerCase().includes(x.toLowerCase() + ' is attacking') || !!x && now.toLowerCase().includes(x.toLowerCase() + ' threatens you') || !!x && now.toLowerCase().includes('against ' + x.toLowerCase()));
      return all.filter((n) => under && named(n) || ANGRY.test(seen(n)!.tie ?? '') && n.steps <= 30 || of('held').some((h) => drawn(l, h)) && !LIKED.test((seen(n)!.tie ?? '') + ' ' + (seen(n)!.relation ?? '')));
    }
    case 'prey': return of('held').some((h) => drawn(l, h) || /\b(?:axe|knife)\b/i.test(h.about)) ? of('person').filter((n) => BEAST.test(n.about) && n.steps <= 45) : [];
    case 'weapon': return of('held').filter((n) => WEAPON.test(n.about));
    // Nobody young is ever asked to found a household or a family.
    case 'grown': return of('person').filter((n) => n.steps <= 10 && !MINOR.test(n.about) && !/parent|child|brother|sister|care|looks after/.test(relation(n)));
    // Two people who already share their lives are not courted by a slip of a small model.
    case 'single': return own(l, /^You and (.+) share your lives/).length ? [] : candidates('grown', l).filter((n) => { const p = l.o.people.find((x) => x.ref === n.ref); return !/shares/.test(relation(n)) && !!p?.knownAs && (CLOSE.test(p.tie ?? '') || l.o.body.sensations.some((s) => s.includes(p.knownAs!))); });
    case 'partner': return of('person').filter((n) => !MINOR.test(n.about) && /shares your household/.test(relation(n)));
    case 'held': return of('held');
    case 'thing': return goods;
    case 'knight': return of('person').filter((n) => /\bbearing a .+, the sign of /.test(n.about));
    case 'raised': return own(l, /^(You are a knight of )/).length ? candidates('grown', l) : [];
    // The bench under the wood is not the wood.
    case 'piece': return of('held', 'thing').filter((n) => n.steps <= 4 && !FIXTURE.test(n.name));
    case 'loose': return of('thing').filter((n) => n.steps <= 15 && !FIXTURE.test(n.name));
    case 'away': return names.filter((n) => !['offer', 'element', 'held'].includes(n.kind) && n.steps > 2);
    case 'sight': return [...of('person'), ...goods];
    // Staring at the furniture is what a small model does when it has no idea.
    case 'novel': return [...of('person'), ...goods].filter((n) => !FIXTURE.test(n.name) || /writing|marked/.test(n.about));
    case 'needy': return of('person').filter((n) => NEEDY.test(`${n.about} ${l.o.people.find((p) => p.ref === n.ref)?.doing ?? ''}`));
    case 'solid': return [...goods, ...of('place').filter((n) => n.steps <= 60)];
    case 'growing': return [...of('plant'), ...[...goods, ...of('place')].filter((n) => GROWING.test(n.about))];
    case 'plant': return of('plant');
    case 'offer': return of('offer');
    case 'element': return of('element');
    case 'field': { const f = of('element').filter((n) => /\b(?:field|input|text ?box|textbox|textarea|search|editor|combobox)\b/i.test(n.about)); return f; }
    case 'food': case 'seat': case 'bed': case 'written': case 'fire': return matching(goods);
    case 'board': return goods.filter((n) => /numbered posts|controller/i.test(n.about + ' ' + n.name));
    case 'lid': return matching([...goods, ...of('place')]);
    default: return names.filter((n) => n.kind !== 'offer' && n.kind !== 'element');
  }
}

/** Skills and groups are only known from what the person knows about their own life. */
const own = (l: Lexis, re: RegExp): string[] => (l.identity?.life ?? []).flatMap((x) => { const m = re.exec(x); return m ? [m[1]!] : []; });
const strangeWords = (o: Observation): string[] => [...new Set([...o.heard.filter((h) => h.meaning === undefined).map((h) => h.surface), ...(o.reading && o.reading.meaning === undefined ? [o.reading.surface] : [])]
  .join(' ').toLowerCase().match(/[\p{L}'’-]{2,24}/gu) ?? [])].slice(0, 16);

const PAGES = ['start', 'mail', 'square', 'library', 'apps', 'files', 'code', 'manual'];
/** The page that is open already is no choice. A small model would open it again and again. */
const pagesFor = (l: Lexis): string[] => { const at = l.o.screen?.address ?? '', open = l.o.screen?.kind !== 'browser' ? undefined : /^(?:https?:\/\/)?hall\.local\/?$/.test(at) ? 'start' : /^(?:https?:\/\/)?(?:hall|desk)\.local\/(\w+)\/?(?:\?.*)?$/.exec(at)?.[1]; return PAGES.filter((x) => x !== open); };
/** Whoever is near and known by name, and the names that belong to one's own life. */
const readersFor = (l: Lexis): string[] => [...new Set([...(l.identity?.life ?? []).filter((x) => /^(?:You live in|You and|Your (?:child|children) )/.test(x)).flatMap((x) => [...x.matchAll(/(?<=(?:with|and|are|is|,) )\p{Lu}[\p{L}-]{2,}(?: the \p{Ll}[\p{Ll} ]*?)?(?= share\b| and | \(|[.,]|$)/gu)].map((m) => m[0].trim())), ...l.o.people.filter((p) => p.knownAs && !BEAST.test(p.what) && !/\b(?:baby|infant|cat|dog)\b/i.test(p.what)).map((p) => p.knownAs!)])].filter((x) => x !== l.identity?.name).slice(0, 14);
const GIFTS: [RegExp, string[]][] = [[/\bair lean\b/, ['air']], [/\bwarmth gather\b/, ['heat', 'cold']], [/\bhold to one another\b/, ['bond']], [/\bSounds stay\b/i, ['echo']]];
const giftsOf = (l: Lexis): string[] => (l.identity ? GIFTS.filter(([re]) => l.identity!.life.some((x) => re.test(x))).flatMap(([, g]) => g) : []);
function choices(piece: Piece, a: ActionSpec, l: Lexis): string[] | undefined {
  switch (piece.slot) {
    case 'text': case 'word': case 'path': case 'file': case 'folder': return undefined;
    // Round numbers. Left free, a small model rests for one minute or follows somebody for nine hundred.
    // At the machine a pause is short. Nobody holds the only seat for an hour without a thought.
    case 'n': return a.verb === 'wait' && l.o.allowed.some((x) => x.verb === 'visit') ? ['1', '2', '5'] : ['5', '10', '15', '20', '30', '45', '60'];
    case 'long': return ['30', '45', '60', '90', '120', '180'];
    case 'far': return ['20', '50', '100', '200', '300', '500'];
    case 'strange': return strangeWords(l.o);
    case 'skill': return own(l, /^You are practised at ([^.]+)\.?$/);
    case 'group': return own(l, /^You belong to (.+?)(?: and serve as .*)?\.?$/);
    case 'dir': return DIRECTIONS;
    case 'manner': return a.manners?.length ? a.manners.filter((m) => a.verb !== 'found_group' || m !== 'order') : ['well'];
    case 'technique': case 'spoken': case 'known': return (l.identity?.life ?? []).flatMap((x) => { const m = /^You know (.+?)(?:, (?:which you|taught to you)|: )/.exec(x), gift = /: words that give /.test(x); return m && (piece.slot === 'known' || gift === (piece.slot === 'spoken')) ? [m[1]!] : []; });
    case 'pursuit': return l.o.pursuits.map((p) => p.name);
    case 'page': return pagesFor(l);
    case 'reader': return readersFor(l);
    case 'gift': {
      const own = giftsOf(l);
      return own.length ? own.filter((g) => !a.manners || a.manners.includes(g)) : a.manners ?? [];
    }
    // Calling across the village from the chair means getting up and walking there, and the seat is somebody else's by then.
    case 'person': return candidates('person', l).filter((n) => a.verb !== 'say' || !l.o.screen || n.steps <= 6).map((n) => n.name);
    default: return candidates(piece.slot, l).map((n) => n.name);
  }
}

interface Ready { form: Form; spec: ActionSpec; pieces: Piece[]; options: (string[] | undefined)[] }
function ready(l: Lexis): Ready[] {
  const wary = /\b(?:is attacking|threatens you|raised a hand against)\b/.test(l.o.body.sensations.join(' ')) || l.names.some((n) => n.kind === 'held' && (drawn(l, n) || /\bshield\b/i.test(n.about)));
  const grownUp = !l.identity || l.identity.stage === 'adult' || l.identity.stage === 'elder';
  // On a screen only what does something is on offer: a page that is all there does not move, and Enter needs a field.
  const s = l.o.screen, plain = s?.kind === 'browser', works = (v: Verb): boolean => !plain || (v === 'scroll' ? /\((?:The page goes on below|Страница продолжается ниже)\.\)$/.test(s.text) || (s.tried ?? []).some((x) => /moved the page|прокрутила? страницу/.test(x)) : v === 'press' ? s.elements.some((e) => e.role === 'textbox') : true);
  return l.o.allowed.filter((spec) => (spec.verb !== 'guard' || wary) && works(spec.verb)).flatMap((spec) => formsFor(spec).filter((form) => (grownUp || !form.grown) && (spec.verb !== 'gift' || !form.set || giftsOf(l).includes(form.set.manner!))).flatMap((form) => {
    const pieces = piecesOf(form.form);
    const options = pieces.map((p) => choices(p, spec, l));
    if (form.form === 'publish what is open as {label:word}' && plain) return [];
    return options.some((x) => x && !x.length) ? [] : [{ form, spec, pieces, options }];
  }));
}

/** A path cannot begin with two capitals, or the stand-in PATH would be copied as a name. */
const free = (slot: Slot, limit: number, tongue?: 'ru' | 'en'): string => (slot === 'file' ? '(/home/shared/)?([a-z0-9][a-z0-9-]{0,30}/)?[a-z0-9][a-z0-9-]{1,40}\\.(txt|md|html|css|js|py|json)' : slot === 'folder' ? '[a-z0-9][a-z0-9-]{1,30}' : slot === 'word' ? '[A-Za-z][A-Za-z0-9-]{0,23}' : slot === 'path' ? '[A-Za-z0-9]([a-z0-9_./:?=&>#-][A-Za-z0-9_./:?=&>#-]{0,79})?' : tongue === 'ru' ? `[A-Za-zА-Яа-яЁё0-9]${LATIN.replace('A-Za-z', 'A-Za-zА-Яа-яЁё')}{1,${limit}}` : `[A-Za-z0-9]${LATIN}{1,${limit}}`);
function compose(form: string, slots: string[]): string {
  let i = 0;
  let out = '';
  let at = 0;
  for (const m of form.matchAll(PIECE)) {
    out += escapeRe(form.slice(at, m.index)) + slots[i++];
    at = m.index + m[0].length;
  }
  return out + escapeRe(form.slice(at));
}

export const CARRY_ON = 'carry on';

const DESK = new Set<Verb>(['visit', 'click', 'type', 'press', 'scroll', 'terminal', 'open_file', 'save_file', 'publish', 'withdraw', 'install', 'allow']);
/** What is listed besides at the machine. The rest is understood there too, but it is a matter for whoever has got up. */
const BESIDE = new Set<Verb>(['say', 'stand', 'wait', 'answer', 'support', 'guess_word', 'strike', 'guard']);
/** What may follow a few words. The rest of the day waits for its own moment. */
const TALKING = new Set<Verb>(['say', 'gesture', 'go', 'seek', 'follow', 'give', 'take', 'put', 'embrace', 'support', 'answer', 'propose', 'show_how', 'play', 'eat', 'feed', 'drink', 'sit', 'stand', 'work', 'push', 'write', 'read', 'open', 'wait', 'release', 'guess_word', 'remember', 'invite', 'name', 'strike', 'shoot', 'guard', 'gift']);

/** What is listed while somebody waits for a word. The rest of TALKING is understood too. */
const AFTER_WORDS = new Set<Verb>(['gesture', 'go', 'follow', 'give', 'take', 'embrace', 'support', 'answer', 'propose', 'show_how', 'play', 'feed', 'work', 'strike', 'shoot', 'guard', 'guess_word']);

/** The lines offered in the prompt and the one pattern an action has to match. */
export function actionBook(l: Lexis, scope: 'answer' | 'desk' | 'day' | 'wander'): { lines: string[]; pattern: string } {
  // Walking off into the blue is for a long thought, or for somebody who sees no place to go to.
  const shore = l.names.some((n) => /\b(?:shore|beach|sea|pier|coast|landing)\b/i.test(`${n.name} ${n.about}`)) || /\b(?:shore|beach|sea|pier|landing)\b/i.test(l.o.now.place);
  const lost = l.names.filter((n) => n.kind === 'place').length < 5;
  const all = ready(l).filter((r) => (r.form.form.startsWith('walk ') ? scope === 'wander' || lost : r.form.form.startsWith('shout') && scope === 'wander' ? false
    : scope === 'day' || scope === 'wander' || TALKING.has(r.spec.verb) && !(scope === 'desk' && (r.spec.verb === 'write' || r.spec.verb === 'sit' || r.spec.verb === 'propose')) || scope === 'desk' && DESK.has(r.spec.verb)));
  if (scope === 'desk') all.sort((a, b) => Number(DESK.has(b.spec.verb)) - Number(DESK.has(a.spec.verb)));
  // What already moves this person stands first, or a small model never gets down to it.
  const felt = l.o.body.sensations.join(' '), near = (r: Ready): number => (r.spec.verb === 'answer' || (r.spec.verb === 'guard' || r.spec.verb === 'strike') && /is attacking/.test(felt) || r.spec.verb === 'propose' && (r.form.set?.manner === 'child' && /having a child with/.test(felt) || r.form.set?.manner === 'household' && /how often you look at/.test(felt)) ? 1 : 0);
  if (scope !== 'desk') all.sort((a, b) => near(b) - near(a));
  const lines = [...new Set(all.filter((r) => r.form.show !== '' && (scope !== 'answer' || AFTER_WORDS.has(r.spec.verb)) && (scope !== 'desk' || DESK.has(r.spec.verb) || BESIDE.has(r.spec.verb)) && (!r.form.wander || scope === 'wander' && (r.form.set?.manner !== 'swim' || shore))).map((r) => r.form.show ?? shown(r.form.form, r.spec, l)))];
  // Equal lists of names are written once per form. The engine copes with that better than with nested groups.
  const forms = all.map((r) => compose(r.form.form, r.pieces.map((p, i) => (r.options[i] ? `(${r.options[i]!.map(escapeRe).join('|')})` : free(p.slot, l.textLimit, l.tongue)))));
  if (l.o.busyWith && (scope !== 'desk' || /computer/i.test(l.o.busyWith))) { lines.unshift(`${CARRY_ON} (${scope === 'desk' ? 'read on, page after page' : 'keep at what your hands are doing'})`); forms.unshift(CARRY_ON); }
  return { lines, pattern: `^(${forms.join('|')})$` };
}

const COUNTED = new Set<Slot>(['n', 'long', 'far']);
const PLACEHOLDER = /^(?:words?|(?:your|my) (?:exact |own )?words|what you mean(?:\s*\(.*)?|what you want to (?:put down|write there)|what it should contain(?:\s*\(.*)?|what for what|the text|one line|what|the sign(?:, such as.*)?)$/i;
const STAND_IN = /^(?:PROGRAM|BOARD|PATH|(?:NAME|name)\.\w+|FOLDER|folder|WORD|FIELD|ELEMENT|THING|PERSON|PLACE|FROM>TO)$/;
const parsers = new Map<string, RegExp>();
function parser(form: string): RegExp {
  let re = parsers.get(form);
  if (!re) {
    const loose = compose(form, piecesOf(form).map((p, i, all) => (COUNTED.has(p.slot) ? '(\\d+)' : i === all.length - 1 || p.slot === 'text' ? '([\\s\\S]+?)' : '(.+?)')));
    re = new RegExp(`^${loose.replaceAll(': ', ':\\s*').replaceAll(' ', '\\s+')}$`, 'iu');
    parsers.set(form, re);
  }
  return re;
}

/** One written action back to a Step. Accepts small slips in the names, never an unknown action. */
export function readAction(line: string, l: Lexis): Step | 'carry on' | undefined {
  const text = line.trim().replace(/^[-*\d.)\s]+(?=\p{L})/u, '');
  if (/^(?:carry on|keep (?:going|working|at it)|continue)\b/i.test(text)) return CARRY_ON;
  let best: { step: Step; score: number } | undefined;
  for (const { form, spec, pieces, options } of ready(l)) {
    const m = parser(form.form).exec(text) ?? parser(form.form).exec(text.replace(/[.!]$/, ''));
    if (!m) continue;
    const step: Step = { verb: spec.verb, ...form.set };
    let score = form.form.replace(PIECE, '').length;
    let ok = true;
    pieces.forEach((p, i) => {
      const raw = m[i + 1]!.trim();
      if (p.field === 'target' || p.field === 'other') {
        const fits = new Set(options[i]);
        const ref = resolveName(raw, l.names, (n) => fits.has(n.name));
        const named = l.names.find((n) => n.ref === ref);
        if (!ref || ['grown', 'foe', 'prey'].includes(p.slot) && !(named && fits.has(named.name))) ok = false;
        else { step[p.field] = ref; if (named && fits.has(named.name)) score += 5 + named.name.length; }
      } else if (COUNTED.has(p.slot)) step[p.field as 'minutes' | 'amount'] = Number(raw);
      else if (p.slot === 'dir') { const k = DIRECTIONS.indexOf(raw.toLowerCase().replace(' ', '-')); if (k < 0) ok = false; else { step.bearing = k * 45; score += 5; } }
      else if (options[i]) { const o = options[i]!.find((x) => x.toLowerCase() === raw.toLowerCase()); if (o) { (step as unknown as Record<string, unknown>)[p.field] = o; score += 5; } else ok = false; }
      else {
        const words = raw.replace(/^["'“”]+(?=[\s\S]*["'“”]$)|(?<=^["'“”][\s\S]*)["'“”]+$/g, '').trim();
        if (!words || PLACEHOLDER.test(words) || STAND_IN.test(words)) ok = false;
        step[p.field as 'text' | 'label'] = words;
      }
    });
    // "lash felled pine to felled pine" means the two that lie there.
    if (ok && step.other && step.other === step.target) { const one = l.names.find((n) => n.ref === step.target)!, base = one.name.replace(/ \d+$/, ''), twin = l.names.find((n) => n.ref !== one.ref && n.kind === one.kind && n.steps <= 4 && n.name.replace(/ \d+$/, '') === base); if (twin) step.other = twin.ref; else ok = false; }
    if (ok && (!best || score > best.score)) best = { step, score };
  }
  return best?.step;
}

export const lexisOf = (o: Observation, identity?: Identity, textLimit = 200, tongue?: 'ru' | 'en'): Lexis => ({ names: namesOf(o), o, identity, textLimit, ...(tongue ? { tongue } : {}) });
