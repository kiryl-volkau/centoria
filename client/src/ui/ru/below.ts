// What lies under the ground and what lives there, in the reader's language. The sentences have the form of templates.ts.
import { tail, with_, type Kind, type Noun } from './noun.ts';

/** English name, several of them, adjective, gender, the six cases, what stands behind it, several of them in Russian, and whether it is no living thing. */
const BODIES = `a gnawer, a grey thing like a rat as big as a dog;gnawers;серый;m;крысогрыз крысогрыза крысогрызу крысогрыза крысогрызом крысогрызе; величиной с собаку;крысогрызы
a lamp moth, pale and as wide as a table;lamp moths;бледный;m;бражник бражника бражнику бражника бражником бражнике; шириной со стол;ламповые бражники
a blind hound without eyes;blind hounds;слепая;f;ищейка ищейки ищейке ищейку ищейкой ищейке; без глаз;слепые ищейки
a boulderback, with a shell like a rock;boulderbacks;;m;валуноспин валуноспина валуноспину валуноспина валуноспином валуноспине; с панцирем как скала;валуноспины
a webber on eight long legs;webbers;пещерный;m;паук паука пауку паука пауком пауке; на восьми длинных ногах;пещерные пауки
a pool serpent, long and smooth;pool serpents;длинная;f;змея змеи змее змею змеёй змее; из озера;озёрные змеи
a tusker, a boar as high as a man’s chest;tuskers;клыкастый;m;кабан кабана кабану кабана кабаном кабане; по грудь человеку;клыкастые кабаны
a pale stag with shining antlers;pale stags;бледный;m;олень оленя оленю оленя оленем олене; с сияющими рогами;бледные олени
a marsh light, a flame with nothing under it;marsh lights;болотный;m;огонёк огонька огоньку огонёк огоньком огоньке;;болотные огоньки;still
a frost cat, white, with a coat like rime;frost cats;снежная;f;кошка кошки кошке кошку кошкой кошке; с шерстью как иней;снежные кошки
a crag bird with wings as wide as a house;crag birds;скальная;f;птица птицы птице птицу птицей птице; с крыльями шириной с дом;скальные птицы
a delver, small, pale and large-eyed, in a coat of scraps;delvers;большеглазый;m;копатель копателя копателю копателя копателем копателе; в куртке из лоскутов;копатели
an old sentinel, a figure of metal and stone;old sentinels;старый;m;страж стража стражу стража стражем страже; из металла и камня;старые стражи
a scrap mite, a small machine on many feet;scrap mites;железный;m;жук жука жуку жука жуком жуке; на многих ножках;железные жуки
one of the risen, a dead body that walks;of the risen;;m;один одного одному одного одним одном; из поднявшихся мертвецов;поднявшиеся
a hill hulk, as high as a roof, with arms down to its knees;hill hulks;горный;m;верзила верзилы верзиле верзилу верзилой верзиле; ростом с крышу;горные верзилы
a strangler root, a stump with moving arms;strangler roots;;m;корень-душитель корня-душителя корню-душителю корень-душитель корнем-душителем корне-душителе; с подвижными ветвями;корни-душители
a hush, a tall shadow that no light falls on;hushes;высокая;f;глушь глуши глуши глушь глушью глуши; без единого отблеска;глуши
a bore worm, thick as a barrel, with a ring of teeth;bore worms;каменный;m;червь червя червю червя червём черве; толщиной с бочку;каменные черви
a deep wyrm, long as three houses, with a crown of horns;deep wyrms;глубинный;m;змей змея змею змея змеем змее; длиной в три дома;глубинные змеи`.split('\n').map((l) => l.split(';'));
const NOUNS = new Map(BODIES.map(([en, , adjective, kind, forms, end, , still]): [string, Noun] => { const [n, g, d, a, i, p] = forms.split(' '), x: Noun = { kind: kind as Kind, n, g, d, a, i, p }; return [en, tail(adjective ? with_(adjective, x, !still) : x, end)]; }));
/** The noun for a creature that lives below or far out, however the sentence begins. */
export const beast = (en: string): Noun | undefined => NOUNS.get(en.slice(0, 1).toLowerCase() + en.slice(1));
/** For the pattern of whom a sentence may speak of. */
export const BEASTLY = '(?:' + [...NOUNS.keys()].map((x) => '[' + x[0].toUpperCase() + x[0] + ']' + x.slice(1)).join('|') + ')';

