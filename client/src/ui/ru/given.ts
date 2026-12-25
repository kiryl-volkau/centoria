// What people receive at the giving, in Russian: the engine puts these phrases together from its stock. In the phrases {1} and {2} are the changing words, found in WORDS, or numbers.
// What a mind invented is not here and goes the way of everything that people name themselves.
const WORDS: Record<string, string> = {
  'a round loaf': 'круглый хлеб', loaf: 'хлеб', 'a bowl of thick soup': 'миска густой похлёбки', soup: 'похлёбка', 'a comb of honey': 'соты с мёдом', honey: 'мёд', 'a white cheese': 'белый сыр', cheese: 'сыр', 'baked roots': 'печёные коренья', roots: 'коренья', 'dried pears': 'сушёные груши', pears: 'груши', 'a warm oat cake': 'тёплая овсяная лепёшка', cake: 'лепёшка', 'smoked fish': 'копчёная рыба', fish: 'рыба', nuts: 'орехи',
  greens: 'зелень', grain: 'зерно', flax: 'лён', birch: 'берёза', pine: 'сосна', bush: 'куст', hen: 'курица', cat: 'кошка', dog: 'собака', goat: 'коза',
  jar: 'кувшин', 'slow and soft': 'медленный и тихий',
  red: 'красный', blue: 'синий', green: 'зелёный', yellow: 'жёлтый', white: 'белый', black: 'чёрный', golden: 'золотой', grey: 'серый', brown: 'бурый', deep: 'низкий', high: 'высокий', slow: 'медленный', quick: 'быстрый',
  'a bell': 'колокол', bell: 'колокол', 'a drum': 'барабан', drum: 'барабан', thunder: 'гром', 'a cry': 'крик', cry: 'крик', 'a creaking door': 'скрип двери', creak: 'скрип', 'a splash': 'всплеск', splash: 'всплеск',
  'a length of rope': 'моток верёвки', rope: 'верёвка', 'a woollen blanket': 'шерстяное одеяло', blanket: 'одеяло', 'a wooden doll': 'деревянная кукла', doll: 'кукла', 'a clay bowl': 'глиняная миска', bowl: 'миска', 'a flute': 'флейта', flute: 'флейта', 'a basket': 'корзина', basket: 'корзина', 'a candle lantern': 'фонарь со свечой', lantern: 'фонарь', 'an armful of firewood': 'охапка дров', firewood: 'дрова', 'a needle': 'игла', needle: 'игла', 'a bucket': 'ведро', bucket: 'ведро', 'a bundle of dried herbs': 'пучок сухих трав', herb: 'травы', 'a sheet of paper': 'лист бумаги', sheet: 'бумага', 'a broom': 'метла', broom: 'метла', 'a plank': 'доска', plank: 'доска',
  'half as large': 'вдвое меньше', 'half as large again': 'в полтора раза больше', clear: 'ясно', rain: 'дождь', fog: 'туман', still: 'безветрие', snow: 'снег', 'the clouds go away': 'разогнать тучи', 'it rain': 'вызвать дождь', 'fog rise': 'поднять туман', 'the wind lie down': 'унять ветер', 'snow fall': 'вызвать снег',
  weaving: 'ткачество', smithing: 'кузнечное дело', joining: 'работа по дереву', cooking: 'кухня', growing: 'земледелие', fishing: 'рыбная ловля', shaping: 'гончарное дело', music: 'музыка', care: 'уход за больными', writing: 'письмо', archery: 'стрельба из лука', herding: 'пастушье дело', cloth: 'ткань', iron: 'железо', wood: 'дерево', food: 'еда', plants: 'растения', 'the sea': 'море', clay: 'глина', sound: 'звук', 'the sick': 'больные', letters: 'буквы', 'the bow': 'лук', animals: 'звери',
  'a stone or a log': 'камень или бревно', 'a loaf of bread': 'хлеб', 'a sheet of cloth': 'кусок ткани', 'a blanket': 'одеяло', 'a clay lump': 'ком глины', 'a jar': 'кувшин', 'a cut block of stone': 'тёсаный камень', 'a felled log': 'бревно', 'a lump of clay': 'ком глины', 'a piece of iron': 'кусок железа',
  'a grey four-legged beast': 'серый четвероногий зверь', 'a black winged beast': 'чёрный крылатый зверь', 'a brown horned beast': 'бурый рогатый зверь', air: 'воздух', heat: 'тепло', bond: 'связь', echo: 'отзвук', 'the wind': 'ветер', warmth: 'тепло', 'what holds things together': 'то, что держит вещи вместе',
};
const PHRASES = `Something to eat: {1} | Еда: {1}
make {1} lie in front of them where there was nothing | создавать перед собой из ничего: {1}
{1} lies on the altar, and nobody has put it there | на алтаре лежит {1}, хотя никто не клал
Warm air | Тёплый воздух
make everybody within a few steps of them warm | согревать всех в нескольких шагах от себя
the frost and the damp go out of the clothes of everybody close by | из одежды у всех, кто рядом, уходят сырость и холод
Lamps | Огни
make every lamp and hearth around them catch light | зажигать вокруг себя все лампы и очаги
all the lamps nearby light up at the same moment | разом загораются все лампы вокруг
Mending | Починка
make a worn or broken thing whole by touching it | одним касанием делать сломанную вещь целой
a cracked bowl on the altar closes until no crack is left | трещина на чаше у алтаря сходится, пока не исчезает совсем
A handful of {1} | Горсть из земли: {1}
make ripe {1} grow out of bare earth | выращивать спелое прямо из голой земли: {1}
green shoots stand between the stones of the floor | между камнями пола стоят зелёные ростки
A grown {1} | Взрослое растение: {1}
make a full grown {1} stand where nothing stood | поднимать на пустом месте взрослое растение: {1}
the smell of leaves and wet bark fills the place | пахнет листвой и мокрой корой
No more thirst | Конец жажде
take away somebody’s thirst with a hand on their shoulder | утолять чужую жажду, положив руку на плечо
water stands in beads on everything around the altar | всё вокруг алтаря покрывают капли воды
Another’s hunger | Чужой голод
take somebody’s hunger into their own body | забирать чужой голод себе
those who stand close feel as if they had eaten | те, кто стоит близко, чувствуют себя сытыми
Another’s tiredness | Чужая усталость
take somebody’s tiredness into their own body | забирать чужую усталость себе
the oldest people there straighten their backs | самые старые распрямляют спины
Another’s cold | Чужой холод
take the cold out of somebody and carry it themselves | забирать чужой холод и нести его в себе
breath hangs white over the altar | над алтарём белым паром стоит дыхание
A {1} out of nothing | Живое из ничего: {1}
make a living {1} stand before them | создавать перед собой живое: {1}
a {1} is heard, and there is none | слышен голос: {1}. Но рядом никого нет
Own light | Свой свет
make their own body give light for some hours | несколько часов светиться всем телом
light comes through the skin of their hands | сквозь кожу рук проходит свет
Cloth turns {1} | Цвет ткани: {1}
make somebody’s clothes turn {1} | менять цвет чужой одежды: {1}
every cloth near the altar is {1} for a breath and then as before | на один вздох вся ткань у алтаря меняет цвет ({1}), потом всё как прежде
Hair turns {1} | Цвет волос: {1}
make their hair grow {1} whenever they want | по желанию менять цвет своих волос: {1}
their hair moves though there is no wind | волосы шевелятся, хотя ветра нет
A {1} voice | Другой голос: {1}
speak in a {1} voice that is not theirs, and drop it again | говорить не своим голосом ({1}) и снова своим
somebody’s humming is heard from all four corners | из всех четырёх углов слышно чьё-то пение без слов
The sound of {1} | Звук издали: {1}
make {1} sound from any place they look at | вызывать звук там, куда падает взгляд: {1}
{1} is heard, close by, and nothing there made it | совсем рядом слышен звук ({1}), а звучать нечему
Out of nothing: {1} | Из ничего: {1}
make {1} lie before them where there was nothing | создавать перед собой из ничего: {1}
Waking | Пробуждение
wake anybody, however deep they sleep, and leave them rested | будить любого, как бы крепко он ни спал, и отдохнувшим
nobody there feels tired any more | усталости больше никто не чувствует
Flames go out | Огонь гаснет
put out every flame around the place they look at | гасить всё пламя там, куда падает взгляд
every light goes out, and comes back | все огни гаснут и загораются снова
Things grow or shrink | Большое и малое
make a thing {1} as it was | менять размер вещи: {1}
the bowl on the altar is not as large as it was | чаша на алтаре уже не того размера
Ripening | Созревание
make plants shoot up and ripen around them | заставлять растения вокруг себя расти и зреть
a dry branch on the altar breaks into leaf | сухая ветка на алтаре выпускает листья
Closing wounds | Чужие раны
close a wound by laying their hands on it | закрывать рану, положив на неё руки
an old scar on somebody in the first row is gone | у кого-то в первом ряду исчез старый шрам
Own wounds close | Свои раны
make their own wounds close when they want it | закрывать собственные раны по желанию
the small cuts on their hands close | мелкие порезы на руках затягиваются
Sleep at a word | Сон по слову
make somebody fall asleep where they stand | усыплять человека там, где он стоит
the smallest children in the crowd are asleep | самые маленькие дети в толпе уснули
One step | Один шаг
be somewhere else from one moment to the next, within sight or at home | в один миг оказываться в другом месте, на виду или дома
they stand at the altar, then at the door, and nobody saw them walk | только что у алтаря, и вот уже у двери, а пути никто не видел
It comes to the hand | Вещь идёт в руки
make a thing they can see be beside them at once | мгновенно переносить к себе вещь, которая на виду
a stone from the path lies on the altar | на алтаре лежит камень с дороги
Four people’s strength | Сила четверых
be as strong as four people for an hour or two | час или два иметь силу четверых
the altar moves by a hand’s width under their palms | алтарь сдвигается под ладонями
Quick feet | Быстрые ноги
run and walk three times as fast as others for an hour | целый час ходить и бегать втрое быстрее других
dust stands behind them before anybody saw a step | позади уже стоит пыль, а шага никто не заметил
Lent strength | Сила взаймы
make somebody else tireless and strong for some hours | на несколько часов делать другого сильным и неутомимым
those who hold hands in the crowd feel a pull | те, кто держится за руки в толпе, чувствуют рывок
Small as a cat | Ростом с кошку
shrink until they are no taller than a cat, for an hour | на час становиться ростом с кошку
their shadow on the wall is the size of a hand | тень на стене не больше ладони
Walking on the sea | По морю пешком
walk on water as on a floor for some hours | несколько часов ходить по воде, как по полу
their feet leave wet prints on dry stone | на сухом камне остаются мокрые следы
A blow without a hand | Удар без руки
throw somebody back without touching them | отбрасывать человека, не касаясь его
the first row is pushed half a step back | первый ряд отбрасывает на полшага назад
A pull without a hand | Рывок без руки
pull somebody towards them from afar | притягивать к себе человека издали
coats and hair blow towards the altar | одежду и волосы у всех тянет к алтарю
The sky: {1} | Небо: {1}
make {1} over the whole land for some hours | на несколько часов над всей землёй: {1}
everybody looks up, and the sky has changed | все смотрят вверх, а небо уже другое
Hands that know {1} | Умелые руки: {1}
lay their hands on somebody’s hands so that theirs know {1} | передавать умение, положив ладони на чужие руки: {1}
their hands move by themselves as if at work with {1} | руки сами движутся, как за работой. Под ними будто бы {1}
A small {1} creature | Маленькое существо: {1} цвет
call a small {1} creature that goes with them for a day | вызывать маленькое существо, которое ходит рядом целый день, цвет: {1}
something small and {1} looks out from behind the altar | из-за алтаря выглядывает кто-то маленький, цвет: {1}
It is gone | Было и нет
make a thing be gone for good by touching it | одним касанием убирать вещь навсегда
the bowl on the altar is gone | чаши на алтаре больше нет
One thing into another: {1} | Одно в другое: {1}
turn {1} into {2} | превращать вещи. Было: {1}. Стало: {2}
what lay on the altar is something else now | на алтаре лежит уже совсем другая вещь
The knell | Погребальный звон
hear a bell the moment somebody dies, wherever it is, and so does everybody near them | слышать колокол, когда кто-то умирает, где бы это ни было. Слышат и все, кто рядом
a bell is heard once from under the ground | из-под земли один раз слышен колокол
No need of rest | Без отдыха
go without rest for a day and a night | сутки обходиться без отдыха
they breathe once, slowly, and look as after a long sleep | один медленный вдох, и лицо как после долгого сна
Out of the ground: {1} | Из земли: {1}
draw {1} out of the ground | доставать из земли: {1}
{1} stands before the altar | перед алтарём появляется {1}
A whole room healed | Исцеление для всех
heal everybody who stands close to them at once | исцелять разом всех, кто стоит рядом
nobody in the first rows has any pain | в первых рядах ни у кого ничего не болит
Twice the height | Вдвое выше
grow to twice their height for an hour, with strength to match | на час становиться вдвое выше и настолько же сильнее
their shadow stands over the whole wall | тень закрывает всю стену
Unseen | Без следа для глаз
be seen by nobody for an hour | на час становиться невидимым для всех
for a breath nobody stands at the altar at all | на один вздох у алтаря никого нет
Nothing harms them | Ничто не ранит
make somebody whom they touch, or themselves, safe from every harm for some hours | на несколько часов укрывать себя или другого от любого вреда
a falling candle stops against the air | падающая свеча останавливается в воздухе
Wounds from afar | Раны издали
wound somebody they can see without touching them | ранить того, кто на виду, не касаясь его
a line opens in the stone of the altar | по камню алтаря проходит трещина
Fire from the ground | Огонь из земли
make fire spring up from the ground at a place they look at | поднимать огонь из земли там, куда падает взгляд
a flame stands on the bare stone | на голом камне стоит пламя
Storm | Буря
call a storm over the land | призывать бурю на всю землю
thunder answers from a clear sky | с ясного неба отвечает гром
Everybody sleeps | Все спят
make everybody around them fall asleep at once | усыплять сразу всех вокруг
the first two rows sway and catch hold of each other | первые два ряда шатаются и хватаются друг за друга
A {1} guardian | Страж: {1} цвет
call a tall {1} creature that guards the place where they stand for a night | вызывать высокое существо, которое ночь сторожит это место, цвет: {1}
something tall and {1} stands behind them and is gone again | позади встаёт кто-то высокий и снова исчезает, цвет: {1}
Another shape | Другой облик
become {1} for two hours and then be themselves again | на два часа менять облик, потом возвращать свой: {1}
what kneels at the altar throws the shadow of a beast | от того, кто стоит у алтаря на коленях, падает тень зверя
Back to what they were | Вернуть себя
give a creature that was once a person their own body again | возвращать существу, которое было человеком, его тело
an animal somewhere outside speaks one word | где-то снаружи зверь произносит одно слово
Come here | Иди сюда
make somebody whose name they say be beside them at once | мгновенно переносить к себе того, чьё имя названо
somebody from the last row stands in the first | кто-то из последнего ряда стоит в первом
Years given | Отданные годы
take five years off somebody and put them on themselves | снимать с человека пять лет и забирать их себе
the hair of the oldest there is darker by a shade | волосы самых старых чуть потемнели
A whole field | Целое поле
make everything that grows within a stone’s throw ripen at once | сразу доводить до спелости всё, что растёт вокруг
every seed in every pocket has sprouted | во всех карманах проросли семена
The dead come back | Мёртвые возвращаются
call somebody dead back to life at their grave or their body | возвращать мёртвых к жизни у могилы или у тела
the names of the dead are heard, one after the other, very low | очень тихо, одно за другим, слышны имена умерших
Into a beast | В зверя
turn somebody grown into a beast for a day | на день превращать взрослого человека в зверя
every animal in the village cries out | кричат все звери в деревне
Young again | Снова молодость
make somebody old young again | возвращать старым молодость
everybody there sees their own hands as they were at twenty | каждый видит свои руки такими, как в двадцать лет
Giving a gift: {1} | Дар другому: {1}
wake in somebody a gift over {1} that they never had | пробуждать в другом дар, которого не было. Над чем: {1}
everybody feels something stir in them, and lie down again | каждый чувствует, как внутри что-то шевельнулось и снова улеглось
It comes only in the dark. | Получается только в темноте.
It comes only by daylight. | Получается только при свете дня.
It comes only under the open sky. | Получается только под открытым небом.
It comes only when their hands are empty. | Получается, только когда руки пусты.
It comes only when no more than one other person is near. | Получается, только когда рядом не больше одного человека.
It comes only when they have not eaten for a while. | Получается только на пустой желудок.
It costs nothing but strength. | Кроме сил, это ничего не стоит.
Whoever is brought back becomes a creature after {1} years. It wakes in the dark and kills grown people, never the one who called it back. After three dead, or two years, it lies down for good. | Возвращённый через столько лет становится чудовищем: {1}. Оно просыпается в темноте и убивает взрослых, но никогда того, кто его вернул. После трёх убитых или через два года оно ложится навсегда.
Whoever is brought back lives for {1} years and then falls dead again. | Возвращённый живёт столько лет, а потом снова падает замертво: {1}.
The wound opens again {1} days later. | Рана открывается снова, дней спустя: {1}.
Every third time, {1} days later, a wound opens on the bearer. | Каждый третий раз на самом хозяине дара открывается рана, дней спустя: {1}.
Every {o} time the bearer falls asleep for {2} hours and nothing wakes them. | Каждый {o} раз хозяин дара засыпает так, что его не разбудить, часов: {2}.
Every {o} time the bearer grows three years older at once. | Каждый {o} раз хозяин дара сразу стареет на три года.
The {o} time all colour goes out of the bearer’s hair and eyes and never comes back. | На {o} раз волосы и глаза хозяина дара теряют цвет навсегда.
Every {o} time the bearer grows three centimetres shorter. | Каждый {o} раз хозяин дара становится ниже на три сантиметра.
The {o} time the bearer’s voice is gone and another, much lower one is there for good. | На {o} раз голос хозяина дара пропадает, и навсегда остаётся другой, намного ниже.
Every {o} time a small fire breaks out near the bearer {2} days later. | Каждый {o} раз рядом с хозяином дара сам собой загорается огонь, дней спустя: {2}.
Every {o} time a storm comes over the land a day later. | Каждый {o} раз через день приходит буря.
Every {o} time all strength goes out of somebody close to the bearer. | Каждый {o} раз силы покидают кого-то из близких.
Every {o} time nobody can see the bearer for a day. | Каждый {o} раз хозяина дара целый день никто не видит.
The {o} time the bearer begins to shine, for a whole year, awake or asleep. | На {o} раз хозяин дара начинает светиться, целый год, во сне и наяву.
What was made is gone again after {1} years, wherever it is by then. | Созданное исчезает, где бы оно ни было, лет спустя: {1}.
Each time the same sort of thing vanishes from somebody else in the village. | Каждый раз такая же вещь пропадает у кого-то ещё в деревне.
It comes {1} times and then never again. | Получится столько раз, и больше никогда: {1}.
Every {o} time the bearer’s body is empty an hour later, as after days without food and drink. | Каждый {o} раз через час тело хозяина дара пусто, как после многих дней без еды и воды.
The {o} time the bearer’s hands forget the craft they knew best. | На {o} раз руки хозяина дара забывают ремесло, которое знали лучше всего.
Every {o} time, {2} days later, something comes out of the dark at the place where it was done. It stays one night and goes for people. | Каждый {o} раз туда, где это было сделано, из темноты кто-то приходит, дней спустя: {2}. Он остаётся на одну ночь и бросается на людей.
Every {o} time plants near the place die. | Каждый {o} раз рядом гибнут растения.
From the {o} time on a bell sounds every fourth night wherever the bearer is. | Начиная с раза номер {1} каждую четвёртую ночь рядом с хозяином дара звонит колокол.
Whoever it was done to sleeps for a day and a night {1} days later. | Тот, с кем это сделали, засыпает на сутки, дней спустя: {1}.
The {o} person it is done to speaks with a much lower voice from then on. | Тот, с кем это сделали по счёту номер {1}, с тех пор говорит намного ниже.
When the bearer dies, the last two it was done to are struck down with a wound. | Когда хозяин дара умирает, у двух последних, с кем он это делал, открывается рана.
When the bearer dies, everybody it was ever done to is struck down with a wound, ten at most. | Когда хозяин дара умирает, у всех, с кем он это делал, открывается рана. Таких не больше десяти.
Every {o} time the bearer’s body goes cold and stays cold through the next night. | Каждый {o} раз тело хозяина дара холодеет и не согревается до следующего утра.
After every {o} time the bearer finds no rest for three nights. | После каждого раза с номером, кратным {1}, хозяин дара три ночи не находит покоя.
A wound opened on your own body. Nothing had touched you. | На собственном теле открылась рана, хотя ничего не касалось.
You fell asleep where you stood and slept much longer than a night. | Сон пришёл прямо на ногах и длился намного дольше ночи.
You became three years older from one moment to the next. | В один миг прибавилось три года.
Your hair went white in one night. | За одну ночь волосы побелели.
You are shorter than you were. | Рост стал меньше, чем был.
Your own voice did not come back. Another one is there. | Свой голос не вернулся. Вместо него другой.
Fire sprang up a few steps from you, and nobody had lit it. | В нескольких шагах вспыхнул огонь, а никто не зажигал.
A storm came up out of a quiet sky the day after. | На следующий день с тихого неба пришла буря.
For a whole day nobody saw you, though you had not wished it. | Целый день никто не видел, хотя такого желания не было.
Your body gives light day and night and does not stop. | Тело светится днём и ночью и не гаснет.
Something that you had made out of nothing is gone again. | Одна из вещей, созданных из ничего, исчезла.
Something of the same sort is missing in another house. | В чужом доме пропала такая же вещь.
It has not come back since the last time. | С последнего раза больше не получается.
An hour afterwards you were starving, though you had eaten. | Через час пришёл страшный голод, хотя еда была.
Your hands no longer know the work they knew best. | Руки забыли работу, которую знали лучше всего.
Something came out of the dark to the place where you had done it. | Туда, где это было сделано, из темноты кто-то пришёл.
Plants died around the place where you had done it. | Вокруг того места погибли растения.
A bell sounds at night where you are. There is no bell. | По ночам рядом звонит колокол, которого нет.
The cold went into your bones, and no fire helped for hours. | Холод вошёл в кости, и часами не помогал никакой огонь.
You were as tired in the morning as before you lay down. | Утром усталость такая же, как перед сном.
It empties you, and it is slow to return. | Это отнимает все силы и возвращается нескоро.
You have not done it yet. | Попробовать это ещё не пришлось.
You have done it once. | Пока это было один раз.
You have done it a few times. | Это было уже несколько раз.
You have done it many times. | Это было уже много раз.`;
const nth = (n: string): string => n + '-й';
/** What somebody can do is told to them as yours and of them as theirs. Both are one phrase here. */
const either = (s: string): string => s.replace(/\b(?:your|their)self\b|\b(?:yourself|themselves)\b/g, '~self').replace(/\b(?:yours|theirs)\b/g, '~s').replace(/\b(?:your|their)\b/g, '~r').replace(/\b(?:you|they|them)\b/g, '~');
interface Phrase { test: RegExp; slots: string[]; ru: string }
const escape = (s: string): string => s.replace(/[.*+?^$()|[\]\\]/g, '\\$&'), whole = new Map<string, string>(), open: Phrase[] = [];
for (const l of PHRASES.split('\n')) {
  const i = l.indexOf(' | '), en = l.slice(0, i), ru = l.slice(i + 3), slots = [...en.matchAll(/\{(\w)\}/g)].map((m) => m[1]!); if (!slots.length) { whole.set(either(en), ru); continue; }
  open.push({ test: new RegExp('^' + escape(either(en)).replace(/\{o\}/g, '(\\d+)(?:st|nd|rd|th)').replace(/\{\d\}/g, '(.+?)') + '$', 's'), slots, ru });
}
/** The Russian of such a phrase, or nothing if it is not one of them. */
export function given(said: string): string | undefined {
  const en = either(said), own = whole.get(en) ?? whole.get(en.charAt(0).toUpperCase() + en.slice(1)); if (own !== undefined) return own;
  for (const q of open) {
    const m = q.test.exec(en); if (!m) continue; let good = true; const parts: Record<string, string> = {}; q.slots.forEach((k, i) => { const x = m[i + 1]!; if (k === 'o') { parts.o = nth(x); parts['1'] = x; } else { const w = /^\d+$/.test(x) ? x : WORDS[x] ?? WORDS[x.toLowerCase()] ?? WORDS[x.replace(/^an? /, '')]; if (w === undefined) good = false; else parts[k] = w; } });
    if (good) return q.ru.replace(/\{(\w)\}/g, (_, k: string) => parts[k] ?? '');
  }
  // Several of them in one breath: when it comes, what it takes, how often it was done.
  const l = said.split(/(?<=\.) (?=It comes |It empties |You have )/); if (l.length > 1) { const all = l.map(given); if (all.every((x) => x !== undefined)) return all.join(' '); }
  const can = /^You can (.+)\.$/.exec(said), what = can && given(can[1]!); if (what) return 'Вы можете ' + what + '.';
  return undefined;
}
/** The sentences of the rite itself, in the form of templates.ts. O is one of the phrases above. */
export const GIVEN = `# The giving
A light stands over {l}. In the evening {P} are to receive something there | Над местом «{l}» стоит свет. Вечером там что-то получат: {P}
A light stands over {l}. In the evening {P} is to receive something there | Над местом «{l}» стоит свет. Вечером там что-то получит: {P}
The village gathered at {l} | Деревня собралась: {l}
{p} received something at the altar: {O} | {p~получил} дар у алтаря: {O}
{p} received something at the hands of the light, away from the church: {O} | {p~получил} дар от света, вдали от церкви: {O}
{p} stood in the door of {l} for the village to see | {p~вышел} к деревне в открытые двери: {l}
{p} stood before the stone of {l} for the village to see | {p~встал} у камня перед всей деревней: {l}
{p} did not come. The light left {l} and went to where they were | {p} не {p~пришёл}. Свет оставил место «{l}» и нашёл {p.a} сам
The giving at {l} was over | Наделение закончилось: {l}
A visitor received something at the altar: they can {O} | Гость получил дар у алтаря: {O}
{p} did what they were given to do: {O} | {p~применил} то, что было дано у алтаря: {O}
{p} reached for what they were given, and it did not come | {p~попробовал} то, что было дано у алтаря, но ничего не вышло
What {p} was given had its price | За дар {p.g} пришла расплата
going to the giving | идёт на наделение
at the giving | на наделении
standing beside the altar | стоит у алтаря
waiting beside the altar | ждёт у алтаря
holding the giving | ведёт наделение
kneeling at the altar | стоит на коленях у алтаря
at the altar | у алтаря
looking at their own hands | смотрит на свои руки
standing before the village | стоит перед всей деревней
{p}, whom you called back, has become a creature. | {p} теперь чудовище. К жизни {p:его|её|их} вернули вы.
{p}, whom you called back, is dead again. | {p} снова {p:мёртв|мертва|мертвы}. К жизни {p:его|её|их} вернули вы.
{p} is wounded again. You had closed a wound of theirs before. | У {p.g} снова рана. Когда-то вы её закрыли.
{p} could hardly stand a few hours afterwards. | Через несколько часов {p} едва {p~стоял}.
{p} fell asleep and did not wake for a day. You had used it on them before. | {p~уснул} и сутки не {p~просыпался}. Раньше вы испытали это на {p.p}.
{p} speaks with another voice since you did it. | {p} с тех пор говорит другим голосом.
{p} was wounded the moment you died. | {p~получил} рану в миг вашей смерти.
# What people themselves are told of it
When somebody turns sixteen, a light stands over {l}, the village gathers there at dusk, and at the altar they receive something that only they can do. This is called the giving. | Когда кому-то исполняется шестнадцать, над местом «{l}» стоит свет, в сумерках там собирается деревня, и у алтаря человек получает то, что умеет только он. Это называется наделением.
When somebody comes of age, a light stands over {l}, the village gathers there at dusk, and at the altar they receive something that only they can do. This is called the giving. | Когда кто-то становится взрослым, над местом «{l}» стоит свет, в сумерках там собирается деревня, и у алтаря человек получает то, что умеет только он. Это называется наделением.
Tonight you are to step up to the altar at {l}. | Сегодня вечером вам выходить к алтарю. Место: {l}.
You have not stood at that altar yet. | У этого алтаря вы ещё не стояли.
Since dawn a light has been standing over {l}. It was never there before. Inside, a stone altar stands where there was none last night. | С рассвета над местом «{l}» стоит свет. Раньше его никогда не было. Внутри стоит каменный алтарь, которого вчера вечером ещё не было.
Since dawn a light has been standing over {l}. It was never there before. The low stone there is lit from within. | С рассвета над местом «{l}» стоит свет. Раньше его никогда не было. Низкий камень там светится изнутри.
A light has been standing over {l} since dawn, as on every day when somebody is given something there. | С рассвета над местом «{l}» стоит свет, как всякий раз в день наделения.
Everybody of sixteen or more woke knowing the same thing: whoever goes to that altar at dusk once in their life receives something there that is theirs alone. Those who turn sixteen are called to it. | Все, кому уже есть шестнадцать, проснулись с одним и тем же знанием: кто раз в жизни придёт в сумерках к этому алтарю, получит там то, что будет только у него. Тех, кому исполняется шестнадцать, туда зовут.
Everybody who is grown woke knowing the same thing: whoever goes to that altar at dusk once in their life receives something there that is theirs alone. Those who come of age are called to it. | Все взрослые проснулись с одним и тем же знанием: кто раз в жизни придёт в сумерках к этому алтарю, получит там то, что будет только у него. Тех, кто становится взрослым, туда зовут.
{p} is sixteen, and it is for that that the light stands there today. | {p.d} исполнилось шестнадцать, и поэтому сегодня там стоит свет.
{P} are sixteen, and it is for them that the light stands there today. | Сегодня свет стоит там ради тех, кому исполнилось шестнадцать: {P}.
{p} is of age, and it is for that that the light stands there today. | {p} теперь {p:взрослый|взрослая|взрослые}, и поэтому сегодня там стоит свет.
{P} are of age, and it is for them that the light stands there today. | Сегодня свет стоит там ради тех, кто стал взрослым: {P}.
You are sixteen. The light over {l} stands there for you. This evening, before the whole village, something will be given to you at the altar. Nobody knows what it will be. | Вам шестнадцать. Свет над местом «{l}» стоит там ради вас. Сегодня вечером, перед всей деревней, вы получите у алтаря что-то своё. Что это будет, никто не знает.
You are of age. The light over {l} stands there for you. This evening, before the whole village, something will be given to you at the altar. Nobody knows what it will be. | Детство позади. Свет над местом «{l}» стоит там ради вас. Сегодня вечером, перед всей деревней, вы получите у алтаря что-то своё. Что это будет, никто не знает.
This evening you could step up to the altar too. | Сегодня вечером к алтарю можно выйти и вам.
From {l} comes the sound of the bell. The light over it has come down to the roof, and people are going there. | Слышен колокол, место: {l}. Свет опустился там до самой крыши, и люди идут туда.
From {l} comes the sound of a drum. The light over it has come down to the stone, and people are going there. | Слышен барабан, место: {l}. Свет опустился там до самого камня, и люди идут туда.
You are the one who stands beside the altar tonight. {p} is to step up. | Сегодня вечером ваше место рядом с алтарём. К нему выйдет {p}.
You are the one who stands beside the altar tonight. {P} are to step up. | Сегодня вечером ваше место рядом с алтарём. К нему выйдут: {P}.
It is your turn. The way to the altar is free. | Ваша очередь. Дорога к алтарю свободна.
Light fell on you. At the same moment {O}. | Свет упал на вас. В тот же миг {O}.
In your sleep light fell on you. | Во сне свет упал на вас.
Nobody steps up. The light leaves {l} and goes away over the roofs, {w}. | Никто не выходит. Свет покидает место «{l}» и уходит над крышами, {w}.
You became three years older from one moment to the next. | В один миг прибавилось три года.
Light falls on {p} at the altar. At the same moment {O}. | На {p.a} у алтаря падает свет. В тот же миг {O}.
Light falls on {p}. At the same moment {O}. | На {p.a} падает свет. В тот же миг {O}.
From inside somebody calls out what is to be seen: light on {p}, and {O}. | Изнутри кто-то выкрикивает, что там видно: свет на {p.p}, и {O}.
{p} stands in the open door with that light on them, for everybody to see. | {p} стоит в открытых дверях в этом свете, у всех на виду.
{p} stands before the stone with that light on them, for everybody to see. | {p} стоит перед камнем в этом свете, у всех на виду.
You know since this moment that you can {O}. | С этой минуты вы знаете, что можете {O}.
You know since this moment that you can {O}. {O2} | С этой минуты вы знаете, что можете {O}. {O2}
You can no longer {O}. It does not come any more. | Вы больше не можете {O}. Это больше не приходит.
Since the giving you can {O}. {O2} | Со дня наделения вы можете {O}. {O2}
Since the giving you could {O}. It no longer comes. | Со дня наделения вы могли {O}. Больше это не приходит.
This happened after it: {L} | После этого случилось вот что: {L}
This happened after it, twice: {L} | После этого дважды случилось вот что: {L}
This happened after it, more than twice: {L} | После этого уже не раз случалось вот что: {L}
You did what you were given to do, and it came. | Вы применили то, что получили у алтаря, и всё получилось.
You did what you were given to do, and it came. It was for {p}. | Вы применили то, что получили у алтаря, и всё получилось. Это было для {p.g}.
You reached for it, and it did not come. | Вы попробовали, но ничего не вышло.
Nothing came of it. | Ничего не вышло.
It does not come any more. | Это больше не приходит.
It does not come again so soon. | Так скоро это снова не приходит.
You are too worn out for it. | На это не хватает сил.
You have to be beside them for it. | Для этого надо стоять совсем рядом.
That is too far away. | Это слишком далеко.
That is not in you. | В вас этого нет.
{p} holds out a hand, and nothing happens. | {p} протягивает руку, и ничего не происходит.
what you were given came when you reached for it | дар откликнулся, когда понадобился
what came after you did what you were given to do | то, что пришло вслед за даром`;
