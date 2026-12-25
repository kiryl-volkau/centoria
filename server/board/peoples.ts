// A new world from its seed: for every home the land offers one settlement of a people, with families of all ages, houses, tools, stores, books, graves and a past.
// Another seed gives other names, families, laws and histories. Everything here is what people would know, own or remember, never what they shall do.
import type { Id } from '../../shared/units.ts';
import type { ThingModel } from '../../shared/scene.ts';
import { latin } from '../../minds/language/natural.ts';
import type { LanguageSpec } from '../../shared/language.ts';
import type { Board } from '../found.ts';
import { AS_HEARD, callName, kinLife, titleOf, yearsAt } from '../peoples.ts';
import type { Store } from '../state.ts';
import type { Trade } from '../trades.ts';
import { chance } from '../util.ts';

/** A place where people could live, as the land proposes it. */
export interface Home { id: Id; label: string; x: number; z: number; radius: number; level?: number; land: 'open' | 'wood' | 'deep' | 'dry'; bay?: number }
type Folk = Board['people'][number];
const plain = (id: string, label: string, natural: 'ru' | 'en'): LanguageSpec => ({ id, label, natural, seed: natural === 'ru' ? 51001 : 51002, onsets: ['m', 'n', 'l', 't', 'r'], vowels: ['a', 'e', 'i', 'o'], codas: ['', 'n'], order: 'plain', plural: 'a' });
export const RUSSIAN = plain('common', 'Russian', 'ru'), ENGLISH = plain('shore', 'English', 'en');

interface Manner {
  style: 'pine' | 'terrace'; ring?: boolean; /** Houses set into the ground, or standing among great trees. */ build?: 'sunk' | 'trees'; tongue: 'common' | 'shore';
  /** Trades in the order in which a small place needs them. */
  trades: Trade[]; bent: string[]; arms: [ThingModel, string][];
  /** Walls, roofs and how high a room is, against the plain village. */
  wall: 'plaster' | 'timber' | 'stone'; roof: 'slate' | 'clay' | 'copper' | 'thatch'; tall: number; rename: Record<string, string>;
  /** Few children in each house. */
  few?: boolean;
  council: string; beliefs: string[]; past: ((n: string, y: number) => string)[]; lived: string[];
  /** Title, kind, place and pages. {a} and {b} are people of old, {n} a number, {here} the place. Of several texts the seed takes one. */
  books: { key: string; title: string; kind: string; at: string; texts: string[] }[];
}
const COMMON = ['patient', 'restless', 'curious about small things', 'slow to trust', 'quick to laugh', 'careful with tools', 'fond of routine', 'blunt', 'easily moved', 'stubborn', 'generous', 'private', 'talkative', 'watchful', 'easily bored', 'gentle with animals and children', 'proud of good work', 'forgetful', 'quick to anger', 'peaceable', 'fearless', 'timid', 'loyal', 'merciful', 'ambitious'];
const AGAINST: [string, string][] = [['patient', 'restless'], ['patient', 'quick to anger'], ['peaceable', 'quick to anger'], ['fearless', 'timid'], ['talkative', 'private'], ['careful with tools', 'forgetful'], ['fond of routine', 'easily bored']];

