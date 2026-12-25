// What is said about buildings by one's own plan, in the reader's language. The sentences have the form of templates.ts.
type Kind = 'm' | 'f' | 'n';
/** What a room may be for, and which gender the word has. */
const USES: [string, string, Kind][] = `living room|жилая комната|f
main room|главная комната|f
sleeping room|спальня|f
bedroom|спальня|f
back room|задняя комната|f
spare room|свободная комната|f
kitchen|кухня|f
store room|кладовая|f
store|кладовая|f
pantry|чулан|m
passage|проход|m
hall|зал|m
great hall|большой зал|m
common room|общий зал|m
dining room|столовая|f
guest room|комната для гостей|f
schoolroom|класс|m
school|школа|f
workshop|мастерская|f
work room|рабочая комната|f
smithy|кузница|f
weaving room|ткацкая|f
sickroom|комната для больных|f
prayer room|молельня|f
chapel|часовня|f
temple|храм|m
book room|комната с книгами|f
reading room|читальня|f
library|библиотека|f
study|кабинет|m
byre|хлев|m
stable|конюшня|f
barn|амбар|m
shop|лавка|f
market|рынок|m
market hall|торговый зал|m
bath|баня|f
bath room|баня|f
stage|сцена|f
theatre|театр|m
gallery|галерея|f
loft|чердак|m
tower|башня|f
lamp room|комната с фонарём|f
veranda|веранда|f
terrace|терраса|f
porch|крыльцо|n
open shed|навес|m
shed|сарай|m
yard|двор|m
garden|сад|m
throne room|тронный зал|m
bakehouse|пекарня|f
inn|постоялый двор|m
room|комната|f`.split('\n').map((l) => l.split('|') as [string, string, Kind]);
const NTH: [string, string][] = [['first', 'перв'], ['second', 'втор'], ['third', 'трет'], ['fourth', 'четвёрт'], ['fifth', 'пят'], ['sixth', 'шест'], ['seventh', 'седьм'], ['eighth', 'восьм'], ['ninth', 'девят'], ['tenth', 'десят']];
const nth = (s: string, k: Kind): string => (s === 'трет' ? { m: 'третий', f: 'третья', n: 'третье' }[k] : s + { m: ['втор', 'шест', 'седьм', 'восьм'].includes(s) ? 'ой' : 'ый', f: 'ая', n: 'ое' }[k]);
/** Buildings and rooms by name. The page puts them into any case. */
export const ROOM_NAMES: [string, string][] = [
  ...USES.flatMap(([en, ru, k]): [string, string][] => [[en, ru], ...NTH.map(([a, b]): [string, string] => [a + ' ' + en, nth(b, k) + ' ' + ru])]),
  ...Array.from({ length: 24 }, (_, i): [string, string] => ['room ' + (i + 1), 'комната № ' + (i + 1)]),
  ...`workshop|мастерская
weaving house|ткацкий дом
healing house|дом для больных
prayer house|молельный дом
house of tales|дом сказаний
house of books|дом книг
round house|круглый дом
bathhouse|баня
lighthouse|маяк
palace|дворец
barn|амбар
hut|хижина
building|здание
heap of clay|куча глины
load of clay|груз глины
clay that is dug here|глина, которую здесь копают`.split('\n').map((l) => l.split('|') as [string, string]),
];

