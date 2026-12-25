// Digging under the ground, in the reader's language. The sentences have the form of templates.ts.
/** What openings and things there are called, without the article. */
export const DUG_THINGS = `a pick|кирка
a stone pick|каменная кирка
shaft somebody is digging|шахта, которую кто-то роет
hole somebody is digging into the slope|ход, который кто-то роет в склон
pit with steps, not deep yet|яма со ступенями, ещё неглубокая
timbered way into the slope|ход в склон, укреплённый брёвнами
stair down to the cellar|лестница в погреб
steps going down into dug ground|ступени вниз, в вырытое подземелье
stair going up|лестница наверх
stair going down|лестница вниз
hole in the ground with a ladder in it|дыра в земле, в ней приставная лестница
ladder up into the open|лестница наружу
hole broken into a dark place|пролом в тёмное место
hole in the wall, with fresh earth before it|дыра в стене, перед ней свежая земля
open door of boards|открытая дощатая дверь
shut door of boards|закрытая дощатая дверь
broken door under fallen earth|сломанная дверь под обвалом
door with a broken lock|дверь со сломанным замком
boards on the floor that sag a little|доски на полу, которые немного прогибаются
stone overhead, held by a thin stick|камень над головой, подпёртый тонкой палкой
lump of red ore|кусок красной руды
block of broken stone|глыба колотого камня
new iron key|новый железный ключ
floor, to dig a cellar|пол, чтобы вырыть погреб
ground, to dig a way down|земля, чтобы вырыть спуск
ground, to sink a shaft for a well|земля, чтобы вырыть колодец
fallen earth|обвалившаяся земля
floor, to dig steps further down|пол, чтобы вырыть ступени вниз
roof, to dig up into the open|свод, чтобы пробиться наверх
roof, to be propped|свод, под который нужна подпорка
narrow way, to be given a door|узкий проход, где можно навесить дверь
water on the floor|вода на полу
way, to stretch a cord across|проход, поперёк которого можно натянуть верёвку`.split('\n').map((l) => l.split('|') as [string, string]);
const SAID: [string, string, string, string][] = [['sand', 'в песке', 'песка', 'песок'], ['earth', 'в земле', 'земли', 'земля'], ['clay', 'в глине', 'глины', 'глина'], ['soft stone', 'в мягком камне', 'мягкого камня', 'мягкий камень'], ['hard rock', 'в твёрдой скале', 'твёрдой скалы', 'твёрдая скала']];
export const WALLS = SAID.map(([en, , ru]): [string, string] => ['wall of ' + en, 'стена из ' + ru]);
const CALLED: [string, string, string][] = [['a cellar', 'погреб', 'в погребе'], ['a room under the ground', 'комнату под землёй', 'в комнате под землёй'], ['a passage under the ground', 'ход под землёй', 'в подземном ходе'], ['a shaft for a well', 'колодец', 'в колодце'], ['a mine', 'шахту', 'в шахте'], ['a crypt', 'склеп', 'в склепе'], ['a hiding place', 'тайник', 'в тайнике'], ['a cell under the ground', 'темницу', 'в темнице'], ['a hall under the ground', 'зал под землёй', 'в зале под землёй']];
export const DUG = [
  ...SAID.flatMap(([en, where, of, what]) => [[`You are in a low room dug into ${en}, {n} square metres in all on this level.`, `Вы в низкой комнате, вырытой ${where}. Весь этот уровень: {n} кв. м.`], [`You are in a low passage dug into ${en}, {n} square metres in all on this level.`, `Вы в низком проходе, вырытом ${where}. Весь этот уровень: {n} кв. м.`], [`It is quite dark. Your hand finds a wall of ${en}.`, `Совсем темно. Рука нащупывает стену из ${of}.`], [`With bare hands nothing comes off this ${en}.`, `Голыми руками тут ничего не сделать: ${what}.`]]),
  ...CALLED.flatMap(([en, ru, where]) => [[`{p} began to dig ${en}`, `{p~начал} рыть ${ru}`], [`{p} dug a way down for ${en}`, `{p~прокопал} спуск. Что будет: ${ru}`], [`A roof came down in ${en}`, `Обвалился свод ${where}`], [`A roof came down in ${en} on {p}`, `Обвалился свод ${where}. Под завалом {p}`], [`The ground shook over ${en}`, `Дрогнула земля ${where}`], [`Iron ore was found in ${en}`, `Железная руда нашлась ${where}`], [`${en[0]!.toUpperCase() + en.slice(1)} is dug, {n} square metres on that level`, `Готово: вырыли ${ru}, {n} кв. м на этом уровне`]]),
].map(([en, ru]) => en + ' | ' + ru).join('\n') + `
The stone has a rusty tinge here. | Камень здесь с ржавым оттенком.
{p} was laid in a crypt by {q} | {p~похоронен} в склепе. Кто хоронил: {q}
{p} is laid in a niche in the wall. | {p}. Тело положили в нишу в стене.
The stone closes the niche. | Камень закрывает нишу.
{p} dug steps down to a second level | {p~прорыл} ступени на второй уровень
{p} broke through into something older | {p~пробился} во что-то древнее
{p} broke through into the open | {p~пробился} наружу
{p} dug {q} out alive | {p~откопал} {q.a} живым
{p} struck water {n} metres down | {p~дошёл} до воды на глубине {n} м
{p} stepped into a trap that {q} had set | {p~попал} в ловушку. Кто поставил: {q}
{p} has begun to dig a way into the ground. | {p~начал} рыть ход в землю.
{p} has dug a way down into the ground. | {p~прокопал} спуск под землю.
{p} has dug steps that go further down. | {p~прорыл} ступени ещё глубже.
{p} has struck water. | {p~дошёл} до воды.
{p} has broken through into something dark. | {p~пробился} во что-то тёмное.
{p} pulls {q} out from under the earth. | {p} вытаскивает из-под земли: {q}.
{p} has dug you free. | {p~откопал} вас.
You dig. It is a pit so far. | Вы копаете. Пока это просто яма.
You dig. The first steps are cut. | Вы копаете. Первые ступени готовы.
You dig. It goes down deeper than a man stands. | Вы копаете. Уже глубже человеческого роста.
The way down is open. At its foot there is room for two to stand. | Спуск готов. Внизу хватает места для двоих.
A block is out, and the way is that much longer. | Глыба вынута, и ход стал длиннее.
{n} blocks are out, and the way is that much longer. | Вынуто глыб: {n}. Ход стал длиннее.
You have dug for a while. Hardly a mark shows yet. | Вы копали какое-то время. Пока почти ничего не видно.
You have dug for a while. A quarter of the block is out. | Вы копали какое-то время. Вынута четверть глыбы.
You have dug for a while. Half of the block is out. | Вы копали какое-то время. Вынута половина глыбы.
You have dug for a while. Most of the block is out. | Вы копали какое-то время. Вынута почти вся глыба.
Without a fitting tool it goes very slowly. | Без подходящего инструмента дело идёт очень медленно.
Red ore comes out with the stone. | Вместе с камнем выходит красная руда.
A red band shows in the wall. | В стене видна красная полоса.
Water seeps out of the floor. | Из пола сочится вода.
The roof is wide here, and nothing holds it up in the middle. | Свод здесь широкий, и посередине его ничто не держит.
The wall gives way inward. Behind it is a dark space that nobody of yours has dug, and old air comes out of it. | Стена проваливается внутрь. За ней тёмное пространство, которое рыли не вы, и оттуда тянет старым воздухом.
The steps go down a little further. | Ступени ведут чуть глубже.
The steps are done. A new, low room opens at their foot. | Ступени готовы. Внизу открывается новая низкая комната.
There is no room here for steps. | Здесь нет места для ступеней.
You dig upward, and earth falls round your feet. The sky does not show yet. | Вы копаете вверх, земля сыплется под ноги. Неба пока не видно.
The last earth falls in, and you see the sky. | Осыпается последняя земля, и вы видите небо.
There is too much above you to dig up from here. | Над вами слишком много земли, отсюда наверх не пробиться.
You drive the wedge home, and the prop takes the weight. | Вы забиваете клин, и подпорка принимает вес.
The last stone goes in, and the arch carries. | Последний камень встаёт на место, и арка держит.
The roof is held here already. | Свод здесь уже держится.
There is no timber at hand. | Под рукой нет дерева.
There is no timber at hand for a door. | Под рукой нет дерева для двери.
There is no iron at hand for a lock. | Под рукой нет железа для замка.
There is no rope or cord at hand. | Под рукой нет ни верёвки, ни шнура.
A door needs rock close on both sides, and here the way is too wide. | Для двери нужны стены с обеих сторон, а здесь слишком широко.
The door hangs, and it shuts. | Дверь навешена и закрывается.
The door opens. | Дверь открывается.
It is locked. | Заперто.
It is set. Whoever does not know of it will step into it. | Готово. Кто не знает, тот наступит.
You take apart what sets it off. | Вы разбираете то, что приводит её в действие.
The floor is free of water. | Воды на полу больше нет.
The water stands over your ankles still. | Вода ещё выше щиколоток.
The water stands at your knees still. | Вода ещё по колено.
The water stands at your hips still. | Вода ещё по пояс.
You have nothing to bail with. | Вычерпывать нечем.
Water has gathered on the floor. | На полу собралась вода.
The water reaches your knees. | Вода вам по колено.
The water reaches your chest. | Вода вам по грудь.
Fine cracks run through the roof, and a little earth trickles down. | По своду бегут тонкие трещины, и понемногу сыплется земля.
The roof cracks with a dry sound, and pieces come down. | Свод сухо трещит, и сверху падают куски.
The roof groans and bends. It will not hold much longer. | Свод стонет и прогибается. Долго он не выдержит.
A rotten prop breaks in two. | Гнилая подпорка ломается пополам.
With a roar the roof comes down. | Свод с грохотом обрушивается.
There is a roar of falling earth, {w}. | Слышен грохот обвала: {w}.
The ground gives a dull thud under your feet, {w}. | Земля глухо вздрагивает под ногами: {w}.
You leap aside at the last moment. | Вы отскакиваете в последний миг.
You are buried. You cannot move, and there is little air. | Вас засыпало. Вы не можете шевельнуться, и воздуха мало.
You are buried to the chest and cannot move. | Вас засыпало по грудь, вы не можете двинуться.
You are free of the earth. | Вы выбрались из-под земли.
There are dull blows under the floor. | Под полом раздаются глухие удары.
A thin crack has opened across the floor. | Поперёк пола прошла тонкая трещина.
The crack in the floor is wider, and earth trickles away somewhere below. | Трещина в полу стала шире, и где-то внизу осыпается земля.
The floor sinks by a finger, and the ground below it groans. | Пол оседает на палец, и земля под ним стонет.
The flame turns blue, shrinks and goes out. | Пламя синеет, съёживается и гаснет.
You come up into the house. | Вы поднимаетесь в дом.
You climb out into the open. | Вы выбираетесь наружу.
It does not go down far enough yet to go in. | Спуск ещё недостаточно глубок, чтобы войти.
There is no wall within reach. | До стены не дотянуться.
Nobody can dig on at this spot. | В этом месте дальше не копать.
Roots and daylight come through here. The ground above is too thin. | Здесь пробиваются корни и свет. Земли сверху слишком мало.
What was to be dug here is done. It would have to be said what comes next. | Здесь всё вырыто. Нужно сказать, что копать дальше.
The land falls away too steeply here to dig under it. | Земля здесь слишком круто уходит вниз, под ней не вырыть.
It is too close to the wall. Stand a few steps away, or inside. | Слишком близко к стене. Отойдите на несколько шагов или войдите внутрь.
The ground is too wet here to dig down. | Земля здесь слишком сырая, чтобы копать вниз.
This floor is not yours to break up. | Этот пол не ваш, чтобы его ломать.
There is a stair down in this house already. | В этом доме уже есть лестница вниз.
It would stand on the stair down to the cellar. | Оно встало бы на лестницу в погреб.
There is no room for a stair in this floor. | В этом полу нет места для лестницы.
The shaft is {n} metres deep. It is dry at the bottom. | Глубина шахты {n} м. На дне сухо.
The shaft is {n} metres deep. The ground at the bottom is damp. | Глубина шахты {n} м. Земля на дне сырая.
Water wells up round your feet, cold and clear. The shaft is a well now. | Под ногами выступает вода, холодная и чистая. Теперь это колодец.
It does not go on here: the ground overhead is too thin. | Дальше здесь не вырыть: земли сверху слишком мало.`;
