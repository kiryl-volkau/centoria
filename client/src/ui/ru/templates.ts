// The sentences of the world, English on the left as the server writes them, Russian on the right. lines.ts reads them.
// Of several that fit, the one with the most words of its own is taken. Whoever did it is put first by itself: {p~взял} stands for {p} {p~взял}. A new sentence of the server needs a line here,
// otherwise the local model translates it, which takes a moment and cannot be relied on for names.
// p q r somebody, P several people, t u a thing, T several things, l a place, g a group, o an office, j i a trade, s a skill, d a grade,
// c a cause, v a part of the body, n m k a number, w where, h portions of food, e an edition, f an offer, b a name, D E B a game,
// a where something happened, G a point of the compass, L another sentence, x y X words of people, z as it stands. M is whoever remembers, Y whoever is spoken to.
export const LINES = `# What people do with their hands
{p} stepped onto {t} | {p~ступил} на {t.a}
You had read it before. It says what it said then. | Вы это уже читали. Там написано то же, что и тогда.
The chair at the computer is taken. {p} sits there. | Стул у компьютера занят, там сидит {p}.
{p} set foot on an unnamed shore | {p~ступил} на безымянный берег
{p} set foot on {l} | {p~ступил} на берег: {l}
{p} took {t} from {u} | {p~взял} {t.a} {u.from}
{p} took {t} | {p~взял} {t.a}
{p} put {t} down | {p~положил} {t.a}
{p} put {t} with {u} | {p~положил} {t.a} {u.to}
{p} put {t} back into {u} | {p~вернул} {t.a} {u.to}
{p} gave {t} to {q} | {p~передал} {t.a} {q.d}
{p} gave {q} a {d} gift of {t} | {p~передал} {q.d} {d} дар: {t}
{p} gave {q} the office of {o} in {g} | {p~дал} {q.d} должность: {o}. Община «{g}»
{p} gave in to {q} | {p~сдался} перед {q.i}
{p} gave birth to a child | {p~родил} ребёнка
{p} used a {d} gift of {t}, drawing warmth away | {p~применил} {d} дар ({t}) и {p~забрал} тепло
{p} used a {d} gift of {t} | {p~применил} {d} дар: {t}
{p} used a {d} gift of {t}. It went wrong | {p~применил} {d} дар: {t}. Вышло не так
{p} used a {d} gift of {t}, drawing warmth away. It went wrong | {p~применил} {d} дар ({t}) и {p~забрал} тепло. Вышло не так
{p} used a {d} gift of {t} on {q} | {p~применил} {d} дар ({t}): {q}
{p} used a {d} gift of {t} on {u} | {p~применил} {d} дар ({t}): {u}
{p} used a {d} gift of {t} on {q}. It went wrong | {p~применил} {d} дар ({t}): {q}. Вышло не так
{p} used a {d} gift of {t} on {u}. It went wrong | {p~применил} {d} дар ({t}): {u}. Вышло не так
{p} used a {d} gift of {t}, drawing warmth away from {q} | {p~применил} {d} дар ({t}) и {p~забрал} тепло: {q}
{p} used a {d} gift of {t}, drawing warmth away from {u} | {p~применил} {d} дар ({t}) и {p~забрал} тепло: {u}
{p} used a {d} gift of {t}, drawing warmth away from {q}. It went wrong | {p~применил} {d} дар ({t}) и {p~забрал} тепло: {q}. Вышло не так
{p} used a {d} gift of {t}, drawing warmth away from {u}. It went wrong | {p~применил} {d} дар ({t}) и {p~забрал} тепло: {u}. Вышло не так
A {d} gift of {t} broke loose around {p} | Рядом с {p.i} сам собой вырвался {d} дар: {t}
A {d} gift of {t} broke loose around {p}. It went wrong | Рядом с {p.i} сам собой вырвался {d} дар: {t}. Вышло не так
{p} found out about a {d} gift of {t} | {p~узнал} о своём даре ({d}): {t}
{p} found out at lessons about a {d} gift of {t} | На уроке {p} {p~узнал} о своём даре ({d}): {t}
{p} found out at prayer about a {d} gift of {t} | На молитве {p} {p~узнал} о своём даре ({d}): {t}
{p} found out at play about a {d} gift of {t} | В игре {p} {p~узнал} о своём даре ({d}): {t}
{p} found out over the cooking about a {d} gift of {t} | За готовкой {p} {p~узнал} о своём даре ({d}): {t}
{p} found out at a meal about a {d} gift of {t} | За едой {p} {p~узнал} о своём даре ({d}): {t}
{p} found out in the ring about a {d} gift of {t} | На площадке для боёв {p} {p~узнал} о своём даре ({d}): {t}
{p} found out at a grave about a {d} gift of {t} | У могилы {p} {p~узнал} о своём даре ({d}): {t}
{p} found out among people about a {d} gift of {t} | На людях {p} {p~узнал} о своём даре ({d}): {t}
{p} found out at the anvil about a {d} gift of {t} | У наковальни {p} {p~узнал} о своём даре ({d}): {t}
{p} found out at the loom about a {d} gift of {t} | За станком {p} {p~узнал} о своём даре ({d}): {t}
{p} found out by the water about a {d} gift of {t} | У воды {p} {p~узнал} о своём даре ({d}): {t}
{p} found out on the edge of sleep about a {d} gift of {t} | На грани сна {p} {p~узнал} о своём даре ({d}): {t}
It went wrong | Вышло не так
{p} marvelled at the gift of {q} | {p~подивился} дару {q.g}
{p} turned away from the gift of {q} | {p~отвернулся}, увидев дар {q.g}
{p} felt from afar that something had happened to {q} | {p~почувствовал} издалека, что с {q.i} что-то случилось
{p} used {t} on {u} | {p~поработал} {t.i}: {u}
{t} rang, struck by {u} | {t} зазвонил, удар: {u}
{p} rang {t} | {p~позвонил} в {t.a}
{p} silenced the fork in the clock | {p~заглушил} камертон в часах
{p} freed the fork in the clock | {p~освободил} камертон в часах
{p} wove {t} | {p~соткал} {t.a}
{p} turned the handle of the old instrument. It kept the pattern "{x}" | {p~повернул} ручку старого прибора. Он сохранил узор: {x}
{p} turned the handle of the old instrument. The sand returned to "{x}" | {p~повернул} ручку старого прибора. Песок снова лёг прежним узором: {x}
{p} moved the counterweight. The door opened | {p~сдвинул} противовес. Дверь открылась
{p} moved the counterweight. The door closed | {p~сдвинул} противовес. Дверь закрылась
{p} cranked the cylinder. It played: {x} | {p~покрутил} ручку валика. Он сыграл: {x}
{p} took hold of {q} | {p~схватил} {q.a}
{p} lifted the body of {q} | {p~поднял} тело {q.g}
{p} lifted {q} without touching them | {p~поднял} {q.a}, не прикасаясь
{p} lifted {t} without touching it | {p~поднял} {t.a}, не прикасаясь
{p} lifted {q} | {p~взял} {q.a} на руки
{p} tended {q} with {t} | {p~лечил} {q.a}: {t}
{p} tended {n} plants and watered them | {p~прополол} и {p~полил} {n} {n:растение|растения|растений}
{p} tended {n} plants | {p~прополол} {n} {n:растение|растения|растений}
{p} supported {q} | {p~поддержал} {q.a}
{p} felled a {t} | {p~срубил} {t.a}
{p} felled {t} | {p~срубил} {t.a}
{p} shaped {t} | {p~сделал} {t.a}
{p} joined {t} to {u} (lash) | {p~связал} {t.a} и {u.a} верёвкой
{p} joined {t} to {u} (pin) | {p~скрепил} {t.a} и {u.a} штифтами
{p} joined {t} to {u} (pivot) | {p~скрепил} {t.a} и {u.a} так, что они поворачиваются
{p} joined in the singing: {x} | {p~подхватил} песню: «{x}»
{p} joined in the singing | {p~подхватил} песню
{p} joined {g} | {p~вступил} в общину «{g}»
{p} loosened {t} | {p~открепил} {t.a}
{p} dug a hole | {p~выкопал} яму
{p} heaped up earth | {p~насыпал} земли
{p} lit {t} | {p~зажёг} {t.a}
{p} set fire to {t} | {p~поджёг} {t.a}
{p} ate {n} portion of {t} | {p~съел} порцию {t.g}
{p} ate {n} portions of {t} | {p~съел} {n} {n:порцию|порции|порций} {t.g}
{p} fed {q} | {p~накормил} {q.a}
{p} cooked {n} portions | {p~приготовил} {n} {n:порцию|порции|порций} еды
{p} gathered {t} | {p~собрал} {t.a}
{p} harvested {h} | {p~собрал} урожай: {h}
{p} sowed {n} handfuls of {t} | {p~посеял} {n} {n:горсть|горсти|горстей} семян: {t}
{p} added to {t} | {p~сделал} новую запись: {t}
{p} wrote {t} | {p~исписал} {t.a}
{p} read {t} ({e}) without understanding the language | {p~разглядывал} {t.a} ({e}), не зная языка
{p} read {t} ({e}) | {p~прочитал} {t.a} ({e})
{p} copied {t} | {p~переписал} {t.a}
{p} guessed that "{z}" means "{x}" | {p~предположил}, что «{z}» значит «{x}»
{p} offered {q} {f}[, by feeling] | {p~предложил} {q.d}: {f}[, по зову сердца]
{p} agreed to {q}'s offer: {f}[, by feeling] | {p~принял} предложение {q.g}: {f}[, по зову сердца]
{p} declined {q}'s offer: {f}[, by feeling] | {p~отклонил} предложение {q.g}: {f}[, по зову сердца]
{p} made up their mind: {x} | {p~принял} решение: {x}
{p} made a home in {l} | {p~обзавёлся} своим домом: {l}
{p} made a home on {l} | {p~обосновался} на новом месте: {l}
{p} made {l} their home | {p~поселился} {l.in}
{p} made a sign: nods | {p~кивнул}
{p} made a sign: nod | {p~кивнул}
{p} made a sign: point | {p~показал} рукой
{p} made a sign: points | {p~показал} рукой
{p} made a sign: pointing | {p~показал} рукой
{p} made a sign: wave | {p~помахал} рукой
{p} made a sign: waves | {p~помахал} рукой
{p} made a sign: waving | {p~помахал} рукой
{p} made a sign: smile | {p~улыбнулся}
{p} made a sign: smiles | {p~улыбнулся}
{p} made a sign: shake | {p~покачал} головой
{p} made a sign: shakes head | {p~покачал} головой
{p} made a sign: shake head | {p~покачал} головой
{p} made a sign: shrug | {p~пожал} плечами
{p} made a sign: shrugs | {p~пожал} плечами
{p} made a sign: bow | {p~поклонился}
{p} made a sign: bows | {p~поклонился}
{p} made a sign: {x} | {p~подал} знак: {x}
{p} made {t} vanish | {p~сделал} так, что исчезло: {t}
{p} made {t} {n} times out of nothing | {p~создал} из ничего {n} {n:штуку|штуки|штук}: {t}
{p} made {t} out of nothing | {p~создал} из ничего: {t}
{p} made {n} plants grow | По воле {p.g} выросли растения: {n}
{p} made {t} for {q} | {p~сделал} {t.a} для {q.g}
{p} made {t} | {p~сделал} {t.a}
{p} ended the household with {q} | {p~перестал} жить одним домом с {q.i}
{p} named the child {b} | {p~дал} ребёнку имя {b}
{p} calls this place "{x}" | {p~назвал} это место «{x}»
{p} taught {q} {s} | {p~учил} {q.a}: {s}
{p} showed {q} something of {s} | {p} {p~показал} {q.d}, как это делают: {s}
{p} learned {s} from {t} | {p~научился} по записи {t.a}: {s}
Every sign stands for one sound, and the sounds said one after another are the word. | Каждый знак значит один звук, а звуки, сказанные подряд, и есть слово.
Hang the warp straight on the loom, pass the weft over and under, and beat every row close. | Натяни основу на станке ровно, веди уток то сверху, то снизу и прибивай каждый ряд плотно.
Soak the flax twice and let it dry between, then the thread runs without breaking. | Вымочи лён дважды и дай ему просохнуть между разами, тогда нить не рвётся.
Keep the weft damp, and the cloth comes out close and lasts longer. | Держи уток влажным, и полотно выйдет плотным и прослужит дольше.
Cut the cloth to the shoulder first and fold every edge twice before you sew it. | Сначала раскрои ткань по плечу и каждый край подверни дважды, а уж потом шей.
Draw the thread over wax, and it slips through the cloth. | Протяни нить через воск, и она легко пойдёт сквозь ткань.
Knot every mesh over the same stick, two fingers wide, and pull each knot wet. | Вяжи каждую ячейку на одной и той же палочке в два пальца шириной и каждый узел затягивай мокрым.
Double the cord along the edge, for that is where a net tears. | По краю пусти верёвку вдвое, ведь там сеть и рвётся.
Press the air out of the clay, build the wall in rings, and let it dry in the shade before it sees the fire. | Выгони из глины воздух, выведи стенку кольцами и дай ей высохнуть в тени, прежде чем она увидит огонь.
Mix a handful of fine sand into the clay, and it does not crack in the heat. | Подмешай в глину горсть мелкого песка, и она не треснет в жару.
Set the pot on a round stone and turn it with the foot, then both hands are free. | Поставь горшок на круглый камень и верти его ногой, тогда обе руки свободны.
Cut the peg a little too large, dry it by the fire, and drive it into the hole while the board is still green. | Вырежи шип чуть толще, чем надо, высуши у огня и вбей в отверстие, пока доска ещё сырая.
Cut the end of the board wide like the tail of a dove, and it cannot be pulled out. | Вырежи конец доски широким, как ласточкин хвост, и её не вытащить.
Lay both boards on one another and mark them with one stroke, so nothing is measured twice. | Положи доски одну на другую и разметь их одной чертой, тогда ничего не надо мерить дважды.
Take wood that grew slowly, leave the outer ring whole on the back, and shave the belly until both ends bend alike. | Возьми дерево, которое росло медленно, наружное кольцо на спинке оставь целым и строгай с внутренней стороны, пока оба конца не станут гнуться одинаково.
Hang the stave in the smoke for a season before you shave it. | Прежде чем строгать, подержи заготовку в дыму целое время года.
Burn the holes with a hot needle, the first a hand from the end and each next one a thumb further. | Прожги отверстия раскалённой иглой: первое на ладонь от конца, каждое следующее на большой палец дальше.
Lay rusty earth and charcoal in turns, keep the fire closed and fed with wind until the lump glows white, and beat the dross out of it at once. | Клади ржавую землю и уголь слоями, держи огонь закрытым и гони в него воздух, пока ком не побелеет, и сразу выбей из него шлак.
Give the fire a second mouth on the other side, and it takes half the wind. | Сделай у горна второе устье с другой стороны, и ему хватит половины воздуха.
Roast the ore in an open fire first, and the iron comes out cleaner. | Сначала обожги руду на открытом огне, и железо выйдет чище.
Heat it bright red, never white, draw the edge out from the thick end, and cool it in one movement. | Нагревай докрасна, никогда не добела, оттягивай лезвие от толстого конца и охлаждай одним движением.
Pack the edge in charcoal dust and leave it glowing for half a night, and it stays sharp. | Обложи лезвие угольной пылью и оставь тлеть на полночи, и оно долго не затупится.
Let a second one strike with the great hammer while you hold and turn. | Пусть второй бьёт большим молотом, пока ты держишь и поворачиваешь.
Fold the bar and weld it seven times, and leave the back soft when you harden the edge. | Сложи полосу и провари её семь раз, а когда закаляешь лезвие, обух оставь мягким.
Paint the back with clay before you cool it, and it bends where it used to break. | Обмажь обух глиной, прежде чем охлаждать, и он согнётся там, где раньше ломался.
Leave air holes below and above the flame, never beside it, and bend the hood over the upper ones. | Оставь дырочки для воздуха под огоньком и над ним, но не сбоку, а над верхними загни колпак.
Rivet the hood and do not solder it, for the solder runs. | Колпак приклепай, а не припаивай: припой течёт.
Beat flax and rags to a pulp, lift it out of the water on a sieve, and press the sheets between cloths. | Разбей лён и тряпьё в кашицу, подними её из воды на сите и прессуй листы между тканью.
Brush the sheets with thin bone broth, and the ink does not run. | Смажь листы жидким костным отваром, и чернила не расплывутся.
Fold the sheets in fours, sew them through the fold onto two cords, and lace the cords into the boards. | Складывай листы вчетверо, прошивай по сгибу на два шнура и продёргивай шнуры в доски.
Knead flour and water until it lets go of the hands, keep a piece of the old dough back, and bake it on the hot stone. | Меси муку с водой, пока тесто не отстанет от рук, оставляй кусок старого теста и пеки на горячем камне.
Leave the dough standing overnight, and the same flour makes more bread. | Оставь тесто стоять на ночь, и из той же муки выйдет больше хлеба.
Warm the milk no hotter than your hand, add sour whey, cut what sets, and press it under a stone. | Грей молоко не горячее руки, добавь кислой сыворотки, разрежь, что загустело, и положи под камень.
Rub the rind with salt every other day. | Через день натирай корку солью.
Cut it as thin as a finger, hang it where smoke or wind goes through, and turn it before the evening damp. | Режь не толще пальца, вешай там, где тянет дым или ветер, и переворачивай до вечерней сырости.
Salt it for a night first, then less of it is lost. | Сначала подержи ночь в соли, тогда меньше пропадёт.
Boil the cloth before you bind the wound, crush the round grey leaf fresh, and change it morning and evening. | Прокипяти ткань, прежде чем перевязывать рану, свежим разотри круглый серый лист и меняй его утром и вечером.
Wash the wound with salt water that has boiled, before anything else. | Прежде всего промой рану солёной водой, которая вскипела.
How to {s}. | Как {s}.
How to {s} | Как {s}
I have it from {p}. | Меня этому {p~научил} {p}.
Nobody else here can do it now. | Кроме меня, здесь этого сейчас никто не умеет.
Year {n} in {l} | Год {n}, {l}
Year {n} in {l}. | Год {n}, {l}.
Born: {P}. | Родились: {P}.
{p} died of {c}. | {p~умер}. Причина: {c}.
{p} died. | {p~умер}.
No child was born. | Никто не родился.
Nobody died. | Никто не умер.
{p} learned {s} from {q}. | {q} {q~научил} {p.a}: {s}.
{p} learned {s}. | {p~освоил}: {s}.
{n} people live here. | Здесь {n:живёт|живут|живут} {n} {n:человек|человека|человек}.
One person lives here. | Здесь живёт один человек.
To {p} | Письмо: {p}
As {p} told it | Как {p~рассказал} {p}
What I saw | Увидено своими глазами
You can read and write. | Вы умеете читать и писать.
You cannot read or write. | Вы не умеете ни читать, ни писать.
You know how to {s}. | Вы умеете {s}.
You know how to {s}, and have it from {p}. | Вы умеете {s}, этому вас {p~научил} {p}.
You know how to {s}, and have it from a book. | Вы умеете {s}, это вы взяли из книги.
You know how to {s}, since you took one apart. | Вы умеете {s}: когда-то вы разобрали такую вещь.
You do it by {s}. | Вы делаете это так: {s}.
You do it by {s} and {s2}. | Вы делаете это так: {s}, {s2}.
You know of nobody else here who can. | Вы не знаете здесь никого другого, кто это умеет.
There is paper in your hand. | У вас в руке бумага.
You know of nobody else here who can {s}, and no page here says how. | Вы не знаете здесь никого другого, кто умеет {s}, и ни на одной странице здесь об этом не сказано.
Hardly anybody here can {s}, and no page here says how. | Здесь почти никто не умеет {s}, и ни на одной странице здесь об этом не сказано.
{p} shows you how it is done: {s}. | {p~показал} вам, как это делают: {s}.
You see signs in rows. You have never learned to read or write. | Вы видите знаки рядами. Читать и писать вы никогда не учились.
taking something apart | разбирает вещь
trying something out | пробует сделать
making paper | делает бумагу
baking | печёт
drying food | сушит еду
watch somebody skilled at their work and lend a hand | смотреть, как работает мастер, и помогать
take something apart to see how it was made | разобрать вещь и посмотреть, как она сделана
try to make something nobody here can make | попробовать сделать то, чего здесь никто не умеет
read up on how something is done | прочитать, как это делают
write down what should not be forgotten | записать то, что не должно забыться
copy out a text that is falling apart | переписать текст, который рассыпается
make paper from flax | сделать бумагу из льна
bake bread | испечь хлеб
dry and smoke food so that it keeps | насушить и накоптить еды впрок
{p} learned {s} by taking {t} apart | {p~разобрал} {t.a} и {p~понял}, как это делают: {s}
{p} found out {s} by trying | {p~дошёл} до этого своими руками: {s}
{p} found a better way of {s}: {s2} | {p~нашёл} способ получше ({s}): {s2}
{p} found a better way of {s}: {s2}, as others had | {p~нашёл} способ получше, как другие до этого ({s}): {s2}
With {p} died the last in {l} who knew {s} | Со смертью {p.g} больше никто не владеет ремеслом: {s}. Место: {l}
Nobody in {l} knows {s} any more | Больше никто не владеет ремеслом: {s}. Место: {l}
{t} fell to pieces | {t}: рассыпалось от старости
{t} fell to pieces, and there is no other copy | {t}: рассыпалось от старости, других списков нет
{p} founded {g} | {p~основал} общину «{g}»
{p} invited {q} into {g} | {p~пригласил} {q.a} в общину «{g}»
{p} left {g} | {p~покинул} общину «{g}»
{p} set aside {t} for {g} | {p~отложил} {t.a} для общины «{g}»
{p} released {t} for {g} | {p~снял} ограничение, {t}. Община «{g}»
{p} sealed {t} as an official edition. Older copies stay as they were | {p~скрепил} печатью {t.a}: теперь это утверждённый текст. Старые списки остались как были
{p} marked {t} as disputed | {p~пометил} {t.a} как спорный текст
{p} let a program make up to {n} cuts | {p~доверил} программе сделать резов: до {n}
{p} made {t} at the bench with the program {z} by {q}: 1 operation, {m} kg taken off | {p~сделал} на станке: {t}. Программа {z}, автор {q}, операций: 1, снято {m} кг
{p} made {t} at the bench with the program {z}: 1 operation, {m} kg taken off | {p~сделал} на станке: {t}. Программа {z}, операций: 1, снято {m} кг
{p} made {t} at the bench with a program: 1 operation, {m} kg taken off | {p~сделал} на станке по программе: {t}. Всего операций: 1, снято {m} кг
{p} made {t} at the bench with the program {z} by {q}: {n} operations, {m} kg taken off | {p~сделал} на станке: {t}. Программа {z}, автор {q}, операций: {n}, снято {m} кг
{p} made {t} at the bench with the program {z}: {n} operations, {m} kg taken off | {p~сделал} на станке: {t}. Программа {z}, операций: {n}, снято {m} кг
{p} made {t} at the bench with a program: {n} operations, {m} kg taken off | {p~сделал} на станке по программе: {t}. Всего операций: {n}, снято {m} кг
{p} let a program do up to {n} operations at the bench | {p~доверил} программе работу на станке, операций: до {n}
{p} gave {t} the name {S} | {p~дал} имя «{S}» своей работе: {t}
The bench stopped after {n} of {m} operations for {p}: {L} | Станок остановился, сделано операций: {n} из {m}. За компьютером: {p}. Причина: {L}
The bench stopped after {n} of {m} operations: {L}. | Станок остановился, сделано операций: {n} из {m}. Причина: {L}.
the piece was taken off | деталь сняли
the piece has changed | деталь изменилась
the bench was switched off | станок выключили
it was told to stop | ему велели остановиться
whoever ran the program left the desk | от компьютера ушли
the piece is fastened to something else | деталь к чему-то прикреплена
The bench stops. On it lies {t}. | Станок останавливается. На нём {t}.
The bench stops. On it lies {t}; {F}. | Станок останавливается. На нём {t}: {F}.
The bench has finished. On it lies {t}. | Станок закончил. На нём {t}.
The bench has finished. On it lies {t}; {F}. | Станок закончил. На нём {t}: {F}.
It does not go through the hole. | В отверстие это не проходит.
I had the bench work on a piece with the program {z}. It became {t}: {F}. | Станок обработал для меня деталь по программе {z}. Вышло: {t}. Вид: {F}.
I had the bench work on a piece with the program {z}. It became {t}. | Станок обработал для меня деталь по программе {z}. Вышло: {t}.
I had the bench work on a piece. It became {t}: {F}. | Станок обработал для меня деталь. Вышло: {t}. Вид: {F}.
I had the bench work on a piece. It became {t}. | Станок обработал для меня деталь. Вышло: {t}.
{p} wired {t} {z} to {u} {z1} | {p~соединил} проводом {t.a} и {u.a}
{p} sat down at the computer | {p~сел} за компьютер
{p} found {n} portion of shellfish by hand | {p~собрал} руками порцию моллюсков
{p} found {n} portions of shellfish by hand | {p~собрал} руками {n} {n:порцию|порции|порций} моллюсков
{p} caught {n} portion of fish | {p~поймал} рыбу на одну порцию
{p} caught {n} portions of fish | {p~наловил} рыбы на {n} {n:порцию|порции|порций}
{p} caught an arrow of {q} with a shield | {p~принял} на щит стрелу {q.g}
{p} sewed a garment for themselves | {p~сшил} себе одежду
{p} sewed a garment for {q} | {p~сшил} одежду для {q.g}
{p} bound {n} sheets into a book | {p~переплёл} {n} {n:лист|листа|листов} в книгу
{p} mended {n} things | {p~починил} вещей: {n}
{p} mended {t} | {p~починил} {t.a}
{p} began to raise {l} | {p~начал} строить {l.a}
{p} began to dig a grave for {q} | {p~начал} копать могилу для {q.g}
{p} finished {l} | {p~достроил} {l.a}
{p} set up a board on a post | {p~поставил} столб с табличкой
{p} built a hearth in {l} | {p~сложил} очаг {l.in}
{p} brought {l} to {n} of 100 | {p~продвинул} стройку: {l}, готово {n} из 100
{p} brought down {q} | {p~сразил} {q.a}
{p} pushed {q} | {p~толкнул} {q.a}
{p} pushed {t} | {p~толкнул} {t.a}
{p} brought home {q} | {p~привёл} в дом {q.a}
{p} lashed {n} pieces side by side | {p~связал} бок о бок {n} {n:бревно|бревна|брёвен}
{p} was buried by {q} | {p.a} {q~похоронил} {q}
{p} tidied the ground ({n} stored, {m} merged, {k} scraps, {n1} spoiled) | {p~навёл} порядок под открытым небом (убрано на место: {n}, сложено вместе: {m}, обрезков: {k}, испорченного: {n1})
{p} tidied {l} ({n} stored, {m} merged, {k} scraps, {n1} spoiled) | {p~навёл} порядок {l.in} (убрано на место: {n}, сложено вместе: {m}, обрезков: {k}, испорченного: {n1})
{p} cut {t} into {n} pieces by {u}. {m} kg became scrap | {p~разрезал} {t.a} на {n} {n:часть|части|частей}: {u}. В обрезки ушло {m} кг
A visitor looked at {t} | Гость посмотрел на {t.a}
{p} wrote {z} onto {t} | {p~записал} программу {z}: {t}
The visitor stepped into the world | Гость вошёл в мир
The visitor left | Гость ушёл

# Life, harm and death
{p} cried | {p~заплакал}
{p} collapsed | {p~упал} без сил
{p} was hurt: {v}, from {c} | {p~пострадал}: {v}. Причина: {c}
An expected child was lost with {p} | Вместе с {p.i} не стало и ребёнка, которого ждали
{p} died at {n}. Cause: {c} | {p~умер} в возрасте {n} {n:года|лет|лет}. Причина: {c}
{p} died of {c} | {p~умер}. Причина: {c}
{p} lost a caregiver | {p~лишился} того, кто о {p:нём|ней|них} заботился
{p} turned 18 and drew a {d} gift of {t} | {p.d} исполнилось 18, и {p:ему|ей|им} достался {d} дар: {t}
{p} came of age and drew a {d} gift of {t} | {p~вырос} и {p~получил} {d} дар: {t}
{p} is grown now | {p~вырос}: теперь {p:он взрослый|она взрослая|они взрослые}
{t} burned out | Пожар, всё сгорело: {t}
{t} was damaged by fire | Пожар, но постройка уцелела: {t}
{p} shouted that something was burning | {p~закричал}, что где-то горит
{p} came to {l} | {p} на новом месте: {l}
{p} came home to {l} | {p~вернулся} домой издалека: {l}
{p} came on foot to {l} | {p~добрался} пешком издалека: {l}
{p} told at home of {N} | {p~рассказал} дома, где {p~побывал}: {N}
{p} reached the age of {n} | {p.d} исполнилось {n} {n:год|года|лет}
{P} are expecting a child | {P} ждут ребёнка
The population ceiling stopped a birth from being scheduled | Предел населения не дал начаться новой жизни
Lightning struck a {t} | Молния попала в {t.a}
Lightning struck | Ударила молния
{t} burned | Огонь уничтожил: {t}
{p} killed {q} | {p~убил} {q.a}
{p} had {n} young | У {p.g} родились детёныши: {n}
{p} had {q} | У {p.g} {q~родился} {q}
The sea brought {t} back to {l} | Море вернуло {t.a} на берег: {l}
The sea kept the body of {p} | Море не вернуло тело {p.g}
Nobody buried {p}. Grass has grown over the place | {p.a} никто не похоронил. Место заросло травой
The board over the grave of {p} has rotted away | Дощечка над могилой {p.g} истлела
The mark over {p} has crumbled and the ground has closed | Знак над могилой {p.g} рассыпался, земля сомкнулась
An old grave has crumbled and the ground has closed | Старая могила осыпалась, земля сомкнулась
{n} boards and {m} graves that stood for a second burial were taken away. The record keeps every burial as it was written | Убраны лишние знаки повторных похорон: дощечек {n}, могил {m}. В записях всё осталось как было
{p} crossed the water home to {l} | {p~вернулся} по воде домой: {l}
{p} crossed the water to {l} | {p~переплыл} на другой берег: {l}
Two people bear one name. The others tell them apart: {P} | Одно имя носят двое. Их различают так: {P}
Three people bear one name. The others tell them apart: {P} | Одно имя носят трое. Их различают так: {P}
Four people bear one name. The others tell them apart: {P} | Одно имя носят четверо. Их различают так: {P}
Five people bear one name. The others tell them apart: {P} | Одно имя носят пятеро. Их различают так: {P}
Six people bear one name. The others tell them apart: {P} | Одно имя носят шестеро. Их различают так: {P}
{n} boards and {m} graves that stood for a second burial were taken away. The record keeps every burial as it was written | Убраны лишние дощечки и могилы от повторных похорон: {n} и {m}. Запись хранит все похороны, как они были записаны
Many people bear one name. The others tell them apart: {P} | Одно имя носят многие. Их различают так: {P}
{p} became known as a {j}, no longer as a {i} | {p.a} теперь знают по новому делу: {j}. Прежде: {i}
{p} became known as a {j} | {p.a} теперь знают по делу: {j}
{p} became {o} of {g} | {p~получил} должность: {o}. Община «{g}»

# Speech, play, song
{p} ({z}) whispered: {x} | {p~прошептал} (так, что ответило эхо): {x}
{p} ({z}) called out: {x} | {p~крикнул} (так, что ответило эхо): {x}
{p} ({z}) said: {x} | {p~сказал} (так, что ответило эхо): {x}
{p} whispered: {x} | {p~прошептал}: {x}
{p} called out: {x} | {p~крикнул}: {x}
{p} said: {x} | {p~сказал}: {x}
{P} began to chase one another | {P~начал} играть в догонялки
{P} began to play hide and seek | {P~начал} играть в прятки
{P} began to play with a ball | {P~начал} играть в мяч
{P} began to roll a hoop | {P~начал} катать обруч
{P} began to dance | {P~начал} танцевать
{P} began to play make-believe | {P~начал} играть понарошку
{P} began to splash about at the shore | {P~начал} плескаться у берега
{P} chased one another for {n} minutes | {P~играл} в догонялки {n} {n:минуту|минуты|минут}
{P} played hide and seek for {n} minutes | {P~играл} в прятки {n} {n:минуту|минуты|минут}
{P} played with the ball for {n} minutes | {P~играл} в мяч {n} {n:минуту|минуты|минут}
{P} rolled a hoop for {n} minutes | {P~катал} обруч {n} {n:минуту|минуты|минут}
{P} danced for {n} minutes | {P~танцевал} {n} {n:минуту|минуты|минут}
{P} played make-believe for {n} minutes | {P~играл} понарошку {n} {n:минуту|минуты|минут}
{P} splashed about at the shore for {n} minutes | {P~плескался} у берега {n} {n:минуту|минуты|минут}
{p} played the flute: {x} | {p~играл} на флейте: «{x}»
{p} played the flute | {p~играл} на флейте
{p} sang: {x} | {p~спел}: «{x}»
{p} sang | {p~пел}
{p} read aloud from {t} | {p~читал} вслух: {t}
{P} reads aloud from the Scripture. | {P} читает вслух из Писания.
{P} sings: "{x}" | {P} поёт: «{x}»
{P} says the words of a gift: "{x}" | {P} произносит слова дара: «{x}»
Out of the air comes again what was once said here: "{x}" | Из воздуха снова слышно то, что здесь когда-то сказали: «{x}»
{p} embraced {q} | {p~обнял} {q.a}

# Fights
{P} practised fighting | {P~упражнялся} в бою
{p} struck at {q} with bare hands and missed | {p~замахнулся} на {q.a} голыми руками и {p~промахнулся}
{p} struck at {q} with {t} and missed | {p~промахнулся}, целясь в {q.a}: {t}
{p} turned a blow of {q} with bare hands | {p~отбил} удар, который {q~нанёс} {q} голыми руками
{p} turned a blow of {q} with {t} | {p~отбил} удар {q.g}: {t}
{p} struck {q} with bare hands, holding back | {p~ударил} {q.a} голыми руками, вполсилы
{p} struck {q} with bare hands | {p~ударил} {q.a} голыми руками
{p} struck {q} with fists | {p~ударил} {q.a} кулаками
{p} struck {q} with claws | {p~ударил} {q.a} когтями
{p} struck {q} with tusks | {p~ударил} {q.a} клыками
{p} struck {q} with horns | {p~ударил} {q.a} рогами
{p} struck {q} with hooves | {p~ударил} {q.a} копытами
{p} struck {q} with {t}, holding back | {p~ударил} {q.a} вполсилы: {t}
{p} struck {q} with {t} | {p~ударил} {q.a}: {t}
{t} broke in a fight | В драке пришла в негодность вещь: {t}
{p} threatened {q} with a raised fist | {p~погрозил} {q.d} кулаком
{p} threatened {q} with {t} | {p~пригрозил} {q.d}: {t}
{p} shot at {q} and missed | {p~выстрелил} в {q.a} и {p~промахнулся}
{p} shot {q} | {p~попал} стрелой в {q.a}
{p} cried out for help for {q} | {p~позвал} на помощь для {q.g}
{p} cried out for help | {p~позвал} на помощь
{p} warned {q} off | {p~велел} {q.d} уходить
{p} barred the way of {q} | {p~преградил} путь {q.d}

# Powers of the visitor
{p} changed how they look | {p~изменил} свой облик
{p} can be seen again | {p.a} снова видно
{p} rose into the air | {p~поднялся} в воздух
{p} came down | {p~спустился} на землю
{p} began to give off light | {p~начал} светиться
{p} stopped giving off light | {p~перестал} светиться
{p} became {n} metres tall | {p~стал} ростом {n} м
{p} went unseen | {p~стал} {p:невидимым|невидимой|невидимыми}
{p} let go of {q} in the air | {p~отпустил} {q.a} в воздухе
{p} let go of {t} | {p~отпустил} {t.a}
{p} went through a wall | {p~прошёл} сквозь стену
{p} walked on the water | {p~прошёл} по воде
{p} held out a hand towards {q} | {p~протянул} руку к {q.d}
{p} was gone from where they stood | {p~исчез} с того места, где {p~стоял}
{p} stood elsewhere at once | {p~оказался} вдруг в другом месте
{p} pushed {q} without touching them | {p~оттолкнул} {q.a}, не прикасаясь
{p} pulled {q} without touching them | {p~притянул} {q.a}, не прикасаясь
{p} pushed {t} without touching it | {p~оттолкнул} {t.a}, не прикасаясь
{p} pulled {t} without touching it | {p~притянул} {t.a}, не прикасаясь
{p} healed {n} people | {p~исцелил} раненых: {n}
{p} woke {n} people | {p~разбудил} людей: {n}
{p} put {n} people to sleep | {p~усыпил} людей: {n}
{p} lit {n} lights | {p~зажёг} огней: {n}
{p} put out {n} lights | {p~погасил} огней: {n}
{p} changed the weather | {p~изменил} погоду

# Things that give way
A lashing gave way between {t} and {u} | Лопнула верёвка: {t} и {u} больше не связаны
A joint gave way between {t} and {u} | Не выдержало соединение: {t} и {u} больше не скреплены
A lashing gave way | Лопнула верёвка, которой были связаны части
A joint gave way | Не выдержало соединение

# Computers
{p} posted: {x} | {p~написал} на площади: {x}
{p} read a post by {q} | {p~прочитал} запись {q.g} на площади
{p} wrote to {P}: {x} | {p~написал} письмо {P.d}: «{x}»
{p} read a message from {q} | {p~прочитал} письмо от {q.g}
{p} saved revision {n} of "{x}" | {p~сохранил} правку {n} документа «{x}»
{p} read a document by {q} | {p~прочитал} документ, автор {q}
{p} created the repository {z} | {p~создал} папку кода {z}
{p} committed to {z}: {x} | {p~внёс} правку в {z}: {x}
{p} published {z} | {p~опубликовал} программу {z}
{z} is running | Программа {z} работает
{z} is stopped | Программа {z} остановлена
{z} is failed | Программа {z} не работает из-за сбоя
{p} opened {z} | {p~открыл} программу {z}
{p} saved something in {z} | {p~сохранил} данные в программе {z}
{p} used {z} | {p~воспользовался} программой {z}
A controller stopped: {x} | Плата управления остановилась: {x}
A computer operation was interrupted by a stop. Its result is unknown | Остановка прервала работу на компьютере. Чем она кончилась, неизвестно

# The Keeper's own entries
The Keeper let time run | Вы запустили время
Paused by the Keeper. | Вы поставили на паузу.
The Keeper set the limits and started a new allowance | Вы задали пределы и начали новый запас
Away mode was turned on | Режим отсутствия включён
Away mode was turned off | Режим отсутствия выключен
An internal fault stopped the world. It returned to the last recorded moment | Внутренний сбой остановил мир. Он вернулся к последнему записанному мгновению
An internal fault stopped the world. The last recorded moment is kept. See the log. | Внутренний сбой остановил мир. Последнее записанное мгновение сохранено. Подробности в журнале.
Nobody is left alive. | В живых никого не осталось.
The stop date was reached. | Наступила дата остановки.
The real-time deadline was reached. | Наступил срок остановки по обычным часам.
Paused because nobody was watching and away mode is off. | Пауза: никто не смотрел, а режим отсутствия выключен.
Less than 2 GB of disk space is free. | На диске свободно меньше 2 ГБ.
Running as fast as this computer allows. | Время идёт так быстро, как может этот компьютер.
Running. | Время идёт.
Running. No model is ready, so people live by habit alone. | Время идёт. Ни одна модель не готова, люди живут по привычке.
Waiting for a controller program. | Мир ждёт программу платы управления.
Waiting for a village computer. | Мир ждёт компьютер деревни.
The decision allowance for this run is used up. | Запас решений на этот запуск исчерпан.
The token allowance for this run is used up. | Запас токенов на этот запуск исчерпан.
The five-hour decision allowance is used up. | Запас решений на пять часов исчерпан.
The board "{x}" was founded with {n} people. The clock is paused. | Мир «{x}» основан, жителей: {n}. Часы стоят.

# What somebody remembers
I saw {p} for the first time. | Я впервые {M~увидел} {p.a}.
{p} said to me: "{x}" | {p} {p~сказал} мне: «{x}»
{p} said to {q}: "{x}" | {p} {p~сказал} {q.d}: «{x}»
{p} said: "{x}" | {p} {p~сказал}: «{x}»
a voice beside me, with nobody there, said to me: "{x}" | Голос рядом, хотя никого не было, сказал мне: «{x}»
a voice beside me, with nobody there, said: "{x}" | Голос рядом, хотя никого не было, сказал: «{x}»
I said to {p}: "{y}" | Я {M~сказал} {p.d}: «{y}»
{p} asked me: "{x}" | {p} {p~спросил} меня: «{x}»
I asked {p}: "{y}" | Я {M~спросил} {p.a}: «{y}»
{p} asked me "{x}" and I said: "{y}" | {p} {p~спросил} меня: «{x}» Я {M~ответил}: «{y}»
I asked {p} "{y}" and they said: "{x}" | Я {M~спросил} {p.a}: «{y}» Ответ: «{x}»
I wrote: "{y}" | Я {M~написал}: «{y}»
I read in {t}, part {n} of {m}: "{X}" | {t}, часть {n} из {m}. Я {M~прочитал} там: «{X}»
I read in {t}: "{X}" | {t}. Я {M~прочитал} там: «{X}»
I looked at {t}. I could not understand the writing: "{X}" | Я {M~посмотрел} на {t.a}. Понять написанное я не {M:смог|смогла}: «{X}»
I read on the computer, in its manual: "{X}" | Я {M~прочитал} на компьютере, в справке: «{X}»
I read on the computer, on the page {z}: "{X}" | Я {M~прочитал} на компьютере, на странице {z}: «{X}»
I looked at the page {z} on the computer. Nothing stood there yet. | Я {M~посмотрел} на компьютере страницу {z}. Там ещё ничего не было.
At the computer: {y} | За компьютером: {y}
{p} is laid in the earth. | {p.a} опускают в землю.
You has a newborn child. | У {Y.g} родился ребёнок.
{p} has a newborn child. | У {p.g} родился ребёнок.
You have given birth to a child. | У {Y.g} родился ребёнок.
{p} lifts {q} and carries them away. | {p} поднимает {q.a} на руки и уносит.
We {D} with {P}. It was a long and merry game. | {D} с {P.i}. Игра была долгой и весёлой.
We {D}. It was a long and merry game. | {D}. Игра была долгой и весёлой.
We {D} with {P}. | {D} с {P.i}.
We {D}. | {D}.
I {E} with {P}. It was a long and merry game. | {E} с {P.i}. Игра была долгой и весёлой.
I {E}. It was a long and merry game. | {E}. Игра была долгой и весёлой.
I {E} with {P}. | {E} с {P.i}.
I {E}. | {E}.
I declined an offer from {p}: {f}. | Я {M~отклонил} предложение {p.g}: {f}.
I agreed to an offer from {p}: {f}. | Я {M~принял} предложение {p.g}: {f}.
{p} declined my offer: {f}. | {p} {p~отклонил} моё предложение: {f}.
{p} agreed to my offer: {f}. | {p} {p~принял} моё предложение: {f}.
I came ashore on land I did not know. | Я {M~сошёл} на незнакомый берег.
I came home over the water. | Я {M~вернулся} домой по воде.
I crossed the water to {l} and was given a place to sleep. | Я {M~переплыл} на другой берег ({l}), и мне дали место для ночлега.
I crossed the water to {l}. | Я {M~переплыл} на другой берег: {l}.
I crossed the water to {l}, where hardly anybody lives. | Я {M~переплыл} на другой берег ({l}), там почти никто не живёт.
I crossed the water to {l}, where I saw no smoke and nobody came to meet me. | Я {M~переплыл} на другой берег ({l}). Дыма там не видно, и никто не вышел навстречу.
I like it here. I want to build a house on {l} and live in it. | Мне здесь нравится. Хочу построить здесь дом и жить в нём: {l}.
I looked round {l}. There is wood and there are berries. A spring gives fresh water. | Я {M~осмотрелся}: {l}. Здесь есть лес и ягоды. В роднике пресная вода.
I looked round {l}. There is wood and there are berries. I found no fresh water but the rain. | Я {M~осмотрелся}: {l}. Здесь есть лес и ягоды. Пресной воды, кроме дождя, нет.
I looked round {l}. There is wood. A spring gives fresh water. | Я {M~осмотрелся}: {l}. Здесь есть лес. В роднике пресная вода.
I looked round {l}. There is wood. I found no fresh water but the rain. | Я {M~осмотрелся}: {l}. Здесь есть лес. Пресной воды, кроме дождя, нет.
I looked round {l}. There is hardly a tree and there are berries. A spring gives fresh water. | Я {M~осмотрелся}: {l}. Деревьев почти нет, но есть ягоды. В роднике пресная вода.
I looked round {l}. There is hardly a tree and there are berries. I found no fresh water but the rain. | Я {M~осмотрелся}: {l}. Деревьев почти нет, но есть ягоды. Пресной воды, кроме дождя, нет.
I looked round {l}. There is hardly a tree. A spring gives fresh water. | Я {M~осмотрелся}: {l}. Деревьев почти нет. В роднике пресная вода.
I looked round {l}. There is hardly a tree. I found no fresh water but the rain. | Я {M~осмотрелся}: {l}. Деревьев почти нет. Пресной воды, кроме дождя, нет.
{p} came over the water and stays under our roof for some days. | {p} {p~приплыл} по воде и несколько дней поживёт под нашей крышей.
{p} came ashore from over the water. | {p} {p~приплыл} с другого берега.
I sang with {P}. | Я {M~пел} вместе с {P.i}.
I buried {p}. | Я {M~похоронил} {p.a}.
I made {l} my home. | Я {M~поселился} {l.in}.
I have a home of my own now, {l} that I live in. | Теперь у меня есть свой дом: {l}.
I was hurt in the torso by burns. | Мне сожгло кожу на груди.
I was hurt in the {v} by {c}. | Я {M~пострадал}: {v}. Причина: {c}.
I belong to {g} now. | Теперь я в общине «{g}».
I am {o} of {g} now. | Теперь у меня есть должность: {o}. Община «{g}».
I founded a group: {x}. | Я {M~основал} общину: «{x}».
People have begun to come to me when they need a {j}. | Люди стали приходить ко мне, когда им {j:нужен|нужна|нужны} {j}.
People have begun to come to me when they need an {j}. | Люди стали приходить ко мне, когда им {j:нужен|нужна|нужны} {j}.
{p} gave me {t}. | {p} {p~дал} мне {t.a}.
{p} made {t} for me. | {p} {p~сделал} для меня {t.a}.
{p} sewed clothes for me. | {p} {p~сшил} мне одежду.
{p} showed me {s}. | {p} {p~учил} меня: {s}.
{p} taught me {s}. | {p} {p~научил} меня: {s}.
I learned {s} out of {t}. | Я {M~научился} по записи {t.a}: {s}.
I took {t} apart and saw how it is done: {s}. | Я {M~разобрал} {t.a} и {M~увидел}, как это делают: {s}.
Nobody showed me. I tried until it held: {s}. | Никто не показывал. Я {M~пробовал}, пока не вышло: {s}.
I found a better way of {s}: {s2}. | Я {M~нашёл} способ получше ({s}): {s2}.
You know how it is done now: {s}. | Теперь понятно, как это делают: {s}.
It goes better like this: {s}. | Так выходит лучше: {s}.
{p} ended our household. | {p} больше не живёт со мной одним домом.
I ended my household with {p}. | Я больше не живу одним домом с {p.i}.
I held {p} one last time. | Я {M~обнял} {p.a} в последний раз.
{p} held me when things were hard. | {p} {p~обнял} меня, когда было тяжело.
{p} killed {q}. I saw it. | {p} {p~убил} {q.a}. Это было у меня на глазах.
On the day I turned eighteen a second gift came to me. {L} | В день, когда мне исполнилось восемнадцать, во мне проснулся второй дар. {L}
Something new settled in me. {L} | Во мне поселилось что-то новое. {L}
Something new settles in you today. {L} | Сегодня в {Y.a} поселилось что-то новое. {L}
Something new settles in you. {L} | В {Y.a} поселилось что-то новое. {L}
You can feel the air lean when you mean it to. | Воздух клонится, куда захочешь.
You can feel warmth gather or leave where you attend. | Тепло приходит и уходит туда, куда направишь внимание.
You can feel how things hold to one another, and hold them tighter. | Чувствуется, как вещи держатся друг за друга, и их можно скрепить сильнее.
Sounds stay with you, and can be given back. | Звуки остаются внутри, и их можно вернуть.
Others here bear my name too. People call me {p}, so that everybody knows who is meant. | Моё имя носят здесь и другие. Меня зовут так, чтобы было понятно, о ком речь: {p}.

# What somebody sees happen
{p} steps up onto {t}. | {p} встаёт на {t.a}.
{p} nods, looking at you. | {p} кивает, глядя на {Y.a}.
{p} nods. | {p} кивает.
{p} shakes their head, looking at you. | {p} качает головой, глядя на {Y.a}.
{p} shakes their head. | {p} качает головой.
{p} waves, looking at you. | {p} машет {Y.d} рукой.
{p} waves. | {p} машет рукой.
{p} points {w}, looking at you. | {p} смотрит на {Y.a} и показывает рукой: {w}.
{p} points {w}. | {p} показывает рукой: {w}.
{p} points, looking at you. | {p} смотрит на {Y.a} и показывает рукой.
{p} points. | {p} показывает рукой.
{p} makes a sign: {x}, looking at you. | {p} подаёт {Y.d} знак: {x}.
{p} makes a sign: {x}. | {p} подаёт знак: {x}.
{p} moves their hands as if showing something, looking at you. | {p} смотрит на {Y.a} и показывает что-то руками.
{p} moves their hands as if showing something. | {p} показывает что-то руками.
{p} takes hold of {q}. | {p} хватает {q.a}.
{p} takes new cloth off the loom. | {p} снимает со станка новую ткань.
{p} takes {t} from {u}. | {p} берёт {t.a} {u.from}.
{p} takes {t}. | {p} берёт {t.a}.
{p} puts down {t}. | {p} кладёт {t.a}.
{p} hands you {t}. | {p} протягивает {Y.d} {t.a}.
{p} hands {t} to {q}. | {p} передаёт {t.a} {q.d}.
{p} works on {t} with {u}. | {p} работает {u.i}: {t}.
{p} rings the bell. | {p} звонит в колокол.
The bell rings, and nobody has a hand on it. | Колокол звонит, а рукой его никто не трогает.
There is now {t}. | Теперь здесь {t}.
A bell sounds, {w}. | Слышен колокол, {w}.
{p} reaches into the clock. | {p} просовывает руку в часы.
{p} turns the handle of the old table. The sand trembles. | {p} поворачивает ручку старого стола. Песок дрожит.
{p} turns the handle. The sand in the tray flows and becomes {x}. | {p} поворачивает ручку. Песок в лотке течёт и ложится узором: {x}.
The sand flows by itself. What was {x} is {y} again. | Песок течёт сам. Было: {x}. Снова стало: {y}.
The hanging stone rises and a door grinds open. | Подвешенный камень поднимается, и дверь со скрежетом открывается.
The hanging stone sinks and a door grinds shut. | Подвешенный камень опускается, и дверь со скрежетом закрывается.
The cylinder gives out {x}. | Валик играет: {x}.
It gives out {x}. | Звучит: {x}.
{p} pushes you off your feet. | {p} сбивает {Y.a} с ног.
{p} pulls you off your feet. | {p} рывком валит {Y.a} на землю.
{p} pushes you. | {p} толкает {Y.a}.
{p} pulls you. | {p} тянет {Y.a} к себе.
{p} lifts {q}. | {p} берёт {q.a} на руки.
{p} tends you with {t}. | {p} лечит {Y.a}, в руках {t}.
{p} tends {q}. | {p} ухаживает за {q.i}.
{p} steadies you. | {p} поддерживает {Y.a}.
{p} supports {q}. | {p} поддерживает {q.a}.
{p} fells a tree. | {p} валит дерево.
{p} finishes shaping {t}. | {p} доделывает {t.a}.
{p} fastens {t} to {u}. | {p} скрепляет {t.a} и {u.a}.
{p} loosens {t}. | {p} открепляет {t.a}.
{p} is digging. | {p} копает.
{p} lights the fire. | {p} разводит огонь.
{p} sets fire to {t}. | {p} поджигает {t.a}.
{p} feeds you. | {p} кормит {Y.a}.
{p} feeds {q}. | {p} кормит {q.a}.
{p} has cooked a meal. | {p} приготовил{p:|а|и} еду.
{p} brings in part of the crop. | {p} убирает часть урожая.
{p} is sowing. | {p} сеет.
{p} writes something. | {p} что-то пишет.
{p} is reading {t}. | {p} читает: {t}.
{p} copies out {t}. | {p} переписывает {t.a}.
{p} offers you {f}. | {p} предлагает {Y.d}: {f}.
{p} agrees to your offer ({f}). {x} | {p} принимает ваше предложение ({f}). {x}
{p} agrees to your offer ({f}). | {p} принимает ваше предложение ({f}).
{p} declines your offer ({f}). {x} | {p} отклоняет ваше предложение ({f}). {x}
{p} declines your offer ({f}). | {p} отклоняет ваше предложение ({f}).
{p} settles into {l}. | {p} поселяется {l.in}.
{p} no longer wants to share a household with you. | {p} больше не хочет жить с вами одним домом.
{p} calls the child {b}. | {p} даёт ребёнку имя {b}.
{p} shows you how to do {s}. | {p} учит {Y.a}: {s}.
{p} shows {q} how something is done. | {p} показывает {q.d}, как это делается.
{p} invites you into a group called {g}. | {p} зовёт {Y.a} в общину «{g}».
{p} gives you an office in {g}. | {p} даёт {Y.d} должность в общине «{g}».
{p} presses a seal onto {t}. | {p} ставит печать на {t.a}.
{p} marks {t}. | {p} делает пометку: {t}.
{p} ties a ribbon around {t}. | {p} завязывает ленту: {t}.
{p} unties the ribbon from {t}. | {p} снимает ленту: {t}.
{p} is watering the beds. | {p} поливает грядки.
{p} is weeding the beds. | {p} полет грядки.
{p} lands a catch. | {p} вытаскивает улов.
{p} has made you something new to wear. | {p} {p~сшил} {Y.d} новую одежду.
{p} wears something new. | {p}: на {p:нём|ней|них} новая одежда.
{p} finishes binding a book. | {p} заканчивает переплетать книгу.
{p} has made {t} for you. | {p} {p~сделал} для {Y.a} {t.a}.
{p} has made {t}. | {p} {p~сделал} {t.a}.
{p} has finished making {t}. | {p} {p~доделал} {t.a}.
{p} has built a hearth. | {p} {p~сложил} очаг.
{p} is mending {l}. | {p} чинит {l.a}.
{p} makes {t} fast again. | {p} снова закрепляет {t.a}.
{p} mends {t}. | {p} чинит {t.a}.
{p} marks out the ground for {l}. | {p} размечает место: {l}.
{p} sets up a board on a post. | {p} ставит столб с табличкой.
{p} lashes {n} lengths of timber side by side. | {p} связывает бок о бок брёвна: {n}.
{p} begins to dig a grave. | {p} начинает копать могилу.
{p} is cleaning up. | {p} наводит порядок.
{l} stands finished. | Построено: {l}.
{l} stands. | Построено: {l}.
{l} is taking shape. | Стройка продвигается: {l}.
{l} is standing as a frame. | Уже стоит сруб: {l}.
{l} is getting its roof. | Уже кладут крышу: {l}.
{p} is crying. | {p} плачет.
{p} collapses. | {p} падает без сил.
{p} is hurt. | {p} {p:ранен|ранена|ранены}.
{p} is badly hurt. | {p} {p:тяжело ранен|тяжело ранена|тяжело ранены}.
{p} is badly hurt and screams. | {p} {p:тяжело ранен|тяжело ранена|тяжело ранены} и кричит.
Somebody screams in pain, {w}. | Кто-то кричит от боли, {w}.
{p} is no longer breathing. | {p} больше не дышит.
{p} lies still and does not get up. | {p} лежит неподвижно и не встаёт.
Lightning strikes close by. | Молния бьёт совсем рядом.
Thunder rolls. | Гремит гром.
Flames are all around you. | Вокруг {Y.a} огонь.
You wake to the smell of smoke. Something is burning, {w}. | Вас разбудил запах дыма. Что-то горит {w}.
Something is burning, {w}. | Что-то горит {w}.
The grey figure lays {t} back into {u}. | Серая фигура кладёт {t.a} обратно {u.to}.
The grey figure lowers its head and steps aside. | Серая фигура склоняет голову и отступает.
The grey figure lowers its spear towards you. It wants you gone. | Серая фигура опускает на {Y.a} копьё. Она хочет, чтобы вы ушли.
The grey figure lowers its spear towards {p}. It wants them gone. | Серая фигура опускает копьё, перед ней {p}. Она хочет, чтобы {p:он ушёл|она ушла|они ушли}.
The grey figure steps into your way. | Серая фигура преграждает вам путь.
The grey figure steps into {p}’s way. | Серая фигура преграждает путь {p.d}.
The air around the small pale creature is bitterly cold. | Воздух вокруг маленького бледного существа обжигает холодом.
There are young ones beside {p}. | Рядом с {p.i} детёныши.
There is a young one beside {p}. | Рядом с {p.i} детёныш.
A dog barks close by. | Рядом лает собака.
A dog barks, {w}. | Лает собака, {w}.
You see someone you have never seen before: {p}, {w}. | Вы видите того, кого раньше не видели: {p}, {w}.
{p} comes into view, {w}. | {p}: теперь {p:его|её|их} видно, {w}.
{p} is here again, coming towards you. | {p} снова здесь и идёт к {Y.d}.
{p}, whom you have seen before and whose name you do not know, comes towards you. | {p} идёт к {Y.d}. Вы уже виделись, но имени не знаете.
{p} whom you have never seen before comes towards you. | {p} идёт к {Y.d}. Раньше вы не виделись.
Children are laughing somewhere near. | Где-то рядом смеются дети.
Some people begin to {B}, {w}. | Несколько человек начинают {B}, {w}.
{p} begins to {B}, {w}. | {p} начинает {B}, {w}.
{p} catches you. Now it is your turn. | {p} ловит {Y.a}. Теперь ваша очередь.
You catch {p}. | Вы ловите {p.a}.
{p} has found you. | {p} {p~нашёл} {Y.a}.
{p} joins in the song. | {p} подхватывает песню.
{p} joins in. | {p} присоединяется.
{p} draws you into a game. | {p} втягивает {Y.a} в игру.
{p} plays a flute. | {p} играет на флейте.
{p} is singing. | {p} поёт.
A flute sounds, {w}. | Слышна флейта, {w}.
Somebody is singing, {w}. | Кто-то поёт, {w}.
{p} reaches out to embrace you and you draw back. | {p} хочет {Y.a} обнять, но вы отстраняетесь.
{p} holds you close. | {p} крепко обнимает {Y.a}.
{p} embraces {q}. | {p} обнимает {q.a}.
{p} falls and does not move. | {p} падает и не шевелится.
{p} strikes at you lightly, to practise. | {p} легко бьёт {Y.a}, чтобы поупражняться.
{p} and {q} are practising blows. Neither means harm. | {p} и {q} упражняются в бою. Зла никто не желает.
{p} strikes at {q} with bare hands and misses. | {p} замахивается на {q.a} голыми руками и промахивается.
{p} strikes at {q} with claws and misses. | {p} замахивается на {q.a} когтями и промахивается.
{p} strikes at {q} with fists and misses. | {p} замахивается на {q.a} кулаками и промахивается.
{p} strikes at {q} with tusks and misses. | {p} замахивается на {q.a} клыками и промахивается.
{p} strikes at {q} with horns and misses. | {p} замахивается на {q.a} рогами и промахивается.
{p} strikes at {q} with hooves and misses. | {p} замахивается на {q.a} копытами и промахивается.
{p} strikes at {q} with {t} and misses. | {p} замахивается на {q.a} и промахивается, в руках {t}.
You turn aside a blow from {p}. | Вы отбиваете удар {p.g}.
{p} turns aside a blow from {q}. | {p} отбивает удар {q.g}.
You hear blows. | Слышны удары.
{p} strikes {q} with bare hands. | {p} бьёт {q.a} голыми руками.
{p} strikes {q} with {t}. | {p} бьёт {q.a}, в руках {t}.
You hear a blow and a cry. | Слышны удар и крик.
{t} breaks in your hands. | {t}: сломалось у вас в руках.
{p} raises {t} against you. | {p} замахивается на {Y.a}, в руках {t}.
{p} raises a hand against you. | {p} поднимает на {Y.a} руку.
{p} threatens {q} with a raised fist. | {p} грозит {q.d} кулаком.
{p} threatens {q} with {t}. | {p} угрожает {q.d}, в руках {t}.
{p} draws a bow and aims at you. | {p} натягивает лук и целится в {Y.a}.
An arrow from {p} strikes your shield. | Стрела {p.g} попадает в ваш щит.
{p} catches an arrow with a shield. | {p} принимает стрелу на щит.
An arrow from {p} hits {q}. | Стрела {p.g} попадает в {q.a}.
An arrow hits {q}. | Стрела попадает в {q.a}.
An arrow flies past {q}. | Стрела пролетает мимо {q.g}.
{p} drops everything and gives in to {q}. | {p} бросает всё и сдаётся перед {q.i}.
{p} cries out for help. | {p} зовёт на помощь.
Somebody cries out for help, {w}. | Кто-то зовёт на помощь, {w}.
You have raised a hand against {p}. | Вы подняли руку на {p.a}.
{p} is attacking you. | {p} нападает на {Y.a}.
{p} threatens you. | {p} {Y.d} угрожает.
{p} is attacking {q} before your eyes. | {p} у вас на глазах нападает на {q.a}.
{p} stands with a hand held out towards you. | {p} стоит, протянув к {Y.d} руку.
{p} stands with a hand held out. {L} | {p} стоит с протянутой рукой. {L}
The air moves. | Воздух пришёл в движение.
{p} holds out a hand. {L} | {p} протягивает руку. {L}
{p} holds out a hand towards you. {L} | {p} протягивает к {Y.d} руку. {L}
{p} holds out a hand towards {q}. {L} | {p} протягивает руку к {q.d}. {L}
{p} holds out a hand towards {t}. {L} | {p} протягивает руку: {t}. {L}
{p} stands quite still with a hand held out, as if listening. | {p} неподвижно стоит с протянутой рукой, будто прислушивается.
Something stirs around {p}, though nobody has touched anything. {L} | Рядом с {p.i} что-то шевельнулось, хотя никто ничего не трогал. {L}
{p} sees it, stiffens and turns away. | {p} видит это, каменеет и отворачивается.
{p} stares, and comes a step closer. | {p} смотрит во все глаза и подходит на шаг ближе.
The air breaks loose and goes where it wants. | Воздух вырывается и летит, куда хочет.
The air breaks loose from you and goes where it wants. | Воздух вырывается и летит, куда хочет.
The air breaks loose from them and goes where it wants. | Воздух вырывается и летит, куда хочет.
The air breaks loose from me and goes where it wants. | Воздух вырвался и полетел, куда хотел.
It grows hot, far too hot. | Становится горячо, слишком горячо.
Something creaks as if it were about to split. | Что-то трещит, будто вот-вот лопнет.
The air throws somebody off their feet. | Воздух сбивает кого-то с ног.
The fire draws breath and burns bright. | Огонь вздыхает и ярко разгорается.
The air goes through it and takes the wet along. | Воздух проходит насквозь и уносит сырость.
What lies about there lifts and rolls away. | Всё, что там лежит, приподнимается и катится прочь.
A breath of air goes where you lean. | Лёгкое дуновение идёт туда, куда клонишься.
A breath of air goes where they lean. | Лёгкое дуновение идёт туда, куда клонится рука.
The air goes where you lean. | Воздух идёт туда, куда клонишься.
The air goes where they lean. | Воздух идёт туда, куда клонится рука.
The wind you call leans on the raft and carries it along. | Позванный ветер наваливается на плот и несёт его вперёд.
The wind they call leans on the raft and carries it along. | Позванный ветер наваливается на плот и несёт его вперёд.
The fire sinks as the warmth goes out of it. | Огонь оседает: тепло уходит из него.
It is as cold as a cellar now, and will keep. | Теперь холодное, как из погреба, и долго не испортится.
The stones glow without any wood. | Камни раскалились без единого полена.
It smokes and turns black at the edge. | Дымится и чернеет по краю.
It burns your own hand. | Обжигает собственную руку.
It burns their own hand. | Обжигает собственную руку.
It burns my own hand. | Обожгло собственную руку.
It comes too hot and burns your own hand. | Жар приходит слишком сильный и обжигает собственную руку.
It comes too hot and burns their own hand. | Жар приходит слишком сильный и обжигает собственную руку.
It comes too hot and burns my own hand. | Жар пришёл слишком сильный и обжёг собственную руку.
The cold runs back up your own arm. | Холод уходит обратно, вверх по собственной руке.
The cold runs back up their own arm. | Холод уходит обратно, вверх по собственной руке.
The cold runs back up my own arm. | Холод ушёл обратно, вверх по собственной руке.
The pain sinks away under the cold. | Боль уходит под холодом.
The swelling goes down under your hand. | Опухоль спадает под рукой.
The swelling goes down under their hand. | Опухоль спадает под рукой.
Warmth creeps back into your limbs. | Тепло возвращается в руки и ноги.
Warmth creeps back into their limbs. | Тепло возвращается в руки и ноги.
The shivering stops under your hand. | Дрожь стихает под рукой.
The shivering stops under their hand. | Дрожь стихает под рукой.
A coolness lies on the pain and eases it. | На боль ложится прохлада, и становится легче.
The edges of the wound are drawn together, and it hurts less. | Края раны стягиваются, и болит меньше.
The edges of the wound hold together under your hands. | Края раны держатся вместе под руками.
The edges of the wound hold together under their hands. | Края раны держатся вместе под руками.
It grips too hard, and they cry out. | Хватка слишком сильна, слышен вскрик.
You feel where it is parted, and how far. | Чувствуется, где разошлось и насколько.
You feel a crack in it that nobody can see yet. | Внутри чувствуется трещина, которой ещё никто не видит.
You feel where it has been used, and that it holds. | Чувствуется, где вещь стёрлась и что она держится.
The crack draws together under your fingers. | Трещина стягивается под пальцами.
The crack draws together under their fingers. | Трещина стягивается под пальцами.
It tightens too far, and a crack runs through it. | Стянулось слишком сильно, и пошла трещина.
It draws too tight, and something in the joint tears. | Стянулось слишком туго, и что-то в соединении рвётся.
It is one piece, and whole. | Это цельная вещь, и она не повреждена.
It slips away before you can tell who it is. | Ускользает раньше, чем поймёшь, кто это.
It slips away before I can tell who it is. | Ускользнуло раньше, чем стало понятно, кто это.
You feel {p}, close by. {L} | Чувствуется {p}, совсем рядом. {L}
You feel {p}, not far, to the {G}. {L} | Чувствуется {p}, недалеко, {G}. {L}
You feel {p}, some way off, to the {G}. {L} | Чувствуется {p}, поодаль, {G}. {L}
You feel {p}, very far away, to the {G}. {L} | Чувствуется {p}, очень далеко, {G}. {L}
Without seeing {p} I felt where they were, close by. {L} | Я не {M~видел} {p.a}, но {M~почувствовал}, где искать: совсем рядом. {L}
Without seeing {p} I felt where they were, not far, to the {G}. {L} | Я не {M~видел} {p.a}, но {M~почувствовал}, где искать: недалеко, {G}. {L}
Without seeing {p} I felt where they were, some way off, to the {G}. {L} | Я не {M~видел} {p.a}, но {M~почувствовал}, где искать: поодаль, {G}. {L}
Without seeing {p} I felt where they were, very far away, to the {G}. {L} | Я не {M~видел} {p.a}, но {M~почувствовал}, где искать: очень далеко, {G}. {L}
Far from {p} I felt it: something was badly wrong, close by. | Вдали от {p.g} я {M~почувствовал}: случилось что-то плохое, совсем рядом.
Far from {p} I felt it: something was badly wrong, not far, to the {G}. | Вдали от {p.g} я {M~почувствовал}: случилось что-то плохое, недалеко, {G}.
Far from {p} I felt it: something was badly wrong, some way off, to the {G}. | Вдали от {p.g} я {M~почувствовал}: случилось что-то плохое, поодаль, {G}.
Far from {p} I felt it: something was badly wrong, very far away, to the {G}. | Вдали от {p.g} я {M~почувствовал}: случилось что-то плохое, очень далеко, {G}.
Far from {p} I felt it: what tied us was gone, all at once. | Вдали от {p.g} я {M~почувствовал}: то, что нас связывало, вдруг исчезло.
I found out that there is something in me. {L} | Я {M~узнал}: во мне что-то есть. {L}
I found out at lessons that there is something in me. {L} | На уроке я {M~узнал}: во мне что-то есть. {L}
I found out at prayer that there is something in me. {L} | На молитве я {M~узнал}: во мне что-то есть. {L}
I found out at play that there is something in me. {L} | В игре я {M~узнал}: во мне что-то есть. {L}
I found out over the cooking that there is something in me. {L} | За готовкой я {M~узнал}: во мне что-то есть. {L}
I found out at a meal that there is something in me. {L} | За едой я {M~узнал}: во мне что-то есть. {L}
I found out in the ring that there is something in me. {L} | На площадке для боёв я {M~узнал}: во мне что-то есть. {L}
I found out at a grave that there is something in me. {L} | У могилы я {M~узнал}: во мне что-то есть. {L}
I found out among people that there is something in me. {L} | На людях я {M~узнал}: во мне что-то есть. {L}
I found out at the anvil that there is something in me. {L} | У наковальни я {M~узнал}: во мне что-то есть. {L}
I found out at the loom that there is something in me. {L} | За станком я {M~узнал}: во мне что-то есть. {L}
I found out by the water that there is something in me. {L} | У воды я {M~узнал}: во мне что-то есть. {L}
I found out on the edge of sleep that there is something in me. {L} | На грани сна я {M~узнал}: во мне что-то есть. {L}
Nobody else did it, it came from me. | Никто другой этого не делал, это вышло само из меня.
Nobody else did it. | Никто другой этого не делал.
It came from you. | Это вышло само изнутри.
It is steady. | Нить ровная.
It is slow and even. | Нить медленная и спокойная.
It sways, as over water. | Нить качается, как над водой.
It is thin and slack, as if something were wrong. | Нить тонкая и слабая, будто что-то не так.
Something between you and {p} is gone, all at once. | Что-то, что связывало {Y.a} и {p.a}, вдруг исчезло.
Something between you and {p} pulls tight and thin, close by. | Нить к {p.d} натянулась и истончилась, совсем рядом.
Something between you and {p} pulls tight and thin, not far, to the {G}. | Нить к {p.d} натянулась и истончилась, недалеко, {G}.
Something between you and {p} pulls tight and thin, some way off, to the {G}. | Нить к {p.d} натянулась и истончилась, поодаль, {G}.
Something between you and {p} pulls tight and thin, very far away, to the {G}. | Нить к {p.d} натянулась и истончилась, очень далеко, {G}.
You feel nobody whom you do not see anyway. | Чувствуются только те, кого и так видно.
There is nobody you are close enough to. | Нет никого достаточно близкого.
Something comes back that you never meant to let out. | Возвращается то, что нельзя было выпускать.
Something comes back that they never meant to let out. | Возвращается то, что нельзя было выпускать.
Something comes back that I never meant to let out. | Вернулось то, что нельзя было выпускать.
It is quiet here, and always was. | Здесь тихо, и всегда так было.
Thin, as if through a wall, {p} says: "{y}" | Тихо, словно сквозь стену, говорит {p}: «{y}»
Thin, as if through a wall, a voice you do not know says: "{y}" | Тихо, словно сквозь стену, говорит незнакомый голос: «{y}»
Thin, as if through a wall, a voice they do not know says: "{y}" | Тихо, словно сквозь стену, говорит незнакомый голос: «{y}»
Thin, as if through a wall, your own voice says: "{y}" | Тихо, словно сквозь стену, звучит собственный голос: «{y}»
Out of the quiet of this place I heard {p} again, from {z}: "{y}" | Из тишины этого места снова послышался голос ({p}): «{y}»
Out of the quiet of this place I heard a voice I did not know again, from {z}: "{y}" | Из тишины этого места послышался незнакомый голос: «{y}»
Out of the quiet of this place I heard my own voice again, from {z}: "{y}" | Из тишины этого места послышался мой собственный голос: «{y}»
I saw {p} standing quite still with a hand held out, as if listening to something. | {p} неподвижно стоит с протянутой рукой, будто прислушивается. Я это {M~видел}.
I saw {p} at it, and nobody had touched anything. {L} | Я {M~видел} {p.a} за этим, и никто ничего не трогал. {L}
For the first time I meant it, and it answered. {L} | Впервые это вышло нарочно. {L}
I tried {s} and it went wrong. {L} | Проба ({s}) вышла не так. {L}
I tried {s} and hurt myself. {L} | Проба ({s}) кончилась ожогом или ушибом. {L}
I hurt {p} with my gift. {L} | Мой дар причинил боль {p.d}. {L}
{p} laid a hand on me and it hurt less, without any herb. | {p} кладёт на меня руку, и болит меньше, без всякой травы.
Something in you is different today, and you cannot say what. | Сегодня внутри что-то иначе, и не сказать, что именно.
On the day I turned eighteen something in me was different, and I could not say what. | В день восемнадцатилетия внутри что-то стало иначе, и не сказать, что именно.
Something odd happens close to you, and you cannot say why. {L} | Рядом случается что-то странное, и непонятно отчего. {L}
{p} shows you what they can do, and you try, and nothing in you answers. | {p} показывает, что умеет. {Y} пробуете, но внутри ничего не отзывается.
They try, and nothing in them answers. | Проба была, но внутри ничего не отозвалось.
It grows cold. | Становится холодно.
It grows warm. | Становится тепло.
Something tightens with a low creak. | Что-то стягивается с тихим скрипом.
A sound gathers. | Нарастает звук.
A hard gust strikes you. | Вас бьёт сильный порыв ветра.
The flame shrinks and is gone. | Пламя съёживается и гаснет.
The wood takes light. | Дрова занялись.
The stones grow warm, but there is no wood to catch. | Камни нагрелись, но гореть здесь нечему.
The wick takes light. | Фитиль загорелся.
The clay hardens under your hands. | Глина твердеет под руками.
It is dry and warm to the touch. | На ощупь сухое и тёплое.
{p} sends for you, because of {q}. | {p} зовёт {Y.a}, дело касается {q.g}.
{p} speaks to you about what you did. You feel the weight of it. | {p} говорит с вами о том, что вы сделали. Вам тяжело это слышать.
{p} changes and is now {q}. | {p} меняется на глазах. Теперь это {q}.
{p} stands there, where nobody was to be seen. | {p} стоит там, где никого не было видно.
{p} rises from the ground and hangs in the air. | {p} отрывается от земли и висит в воздухе.
{p} comes down to the ground. | {p} опускается на землю.
Light comes from the body of {p}. | От тела {p.g} исходит свет.
{p} no longer gives off light. | {p} больше не светится.
{p} grows until they are {n} metres tall. | {p} растёт. Рост теперь {n} м.
{p} shrinks until they are {n} metres tall. | {p} уменьшается. Рост теперь {n} м.
{p} is there, and then is not to be seen any more. | {p} только что {p:был|была|были} здесь, и вот {p:его|её|их} не видно.
{q} falls from the arms of {p}. | {q} падает из рук {p.g}.
{p} falls. | {p} падает.
{p} comes through the solid wall. | {p} проходит сквозь глухую стену.
{p} walks on top of the water and does not sink. | {p} идёт по воде и не тонет.
{t} drops out of the air. | Из воздуха падает: {t}.
The {t} that stood there is gone from one moment to the next. {p} has a hand held out towards the place. | Только что здесь было, и вот нет: {t}. {p} стоит с протянутой туда рукой.
The {t} that stood there is gone from one moment to the next. | Только что здесь было, и вот нет: {t}.
{p} is gone from one moment to the next. | {p} исчезает в одно мгновение.
{t} is gone from one moment to the next. {p} has a hand held out towards the place. | Исчезло в одно мгновение: {t}. {p} стоит с протянутой туда рукой.
{t} is gone from one moment to the next. | Исчезло в одно мгновение: {t}.
{q} is lifted off the ground before {p}. No hand touches them. | {q}: ноги отрываются от земли, рядом {p}. Никто не касается.
{q} is lifted off the ground. No hand touches them. | {q}: ноги отрываются от земли. Никто не касается.
{t} rises off the ground and hangs in the air before {p}. No hand touches it. | {t} поднимается и висит в воздухе, рядом {p}. Никто не касается.
{t} rises off the ground and hangs in the air. No hand touches it. | {t} поднимается и висит в воздухе. Никто не касается.
{p} holds out a hand towards {q}. | {p} протягивает руку к {q.d}.
{p} is no longer where they stood. They stand {w} instead. | {p} уже не на прежнем месте, а {w}.
{p} stands there all at once. Nobody came walking. | {p} вдруг стоит здесь. Никто не подходил.
Where there was nothing, there is now {t}, and {n} more like it. {p} stands with a hand held out. | Там, где ничего не было, теперь {t}, и таких же ещё {n}. {p} стоит с протянутой рукой.
Where there was nothing, there is now {t}, and {n} more like it. | Там, где ничего не было, теперь {t}, и таких же ещё {n}.
Where there was nothing, there is now {t}. {p} stands with a hand held out. | Там, где ничего не было, теперь {t}. {p} стоит с протянутой рукой.
Where there was nothing, there is now {t}. | Там, где ничего не было, теперь {t}.
{q} is thrown back though nothing touched them. {p} has a hand held out towards them. | {q.a} отбрасывает назад, хотя никто не касался. {p} стоит с протянутой рукой.
{q} is thrown forward though nothing touched them. {p} has a hand held out towards them. | {q.a} бросает вперёд, хотя никто не касался. {p} стоит с протянутой рукой.
{q} is thrown back though nothing touched them. | {q.a} отбрасывает назад, хотя никто не касался.
{q} is thrown forward though nothing touched them. | {q.a} бросает вперёд, хотя никто не касался.
Something strikes you and throws you back. No hand touched you. | Что-то бьёт {Y.a} и отбрасывает назад. Никто {Y.a} не касался.
Something strikes you and throws you towards {p}. No hand touched you. | Что-то бьёт {Y.a} и бросает к {p.d}. Никто {Y.a} не касался.
{t} is flung away though nothing touched it. {p} has a hand held out towards it. | Отлетает прочь, хотя никто не касался: {t}. {p} стоит с протянутой рукой.
{t} is pulled along though nothing touched it. {p} has a hand held out towards it. | Скользит сама собой: {t}. {p} стоит с протянутой рукой.
{t} is flung away though nothing touched it. | Отлетает прочь, хотя никто не касался: {t}.
{t} is pulled along though nothing touched it. | Скользит само собой, хотя никто не касался: {t}.
What hurt you no longer hurts. The wounds have closed. | Больше ничего не болит. Раны закрылись.
The wounds of {P} close by themselves. {p} stands with both hands held out. | Раны {P.g} закрываются сами. {p} стоит, протянув обе руки.
The wounds of {P} close by themselves. | Раны {P.g} закрываются сами.
{p} holds out both hands. Those who slept open their eyes. | {p} протягивает обе руки. Те, кто спал, открывают глаза.
{P} sink to the ground and sleep. {p} stands with both hands held out. | {P} опускаются на землю и засыпают. {p} стоит, протянув обе руки.
{P} sink to the ground and sleep. | {P} опускаются на землю и засыпают.
{P} sinks to the ground and sleeps. {p} stands with both hands held out. | {P} опускается на землю и засыпает. {p} стоит, протянув обе руки.
{P} sinks to the ground and sleeps. | {P} опускается на землю и засыпает.
Cracks close and worn things are whole again. {p} stands with both hands held out. | Трещины закрываются, изношенное снова цело. {p} стоит, протянув обе руки.
Cracks close and worn things are whole again. | Трещины закрываются, изношенное снова цело.

# What a step brought, and why it did not
You have to go closer. It lies {w}. | Надо подойти ближе. Это {w}.
You are holding {T}. | У вас в руках: {T}.
You have {T}. | У вас есть: {T}.
You found {n} portions of shellfish. | Вы нашли моллюсков на {n} {n:порцию|порции|порций}.
You gathered {t}. | Вы собрали: {t}.
You harvested {h}, and kept seed. | Вы собрали урожай: {h}. Семена остались на посев.
You harvested {h}. | Вы собрали урожай: {h}.
You sowed {n} handfuls. | Вы посеяли {n} {n:горсть|горсти|горстей}.
You pry loose {n} portions of shellfish. | Вы отодрали от камней моллюсков на {n} {n:порцию|порции|порций}.
You pry loose a portion of shellfish. | Вы отодрали от камней моллюсков на одну порцию.
You land fish enough for {n} portions. | Вы вытащили рыбы на {n} {n:порцию|порции|порций}.
You land one good fish. | Вы вытащили хорошую рыбу.
The goat stands still for you. There are {n} portions of milk. | Коза стоит смирно. Молока на {n} {n:порцию|порции|порций}.
The goat gives a little milk. | Коза дала немного молока.
{n} sheets are now one book. | Листов: {n}. Теперь это одна книга.
{n} pieces come out hard and ringing. | Готово, обожжено вещей: {n}. Все твёрдые и звонкие.
It comes out hard and rings when you tap it. | Вещь обожжена: твёрдая и звенит, если постучать.
That was part {n} of {m}. It goes on. | Это была часть {n} из {m}. Дальше есть продолжение.
{n} metres | {n} м
{n} kilograms | {n} кг
It holds. {t} and {u} are one piece now, and one turns on the other. | Держится. {t} и {u} теперь одно целое, и одно вращается на другом.
It holds. {t} and {u} are one piece now. | Держится. {t} и {u} теперь одно целое.
{t}, and a good one. | {t}, и вещь вышла хорошая.
{t} stands before you, soft still. It wants a fire. | Перед вами {t}, глина ещё мягкая. Нужен огонь.
{t} is done. | Готово: {t}.
It is better than it was. There is more to do. | Стало лучше, чем было. Работа ещё осталась.
The fastening holds again. | Крепление снова держит.
It is as good as it ever was. | Теперь как новое.
It will serve again. | Ещё послужит.
It fits. You wear something new. | Сидит хорошо. На вас новая одежда.
It fits them well. | Одежда сидит хорошо.
You need a tool for that, such as {t}. | Для этого нужен инструмент: {t}.
You need {t}. | Нужно: {t}.
{p} lies {w}, beside the first cut of the grave. | {p} лежит {w}, рядом с начатой могилой.
The ground is marked out {w}. Now it needs hands and timber. | Место размечено {w}. Теперь нужны руки и брёвна.
Your child is born. The child has no name yet. | У вас родился ребёнок. Имени у него ещё нет.
You are too close kin. | Вы слишком близкая родня.
They left you with {t}. | Вам оставили: {t}.
It is not to be, for the two of you. | Вам двоим этого не дано.
A child is already on the way. | Ребёнок уже скоро будет.
It does not happen this time. | На этот раз не вышло.
Your joints are stiff with age. | С возрастом ноют суставы.
Your body will not let you ignore it any longer. | Тело больше не даёт этого не замечать.
Pain in your {v}. | Боль: {v}.
Terrible pain in your {v}. | Страшная боль: {v}.
It is far too heavy to move. | Слишком тяжело, с места не сдвинуть.
The water is too far away. | Вода слишком далеко.
That is beyond you yet. | Это вам пока не по силам.
That belongs out of doors. | Такому место под открытым небом.
There is nobody before you to aim at. | Перед вами не в кого целиться.
There is nothing to see on it. | Здесь не на что смотреть.
You know no such work. | Такого занятия вы не знаете.
There is nothing to do for that just now. | Сейчас для этого нет работы.
They are not your partner. | Вы не живёте с этим человеком одним домом.
There is no goat with milk close by. | Рядом нет козы с молоком.
You need something to catch the milk in. | Не во что доить.
You need more milk. | Нужно больше молока.
You have no grain here. | Здесь нет зерна.
You need a stone or a bowl to grind in. | Нужен камень или миска, чтобы молоть.
You have no flour or grain here. | Здесь нет ни муки, ни зерна.
You need a fire, or sun and dry air. | Нужен огонь или солнце и сухой воздух.
There is no raw clay ware here to fire. | Здесь нечего обжигать.
You need written sheets of your own, or a stack of empty ones. | Нужны свои исписанные листы или стопка чистых.
Rusty earth like that lies low, near the shore. | Такая ржавая земля лежит низко, у берега.
Clay lies low, near the shore. | Глина лежит низко, у берега.
The loose stones lie near the shore. | Камни лежат у берега.
The water is empty. This shore needs time. | Рыбы здесь нет. Берегу нужно время.
The wind drags the line about and nothing bites. | Ветер таскает леску, не клюёт.
The rocks have been picked bare for now. | На камнях пока всё собрано.
The plants stand strong. There will be more to bring in. | Растения крепкие. Урожай будет больше.
The soil is dark and loose again. | Земля снова тёмная и рыхлая.
The weeds are out, but the soil is dry. | Сорняков нет, но земля сухая.
The beds are clean. | Грядки чистые.
It is too hard to cut this way. | Для такого инструмента слишком твёрдо.
It cannot be cut into useful pieces. | На годные куски это не разрезать.
There is not enough material on one side of that line. | С одной стороны разреза слишком мало материала.
It will not hold still for a cut like that. | Для такого разреза вещь не держится на месте.
They do not touch. One has to be set against the other first. | Части не соприкасаются. Сначала приложите одну к другой.
It goes from under you and you fall. | Опора уходит из-под ног, и вы падаете.
The screen went dark before you could tell whether it had worked. | Экран погас раньше, чем стало ясно, получилось ли.
There is nothing to press. | Нажимать нечего.
You have to choose a field and words. | Нужно выбрать поле и написать слова.
There is no such key. | Такой клавиши нет.
There is nothing to enter. | Вводить нечего.
You have to name a file. | Нужно назвать файл.
You have to name a file and its contents. | Нужно назвать файл и его содержание.
You have to name it. | Нужно назвать программу.
There is water between here and there. | Между вами вода.
On the computer a letter for you has come in. | На компьютер вам пришло письмо.
The board refused the program and keeps the old one: {x} | Плата не приняла программу и оставила прежнюю: {x}
The board refused the program: {x} | Плата не приняла программу: {x}
The program is on the board. | Программа записана на плату.
The first has outgoing posts {z}; the second has incoming posts {z1}. | У первого прибора исходящие клеммы: {z}. У второго входящие: {z1}.

# Answers of the server
The request is too large. | Запрос слишком большой.
The request is not valid JSON. | Запрос испорчен.
The request is not valid. | Запрос неверный.
That was never said. | Такого никто не говорил.
There is no such record. | Такой записи нет.
That method is not used here. | Так сюда не обращаются.
That request did not come from this page. | Запрос пришёл не с этой страницы.
There is no such place. | Такого места нет.
There is no sound for this. | Звука для этого нет.
It cannot be put into that language now. | Сейчас это нельзя перевести.
That is not a recording. | Это не запись звука.
There is no such address. | Такого адреса нет.
The connection could not be started. | Не удалось начать подключение.
That model is not available. | Эта модель недоступна.
There is no such page. | Такой страницы нет.
There is no such file. | Такого файла нет.
The page has not been built yet. | Страница ещё не собрана.
This address is not served. | По этому адресу ничего нет.
the desk session has ended | работа за компьютером закончена
no part is fixed on the bench | на верстаке ничего не закреплено
the operator has not allowed a cut | хранитель не разрешил резать
the part has changed since it was read | деталь изменилась с тех пор, как её измерили
You wear {t}. | На вас {t}.
You opened the file {z}. | Вы открыли файл {z}.
I opened the file {z}. | Я {M~открыл} файл {z}.
You saved the file {z}. | Вы сохранили файл {z}.
I saved the file {z}. | Я {M~сохранил} файл {z}.
You opened {z}. | Вы открыли: {z}.
I opened {z}. | Я {M~открыл}: {z}.
You clicked {z}. | Вы нажали: {z}.
I clicked {z}. | Я {M~нажал}: {z}.
You wrote {x} into {z}. | Вы написали в поле {z}: {x}.
I wrote {x} into {z}. | Я {M~написал} в поле {z}: {x}.
You pressed {z}. | Вы нажали клавишу {z}.
I pressed {z}. | Я {M~нажал} клавишу {z}.
You entered {z}. | Вы ввели команду {z}.
I entered {z}. | Я {M~ввёл} команду {z}.
You published {z}. | Вы опубликовали: {z}.
I published {z}. | Я {M~опубликовал}: {z}.
You withdrew {z}. | Вы сняли с публикации: {z}.
I withdrew {z}. | Я {M~снял} с публикации: {z}.
You moved the page. | Вы прокрутили страницу.
I moved the page. | Я {M~прокрутил} страницу.
You took the program {z} for the board. | Вы взяли для платы программу {z}.
I took the program {z} for the board. | Я {M~взял} для платы программу {z}.
You looked at the screen. | Вы посмотрели на экран.
I looked at the screen. | Я {M~посмотрел} на экран.
The letter is sent. | Письмо отправлено.
It stands in the square now, where everybody can read it. | Теперь это на площади, прочитать могут все.
Everybody here can open it now. | Теперь это могут открыть все здешние.
Nothing is sent yet. | Пока ничего не отправлено.
Nothing is sent yet. Still empty: {z}. | Пока ничего не отправлено. Не заполнено: {z}.
It is kept in your files. Nobody else can open it until you publish it. | Это лежит в ваших файлах. Другие не откроют, пока вы не опубликуете.
On a board it does nothing until you put it there. | На плате это не заработает, пока вы не запишете.
You did this before and nothing new came of it. | Вы это уже делали, и ничего нового не вышло.
The next step is another one. | Нужен другой шаг.
You tried this and it did not work: {L} | Вы попробовали, но не вышло: {L}

# What is handed on quietly, and tales
{p} told {q} what {g} keeps: "{X}" | {p~рассказал} {q.d}, что хранит «{g}»: «{X}»
{p} told {q}, who does not belong, what {g} keeps: "{X}" | {p~рассказал} {q.d}, хотя {q:он|она|они} не из своих, что хранит «{g}»: «{X}»
{p} heard from {q} what {g} keeps: "{X}" | {p~узнал} от {q.g}, что хранит «{g}»: «{X}»
{p}, who does not belong, heard from {q} what {g} keeps: "{X}" | {p~узнал} от {q.g}, хотя {p:он|она|они} не из своих, что хранит «{g}»: «{X}»
{p} overheard {q} and {r}: "{X}" | {p~подслушал} разговор: {q} и {r}. «{X}»
{p} told {P}: "{X}" | {p~рассказал} {P.d}: «{X}»
{p} turned away from {g} | {p~отказался} быть в общине «{g}»
{p} noticed that two copies differ: {L} | {p~заметил}, что два списка расходятся. {L}
In {t} ({e}) stands: "{X}" In the {e1} it reads: "{X1}" | {t} ({e}). Там стоит: «{X}» Другой список ({e1}): «{X1}»
In {t} ({e}) stands: "{X}" In the {e1} it is missing. | {t} ({e}). Там стоит: «{X}» В другом списке ({e1}) этого нет.
In {t} ({e}) stands: "{X}" In the {e1} it reads: "{X1}" I have read both. | {t} ({e}). Там стоит: «{X}» Другой список ({e1}): «{X1}» Я {M~читал} оба.
In {t} ({e}) stands: "{X}" In the {e1} it is missing. I have read both. | {t} ({e}). Там стоит: «{X}» В другом списке ({e1}) этого нет. Я {M~читал} оба.
{p} read what {g} keeps in {t} | {p~прочитал} то, что хранит «{g}»: {t}
{p} found what {q} had written down: "{X}" | {p~нашёл} запись, которую {q~оставил} {q}: «{X}»
{p} wrote down what {g} keeps | {p~записал} то, что хранит «{g}»
{p} saw {T} on {l} | {p~увидел} на другом берегу ({l}): {T}
{p} saw something tall and dark standing far out on the water to the {G}, for the length of a flash of lightning | {p~увидел} при вспышке молнии далеко на воде {G} что-то высокое и тёмное
{p} saw a small light far out over the water to the {G} | {p~увидел} далеко над водой {G} маленький огонёк
You see something tall and dark standing far out on the water to the {G}, for the length of a flash of lightning. | На миг, пока сверкает молния, вы видите далеко на воде {G} что-то высокое и тёмное.
You see a small light far out over the water to the {G}. | Далеко над водой {G} вы видите маленький огонёк.
One night I saw something tall and dark standing far out on the water to the {G}, for the length of a flash of lightning. | Однажды ночью, пока сверкала молния, я {M~увидел} далеко на воде {G} что-то высокое и тёмное.
One night I saw a small light far out over the water to the {G}. | Однажды ночью я {M~увидел} далеко над водой {G} маленький огонёк.
{p} saw something tall and dark standing far out on the water to the {G}, for the length of a flash of lightning one night. | Однажды ночью {p} {p~увидел} при вспышке молнии далеко на воде {G} что-то высокое и тёмное.
{p} saw a small light far out over the water to the {G} one night. | Однажды ночью {p} {p~увидел} далеко над водой {G} маленький огонёк.
The sea left {t} on the shore of {l} | Море вынесло на берег ({l}): {t}
{p} found {t} on the shore | {p~нашёл} на берегу {t.a}
{p} went into {l} on the land in the {G} and saw {T} | {p~зашёл} внутрь на земле, что лежит {G} ({l}), и {p~увидел}: {T}
{p} went into {l} and saw {T} | {p~зашёл} внутрь ({l}) и {p~увидел}: {T}
{p} went into {l} on the land in the {G} and saw {T}. | {p~зашёл} внутрь на земле, что лежит {G} ({l}), и {p~увидел}: {T}.
{p} went over the water to the {G} and saw {T}. | {p~переплыл} море {G} и {p~увидел}: {T}.
On {l}, over the water to the {G}, I saw {T}. | За морем {G} ({l}) я {M~увидел}: {T}.
I went into {l}. There I saw {T}. | Я {M~зашёл} внутрь ({l}). Там я {M~увидел}: {T}.
I found {t} at the edge of the water. | Я {M~нашёл} у кромки воды {t.a}.
I found {t} at the edge of the water. On it is {S}. | Я {M~нашёл} у кромки воды {t.a}. На находке есть знак: {S}.
{p} found {t} at the edge of the water. | {p~нашёл} у кромки воды {t.a}.
{p} found {t} at the edge of the water. On it is {S}. | {p~нашёл} у кромки воды {t.a}. На находке есть знак: {S}.
I went after the cat, and there was {t}. | Я {M~пошёл} за кошкой, и там {t:нашёлся|нашлась|нашлись} {t}.
{p} went after a cat and came upon {t}. | {p~пошёл} за кошкой и {p~наткнулся} на {t.a}.
"{X}" {p} told me this {a}, out of everybody’s hearing. It is what {g} keeps. | «{X}» {p} {p~рассказал} мне это {a}, когда никто не слышал. Это хранит «{g}».
"{X}" {p} told me this {a}, out of everybody’s hearing. It is what {g} keeps. {L} | «{X}» {p} {p~рассказал} мне это {a}, когда никто не слышал. Это хранит «{g}». {L}
"{X}" {p} told me this {a}, out of everybody’s hearing. {g} keeps it, and I do not belong there. | «{X}» {p} {p~рассказал} мне это {a}, когда никто не слышал. Это хранит «{g}», а я не из их числа.
"{X}" I overheard {p} saying this quietly to {q} {a}. | «{X}» Я {M~подслушал}, как {p} тихо {p~говорил} это {q.d} {a}.
"{X}" {p} told it {a}. | «{X}» {p} {p~рассказал} это {a}.
"{X}" {p} whispered it {a}. | «{X}» {p} {p~прошептал} это {a}.
"{X}" {p} said it {a}. | «{X}» {p} {p~сказал} это {a}.
"{X}" {p} left this in writing. I found it {a}. | «{X}» {p} {p~оставил} это записанным. Я {M~нашёл} запись {a}.
"{X}" {p} told me this, out of everybody’s hearing. It is what {g} keeps. | «{X}» {p} {p~рассказал} мне это, когда никто не слышал. Это хранит «{g}».
"{X}" {p} told it when I was small. | «{X}» {p} {p~рассказывал} это, когда я {M:был маленьким|была маленькой}.
{X} It is what {g} keeps. | {X} Это хранит «{g}».
I told {p} what {g} keeps. | Я {M~рассказал} {p.d}, что хранит «{g}».
{p} tells you something meant for nobody else: "{X}" | {p} рассказывает вам то, что больше никому не предназначено: «{X}»
I told {p} that I will not belong to {g}. What I heard I still know. | Я {M~сказал} {p.d}, что не буду в общине «{g}». Но что я {M~услышал}, то помню.
{p} asked me whether I can keep something to myself, and took me into {g}. | {p} {p~спросил}, умею ли я хранить тайны, и {p~принял} меня в общину «{g}».
Nobody is left of {g}. What they kept, I keep now. | Из общины «{g}» никого не осталось. Что хранили они, теперь храню я.
I took {p} into {g}. | Я {M~принял} {p.a} в общину «{g}».
You and {p} are alone. You both belong to {g}. You have never told them: "{X}" | Вы с {p.i} одни. Вы оба из общины «{g}». Вы никогда не рассказывали: «{X}»
You and {p} are alone. You have never told them: "{X}" | Вы с {p.i} одни. Вы никогда не рассказывали: «{X}»
{n} people near you have never heard this one: "{X}" | Рядом есть те, кто этого ни разу не слышал ({n}): «{X}»
{p} near you has never heard this one: "{X}" | {p} рядом с вами и ни разу этого не {p~слышал}: «{X}»
It brought back the words: "{X}" | Вспомнились слова: «{X}»
{L} It brought back the words: "{X}" | {L} Вспомнились слова: «{X}»
{t} {a} is kept locked. In it lie {T}. | {t}, {a}. Заперто на замок. Внутри: {T}.
{t} {a} is kept locked. In it lies {T}. | {t}, {a}. Заперто на замок. Внутри: {T}.
Nobody knows where the key is. | Где ключ, никто не знает.
{t} {a} is kept locked. | {t}, {a}. Заперто на замок.
{t} {a} is kept locked. {L} | {t}, {a}. Заперто на замок. {L}
In it lie {T}. | Внутри: {T}.
In it lies {T}. | Внутри: {T}.
In it lie {T}. {L} | Внутри: {T}. {L}
On {t} stands: ‘{X}’, and what is read aloud today does not say that. | {t}. Там стоит: «{X}», а в том, что читают вслух теперь, этого нет.
On {t} stands: ‘{X}’, and what is read aloud today does not say that. {L} | {t}. Там стоит: «{X}», а в том, что читают вслух теперь, этого нет. {L}
It stays shut because it is written: ‘{X}’ | Это остаётся под замком, потому что написано: «{X}»
{p} unlocked {t} | {p~отпер} {t.a}
{p} locked {t} | {p~запер} {t.a}
I have the key. | Ключ у меня.
The key lies {a}. | Ключ лежит {a}.
The key is with {p}. | Ключ хранит {p}.
The key lies in {t} {a}. | Ключ лежит там, где {t}, {a}.
It stays shut because it is written: ‘{X}’ | Это не открывают, потому что написано: «{X}»

# States, as they stand behind the name of a thing
used up | израсходовано
put together with the rest | сложено к остальному
added to a pile | добавлено в общую кучу
added to a quiver | убрано в колчан
bound into a book | вошло в книгу
swept up | выметено
rotted away | сгнило
burned | сгорело
spoiled | испортилось
taken away | унесено
eaten | съедено
carried | в руках
at sea | в море
in the sea | в море
something | что-то
something seen | что-то замеченное
something lost | что-то потерянное
an echo | эхо
on the shore | на берегу
outdoors | под открытым небом
out in the open | под открытым небом
unnamed coast | безымянный берег
an unnamed shore | безымянный берег
the other shore | другой берег
your home | ваш дом
the far land in the {G} | далёкая земля {G}
the land in the {G} | земля {G}
land | земля
an old grave | старая могила
a small board at a grave | дощечка у могилы
the grave of {p} | могила {p.g}
inside {l} | внутри: {l}
in {t} | {t.at}
on {t} | {t.at}
held by {p} | держит {p}
in the hands of {p} | в руках у {p.g}
you | вы
someone | кто-то
Someone | Кто-то
nobody | никто
a hut of {l} | хижина ({l})

# What somebody is doing
trying something with bare hands | пробует что-то голыми руками
turning parts over in their hands | вертит в руках детали
sleeping out of reach of the fire | спит подальше от огня
putting out a fire | тушит пожар
running with water | бежит с водой
running for water | бежит за водой
showing the priest what is in them | показывает священнику, что в нём открылось
looking at their own hands | рассматривает свои руки
crossing the water | плывёт через море
crossing the water to {l} | плывёт на другой берег: {l}
getting ready to go | собирается в дорогу
waiting at the water | ждёт у воды
waiting for somebody | кого-то ждёт
holding on | держится
in a fight | дерётся
giving in | сдаётся
gave in | сдаётся
getting their breath back | переводит дух
standing over a quarrel | следит, чтобы ссора не вернулась
facing somebody down | не уступает взглядом
keeping their distance | держится поодаль
looking back, out of breath | оглядывается, тяжело дыша
looking back, frightened | испуганно оглядывается
starting back | отшатывается
watching a quarrel | смотрит на ссору
empty hands raised, giving in | поднимает пустые руки и сдаётся
striking at somebody | замахивается на кого-то
aiming a bow | целится из лука
standing guard, ready | стоит наготове
badly wounded | тяжело ранен
being carried through the air | летит по воздуху на чужих руках
hanging in the air, off the ground | висит в воздухе
standing on the water | стоит на воде
visiting a grave | стоит у могилы
sitting over an empty bowl | сидит над пустой миской
warming up by the fire | греется у огня
getting warm | греется
keeping out of the cold | прячется от холода
keeping away from the fire | держится подальше от огня
sitting quietly | тихо сидит
sitting for a while | присел отдохнуть
sitting with the others | сидит с остальными
standing about | стоит без дела
preparing food | готовит еду
feeding the animals | кормит животных
feeding a child | кормит ребёнка
listening to the lesson | слушает урок
minding the child | присматривает за ребёнком
holding a child | держит ребёнка
watching over a sleeping child | сторожит детский сон
playing with a small child | играет с малышом
raising a house | строит дом
laying a hearth | складывает очаг
furnishing the house | обставляет дом
lashing a raft | вяжет плот
looking round | осматривается
looking around | осматривается
looking out over the sea | смотрит на море
looking along the shore | смотрит вдоль берега
looking into old walls | осматривает старые стены
getting to know somebody | знакомится
learning a trade | учится ремеслу
standing by the dead | стоит над умершим
ringing the hour | звонит час
lighting the lanterns | зажигает фонари
arming themselves | берёт оружие
free arms | свободные руки
waiting for a sparring partner | ждёт напарника для тренировки
answering a call | идёт на зов
reading aloud | читает вслух
speaking earnestly with somebody | серьёзно с кем-то говорит
speaking in private | говорит с глазу на глаз
speaking quietly with somebody | тихо с кем-то говорит
writing it down | записывает
opening what is locked | отпирает запертое
walking the tide line | идёт по кромке прибоя
following the cat | идёт за кошкой
lying awake | лежит без сна
waiting for the rain to ease | ждёт, пока утихнет дождь
staying close to their own people | держится рядом со своими
!{L} | {L}
{L}, for about another hour | {L}, ещё примерно час
{L}, for a while yet | {L}, ещё какое-то время
reaches for you | тянется к вам
moves to push you | собирается вас толкнуть
moves to pull you | собирается потянуть вас к себе
moves to lift you | собирается поднять вас
moves towards you with {t} | идёт к вам, в руках {t}
looks up | поднимает взгляд
hold back | вполсилы
lying still, not breathing | лежит неподвижно и не дышит
lying collapsed | лежит без сил
pale and unsteady | на ногах держится нетвёрдо, лицо бледное
worn out | едва держится от усталости
giving off light | светится
as tall as a house | ростом с дом
taller than a doorway | выше дверного проёма
no taller than a small child | ростом с малыша
guarding their {v} | бережёт больное место: {v}
with {t} on their back | за спиной {t}
hangs in the air an arm’s length up, held by nothing | висит в воздухе на высоте вытянутой руки, ни на чём не держится
hangs in the air a man’s height up, held by nothing | висит в воздухе на высоте человеческого роста, ни на чём не держится
hangs in the air {n} metres up, held by nothing | висит в воздухе на высоте {n} м, ни на чём не держится
stands on the water as if it were ground | стоит на воде, как на земле
gives off light | светится
is far taller than any person | намного выше любого человека

# How people stand to each other
a neighbour you get on well with | хорошие соседи
you like them | симпатия
you like each other | взаимная симпатия
you cannot stand them | неприязнь
there is bad blood between you | вражда
you are wary of them | настороженность
very dear to you | очень близкий человек
dear to you | близкий человек
came over the water, a stranger | чужой человек, приплывший по воде
they left you | уход из общей жизни
They struck you | удар
They burned you | ожог
They froze you | холод
They hurt you | боль
They burned {p} | ожог, жертва: {p}
They froze {p} | холод, жертва: {p}
They threatened you | угроза
They killed {p} | убийство: {p}
They struck {p} | удар, жертва: {p}
They hurt the {t} you are fond of | удар по любимому животному: {t}
you had words with {p} | ссора с {p.i}
you had a good talk with {p} | хороший разговор с {p.i}
your parent | родитель
your child | ребёнок
shares your household | один дом на двоих
looks after you | заботится о вас
in your care | под вашей опекой
you shared a household | раньше был общий дом
came to you when the child was born | был рядом при рождении ребёнка

# Quarrels and other things
{p} shot {q} and missed | {p~выстрелил} в {q.a} и {p~промахнулся}
{p} shot at {q} | {p~выстрелил} в {q.a}
{p} and {q} are expecting a child | {p} и {q} ждут ребёнка
{t} had {n} young | {t}: родились детёныши, {n}
{p} joined {g}, asked by {q} | {p~вступил} в общину «{g}», {q:позвал|позвала|позвали} {q}
{p} joined {g} after everybody in it had died | {p~вступил} в общину «{g}», когда никого из неё не осталось в живых
The sea brought {p} back to {l} | Море вернуло {p.a} на берег: {l}
Plants shoot up and ripen while one looks: {T}. | Всходы поднимаются и зреют на глазах: {T}.
Lights and fires catch by themselves. | Огни и очаги загораются сами.
Lights and fires go out all at once. | Все огни и очаги гаснут разом.
{p} stands with both hands held out. | {p} стоит, протянув обе руки.
{p} raises both hands to the sky. {L} | {p} поднимает обе руки к небу. {L}
{n} of these are there. | Готово, здесь их {n}.
In your {n} years here | За ваши {n} {n:год|года|лет} здесь
You belong to {g} and serve as {o}. | У вас есть должность: {o}. Община «{g}».
You belong to {g}. | Вы в общине «{g}».
the ground is wet | земля мокрая
snow lies on the ground | на земле лежит снег

# Rooms of the island network and the state of the world
mail, square and library | почта, площадь и библиотека
published programs | опубликованные программы
controller programs | программы для плат
{l} mail, square and library | Почта, площадь и библиотека: {l}
{l} code | Код: {l}
{l} published programs | Опубликованные программы: {l}
{l} controller programs | Программы для плат: {l}
{l} computer | Компьютер: {l}
The service does not answer. | Служба не отвечает.
The service took too long. | Служба отвечала слишком долго.
The operation failed. | Действие не удалось.
The operator has not approved this model and effort. | Хранитель не разрешил эту модель с такой настройкой.
No possible action was offered. | Ни одного возможного действия не предложено.
No usable step was given. | Годного шага не предложено.
No usable memory was given. | Годного воспоминания не вышло.
The voice did not answer | Голос не ответил
No sound was produced | Звука не вышло
No voice is installed | Голос не установлен
No local voice is available on this system. Subtitles still work. | На этой машине нет местного голоса. Субтитры работают.
Listening uses the configured local command. | Речь распознаёт заданная местная команда.
No spoken language is understood yet. | Устная речь пока не распознаётся.
The live voice has no key. | Для живого голоса нет ключа.
Local voices are used. | Говорят местные голоса.
"pnpm voice" sets it up. | Настроить: «pnpm voice».
The file with the key of the live voice is unreadable. | Файл с ключом живого голоса не читается.
Run "pnpm voice" again. | Запустите «pnpm voice» ещё раз.
The voice service refused the key. | Служба голоса не приняла ключ.
Run "pnpm voice" with another one. | Запустите «pnpm voice» с другим ключом.
The count of used minutes is unreadable. | Счётчик минут не читается.
Run "pnpm voice" to allow minutes again. | Чтобы снова разрешить минуты, запустите «pnpm voice».
The minutes of the live voice are used up. | Минуты живого голоса закончились.
"pnpm voice" allows more. | Добавить: «pnpm voice».
The live voice cannot be reached just now. | Живой голос сейчас недоступен.
The OpenAI account of the key has no credit left. | На счёте OpenAI, которому принадлежит ключ, кончились деньги.
Add some there. | Пополните его.
Local voices are used meanwhile. | Пока говорят местные голоса.
The live voice is ready. | Живой голос готов.
Sign-in could not be completed. | Войти не удалось.
Nothing was replaced. | Ничего не заменено.
Try again. | Попробуйте ещё раз.
Return to the Keeper page and try again. | Вернитесь на страницу Хранителя и попробуйте ещё раз.
Permission was declined. | В разрешении отказано.
No thoughts can be requested until it is granted. | Пока его нет, запросить мысли нельзя.
You can close this window. | Это окно можно закрыть.
Another account was used, so nothing was replaced. | Вход был с другой учётной записью, поэтому ничего не заменено.
Disconnect twice to forget the saved account first. | Чтобы сначала забыть сохранённую запись, отключитесь дважды.
This is a different account from the saved one. | Это не та учётная запись, что сохранена.
Nothing was changed. | Ничего не изменилось.
You are signed in, but permission to use the plan was not granted. | Вход выполнен, но разрешения пользоваться планом нет.
Signed in, but permission to use the plan was not granted. | Вход выполнен, но разрешения пользоваться планом нет.
Connected. | Подключено.
The list of models could not be read yet. | Список моделей пока не удалось прочитать.
Centoria is connected and uses your ChatGPT plan. | Centoria подключена и пользуется вашим планом ChatGPT.
You can manage usage in ChatGPT settings. | Расходом можно управлять в настройках ChatGPT.
The sign-in has ended. | Вход больше не действует.
Connect again. | Подключитесь снова.
Connect again to grant it. | Чтобы дать его, подключитесь снова.
The saved registration was not accepted. | Сохранённая регистрация не принята.
A usage limit was reached. | Достигнут лимит использования.
No reset time was given. | Когда он обновится, неизвестно.
It will be checked again from time to time. | Проверка будет повторяться время от времени.
Requests are being slowed down by the provider. | Поставщик замедляет запросы.
Plan usage is not available for this account, workspace or policy. | Для этой учётной записи, рабочего пространства или по их правилам план недоступен.
The provider did not accept the sign-in. | Поставщик не принял вход.
The provider could not be reached. | Поставщик не отвечает.
The provider is temporarily unavailable. | Поставщик временно недоступен.
The provider does not accept this model and effort for this account. | Поставщик не принимает эту модель и такое усилие для этой учётной записи.
No account is connected. | Учётная запись не подключена.
Permission to use the plan was not granted. | Разрешения пользоваться планом нет.
The request was cancelled. | Запрос отменён.
No answer in time. | Ответ не пришёл вовремя.
The answer could not be read. | Ответ не удалось прочитать.
The answer was too long. | Ответ слишком длинный.
No answer was given. | Ответа нет.
The answer was cut short. | Ответ оборвался.
The answer ended early. | Ответ закончился слишком рано.
The saved connection could not be read. | Сохранённое подключение не читается.
Finishing sign-in. | Вход завершается.
Waiting for sign-in in the browser. | Ждём входа в браузере.
Using ChatGPT plan. | Используется план ChatGPT.
The sign-in was not finished in time. | Вход не завершили вовремя.
Signed out here. | Здесь выход выполнен.
The provider did not confirm it, so also disconnect Centoria in ChatGPT settings. | Поставщик этого не подтвердил, поэтому отключите Centoria и в настройках ChatGPT.
Not available. | Недоступно.
Not found. | Не найдено.
This sign-in is no longer current. | Этот вход уже не действует.
Return to the Keeper page. | Вернитесь на страницу Хранителя.
The local model address is not a loopback address, so it is not used. | Адрес местной модели ведёт за пределы компьютера, поэтому она не используется.
Looking for the local model service. | Идёт поиск местной службы моделей.
No local model service answers at {z}. | По адресу {z} местная служба моделей не отвечает.
Start Ollama. | Запустите Ollama.
It will be found by itself. | Она найдётся сама.
The local model service runs but has no model installed. | Местная служба моделей работает, но ни одной модели в ней нет.
The enabled local models are not installed. | Включённые местные модели не установлены.
Choose others. | Выберите другие.
No local model is enabled. | Ни одна местная модель не включена.
The local model refused the request. | Местная модель не приняла запрос.
The local model stopped with an error. | Местная модель остановилась с ошибкой.
No local voice is available on this system. | На этом компьютере нет местного голоса.
Subtitles still work. | Субтитры работают.
The local voice failed the last time it was used. | В прошлый раз местный голос не сработал.
It will be tried again. | Попытка повторится.
{z} think on this computer. | На этом компьютере думают {z}.
{z} thinks on this computer. | На этом компьютере думает {z}.
English speech is understood on this computer. | Английская речь распознаётся на этом компьютере.
Russian speech is understood on this computer. | Русская речь распознаётся на этом компьютере.
English and Russian speech is understood on this computer. | Английская и русская речь распознаётся на этом компьютере.
Russian needs the system's own model, which is not installed. | Для русской нужна системная модель, она не установлена.
English needs the system's own model, which is not installed. | Для английской нужна системная модель, она не установлена.
Get it under Talking in this window's settings, or add Russian in System Settings, Keyboard, Dictation. | Её можно получить в настройках этого окна, раздел «Разговор», или добавить русский в Системных настройках: Клавиатура, Диктовка.
Get it under Talking in this window's settings, or add English in System Settings, Keyboard, Dictation. | Её можно получить в настройках этого окна, раздел «Разговор», или добавить английский в Системных настройках: Клавиатура, Диктовка.
Voices use the speech built into this computer. | Говорит встроенный голос этого компьютера.
The local voice failed the last time it was used. It will be tried again. | В прошлый раз местный голос дал сбой. Он попробует снова.
Too many attempts. Wait a moment and try again. | Слишком много попыток. Подождите немного и попробуйте снова.
A Keeper already exists here. | Хранитель здесь уже есть.
That setup code is not right. | Код неверный.
Choose a username of 2 to 60 characters. | Имя должно быть от 2 до 60 знаков.
Choose a password of at least 10 characters. | Пароль должен быть не короче 10 знаков.
Set up the Keeper first. | Сначала создайте хранителя.
That username and password do not match. | Имя и пароль не подходят друг к другу.
{p} asked for no such thing. | {p} об этом не {p~просил}.

# More of what somebody is doing
making a bucket | делает ведро
setting a pump | ставит насос
building a pump | ставит насос
working the pump | качает насос
looking for a place to build | ищет место для дома
building a hearth | складывает очаг
carrying a bed home | несёт домой кровать
working on a raft | вяжет плот
going over the water | плывёт на другой берег
looking round a new land | осматривает незнакомую землю
looking over the land | оглядывает окрестности
getting to know people | знакомится с людьми
learning from somebody at work | учится, глядя на чужую работу
moving house | переезжает
fetching a weapon | идёт за оружием
going with the priest | идёт вместе со священником
reading aloud from the Scripture | читает вслух Писание
calling on somebody | идёт к кому-то
opening something | что-то отпирает
looking through old things | перебирает старые вещи
telling a story | рассказывает историю
walking along the edge of the water | идёт вдоль кромки воды
following a cat | идёт за кошкой
looking round between old walls | осматривается среди старых стен
sparring | упражняется в бою
playing | играет
at lessons | сидит на уроке

# What a closer look shows
it is locked | заперто
it has an open lock | замок открыт
it is empty | внутри пусто
it holds {T} | внутри: {T}
holding {T} | в руках: {T}
there is writing on it | на вещи что-то написано
has writing | есть надпись
made of {T} | материал: {T}
it is fastened in {n} places | креплений: {n}
it is fastened in {n} place | креплений: {n}
it is fastened in {n} places, one straining | креплений: {n}, одно держится с трудом
it is fastened in {n} place, one straining | креплений: {n}, и держится с трудом
it floats with its upper side {n} metres above the water | держится на плаву, верх на {n} м над водой
{t}, young. | {t}, ещё совсем молодое растение.
{t}, ready to gather. | {t}, можно собирать.
{t}, still growing. | {t}, ещё растёт.
{t}, stone walls. | {t}, каменные стены.
a wire runs from {z} to {t} | провод от клеммы {z} ведёт к другой вещи: {t}
the gauge reads {n} of {m} | стрелка показывает {n} из {m}
it has a handle that goes round, and water runs into the trough for as long as the handle goes | есть ручка, которая крутится, и пока она крутится, вода течёт в корыто
it is on | включено
it is off | выключено
a small red light shows | горит красный огонёк
a small green light blinks | мигает зелёный огонёк
it has numbered posts for wires | есть клеммы с номерами для проводов
posts for wires, going out {z}, coming in {z1} | клеммы для проводов: выходы {z}, входы {z1}
posts for wires, going out {z} | клеммы для проводов: выходы {z}
posts for wires, coming in {z} | клеммы для проводов: входы {z}
the sand shows {z} | на песке узор: {z}
a needle rests above its lowest mark | стрелка стоит выше нижней отметки
a needle lies at its lowest mark | стрелка лежит на нижней отметке
it has a handle and two worn positions | есть ручка и два истёртых положения
it hangs high on its chain | висит на цепи высоко
it hangs low, across a groove in the ground | висит низко, поперёк борозды в земле
the chain runs into the wall | цепь уходит в стену
it has a crank and a soft metal strip | есть рукоятка и мягкая металлическая полоска
a bronze fork inside is wedged with felt | бронзовая вилка внутри зажата войлоком
a bronze fork inside hums faintly | бронзовая вилка внутри тихо гудит
one of {n} pieces fastened together | одна из {n} скреплённых вместе частей
afloat in the water | на плаву
at your feet | у ваших ног
Things are back in their places. | Вещи снова на своих местах.
Loose heaps are put together. | Разрозненные кучи сложены вместе.
The scraps will do for the fire. | Обрезки пойдут на растопку.
What had spoiled is gone. | Испорченное выброшено.
Two pieces lie side by side, fast to one another. | Две части лежат бок о бок, крепко связанные.
Three pieces lie side by side, fast to one another. | Три части лежат бок о бок, крепко связанные.
Four pieces lie side by side, fast to one another. | Четыре части лежат бок о бок, крепко связанные.
Five pieces lie side by side, fast to one another. | Пять частей лежат бок о бок, крепко связанные.
Six pieces lie side by side, fast to one another. | Шесть частей лежат бок о бок, крепко связанные.
Seven pieces lie side by side, fast to one another. | Семь частей лежат бок о бок, крепко связанные.
Eight pieces lie side by side, fast to one another. | Восемь частей лежат бок о бок, крепко связанные.
Here lies {b} | Здесь лежит {b}
Here lies {b}. Born in the year {n}, died in the year {m}. | Здесь лежит {b}. Год рождения {n}, год смерти {m}.
Here lies {b}. Born in the year {n}, died in the year {m}. {X} | Здесь лежит {b}. Год рождения {n}, год смерти {m}. {X}
a few days ago | несколько дней назад
earlier this year | раньше в этом году
last year | в прошлом году
{n} years ago | {n} {n:год|года|лет} назад
long ago | давно
just now | только что
{n} minutes ago | {n} {n:минуту|минуты|минут} назад
an hour ago | час назад
{n} hours ago | {n} {n:час|часа|часов} назад
yesterday | вчера
{n} days ago | {n} {n:день|дня|дней} назад
Fault: {z} | Сбой: {z}

# Injuries
a slip while practising | неудача на тренировке
a fall in a gust | падение от порыва ветра
a fall | падение
an untreated injury | рана, которую никто не лечил
a blow against something hard | удар о твёрдое
a blow with {t} | удар, оружие: {t}
a blow with a bare hand | удар голой рукой
torso | туловище
# Animals, kept and wild
{p} had a chick | У {p.g} вылупился цыплёнок
{p} had a kid goat | У {p.g} родился козлёнок
{p} had a kitten | У {p.g} родился котёнок
{p} had a puppy | У {p.g} родился щенок
There is a young one beside {p}. | Рядом с {p.i} детёныш.
{p} fed the hens | {p~покормил} кур
{p} fed the goats | {p~покормил} коз
{p} fed the cats | {p~покормил} кошек
{p} fed the dogs | {p~покормил} собак
{p} caught a wild hen | {p~поймал} дикую курицу
{p} caught a wild goat | {p~поймал} дикую козу
{p} caught a wild cat | {p~поймал} дикую кошку
{p} caught a wild dog | {p~поймал} дикую собаку
{p} has caught a wild hen. | {p} {p~поймал} дикую курицу.
{p} has caught a wild goat. | {p} {p~поймал} дикую козу.
{p} has caught a wild cat. | {p} {p~поймал} дикую кошку.
{p} has caught a wild dog. | {p} {p~поймал} дикую собаку.
{p} let {q} have {r} | {p~отдал} {q.d} {r.a}
{p} lets {q} have {r}. | {p} отдаёт {q.d} {r.a}.
You let {p} have {q}. | Вы отдали {p.d} {q.a}.
{p} asks for {q} to take home. You keep it. | {p} просит {q.a} с собой домой. Вы не отдаёте.
{p} does not want to part with it. | {p} не хочет её отдавать.
{p} lets you have it. | {p} отдаёт её вам.
{p} brought {q} over the water | {p~привёз} через воду {q.a}
{p} brought {n} hens over the water | {p~привёз} через воду кур: {n}
{p} brought {n} goats over the water | {p~привёз} через воду коз: {n}
{p} brought {n} cats over the water | {p~привёз} через воду кошек: {n}
{p} brought {n} dogs over the water | {p~привёз} через воду собак: {n}
{p} has brought {q} over the water. | {p} {p~привёз} через воду {q.a}.
{p} has brought {n} hens over the water. | {p} {p~привёз} через воду кур: {n}.
{p} has brought {n} goats over the water. | {p} {p~привёз} через воду коз: {n}.
{p} has brought {n} cats over the water. | {p} {p~привёз} через воду кошек: {n}.
{p} has brought {n} dogs over the water. | {p} {p~привёз} через воду собак: {n}.
{p} came over the water to {l} | {p} {p~перебрался} через воду. Теперь здесь: {l}
{p} is roaming about here. | Здесь бродит {p}.
{p} began to live among the people | {p~прижился} у людей
{p} that nobody looked after went wild | {p}: никто не ухаживал, теперь живёт на воле
A stray cat has taken to staying near the houses. | К домам прибилась бродячая кошка.
A stray dog has taken to staying near the houses. | К домам прибилась бродячая собака.
The last hen died on {l} | Умерла последняя курица. Место: {l}
The last goat died on {l} | Умерла последняя коза. Место: {l}
The last cat died on {l} | Умерла последняя кошка. Место: {l}
The last dog died on {l} | Умерла последняя собака. Место: {l}
The last hen here is dead. There are none left. | Последняя курица здесь умерла. Больше ни одной не осталось.
The last goat here is dead. There are none left. | Последняя коза здесь умерла. Больше ни одной не осталось.
The last cat here is dead. There are none left. | Последняя кошка здесь умерла. Больше ни одной не осталось.
The last dog here is dead. There are none left. | Последняя собака здесь умерла. Больше ни одной не осталось.
The hen I used to feed is dead. | Курица, которую {M~кормил} {M}, умерла.
The goat I used to feed is dead. | Коза, которую {M~кормил} {M}, умерла.
The cat I used to feed is dead. | Кошка, которую {M~кормил} {M}, умерла.
The dog I used to feed is dead. | Собака, которую {M~кормил} {M}, умерла.
I brought {q} home over the water. | {M~привёз} домой через воду {q.a}.
I brought {n} hens home over the water. | {M~привёз} домой через воду кур: {n}.
I brought {n} goats home over the water. | {M~привёз} домой через воду коз: {n}.
I brought {n} cats home over the water. | {M~привёз} домой через воду кошек: {n}.
I brought {n} dogs home over the water. | {M~привёз} домой через воду собак: {n}.
I caught {q}, and it lets me lead it. | {M~поймал} {q.a}, теперь её можно вести за собой.
I let {p} take {q} home over the water. | {M~отдал} {p.d} {q.a}, увезти домой через воду.
{p} let me have {q} to take home. | {p} {p~отдал} {M.d} {q.a}, забрать домой.
trying to get hold of an animal | пытается поймать животное
getting animals | раздобыть животных
goat wool | козья шерсть
It comes along with you. | Животное идёт за вами.
It slips away from you. | Животное ускользает от вас.
It holds still and lets you lead it. | Животное стоит смирно и даёт себя вести.
It took what you held out, and then it was gone. | Животное взяло угощение и тут же убежало.
It keeps away from you. | Животное держится от вас подальше.
It comes close enough to eat, and watches you. | Животное подходит поесть и следит за вами.
It is with you already. | Животное уже с вами.
Somebody else is leading it. | Его уже ведёт кто-то другой.
There is nobody here to ask for it. | Здесь не у кого спросить.
It is out of reach. | До него не дотянуться.
It has wandered off. | Животное куда-то ушло.
They crowd round you and eat. | Животные толпятся вокруг вас и едят.
It eats and stays by you. | Животное ест и держится рядом с вами.
You let it go. | Вы отпускаете животное.
You let them go. | Вы отпускаете животных.
There is no goat with a full coat close by. | Рядом нет козы, которую пора стричь.
The coat comes off in one piece. There are {n} portions of wool. | Шерсть снимается целиком. Вышло шерсти: {n} {n:порция|порции|порций}.

# Illness
{p} fell ill with {c} | {p~заболел}: {c}
{p} fell ill with {c}, caught from {q} | {p~заразился} от {q.g}: {c}
{p} got over {c} | {p~выздоровел}. Болезнь: {c}
{p} blamed {q} for falling ill | {p~заболел} и винит в этом {q.a}
A fever went round {l}. {n} fell ill and nobody died. | Лихорадка обошла людей. Место: {l}. Заболевших: {n}, никто не умер.
A fever went round {l}. {n} fell ill and {m} died. | Лихорадка обошла людей. Место: {l}. Заболевших: {n}, умерших: {m}.
The spotted fever went round {l}. {n} fell ill and nobody died. | Пятнистая лихорадка обошла людей. Место: {l}. Заболевших: {n}, никто не умер.
The spotted fever went round {l}. {n} fell ill and {m} died. | Пятнистая лихорадка обошла людей. Место: {l}. Заболевших: {n}, умерших: {m}.
A sickness of the belly went round {l}. {n} fell ill and nobody died. | Болезнь живота обошла людей. Место: {l}. Заболевших: {n}, никто не умер.
A sickness of the belly went round {l}. {n} fell ill and {m} died. | Болезнь живота обошла людей. Место: {l}. Заболевших: {n}, умерших: {m}.
A fever went round here. {n} fell ill and nobody died. | Здесь многие болели лихорадкой. Заболевших: {n}, никто не умер.
A fever went round here. {n} fell ill and {m} died. | Здесь многие болели лихорадкой. Заболевших: {n}, умерших: {m}.
The spotted fever went round here. {n} fell ill and nobody died. | Здесь многие болели пятнистой лихорадкой. Заболевших: {n}, никто не умер.
The spotted fever went round here. {n} fell ill and {m} died. | Здесь многие болели пятнистой лихорадкой. Заболевших: {n}, умерших: {m}.
A sickness of the belly went round here. {n} fell ill and nobody died. | Здесь у многих болел живот. Заболевших: {n}, никто не умер.
A sickness of the belly went round here. {n} fell ill and {m} died. | Здесь у многих болел живот. Заболевших: {n}, умерших: {m}.
In the year {k} a fever went round {l}. {n} fell ill and {m} died. | В {k} году людей обошла лихорадка. Место: {l}. Заболевших: {n}, умерших: {m}.
In the year {k} the spotted fever went round {l}. {n} fell ill and {m} died. | В {k} году людей обошла пятнистая лихорадка. Место: {l}. Заболевших: {n}, умерших: {m}.
In the year {k} a sickness of the belly went round {l}. {n} fell ill and {m} died. | В {k} году людей обошла болезнь живота. Место: {l}. Заболевших: {n}, умерших: {m}.
{p} cleared out the well | {p~вычистил} колодец
{p} has cleared out the well. | {p} {p~вычистил} колодец.
I cleared out the well. The water had gone bad. | {M~вычистил} колодец. Вода в нём испортилась.
I fell ill. I think I caught it from {p}. | {M~заболел}. Думаю, это от {p.g}.
I fell ill. I cannot say what it came from. | {M~заболел}. Отчего, сказать не могу.
I fell ill. I think it came from the cold and the wet. | {M~заболел}. Думаю, от холода и сырости.
I fell ill. I think it came from something I ate. | {M~заболел}. Думаю, от какой-то еды.
I fell ill. I think it came from the water. | {M~заболел}. Думаю, от воды.
I fell ill. I think it came from the wound. | {M~заболел}. Думаю, из-за раны.
I fell ill. I think it came from too much work. | {M~заболел}. Думаю, от тяжёлой работы.
I fell ill. I think it came from something I did wrong. | {M~заболел}. Думаю, это мне за какой-то проступок.
I fell ill. I think it came from bad air. | {M~заболел}. Думаю, от дурного воздуха.
{p} fell ill. | {p} {p~заболел}.
{p} looks ill: {L}. | {p}: похоже, болезнь. Видно вот что: {L}.
I was ill for {n} day and got over it. | {M~проболел} {n} день, потом всё прошло.
I was ill for {n} days and got over it. | {M~проболел} {n} {n:день|дня|дней}, потом всё прошло.
{p} looked after me when I was ill. | {p} {p~ухаживал} за {M.i} во время болезни.
{p} is well again. | {p} снова на ногах.
{p} is well again. The herbs helped. | {p} снова на ногах. Травы помогли.
{p} is well again. The herbs made no difference. | {p} снова на ногах. Травы ничего не изменили.
{p} is well again, though the herbs only made it worse. | {p} снова на ногах, хотя от трав было только хуже.
sniffing and coughing | шмыгает носом и кашляет
flushed | лицо горит
flushed and trembling with fever | лицо горит, бьёт озноб
covered in red spots and hot with fever | весь в красных пятнах, в жару
holding their belly, pale | держится за живот, лицо бледное
coughing hard and short of breath | тяжело кашляет, не хватает воздуха
pale, with a swollen, dark wound | лицо бледное, рана распухла и потемнела
grey with weariness | лицо серое от усталости
thin and grey in the face | лицо худое и серое
{L}, sniffing and coughing | {L}, шмыгает носом и кашляет
{L}, flushed | {L}, лицо горит
{L}, flushed and trembling with fever | {L}, лицо горит, бьёт озноб
{L}, covered in red spots and hot with fever | {L}, весь в красных пятнах, в жару
{L}, holding their belly, pale | {L}, держится за живот, лицо бледное
{L}, coughing hard and short of breath | {L}, тяжело кашляет, не хватает воздуха
{L}, pale, with a swollen, dark wound | {L}, лицо бледное, рана распухла и потемнела
{L}, grey with weariness | {L}, лицо серое от усталости
{L}, thin and grey in the face | {L}, лицо худое и серое
Your nose runs and your throat is sore. | Течёт из носа, болит горло.
Your head aches and your skin feels hot. | Болит голова, кожа горячая.
You are hot and shiver all the same, and every limb aches. | Вас бросает в жар и знобит, ломит всё тело.
You burn with fever, and red spots cover your skin. | У вас сильный жар, кожа покрыта красными пятнами.
Your belly is uneasy. | В животе неспокойно.
Your belly cramps and nothing stays in you. | Живот сводит, ничего не держится внутри.
Every breath hurts, and the cough will not stop. | Каждый вдох отдаётся болью, кашель не проходит.
The wound on your {v} is hot, swollen and throbbing. | Рана горячая, распухла и дёргает. Место: {v}.
You are tired in a way that sleep does not mend at once. | Такая усталость, что одним сном её не снять.
You grow thinner, and a dull pain never quite leaves you. | Вы худеете, и тупая боль почти не отпускает.
You tire at everything lately. | В последнее время вас утомляет всё.
It is easier since you were looked after. | Стало легче с тех пор, как за вами ухаживают.
The water is cloudy and smells. | Вода мутная и пахнет.
It did not agree with them. They are worse for it. | Лечение не пошло впрок. Стало хуже.
It makes no difference that you can see. | Разницы вы не видите.
lying ill | лежит больным
clearing out the well | вычищает колодец
cleaning the well | вычистить колодец
# Long ways on foot and what lies out there
{p} is back from a long way. | {p~вернулся} издалека.
{p} came on foot from far away. | {p~пришёл} пешком издалека.
{p} came on foot from far away and stays under our roof for some days. | {p~пришёл} пешком издалека и несколько дней поживёт под нашей крышей.
I came home from a long way on foot. | Я {M~вернулся} домой пешком издалека.
{p} is back and tells of the way: {W} | {p~вернулся} и рассказывает о дороге. {W}
{l} lies in the {G}, less than half an hour on foot, and people live there. | {l}: {G}, меньше получаса пешком, там живут.
{l} lies in the {G}, less than half an hour on foot, and nobody lives there. | {l}: {G}, меньше получаса пешком, там никто не живёт.
{l} lies in the {G}, the better part of an hour on foot, and people live there. | {l}: {G}, почти час пешком, там живут.
{l} lies in the {G}, the better part of an hour on foot, and nobody lives there. | {l}: {G}, почти час пешком, там никто не живёт.
{l} lies in the {G}, more than an hour on foot, and people live there. | {l}: {G}, больше часа пешком, там живут.
{l} lies in the {G}, more than an hour on foot, and nobody lives there. | {l}: {G}, больше часа пешком, там никто не живёт.
On my way I saw smoke in the {G}. People live there, in a place called {l}. | По дороге я {M~увидел} дым {G}. Там живут люди, место называется {l}.
Smoke rises in the {G}. People must live there. | Виден дым {G}. Там, наверное, живут люди.
I walked to a place in the {G} where I saw no smoke and nobody came to meet me. I called it {l}. | Я {M~дошёл} до места {G}, где не видно дыма и никто не вышел навстречу. Теперь у него есть имя: {l}.
I walked to {l}, where I saw no smoke and nobody came to meet me. | Я {M~дошёл} до места, где не видно дыма и никто не вышел навстречу: {l}.
I walked to {l}, where hardly anybody lives. | Я {M~дошёл} до места, где почти никто не живёт: {l}.
I walked to {l} and was given a place to sleep. | Я {M~пришёл} в новое место ({l}), и мне дали ночлег.
I walked to {l}. | Я {M~дошёл} до нового места: {l}.
{p} was missing, and I went out to look. | {p~пропал}, и я {M~пошёл} искать.
I found {p} alone out there and took them home. | Я {M~нашёл} {p.a} без взрослых далеко от дома и {M~привёл} домой.
{p} told me of {t}, {w} from the village. | {p~рассказал} мне: {t}, {w} от деревни.
Our people have always known of {t}, {w} from here. My parents told me to keep away from it. | У нас всегда знали: {t}, {w} отсюда. Родители велели мне держаться подальше.
I came upon {t} that I had never seen before. | Я {M~наткнулся} на то, чего раньше не {M~видел}: {t}.
Metal strikes on stone, evenly, {w}. | Металл мерно бьёт о камень, {w}.
A goat screams, {w}. | Кричит коза, {w}.
The ground rumbles, {w}. | Земля гудит, {w}.
Something crashes, {w}. | Что-то с грохотом падает, {w}.
Grey dust bursts up beside {p}. | Рядом с {p.i} взлетает серая пыль.
Small darts fly out of the wall beside {p}. | Рядом с {p.i} из стены вылетают мелкие дротики.
A stone comes down from above beside {p}. | Рядом с {p.i} сверху падает камень.
The floor breaks beside {p}. | Рядом с {p.i} проламывается пол.
I got a stone door open under the ground. {W} | Я {M~открыл} под землёй каменную дверь. {W}
The door opens to first the {t}, then the {t1}, then the {t2}. | Дверь открывается так: сначала {t}, потом {t1}, потом {t2}.
The door opens to first the {t}, then the {t1}, then the {t2}, then the {t3}. | Дверь открывается так: сначала {t}, потом {t1}, потом {t2}, потом {t3}.
The door opens when a weight like that of a grown sheep, or more, lies on the plate: {n} stones. | Дверь открывается, когда на плите лежит вес взрослой овцы или больше, камней: {n}.
The door opens when no lamps burn beside it, not more and not less. | Дверь открывается, когда рядом не горит ни одной лампы.
The door opens when one lamps burn beside it, not more and not less. | Дверь открывается, когда рядом горит ровно одна лампа.
The door opens when two lamps burn beside it, not more and not less. | Дверь открывается, когда рядом горят ровно две лампы.
The door opens when three lamps burn beside it, not more and not less. | Дверь открывается, когда рядом горят ровно три лампы.
The door opens when four lamps burn beside it, not more and not less. | Дверь открывается, когда рядом горят ровно четыре лампы.
Say to the door: {z}. | Двери надо сказать: {z}.
I saw {p}. | Я {M~увидел} {p.a}.
I read scratches on a rock that point to a place {w} of there. | Царапины на скале указывают на место {w} оттуда.

# Oaths, debts and what people owe each other
I bound myself to {p}: I stand by them with arms, they feed and protect me. | Я {M~дал} слово {p.d}: стою за {p:него|неё|них} с оружием, а {p:он|она|они} меня {p:кормит и защищает|кормит и защищает|кормят и защищают}.
I bound myself to {p}: I work for their house, they feed me and give me a roof. | Я {M~дал} слово {p.d}: работаю в {p:его|её|их} доме за еду и кров.
I bound myself to {p}: I may use what is theirs, and a part of what it yields goes to them. | Я {M~дал} слово {p.d}: беру чужую землю в работу и отдаю часть урожая.
{p} bound themselves to me: they stand by me with arms, I feed and protect them. | {p~дал} мне слово: стоит за меня с оружием, а я кормлю и защищаю.
{p} bound themselves to me: they work for my house, I feed them and give them a roof. | {p~дал} мне слово: работает в моём доме за еду и кров.
{p} bound themselves to me: they may use what is mine, and a part of what it yields comes to me. | {p~дал} мне слово: берёт мою землю в работу и отдаёт мне часть урожая.
I released {p}. | Я {M~отпустил} {p.a}, прежнее слово больше не держит.
{p} released me. | {p~отпустил} меня, прежнее слово больше не держит.
{p} left me. | {p~ушёл} от меня.
I left {p}. | Я {M~ушёл}. От кого: {p}.
I broke my word to {p}. | Я {M~нарушил} слово. Кому оно дано: {p}.
{p} broke their word to me. | {p~нарушил} данное мне слово.
{p} ran away from what they owed me. | {p~сбежал} от долга передо мной.
I ran away from what I owed {p}. | Я {M~сбежал} от долга. Кому: {p}.
{p} paid everything they owed me. | {p~вернул} мне весь долг.
I paid {p} everything I owed. | Я {M~вернул} весь долг. Кому: {p}.
I forgave {p} what they owed me. | Я {M~простил} долг. Кому: {p}.
{p} forgave me what I owed. | {p~простил} мне долг.
I took what {p} had, because they could not pay. | Я {M~забрал} имущество за долг. У кого: {p}.
{p} took what I had, because I could not pay. | {p~забрал} моё имущество: мне было нечем платить.
I and {p} owe each other nothing any more. | Мы с {p.i} больше ничего друг другу не должны.

# The old age, as people remember it
{p} read old writing: {t}. I saw it myself. | {p~читал} старые письмена: {t}. Я {M~видел} это {M:сам|сама|сами}.
{p} read old writing: {t}. I was told so. | {p~читал} старые письмена: {t}. Мне так сказали.
{p} worked an old art: {O}. I saw it myself. | {p~творил} старое искусство: {O}. Я {M~видел} это {M:сам|сама|сами}.
{p} worked an old art: {O}. I was told so. | {p~творил} старое искусство: {O}. Мне так сказали.
{p} touched an old thing: {t}. I saw it myself. | {p~трогал} старую вещь: {t}. Я {M~видел} это {M:сам|сама|сами}.
{p} touched an old thing: {t}. I was told so. | {p~трогал} старую вещь: {t}. Мне так сказали.
{p} told me what they had found out about the old age, and I did not stop them. | {p~рассказал} мне, что {p~узнал} о старом веке, и я не {M~остановил}.
{p} told me that the rule forbids what I did. | {p~сказал} мне, что правило это запрещает.
I kept {t}, though {p} asked for it in the name of the church. | Я {M~оставил} себе находку, хотя {p~просил} её именем церкви: {t}.
On the day I came of age something in me was different, and I could not say what. | В день совершеннолетия во мне что-то изменилось, и я не {M~мог} сказать что.
On the day I came of age a second gift came to me. {L} | В день совершеннолетия ко мне пришёл второй дар. {L}
On the day I turned eighteen a second gift came to me. {L} | В день, когда мне исполнилось восемнадцать, ко мне пришёл второй дар. {L}
On the day I turned eighteen something in me was different, and I could not say what. | В день, когда мне исполнилось восемнадцать, во мне что-то изменилось, и я не {M~мог} сказать что.

# What was told of the ground below and of old things
{p} told me of {t}. | {p~рассказал} мне: {t}.
{p} steps back, and the stone door slides open. | {p~отошёл}, и каменная дверь отъезжает в сторону.
We lost our way under the ground. | Мы заблудились под землёй.
{p} gave me food when I had little. | {p~дал} мне еды, когда у меня было мало.
I said nothing to anybody about what {p} did with old things. | Я никому не {M~рассказал}, что {p~делал} со старыми вещами.
I gave {t} to {p}, because the rule of the church says so. | Я {M~отдал} находку, потому что так велит правило церкви: {t}. Кому: {p}.
{p} would not give me {t}. | {p~отказался} отдать мне находку: {t}.
I found {t}. | Моя находка: {t}.
I found {t}. On it stands {z}. | Моя находка: {t}. На ней стоит: {z}.
I dug up {t}. | Моя находка в земле: {t}.
I dug up {t}. On it stands {z}. | Моя находка в земле: {t}. На ней стоит: {z}.
I found in the earth {t}. | Моя находка в земле: {t}.
I found in the earth {t}. On it stands {z}. | Моя находка в земле: {t}. На ней стоит: {z}.
I pulled out of an old wall {t}. | Моя находка в старой стене: {t}.
I pulled out of an old wall {t}. On it stands {z}. | Моя находка в старой стене: {t}. На ней стоит: {z}.
I found after the rain {t}. | Моя находка после дождя: {t}.
I found after the rain {t}. On it stands {z}. | Моя находка после дождя: {t}. На ней стоит: {z}.
"{x}" It came to me in a dream. | «{x}» Это пришло ко мне во сне.

# Why somebody feels as they do about another
You bound yourself to them | данное слово верности
They bound themselves to you | полученное слово верности
They acknowledged you | признание власти
They fed you at a feast | угощение на пиру
They forgave you what you owed | прощённый долг
They gave you food when you asked | еда в ответ на просьбу
They gave you food when you had little | еда в голодное время
They let off who wronged you | обидчика отпустили без наказания
They let you go | отпустили по-хорошему
They let you off | прощённая вина
They listened when you asked for relief | выслушанная просьба о послаблении
They saw to it that you got your due | помощь в получении своего
The fire in your house began with their gift | пожар в доме, причина: чужой дар
They looked after me when I was ill | уход во время болезни
I fell ill after being near them | болезнь после встречи
eased your pain with a gift | боль, снятая даром
hurt you with a gift | боль, причинённая даром
an echo: "{x}" | отзвук: «{x}»

# Creatures: what people know of them once one was brought down, and how they sound
Gnawers come for stores at night and keep away from an open fire. | Крысогрызы ночью приходят за припасами и не подходят к открытому огню.
A lamp moth does no harm, but it settles on a lantern and puts it out. | Ламповый мотылёк безвреден, но садится на фонарь и гасит его.
A blind hound hunts by ear. It passes by whoever stands quite still, and a great noise hurts it. | Слепая гончая охотится на слух. Мимо того, кто замер, она проходит, а сильный шум причиняет ей боль.
A boulderback looks like a boulder until somebody comes near. It is slow, a blade slides off it and a hammer does not. | Камнеспин похож на валун, пока не подойдёшь близко. Он медленный, клинок с него соскальзывает, а молот нет.
A webber waits beside its threads. Fire burns them, and it does not come near a torch. | Паутинник ждёт возле своих нитей. Огонь их сжигает, и к факелу он не подходит.
A pool serpent never leaves its water. It takes what splashes, and lets still water lie. | Прудовый змей не покидает своей воды. Он хватает то, что плещется, а тихую воду не трогает.
A tusker charges in a straight line and cannot turn quickly. Fed often enough it lets people near. | Клыкастый кабан несётся по прямой и не умеет быстро повернуть. Если часто его кормить, он подпускает людей.
The pale stag does nothing to those who do nothing to it. It comes closer when somebody sings. | Белый олень не трогает тех, кто не трогает его. Он подходит ближе, когда кто-то поёт.
A marsh light drifts ahead of whoever follows it. Some lead into deep mud and some to a place where something lies. | Болотный огонёк плывёт впереди того, кто за ним идёт. Одни заводят в трясину, другие туда, где что-то лежит.
A frost cat comes down in hard winters, for goats first. It leaves when many people shout or a fire burns. | Ледяная кошка спускается в суровые зимы, сначала за козами. Она уходит, когда кричит много людей или горит огонь.
A crag bird snatches what lies in the open. Noise and arrows keep it off. | Скальная птица хватает то, что лежит на виду. Её отгоняют шум и стрелы.
Delvers are people of a kind. They speak a few broken words of an old tongue, dislike bright light, and give something for food. | Копатели тоже по-своему люди. Они говорят на ломаном старом языке, не любят яркий свет и за еду что-нибудь дают.
An old sentinel walks the same round for ever and strikes whoever stays in its way. It does not leave its place, and it lets those pass who carry a seal of its makers. | Старый страж вечно обходит один и тот же круг и бьёт тех, кто стоит на пути. Своего места он не покидает и пропускает тех, у кого есть печать его создателей.
Scrap mites carry off small things of metal and mend each other with them. One that is given metal follows whoever gave it. | Железные клещи уносят мелочи из металла и чинят ими друг друга. Получив металл, клещ идёт за тем, кто его дал.
The risen are slow, do not tire and do not climb. Fire turns them back. | Восставшие мёртвые медленны, не устают и не умеют лазать. Огонь их останавливает.
A hill hulk is always hungry and not a fool. It has been known to take a goat and go, and to remember who gave it one. | Холмовой великан всегда голоден, но не глуп. Бывало, что он брал козу и уходил, а потом помнил, кто её дал.
A strangler root cannot leave its place. An axe does more to it than a hammer. | Корень-душитель не может сойти с места. Топор действует на него лучше молота.
Where a hush stands every sound is dull and lamps go out. It feeds on small lights and gives way to a great fire. | Там, где стоит Тишь, глохнут звуки и гаснут лампы. Она кормится малыми огоньками и отступает перед большим огнём.
A bore worm feels steps through the ground. It loses whoever stands on bare rock and does not move. | Червь-бурильщик чувствует шаги сквозь землю. Того, кто неподвижно стоит на голой скале, он теряет.
A deep wyrm sleeps for years beside what it has gathered. It speaks, slowly, and it knows when something is missing. | Глубинный змей годами спит возле собранного. Он говорит, медленно, и знает, когда чего-то не хватает.
{p} brought down {q}. {W} | {p~сразил} {q.a}. {W}
You brought down {q}. {W} | {q}: победа за вами. {W}
Thin, as if through a wall, their own voice says: "{y}" | Тихо, словно сквозь стену, звучит собственный голос: «{y}»
Thin, as if through a wall, my own voice says: "{y}" | Тихо, словно сквозь стену, звучит мой собственный голос: «{y}»
Something squeals, {w}. | Кто-то визжит, {w}.
Something hums, {w}. | Что-то гудит, {w}.
Something howls, {w}. | Кто-то воет, {w}.
Stone grinds on stone, {w}. | Камень скрежещет о камень, {w}.
Something clicks, many times, {w}. | Что-то много раз щёлкает, {w}.
Something hisses, {w}. | Кто-то шипит, {w}.
Something snorts, {w}. | Кто-то фыркает, {w}.
A sound like a small bell, {w}. | Звук, как у маленького колокольчика, {w}.
Something whispers, {w}. | Кто-то шепчет, {w}.
Something coughs, very low, {w}. | Кто-то очень низко кашляет, {w}.
Something shrieks overhead, {w}. | Кто-то пронзительно кричит в вышине, {w}.
Small voices chatter, {w}. | Щебечут тонкие голоса, {w}.
Something scrapes along the floor, {w}. | Что-то скребёт по полу, {w}.
Somebody moans, {w}. | Кто-то стонет, {w}.
Something roars, {w}. | Кто-то ревёт, {w}.
Wood creaks, {w}. | Скрипит дерево, {w}.
Every sound goes dull, {w}. | Все звуки глохнут, {w}.
A cord snaps, and something iron begins to rattle far off beside {p}. | Рядом с {p.i} лопается шнур, и вдалеке начинает греметь железо.
{p} speaks to the door, and it opens. | {p~сказал} двери слово, и она открывается.
As it died it said: "{z}" | Умирая, оно сказало: «{z}»
{p} strikes {q} with claws. | {p} бьёт {q.a} когтями.
{p} strikes {q} with claws, and it is caught by {t}. | {p} бьёт {q.a} когтями. Удар приняла защита: {t}.
{p} strikes {q} with fists. | {p} бьёт {q.a} кулаками.
{p} strikes {q} with fists, and it is caught by {t}. | {p} бьёт {q.a} кулаками. Удар приняла защита: {t}.
{p} strikes {q} with tusks. | {p} бьёт {q.a} клыками.
{p} strikes {q} with tusks, and it is caught by {t}. | {p} бьёт {q.a} клыками. Удар приняла защита: {t}.
{p} strikes {q} with horns. | {p} бьёт {q.a} рогами.
{p} strikes {q} with horns, and it is caught by {t}. | {p} бьёт {q.a} рогами. Удар приняла защита: {t}.
{p} strikes {q} with hooves. | {p} бьёт {q.a} копытами.
{p} strikes {q} with hooves, and it is caught by {t}. | {p} бьёт {q.a} копытами. Удар приняла защита: {t}.

# Who rules, as people were told of it
{p} is crowned lord of the wood. | Коронация: {p}, владыка леса.
{p} is crowned lady of the wood. | Коронация: {p}, владычица леса.
{p} is crowned father of the hall. | Коронация: {p}, отец зала.
{p} is crowned mother of the hall. | Коронация: {p}, мать зала.
{p} is crowned first at the fire. | Коронация: {p}, первое место у огня.
{p} no longer rules here. {q} does. | {p} больше здесь не правит. Правит {q}.
{p} gives way and asks for half as much from now on. | {p~уступил}: теперь доля вдвое меньше.
{p} confronts you because you asks for too much of every harvest. | {p} требует от {Y.g} ответа: слишком большая доля урожая.
{p} confronts you because you asked for too much of every harvest. | {p} требует от {Y.g} ответа: слишком большая доля урожая.

# Secret circles
{p} joined those of the Second Lamp | {p~вошёл} в круг «Люди второго светильника»
{p} joined those of the Second Lamp, asked by {q} | {p~вошёл} в круг «Люди второго светильника». Позвал туда {q}
{P} began to meet in secret as those of the Second Lamp | {P}: теперь они тайно собираются и зовут себя «Люди второго светильника»
I took {p} into {O}. | Я {M~принял} к нам {p.a}. Наш круг: {O}.
{p} asked me whether I can keep something to myself, and took me into {O}. | {p~спросил}, умею ли я хранить тайну, и {p~принял} меня в круг: {O}.
God blessed {p} | Бог благословил {p.a}

# What is left of the age before
{p} found {t} | Находка, {p}: {t}
{p} dug up {t} | Из земли, {p}: {t}
{p} found in the earth {t} | Из земли, {p}: {t}
{p} pulled out of an old wall {t} | Из старой стены, {p}: {t}
{p} found after the rain {t} | После дождя, {p}: {t}
{p} made out something of the old age: "{x}" | {p~разобрал} кое-что о старом веке: «{x}»
{p} dreamed of the old age: "{x}" | {p~увидел} старый век во сне: «{x}»
{p} worked out a word of the old tongue from {t} | {p~разгадал} слово старого языка. Помогла вещь: {t}
{p} worked out {n} words of the old tongue from {t} | {p~разгадал} слова старого языка: {n}. Помогла вещь: {t}
{p} learned an old art, {b}, how to {x}, out of old writing[, and not all of it is right] | {p~выучил} старое искусство «{b}» по старым письменам: {x}[. Не всё в нём верно]
{p} learned an old art, {b}, how to {x}, from {q}[, and not all of it is right] | {p~выучил} старое искусство «{b}»: {x}. Учил {q}[. Не всё в нём верно]
{p} learned an old art, {b}, how to {x}, from what {q} had written[, and not all of it is right] | {p~выучил} старое искусство «{b}»: {x}. По записям, автор {q}[. Не всё в нём верно]
{p} learned an old art, {b}, how to {x}, out of notes of {q} that were not meant for them[, and not all of it is right] | {p~выучил} старое искусство «{b}»: {x}. По чужим тайным записям, автор {q}[. Не всё в нём верно]
{p} learned an old art, {b}, how to {x}, by watching[, and not all of it is right] | {p~подсмотрел} старое искусство «{b}»: {x}[. Не всё в нём верно]
{p} learned an old art, {b}, how to {x}, when they touched an old thing[, and not all of it is right] | {p~получил} старое искусство «{b}» от старой вещи: {x}[. Не всё в нём верно]
{p} learned an old art, {b}, how to {x}, in a dream[, and not all of it is right] | {p~увидел} во сне старое искусство «{b}»: {x}[. Не всё в нём верно]
{p} learned an old art, {b}, how to {x}, from something that was dying[, and not all of it is right] | {p~получил} старое искусство «{b}» от того, кто умирал: {x}[. Не всё в нём верно]
{p} learned an old art, {b}, how to {x}, by mistake[, and not all of it is right] | {p~открыл} старое искусство «{b}» по ошибке: {x}[. Не всё в нём верно]
{p} worked an old art, {b}, to {x}, on {q} | {p~применил} старое искусство «{b}»: {x}. Для кого: {q}
{p} worked an old art, {b}, to {x} | {p~применил} старое искусство «{b}»: {x}
{p} tried an old art, {b}, and it failed, on {q} | {p~попробовал} старое искусство «{b}», и ничего не вышло. Для кого: {q}
{p} tried an old art, {b}, and it failed | {p~попробовал} старое искусство «{b}», и ничего не вышло
{p} did {b} wrongly, and it worked better than ever | {p~сделал} «{b}» неправильно, и вышло лучше, чем когда-либо
{p} understood how {x} works | {p~понял}, как устроена старая вещь: {x}
{p} made {t} work again with their own hands | {p~починил} своими руками старую вещь: {t}
{p} made {t} work again with an old art | {p~оживил} старым искусством вещь: {t}
{p} made a lamp that needs no oil with their own hands, the first since the old age or one more | {p~сделал} своими руками лампу, которой не нужно масло
{p} made a stone that stays warm with their own hands, the first since the old age or one more | {p~сделал} своими руками камень, который не остывает
{p} made a vessel that fills itself with their own hands, the first since the old age or one more | {p~сделал} своими руками сосуд, который наполняется сам
{p} touched {t} and could hardly stand for the rest of the day | {p~тронул} старую вещь и до вечера едва {p~стоял} на ногах: {t}
{p} wrote down how {b} is done | {p~записал}, как делают «{b}»
{P} sat together over old things[ and learned from each other] | {P}: разговор о старых вещах[, каждый узнал что-то от других]
{P} began to meet in secret as {g} | {P}: теперь они тайно собираются и зовут себя «{g}»
{p} was taken in among {g} | {p~вошёл} в круг «{g}»
{p}, who was to keep it shut, let {q} read what lies in the old chest | {p~должен} был держать сундук закрытым, но {p~дал} прочесть, что в нём. Кому: {q}
{p}, who was to keep it shut, let {q} read what lies in the old chest and gave them {t} | {p~должен} был держать сундук закрытым, но {p~дал} прочесть, что в нём. Кому: {q}. С собой: {t}
{p} saw that {q} read old writing: {t} | {p~увидел}, что {q} читает старые письмена: {t}
{p} heard that {q} read old writing: {t} | {p~услышал}, что {q} читает старые письмена: {t}
{p} saw that {q} worked an old art: {b} | {p~увидел}, как {q} творит старое искусство «{b}»
{p} heard that {q} worked an old art: {b} | {p~услышал}, что {q} творит старое искусство «{b}»
{p} saw that {q} touched an old thing: {t} | {p~увидел}, что {q} трогает старую вещь: {t}
{p} heard that {q} touched an old thing: {t} | {p~услышал}, что {q} трогает старую вещь: {t}
{p} forbade {q} to read old writing | {p~запретил} читать старые письмена. Кому: {q}
{p} forbade {q} to touch old things | {p~запретил} трогать старые вещи. Кому: {q}
{p} forbade {q} to work {b} | {p~запретил} старое искусство «{b}». Кому: {q}
{p} knew that {q} had broken the rule about old things, and let it be | {p~узнал}, что {q} нарушает правило о старых вещах, и {p~промолчал}
{p} saw {q} open the old chest for {r} and told nobody | {p~увидел}, как {q} открывает старый сундук, и никому не {p~сказал}. С кем: {r}
{p} was put out of {g} for opening the old chest to {q} | {p~потерял} место в круге «{g}»: старый сундук был открыт для чужих глаз. Для кого: {q}
{p} went to forbid {q} the old things and stayed to listen | {p~пришёл} запретить старые вещи, а {p~остался} слушать. Говорит {q}
{p} gave up {t} to {q}, and it was shut away | {p~отдал} находку, и её заперли: {t}. Кому: {q}
{p} would not give {t} to {q} | {p~отказался} отдать находку: {t}. Просит {q}
{p} said something in the old tongue as it died, and {q} heard it | {p}: последние слова на старом языке. Слышит {q}
Nobody alive knows {b} any more, the old art of how to {x} | Больше никто из живых не знает старого искусства «{b}»: {x}
looking among old stones | бродит среди старых камней
puzzling over old signs | разбирает старые знаки
They do everything as you do, and it does not come to them. | Они делают всё так же, как вы, но у них не выходит.
turning over an old thing | вертит в руках старую вещь
standing very still with one hand out | стоит неподвижно, вытянув руку
holding out a hand | протягивает руку
showing somebody something quietly | тихо что-то показывает
talking about old things | говорит о старых вещах
bent over an old thing | склонился над старой вещью
speaking gravely with somebody | серьёзно с кем-то говорит
opening something | что-то открывает
That is no word of the old writing. | Такого слова в старых письменах нет.
reading by a small light | читает при слабом огне
go to an old place and see what lies there | пойти к старому месту и посмотреть, что там лежит
sit over old writing and try to make out what it says | сидеть над старыми письменами и разбирать, что там сказано
try an old art you have learned, where nobody looks | попробовать выученное старое искусство, пока никто не видит
use an old art you know where it is needed | применить старое искусство там, где оно нужно
show somebody you trust an old art you know | показать старое искусство тому, кому доверяешь
write down how an old art is done | записать, как делают старое искусство
sit together with others who wonder about the old age | посидеть с теми, кому тоже интересен старый век
work on an old machine until it runs, or make another like it | возиться со старой машиной, пока не заработает, или сделать такую же
speak with somebody who has broken the rule about old things | поговорить с тем, кто нарушил правило о старых вещах
show a friend what lies in the old chest, against the rule | показать другу, что лежит в старом сундуке, вопреки правилу
read in the old books you keep shut | читать старые книги, которые держишь под замком
`;
