// Russian for the descriptions of shared/looks.ts: the person stands in any case, and all that they have or wear stays as it is behind them.
import { parseLooks } from '../../../../shared/looks.ts';
import { noun, type Case, type Noun } from './noun.ts';

const table = (s: string): Record<string, string> => Object.fromEntries(s.trim().split('\n').flatMap((l) => l.split(', ')).map((x) => x.split(': ') as [string, string]));
/** All in the masculine. The other forms are made from it. */
const ADJ = table(`very tall: очень высокий, tall: высокий, very short: очень невысокий, short: невысокий, broad-shouldered: широкоплечий, broad: плечистый, slight: худощавый
pale: бледнокожий, fair-skinned: светлокожий, swarthy: смуглый, dark-skinned: темнокожий, green-skinned: зеленокожий, beardless: безбородый, old: пожилой, young: молодой
long-eared: длинноухий, stocky: коренастый, tusked: клыкастый, round-eared: круглоухий`);
const HAIR = table(`red: рыжий, chestnut: рыжевато-каштановый, dark brown: тёмно-каштановый, black: чёрный, sandy: русый, brown: каштановый, golden: золотистый, fair: светлый, grey: седой, white: белый, silver: серебристый, ash-grey: пепельный, greying: седеющий
green: зелёный, blue: синий, blue-green: бирюзовый, violet: лиловый, purple: пурпурный, yellow: жёлтый, dark: тёмный, pale: светлый`);
const EYES = table('reddish: красноватый, brown: карий, amber: янтарный, hazel: ореховый, green: зелёный, blue-green: бирюзовый, blue: голубой, violet: фиалковый');
const CLOTH = table('black: чёрный, white: белый, grey: серый, cream: кремовый, pink: розовый, red-brown: красно-бурый, red: красный, ochre: охристый, brown: коричневый, yellow: жёлтый, olive: оливковый, green: зелёный, blue-green: бирюзовый, blue: синий, violet: лиловый, purple: пурпурный, dark: тёмный');
const WEAR: Record<string, string> = { vest: 'жилет', skirt: 'юбка', tunic: 'туника', mantle: 'мантия', hood: 'капюшон', surcoat: 'сюрко' };
const PLACE: Record<string, string> = { 'left cheek': 'левой щеке', 'right cheek': 'правой щеке', forehead: 'лбу', chin: 'подбородке', 'left hand': 'левой руке', 'right hand': 'правой руке', 'left arm': 'левой руке', 'right arm': 'правой руке' };
/** Somebody of a people: he, she, and "from among" them for children and for figures. */
const FOLK: Record<string, [string, string, string]> = { elf: ['эльф', 'эльфийка', 'эльфов'], dwarf: ['гном', 'гномка', 'гномов'], orc: ['орк', 'орчанка', 'орков'], human: ['человек', 'женщина из людей', 'людей'], 'half-elf': ['полуэльф', 'полуэльфийка', 'полуэльфов'], 'half-dwarf': ['полугном', 'полугномка', 'полугномов'], 'half-orc': ['полуорк', 'полуорчанка', 'полуорков'] };
const NOUN: Record<string, [string, 'm' | 'f']> = { woman: ['женщина', 'f'], man: ['мужчина', 'm'], person: ['человек', 'm'], girl: ['девочка', 'f'], boy: ['мальчик', 'm'], child: ['ребёнок', 'm'], baby: ['младенец', 'm'], figure: ['фигура', 'f'] };
/** From "рыжий" to "рыжая" and "рыжие". */
export function turn(m: string, to: 'm' | 'f' | 'p'): string {
  if (to === 'm') return m; const s = m.slice(0, -2), soft = /(?:синий|карий)$/.test(m), back = /[гкхжшчщ]$/.test(s); return s + (to === 'f' ? (soft ? 'яя' : 'ая') : soft || back ? 'ие' : 'ые');
}
const by = (adjective: string, kind: 'm' | 'f' | 'p', what: string, c: Case): string => noun(turn(adjective, kind) + ' ' + what)[c];
function has(en: string): string | undefined {
  let m = /^(tousled |long )?(.+?) hair( to the chin| in a knot| shaved at the temples)?$/.exec(en); if (m) { const h = HAIR[m[2]!]; if (!h) return undefined; const x = by(h, 'p', 'волосы', 'i'); return m[3] === ' in a knot' ? 'узлом ' + by(h, 'p', 'волосы', 'g') : (m[1] === 'long ' ? 'длинными ' : m[1] ? 'взъерошенными ' : '') + x + (m[3] === ' to the chin' ? ' до подбородка' : ''); }
  if ((m = /^an? (.+) ponytail$/.exec(en))) return HAIR[m[1]!] && 'хвостом ' + by(HAIR[m[1]!]!, 'p', 'волосы', 'g'); if ((m = /^(.+) braids$/.exec(en))) return HAIR[m[1]!] && by(HAIR[m[1]!]!, 'f', 'коса', 'i').replace(/ой косой$|ей косой$/, (x) => (x.startsWith('е') ? 'ими' : 'ыми') + ' косами').replace(/([гкхжшчщ])ыми косами$/, '$1ими косами'); if ((m = /^(.+) curls$/.exec(en))) return HAIR[m[1]!] && by(HAIR[m[1]!]!, 'p', 'волосы', 'i').replace(/волосами$/, 'кудрями');
  if ((m = /^a (long |full |short )?beard$/.exec(en))) return (m[1] === 'long ' ? 'длинной ' : m[1] === 'full ' ? 'густой ' : m[1] ? 'короткой ' : '') + 'бородой'; if ((m = /^(.+) eyes$/.exec(en))) return EYES[m[1]!] && by(EYES[m[1]!]!, 'p', 'волосы', 'i').replace(/волосами$/, 'глазами');
  if ((m = /^a (scar|burn) on the (.+)$/.exec(en))) return PLACE[m[2]!] && (m[1] === 'burn' ? 'ожогом на ' : 'шрамом на ') + PLACE[m[2]!]; if ((m = /^an? (.+) sash$/.exec(en))) return CLOTH[m[1]!] && by(CLOTH[m[1]!]!, 'f', 'перевязь', 'i'); return en === 'very dark skin' ? 'очень тёмной кожей' : en === 'greenish skin' ? 'зеленоватой кожей' : undefined;
}
/** "with" before what somebody has: со шрамом, but с рыжими косами. */
const withThem = (s: string): string => (/^(?:с|з|ш|ж|в)[бвгджзйклмнпрстфхцчшщ]/.test(s) ? 'со ' : 'с ') + s;
const kept = new Map<string, Noun | null>();
/** Somebody described by looks alone, in every case. */
export function described(en: string): Noun | undefined {
  const old = kept.get(en); if (old !== undefined) return old ?? undefined; const out = made(en); if (kept.size > 4000) kept.clear(); kept.set(en, out ?? null); return out;
}
function made(en: string): Noun | undefined {
  const p = parseLooks(en); if (!p) return undefined; let adj = [...p.adj], [word, sex] = NOUN[p.noun]!, after = '';
  const folk = p.kind && FOLK[p.kind]; if (folk) { if (p.noun === 'woman') word = folk[1]; else if (p.noun === 'man' || p.noun === 'person') word = folk[0]; else after = ' из ' + folk[2]; }
  else if (adj.includes('young')) { const y = { woman: 'девушка', man: 'юноша', person: 'подросток' }[p.noun]; if (y) { word = y; adj = adj.filter((x) => x !== 'young'); } }
  const items = p.has.map(has); if (items.some((x) => !x)) return undefined; const l = (items as string[]).flatMap((x, i) => (p.has[i]!.endsWith(' temples') ? [x, 'выбритыми висками'] : [x])), all = l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' и ' + l.at(-1);
  let wears = ''; if (p.wears) { const m = /^an? (long )?(.+?) (vest|skirt|tunic|mantle|hood|surcoat)$/.exec(p.wears), c = m && CLOTH[m[2]!], what = m && WEAR[m[3]!]; if (!c || !what) return undefined; const kind = /а$|я$/.test(what) ? 'f' : 'm', n = m[3] === 'surcoat' ? turn(c, 'm').replace(/(ый|ой|ий)$/, (e) => (e === 'ий' ? 'ем' : 'ом')) + ' сюрко' : noun((m[1] ? 'длинная ' : '') + turn(c, kind) + ' ' + what).p; wears = (all ? ', в ' : ' в ') + n; }
  // "Very" never bends, so it stands before the rest.
  const said = [...adj.map((x) => turn(ADJ[x]!, sex)), word].join(' '), very = said.startsWith('очень ') ? 'очень ' : '', head = noun(said.slice(very.length)), tail = after + (all && ' ' + withThem(all)) + wears; if (!tail && !very) return head; const out = { kind: head.kind } as Noun; for (const c of ['n', 'g', 'd', 'a', 'i', 'p'] as const) out[c] = very + head[c] + tail; return out;
}
/** A single thing somebody has, in the instrumental: "рыжими косами". */
export const having = has;
/** The word for a colour of hair in the plural: "рыжие". */
export const hairColour = (en: string): string | undefined => HAIR[en] && turn(HAIR[en]!, 'p');

