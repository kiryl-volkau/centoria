// What the peoples of a new world are called, know and tell of themselves, see server/peoples.ts and server/board/peoples.ts.
/** Names of councils, halls and things, for the vocabulary of things.ts. */
export const PEOPLE_NAMES = `the Circle of the Lake|Круг озера
the Bench of the Hall|Скамья зала
the Fire Circle|Огненный круг
the Village Table|Деревенский стол
the Moot|Сход
the book of customs|книга обычаев
a book of songs|книга песен
a book of old tales|книга старых сказаний
a worn handbook|потрёпанный справочник
a box of dried fish|ящик вяленой рыбы
a tub of salted greens|кадка солёной зелени
the leaf hall|лиственный зал
the quiet grove|тихая роща
the stone hall|каменный зал
the stone of names|камень имён
the long fire hall|длинный дом огня
the ring of stones|кольцо камней
a long bow of pale wood|длинный лук из светлого дерева
a slender spear|тонкое копьё
an iron-headed hammer|молот с железным бойком
a round shield with a boss|круглый щит с железной шишкой
a heavy spear|тяжёлое копьё
a club bound with hide|дубина, обтянутая кожей
a plain sword|простой меч
a wooden shield|деревянный щит`;

const EVENTS: [string, string][] = [
  ['{p} planted the ring of old trees and lived to see it close overhead, {n} years before the count began', '{p} сажает кольцо старых деревьев и доживает до дня, когда кроны смыкаются. Это было за {n} {n:год|года|лет} до начала счёта лет'],
  ['The lake froze to its floor {n} years before the count began, and {p} sang on the ice until it broke', 'За {n} {n:год|года|лет} до начала счёта лет озеро промерзает до дна, и {p} поёт на льду, пока он не трескается'],
  ['{p} followed a light into the wood {n} years before the count began and came back forty years later, no older', '{p} уходит в лес за огоньком за {n} {n:год|года|лет} до начала счёта лет и возвращается через сорок лет, без единой новой морщины'],
  ['Fire ran through the eastern wood {n} years before the count began. {p} turned the wind, and never raised a gift again', 'За {n} {n:год|года|лет} до начала счёта лет огонь идёт по восточному лесу. {p} поворачивает ветер и больше никогда не пользуется даром'],
  ['{p} struck warm water deep in the rock {n} years before the count began, and the hall has had it ever since', '{p} находит тёплую воду глубоко в скале за {n} {n:год|года|лет} до начала счёта лет, и с тех пор она есть в зале'],
  ['The roof of the lower gallery came down {n} years before the count began. {p} held the prop until the last were out', 'За {n} {n:год|года|лет} до начала счёта лет рушится кровля нижнего хода. {p} держит крепь, пока не выходят последние'],
  ['{p} and a brother quarrelled over a seam of copper {n} years before the count began and walled up the passage between them', '{p} и брат ссорятся из-за медной жилы за {n} {n:год|года|лет} до начала счёта лет, и ход между ними замуровывают'],
  ['{p} counted every stone of the hall, {n} years before the count began, and found one more than there should be', '{p} пересчитывает все камни зала за {n} {n:год|года|лет} до начала счёта лет, и одного оказывается больше, чем должно быть'],
  ['The springs failed {n} years before the count began. {p} led the herds across the salt flat and lost none', 'За {n} {n:год|года|лет} до начала счёта лет иссякают родники. {p} проводит стада через солончак и никого не теряет'],
  ['{p} lost a fight in the ring {n} years before the count began, laughed first, and was chosen to stand at the fire', '{p} проигрывает бой в кругу за {n} {n:год|года|лет} до начала счёта лет, смеётся раньше всех, и за это круг ставит {p.a} у огня'],
  ['In a hungry year, {n} years before the count began, {p} gave away the last goat, and was fed by everybody until old age', 'В голодный год, за {n} {n:год|года|лет} до начала счёта лет, {p} отдаёт последнюю козу, и до самой старости {p.a} кормят все'],
  ['{p} went down to the misty water {n} years before the count began and brought back a blue stone and no words about it', '{p} спускается к туманной воде за {n} {n:год|года|лет} до начала счёта лет и приносит синий камень, а рассказывать ничего не хочет'],
  ['High water stood in the houses {n} years before the count began, and {p} rowed from roof to roof with bread', 'За {n} {n:год|года|лет} до начала счёта лет вода стоит в домах, и {p} плавает от крыши к крыше с хлебом'],
  ['{p} built the first boat here {n} years before the count began and it sank, and the second did not', '{p} строит здесь первую лодку за {n} {n:год|года|лет} до начала счёта лет, и она тонет, а вторая нет'],
  ['{p} went to look for land beyond the hills {n} years before the count began and did not come back', '{p} уходит искать землю за холмами за {n} {n:год|года|лет} до начала счёта лет и не возвращается'],
  ['Two families quarrelled over a field {n} years before the count began, until {p} ploughed it for both', 'За {n} {n:год|года|лет} до начала счёта лет две семьи спорят из-за поля, пока {p} не вспахивает его для обеих'],
];
/** The past, once as it stands in the chronicle and once as people tell it, and what everybody there holds true. In the form of templates.ts. */
export const PEOPLED = '# The peoples of a new world\n' + EVENTS.flatMap(([en, ru]) => [en + ' | ' + ru, 'They tell: ' + en + '. | Рассказывают: ' + ru + '.']).join('\n') + `
{p} and the others of the Circle of the Lake sat together until late | {p} и остальные из Круга озера просидели вместе допоздна
{p} and the others of the Bench of the Hall sat together until late | {p} и остальные со Скамьи зала просидели вместе допоздна
{p} and the others of the Fire Circle sat together until late | {p} и остальные из Огненного круга просидели вместе допоздна
{p} and the others of the Village Table sat together until late | {p} и остальные за Деревенским столом просидели вместе допоздна
{p} and the others of the Moot sat together until late | {p} и остальные на Сходе просидели вместе допоздна
Settles what concerns everybody. | Решает то, что касается всех.
Whoever dies is laid under a young tree, and the tree is called by their name as long as it stands. | Кто умер, того кладут под молодым деревом, и дерево носит его имя, пока стоит.
A tree is asked before it is felled, and one waits until the evening for a sign. | Дерево спрашивают, прежде чем рубить, и до вечера ждут знака.
On the longest night everybody sets a small light on the lake, one for each of their dead. | В самую длинную ночь каждый пускает по озеру огоньки, по одному за каждого своего умершего.
Magic that is done in anger comes back to the house it came from. | Магия, сделанная в гневе, возвращается в тот дом, откуда вышла.
A promise is made beside water, because water forgets nothing. | Обещание дают у воды, потому что вода ничего не забывает.
Whoever dies is laid in a chamber of the mountain behind their own stone. The name was cut in it while they lived, and whoever loved them best adds the year. | Кто умер, того кладут в покой внутри горы, за его собственным камнем. Имя на нём высечено ещё при жизни, а год добавляет тот, кто любил сильнее всех.
The mountain gives stone only to whoever says before noon what it is for. | Гора даёт камень только тому, кто до полудня сказал, зачем он нужен.
A debt is paid to the children if the father is dead, and it does not grow less by waiting. | Если отец умер, долг отдают детям, и от ожидания он не становится меньше.
On the day of the first fire the whole hall eats from one kettle, and no quarrel is spoken of. | В день первого огня весь зал ест из одного котла, и о ссорах не говорят.
Work that nobody will ever see has to be the best. | Работа, которую никто никогда не увидит, должна быть самой лучшей.
Whoever eats at the fire is under its shield until the ash is cold. | Кто ест у огня, тот под его щитом, пока не остынет зола.
The dead are carried by those they fought with, and everybody tells one thing the dead did badly and one they did well. | Мёртвых несут те, с кем они дрались, и каждый говорит одно дурное и одно хорошее их дело.
A child belongs to every fire, and nobody asks whose it is when it is hungry. | Ребёнок свой у каждого огня, и никто не спрашивает, чей он, если он голоден.
A quarrel is fought out in the ring before the sun goes down, with bare hands, and afterwards both eat from one bowl. | Ссору решают в кругу до заката, голыми руками, а потом оба едят из одной миски.
The first rain of the year is stood in, all together, without a hood. | Под первым дождём года стоят все вместе, без капюшонов.
Bread that has fallen is picked up and kissed. | Упавший хлеб поднимают и целуют.
The dead are buried near the houses, so that they hear the children. | Мёртвых хоронят рядом с домами, чтобы они слышали детей.
At the harvest the first loaf goes to whoever has the least. | В жатву первый каравай отдают тому, у кого меньше всех.
What is said by the well is known to all by evening. | Что сказано у колодца, к вечеру знают все.
Nobody whistles in a boat. | В лодке не свистят.
The dead are laid with their feet to the sea, so that they can see who comes. | Мёртвых кладут ногами к морю, чтобы они видели, кто плывёт.
On the first calm day of spring every house gives one meal away. | В первый тихий день весны каждый дом отдаёт один обед чужим.
A knot tied in anger will slip. | Узел, завязанный в гневе, развяжется.
I sat by one tree from spring to autumn to learn what visits it. | Я {M~просидел} у одного дерева с весны до осени, чтобы узнать, кто к нему приходит.
A thing I had said in anger was told to me again a hundred years later, word for word. | То, что я {M~сказал} в гневе, мне повторили через сто лет слово в слово.
I saw smoke very far away behind the hills, where nobody lives that we know of. | Я {M~видел} дым очень далеко за холмами, где, насколько мы знаем, никто не живёт.
I lost a song that my mother sang and have looked for it ever since. | Я {M~потерял} песню, которую пела моя мать, и с тех пор её ищу.
I found my grandmother’s mark on the back of a stone that I had come to replace, and left it where it was. | Я {M~нашёл} бабушкин знак на обороте камня, который пора было заменить, и {M~оставил} камень на месте.
For three days we dug towards a knocking behind the rock, and it was only water. | Три дня мы пробивались на стук за скалой, а это была всего лишь вода.
I made a hinge that does not creak, and nobody noticed. That is how I know it is good. | Я {M~сделал} петлю, которая не скрипит, и никто не заметил. Так я и знаю, что она хороша.
I went up to the pass once and saw green land on the other side, with nobody in it that I could see. | Однажды я {M~поднялся} на перевал и {M~увидел} по ту сторону зелёную землю, и никого на ней не было видно.
I broke my word once, over a goat. I paid with two and it still itches. | Однажды я {M~нарушил} слово из-за козы. {M~Отдал} за это двух, а всё ещё зудит.
I carried my brother home over the dry hills, and he complained the whole way. | Я {M~нёс} брата домой через сухие холмы, и он всю дорогу жаловался.
I learned eleven letters and then the harvest came. I still know nine. | Я {M~выучил} одиннадцать букв, а потом началась жатва. Девять ещё помню.
I saw a light on the far ridge for three nights, too steady for one of our fires. | Три ночи я {M~видел} свет на дальнем гребне, слишком ровный для наших костров.
I fell through the ice as a child and remember the sound more than the cold. | В детстве я {M~провалился} под лёд и помню звук лучше, чем холод.
I found a carved stone in the river that nobody here had made. | Я {M~нашёл} в реке резной камень, которого никто здесь не делал.
I burned the bread on the day that mattered most. | Я {M~сжёг} хлеб в самый важный день.
I once walked a whole day towards the hills and turned back when I saw no end of them. | Однажды я целый день {M~шёл} к холмам и {M~повернул} назад, потому что им не было конца.`;

