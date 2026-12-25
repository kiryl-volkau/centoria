// What things, places, trades and causes are called. A name the engine gives is found here or put together from its parts.
// Whatever somebody else thought of, such as a title or the name of a house, is asked for in free.ts.
import { ask, either } from './free.ts';
import { many, named, noun, tail, with_, type Noun } from './noun.ts';
import { landName } from './lands.ts';
import { beast, BELOW_THINGS } from './below.ts';
import { DUG_THINGS, WALLS } from './delve.ts';
import { ROOM_NAMES } from './rooms.ts';
import { lying } from './money.ts';
import { GOODS } from '../../../../shared/money.ts';
import { sound } from './sound.ts';
import { described as byLooks } from './looks.ts';

const LIST = `cooked meal|готовая еда
meal|еда
food|еда
berries|ягоды
grain|зерно
roots|корнеплоды
bunch of greens|пучок зелени
greens|зелень
flax|лён
herbs|травы
healing herbs|лечебные травы
dried cooking herbs|сушёные приправы
flax fibre|льняное волокно
fibre|волокно
reeds|тростник
shellfish|моллюски
fish|рыба
fresh fish|свежая рыба
smoked fish|копчёная рыба
dried fish|вяленая рыба
dried food|сушёные припасы
bread|хлеб
fresh bread|свежий хлеб
flour|мука
milk|молоко
cheese|сыр
honey|мёд
soup|суп
stew|похлёбка
bowl of thick soup|миска густой похлёбки
candle lantern|фонарь со свечой
round loaf|круглый хлеб
comb of honey|соты с мёдом
warm oat cake|тёплая овсяная лепёшка
baked roots|печёные коренья
dried pears|сушёные груши
herb|трава
finger bone with a ring on it|кость пальца с кольцом
scroll with a thread tied round it|свиток, перевязанный ниткой
egg|яйцо
eggs|яйца
hay|сено
straw|солома
firewood|дрова
yarn|пряжа
wool|шерсть
ink|чернила
salt|соль
oil|масло
ore|руда
bog ore|болотная руда
iron|железо
timber|брёвна
boughs|ветки
branches|ветки
rags|тряпьё
scraps|обрезки
meat|мясо
pale meat|белое мясо
goat meat|козлятина
hen meat|курятина
goat hide|козья шкура
goat wool|козья шерсть
ash|зола
seed|семена
arrows|стрелы
smooth sand|ровный песок
bundle of firewood|вязанка дров
armful of firewood|охапка дров
bundle of scraps|связка обрезков
heap of waste wood|куча щепок
heap of branches|куча веток
heap of hay|копна сена
heap of stones|куча камней
felled birch|срубленная берёза
felled pine|срубленная сосна
falling tree|падающее дерево
birch|берёза
pine|сосна
tree|дерево
stump|пень
bush|куст
berry bush|ягодный куст
small board at a grave|дощечка у могилы
small board|дощечка
board on a post|столб с табличкой
bed of boughs|постель из веток
short round|чурбак
log under the raft|бревно под плотом
raft|плот
paddle|весло
lantern post|фонарный столб
rain barrel|бочка для дождевой воды
water barrel|бочка с водой
wooden pump with a trough|деревянный насос с корытом
wooden pump|деревянный насос
pump|насос
barrel|бочка
trough of water|корыто с водой
trough|корыто
chest|сундук
small box|коробочка
broom|метла
house shelf|домашняя полка
tool shelf|полка с инструментами
back shelf|задняя полка
kitchen shelf|кухонная полка
kitchen table|кухонный стол
yarn shelf|полка с пряжей
school shelf|школьная полка
school table|школьный стол
lending shelf|полка для всех
teacher’s table|учительский стол
smith’s shelf|полка кузнеца
stone shelf|каменная полка
stone drawer|каменный выдвижной ящик
cutting table|стол для раскроя
reading table|стол для чтения
register desk|стол с книгой записей
desk with the computer|стол с компьютером
desk|письменный стол
garden rack|стойка для садовых инструментов
rack by the ring|стойка у круга
rack|стойка
weapon wall|стена с оружием
west cabinet|западный шкаф
ledger cabinet|шкаф с книгами учёта
cabinet|шкаф
cabinet key|ключ от шкафа
medicine chest|сундук с лекарствами
care chest|сундук с повязками и травами
forge|горн
clay oven|глиняная печь
oven|печь
crate|ящик
crate of bread and roots|ящик с хлебом и корнеплодами
tub of salted greens|кадка с солёной зеленью
box of dried fish|ящик с вяленой рыбой
old farm|старая ферма
lower farm|нижняя ферма
field of the crown|поле короны
field behind the cottage|поле за домиком
field of the old farm|поле старой фермы
small field|малое поле
high field|верхнее поле
house of the smith|дом кузнеца
house of the brother|дом брата
house with the two chimneys|дом с двумя трубами
house by the way to the shore|дом у дороги к берегу
house by the gate|дом у ворот
storehouse of the crown|амбар короны
cottage at the edge of the field|домик на краю поля
Sworn of the Three Boats|братство Трёх Лодок
crate of electrical parts|ящик с электрическими деталями
nest box with straw|гнездо с соломой
nest basket|корзина-гнездо
fish basket|корзина для рыбы
low stone where people leave things|низкий камень, где оставляют вещи
scarred practice post|избитый тренировочный столб
practice post|тренировочный столб
half of a wooden tally|половина деревянной бирки
pouch|мешочек
sack|мешок
sack of grain|мешок зерна
sack of flour|мешок муки
jar|кувшин
clay jar|глиняный кувшин
desk with the computer|стол с компьютером
jar of ale|кувшин эля
length of rope|отрез верёвки
cut block of stone|тёсаный камень
flat stone at the edge of the water|плоский камень у воды
clay pot|глиняный горшок
clay bowl|глиняная миска
clay vessel|глиняный сосуд
vessel|сосуд
pot|горшок
cooking pot|горшок для готовки
iron pot|чугунный котелок
bowl of ink|плошка чернил
jug of milk|кувшин молока
bowl of milk|миска молока
hollowed block|выдолбленная колода
hanging block of stone|подвесная каменная глыба
stone block|каменная глыба
bench saw|станковая пила
balance scale|весы
measuring rod|мерная рейка
tool handle|рукоять для инструмента
handle|рукоять
axe|топор
handsaw|ручная пила
saw|пила
sickle|серп
chisel|долото
tongs|клещи
needle|игла
iron bar|железный брусок
bar of iron|железный брусок
iron lever|железный рычаг
lever|рычаг
lump of bog ore|ком болотной руды
lump of clay|ком глины
raw iron|сырое железо
hoop|обруч
ball|мяч
ball of cloth|мяч из ткани
ball of rags|мяч из тряпок
doll|кукла
flute|флейта
lute|лютня
harp|арфа
small harp|малая арфа
fiddle|скрипка
blowing horn|рог
wooden horn|деревянный рог
hand drum|бубен
hand bell|ручной колокольчик
speaker box|звучащий ящик
drum|барабан
bell|колокол
cracked bell|треснувший колокол
clock key|ключ от часов
bow|лук
long bow|длинный лук
hunting bow|охотничий лук
spear|копьё
wooden spear|деревянное копьё
iron spear|железное копьё
hunting spear|охотничье копьё
long grey spear|длинное серое копьё
club|дубинка
wooden club|деревянная дубинка
sword|меч
shield|щит
round shield|круглый щит
helmet|шлем
iron cap|железная шапка
closed helmet|глухой шлем
leather cap|кожаная шапка
armour|доспех
coat of iron rings|кольчуга
armour of iron plates|железные латы
leather jerkin|кожаная куртка
padded coat|стёганая куртка
blade|клинок
blanket|одеяло
cloth|ткань
piece of cloth|кусок ткани
dyed cloth|крашеная ткань
shawl|шаль
garment|одежда
coat|накидка
shirt|рубаха
dress|платье
trousers|штаны
cloak|плащ
hood|капюшон
hat|шапка
shoes|башмаки
bag|сумка
beam|балка
part|деталь
hollowed piece of wood|полая деталь из дерева
hollowed piece of plastic|полая деталь из пластика
hollowed piece of leather|полая деталь из кожи
hollowed piece of clay|полая деталь из глины
hollowed piece of copper|полая деталь из меди
hollowed piece of bronze|полая деталь из бронзы
turned piece of wood|точёная деталь из дерева
turned piece of plastic|точёная деталь из пластика
turned piece of leather|точёная деталь из кожи
turned piece of clay|точёная деталь из глины
turned piece of copper|точёная деталь из меди
turned piece of bronze|точёная деталь из бронзы
cut-out piece of wood|вырезанная деталь из дерева
cut-out piece of plastic|вырезанная деталь из пластика
cut-out piece of leather|вырезанная деталь из кожи
cut-out piece of clay|вырезанная деталь из глины
cut-out piece of copper|вырезанная деталь из меди
cut-out piece of bronze|вырезанная деталь из бронзы
worked piece of wood|обработанная деталь из дерева
worked piece of plastic|обработанная деталь из пластика
worked piece of leather|обработанная деталь из кожи
worked piece of clay|обработанная деталь из глины
worked piece of copper|обработанная деталь из меди
worked piece of bronze|обработанная деталь из бронзы
heap of offcuts and shavings|куча обрезков и стружки
heap of plastic chips|куча пластиковой стружки
heap of leather chips|куча кожаных обрезков
heap of clay chips|куча глиняной крошки
heap of copper chips|куча медной стружки
heap of bronze chips|куча бронзовой стружки
wire|провод
sealed battery|закрытая батарея
battery|батарея
hand-sized generator with a shaft|ручной генератор с валом
generator|генератор
switch|выключатель
small electric lamp|маленькая электрическая лампа
lamp|лампа
light cell on a clip|датчик света на зажиме
light cell|датчик света
compass with two posts|компас с двумя клеммами
compass|компас
motor with a shaft|мотор с валом
motor|мотор
sliding rod in a sleeve|выдвижной стержень в гильзе
handful of bolts and pins|горсть болтов и штифтов
small green board with numbered posts|зелёная плата с номерами у клемм
board|доска
bronze fork in a frame|бронзовый камертон в раме
cylinder with a crank|валик с ручкой
old bronze table with a tray of sand|старый бронзовый стол с песком
carved relief|резной рельеф
flat piece of salt-grey wood|плоская дощечка в соляном налёте
salt-grey wooden bowl|деревянная миска в соляном налёте
small sea-bleached board|маленькая дощечка в белых разводах
split piece of worked wood|расколотый кусок обработанного дерева
bleached lid of a wooden box|выцветшая крышка деревянной коробки
tall still figure of grey stone and cloth|высокая неподвижная фигура из серого камня и ткани
small pale creature|маленькое бледное существо
leaning high wall|наклонная высокая стена
high wall|высокая стена
fallen wall|обвалившаяся стена
plate with markings|пластина со знаками
plate|пластина
stack of paper|стопка бумаги
sheet of paper|лист бумаги
sheet|лист
page|страница
leaf|лист
letter|письмо
note|записка
book|книга
hand-bound book|самодельная книга
book of empty pages|книга с чистыми страницами
book of recipes|книга рецептов
register|книга записей
public register|общая книга записей
ledger|книга учёта
notebook|тетрадь
primer|букварь
school primer|школьный букварь
first reader|букварь
tale|сказка
song|песня
map|карта
seal|печать
ribbon|лента
key|ключ
lock|замок
door|дверь
window|окно
wall|стена
floor|пол
ground|земля
hen|курица
wild hen|дикая курица
wild goat|дикая коза
wild cat|дикая кошка
wild dog|дикая собака
rooster|петух
chick|цыплёнок
chicks|цыплята
goat|коза
goat kid|козлёнок
kid goat|козлёнок
kid|козлёнок
cat|кошка
kitten|котёнок
dog|собака
puppy|щенок
tall still figure of grey stone and cloth|высокая неподвижная фигура из серого камня и ткани
grey figure|серая фигура
figure of light|фигура из света
standing stone with letters cut into it|стоячий камень с высеченными буквами
small pale creature|маленькое бледное существо
creature|существо
warden|страж
house|дом
hall|общий дом
hut|хижина
home|дом
cottage|домик
cabin|домик
loft|чердак
yard|двор
court|двор
terrace|терраса
orchard|сад
shed|сарай
fence|забор
pier|причал
landing|пристань
garden|огород
long garden|длинный огород
kitchen|кухня
animal pen|загон для животных
pen|загон
school|школа
small shrine|маленькая часовня
shrine|часовня
smithy|кузница
storehouse|кладовая
graveyard|кладбище
well|колодец
lower well|нижний колодец
workshop|мастерская
banner|флаг
woven banner|тканый флаг
clock room|комната с часами
bell house|дом с колоколом
bell tower|колокольня
bell post|столб с колоколом
empty house on the east side|пустой дом на восточной стороне
empty house at the wood’s edge|пустой дом у опушки
empty house on the low terrace|пустой дом на нижней террасе
loom house|дом с ткацкими станками
hollow under the court|пустота под двором
broken court|разбитый двор
leaning tower|наклонная башня
tower|башня
flax terrace|льняная терраса
weaving hall|ткацкая
reading house|дом для чтения
fighting ring|круг для боёв
fallen wall|рухнувшая стена
fenced bed|огороженная грядка
open grave|открытая могила
old grave with a worn stone|старая могила со стёртым камнем
grave|могила
spring|родник
spring between stones|родник между камнями
shore|берег
sea|море
water|вода
fire|огонь
infirmary|лечебница
harbor|гавань
library|библиотека
fish trap|рыбная ловушка
ladder|лестница
cradle|колыбель
chair|стул
candle|свеча
cup|чашка
spoon|ложка
comb|гребень
ring|круг
necklace|бусы
mask|маска
swing|качели
shelf|полка
box|коробка
work|работа
thing|вещь
air|воздух
heat|тепло
bond|связь
echo|эхо
seaweed|водоросли
stones|камни
clay|глина
stone|камень
sand|песок
wood|дерево
copper|медь
bronze|бронза
paper|бумага
flowers|цветы
mushrooms|грибы
nuts|орехи
beans|бобы
apples|яблоки`;
const ADJECTIVES = `small|маленький
big|большой
large|большой
long|длинный
short|короткий
wide|широкий
low|низкий
high|высокий
tall|высокий
old|старый
new|новый
fresh|свежий
dried|сушёный
smoked|копчёный
cooked|готовый
raw|необожжённый
wooden|деревянный
iron|железный
clay|глиняный
stone|каменный
bronze|бронзовый
copper|медный
silver|серебряный
golden|золотой
leather|кожаный
woollen|шерстяной
linen|льняной
paper|бумажный
empty|пустой
broken|сломанный
cracked|треснувший
worn|потёртый
painted|расписной
carved|резной
woven|тканый
sealed|запечатанный
folded|сложенный
scarred|исцарапанный
knotted|узловатый
hollow|полый
round|круглый
heavy|тяжёлый
light|лёгкий
sharp|острый
blunt|тупой
spare|запасной
unfinished|незаконченный
handwritten|рукописный
wild|дикий
good|хороший
fine|тонкий
rough|грубый
little|маленький
young|молодой
blue|синий
red|красный
green|зелёный
yellow|жёлтый
brown|коричневый
black|чёрный
white|белый
grey|серый
pale|светлый
dark|тёмный
ochre|охристый
second|второй
first|первый
last|последний
burnt|обгоревший
wet|мокрый
dry|сухой
felled|срубленный
hanging|подвесной
school|школьный
hunting|охотничий
kitchen|кухонный
fishing|рыболовный
electric|электрический
public|общий
yearly|ежегодный`;
const table = (s: string): Map<string, string> => new Map(s.split('\n').map((l) => l.split('|') as [string, string]));
const NAMES = table(LIST), ADJECTIVE = table(ADJECTIVES);
/** Names from the other lists of the page join the vocabulary. */
export function learn(pairs: Iterable<readonly [string, string]>): void { for (const [en, ru] of pairs) { const k = bare(en); if (!NAMES.has(k)) NAMES.set(k, ru); } }
const bare = (s: string): string => s.replace(/^(?:an?|the|some|their|his|her|my|your|our) (?=\S)/i, '');
const both = (a: Noun, s: Noun, link = ' '): Noun => tail(a, link + s.g);
learn(BELOW_THINGS); learn([...DUG_THINGS, ...WALLS]); learn(ROOM_NAMES);

