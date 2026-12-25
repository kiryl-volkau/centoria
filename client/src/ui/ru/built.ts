// What is said about great works: quarry, yard, scaffolds, walls and gates, in the form of templates.ts.
import { learn } from './things.ts';
/** Works and their parts. The page puts them into any case. */
const PARTS = `castle|замок
small castle|малый замок
tower|башня
wall|стена
great hall|большой зал
chapel|часовня
stable|конюшня
smithy|кузница
cell|камера
mill|мельница
bridge|мост
road|дорога
gatehouse|надвратная башня
drawbridge|подъёмный мост
high tower|главная башня
left front tower|левая передняя башня
right front tower|правая передняя башня
left back tower|левая задняя башня
right back tower|правая задняя башня
front wall left of the gate|передняя стена слева от ворот
front wall right of the gate|передняя стена справа от ворот
front wall|передняя стена
left wall|левая стена
right wall|правая стена
back wall|задняя стена
left cell|левая камера
right cell|правая камера
road to the gate|дорога к воротам
wall lamp|настенный светильник
high seat of carved pine|высокое резное кресло
great hearth|большой очаг
long table|длинный стол
long bench|длинная скамья
wide bed|широкая кровать
bed with posts|кровать со столбиками
heavy chest|тяжёлый сундук
altar|алтарь
forge|горн
plank bed|дощатая лежанка
battering ram|таран
sledge|волокуша
stack of dressed stone|штабель тёсаного камня
load of dressed stone|груз тёсаного камня
dressed stone|тёсаный камень
rock that is quarried here|скала, где берут камень`.split('\n').map((l) => l.split('|') as [string, string]);
const HALVES = ['left wall|левой стены', 'right wall|правой стены', 'back wall|задней стены'].flatMap((l) => { const [en, ru] = l.split('|') as [string, string]; return [[en + ', near half', 'ближняя половина ' + ru], [en + ', far half', 'дальняя половина ' + ru]] as [string, string][]; });
const DRAWN = 'castle|замка,small castle|малого замка,tower|башни,wall|стены,great hall|большого зала,chapel|часовни,stable|конюшни,smithy|кузницы,cell|камеры,well|колодца,mill|мельницы,bridge|моста,road|дороги'.split(',').map((l): [string, string] => { const [en, ru] = l.split('|') as [string, string]; return ['plan of a ' + en, 'план ' + ru]; });
learn([...PARTS, ...HALVES, ...DRAWN]);
/** How well a part has turned out, as it is seen the moment it stands. */
const HOW: [string, string][] = [['', ''], [' The joints are so close that no blade goes between them.', ' Швы такие тесные, что не войдёт и лезвие.'], [' The joints are wide and the courses are not level.', ' Швы широкие, ряды неровные.']];
const WHY: [string, string][] = [['people have been attacked here', 'здесь нападали на людей'], ['{q} wishes for a seat', 'этого хочет {q}'], ['there is no house to pray in', 'здесь негде молиться'], ['{q} has set their mind on it', 'так {q~решил} {q}']];
export const BUILT = [
  ...HOW.map(([en, ru]) => ['{t} stands.' + en, '{t} уже {t:готов|готова|готовы}.' + ru]),
  ...WHY.map(([en, ru]) => ['{p} marked out the ground for {t}, because ' + en, '{p~разметил} место. Что будет: {t}. Причина: ' + ru]),
].map(([en, ru]) => en + ' | ' + ru).join('\n') + `
{p} marked out the ground for {t} | {p~разметил} место. Что будет: {t}
{p} drives in stakes and stretches cords between them. It is the outline of {t}. | {p} вбивает колья и натягивает между ними шнуры. По ним видно, что здесь будет: {t}.
{p} drew the plan of {t} | {p~начертил} план {t.g}
{p} changed the plan of {t} | {p~изменил} план {t.g}
{p} draws lines and measures on a sheet. It is the plan of {t}. | {p} чертит на листе линии и размеры. Это план {t.g}.
{p} and others levelled the ground for {t} | {p} с другими {p~выровнял} место. Что будет: {t}
{p} levelled the ground for {t} | {p~выровнял} место. Что будет: {t}
The ground for {t} lies level. | Место выровнено. Что будет: {t}.
{p} laid the first stones of {t} | {p~заложил} первые камни {t.g}
{p} lays the first stones of {t}. | {p} закладывает первые камни {t.g}.
{p} dressed stone for {t} | {p~тесал} камень. Что строят: {t}
{p} squares blocks of stone with hammer and wedge. | {p} обтёсывает каменные блоки молотом и клином.
{p} and others brought {t} to {n} of 100 | {p} с другими {p~продолжил} стройку. {t}: готово {n} из 100
{t} rises above the scaffold poles. | {t} уже выше лесов.
{t} is higher than a house. | {t} уже выше дома.
{t} is nearly at its full height. | {t} почти в полную высоту.
{p} and others finished {t} | {p} с другими {p~достроил} {t.a}
{t} stands finished after {n} days. {m} people worked on it | Стройка закончена: {t}. Прошло дней: {n}, работало людей: {m}
{t} stands finished after {n} days. {m} people worked on it, most of all {P} | Стройка закончена: {t}. Прошло дней: {n}, работало людей: {m}. Больше всех: {P}
The last scaffold comes down. {t} stands finished. | Последние леса сняты. {t} стоит целиком.
I helped to raise {t}. It took {n} days, and now it stands. | {M~строил} вместе со всеми: {t}. Ушло дней: {n}, и вот всё готово.
The courses were not level, and a part of {t} came down | Ряды легли неровно, и часть {t.g} обвалилась
The courses were not level, and a part of {t} comes down. | Ряды легли неровно, и часть {t.g} обваливается.
A part of {t} came down | Часть {t.g} обвалилась
A part of {t} comes down. | Часть {t.g} обваливается.
You hear stones crashing down. | Слышно, как с грохотом падают камни.
A crack opened in {t} | Появилась трещина. Где: {t}
A crack runs through {t} that was not there before. | Появилась трещина, которой раньше не было. Где: {t}.
The roof of {t} fell in | Обрушилась крыша {t.g}
The roof of {t} falls in with a rush of sparks. | Крыша {t.g} рушится, летят искры.
{p} raised {t} out of the ground | {p~поднял} из земли {t.a}
{t} rises out of the ground, stone upon stone, where nothing stood before. | Из земли камень за камнем поднимается {t}. Раньше здесь ничего не было.
The ground trembles and something heavy grinds. | Земля дрожит, и слышен тяжёлый скрежет.
{p} mended {t} | {p~починил} {t.a}
{p} is mending {t}. | {p} чинит {t.a}.
{p} battered {t} | {p~бил} в {t.a}
{p} battered {t} with a ram | {p~бил} тараном в {t.a}
{p} strikes at {t}. | {p} бьёт в {t.a}.
{p} and the ram strike {t}. | {p} бьёт тараном в {t.a}.
The gate of {t} burst | Ворота выбиты. Где: {t}
The gate bursts open. | Ворота распахиваются от удара.
{p} opened the gate of {t} | {p~открыл} ворота. Где: {t}
{p} shut the gate of {t} | {p~закрыл} ворота. Где: {t}
{p} turns the windlass. The gate goes up. | {p} крутит ворот. Решётка поднимается.
{p} turns the windlass. The gate comes down. | {p} крутит ворот. Решётка опускается.
the ground marked out for {t} | размеченное место, здесь будет {t}
{t}, to be begun | {t}, ещё не начато
working on the walls | работает на стройке стен
building a sledge | мастерит волокушу
drawing on a sheet | чертит на листе
mending the walls | чинит стены
raising walls | строит стены
Nothing of that kind can stand in this world. | В этом мире такое не построить.
There is no land there. | Там нет суши.
There is no ground there wide and level enough for {t}. | Там нет достаточно широкого и ровного места. Что не помещается: {t}.
{t} stands {w}. | {t} стоит {w}.
You have to go closer. | Нужно подойти ближе.
You have to go closer. It lies {w}. | Нужно подойти ближе. Это {w}.
You cannot get close enough. | Ближе не подойти.
You see no way to get there. | Пути туда не видно.
You cannot do that like this. | Так это не сделать.
Nothing is being raised here that needs stone. | Здесь сейчас не строят ничего, для чего нужен камень.
It is no longer needed. | Это больше не нужно.
There are {n} kilograms of dressed stone on the stack. | В штабеле тёсаного камня: {n} кг.
Your hands are full. | У вас заняты руки.
You have to carry it to the building yard. It lies {w}. | Это нужно отнести на строительный двор. Он {w}.
There is no dressed stone to carry. | Тёсаного камня, который можно нести, здесь нет.
You no longer have it. | Этого у вас больше нет.
You did not get that far. | Вы туда не дошли.
The stone lies where it is needed. | Камень лежит там, где он нужен.
The wood lies where it is needed. | Дерево лежит там, где оно нужно.
There is no sledge here to put it on. | Здесь нет волокуши, чтобы это погрузить.
You have the wood. The building yard lies {w}. | Дерево у вас. Строительный двор {w}.
Somebody has taken it already. | Это уже кто-то взял.
There is none left. | Больше ничего не осталось.
You have the stone. The building yard lies {w}. | Камень у вас. Строительный двор {w}.
You would not know how such a thing holds together. | Вы не знаете, на чём такая постройка держится.
You cannot see how that would go into the plan. | Непонятно, как внести это в план.
You have to settle on what it should be. | Нужно решить, что это будет.
It does not come together. | Одно с другим не сходится.
The plan is drawn. It asks for {n} tons of stone and {m} hours of building. | План готов. Нужно камня: {n} т, работы на стройке: {m} ч.
There is no dressed stone here. | Здесь нет тёсаного камня.
There is no timber here for scaffolds and beams. | Здесь нет брёвен для лесов и балок.
The ground lies level. Now it needs stone. | Место ровное. Теперь нужен камень.
Others have marked out something already. | Здесь уже что-то разметили.
You have to be out in the open. | Нужно быть под открытым небом.
You find no ground here wide and level enough for {t}. | Здесь нет достаточно широкого и ровного места. Что не помещается: {t}.
There is nothing to be done on it just now. | Сейчас здесь нечего делать.
The plan is gone. | Плана больше нет.
The ground is marked out. Now it needs hands, stone and timber. | Место размечено. Теперь нужны руки, камень и брёвна.
It is no longer there. | Этого здесь больше нет.
It is finished. | Всё готово.
It is sound. | Всё цело.
It is gone. | Этого больше нет.
There is nothing here to mend it with. | Здесь нечем это чинить.
It is sound again. | Снова всё цело.
It is better than it was. There is more to do. | Стало лучше, но работа ещё есть.
It is a wall. | Это стена.
The stone does not even notice. | Камню хоть бы что.
Cracks run through the stone. | По камню идут трещины.
Dust falls from the joints. | Из швов сыплется пыль.
It stands open. | Открыто.
It is shut. | Закрыто.
It is shut fast from within. | Заперто изнутри.
The windlass is on the inner side. | Ворот находится с внутренней стороны.
The way is open. | Проход открыт.
The gate is down. | Решётка опущена.`;