/** What openings, doors, signs and finds are called. */
export const BELOW_THINGS = `claws|когти
fists|кулаки
tusks|клыки
horns|рога
hooves|копыта
flame|пламя
moon|луна
sun|солнце
wave|волна
bird|птица
eye|глаз
old lamp bowl|старая чаша для огня
picture cut into the wall: a figure sets a heavy sack on a plate, and beside it stands an open door|картинка на стене, где кто-то ставит тяжёлый мешок на плиту, а рядом открытая дверь
star|звезда
hand|рука
dark opening in the rock|тёмный проём в скале
steps going down among fallen stones|лестница вниз среди упавших камней
stair going down inside a broken tower|лестница вниз внутри разбитой башни
steps under a tilted slab, in a ring of stones|лестница под наклонной плитой в кругу камней
shaft with iron rungs in its wall|шахта с железными скобами в стене
opening in the bank, just above the water|проём в берегу, у самой воды
heavy door|тяжёлая дверь
open door|открытая дверь
swollen door that sticks fast|разбухшая дверь, которую заклинило
door forced open|взломанная дверь
way filled with fallen stone|проход, заваленный камнем
cleared way between heaps of stone|расчищенный проход между кучами камня
iron bars let down across the way|железная решётка поперёк прохода
bars raised over the way|решётка, поднятая над проходом
stone door without a handle|каменная дверь без ручки
stone door behind a worn plate in the floor|каменная дверь за стёртой плитой в полу
dark door between empty lamp bowls|тёмная дверь между пустыми чашами для огня
door with a carved mouth|дверь с вырезанным ртом
door with an iron lock|дверь с железным замком
stretch of wall that a draught comes through|участок стены, из которого тянет сквозняком
gap where a wall was|пролом на месте стены
stone door that stands open|открытая каменная дверь
way back up to the light|путь наверх, к свету
worn plate in the floor that gives a little|стёртая плита в полу, которая чуть подаётся
row of small round holes in the wall|ряд маленьких круглых отверстий в стене
stone overhead with fresh dust round its edge|камень над головой, со свежей пылью по краю
floor boards that sag a little|доски пола, которые немного прогибаются
grey powder lying in a thin line|серый порошок, насыпанный тонкой чертой
cord stretched at the height of an ankle|шнур, натянутый на высоте щиколотки
trap that has gone off|сработавшая ловушка
trap that somebody has made harmless|обезвреженная ловушка
stone with a rim of darker dust|камень с каймой тёмной пыли
niche closed with clay|ниша, замазанная глиной
something pale under the water|что-то бледное под водой
patch of floor softer than the rest|место в полу, мягче остального
old chest|старый сундук
lantern somebody left behind|фонарь, который кто-то оставил
lantern somebody left behind, lit|зажжённый фонарь, который кто-то оставил
lantern somebody left behind, unlit|погасший фонарь, который кто-то оставил
flat stone that somebody set on its edge|плоский камень, поставленный на ребро
low mound with one white stone|низкий холмик с белым камнем
scratches on a rock, all of one height|царапины на скале, все одной высоты
scratches on a rock: a row of small figures walking, the last one alone|царапины на скале: вереница идущих фигурок, последняя идёт одна
scratches on a rock: a tally of ninety-one days|царапины на скале: счёт дней, девяносто один
scratches on a rock: the outline of a hand with four fingers|царапины на скале: очертание руки с четырьмя пальцами
scratches on a rock: a stair, and under it an eye|царапины на скале: лестница, а под ней глаз
hollow in the ground where nothing grows|ямка в земле, где ничего не растёт
plant with leaves of a colour nothing else has|растение с листьями небывалого цвета
place where the grass lies in a ring|место, где трава лежит кругом
handful of old coins|горсть старых монет
cup of greened bronze|чаша из позеленевшей бронзы
old knife with a bone handle|старый нож с костяной ручкой
coil of rope that has kept|моток уцелевшей верёвки
small carved figure|маленькая резная фигурка
string of blue beads|нитка синих бус
axe of dark metal|топор из тёмного металла
helmet with a worn crest|шлем со стёртым гербом
sword without a spot of rust|меч без единого пятна ржавчины
silver cup|серебряная чаша
shield with a sign nobody uses|щит со знаком, которого никто не знает
seal of its makers|печать прежних мастеров
fork of bronze that hums by itself|бронзовый камертон, который гудит сам
disc whose needle points down|диск, стрелка которого указывает вниз
silver leaf that stays cool|серебряный лист, который всегда прохладен
root that smells of rain|корень, пахнущий дождём
flower that closes when it is spoken to|цветок, который закрывается от голоса
moss that glows for a night|мох, который светится одну ночь
gnawer pelt|шкура крысогрыза
shining dust|сияющая пыль
pale hide|бледная шкура
plate of shell|пластина панциря
skein of strong thread|моток крепкой нити
blue skin|синяя кожа
thick brown hide|толстая бурая шкура
white fur|белый мех
long brown feather|длинное бурое перо
warm core of old metal|тёплое ядро из старого металла
handful of old gears|горсть старых шестерёнок
hulk’s knuckle bone|кость из пальца верзилы
bitter red root|горький красный корень
ring of teeth|кольцо зубов
scale as big as a shield|чешуя величиной со щит`.split('\n').map((l) => l.split('|') as [string, string]);