const ELVES: Manner = {
  style: 'pine', build: 'trees', tongue: 'common', few: true, wall: 'plaster', roof: 'copper', tall: 1.14, rename: { hall: 'the leaf hall', shrine: 'the quiet grove' }, council: 'the Circle of the Lake',
  trades: ['priest', 'healer', 'cook', 'weaver', 'gardener', 'teacher', 'hunter', 'gardener', 'keeper of records', 'carpenter', 'smith', 'gardener', 'storyteller', 'guard', 'woodcutter', 'fisher', 'herder'], bent: ['patient', 'curious about small things', 'private', 'watchful', 'easily moved', 'proud of good work'],
  arms: [['bow', 'a long bow of pale wood'], ['spear', 'a slender spear']],
  beliefs: ['Whoever dies is laid under a young tree, and the tree is called by their name as long as it stands.', 'A tree is asked before it is felled, and one waits until the evening for a sign.', 'On the longest night everybody sets a small light on the lake, one for each of their dead.', 'Magic that is done in anger comes back to the house it came from.', 'A promise is made beside water, because water forgets nothing.'],
  past: [(n, y) => `${n} planted the ring of old trees and lived to see it close overhead, ${y} years before the count began`, (n, y) => `The lake froze to its floor ${y} years before the count began, and ${n} sang on the ice until it broke`, (n, y) => `${n} followed a light into the wood ${y} years before the count began and came back forty years later, no older`, (n, y) => `Fire ran through the eastern wood ${y} years before the count began. ${n} turned the wind, and never raised a gift again`],
  lived: ['I sat by one tree from spring to autumn to learn what visits it.', 'A thing I had said in anger was told to me again a hundred years later, word for word.', 'I saw smoke very far away behind the hills, where nobody lives that we know of.', 'I lost a song that my mother sang and have looked for it ever since.'],
  books: [
    { key: 'law', title: 'Обычай озера', kind: 'law', at: 'hall.shelf', texts: ['Так держим у озера с тех дней, когда {a} была молода. Не поднимай руку на того, кто говорит: дай ему кончить. Дерево спроси, прежде чем рубить, и жди до вечера. Гостю дай хлеб, огонь и тишину. Спор двоих слушает круг у воды, и слушает его дважды: сразу и через год. Кто причинил зло, пусть загладит его своими руками, пока другой не скажет: тихой воды.', 'Обычай. Записала {a}. Не бери из леса больше, чем посадишь. Гостю дай хлеб и место у огня, имени не спрашивай до утра. Старший говорит последним, чтобы младшие не повторяли его слов. Кто ранил словом, пусть {n} вечеров приносит воду в тот дом. Суд вершат трое, и каждый живёт на своём берегу.'] },
    { key: 'first', title: 'О первых у воды', kind: 'tale', at: 'school.shelf', texts: ['Прежде был лес, и в лесу не было слов. {a} пришла к воде и увидела в ней лицо. Она спросила: кто ты? Вода ответила тем же. Так появилось первое слово, и оно было вопросом. {b} пришёл на голос. С тех пор мы, сэйли, живём там, где лес смотрит на себя.', '{a} и {b} шли за раненым оленем семь ночей. Олень вошёл в озеро и стал луной. Они остались ждать, когда он выйдет. Мы их дети, и мы всё ещё ждём, поэтому никто из нас не спешит.'] },
    { key: 'gift', title: 'О даре и мере', kind: 'book', at: 'library.shelf', texts: ['Дар не сила, а слух. Сначала слушай воздух, потом проси его. Усталый не поднимает ветра. {a} записывала каждый промах, и промахов вышло {n}, прежде чем лист лёг ему на ладонь. У иных дара нет вовсе, и они слышат другое: шаг, дыхание, ложь.', 'Эхо держится в старом камне дольше, чем в людях. Говори тихо там, где когда-то кричали. {b} хотел вернуть голос умершего и слушал до утра, а утром не узнал своего. Дар берёт столько, сколько даёт.'] },
    { key: 'trees', title: 'Имена деревьев', kind: 'register', at: 'hall.desk', texts: ['Старая ива у входа: {a}. Два ясеня рядом: {b} и та, что ждала его. Молодой клён на холме ещё без имени, и пусть подольше.'] },
    { key: 'song', title: 'Песни Ночи огней', kind: 'songs', at: 'hall.shelf', texts: ['Плыви, огонёк, от берега прочь, ты знаешь дорогу, а я знаю ночь. Один за отца и один за сестру, а третий погаснет к утру.', 'Лист упадёт, круги разойдутся, кто уходил, пусть к утру вернутся. Кто не вернётся, тому и поём: тихой воды над твоим огнём.'] },
  ],
};
const DWARVES: Manner = {
  style: 'pine', build: 'sunk', tongue: 'common', wall: 'stone', roof: 'slate', tall: 0.94, rename: { hall: 'the stone hall', shrine: 'the stone of names' }, council: 'the Bench of the Hall',
  trades: ['smith', 'cook', 'gardener', 'priest', 'smith', 'gardener', 'healer', 'keeper of records', 'potter', 'gardener', 'herder', 'carpenter', 'teacher', 'guard', 'clock keeper', 'weaver', 'woodcutter', 'mender', 'gardener'], bent: ['stubborn', 'careful with tools', 'proud of good work', 'fond of routine', 'blunt', 'slow to trust', 'loyal'],
  arms: [['club', 'an iron-headed hammer'], ['shield', 'a round shield with a boss']],
  beliefs: ['Whoever dies is laid in a chamber of the mountain behind their own stone. The name was cut in it while they lived, and whoever loved them best adds the year.', 'The mountain gives stone only to whoever says before noon what it is for.', 'A debt is paid to the children if the father is dead, and it does not grow less by waiting.', 'On the day of the first fire the whole hall eats from one kettle, and no quarrel is spoken of.', 'Work that nobody will ever see has to be the best.'],
  past: [(n, y) => `${n} struck warm water deep in the rock ${y} years before the count began, and the hall has had it ever since`, (n, y) => `The roof of the lower gallery came down ${y} years before the count began. ${n} held the prop until the last were out`, (n, y) => `${n} and a brother quarrelled over a seam of copper ${y} years before the count began and walled up the passage between them`, (n, y) => `${n} counted every stone of the hall, ${y} years before the count began, and found one more than there should be`],
  lived: ['I found my grandmother’s mark on the back of a stone that I had come to replace, and left it where it was.', 'For three days we dug towards a knocking behind the rock, and it was only water.', 'I made a hinge that does not creak, and nobody noticed. That is how I know it is good.', 'I went up to the pass once and saw green land on the other side, with nobody in it that I could see.'],
  books: [
    { key: 'law', title: 'Счёт зала', kind: 'law', at: 'hall.shelf', texts: ['Высекла {a}. Слово сказано, значит стоит. Кто взял, тот отдаёт в срок и сверх того кружку. Не бери чужой инструмент без спроса. Слушайся того, кто держит крепь. Ссору судят старейшины за столом, при свете, и счёт записывают. Удар кулаком стоит {n} дней чужой работы. Гостю хлеб и место у огня, пока он не солгал.', 'Счёт, который вела {a}. Делим поровну: еду, холод и ночную стражу. Прибыль делим по работе. Не укради: в горе некуда бежать. Кто нарушил слово, у того на косяке режут трещину, и сходит она через {n} лет. Перед старейшинами говорят стоя и коротко.'] },
    { key: 'first', title: 'Как открыли гору', kind: 'tale', at: 'school.shelf', texts: ['{b} шёл от дождя и стукнул в скалу, как стучат в дверь. Скала сказала: занято. Он сказал: подвинься. Тридцать лет он её двигал, и вот зал. {a} пришла на стук и сказала, что стучит он криво. С того дня нас двое, потом сто.', 'Сначала была гора и была скука. Гора вырезала из себя гнома, чтобы было с кем спорить. Звали его {b}. Они спорят и теперь: прислушайся ночью к крепи. {a} записывала, кто победил. Пока поровну.'] },
    { key: 'iron', title: 'О железе', kind: 'book', at: 'workshop.shelf', texts: ['Красное ещё рано, белое уже поздно, бери цвет спелой рябины. Бей {n} раз и посмотри. Шов на холоде не обманешь. Клеймо ставь туда, где его не видно: кто станет чинить, найдёт.', 'Сталь держит грань, железо держит удар. Соедини их, и пусть спорят. {a} говорила: торопится тот, кто не уверен. Уголь свой, меха целые, голова трезвая.'] },
    { key: 'names', title: 'Камень имён', kind: 'register', at: 'hall.desk', texts: ['{b}, открыл гору. {a}, держала счёт сорок лет и не ошиблась. Их третий сын, имени не успел. Место оставлено.'] },
    { key: 'song', title: 'Песни первого огня', kind: 'songs', at: 'kitchen.shelf', texts: ['Раз за кирку и два за крепь, три за того, кто ковал эту цепь. Полный котёл и одна на всех ложка, завтра подправим, сегодня немножко.', 'Кто там стучит? Это я, твой брат. Что ты принёс? Да всё, чем богат. Лей до краёв и считай потом, хорм тебе, гора, хорм тебе, дом.'] },
  ],
};
const ORCS: Manner = {
  style: 'terrace', ring: true, tongue: 'common', wall: 'timber', roof: 'thatch', tall: 1.12, rename: { hall: 'the long fire hall', shrine: 'the ring of stones' }, council: 'the Fire Circle',
  trades: ['herder', 'cook', 'gardener', 'guard', 'hunter', 'gardener', 'healer', 'smith', 'priest', 'weaver', 'herder', 'gardener', 'woodcutter', 'potter', 'storyteller', 'guard', 'teacher', 'mender', 'fisher'], bent: ['blunt', 'fearless', 'quick to laugh', 'generous', 'loyal', 'quick to anger', 'restless'],
  arms: [['spear', 'a heavy spear'], ['club', 'a club bound with hide']],
  beliefs: ['Whoever eats at the fire is under its shield until the ash is cold.', 'The dead are carried by those they fought with, and everybody tells one thing the dead did badly and one they did well.', 'A child belongs to every fire, and nobody asks whose it is when it is hungry.', 'A quarrel is fought out in the ring before the sun goes down, with bare hands, and afterwards both eat from one bowl.', 'The first rain of the year is stood in, all together, without a hood.'],
  past: [(n, y) => `The springs failed ${y} years before the count began. ${n} led the herds across the salt flat and lost none`, (n, y) => `${n} lost a fight in the ring ${y} years before the count began, laughed first, and was chosen to stand at the fire`, (n, y) => `In a hungry year, ${y} years before the count began, ${n} gave away the last goat, and was fed by everybody until old age`, (n, y) => `${n} went down to the misty water ${y} years before the count began and brought back a blue stone and no words about it`],
  lived: ['I broke my word once, over a goat. I paid with two and it still itches.', 'I carried my brother home over the dry hills, and he complained the whole way.', 'I learned eleven letters and then the harvest came. I still know nine.', 'I saw a light on the far ridge for three nights, too steady for one of our fires.'],
  books: [
    { key: 'law', title: 'Слова у огня', kind: 'law', at: 'hall.shelf', texts: ['{b} сказал, а {a} записала. Кто пришёл с миром, гость: дай ему хлеб и место у огня. Сказал, значит сделай, это тугар. Обиду решают в круге, до заката, без железа. Проиграл, ешь с тем, кто победил, из одной миски. Ребёнка не бьют. Еду делим поровну: сначала дети, потом старые, потом остальные.', 'Коротко, как говорил {b}. Не ври. Не кради у своих и не кради у гостя. На обиду отвечай в круге, не в спину. Кто убил, кормит чужой дом {n} лет. Старый говорит, пока держит чашу. Трусить можно, бросать своих нельзя.'] },
    { key: 'first', title: 'Откуда огонь', kind: 'tale', at: 'school.shelf', texts: ['Было холодно. {a} увидела молнию и сказала: иди сюда. Молния пришла. {a} сказала: сядь. Молния села, и вот огонь. {b} сунул в него руку, потом мясо. Так у нас появились герои и повара.', 'Земля была пустая и сухая. {b} топнул, и никто не ответил. Он топал {n} дней. Тогда пришла {a} и спросила: чего шумишь? Вот и стало двое. С тех пор, если пусто, мы топаем.'] },
    { key: 'herd', title: 'Про коз', kind: 'book', at: 'library.back', texts: ['Коза умнее тебя до полудня. После полудня вы равны. Воду ищи там, где они стоят и молчат. Хромую неси. Злую веди первой.', 'Считай по хвостам, рога врут. Под гору не гони. {a} знала каждую в лицо, и каждая знала её. Не режь ту, что привела остальных домой.'] },
    { key: 'marks', title: 'Зарубки', kind: 'register', at: 'hall.shelf', texts: ['Зим было {n}. Плохих три. {a} умерла старой, смеялась. {b} не вернулся с гор, чашу его не занимать.'] },
    { key: 'song', title: 'Песни круга', kind: 'songs', at: 'kitchen.shelf', texts: ['Хо! Кто пришёл? Хо! Кто сел? Кто не допел, тот не доел! Бей по земле, чтобы знала земля: здесь мои братья и здесь моя семья.', 'Упал, вставай, а не можешь, лежи, мы сядем рядом, ты расскажи. Ночь длинна, а чаша полна, хватит на всех у огня вина.'] },
  ],
};
const RIVERFOLK: Manner = {
  style: 'pine', tongue: 'common', wall: 'plaster', roof: 'slate', tall: 1, rename: {}, council: 'the Village Table',
  trades: ['gardener', 'cook', 'fisher', 'priest', 'smith', 'gardener', 'healer', 'teacher', 'carpenter', 'gardener', 'weaver', 'herder', 'woodcutter', 'guard', 'keeper of records', 'potter', 'mender', 'storyteller', 'gardener'], bent: [], arms: [['sword', 'a plain sword'], ['shield', 'a wooden shield']],
  beliefs: ['Bread that has fallen is picked up and kissed.', 'The dead are buried near the houses, so that they hear the children.', 'At the harvest the first loaf goes to whoever has the least.', 'What is said by the well is known to all by evening.'],
  past: [(n, y) => `${n} built the first boat here ${y} years before the count began and it sank, and the second did not`, (n, y) => `High water stood in the houses ${y} years before the count began, and ${n} rowed from roof to roof with bread`, (n, y) => `${n} went to look for land beyond the hills ${y} years before the count began and did not come back`, (n, y) => `Two families quarrelled over a field ${y} years before the count began, until ${n} ploughed it for both`],
  lived: ['I fell through the ice as a child and remember the sound more than the cold.', 'I once walked a whole day towards the hills and turned back when I saw no end of them.', 'I burned the bread on the day that mattered most.', 'I found a carved stone in the river that nobody here had made.'],
  books: [
    { key: 'law', title: 'Уговор', kind: 'law', at: 'hall.shelf', texts: ['Уговор. Его держалась ещё {a}. Не бери чужого. Не бей первым, а ударил, загладь. Поле того, кто его пашет, вода общая. Странника пусти к огню, хлеб ему на стол. Спор решает староста, а если спор со старостой, решают все. Работы на общее {n} дней в году с каждого двора.', 'Записала {a} на своём крыльце. Не укради. Не солги о границе поля. Кто не пришёл тушить, тому не придут. Гостю хлеб, вору работа. Суд при всех, у колодца. Помирились, так больше не поминай.'] },
    { key: 'first', title: 'Как пришли к реке', kind: 'tale', at: 'school.shelf', texts: ['Шли долго. {b} сказал: дойдём до того холма. За холмом был другой. На третьем {a} села и сказала: дальше без меня. Тут и живём.', '{b} гнался за коровой, корова нашла брод, а {a} нашла обоих. Корову помним, звали её Пеструха.'] },
    { key: 'field', title: 'Полевая книга', kind: 'register', at: 'store.shelf', texts: ['Сеять, когда земля не липнет к ладони. Третья полоса сырая, туда репу. Год {n} был пустой, ели лебеду, выжили.'] },
    { key: 'song', title: 'Песни на вечер', kind: 'songs', at: 'hall.shelf', texts: ['Ой, река, ты куда, погоди до утра, у меня на том берегу ни кола, ни двора. А на этом изба, а в избе тишина, а в окошке горит, не погаснет, она.', 'Мели, мельница, мели, муку белую пошли, испечём из муки каравай с три руки.'] },
  ],
};
const SHOREFOLK: Manner = {
  ...RIVERFOLK, style: 'terrace', ring: false, tongue: 'shore', wall: 'plaster', roof: 'thatch', council: 'the Moot',
  trades: ['fisher', 'cook', 'gardener', 'weaver', 'smith', 'gardener', 'healer', 'teacher', 'priest', 'gardener', 'potter', 'herder', 'carpenter', 'guard', 'keeper of records', 'mender', 'storyteller', 'woodcutter', 'gardener'],
  beliefs: ['Nobody whistles in a boat.', 'The dead are laid with their feet to the sea, so that they can see who comes.', 'On the first calm day of spring every house gives one meal away.', 'A knot tied in anger will slip.'],
  books: [
    { key: 'law', title: 'What we agreed', kind: 'law', at: 'hall.shelf', texts: ['Agreed in the days of {a}. Do not take what is not yours. A guest gets bread and a bed by the fire. Whoever strikes another makes it good with {n} days of work. The moot judges, and everybody may speak once. The shore belongs to nobody.', 'Written down for {a}, who could not read and wanted it so. Do not steal. Do not move a boundary stone. Share the catch with whoever helped to haul. A wrong is judged before the elders and then left alone.'] },
    { key: 'first', title: 'The leaking boat', kind: 'tale', at: 'school.shelf', texts: ['{a} built a boat and {b} said that it would leak. It leaked. They got as far as here. {a} said that this had been the plan. {b} has not let the matter rest, and neither do we.', '{a} had one oar and {b} had the other, and for a long time they went round in circles. We are what came of their learning to row.'] },
    { key: 'catch', title: 'The catch book', kind: 'register', at: 'library.back', texts: ['Good years: many. The year of {n} barrels: one. Nets want mending before they want praise.'] },
    { key: 'song', title: 'Songs for hauling', kind: 'songs', at: 'hall.shelf', texts: ['Haul away the evening, haul away the tide, somebody is waiting on the other side. If nobody is waiting, haul it all the same, supper tastes of salt here, and nobody’s to blame.', 'One for the weather and two for the net, three for the fish that we haven’t caught yet.'] },
  ],
};
const WHO: Record<Home['land'], string> = { wood: 'elf', deep: 'dwarf', dry: 'orc', open: 'human' };

