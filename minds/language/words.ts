// Closed English word classes and regular morphology. Analysis is accepted only when synthesis
// reproduces the exact original, so a clumsy stem guess can never change what is read back.
import { readFileSync } from 'node:fs';

const list = (s: string): string[] => s.trim().split(/\s+/);

/** Roughly by frequency. Earlier words get shorter forms and are learned first. */
export const COMMON: readonly string[] = list(`
the a i to and of in you it is that he she was for on are with as we they be at have this from or
had by not but what all were when your can there use an each which do how their if will up other
about out many then them these so some her would make like him into time has look two more go see
no way could people my than first been who now down day did get come may me us our here his its am
yes one want need take give good know tell ask say think keep hold put let eat drink food water fire
house home hand man woman child boat rope wood stone tree door bread fish rain wind sea snow sun
night morning evening tomorrow yesterday today again still never always before after under over
through back away near far left right old new big small long short hot cold warm wet dry hard soft
full empty open close bad well very too much little few most any only also just because while where
why off own same three four five six seven eight nine ten hundred work help walk sit stand sleep wake
rest wait find found bring carry leave stay try call talk speak hear listen feel see watch read write
name word friend mother father sister brother son daughter family old young year month week hour
road path field garden seed grain apple berry meat salt soup pot cup knife axe saw hammer nail board
cloth wool bed table chair wall roof floor window lamp light dark smoke ash clay sand hill shore
beach river well island village place room thing nothing something anything everything someone
nobody everyone both between around behind until since maybe perhaps please thank sorry sure sick
hurt tired hungry thirsty afraid happy sad angry quiet loud slow fast early late soon often
sometimes together alone enough almost really buy sell trade pay share lend borrow owe fair price
play sing learn teach show grow cut break mend build pull push lift drop turn move run stop start end
begin finish live die born love hate hope fear wish mean remember forget believe understand
`);

export const COMMON_RANK: ReadonlyMap<string, number> = new Map([...new Set(COMMON)].map((w, i) => [w, i]));

/** Words that never act as the described noun of an adjective. */
export const FUNCTION_WORDS: ReadonlySet<string> = new Set(list(`
the a an i you he she it we they me him her us them my your his its our their this that these those
and or but nor so yet if then than as at by for from in into of off on onto out over to under up with
without within about above across after against along among around before behind below beneath beside
between beyond down during near since through until upon is am are was were be been being do does did
have has had will would can could shall should may might must not no yes there here where when why
how what which who whom whose very too also just only even still again enough now never always often
all any both each every either neither some few many much more most less least other another such own
same one two three four five six seven eight nine ten because while though although unless
`));

export const ADJECTIVES: ReadonlySet<string> = new Set(list(`
good bad big small long short old new young hot cold warm cool wet dry hard soft full empty heavy light
dark bright white black red green blue brown grey yellow clean dirty sharp blunt strong weak thick thin
wide narrow deep shallow high low fast slow loud quiet early late rich poor fresh stale sweet sour
bitter salty ripe raw broken whole round flat straight crooked smooth rough loose tight steep hungry
tired sick angry happy sad afraid brave kind gentle careful strange common rare great little tall fine
fair wild tame plain simple safe dangerous quick wooden stone woollen muddy snowy rainy windy sunny
`));

export const VERBS: ReadonlySet<string> = new Set(list(`
take give make see find bring carry hold keep put cut eat drink cook build break mend fix tie buy sell
lend borrow want need know hear tell ask show teach learn read write open close lock push pull lift
drop throw catch pour dig plant gather pick wash dry burn light fill empty leave visit meet help follow
watch like love hate fear remember forget understand believe choose use move turn lose send owe pay
share trade feed grow join shape measure count finish start stop call thank hurt touch feel
`));

/** Look inflected, are not. */
const WHOLE: ReadonlySet<string> = new Set(list(`
this his its is was as us yes thus plus less unless perhaps always sometimes besides towards afterwards
upwards downwards news series species lens gas bus glass grass across grass moss loss boss mass class
during morning evening nothing something anything everything ceiling darling sibling offspring spring
string thing king ring wing sing bring being hundred sacred naked wicked kindred indeed need seed feed
weed speed bleed breed bed red shed sled wed led fed bred bored outside besides upstairs downstairs
overseas lightning ongoing outstanding physics mathematics politics corps focus famous various serious obvious previous
`));

const PAST: ReadonlyMap<string, string> = new Map(list(`
go:went come:came take:took give:gave make:made find:found bring:brought hold:held keep:kept eat:ate
drink:drank build:built break:broke buy:bought sell:sold lend:lent know:knew hear:heard tell:told
teach:taught write:wrote throw:threw catch:caught dig:dug leave:left meet:met forget:forgot
understand:understood choose:chose lose:lost send:sent pay:paid feed:fed grow:grew feel:felt say:said
get:got think:thought stand:stood sit:sat sleep:slept wake:woke run:ran begin:began become:became
fall:fell speak:spoke swim:swam sing:sang sink:sank fly:flew draw:drew drive:drove ride:rode steal:stole
swear:swore tear:tore wear:wore win:won fight:fought seek:sought spend:spent bend:bent sweep:swept
weep:wept lead:led bleed:bled shoot:shot shake:shook freeze:froze hide:hid blow:blew hang:hung stick:stuck
strike:struck swing:swung cling:clung spin:spun light:lit mean:meant deal:dealt lay:laid do:did have:had
`).map((p) => p.split(':') as [string, string]));