const ROOMS: [string, string][] = [
  ['a bare room at the foot of a stair', 'пустая комната у подножия лестницы'],
  ['a landing with a stair going up', 'площадка с лестницей наверх'],
  ['a room with a stair going further down', 'комната с лестницей дальше вниз'],
  ['a great hollow in the rock', 'огромная полость в скале'],
  ['a hollow with stones that catch the light', 'грот, где камни ловят свет'],
  ['a low hollow with a floor of trodden bones', 'низкая пещера, пол из утоптанных костей'],
  ['a hollow with black water in it', 'пещера с чёрной водой'],
  ['a hollow full of hanging and standing stones', 'пещера, полная висячих и стоячих камней'],
  ['a hollow where pale mushrooms stand close together', 'пещера, где тесно растут бледные грибы'],
  ['a high hollow whose walls glitter', 'высокая пещера с мерцающими стенами'],
  ['a vaulted cellar', 'сводчатый подвал'],
  ['a hall with pillars', 'зал с колоннами'],
  ['a tiled room with a sunken basin', 'комната в плитке, с бассейном в полу'],
  ['a room with two cold hearths', 'комната с двумя холодными очагами'],
  ['a room with benches and racks', 'комната с верстаками и стойками'],
  ['a small room where somebody lived', 'маленькая комната, где кто-то жил'],
  ['a room with crates and barrels', 'комната с ящиками и бочками'],
  ['a round of seats under a high vault', 'круг сидений под высоким сводом'],
  ['a room with rows of benches, all facing one wall', 'комната с рядами скамей, все лицом к одной стене'],
  ['a room lined with shelves', 'комната, уставленная полками'],
  ['a long room with bunks', 'длинная комната с койками'],
  ['a long room with tables', 'длинная комната со столами'],
  ['a narrow cell', 'узкая келья'],
  ['a wide floor with circles cut into it', 'широкий пол с высеченными кругами'],
  ['a deep room with shelves up to the vault', 'глубокая комната, полки до самого свода'],
  ['a hall with machines as high as a house, all still', 'зал с машинами высотой с дом, все неподвижны'],
  ['a room with great round tanks', 'комната с большими круглыми баками'],
  ['a room of dials and rods', 'комната с циферблатами и рычагами'],
  ['a deep basin with a rim to walk on', 'глубокий водоём с узким краем, по которому можно пройти'],
  ['a small room with a table and shelves', 'маленькая комната со столом и полками'],
  ['a round of pillars about something of brass rings', 'круг колонн, внутри что-то из медных колец'],
  ['a tall hall with pillars in rows', 'высокий зал с рядами колонн'],
  ['a small round room with a stone table', 'маленькая круглая комната с каменным столом'],
  ['a low vault with stone coffins', 'низкий свод и каменные гробы'],
  ['a side room with racks', 'боковая комната со стойками'],
  ['a high round room with signs cut into its floor', 'высокая круглая комната, в полу вырезаны знаки'],
  ['a passage with narrow niches from floor to vault', 'проход, узкие ниши от пола до свода'],
  ['a room with stone figures along its walls', 'комната, вдоль стен каменные фигуры'],
  ['a room full of jars', 'комната, полная кувшинов'],
  ['a room with stone coffins', 'комната с каменными гробами'],
  ['a room with one open, empty coffin', 'комната с одним открытым пустым гробом'],
  ['a room with one great coffin and figures round it', 'комната с большим гробом и фигурами вокруг'],
  ['a room with a table and empty racks', 'комната со столом и пустыми стойками'],
  ['a room with weapon racks', 'комната со стойками для оружия'],
  ['a room of iron cages', 'комната с железными клетками'],
  ['a vault over deep water', 'свод над глубокой водой'],
  ['a room with bunks', 'комната с койками'],
  ['a room with thick walls and iron-bound crates', 'комната с толстыми стенами и окованными ящиками'],
  ['a dry vault with barrels', 'сухой свод с бочками'],
  ['a room with tables and small drawers', 'комната со столами и маленькими ящичками'],
  ['a pillared vault', 'свод на колоннах'],
  ['a basin with a stone quay under a vault', 'бассейн с каменным причалом под сводом'],
  ['the end of a digging, with tool marks', 'конец выработки со следами кирок'],
  ['a digging that broke into glittering rock', 'выработка, которая вышла к мерцающей породе'],
];
const SIDES: [string, string][] = [['north', 'на север'], ['east', 'на восток'], ['south', 'на юг'], ['west', 'на запад']];
/** Every order in which the sides can be named. */
const ways = (left: [string, string][]): [string, string][] => left.flatMap((x) => [x, ...ways(left.filter((y) => y !== x)).map(([en, ru]): [string, string] => [x[0] + ' and ' + en, x[1] + ', ' + ru])]);
export const BELOW = [
  ...ROOMS.map(([en, ru]) => [`You are in ${en}, about {n} by {m} steps.`, `Вокруг вас ${ru}. Примерно {n} на {m} шагов.`]),
  ...ways(SIDES).map(([en, ru]) => [`Openings lead ${en}.`, `Проходы ведут ${ru}.`]),
  ...BODIES.flatMap(([, many, , , , , ru]) => [[`{n} ${many} came near {l}`, `Неподалёку появились ${ru}, числом {n}. Место: {l}`], [`{n} ${many} came up out of {t}`, `Из-под земли вышли ${ru}, числом {n}. Откуда: {t}`]]),
  ...SIDES.map(([en, ru]) => [`Scratches on a rock: three strokes, a wave, and an arrow to the ${en}.`, `Царапины на скале: три черты, волна и стрелка ${ru}.`]),
].map(([en, ru]) => en + ' | ' + ru).join('\n') + `
{p} came near {l} | {p} неподалёку. Место: {l}
{p} came up out of {t} | {p~вышел} из-под земли. Откуда: {t}
You are in a passage in the rock. | Вы в проходе в скале.
There is deep water in the middle. | Посередине глубокая вода.
It is quite dark. By the sound of it you are in a large room. | Совсем темно. Судя по звуку, комната большая.
It is quite dark. By the sound of it you are in a room. | Совсем темно. Судя по звуку, это комната.
You come out under the open sky. | Вы выходите под открытое небо.
The way ends after a few steps in fallen rock. | Через несколько шагов путь кончается завалом.
You let yourself down on the rope. | Вы спускаетесь по верёвке.
You let yourself drop and land hard. | Вы прыгаете и тяжело приземляетесь.
You pull the door shut. | Вы закрываете дверь.
The door gives with a groan. | Дверь со стоном поддаётся.
The way is open. | Проход открыт.
It moves by a finger’s width. | Она сдвигается на палец.
You carry stones aside. There is a good deal more of it. | Вы оттаскиваете камни. Осталось ещё много.
You carry stones aside. A gap shows at the top. | Вы оттаскиваете камни. Наверху показался просвет.
The bars rise a hand and drop again. More hands or a lever would help. | Решётка поднимается на ладонь и падает. Помогли бы ещё руки или рычаг.
A stone comes loose, and cold air blows through. | Камень вываливается, и тянет холодом.
It has a lock, and nothing you carry fits. | На ней замок, и ничего из ваших вещей к нему не подходит.
The key turns as if it had been oiled yesterday. | Ключ поворачивается так, будто замок смазали вчера.
The carved mouth closes, and the door slides aside. | Вырезанный рот закрывается, и дверь отъезжает в сторону.
Nothing happens. The carved mouth stands open as if it waited for something. | Ничего не происходит. Вырезанный рот открыт, будто чего-то ждёт.
It has no handle. There are levers beside it. | Ручки нет. Рядом рычаги.
It does not move. The plate in front of it gives a little under your foot. | Она не движется. Плита перед ней чуть подаётся под ногой.
It is cold and does not move. The bowls beside it smell of old oil. | Она холодная и не движется. Чаши рядом пахнут старым маслом.
It does not move. | Не движется.
Something heavy moves inside the wall, and the door slides open. | В стене сдвигается что-то тяжёлое, и дверь открывается.
You try it one way and another. Nothing moves. | Вы пробуете и так, и этак. Ничего не движется.
The plate stays down. | Плита остаётся внизу.
The plate sinks by a hair and rises again. | Плита опускается на волос и поднимается снова.
The plate sinks with a click, and the door slides open. | Плита со щелчком опускается, и дверь открывается.
The lever goes down and stays there. | Рычаг опускается и остаётся внизу.
It hangs loose now. | Теперь он болтается.
All the levers spring back up together. | Все рычаги разом отскакивают вверх.
There is oil in it still. You have nothing to light it with. | Масло ещё есть. Зажечь его нечем.
The bowl catches, and the dark door slides open. | Чаша загорается, и тёмная дверь открывается.
The flame goes out. | Пламя гаснет.
The old oil catches and burns with a blue rim. | Старое масло загорается, по краю пламени синева.
It has gone off already. | Она уже сработала.
You find what sets it off, and wedge it. | Вы находите, что приводит её в действие, и заклиниваете.
It goes off in your hands. | Она срабатывает у вас в руках.
There is nothing behind it. | За ним ничего нет.
Behind it lies {t}. | За ним лежит вот что: {t}.
Under it lies {t}. | Под ним лежит вот что: {t}.
Nothing much happens. | Ничего особенного не происходит.
Somebody has been here before you. | Кто-то побывал здесь раньше вас.
The ring is warm, and your own steps come back to you a moment late. | Круг тёплый, и звук ваших шагов возвращается с опозданием.
The ring is warm, and your own steps come back to you a moment late, out of the ground: {w}. | Круг тёплый, и звук ваших шагов возвращается с опозданием, из-под земли: {w}.
Scratches on a rock: a row of small figures walking, the last one alone. | Царапины на скале: вереница идущих фигурок, последняя идёт одна.
Scratches on a rock: a tally of ninety-one days. | Царапины на скале: счёт дней, девяносто один.
Scratches on a rock: the outline of a hand with four fingers. | Царапины на скале: очертание руки с четырьмя пальцами.
Scratches on a rock: a stair, and under it an eye. | Царапины на скале: лестница, а под ней глаз.
Beside it a small stair is drawn, and an arrow: {w}. | Рядом нарисованы маленькая лестница и стрелка: {w}.
{p} still lies down there and did not get up. | {p} всё ещё лежит внизу и не поднимается.
The grass lies in a ring, and it is only grass. | Трава лежит кругом, и это просто трава.
You take the plant out of the ground with its root. | Вы выкапываете растение с корнем.
Under the stone lie old bones, and beside them {t}. You could leave it there. | Под камнем старые кости, а рядом {t}. Это можно оставить там.
Small darts fly out of the wall. | Из стены вылетают мелкие дротики.
A stone comes down from above. | Сверху падает камень.
The floor breaks. | Пол проламывается.
Grey dust bursts up. | Взлетает серая пыль.
A cord snaps, and something iron begins to rattle far off. | Лопается шнур, и вдалеке начинает греметь железо.
Behind you the bars come down. | Позади вас падает решётка.
This is not the way you came. The passages all look alike. | Вы пришли не этим путём. Все проходы похожи.
There is no way out of here that you can find. | Выхода отсюда вы не находите.
It is black down there, and you stay where you are. | Внизу совсем темно, и вы остаётесь на месте.
You see {t}, {w}. | Вы видите: {t}, {w}.
You notice {t}. | Вы замечаете: {t}.
Somebody set foot in the rooms under {t} | Кто-то впервые вошёл под землю. Вход: {t}
Somebody set foot in level {n} under {t} | Кто-то дошёл до глубины {n}. Вход: {t}
{p} set out for {t} | {p~отправился} под землю. Вход: {t}
{p} set out for {t} to look for {q} | {p~отправился} под землю искать {q.a}. Вход: {t}
{p} came out of {t} without {q} | {p~вышел} из-под земли без {q.g}. Вход: {t}
{p} and {P} set out for {t} | {p} и с {p:ним|ней|ними} {P} идут под землю. Вход: {t}
{p} and {P} set out for {t} to look for {q} | {p} и с {p:ним|ней|ними} {P} идут под землю искать {q.a}. Вход: {t}
{p} opened a door under the ground | {p~открыл} дверь под землёй
{p} opened a way under the ground | {p~расчистил} проход под землёй
{p} unlocked an old door | {p~отпер} старую дверь
{p} spoke a word, and a door opened | {p~сказал} слово, и дверь открылась
{p} found out how an old door opens | {p~понял}, как открывается старая дверь
{p} was hit by falling stone | {p}. На голову упал камень
{p} set off a trap: slab | {p~задел} ловушку: сверху упал камень
{p} set off a trap: darts | {p~задел} ловушку: из стены вылетели дротики
{p} set off a trap: pit | {p~задел} ловушку: провалился пол
{p} set off a trap: dust | {p~задел} ловушку: взлетела серая пыль
{p} set off a trap: alarm | {p~задел} ловушку: загремело железо
{p} came upon {t} under the ground | {p~нашёл} под землёй: {t}
{p} came upon {t}, hidden long ago | {p~нашёл} давно спрятанное: {t}
{p} opens the door. | {p} открывает дверь.
{p} has got the way open. | {p~расчистил} проход.
{p} is hit by a falling stone. | {p}: сверху упал камень.
{p} has found something: {t}. | {p} что-то {p~нашёл}: {t}.
{p} gave way to the noise | {p~отступил} перед шумом
{p} shrinks from the noise and makes off. | {p} шарахается от шума и убегает.
{p} looks at what you carry, and steps aside. | {p} смотрит на ваши вещи и отходит в сторону.
{p} barred the way of {q} | {p~преградил} путь {q.d}
{p} turns to you and raises an arm. It does not come closer yet. | {p} поворачивается к вам и поднимает руку. Ближе пока не подходит.
{p} bars the way of {q}. | {p} преграждает путь {q.d}.
{p} went for {q} | {p~бросился} на {q.a}
{p} comes at {q}. | {p} бросается на {q.a}.
{p} put out {t} | {p~погасил}: {t}
{p} settles on your lantern, and it goes out. | {p} садится на ваш фонарь, и он гаснет.
{p} bends over your lantern, and it goes out. | {p} склоняется над вашим фонарём, и он гаснет.
{p} settles on the lantern of {q}, and it goes out. | {p} садится на фонарь {q.g}, и он гаснет.
{p} bends over the lantern of {q}, and it goes out. | {p} склоняется над фонарём {q.g}, и он гаснет.
{p} carried off {t} | {p~утащил}: {t}
{p} picks up {t} and hurries off with it. | {p} хватает {t.a} и убегает.
{p} ate {n} portions of the stores | {p~съел} из запасов порций: {n}
{p} is eating from {t}. | {p} ест чужие запасы: {t}.
{p} took a goat | {p~утащил} козу
{p} has killed a goat and drags it off. | {p~убил} козу и тащит прочь.
{p} spoke to {q} | {p~заговорил} с {q.i}
{p} holds out an open hand and says, in a dry voice, a word that might be "eat", and then one that might be "give". | {p} протягивает открытую ладонь и сухим голосом говорит слово, похожее на «есть», а потом другое, похожее на «дать».
{p} does not touch it. | {p} к этому не прикасается.
{p} takes it, and stays where it is a little longer than before. | {p} берёт и остаётся на месте чуть дольше прежнего.
{p} won the trust of {q} | {p~завоевал} доверие. Чьё: {q}
{p} has lost its fear of you. | {p} больше вас не боится.
{p} eats out of the hand of {q}. | {p} ест из рук {q.g}.
It has lost its fear of you and comes along. | Оно больше вас не боится и идёт следом.
It eats, looks at you for a long time, and turns to go. | Оно ест, долго смотрит на вас и поворачивается, чтобы уйти.
It eats, and shows you its empty hands. | Оно ест и показывает пустые ладони.`;