// ------------------------------------------------------------ what the engine says about how people look
const DUE: Record<string, string> = { grey: 'поседели', white: 'побелели', greying: 'начали седеть' }, PARTS: Record<string, string> = { eyes: 'глаза', hair: 'волосы', skin: 'кожа' };
const DONE: Record<string, string> = {
  'in fine cloth': 'в дорогой ткани', 'in patched clothes': 'в залатанной одежде', 'dressed like somebody who serves in a house': 'в одежде домашней прислуги', 'wearing the badge of a house': 'со знаком чужого дома', 'wearing a crown': 'в короне', 'holding a child': 'держит ребёнка',
  'they have grown a beard': 'теперь с бородой', 'their beard is gone': 'бороды больше нет', 'their whole body is another': 'всё тело стало другим',
  'You remember nobody who looks like that.': 'Ты не помнишь никого, кто бы так выглядел.', 'The cloth hides your hair, and from the side or from behind your face as well.': 'Ткань скрывает твои волосы, а сбоку и сзади и лицо.', 'Your hair and your face are open to see again.': 'Твои волосы и лицо снова видны.', 'Your chin is bare.': 'Подбородок теперь голый.', 'Your beard is short now.': 'Борода теперь короткая.',
  'There is no plant here to make a dye from.': 'Здесь нет растения, из которого вышла бы краска.', 'You have no beard.': 'У тебя нет бороды.', 'You need a knife for that.': 'Для этого нужен нож.', 'You need a knife to cut it.': 'Чтобы их остричь, нужен нож.', 'Your hood is up already.': 'Капюшон уже поднят.', 'You have no cloth to draw over your head.': 'Тебе нечего накинуть на голову.', 'You wear no hood.': 'На тебе нет капюшона.', 'Your hair is like that already.': 'У тебя уже такая причёска.', 'Your hair is too short for that.': 'Для этого волосы слишком коротки.',
  'You have to say in text how they look.': 'В text нужно сказать, как выглядит этот человек.', 'You have looked about and seen nobody like that.': 'Ты всё вокруг {обошёл|обошла}, и никого похожего не видно.', 'They are gone.': 'Этого человека уже нет.', 'You did not catch up with them.': 'Догнать не вышло.',
};
const SKINS: Record<string, string> = { pale: 'бледная', fair: 'светлая', swarthy: 'смуглая', dark: 'тёмная', 'very dark': 'очень тёмная', green: 'зелёная', greenish: 'зеленоватая' };
/** One such sentence. who finds anybody by name or by looks, when puts "two hours ago" into Russian, me is whoever it is told to. */
export function sighted(en: string, who: (en: string) => Noun | undefined, when: (en: string) => string | undefined, me: 'm' | 'f'): string | undefined {
  const up = /^[A-Z]/.test(en), s = en.charAt(0).toLowerCase() + en.slice(1), done = (x: string): string => { const t = x.replace(/\{([^|}]*)\|([^}]*)\}/g, (_a, m: string, f: string) => (me === 'f' ? f : m)); return up ? t.charAt(0).toUpperCase() + t.slice(1) : t; }, dot = s.endsWith('.') && !(en in DONE) ? '.' : '', b = dot ? s.slice(0, -1) : s;
  if (en in DONE) return done(DONE[en]!); if (b in DONE) return done(DONE[b]! + dot); let m: RegExpExecArray | null;
  if ((m = /^their hair has gone (grey|white|greying)$/.exec(b))) return done('волосы ' + DUE[m[1]!] + dot); if ((m = /^their hair is ([a-z -]+) now, it was ([a-z -]+)$/.exec(b))) { const x = hairColour(m[1]!), y = hairColour(m[2]!); return x && y && done('волосы теперь ' + x + ', раньше были ' + y + dot); }
  if ((m = /^their skin is ([a-z ]+) now, it was ([a-z ]+)$/.exec(b))) { const x = SKINS[m[1]!], y = SKINS[m[2]!]; return x && y && done('кожа теперь ' + x + ', раньше была ' + y + dot); }
  if ((m = /^they wear their hair another way now: (.+)$/.exec(b))) { const x = has(m[1]!); return x && done('теперь ходит ' + withThem(x) + dot); } if ((m = /^you have (.+) now$/.exec(b))) { const x = has(m[1]!); return x && done('теперь ты ходишь ' + withThem(x) + dot); }
  if ((m = /^there is a (scar|burn) on their (.+) that was not there before$/.exec(b))) return PLACE[m[2]!] && done('на ' + PLACE[m[2]!] + (m[1] === 'burn' ? ' след ожога, которого' : ' шрам, которого') + ' раньше не было' + dot); if ((m = /^a fresh (cut|burn) on the (.+)$/.exec(b))) return PLACE[m[2]!] && done((m[1] === 'burn' ? 'свежий ожог на ' : 'свежий порез на ') + PLACE[m[2]!] + dot);
  if ((m = /^from here it could be (.+)$/.exec(b))) { const x = who(m[1]!); return x && done('отсюда похоже, что это ' + x.n + dot); }
  if (/^has (?:your|\S.*?['’]s) (?:eyes|hair|skin)\b/.test(b)) { const l = [...b.slice(4).matchAll(/(?:^| and )(your|(?:(?! and ).)+?['’]s) ((?:eyes|hair|skin)(?: and (?:eyes|hair|skin))?)(?= and |$)/g)].map((x) => { const q = x[1] === 'your' ? 'у тебя' : (() => { const n = who(x[1]!.slice(0, -2)); return n && 'у ' + n.g; })(); return q && x[2]!.split(' and ').map((k) => PARTS[k]).join(' и ') + ' как ' + q; }); return l.length && l.every(Boolean) ? done(l.join(', ') + dot) : undefined; }
  if ((m = /^you have seen somebody who (fits|nearly fits) that: (?:([^,]+), )?(an? .+), last (.+)$/.exec(b))) { const q = m[2] ? who(m[2]) : undefined, x = described(m[3]!), t = when(m[4]!); return x && t && (!m[2] || q) ? done('ты {видел|видела} кого-то, кто ' + (m[1] === 'fits' ? 'подходит' : 'почти подходит') + ' под это описание: ' + (q ? q.n + ', ' : '') + x.n + ', последний раз ' + t + dot) : undefined; }
  if ((m = /^before you stands (an? .+?)(?:, and it is (.+))?$/.exec(b))) { const x = described(m[1]!), q = m[2] ? who(m[2]) : undefined; return x && (!m[2] || q) ? done('перед тобой ' + x.n + (q ? ', и это ' + q.n : '') + dot) : undefined; } if ((m = /^from near it is somebody else than you looked for: (an? .+)$/.exec(b))) { const x = described(m[1]!); return x && done('вблизи видно, что это не тот, кого ты ищешь: ' + x.n + dot); }
  if ((m = /^(.+?) is (an? .+ (?:with|in) .+)$/.exec(en.replace(/\.$/, '')))) { const x = described(m[2]!), q = x && who(m[1]!); if (x && q) return q.n.charAt(0).toUpperCase() + q.n.slice(1) + ' это ' + x.n + dot; }
  // Lines of the engine that go on with one of these.
  return undefined;
}
/** Where such sentences follow another one: the first, and the rest. */
export const FOLLOWS = /^(.+?\.) ((?:From here it could be |Their (?:hair|beard|skin|whole body) |They (?:have grown|wear their hair) |There is a (?:scar|burn) on their ).+)$/;