type Slot = { key: string; age: [number, number]; bears?: boolean; up?: string[]; with?: string };
/** Eight houses, from the cradle to old age. Ages in human measure. */
const HOUSES: Slot[][] = [
  [{ key: 'lead', age: [47, 52] }, { key: 'mate', age: [45, 50], with: 'lead' }, { key: 'l1', age: [16, 17], up: ['lead', 'mate'] }, { key: 'l2', age: [11, 13], up: ['lead', 'mate'] }, { key: 'l3', age: [5, 8], up: ['lead', 'mate'] }],
  [{ key: 'b1', age: [35, 40], bears: false }, { key: 'b2', age: [32, 37], bears: true, with: 'b1' }, { key: 'b3', age: [8, 11], up: ['b1', 'b2'] }, { key: 'b4', age: [4, 6], up: ['b1', 'b2'] }, { key: 'b5', age: [0.6, 1.8], up: ['b1', 'b2'] }],
  [{ key: 'old1', age: [66, 71], bears: false }, { key: 'old2', age: [62, 67], bears: true, with: 'old1' }, { key: 'o3', age: [23, 27], up: ['old1', 'old2'] }],
  [{ key: 'c1', age: [27, 31], bears: false, up: ['old1', 'old2'] }, { key: 'c2', age: [24, 28], bears: true, with: 'c1' }, { key: 'c3', age: [0.4, 1.2], up: ['c1', 'c2'] }],
  [{ key: 'gran', age: [60, 65], bears: true }, { key: 'd1', age: [33, 37], bears: true, up: ['gran'] }, { key: 'd2', age: [34, 40], bears: false, with: 'd1' }, { key: 'd3', age: [7, 9], up: ['d1', 'd2'] }, { key: 'd4', age: [3, 4], up: ['d1', 'd2'] }],
  [{ key: 'e1', age: [22, 24], bears: true, up: ['lead', 'mate'] }, { key: 'e2', age: [24, 28], bears: false }, { key: 'e3', age: [19, 21], bears: false }],
  [{ key: 'f1', age: [20, 24], bears: true }, { key: 'f2', age: [26, 30], bears: true }, { key: 'f3', age: [21, 25], bears: false }],
  [{ key: 'g1', age: [40, 45], bears: false }, { key: 'g2', age: [38, 42], bears: true, with: 'g1' }, { key: 'g3', age: [15, 17], up: ['g1', 'g2'] }, { key: 'g4', age: [13, 14], up: ['g1', 'g2'] }, { key: 'g5', age: [9, 11], up: ['g1', 'g2'] }],
];
const FEWER = new Set(['l2', 'b3', 'b4', 'd3', 'g4', 'g5']);
const WORK: Partial<Record<Trade, string[]>> = {
  gardener: ['You keep the rows, and you know which of them sulks.', 'You sow more than is needed since a year when there was not enough.'], cook: ['You cook for whoever comes and know who takes the crust.', 'You judge a day by what comes back in the bowls.'], smith: ['You work iron, and you hear from the sound when it is ready.', 'You keep every spoiled piece on one shelf and look at it often.'],
  healer: ['You know herbs and bones, and what people do not say.', 'You wash your hands before and after, and nobody may laugh about it.'], teacher: ['You teach the children their letters, and they teach you patience.', 'You have a question for every answer.'], priest: ['You keep the holy place and the words that are said there.', 'People come to you when somebody dies, and when somebody cannot sleep.'], weaver: ['You weave, and your mistakes are always in the same place.', 'You can tell from a cloth who made it.'],
  herder: ['You look after the animals and talk to them more than to people.', 'You know the weather from the way the goats stand.'], guard: ['You keep watch and train with your weapon, and have never had to use it in earnest.', 'You walk round the houses once every night, although nobody asks it of you.'], hunter: ['You go far out for what the land gives and know its paths best of all.', 'You have been farther from home than anybody else here.'], woodcutter: ['You bring in the wood and split it.', 'You can say how old a trunk is before you count.'],
  carpenter: ['You build and mend, and you measure twice.', 'Half of the doors here are yours, and you hear each of them.'], fisher: ['You fish, and you are happiest when nobody speaks.', 'You know where the big one lives and have told nobody.'], potter: ['You turn bowls, and each has your thumb in it.', 'You dig your own clay and will not say where.'], mender: ['You mend whatever others would throw away.', 'You always have string in your pocket.'], storyteller: ['You tell the old stories, and add to them.', 'You know who is who back to the seventh grandmother.'],
  'keeper of records': ['You write down who was born and who died, and what was agreed.', 'You cannot bear a wrong date.'], 'clock keeper': ['You keep the clock and ring the hours.', 'You wake a moment before the bell, every day.'],
};
const HEART = ['There is somebody you should have thanked, and it is too late.', 'You sing when you are alone and deny it.', 'You keep a small stone from the place where you were happiest.', 'You once lied to spare somebody, and it still troubles you.', 'You would like to be asked for advice more often.', 'You are afraid of being a burden.', 'You laugh at the wrong moments.', 'You remember every kindness, and every slight.', 'You collect words that sound like what they mean.', 'You sleep badly before every journey, even a short one.', 'You think that your brother or sister was always loved better.', 'You are better with your hands than with your mouth.', 'You have a scar, and tell a different story about it each time.', 'You would like to see what lies behind the hills.'];
const YOUNG = ['You have a hiding place that nobody knows.', 'You ask why until people walk away.', 'You want to be the first at everything.', 'You carry an animal around whenever one lets you.', 'You are collecting something, and it is a secret what.', 'You can whistle on two fingers.'];