const kept = new Map<string, Noun>();
/** A thing or a place by the name the server gives it, or undefined when nobody has said yet what that is in Russian. */
export function thing(en: string): Noun | undefined {
  const old = kept.get(en);
  if (old) return old;
  // One single thing may have a name of its own.
  const own = /,? called ([^,]+)((?:, .+)?)$/s.exec(en), called = own && ask(own[1]!, 'name'), plain = own ? en.slice(0, own.index).trim() : '', of = own && find(plain), whole = own?.[2] ? find(plain + own[2]) : of;
  const x = own ? of && whole && called !== undefined ? tail(tail(of, ` «${called}»`), whole.n.slice(of.n.length)) : undefined : find(en.trim());
  if (x) { if (kept.size > 3000) kept.clear(); kept.set(en, x); }
  return x;
}
/** Only what the page can say without asking anybody. */
export function known(en: string): Noun | undefined { return parse(en.trim()); }
const LEFT: Record<string, [string, string, string]> = { portions: ['порция', 'порции', 'порций'], pieces: ['штука', 'штуки', 'штук'], sheets: ['лист', 'листа', 'листов'], handfuls: ['горсть', 'горсти', 'горстей'], sprigs: ['веточка', 'веточки', 'веточек'], lengths: ['отрез', 'отреза', 'отрезов'], metres: ['м', 'м', 'м'] };
const STATE: Record<string, [string, string, string, string]> = { empty: ['пустой', 'пустая', 'пустое', 'пустые'], damp: ['сырой', 'сырая', 'сырое', 'сырые'], soaked: ['насквозь мокрый', 'насквозь мокрая', 'насквозь мокрое', 'насквозь мокрые'], 'badly worn': ['сильно изношенный', 'сильно изношенная', 'сильно изношенное', 'сильно изношенные'], lit: ['зажжён', 'зажжена', 'зажжено', 'зажжены'], unlit: ['не горит', 'не горит', 'не горит', 'не горят'], burning: ['горит', 'горит', 'горит', 'горят'], 'a little water in it': Array(4).fill('на дне немного воды') as [string, string, string, string], 'half full of water': Array(4).fill('воды до половины') as [string, string, string, string], 'full of water': Array(4).fill('воды доверху') as [string, string, string, string], 'tied with a ribbon that sets it aside': ['перевязан лентой для своих', 'перевязана лентой для своих', 'перевязано лентой для своих', 'перевязаны лентой для своих'] };
const TRAIT = '(?:[\\d.]+ metres long and [\\d.]+ wide|\\d+ [a-z]+ left|marked "[^"]*"|' + Object.keys(STATE).join('|') + ')', DESCRIBED = new RegExp(`^(.+?)((?:, ${TRAIT})+)$`, 's');
/** Whether these are the name of a thing and the state it is in. That is long and still no sentence. */
export const stated = (en: string): boolean => /^[a-z]/.test(en) && DESCRIBED.test(en);
/** "a wooden spear, damp, badly worn": what a thing is and the state it is in. */
function described(en: string): Noun | undefined {
  const m = DESCRIBED.exec(en), x = m && find(m[1]);
  if (!m || !x) return undefined;
  const comma = (s: string): string => s.replace('.', ',');
  let out = '';
  for (const t of m[2].match(new RegExp(', ' + TRAIT, 'gs')) ?? []) {
    const s = t.slice(2), size = /^([\d.]+) metres long and ([\d.]+) wide$/.exec(s), left = /^(\d+) ([a-z]+) left$/.exec(s), mark = /^marked "([^]*)"$/.exec(s);
    if (size) out += `, длина ${comma(size[1])} м, ширина ${comma(size[2])} м`;
    else if (left) out += `, осталось ${left[1]} ${many(Number(left[1]), ...(LEFT[left[2]] ?? LEFT.portions))}`;
    else if (mark) { const said = ask(mark[1]); if (said === undefined) return undefined; out += `, надпись «${said}»`; }
    else out += ', ' + STATE[s][x.kind === 'm' ? 0 : x.kind === 'f' ? 1 : x.kind === 'n' ? 2 : 3];
  }
  return tail(x, out);
}
/** An office or a craft is told in a few words. Anything longer is the rest of a sentence somebody wrote. */
const short = (s: string): boolean => /^[\p{L}’' -]{3,44}$/u.test(s) && s.split(' ').length < 6 && !/^(?:to|not|out|worked|mended|copied|never|how|that|what|him|her|them|me|you|still) | and /i.test(s);
/** Whether this can be the name of a thing or a house at all, and not half of a sentence that somebody wrote. */
const nameable = (s: string): boolean => (/^(?:[Aa]n?|[Tt]he|some|one|two|three|\d+|[Hh]is|[Hh]er|[Tt]heir|[Oo]ur|[Mm]y|[Yy]our|\p{Lu}[\p{L}’'-]*)(?: |$)/u.test(s) || /^(?!not |out |at |to |by |\w+ed )[a-z][a-z’-]*(?: [a-z’-]+){0,2}$/.test(s)) && !/, (?:and|then|but|or|so|with both|an?) | (?:by an?|and in|and [a-z]+s) |[.!?:;]| (?:I|you|he|she|they|never|did|does) |(?<! who| that| which) (?:is|are|was|were|has|have|had) |\b(?:in|it|to|and|up|down)$/i.test(s) && s.length < 90;
/** Names out of the age before that read like half of a sentence. Only the server knows them all. */
const UNEARTHED = /^(?:[Aa] )?(?:handwritten copy of (?:an? )?)?(?:half a scroll|worn round piece|smooth dark stone|piece of a stone picture|picture cut into stone)\b/;
function find(en: string): Noun | undefined { const x = parse(en) ?? (DESCRIBED.test(en) ? described(en) : undefined); if (x) return x; if (DESCRIBED.test(en) || !nameable(en) && !UNEARTHED.test(en)) return undefined; const free = ask(en, 'name'); return free === undefined ? undefined : noun(free); }
/** What a plain house is called after: the side it stands on or what it stands by. */
const HOUSE: Record<string, string> = { house: 'дом', cottage: 'домик', cabin: 'хижина', hut: 'хижина' }, SIDE: Record<string, [string, string]> = { north: ['северный', 'северная'], south: ['южный', 'южная'], east: ['восточный', 'восточная'], west: ['западный', 'западная'], old: ['старый', 'старая'], new: ['новый', 'новая'] };
const BESIDE: Record<string, string> = { shore: 'у берега', gate: 'у ворот', cliff: 'у обрыва', well: 'у колодца', pier: 'у причала', wood: 'у леса', forest: 'у леса', hill: 'на холме', garden: 'у огорода' };
/** What the sentences of lines.ts know about the title of a page. Set there, for they need the things first. */
export const OWN: { title?: (en: string) => string | undefined } = {};
function parse(en: string): Noun | undefined {
  const key = bare(en), low = key.charAt(0).toLowerCase() + key.slice(1), hit = NAMES.get(key) ?? NAMES.get(low);
  if (hit) return noun(hit);
  if (/^(?:heap of |\d+ )/.test(key)) { const x = lying(key); if (x) return x; }
  for (const g of Object.values(GOODS)) if (g.one === key && !hit) { const [a, ...b] = g.ru[0].split(' '); return /ка$|ок$|на$/.test(a!) ? tail(noun(a!), b.length ? ' ' + b.join(' ') : '') : noun(g.ru[0]); }
  let m = /^([a-z]+) (house|cottage|cabin|hut)$/.exec(low);
  if (m) { const h = HOUSE[m[2]!]!, side = SIDE[m[1]!], by = BESIDE[m[1]!]; if (side) return noun((h.endsWith('а') ? side[1] : side[0]) + ' ' + h); if (by) return tail(noun(h), ' ' + by); }
  m = /^(.+?) headed "(.*)"$/s.exec(en);
  if (m) { const x = parse(m[1]), title = either(() => OWN.title?.(m![2]!), () => ask(m![2]!)); return x && title !== undefined ? tail(x, ` «${title}»`) : undefined; }
  // The mark may be in the words of an island or in somebody's own.
  if ((m = /^(.+?) marked with (.+)$/.exec(en))) { const x = parse(m[1]), sign = NAMES.get(bare(m[2])) ?? ask(m[2]); return x && sign !== undefined ? tail(x, ` (знак: ${sign})`) : undefined; }
  // What stands beside a door below and tells how it opens.
  if ((m = /^lever under the sign of an? ([a-z]+)$/.exec(key)) && NAMES.has(m[1])) return tail(noun('рычаг'), ` (знак: ${NAMES.get(m[1])})`);
  if ((m = /^pictures cut into the wall in a row: (.+), and at the end an open door$/.exec(key))) { const l = m[1].split(', ').map((x) => NAMES.get(bare(x))); return l.includes(undefined) ? undefined : tail(noun('ряд картинок'), ', вырезанных в стене: ' + l.join(', ') + ', а в конце открытая дверь'); }
  if ((m = /^picture cut into the wall: (no|one|two|three|four) burning bowls, the others dark, and above them an open door$/.exec(key))) return tail(noun('картинка'), ', вырезанная в стене: ' + { no: 'ни одна чаша не горит', one: 'горит одна чаша', two: 'горят две чаши', three: 'горят три чаши', four: 'горят четыре чаши' }[m[1]] + ', остальные тёмные, а над ними открытая дверь');
  if ((m = /^carved mouth on the wall, and written out of it one word: ([a-z]+)$/.exec(key))) return tail(noun('вырезанный в стене рот'), `, из которого выходит одно написанное слово: ${sound(m[1])} (${m[1]})`);
  if ((m = /^plan of (.+)$/.exec(key))) { const x = parse(m[1]); if (x) return both(noun('чертёж'), x); }
  if ((m = /^handwritten copy of (.+)$/.exec(key))) { const x = parse(m[1]); return x && both(noun('рукописный список'), x); }
  if ((m = /^grave of (.+)$/.exec(key))) return both(noun('могила'), person(m[1]));
  if ((m = /^house of (\p{Lu}[\p{L}-]+(?: \p{Lu}[\p{L}-]+)?)$/u.exec(key))) return both(noun('дом'), person(m[1]));
  if ((m = /^([a-z][a-z ]*)[’']s (.+)$/.exec(key)) && TRADES[m[1]]) { const x = parse(m[2]); return x && both(x, trade(m[1], 'm')!); }
  if ((m = /^(\p{Lu}[\p{L}-]+)[’']s (.+)$/u.exec(key)) && met(m[1])) { const x = parse(m[2]); return x && both(x, person(m[1])); }
  if ((m = /^pouch of (.+?) seed$/.exec(key))) { const x = NAMES.get(m[1]); return x === undefined ? undefined : tail(noun('мешочек семян'), x === 'зерно' ? ' злаков' : ' ' + noun(x).g); }
  if ((m = /^(\p{Lu}[\p{L}-]+(?: the [a-z-]+(?: [a-z]+)*| of \p{Lu}\p{L}+)?)[’']s (.+)$/u.exec(key))) { const x = parse(m[2]); return x && both(x, person(m[1])); }
  if ((m = /^(bundle|heap|pile|pouch|sack|jar|jug|bowl|basket|bucket|crate|armful|handful|piece|length|lump|bar|sheet|stack|coil|reel|ball|loaf|pair|barrel|plate|cup|page|book) of (.+)$/.exec(key))) { const a = OF[m[1]], x = parse(m[2]); return x && both(noun(a), x); }
  if ((m = /^dyed (.+)$/.exec(key))) { const x = parse(m[1]); return x && with_('крашеный', x); }
  if ((m = /^(.+?), (.+)$/.exec(key)) && /^(?:\d|empty|damp|soaked|burning|lit|badly|marked|tied)/.test(m[2])) return undefined;
  if ((m = /^([a-z]+) (.+)$/.exec(low)) && ADJECTIVE.has(m[1])) { const x = parse(m[2]); return x && with_(ADJECTIVE.get(m[1])!, x, x.kind !== 'p' && x.a !== x.n && x.kind === 'm'); }
  return undefined;
}
const OF: Record<string, string> = { bundle: 'связка', heap: 'куча', pile: 'куча', pouch: 'мешочек', sack: 'мешок', jar: 'кувшин', jug: 'кувшин', bowl: 'миска', basket: 'корзина', bucket: 'ведро', crate: 'ящик', armful: 'охапка', handful: 'горсть', piece: 'кусок', length: 'отрез', lump: 'ком', bar: 'брусок', sheet: 'лист', stack: 'стопка', coil: 'моток', reel: 'катушка', ball: 'клубок', loaf: 'буханка', pair: 'пара', barrel: 'бочка', plate: 'тарелка', cup: 'чашка', page: 'страница', book: 'книга' };

// People

export type Sex = 'f' | 'm';
const sexes = new Map<string, Sex>();
/** The islands. Their names go by their sound, and what is spoken there is called after them. */
const isles: string[] = [];
export function chart(labels: readonly string[]): void { for (const l of labels) { const own = landName(l); if (own) { NAMES.set(l, own); kept.delete(l); if (!l.includes(' ') && !isles.includes(l)) isles.push(l); } } for (const l of labels) if (!landName(l) && /^\p{Lu}\p{Ll}+$/u.test(l) && !isles.includes(l)) { isles.push(l); NAMES.set(l, sound(l)); } }
export function tongueName(en: string): string | undefined { if (en === 'Russian') return 'русский'; if (en === 'English') return 'английский'; const isle = isles.find((l) => l.slice(0, 3) === en.slice(0, 3)); return isle && sound(isle).toLowerCase().replace(/[аеиоуя]$/, '') + 'ский'; }
/** Whoever the record knows, by id and by name. */
export function meet(people: Iterable<readonly [id: string, name: string, woman: boolean]>): void { for (const [id, name, bears] of people) { const woman = HOLY[name] ? false : bears; sexes.set(id, woman ? 'f' : 'm'); sexes.set(name, woman ? 'f' : 'm'); const plain = name.replace(BY, ''); if (!sexes.has(plain)) sexes.set(plain, woman ? 'f' : 'm'); } }
export const met = (idOrName: string): boolean => sexes.has(idOrName);
export const sexOf = (idOrName: string | undefined): Sex | undefined => (idOrName === undefined ? undefined : sexes.get(idOrName) ?? sexes.get(idOrName.replace(BY, '')) ?? LOOKS_SEX(idOrName));
const LOOKS_SEX = (s: string): Sex | undefined => (/\b(?:woman|girl)\b/.test(s) ? 'f' : /\b(?:man|boy)\b/.test(s) ? 'm' : undefined);
const BY = / (?:the [a-z-]+(?: [a-z]+)*|of \p{Lu}[\p{L} ]*)$/u;
const TOLD_APART: Record<string, [string, string]> = { elder: ['старший', 'старшая'], younger: ['младший', 'младшая'], tall: ['высокий', 'высокая'], small: ['невысокий', 'невысокая'], bearded: ['бородатый', 'бородатая'], 'dark-haired': ['темноволосый', 'темноволосая'], 'fair-haired': ['светловолосый', 'светловолосая'], second: ['второй', 'вторая'], third: ['третий', 'третья'], fourth: ['четвёртый', 'четвёртая'], fifth: ['пятый', 'пятая'], sixth: ['шестой', 'шестая'], seventh: ['седьмой', 'седьмая'], eighth: ['восьмой', 'восьмая'], ninth: ['девятый', 'девятая'], tenth: ['десятый', 'десятая'] };
/** The names an owner mostly takes as God. They have their own forms and are masculine whatever the body under the light. */
const HOLY: Record<string, Noun> = { Бог: { kind: 'm', n: 'Бог', g: 'Бога', d: 'Богу', a: 'Бога', i: 'Богом', p: 'Боге' }, Господь: { kind: 'm', n: 'Господь', g: 'Господа', d: 'Господу', a: 'Господа', i: 'Господом', p: 'Господе' }, 'Господь Бог': { kind: 'm', n: 'Господь Бог', g: 'Господа Бога', d: 'Господу Богу', a: 'Господа Бога', i: 'Господом Богом', p: 'Господе Боге' } }; HOLY.God = HOLY.Бог!;
/** A name as it is said in Russian, with whatever tells its bearer from others of the same name. */
export function person(name: string, id?: string): Noun {
  if (HOLY[name]) return { ...HOLY[name] };
  const child = /^child of (.+)$/i.exec(name);
  if (child) return both(noun('ребёнок'), child[1].split(' and ').map((x) => person(x)).reduce((a, b) => ({ ...a, g: `${a.g} и ${b.g}` })));
  const sex = sexOf(id) ?? sexOf(name), by = BY.exec(name), x = named(sound(by ? name.slice(0, by.index) : name), sex === 'f');
  if (!by) return x;
  const word = by[0].slice(1), of = /^of (.+)$/.exec(word), the = word.slice(4), apart = TOLD_APART[the], job = !of && !apart ? trade(the, sex) : undefined;
  return of ? tail(x, ` (${place(of[1])?.n ?? sound(of[1])})`) : join(x, apart ? noun(apart[sex === 'f' ? 1 : 0]) : job ?? noun(sound(the)), apart);
}
const join = (a: Noun, b: Noun, adjective: unknown): Noun => (adjective ? tail(a, ' ' + b.n) : { kind: a.kind, n: a.n + ', ' + b.n, g: a.g + ', ' + b.g, d: a.d + ', ' + b.d, a: a.a + ', ' + b.a, i: a.i + ', ' + b.i, p: a.p + ', ' + b.p });
const HAIR: Record<string, string> = { dark: 'тёмными', pale: 'светлыми', brown: 'каштановыми', red: 'рыжими' };
const WHO: Record<string, string> = { baby: 'младенец', child: 'ребёнок', girl: 'девочка', boy: 'мальчик', 'young woman': 'девушка', 'young man': 'юноша', 'young person': 'подросток', 'old woman': 'пожилая женщина', 'old man': 'пожилой мужчина', 'old person': 'пожилой человек', 'broad-shouldered woman': 'широкоплечая женщина', 'broad-shouldered man': 'широкоплечий мужчина', 'broad-shouldered person': 'широкоплечий человек', woman: 'женщина', man: 'мужчина', person: 'человек' };
for (const [mark, m, f] of [['long-eared', 'длинноухий', 'длинноухая'], ['stocky', 'коренастый', 'коренастая'], ['tusked', 'клыкастый', 'клыкастая']]) for (const [k, v] of Object.entries(WHO)) if (!/broad|long-eared|stocky|tusked/.test(k)) { const at = k.lastIndexOf(' ') + 1; WHO[k.slice(0, at) + mark + ' ' + k.slice(at)] = (/(?:woman|girl)$/.test(k) ? f : m) + ' ' + v; }
const FRAME: Record<string, string> = { gaunt: 'тощее', hulking: 'громоздкое', 'four-legged': 'четвероногое' }, HIDE: Record<string, string> = { pale: 'бледное', grey: 'серое', black: 'чёрное', brown: 'бурое', green: 'зелёное', red: 'красное', blue: 'синее', white: 'белое', golden: 'золотистое' };
const LIMBS: Record<string, string> = { horns: 'рогами', wings: 'крыльями', 'a tail': 'хвостом', claws: 'когтями', spines: 'шипами', fur: 'шерстью', fangs: 'клыками' }, GAZE: Record<string, string> = { dark: 'тёмными', red: 'красными', yellow: 'жёлтыми', green: 'зелёными', blue: 'синими', white: 'белыми' };
const CREATURE = /^(?:an?|the) (small |huge )?(gaunt|hulking|four-legged) (\w+) creature(?: with (.+?))?(?:, (taller than any man|as tall as a house))?(?: that was (.+))?$/i;
/** A creature with a body of its own, as server/form.ts words it. */
function creature(en: string): Noun | undefined {
  const m = CREATURE.exec(en), hide = m && HIDE[m[3].toLowerCase()]; if (!m || !hide) return undefined;
  const has = (m[4] ?? '').split(/, | and /).filter(Boolean).map((x) => { const e = /^(glowing )?(\w+) eyes$/.exec(x); return e ? (e[1] ? 'горящими ' : '') + (GAZE[e[2]] ?? '') + ' глазами' : LIMBS[x] ?? ''; }), all = has.length < 2 ? has.join('') : has.slice(0, -1).join(', ') + ' и ' + has.at(-1);
  return tail(noun((m[1] ? (/small/i.test(m[1]) ? 'маленькое ' : 'огромное ') : '') + FRAME[m[2].toLowerCase()] + ' ' + hide + ' существо'), (all ? ' с ' + all : '') + (m[5] ? (m[5].startsWith('taller') ? ', выше любого человека' : ', ростом с дом') : '') + (m[6] ? ' (раньше ' + person(m[6]).n + ')' : ''));
}
/** Somebody described by looks alone. */
export function looks(en: string): Noun | undefined {
  const c = creature(en); if (c) return c;
  // The three shades of the older descriptions are worded as they always were. Everything else comes from shared/looks.ts.
  const m = /^(?:an?|the) ([a-z -]+?)(?: with (dark|pale|brown|red) hair(?: and( a)? beard)?)?$/i.exec(en), who = m && WHO[m[1].toLowerCase()]; if (!who) return byLooks(en);
  return who ? tail(noun(who), m[2] ? ` ${m[2] === 'pale' ? 'со' : 'с'} ${HAIR[m[2]]} волосами${/beard$/.test(en) ? ' и бородой' : ''}` : '') : undefined;
}
/** The one who reads or remembers, in every case. */
export const YOU: Noun = { kind: 'p', n: 'вы', g: 'вас', d: 'вам', a: 'вас', i: 'вами', p: 'вас' };
export const ME = (s: Sex | undefined): Noun => ({ kind: s ?? 'm', n: 'я', g: 'меня', d: 'мне', a: 'меня', i: 'мной', p: 'мне' });
const SOMEBODY: Noun = { kind: 'm', n: 'кто-то', g: 'кого-то', d: 'кому-то', a: 'кого-то', i: 'кем-то', p: 'ком-то' };
const ODD: Record<string, Noun> = { god: { kind: 'm', n: 'Бог', g: 'Бога', d: 'Богу', a: 'Бога', i: 'Богом', p: 'Боге' }, somebody: SOMEBODY, someone: SOMEBODY, 'somebody unseen': tail(SOMEBODY, ' невидимый'), 'a child without a name': tail(noun('ребёнок'), ' без имени'), 'a child who has no name yet': tail(noun('ребёнок'), ' без имени'), nobody: { kind: 'm', n: 'никто', g: 'никого', d: 'никому', a: 'никого', i: 'никем', p: 'ком' }, visitor: noun('гость'), 'the visitor': noun('гость'), 'a visitor': noun('гость'), 'the grey figure': noun('серая фигура'), 'a child': noun('ребёнок') };
const NAMED = /^(?:child of )?\p{Lu}[\p{L}’'-]*(?:(?: and \p{Lu}[\p{L}’'-]*)|(?: the [a-z-]+(?: [a-z]+)*)|(?: of \p{Lu}[\p{L} ]*))?$/u;
/** Anybody a sentence may speak of: by name, by looks, the reader, or an animal. */
export function anybody(en: string, id?: string, me?: Noun): Noun | undefined {
  if (/^you$/i.test(en)) return me ?? YOU;
  const low = en.toLowerCase();
  if (ODD[low]) return ODD[low];
  const l = beast(en) ?? creature(en) ?? looks(low);
  if (l) return l;
  const pet = /^the (hen|goat|cat|dog) (\p{Lu}[\p{L}’'-]*)$/iu.exec(en); if (pet) { const k = known('the ' + pet[1]!.toLowerCase()), x = named(sound(pet[2]!), k?.kind === 'f'); if (k) return { ...k, n: k.n + ' ' + x.n, g: k.g + ' ' + x.g, d: k.d + ' ' + x.d, a: k.a + ' ' + x.a, i: k.i + ' ' + x.i, p: k.p + ' ' + x.p }; }
  if (/^(?:an?|the) /i.test(en)) return known(en);
  if (/^(?:[Tt]heir|[Yy]our|[Mm]y) /.test(en)) return undefined;
  return NAMED.test(en.replace(/^Child of/, 'child of')) ? person(en, id) : undefined;
}

// Trades, offices and what people know how to do

const TRADES: Record<string, [string, string]> = { king: ['король', 'король'], queen: ['королева', 'королева'], ruler: ['правитель', 'правительница'], 'lady of the wood': ['владычица леса', 'владычица леса'], 'lord of the wood': ['владыка леса', 'владыка леса'], 'warden of the wood': ['хранитель леса', 'хранительница леса'], 'mother of the hall': ['мать зала', 'мать зала'], 'father of the hall': ['отец зала', 'отец зала'], 'keeper of the hall': ['хранитель зала', 'хранительница зала'], 'first at the fire': ['хранитель огня', 'хранительница огня'], elder: ['старейшина', 'старейшина'], regent: ['регент', 'регентша'], knight: ['рыцарь', 'рыцарь'], squire: ['оруженосец', 'оруженосец'], founder: ['основатель', 'основательница'], gardener: ['огородник', 'огородница'], woodcutter: ['лесоруб', 'лесоруб'], carpenter: ['плотник', 'плотница'], weaver: ['ткач', 'ткачиха'], cook: ['повар', 'повариха'], healer: ['целитель', 'целительница'], teacher: ['учитель', 'учительница'], fisher: ['рыбак', 'рыбачка'], potter: ['гончар', 'гончарша'], smith: ['кузнец', 'кузнечиха'], herder: ['пастух', 'пастушка'], 'keeper of records': ['хранитель записей', 'хранительница записей'], 'clock keeper': ['хранитель часов', 'хранительница часов'], mender: ['мастер по починке', 'мастерица по починке'], storyteller: ['рассказчик', 'рассказчица'], guard: ['страж', 'стражница'], priest: ['священник', 'священница'], hunter: ['охотник', 'охотница'], musician: ['музыкант', 'музыкантша'], builder: ['строитель', 'строительница'], chief: ['вождь', 'вождь'] };
export function trade(en: string, sex: Sex | undefined): Noun | undefined { const x = TRADES[en]; return x && alive(noun(x[sex === 'f' ? 1 : 0])); }
const alive = (x: Noun): Noun => (x.kind === 'm' ? { ...x, a: x.g } : x);
export function office(en: string, sex: Sex | undefined): Noun | undefined { const t = trade(en, sex); if (t) return t; if (!short(en)) return undefined; const free = ask(en, 'name', sex); return free === undefined ? undefined : alive(noun(free)); }
const SKILLS = table(`play|игры
joinery|столярное дело
pottery|гончарное дело
woodcutting|рубка леса
healing|лечение
gardening|работа на грядках
building in stone|каменное дело
care|уход за людьми
growing|земледелие
growing things|земледелие
music|музыка
cooking|готовка
weaving|ткачество
timber|рубка леса
felling trees|рубка леса
joining|столярное дело
moving the air|дар воздуха
moving warmth|дар тепла
drawing things together|дар связи
giving back sounds|дар отзвука
writing|письмо
fishing|рыбалка
reckoning|счёт
dancing|танцы
shaping|лепка
making pots|гончарное дело
smithing|кузнечное дело
reading and writing|чтение и письмо
weaving cloth|ткачество полотна
sewing clothes|шитьё одежды
knotting nets|плетение сетей
shaping and firing pots|лепка и обжиг посуды
joining wood|столярная работа
making bows|изготовление луков
making flutes|изготовление флейт
smelting iron|выплавка железа
forging tools|ковка инструментов
forging swords|ковка мечей
making lanterns|изготовление фонарей
making paper|изготовление бумаги
making armour|изготовление доспехов
exploring|разведка новых мест
riding|езда верхом
masonry|каменная кладка
binding books|переплёт книг
baking bread|выпечка хлеба
making cheese|сыроварение
drying and smoking food|сушка и копчение еды
healing with herbs|лечение травами
read and write|читать и писать
weave cloth|ткать полотно
sew clothes|шить одежду
knot nets|плести сети
shape and fire pots|лепить и обжигать посуду
join wood|соединять дерево
make bows and arrows|делать луки и стрелы
make flutes|делать флейты
smelt iron|плавить железо
forge tools|ковать инструменты
forge swords and spearheads|ковать мечи и наконечники
make lanterns|делать фонари
make paper and ink|делать бумагу и чернила
bind books|переплетать книги
bake bread|печь хлеб
make cheese|делать сыр
dry and smoke food|сушить и коптить еду
heal with herbs|лечить травами
soaking the flax twice|лён вымачивают дважды
weaving with a damp thread|ткут влажной нитью
letting the plates slide on straps|пластины ходят на ремнях
waxing the thread|нить натирают воском
doubling the edge of a net|край сети плетут вдвое
mixing sand into the clay|в глину подмешивают песок
turning the pot on a round stone|горшок вращают на круглом камне
cutting joints like a dove’s tail|доски соединяют ласточкиным хвостом
marking both boards at once|обе доски размечают разом
drying the stave in smoke|заготовку лука сушат в дыму
giving the fire a second mouth|у горна делают второе устье
roasting the ore first|руду сначала обжигают
packing the edge in charcoal|лезвие томят в угле
striking with two hammers|куют в два молота
painting the back with clay|обух обмазывают глиной
riveting the hood|колпак крепят заклёпками
sizing the sheets with bone broth|листы проклеивают костным отваром
leaving the dough overnight|тесто оставляют на ночь
rubbing the rind with salt|корку натирают солью
salting the fish before smoking it|рыбу солят перед копчением
washing wounds with boiled salt water|раны промывают кипячёной солёной водой
working iron|кузнечное дело
paddling|гребля
fighting|бой
computing|работа с компьютером
teaching|обучение
measuring|измерения
herding|уход за животными
keeping animals|уход за животными
keeping records|ведение записей
keeping the clock|уход за часами
keeping watch|охрана
telling stories|рассказывание историй
fed|кормление
littered|потомство
wiring|работа с проводами
archery|стрельба из лука
shooting|стрельба
building|строительство
mending|починка
swimming|плавание
hunting|охота
reading|чтение
singing|пение`);
export function skill(en: string): Noun | undefined { const x = SKILLS.get(en); if (x) return noun(x); if (!short(en)) return undefined; const free = ask(en, 'name'); return free === undefined ? undefined : noun(free); }

// Places

/** A labelled place, such as an island or a house. */
export function place(en: string): Noun | undefined {
  if (en === 'your home') return { ...noun('дом'), n: 'ваш дом', g: 'вашего дома', d: 'вашему дому', a: 'ваш дом', i: 'вашим домом', p: 'вашем доме' };
  const x = parse(en);
  if (x) return x;
  if (!nameable(en) || / and /.test(en) || /^(?:at|in|on|by|to) /.test(en)) return undefined;
  // One word is a name, and names go by their sound.
  if (/^\p{Lu}[\p{Ll}-]+$/u.test(en)) return { ...named(sound(en), true) };
  const free = ask(en, 'place');
  return free === undefined ? undefined : noun(free);
}
const ON = /(?:^|[ -])(?:стол|полк|скам|верстак|кроват|табурет|стойк|плот(?![а-я]*ник)|стен|наковальн|подстав|постел|стан[ок]|куч|копн|брев|доск|столб|колокольн|причал|пристан|двор|террас|чердак|кухн|ринг|земл|пол(?:$|[уа ])|берег|качел|камн|круг)/i, IN = /(?:^|[ -])(?:сундук|ящик|ящич|корзин|бочк|ведр|кувшин|миск|короб|колчан|котел|горш|мешо|мешоч|кладов|корыт|шкаф|гнезд|сумк|печ|горн|плошк|сосуд|дом|хижин|мастерск|школ|кузниц|библиот|сара|загон|огород|сад|часовн|комнат|колод|лечебн|гаван|ткацк|лес|рощ|стопк|пустот|баш|книг|тетрад|очаг|родник)/i;
const so = (s: string): string => (/^(?:[сзшж][^аеёиоуыэюя]|щ)/i.test(s) ? 'со ' : 'с ') + s, into = (s: string): string => (/^[вф][^аеёиоуыэюя]/i.test(s) ? 'во ' : 'в ') + s;
const first = (x: Noun): string => x.n.split(' ').filter((w, i, all) => i === all.length - 1 || !/(?:ый|ий|ой|ая|яя|ое|ее|ые|ие)$/.test(w))[0] ?? x.n;
const side = (x: Noun): 'on' | 'in' | 'by' => { if (/^\p{Lu}/u.test(x.n) && isles.some((l) => sound(l) === x.n)) return 'in'; const h = first(x); return ON.test(h) ? 'on' : IN.test(h) ? 'in' : 'by'; };
/** Where something is, where it goes and where it comes from. Russian says it differently for a table, a box and a heap of wood. */
export const at = (x: Noun): string => { const s = side(x); return s === 'on' ? 'на ' + x.p : s === 'in' ? into(x.p) : 'рядом с ' + x.i; };
export const to = (x: Noun): string => { const s = side(x); return s === 'on' ? 'на ' + x.a : s === 'in' ? into(x.a) : 'к ' + x.d; };
export const from = (x: Noun): string => { const s = side(x); return s === 'on' ? so(x.g) : 'из ' + x.g; };
/** Inside a house or on an island, whatever it is called. */
export const inside = (x: Noun): string => (side(x) === 'on' ? 'на ' + x.p : into(x.p));

// Causes

const CAUSES = table(`old age|старость
a hunter in the night|ночной хищник
a fall|падение
a cold|простуда
a fever|лихорадка
the spotted fever|пятнистая лихорадка
a sickness of the belly|болезнь живота
a fever of the lungs|воспаление лёгких
a festering wound|загноившаяся рана
exhaustion|истощение
a wasting illness|изнурительная болезнь
hunger|голод
thirst|жажда
cold|холод
an untreated injury|рана, которую никто не лечил
injury|рана
injuries|раны
wounds|раны
blood loss|потеря крови
illness|болезнь
sickness|болезнь
exhaustion|истощение
drowning|утонул в море
fire|огонь
flames|огонь
smoke|дым
burns|ожоги
lightning|молния
a fall|падение
a fall in a gust|падение от порыва ветра
a blow without a hand|удар без прикосновения
a blow from nowhere|удар ниоткуда
a hard fall|тяжёлое падение
a slip while practising|неудача на тренировке
a blow against something hard|удар обо что-то твёрдое
a blow with a bare hand|удар голой рукой
a blow|удар
an arrow|стрела
childbirth|роды
birth|роды
heat|жар
a falling tree|упавшее дерево
an accident|несчастный случай
unknown|неизвестно
a bite|укус
poison|яд
spoiled food|испорченная еда
darts from a wall|дротики из стены
a falling stone|упавший камень
a fall into a pit|падение в яму`);
const OF_BEASTS: Record<string, string> = { claws: 'когтями', fists: 'кулаками', tusks: 'клыками', horns: 'рогами', hooves: 'копытами' };
export function cause(en: string): string | undefined {
  const hit = CAUSES.get(en) ?? CAUSES.get(bare(en));
  if (hit) return hit;
  let m = /^a blow with (.+)$/.exec(en);
  if (m) { const x = thing(m[1]); return x && 'удар ' + (OF_BEASTS[m[1]!] ?? x.i); }
  if ((m = /^an arrow (?:of|from) (.+)$/.exec(en))) { const x = anybody(m[1]); return x && 'стрела ' + x.g; }
  if ((m = /^(?:struck|killed|hit|shot) by (.+)$/.exec(en))) { const x = anybody(m[1]) ?? thing(m[1]); return x && 'удар ' + x.g; }
  return thing(en)?.n;
}
const PARTS = table(`head|голова
torso|туловище
chest|грудь
back|спина
belly|живот
left arm|левая рука
right arm|правая рука
left hand|левая кисть
right hand|правая кисть
left leg|левая нога
right leg|правая нога
left foot|левая ступня
right foot|правая ступня`);
export const region = (en: string): Noun | undefined => { const x = PARTS.get(en); return x === undefined ? undefined : noun(x); };