/** What somebody knows about themselves, told to them, in the form of inner.ts. */
export const KIN = `You are one of the Сэйли, whom others call elves. Your ears are long, you hear and see far, and you need little sleep.|Ты из народа сэйли, другие зовут вас эльфами. У тебя длинные уши, ты далеко слышишь и видишь, и сна тебе нужно мало.
Your people grow up slowly and grow old late. A child is grown at thirty-six, and many see four hundred years. Children are rare among you.|Твой народ медленно взрослеет и поздно стареет. Ребёнок вырастает к тридцати шести, и многие доживают до четырёхсот лет. Дети у вас рождаются редко.
Among your own you say "миэ" for thank you, "ай-лин" when you meet and "тихой воды" when you part.|Среди своих говорят «миэ» вместо спасибо, «ай-лин» при встрече и «тихой воды» на прощание.
The way of your people is to let the other finish, to speak calmly and to put a thing in a picture of water, leaves or light.|У твоего народа принято дать другому договорить, говорить спокойно и сравнивать всё с водой, листьями или светом.
You are one of the Бруннар, whom others call dwarves. You are short, broad and heavy, cold troubles you little, and you tire late.|Ты из народа бруннар, другие зовут вас гномами. Ты невысокого роста, в кости широк{|а}, холод тебе почти нипочём, и усталость приходит поздно.
Your people are grown at twenty-six, and many see a hundred and eighty years.|У твоего народа взрослеют к двадцати шести, и многие доживают до ста восьмидесяти.
Among your own you say "хорм" for work well done, "держи кровлю" when you part and "трещина" for a word that was broken.|Среди своих говорят «хорм» о хорошей работе, «держи кровлю» на прощание и «трещина» о нарушенном слове.
The way of your people is to speak dry and exact, to count things, to name the year, and never to take a word back.|У твоего народа принято говорить сухо и точно, всё считать, называть год и никогда не брать слово назад.
You are one of the Рагды, whom others call orcs. You are big and strong, wounds close quickly on you, and you are hungry often.|Ты из народа рагды, другие зовут вас орками. Ты крупн{ый|ая} и сильн{ый|ая}, раны на тебе быстро затягиваются, и есть хочется часто.
Your people are grown at eighteen and old at forty-five. Few see sixty years.|У твоего народа взрослеют к восемнадцати, а к сорока пяти уже стары. До шестидесяти доживают немногие.
Among your own you say "тугар" for a word that is kept, "хо!" when you meet and "ешь с нами" to whoever comes in peace.|Среди своих говорят «тугар» о слове, которое держат, «хо!» при встрече и «ешь с нами» тому, кто пришёл с миром.
The way of your people is to say first what one wants, short and straight to the face, and to laugh loudly.|У твоего народа принято сразу говорить, чего хочешь, коротко и прямо в лицо, и громко смеяться.
You come of two peoples, humans and elves, and have something of both.|В тебе два народа, люди и эльфы, и есть что-то от обоих.
You come of two peoples, elves and humans, and have something of both.|В тебе два народа, эльфы и люди, и есть что-то от обоих.
You come of two peoples, humans and dwarves, and have something of both.|В тебе два народа, люди и гномы, и есть что-то от обоих.
You come of two peoples, dwarves and humans, and have something of both.|В тебе два народа, гномы и люди, и есть что-то от обоих.
You come of two peoples, humans and orcs, and have something of both.|В тебе два народа, люди и орки, и есть что-то от обоих.
You come of two peoples, orcs and humans, and have something of both.|В тебе два народа, орки и люди, и есть что-то от обоих.
You come of two peoples, elves and dwarves, and have something of both.|В тебе два народа, эльфы и гномы, и есть что-то от обоих.
You come of two peoples, dwarves and elves, and have something of both.|В тебе два народа, гномы и эльфы, и есть что-то от обоих.
You come of two peoples, elves and orcs, and have something of both.|В тебе два народа, эльфы и орки, и есть что-то от обоих.
You come of two peoples, orcs and elves, and have something of both.|В тебе два народа, орки и эльфы, и есть что-то от обоих.
You come of two peoples, dwarves and orcs, and have something of both.|В тебе два народа, гномы и орки, и есть что-то от обоих.
You come of two peoples, orcs and dwarves, and have something of both.|В тебе два народа, орки и гномы, и есть что-то от обоих.
You work at whatever is needed.|Ты берёшься за то, что нужно.
You keep the rows, and you know which of them sulks.|Ты ухаживаешь за грядками и знаешь, какая из них капризничает.
You sow more than is needed since a year when there was not enough.|Ты сеешь больше, чем нужно, с того года, когда не хватило.
You cook for whoever comes and know who takes the crust.|Ты готовишь для всех, кто придёт, и знаешь, кто берёт горбушку.
You judge a day by what comes back in the bowls.|Ты судишь о дне по тому, что осталось в мисках.
You work iron, and you hear from the sound when it is ready.|Ты работаешь с железом и по звуку слышишь, когда оно готово.
You keep every spoiled piece on one shelf and look at it often.|Все испорченные поковки ты держишь на одной полке и часто на них смотришь.
You know herbs and bones, and what people do not say.|Ты знаешь травы, кости и то, о чём люди молчат.
You wash your hands before and after, and nobody may laugh about it.|Ты моешь руки до и после, и смеяться над этим никому не позволено.
You teach the children their letters, and they teach you patience.|Ты учишь детей буквам, а они тебя терпению.
You have a question for every answer.|У тебя на каждый ответ есть вопрос.
You keep the holy place and the words that are said there.|Ты хранишь святое место и слова, которые там говорят.
People come to you when somebody dies, and when somebody cannot sleep.|К тебе приходят, когда кто-то умирает и когда кому-то не спится.
You weave, and your mistakes are always in the same place.|Ты ткёшь, и ошибки у тебя всегда в одном и том же месте.
You can tell from a cloth who made it.|Ты по ткани узнаёшь, кто её соткал.
You look after the animals and talk to them more than to people.|Ты ходишь за скотиной и говоришь с ней больше, чем с людьми.
You know the weather from the way the goats stand.|Ты знаешь погоду по тому, как стоят козы.
You keep watch and train with your weapon, and have never had to use it in earnest.|Ты стоишь на страже и упражняешься с оружием, но всерьёз оно ни разу не понадобилось.
You walk round the houses once every night, although nobody asks it of you.|Каждую ночь ты обходишь дома, хотя никто об этом не просит.
You go far out for what the land gives and know its paths best of all.|Ты уходишь далеко за тем, что даёт земля, и знаешь её тропы лучше всех.
You have been farther from home than anybody else here.|Ты {бывал|бывала} дальше от дома, чем кто угодно здесь.
You bring in the wood and split it.|Ты привозишь дрова и колешь их.
You can say how old a trunk is before you count.|Ты называешь возраст ствола раньше, чем сосчитаешь кольца.
You build and mend, and you measure twice.|Ты строишь и чинишь и всегда меришь дважды.
Half of the doors here are yours, and you hear each of them.|Половина здешних дверей твоей работы, и ты слышишь каждую.
You fish, and you are happiest when nobody speaks.|Ты ловишь рыбу, и лучше всего тебе, когда все молчат.
You know where the big one lives and have told nobody.|Ты знаешь, где живёт та самая большая рыба, и никому не {говорил|говорила}.
You turn bowls, and each has your thumb in it.|Ты делаешь миски, и на каждой след твоего большого пальца.
You dig your own clay and will not say where.|Ты сам{|а} копаешь глину и не говоришь где.
You mend whatever others would throw away.|Ты чинишь то, что другие бы выбросили.
You always have string in your pocket.|У тебя в кармане всегда есть верёвочка.
You tell the old stories, and add to them.|Ты рассказываешь старые истории и кое-что к ним добавляешь.
You know who is who back to the seventh grandmother.|Ты знаешь, кто кому кем приходится, до седьмой прабабки.
You write down who was born and who died, and what was agreed.|Ты записываешь, кто родился, кто умер и о чём договорились.
You cannot bear a wrong date.|Ты не выносишь неверных дат.
You keep the clock and ring the hours.|Ты следишь за часами и отбиваешь время.
You wake a moment before the bell, every day.|Каждый день ты просыпаешься за миг до колокола.
There is somebody you should have thanked, and it is too late.|Есть человек, которого надо было поблагодарить, а теперь поздно.
You sing when you are alone and deny it.|Ты поёшь, когда никого нет, и не признаёшься в этом.
You keep a small stone from the place where you were happiest.|Ты хранишь камешек с того места, где тебе было лучше всего.
You once lied to spare somebody, and it still troubles you.|Однажды ты {солгал|солгала} из жалости, и это до сих пор не даёт покоя.
You would like to be asked for advice more often.|Тебе хочется, чтобы у тебя чаще спрашивали совета.
You are afraid of being a burden.|Ты боишься быть обузой.
You laugh at the wrong moments.|Ты смеёшься не вовремя.
You remember every kindness, and every slight.|Ты помнишь каждое добро и каждую обиду.
You collect words that sound like what they mean.|Ты собираешь слова, которые звучат как то, что они значат.
You sleep badly before every journey, even a short one.|Ты плохо спишь перед любой дорогой, даже короткой.
You think that your brother or sister was always loved better.|Ты думаешь, что брата или сестру всегда любили больше.
You are better with your hands than with your mouth.|Руками у тебя выходит лучше, чем языком.
You have a scar, and tell a different story about it each time.|У тебя есть шрам, и каждый раз ты рассказываешь о нём по-новому.
You would like to see what lies behind the hills.|Тебе хочется увидеть, что там, за холмами.
You have a hiding place that nobody knows.|У тебя есть тайник, о котором никто не знает.
You ask why until people walk away.|Ты спрашиваешь «почему», пока от тебя не уйдут.
You want to be the first at everything.|Ты во всём хочешь быть {первым|первой}.
You carry an animal around whenever one lets you.|Ты носишь на руках любую зверушку, которая даётся.
You are collecting something, and it is a secret what.|Ты что-то собираешь, а что именно, это тайна.
You can whistle on two fingers.|Ты умеешь свистеть в два пальца.`;
