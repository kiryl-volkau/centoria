// Puts whatever the server sends to the Keeper's panels into Russian before any of them draws it. A panel never has to
// know which of its words come from the world, and a new field of a view is Russian without anybody thinking of it.
import { deedName } from '../names.ts';
import { ask, either } from './free.ts';
import { bare, passages } from './wanted.ts';
import { label, line } from './lines.ts';
import { foreign, shown, told } from './shown.ts';
import { sound } from './sound.ts';
import { anybody, cause, meet, met, office, person, place, region, sexOf, skill, tongueName, trade, type Sex } from './things.ts';

type Obj = Record<string, unknown>;
interface Around { /** Whoever this page is about, for words they say of themselves. */ me?: Sex; /** Who wrote each edition of a work. */ authors?: Obj }
/** Keys whose words are for the page itself, or are kept exactly as somebody typed them. */
const RAW = new Set('id key kind source model state status surface island family tier axis stage route filter certainty parent theme group ref release fingerprint preview log pace limiter seed url manageUrl username anim expression hair garment how known mood basedOn work edition thing efforts effort approved catalog enabled dependencies app firmware path hash relation'.split(' '));
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const plain = (n: string, id?: string): string => (foreign(n) ? told('p|' + (id ?? '') + '|' + n, () => anybody(n, id)?.n ?? person(n, id).n) : n);
const somebody = (n: string): boolean => sexOf(n) !== undefined && !/^(?:an?|the) /i.test(n) || n.startsWith('child of ') || /^(?:an?|the) [a-z -]+ (?:with (?:dark|pale|brown|red) hair|with .*(?:hair|braids|ponytail|curls|beard|eyes)|in an? )/i.test(n);

/** One sentence of the record. */
export function entry(text: string, people?: readonly { id: string; name: string }[]): string {
  return foreign(text) ? told('e|' + (people ?? []).map((p) => p.id).join() + '|' + text, () => either(() => line(text, { people }), () => ask(text, 'say'))) : text;
}
const memory = (text: string, me?: Sex): string => (foreign(text) ? told('m' + (me ?? '') + '|' + text, () => either(() => line(text, { me }), () => ask(text, 'say', me))) : text);
/** A long text comes piece by piece, and each piece stands as soon as it is there. */
export const long = (text: string, by?: Sex): string => (foreign(text) ? passages(text).map((p) => { const [a, s, z] = bare(p); return s ? a + shown(s, 'say', by) + z : p; }).join('') : text);
/** "cook · Weser": what somebody is about to do, and with whom or what. */
function step(s: string): string {
  const [verb, ...rest] = s.split(' · '), id = verb.replaceAll(' ', '_'), name = deedName(id);
  return [foreign(name) ? shown(verb, 'say') : name.toLowerCase(), ...rest.map((x) => (somebody(x) ? plain(x) : shown(x)))].join(' · ');
}

/** Texts of this world carry their first words as a title, and those belong to whoever wrote them. */
const title = (s: string, o: Obj, k: string, me?: Sex): string => { const author = o.author ?? (Array.isArray(o.who) ? o.who[0] : undefined), by = isObj(author) ? sexOf(author.id as string) : me; if (typeof o.reading === 'string' && k === 'title') return sound(s); return /^(?:I|We|My|You|In|It) |…$| (?:is|are|was|were|says|has|have) /.test(s) ? shown(s, 'say', by) : shown(s, 'name'); };