/** One settlement as a part of a board. */
function settle(seed: string, home: Home, n: number, tongue: 'common' | 'shore', used: Set<string>, spelt: Record<string, string>): Pick<Board, 'households' | 'people' | 'works' | 'things' | 'groups'> & { graves: NonNullable<Board['graves']>; prehistory: NonNullable<Board['prehistory']>; animals: NonNullable<Board['animals']>; site: Board['sites'][number] } {
  const race = WHO[home.land], m = race === 'elf' ? ELVES : race === 'dwarf' ? DWARVES : race === 'orc' ? ORCS : tongue === 'common' ? RIVERFOLK : SHOREFOLK, at = home.id, blood = race === 'human' ? undefined : { [race]: 1 };
  const c = (...k: (string | number)[]): number => chance(seed, at, ...k), pick = <T>(l: readonly T[], ...k: (string | number)[]): T => l[Math.floor(c(...k) * l.length)]!, some = <T>(l: readonly T[], count: number, ...k: (string | number)[]): T[] => l.map((x, i) => ({ x, r: c(...k, i) })).sort((a, b) => a.r - b.r).slice(0, count).map((o) => o.x);
  const name = (key: string, bears: boolean): string => { const said = callName(race, tongue, bears, (k) => c('name', key, k), (s) => used.has(latin(s).toLowerCase())), l = latin(said); used.add(l.toLowerCase()); if (l !== said) spelt[l.toLowerCase()] = said; return l; };
  const id = (k: string): Id => 'p.' + at + '.' + k, houses = some(['house1', 'house2', 'house3', 'house4', 'house5', 'house6', 'house7', 'house8'], 8, 'houses'), people: Folk[] = [], households: Board['households'] = [], byKey = new Map<string, Folk>();
  const olden = [0, 1, 2, 3, 4, 5].map((i) => ({ name: name('old' + i, i % 2 === 0), bears: i % 2 === 0 })), oldest = race === 'elf' ? 900 : race === 'dwarf' ? 420 : 190, traits = [...COMMON, ...m.bent, ...m.bent, ...m.bent];
  const slots = HOUSES.map((h) => h.filter((s) => !m.few || !FEWER.has(s.key))), ages = new Map(slots.flat().map((s) => [s.key, +(s.age[0] + (s.age[1] - s.age[0]) * c('age', s.key)).toFixed(s.age[1] < 3 ? 1 : 0)]));
  for (const [i, house] of slots.entries()) {
    const hh = 'hh.' + at + '.' + i;
    for (const s of house) {
      const mate = s.with ? byKey.get(s.with) : undefined, bears = s.bears ?? (mate ? !mate.bears : c('sex', s.key) < 0.5), years = ages.get(s.key)!;
      const trade = years >= 18 ? m.trades[people.filter((p) => p.trade).length % m.trades.length] : undefined, disp: string[] = []; for (const t of some(traits, 14, 'nature', s.key)) if (disp.length < 3 && !disp.includes(t) && !AGAINST.some((x) => x.includes(t) && x.some((y) => y !== t && disp.includes(y)))) disp.push(t);
      const life = years < 3 ? [] : years < 14 ? [pick(YOUNG, 'young', s.key)] : [...(trade ? [pick(WORK[trade] ?? ['You work at whatever is needed.'], 'work', s.key)] : []), pick(HEART, 'heart', s.key)];
      const p: Folk = { id: id(s.key), name: name(s.key, bears), years, bears, site: at, household: hh, dispositions: disp, life: [...kinLife(blood, true), ...life], ...(trade ? { trade } : {}), ...(s.up ? { parents: s.up.map(id) } : {}), ...(s.with ? { partners: [id(s.with)] } : {}), ...(blood ? { look: { blood } } : {}) };
      byKey.set(s.key, p); people.push(p);
    }
    households.push({ id: hh, name: 'the house of ' + byKey.get(house[0]!.key)!.name, site: at, house: houses[i]! });
  }
  // Who is close to whom, what was seen, and what everybody here holds true.
  const events = some(m.past, 3, 'past').map((f, i) => { const o = olden[i]!, ago = Math.round(oldest * (0.9 - 0.28 * i) + 12 * c('ago', i)); return { text: f(o.name, ago), year: -ago }; });
  for (const p of people) {
    if (p.years < 3) continue; const ties: NonNullable<Folk['ties']> = [], tie = (q: Folk | undefined, warmth: number, closeness: number): void => { if (q && q !== p && !ties.some((t) => t.to === q.id)) ties.push({ to: q.id, warmth, closeness }); }, near = (a: string, b: string): number => c('tie', a, b);
    for (const q of people) if (q.partners?.includes(p.id) || p.partners?.includes(q.id)) tie(q, 0.55 + 0.35 * near(p.id, q.id), 0.95); for (const q of people) if (q.parents?.includes(p.id) || p.parents?.includes(q.id)) tie(q, 0.55 + 0.35 * near(p.id, q.id), 0.9); for (const q of people) if (q.parents && p.parents && q.parents.some((x) => p.parents!.includes(x))) tie(q, 0.2 + 0.6 * near(p.id, q.id), 0.75);
    for (const q of some(people.filter((x) => x.years >= 3 && x.household !== p.household), 3, 'friends', p.id)) tie(q, -0.35 + 1.05 * near(p.id, q.id), 0.35 + 0.3 * near(q.id, p.id)); p.ties = ties;
    const mem: NonNullable<Folk['memories']> = []; if (p.years >= 8) for (const b of new Set([...(p.years >= 14 ? [...m.beliefs.filter((x) => /\b(?:dies|dead) (?:is|are)\b/.test(x)).slice(0, 1)] : []), ...some(m.beliefs, p.years >= 18 ? 3 : 1, 'belief', p.id)])) mem.push({ text: b, kind: 'belief', source: 'upbringing', certainty: 0.85, salience: 0.6 });
    if (p.years >= 14) { const e = pick(events, 'told', p.id); mem.push({ text: 'They tell: ' + e.text + '.', kind: 'belief', source: 'told', certainty: 0.7, salience: 0.5, yearsAgo: Math.min(p.years * 0.6, 8) }); }
    if (p.years >= 25) mem.push({ text: pick(m.lived, 'lived', p.id), kind: 'episode', source: 'lived', certainty: 0.9, salience: 0.6, yearsAgo: 2 + Math.floor(12 * c('when', p.id)) }); p.memories = mem;
    if (p.trade === 'guard' || p.trade === 'hunter') p.carries = m.arms.map(([model, label]) => ({ model, name: label }));
  }
  const lead = byKey.get('lead')!, head = titleOf({ look: { blood } as never }), scribe = people.find((p) => p.trade === 'keeper of records') ?? people.find((p) => p.trade === 'teacher') ?? lead, fill = (s: string, k: string): string => s.replaceAll('{a}', given(olden[0]!.name)).replaceAll('{b}', given(olden[1]!.name)).replaceAll('{n}', String(5 + Math.floor(35 * c('number', k)))).replaceAll('{here}', home.label), given = (l: string): string => (tongue === 'common' ? spelt[l.toLowerCase()] ?? l : l);
  const works: Board['works'] = m.books.map((b, i) => { const by = i === 0 ? olden[0]!.name : i === 1 ? olden[1]!.name : b.kind === 'register' ? scribe.name : olden[2 + (i % 4)]!.name, year = b.kind === 'register' ? -2 : -Math.round(oldest * (0.85 - 0.13 * i)); return { id: 'w.' + at + '.' + b.key, title: b.title, kind: b.kind, site: at, by, year, editions: [{ id: 'e.' + at + '.' + b.key, label: b.kind === 'register' ? 'open volume' : 'only copy', author: by, year, language: tongue, text: fill(pick(b.texts, 'text', b.key), b.key) }] }; });
  const shelf = (p: string): string => (m.style === 'terrace' ? ({ 'hall.desk': 'hall.shelf', 'store.shelf': 'kitchen.shelf', 'workshop.shelf': 'hall.shelf', 'library.shelf': 'library.back' })[p] ?? p : ({ 'library.shelf': 'hall.shelf', 'library.back': 'hall.shelf' })[p] ?? p);
  const things: Board['things'] = [...m.books.map((b) => ({ model: (b.kind === 'register' ? 'register' : 'book') as ThingModel, name: ({ law: 'the book of customs', tale: 'a book of old tales', songs: 'a book of songs', register: 'the village register', book: 'a worn handbook' })[b.kind]!, place: at + '.' + shelf(b.at), text: 'e.' + at + '.' + b.key })), { model: 'sheet', name: 'a stack of paper', place: at + '.hall.shelf', portions: 40 }, { model: 'herb', name: 'a bundle of healing herbs', place: at + '.hall.medicine', portions: 12 }, { model: 'cloth', name: 'clean bandage cloth', place: at + '.hall.medicine' }, { model: 'flute', name: 'a wooden flute', place: at + '.' + houses[2] + '.shelf', owner: id('old1') }];
  const council = [lead, byKey.get('old2')!, byKey.get('gran')!, byKey.get('g1')!];
  return {
    site: { id: at, label: home.label, x: home.x, z: home.z, radius: home.radius, style: m.style, settled: true, language: tongue, service: at, ...(home.bay !== undefined ? { bay: home.bay } : {}), features: [...(m.ring ? ['ring', 'arms'] as const : []), ...(m.build ? [m.build] : [])],
      // The plan looks towards its water, more or less. Without any it lies as it fell.
      turned: home.bay !== undefined ? (m.style === 'pine' ? 0 : 3.7) - home.bay + 0.5 * (c('turned') - 0.5) : 6.283 * c('turned') },
    households, people, works, things,
    groups: [{ id: 'g.' + at, name: m.council, public: true, site: at, year: -Math.round(oldest * 0.8), note: 'Settles what concerns everybody.', members: council.map((p, i) => ({ person: p.id, office: i ? 'elder' : head ? (p.bears ? head.she : head.he) : 'chief', year: -Math.min(3 + i * 4, Math.max(1, Math.floor(yearsAt(blood, p.years) - yearsAt(blood, 25)))) })) }],
    graves: olden.map((o, i) => ({ site: at, name: o.name, year: -Math.round(oldest * (0.8 - 0.12 * i)) })),
    prehistory: [...events.map((e) => ({ year: e.year, text: e.text, filter: 'people' as const, site: at, certainty: 'claimed' as const })), { daysAgo: 1 + n * 0.3, text: `${lead.name} and the others of ${m.council} sat together until late`, filter: 'people' as const, site: at, certainty: 'recorded' as const, people: council.map((p) => p.id) }],
    animals: [...[0, 1, 2, 3, 4].map((i) => ({ kind: 'hen' as const, name: name('hen' + i, true), place: at + '.pen' })), ...[0, 1, 2].map((i) => ({ kind: 'goat' as const, name: name('goat' + i, i < 2), place: at + '.pen', bears: i < 2 })), { kind: 'dog' as const, name: name('dog', false), place: at + '.pen', fondOf: [id('b1')] }],
  };
}