const PLURAL: ReadonlyMap<string, string> = new Map(list(`
man:men woman:women child:children foot:feet tooth:teeth goose:geese mouse:mice ox:oxen leaf:leaves
loaf:loaves knife:knives life:lives wife:wives wolf:wolves shelf:shelves half:halves thief:thieves
calf:calves hoof:hooves scarf:scarves have:has quiz:quizzes
`).map((p) => p.split(':') as [string, string]));

const flip = (m: ReadonlyMap<string, string>): Map<string, string> => new Map([...m].map(([a, b]) => [b, a]));
const PAST_OF = flip(PAST);
const PLURAL_OF = flip(PLURAL);
const ES_AFTER_O = new Set(list('go do echo hero potato tomato veto torpedo cargo mango'));
const DOUBLING = new Set(list('begin forget admit permit commit submit occur refer prefer regret upset control patrol'));

export type Mark = '' | 's' | 'd' | 'g';

const doubles = (w: string): boolean =>
  DOUBLING.has(w) || /^(?:[^aeiou]*|[^aeiou]*qu)[aeiou][bdfgklmnprtvz]$/.test(w);

export function inflect(stem: string, mark: Mark): string {
  if (mark === '') return stem;
  if (mark === 's') {
    const odd = PLURAL.get(stem);
    if (odd) return odd;
    if (/(?:[sxz]|ch|sh)$/.test(stem) || ES_AFTER_O.has(stem)) return stem + 'es';
    if (/[^aeiou]y$/.test(stem)) return stem.slice(0, -1) + 'ies';
    return stem + 's';
  }
  if (mark === 'd') {
    const odd = PAST.get(stem);
    if (odd) return odd;
    if (stem.endsWith('e')) return stem + 'd';
    if (/[^aeiou]y$/.test(stem)) return stem.slice(0, -1) + 'ied';
    return (doubles(stem) ? stem + stem.at(-1) : stem) + 'ed';
  }
  if (stem.endsWith('ie')) return stem.slice(0, -2) + 'ying';
  if (/[^eoy]e$/.test(stem) && stem.length > 2) return stem.slice(0, -1) + 'ing';
  return (doubles(stem) ? stem + stem.at(-1) : stem) + 'ing';
}

let english: ReadonlySet<string> | undefined;
/** Short and open-syllable English words, used only to keep new forms from looking English. */
export function englishWords(): ReadonlySet<string> {
  english ??= new Set(readFileSync(new URL('./english.txt', import.meta.url), 'utf8').split('\n').filter(Boolean));
  return english;
}

export function looksEnglish(w: string): boolean {
  const e = englishWords();
  if (e.has(w) || COMMON_RANK.has(w)) return true;
  for (const end of ['s', 'es', 'd', 'ed', 'ing', 'er', 'ly', 'y']) {
    if (w.length > end.length + 1 && w.endsWith(end) && e.has(w.slice(0, -end.length))) return true;
  }
  return w.endsWith('ing') && e.has(w.slice(0, -3) + 'e');
}

const known = (w: string): boolean => COMMON_RANK.has(w) || VERBS.has(w) || englishWords().has(w);
const familiar = (w: string): boolean => COMMON_RANK.has(w) || VERBS.has(w) || ADJECTIVES.has(w);

export function analyse(word: string): { stem: string; mark: Mark } {
  const whole = { stem: word, mark: '' as Mark };
  if (word.length < 3 || WHOLE.has(word) || !/^[a-z]+$/.test(word)) return whole;
  const past = PAST_OF.get(word);
  if (past) return { stem: past, mark: 'd' };
  const plural = PLURAL_OF.get(word);
  if (plural) return { stem: plural, mark: 's' };
  if (COMMON_RANK.has(word)) return whole;

  let mark: Mark = '';
  let options: string[] = [];
  const undouble = (b: string): string[] => (b.length > 2 && b.at(-1) === b.at(-2) ? [b.slice(0, -1)] : []);
  if (word.endsWith('ing')) {
    const b = word.slice(0, -3);
    mark = 'g';
    options = [...undouble(b), b, b + 'e', ...(b.endsWith('y') ? [b.slice(0, -1) + 'ie'] : [])];
  } else if (word.endsWith('ed')) {
    const b = word.slice(0, -2);
    mark = 'd';
    options = [...undouble(b), b, b + 'e', ...(b.endsWith('i') ? [b.slice(0, -1) + 'y'] : [])];
  } else if (word.endsWith('s') && !/(?:ss|us|is)$/.test(word)) {
    mark = 's';
    options = [word.slice(0, -1)];
    if (word.endsWith('es')) options.push(word.slice(0, -2));
    if (word.endsWith('ies')) options.unshift(word.slice(0, -3) + 'y');
  } else return whole;

  const fits = options.filter((s) => (s.length > 2 || s === 'go' || s === 'do') && !s.endsWith('i') && /[aeiouy]/.test(s) && inflect(s, mark) === word);
  const best = fits.find(familiar) ?? (englishWords().has(word) ? undefined : fits.find(known));
  if (best) return { stem: best, mark };
  if (englishWords().has(word) || word.length < 6) return whole;
  const long = fits.filter((s) => s.length > 3 && !/ee$/.test(s));
  const silent = long.find((s) => s.endsWith('e') && /(?:[bcdfgkptz]l|[vcuz]|[drae]g|ang|[nr]s|[aeiou]s|(?<![eo])at|ut|ur|ir|ib|dul|clud|nam)e$/.test(s));
  const stem = silent ?? long.find((s) => !s.endsWith('e')) ?? long[0];
  return stem ? { stem, mark } : whole;
}