function words(k: string, s: string, o: Obj, at: Around): string {
  if (!foreign(s) || RAW.has(k)) return s;
  switch (k) {
    case 'text': return typeof o.seq === 'number' ? entry(s, o.people as { id: string; name: string }[] | undefined) : memory(s, at.me);
    case 'name': return typeof o.practice === 'number' ? told('s|' + s, () => skill(s)?.n) : typeof o.id === 'string' && met(o.id) || somebody(s) ? plain(s, o.id as string | undefined) : 'author' in o || 'firstT' in o ? s : shown(s, 'name');
    case 'author': case 'by': case 'custodian': case 'owner': case 'who': case 'occupant': return somebody(s) || /^\p{Lu}\p{Ll}+(?:-\p{Ll}+)?$/u.test(s) && !/^(?:Unknown|Nobody|Everybody|Anyone)$/.test(s) ? plain(s) : shown(s, 'name');
    case 'title': return title(s, o, k, at.me);
    case 'what': case 'home': case 'where': case 'material': return shown(s, 'name');
    case 'language': return tongueName(s) ?? shown(s, 'name');
    case 'label': return 'model' in o ? s.replace(/(\d)\.(\d+) GB/, '$1,$2 GB').replace('GB', 'ГБ') : 'surface' in o ? told('l|' + s, () => label(s)) : 'state' in o ? shown(s, 'name') : 'fluency' in o ? tongueName(s) ?? shown(s, 'name') : told('w|' + s, () => place(s)?.n);
    case 'office': { const she = sexOf(o.id as string | undefined) ?? sexOf(o.name as string | undefined) ?? at.me; return told(`o${she ?? ''}|${s}`, () => either(() => office(s, she)?.n, () => ask(s, 'name', she))); }
    case 'trade': return told(`t${sexOf(o.id as string | undefined) ?? ''}|${s}`, () => (trade(s, sexOf(o.id as string | undefined)) ?? skill(s))?.n);
    case 'aim': return shown(s, 'say', at.me);
    case 'note': return shown(s, 'say', at.me);
    case 'reading': return 'surface' in o ? long(s, at.me) : title(s, o, k, at.me);
    case 'cause': case 'causeOfDeath': return told('c|' + s, () => cause(s));
    case 'region': return told('r|' + s, () => region(s)?.n) || s;
    case 'doing': case 'occupation': return shown(s, 'name');
    case 'detail': return s.replace(/(\S+:\S+) and (?=\S+:\S+ think)/, '$1, ').split(/(?<=[.!?])\s+/).map((x) => shown(x, 'say')).join(' ');
    case 'fault': case 'message': case 'description': return shown(s, 'say');
    default: return / /.test(s) ? shown(s) : s;
  }
}

let unknown = false;
/** Whether somebody turned up whom nobody has introduced yet. */
export const strangers = (): boolean => { const was = unknown; unknown = false; return was; };

function walk(v: unknown, k: string, o: Obj, at: Around): unknown {
  if (typeof v === 'string') return words(k, v, o, at);
  if (Array.isArray(v)) return k === 'plan' ? v.map((x) => (typeof x === 'string' ? step(x) : x)) : RAW.has(k) ? v : v.map((x) => walk(x, k, o, at));
  if (!isObj(v)) return v;
  // What the world and its board are called stays as the Keeper typed it.
  if (k === 'world' || k === 'board') return v;
  const id = typeof v.id === 'string' ? v.id : undefined;
  if (id !== undefined && typeof v.name === 'string' && typeof v.bornT === 'number') { if (typeof v.she === 'boolean') meet([[id, v.name, v.she]]); else if (!met(id)) unknown = true; }
  const me = k === '' && 'memories' in v ? sexOf(id) : k === 'editions' && isObj(at.authors?.[id ?? '']) ? sexOf((at.authors![id!] as Obj).id as string) : undefined, now: Around = me ? { ...at, me } : isObj(v.authors) ? { ...at, authors: v.authors } : at;
  // The panels put these names into whatever case their sentences need, see said.ts.
  const ref = typeof v.bornT === 'number' && !('stage' in v) && !('memories' in v);
  // The phrases of the inner life have their own list. Only names in it and words people found themselves are put into Russian here.
  if (k === 'inner') return inner(v, now);
  const out: Obj = {};
  for (const [key, x] of Object.entries(v)) out[key] = key === 'island' && typeof x === 'string' && /^[A-Z]/.test(x) ? told('w|' + x, () => place(x)?.n) : walk(x, key, v, now);
  if (ref && 'name' in v) out.name = v.name;
  // A few sentences are told from parts of the original.
  if (typeof v.seq === 'number' && typeof v.text === 'string') out.en = v.text;
  return out;
}
const named = (x: unknown): unknown => (isObj(x) && typeof x.name === 'string' ? { ...x, ...(typeof x.trade === 'string' ? { trade: shown(x.trade, 'name') } : {}) } : x);
function inner(v: Obj, at: Around): Obj {
  const own = (x: unknown): unknown => (isObj(x) && typeof x.text === 'string' ? { ...x, ...(x.own !== false ? { text: shown(x.text, 'say', at.me) } : {}), ...(x.who ? { who: named(x.who) } : {}) } : x), list = (x: unknown): unknown => (Array.isArray(x) ? x.map((y) => (isObj(y) ? { ...y, ...(y.who ? { who: named(y.who) } : {}) } : y)) : x);
  return { ...v, ...(v.longing ? { longing: own(v.longing) } : {}), ...(v.story ? { story: own(v.story) } : {}), ...(Array.isArray(v.before) ? { before: v.before.map(own) } : {}), marks: list(v.marks), like: list(v.like) };
}
/** A view with every word of the world in Russian. The view itself stays as it came. */
export const inRussianView = <T>(view: T): T => walk(view, '', {}, {}) as T;