/** The whole board. homes come from the land, wild are places where nobody lives. The first home on open land speaks Russian, the second English. */
/** The parts a home's name is made of, as Russian speakers name a village. A part that is not here is written down by its sound. */
const SAID: readonly [Record<string, string>, Record<string, string>] = [
  { Broad: 'Широко', Fair: 'Добро', Long: 'Долго', Green: 'Зелено', Bright: 'Ясно', Barley: 'Жито', Leaf: 'Листо', High: 'Высоко', Pale: 'Бело', Moss: 'Мохо', Still: 'Тихо', Elder: 'Старо', Under: 'Низко', Iron: 'Железо', Grey: 'Серо', Deep: 'Глубоко', Hammer: 'Молото', Stone: 'Камне', Red: 'Красно', Dust: 'Пыле', Sun: 'Солнце', Bone: 'Косте', Ember: 'Угле', Wind: 'Ветро' },
  { water: 'водье', field: 'полье', meadow: 'лужье', ford: 'бродье', hill: 'холмье', wood: 'лесье', bough: 'ветвье', glade: 'полянье', shade: 'сенье', mere: 'озерье', fell: 'горье', delve: 'рудье', hall: 'залье', gate: 'вратье', crag: 'скалье', rock: 'каменье', table: 'столбье', reach: 'долье', scar: 'ярье', gulch: 'овражье' },
];
function placed(label: string): string | undefined { const a = Object.keys(SAID[0]).find((k) => label.startsWith(k) && SAID[1][label.slice(k.length)]); return a && SAID[0][a]! + SAID[1][label.slice(a.length)]!; }
export function peoplesBoard(seed: string, homes: readonly Home[], wild: Board['sites'] = [], o: { name?: string; maxPopulation?: number; /** Homes where nobody lives yet. The place is known, but no house, field or grave is there. */ free?: readonly Id[] } = {}): Board & { spelt: Record<string, string>; peopled: Record<Id, string> } {
  const used = new Set<string>(), spelt: Record<string, string> = {}, open = homes.filter((h) => h.land === 'open'), all = homes.flatMap((h, i) => (o.free?.includes(h.id) ? [] : [settle(seed, h, i, open.indexOf(h) === 1 ? 'shore' : 'common', used, spelt)]));
  if (open.length > 1 && !o.free?.includes(open[1]!.id)) Object.assign(spelt, AS_HEARD);
  for (const h of homes) { const said = placed(h.label); if (said) spelt[h.label.toLowerCase()] = said; }
  return {
    name: o.name ?? 'A new world', seed, calendar: { daysPerYear: 4, firstYear: 0, dawnOffset: 7.5 * 3_600_000 }, languages: [RUSSIAN, ENGLISH], maxPopulation: o.maxPopulation ?? 220,
    sites: [...all.map((x) => x.site), ...homes.filter((h) => o.free?.includes(h.id)).map((h) => ({ id: h.id, label: h.label, x: h.x, z: h.z, radius: h.radius, style: 'pine' as const, settled: false, core: 50, ...(h.bay !== undefined ? { bay: h.bay } : {}) })), ...wild], households: all.flatMap((x) => x.households), people: all.flatMap((x) => x.people), works: all.flatMap((x) => x.works), things: all.flatMap((x) => x.things), groups: all.flatMap((x) => x.groups), graves: all.flatMap((x) => x.graves), prehistory: all.flatMap((x) => x.prehistory), animals: all.flatMap((x) => x.animals),
    spelt, peopled: Object.fromEntries(homes.filter((h) => WHO[h.land] !== 'human' && !o.free?.includes(h.id)).map((h) => [h.id, WHO[h.land]])),
  };
}
/** After founding: houses in the manner of whoever built them, and the names as their people write them. */
export function manner(store: Store, board: ReturnType<typeof peoplesBoard>): void {
  const of: Record<string, Manner> = { elf: ELVES, dwarf: DWARVES, orc: ORCS }; store.meta.spelt = board.spelt;
  for (const s of store.meta.sites) { const race = board.peopled[s.id]; if (race) s.people = race; }
  for (const st of store.t.structure.values()) {
    const m = of[board.peopled[st.island ?? ''] ?? '']; if (!m) continue; const label = m.rename[st.name === 'the bell house' || st.name === 'the weaving hall' ? 'hall' : st.kind === 'shrine' ? 'shrine' : '']; if (label) st.name = label;
    if (st.wall !== 'open' && !['pen', 'fence', 'well', 'grave'].includes(st.kind)) { st.wall = m.wall; st.h = Math.max(2.35, +(st.h * m.tall).toFixed(2)); } if (st.roof !== 'none') st.roof = m.roof; store.touch('structure', st.id);
  }
}