const STUFF: [string, string][] = [['timber', 'дерева'], ['stone', 'камня'], ['clay', 'глины']];
/** Every way a list of material can be worded, with its Russian. */
const NEEDS: [string, string][] = (() => {
  let all: { en: string[]; ru: string[] }[] = [{ en: [], ru: [] }];
  STUFF.forEach(([en, ru], i) => { all = all.flatMap((x) => [x, { en: [...x.en, `about {n${i}} tons of ${en}`], ru: [...x.ru, `${ru} примерно {n${i}} т`] }, { en: [...x.en, `about {n${i}} kilograms of ${en}`], ru: [...x.ru, `${ru} примерно {n${i}} кг`] }]); });
  all = all.flatMap((x) => [x, { en: [...x.en, '{n9} kilograms of reeds or branches'], ru: [...x.ru, 'тростника или веток {n9} кг'] }]);
  return all.filter((x) => x.en.length).map((x) => [x.en.length < 2 ? x.en[0]! : x.en.slice(0, -1).join(', ') + ' and ' + x.en.at(-1), x.ru.join(', ')]);
})();
const LINES = `{p} began to raise {t} after a plan of their own | {p~начал} строить по своему чертежу: {t}
{p} marks out the ground for {t}. | {p} размечает землю. Что будет: {t}.
{p} brought {t} of {u} to {n} of 100 | {p~продвинул} стройку: {t}, {u}. Готово {n} из 100
{p} brought {t} to {n} of 100 | {p~продвинул} стройку: {t}. Готово {n} из 100
{p} finished {t} of {u} | {p~достроил} {t.a}. Где: {u}
{t} is taking shape. | Стройка началась: {t}.
{t} has its walls. | Стены стоят: {t}.
{t} is getting its roof. | Кроют крышу: {t}.
{t} stands finished. | Стройка закончена: {t}.
{t} of {u} stands. | Готово: {t}. Где: {u}.
{t} stands. | Готово: {t}.
{t} stands, and it is yours to live in. | Готово: {t}. Здесь можно жить, это ваше.
{t} stands. There is more to raise. | Готово: {t}. Осталось достроить остальное.
I raised {t} with my own hands. | Я {M~построил} это своими руками: {t}.
I helped to raise {t} with {P}. | Я {M~помогал} строить: {t}. Вместе со мной: {P}.
The beams over {t} creak, and a thin crack runs down the wall. | Балки скрипят, и по стене идёт тонкая трещина. Где: {t}.
The roof over {t} sags, and the crack in the wall is as wide as a finger. | Крыша провисла, и трещина в стене уже шириной в палец. Где: {t}.
The walls of {t} lean. Dust falls from the beams whenever somebody moves. | Стены накренились. С балок сыплется пыль, стоит кому-то шевельнуться. Где: {t}.
The beams over {t} creak, and a thin crack runs down the wall. It is in the house I live in. | Балки скрипят, и по стене идёт тонкая трещина. Где: {t} в моём доме.
The roof over {t} sags, and the crack in the wall is as wide as a finger. It is in the house I live in. | Крыша провисла, и трещина в стене уже шириной в палец. Где: {t} в моём доме.
The walls of {t} lean. Dust falls from the beams whenever somebody moves. It is in the house I live in. | Стены накренились, с балок сыплется пыль. Где: {t} в моём доме.
{t} of {u} came down. | Обрушилось: {t}. Где: {u}.
{t} came down. | Обрушилось: {t}.
{t} of our house came down. | В нашем доме обрушилось: {t}.
The house I live in came down. | Дом, где я живу, обрушился.
It is in the house I live in. | Это в доме, где я живу.
{t} of {u} comes down in a cloud of dust. | В облаке пыли рушится {t}. Где: {u}.
{t} comes down in a cloud of dust. | В облаке пыли рушится {t}.
You hear beams break and walls crash down. | Слышно, как ломаются балки и рушатся стены.
The ground under it had given way. | Под ним ушла земля.
Nobody had mended it for a long time. | Его давно никто не чинил.
Fire had eaten through its beams. | Огонь прожёг балки.
Rain drips through the roof of {t}. | Крыша протекает, капает дождь. Где: {t}.
{p} changed the plan of {t} | {p~изменил} чертёж: {t}
{p} drew the plan of {t} | {p~начертил} план: {t}
{p} draws lines and measures on a sheet. It is the plan of {t}. | {p} чертит на листе линии и ставит размеры. Это план: {t}.
{p} pulled down {t} of {u} | {p~снёс} {t.a}. Где: {u}
{p} pulled down {t} | {p~снёс} {t.a}
{p} has pulled down {t} of {u}. | {p~снёс} {t.a}. Где: {u}.
{p} has pulled down {t}. | {p~снёс} {t.a}.
{p} joined {t} and {u} into one | {p~соединил} в одно здание: {t} и {u}
{p} marks out a way between two houses. They are to be one. | {p} размечает проход между двумя домами. Они станут одним.
{p} began to add to {t} | {p~начал} пристройку: {t}
{p} began to change {t} | {p~начал} перестройку: {t}
{p} marks out more rooms beside {t}. | {p} размечает новые комнаты. Где: {t}.
{p} begins to change {t}. | {p} начинает перестройку: {t}.
{p} cleared the rubble of {t} to raise it again | {p~разобрал} завал, чтобы отстроить заново: {t}
{p} clears the rubble and begins to raise {t} again. | {p} разбирает завал и начинает отстраивать заново: {t}.
{p} mended {t} | {p~починил} {t.a}
{p} is mending {t}. | {p} чинит {t.a}.
You have to go closer. It lies {w}. | Нужно подойти ближе. Это {w}.
You see no way to get there. | Туда не видно дороги.
There is water where it would stand. | Там, где оно должно стоять, вода.
The ground is too steep on that side. | С той стороны слишком крутой склон.
Something stands in the way on that side. | С той стороны что-то мешает.
There is a way down into the ground where it would stand. | Там, где оно должно стоять, есть спуск под землю.
{t} stands in the way. | Мешает: {t}.
You need about {n} kilograms of timber. There is none here. | Нужно примерно {n} кг дерева. Здесь его нет.
You need about {n} kilograms of stone. There is none here. | Нужно примерно {n} кг камня. Здесь его нет.
You need about {n} kilograms of clay. There is none here. | Нужно примерно {n} кг глины. Здесь её нет.
You need about {n} kilograms of reeds, branches or cloth. There is none here. | Нужно примерно {n} кг тростника, веток или ткани. Здесь этого нет.
There is no more room for buildings here. | Здесь больше нет места для зданий.
What you began before is not finished yet. | То, что вы начали раньше, ещё не достроено.
Several buildings stand half finished here already. | Здесь уже стоит несколько недостроенных зданий.
That was not built to be changed like this. | Это построено не так, чтобы его можно было так перестроить.
You cannot see how that would go together. | Непонятно, как это соединить.
You cannot see how that would go into the plan. | Непонятно, как внести это в чертёж.
That would change nothing about it. | Это ничего не изменит.
These were not built to be joined. | Их нельзя соединить.
They stand askew to each other. A wall between them would not close. | Они стоят под углом друг к другу. Стена между ними не сойдётся.
Their floors lie at different heights. | У них полы на разной высоте.
They stand too far apart, or no wall of one faces a wall of the other. | Они слишком далеко друг от друга, или их стены не смотрят одна на другую.
You have to settle on what rooms it should have. | Нужно решить, какие в нём будут комнаты.
It is not yours to pull down. | Это не ваше, чтобы сносить.
It has stood too long to be pulled down by hand. | Оно простояло слишком долго, руками его не разобрать.
Somebody is in there. | Там кто-то есть.
What is left would not stand. | То, что останется, не устоит.
You have to say which two buildings. | Нужно сказать, какие два здания.
They are not both yours to change. | Не оба здания ваши.
Both have to be finished first. | Сначала нужно достроить оба.
It is not yours to change. | Это не ваше, чтобы перестраивать.
It is not finished yet. | Оно ещё не достроено.
It has to be mended before anything is added to it. | Прежде чем пристраивать, его нужно починить.
It is not yours to raise again. | Это не ваше, чтобы отстраивать заново.
It is finished. | Всё достроено.
You have to be out in the open. | Для этого нужно выйти наружу.
You need an axe, a saw or a hammer. | Нужен топор, пила или молоток.
You find no open ground here wide and level enough for {t}. | Здесь не найти достаточно широкого и ровного места. Что нужно поставить: {t}.
Something else is being raised there already. | Там уже строят что-то другое.
It is no longer there. | Этого там больше нет.
It is down. What can be used again lies beside it. | Снесено. Что ещё пригодится, лежит рядом.
They are one building now, as soon as the passage stands. | Они станут одним зданием, как только будет готов проход.
They are one building now. | Теперь это одно здание.
It is done. | Готово.
The rubble is cleared. What was still good is built in again. | Завал разобран. Что уцелело, снова пошло в дело.
It is higher than it was. | Стало выше, чем было.
What is left is sound. The rest has to be raised again. | То, что осталось, крепкое. Остальное нужно строить заново.
It is sound. | Всё крепко.
It is sound again. | Снова всё крепко.
There is nothing here to mend it with. | Здесь нечем чинить.
It is better than it was. There is more to do. | Стало лучше, но работа ещё есть.
There is no clay to be found near here. | Поблизости нет глины.
No rock comes to the surface near here. | Поблизости скала нигде не выходит наружу.
It is no longer needed. | Это больше не нужно.
There is none here. | Здесь этого нет.
There are {n} kilograms of clay on the heap. | В куче {n} кг глины.
There are {n} kilograms of dressed stone on the stack. | В штабеле {n} кг тёсаного камня.
You have to carry it to the building. It lies {w}. | Это нужно отнести на стройку. Она {w}.
There is no clay to carry. | Глины, чтобы нести, нет.
There is no dressed stone to carry. | Тёсаного камня, чтобы нести, нет.
You no longer have it. | У вас этого больше нет.
You did not get that far. | Вы не дошли.
The clay lies where it is needed. | Глина лежит там, где нужна.
The stone lies where it is needed. | Камень лежит там, где нужен.
Somebody has taken it already. | Это уже кто-то забрал.
There is none left. | Больше ничего не осталось.
Your hands are full. | У вас заняты руки.
You have it. The building lies {w}. | Взяли. Стройка {w}.
There is no room in it. | В нём нет ни одной комнаты.
More than {n} rooms are too many for one building. | Больше {n} комнат для одного здания слишком много.
It would be more than {n} metres long. | Оно было бы длиннее {n} м.
All its floors together are more than {n} square metres. | Все этажи вместе больше {n} кв. м.
{t} is narrower than {n} metres. | {t} уже {n} м, так нельзя.
{t} is longer than {n} metres. | {t} длиннее {n} м, так нельзя.
{t} would be more than {n} storeys high. | {t}: больше {n} этажей не построить.
{t} and {u} lie in the same place. | Попали на одно место: {t} и {u}.
Nothing carries {t}. | {t} ни на чём не держится.
{t} reaches {n} metres out over nothing. | {t} на {n} м висит над пустотой.
There is no way up to the first upper floor of {t}. | На второй этаж не подняться. Где: {t}.
There is no way up to the second upper floor of {t}. | На третий этаж не подняться. Где: {t}.
There is no way up to the third upper floor of {t}. | На четвёртый этаж не подняться. Где: {t}.
There is no way up to the fourth upper floor of {t}. | На пятый этаж не подняться. Где: {t}.
There is no way up to the next upper floor of {t}. | На верхний этаж не подняться. Где: {t}.
There is no way up to {t}. | Туда не подняться: {t}.
There is no way into {t}. | Туда не войти: {t}.
The beams over {t} reach {n} metres without a pillar under them. | Балки тянутся на {n} м без опоры. Где: {t}.
Mere posts carry {n} storeys at {t}. | Этажей: {n}, а держат их одни столбы. Где: {t}.
Walls of timber carry {n} storeys at {t}. | Этажей: {n}, для деревянных стен это много. Где: {t}.
Walls of stone carry {n} storeys at {t}. | Этажей: {n}, для каменных стен это много. Где: {t}.
Walls of clay carry {n} storeys at {t}. | Этажей: {n}, для глиняных стен это много. Где: {t}.
Walls of wattle carry {n} storeys at {t}. | Этажей: {n}, для плетня это много. Где: {t}.
{t} stands {n} metres high on {m} of ground. | {t}: высота {n} м, а ширина у земли всего {m} м.
{t} hangs {n} metres out over the ground. | {t} выступает над землёй на {n} м.
So much of the walls of {t} is doors and windows that little is left to carry. | В стенах столько дверей и окон, что держать почти нечему. Где: {t}.
The roof of {t} is too flat for tiles, and rain will stand on it. | Крыша слишком пологая для черепицы, на ней будет стоять вода. Где: {t}.
The roof of {t} is too flat for thatch, and rain will stand on it. | Крыша слишком пологая для соломы, на ней будет стоять вода. Где: {t}.
The roof of {t} is too flat for shingle, and rain will stand on it. | Крыша слишком пологая для дранки, на ней будет стоять вода. Где: {t}.
The roof of {t} is too flat for slate, and rain will stand on it. | Крыша слишком пологая для сланца, на ней будет стоять вода. Где: {t}.
The roof of {t} is too flat for turf, and rain will stand on it. | Крыша слишком пологая для дёрна, на ней будет стоять вода. Где: {t}.
There is no place left for another room. | Для ещё одной комнаты нет места.
There is no place left for {t}. | Не хватило места: {t}.
The yard has no gate. | Во дворе нет калитки.
What lies under the ground is dug and not drawn here. | То, что под землёй, роют, а здесь не чертят.
There is no wall on an upper floor for a balcony. | На верхнем этаже нет стены для балкона.
A bridge needs two parts that face each other with upper floors and a gap between them. | Мосту нужны две части с верхними этажами, которые смотрят друг на друга, и промежуток между ними.
{t} and {u} share no wall for a door. | Общей стены для двери нет: {t} и {u}.
Something stands there already, on {t}. | Там уже что-то стоит. Где: {t}.
There is no room in these words. Say what rooms it has, how large they are and how they lie to each other. | В этих словах нет ни одной комнаты. Скажите, какие в нём комнаты, какого они размера и как стоят.
Upstairs there is place for only {n} of those rooms. | Наверху поместятся не все эти комнаты, а только {n}.
raising rooms | строит здание
propping up a house | укрепляет дом
propping up a wall | подпирает стену
adding a room | размечает пристройку
pacing out a room | отмеряет комнату
raising a place to work | размечает место для работы
looking for a place to build | ищет место для стройки
work on a building that is being raised room by room: fetch what it lacks, build | работать на стройке: носить, чего не хватает, и строить
mend a building whose walls lean or whose roof sags | чинить здание, где кренятся стены или провисла крыша
mark out another room beside the house you live in | разметить ещё одну комнату у своего дома
mark out a building for the work you do | разметить здание для своей работы
{t} of {u}, to be raised | {t}, {u}: строить дальше
{t}, in need of mending | {t}: пора чинить`;
export const HOUSED = LINES + '\n' + NEEDS.flatMap(([en, ru]) => [
  `It asks for ${en}, and hands. | Нужно: ${ru} и рабочие руки.`,
  `It asks for ${en} and {k} hours of building. | Нужно: ${ru}. Работы на {k} ч.`,
]).join('\n') + `
The ground is marked out. | Земля размечена.
The ground is marked out {w}. | Земля размечена {w}.
It is marked out. | Размечено.
The plan is drawn. | Чертёж готов.`;
