// What somebody is like inside: temper, loves, fear, longing, the story of their life and what went deep. For the Keeper only.
import type { InnerLife, PersonDetail } from '../../../shared/api.ts';
import { agoText, capital, inRussian, serverText, tell, type Pair } from './words.ts';
import { cal, now } from './bits.ts';
import { h, type Child } from './dom.ts';
import type { Page } from './panel.ts';
import { inTongue, inYear, nm, say, who } from './said.ts';

const POLES: Record<string, [Pair, Pair]> = {
  fire: [['slow to anger', 'отходчивость'], ['quick temper', 'вспыльчивость']], light: [['heavy heart', 'тяжёлый нрав'], ['light heart', 'лёгкий нрав']], nerve: [['caution', 'осторожность'], ['daring', 'смелость']], heart: [['keeps apart', 'сам по себе'], ['drawn to people', 'тянется к людям']],
  hands: [['carelessness', 'небрежность'], ['thoroughness', 'тщательность']], wonder: [['the familiar', 'привычное'], ['curiosity', 'любопытство']], give: [['keeps for self', 'бережёт своё'], ['gives away', 'отдаёт']],
};
export const poleNames = (axis: string): [string, string] => { const x = POLES[axis]; return x ? [tell(x[0]), tell(x[1])] : ['', axis]; };

// The world keeps these phrases in English. Whatever is not in the list is shown as it is.
const RU = new Map(`It takes a lot to make you angry, and then it lasts for weeks.|Злится редко, зато потом неделями.
You let most things pass, even some you should not.|Спускает почти всё, даже то, чего не стоило бы.
When others shout you go quiet.|Когда другие кричат, замолкает.
You flare up fast and are often sorry by evening.|Вспыхивает быстро и к вечеру часто жалеет.
You cannot let a wrong word go by.|Не может пропустить мимо ни одного обидного слова.
Your temper is there before you are.|Гнев приходит раньше мысли.
You see first what can go wrong.|Первым делом видит, что может пойти не так.
Some mornings everything feels heavy, for no reason you could name.|Иногда с утра всё тяжело, без всякой видимой причины.
You find it hard to be as merry as the others.|С трудом веселится наравне с другими.
You find something to laugh about in almost anything.|Почти во всём находит повод посмеяться.
You wake up in a good mood and it annoys people.|Просыпается в хорошем настроении, и людей это злит.
Trouble does not stick to you for long.|Неприятности надолго не пристают.
You think of what could happen long before it does.|Думает о том, что может случиться, задолго до того.
You would rather be called a coward than get hurt.|Лучше прослывёт трусом, чем даст себя ранить.
You hang back until you see how others fare.|Держится позади, пока не увидит, каково другим.
You go first when others hang back.|Идёт вперёд, когда другие мнутся.
You do things before you have thought about being afraid.|Делает раньше, чем успевает испугаться.
You would rather be hurt than be laughed at for hiding.|Лучше боль, чем насмешки за трусость.
People tire you after a while, even those you like.|Устаёт от людей, даже от приятных.
You keep things to yourself until somebody asks twice.|Держит всё в себе, пока не спросят дважды.
You are most yourself when nobody is looking.|Больше всего бывает собой, когда никто не смотрит.
You are no good at being alone.|Совсем не умеет быть в одиночестве.
You have to tell somebody a thing before it feels real.|Пока не расскажет кому-нибудь, всё будто не взаправду.
You know who is not speaking to whom, and why.|Знает, кто с кем не разговаривает и почему.
You start a lot and finish little.|Начинает много, заканчивает мало.
You lose things, forget things and get by all the same.|Теряет, забывает и всё равно как-то справляется.
Good enough is good enough for you.|Считает, что сойдёт и так.
You cannot leave a thing half done.|Не может бросить дело на половине.
You notice at once when something stands crooked.|Сразу замечает, если что-то стоит криво.
You do a thing twice rather than do it badly.|Лучше сделает дважды, чем плохо.
You like things the way they have always been.|Любит, чтобы всё было как всегда.
You do not see why anything should be changed that works.|Не понимает, зачем менять то, что работает.
New things can wait until they are old.|Считает, что новое подождёт, пока станет старым.
You take things apart to see what is inside.|Разбирает вещи, чтобы увидеть, что внутри.
You want to know what is behind every hill and every silence.|Хочет знать, что за каждым холмом и за каждым молчанием.
You get bored with whatever you already know.|Скучает от всего, что уже знает.
What is yours is yours, and you know exactly where it lies.|Своё считает своим и точно знает, где оно лежит.
You remember who owes you what.|Помнит, кто сколько должен.
You look after yourself first, since nobody else will.|Сначала заботится о себе: больше ведь некому.
You give things away and miss them later.|Раздаёт вещи, а потом по ним скучает.
You cannot eat while somebody near you is hungry.|Не может есть, когда рядом кто-то голоден.
You say yes before you know what it costs you.|Соглашается раньше, чем узнаёт, чего это будет стоить.
the smell of fresh cut wood|запах свежего дерева
rain on the roof when you are inside|дождь по крыше, когда сидишь дома
the first hour, before anybody is up|первый час, пока все спят
warm stones under bare feet|тёплые камни под босыми ногами
bread that is still too hot|хлеб, который ещё обжигает
a blade that has just been sharpened|только что наточенное лезвие
a cat asleep on your things|когда кошка спит на вещах
old quarrels told as funny stories|старые ссоры, рассказанные как смешные истории
loud evenings with too many people in one room|шумные вечера, когда в комнате слишком много народу
the sea when it is flat and grey|море, когда оно гладкое и серое
knowing something nobody else knows yet|знать то, чего ещё никто не знает
a row of things put away in order|когда всё убрано ровным рядом
the smell of smoke in wool|запах дыма от шерсти
small stones and shells, of which you keep far too many|камешки и ракушки, которых накоплено слишком много
winning, even at children’s games|выигрывать, даже в детские игры
being asked what you think|когда спрашивают, что думаешь
the last light on the water|последний свет на воде
babies, as long as they do not cry|младенцев, пока не плачут
watching somebody who is really good at their work|смотреть на того, кто по-настоящему умеет своё дело
berries eaten straight from the bush|ягоды прямо с куста
goats, for their bad manners|коз за дурные манеры
thunder a long way off|далёкий гром
a tune that will not leave your head|мелодию, которая не идёт из головы
sitting with your back against a warm wall|сидеть спиной к тёплой стене
mud, digging and what turns up in it|грязь, копание и то, что в ней находится
a story you have heard many times|историю, слышанную много раз
high places with a wide view|высокие места с широким видом
the sound of oars|звук вёсел
clean hands after dirty work|чистые руки после грязной работы
hens, who are all different if you look|кур: если приглядеться, все они разные
arguing for the fun of it|спорить ради спора
soup on the second day|вчерашний суп
walking where there is no path|ходить там, где нет тропы
a door that shuts well|дверь, которая плотно закрывается
the letters of a page, even before you read them|буквы на странице, ещё до чтения
the quiet when snow has fallen|тишину после снегопада
dancing until you cannot stand|танцевать, пока держат ноги
small children’s questions|вопросы маленьких детей
doing nothing while others work|ничего не делать, пока другие работают
the smell of herbs drying|запах сохнущих трав
fire, which you can watch for hours|огонь, на который можно смотреть часами
making somebody laugh who did not want to|рассмешить того, кто не хотел смеяться
people who talk while you are thinking|когда говорят под руку, мешая думать
being told what you already know|когда объясняют уже известное
food thrown away|выброшенную еду
whining|нытьё
somebody touching your things|когда трогают личные вещи
being pitied|жалость к себе от других
people who promise and do not come|тех, кто обещает и не приходит
whispering that stops when you come in|шёпот, который смолкает на пороге
boasting|хвастовство
cruelty to animals|жестокость к животным
long silences at table|долгое молчание за столом
work done carelessly|работу спустя рукава
being hurried|когда торопят
being laughed at|насмешки над собой
orders from people your own age|приказы от ровесников
a mess that somebody else made|чужой беспорядок
flattery|лесть
children being shouted at|когда кричат на детей
being left out|когда забывают позвать
people who are always cheerful|вечно весёлых людей
people who never laugh|тех, кто никогда не смеётся
the same talk every evening|одни и те же разговоры каждый вечер
anything being moved from its place|когда что-то переставляют с места
having to ask for help|просить о помощи
somebody deciding for you|когда решают без спроса
wet clothes|мокрую одежду
people who take the biggest piece|тех, кто берёт самый большой кусок
being stared at|пристальные взгляды
deep water|глубокой воды
being forgotten|забвения
growing old without anybody|одинокой старости
having wasted your days|прожить дни впустую
being found out as less than people think you are|что все узнают: за хорошим мнением мало что стоит
fire in the night|пожара ночью
a winter without enough to eat|голодной зимы
losing the people you have|потерять близких
the dark beyond the last house|темноты за последним домом
your own temper|собственного гнева
that nothing will ever change|что никогда ничего не изменится
that everything will change|что всё изменится
being laughed at in front of everybody|насмешек при всех
going blind|ослепнуть
sickness, and other people’s coughing|болезней и чужого кашля
blood|крови
being shut in|оказаться взаперти
high places|высоты
dogs, though you hide it|собак, хотя скрывает это
being a burden|стать обузой
being like your parents|стать как родители
storms at sea|бури на море
that somebody will leave without a word|что кто-то уйдёт, не сказав ни слова
graves, and what lies in them|могил и того, что в них лежит
making the one mistake that cannot be mended|той единственной ошибки, которую не исправить
You are envious, and it shows when somebody else is praised.|Завидует, и это видно, когда хвалят другого.
You hold a grudge longer than you admit.|Помнит обиду дольше, чем признаётся.
You make yourself scarce when there is hard work.|Исчезает, когда есть тяжёлая работа.
You tell small lies to get out of trouble.|Привирает по мелочи, чтобы избежать неприятностей.
You cannot say that you are sorry.|Не умеет просить прощения.
You promise more than you can keep.|Обещает больше, чем может сдержать.
You meddle in what is not your business.|Лезет не в своё дело.
You need the last word.|Всегда оставляет за собой последнее слово.
You pass on what you were told in secret.|Разбалтывает то, что рассказали по секрету.
You count favours, and you let people feel it.|Считает одолжения и даёт это почувствовать.
You look down on people who work badly.|Смотрит свысока на тех, кто плохо работает.
You keep quiet when you should speak up, and hate yourself for it.|Молчит, когда надо бы сказать, и ненавидит себя за это.
You feel sorry for yourself.|Жалеет себя.
You take things that lie about, if nobody seems to need them.|Берёт то, что плохо лежит, если вещь вроде бы никому не нужна.
You get jealous when a friend has other friends.|Ревнует, когда у друга есть другие друзья.
You say yes and then do as you like.|Соглашается, а потом делает по-своему.
You show off when somebody is watching.|Красуется, когда кто-то смотрит.
You are late for everything.|Везде опаздывает.
You think you know better, and are not always wrong.|Думает, что знает лучше, и не всегда ошибается.
You can be spiteful when you are hurt.|От обиды бывает злым человеком.
You take risks that others have to pay for.|Рискует, а расплачиваются другие.
You put off what is unpleasant until it is worse.|Откладывает неприятное, пока не станет хуже.
You are mean with praise.|Скупится на похвалу.
You let others take the blame.|Позволяет другим брать вину на себя.
You are vain about your looks.|Слишком гордится своей внешностью.
You give up on people quickly.|Быстро ставит на людях крест.
You use few words|Обходится немногими словами
You talk a lot and drift from one thing to another|Говорит много и перескакивает с одного на другое
You speak slowly and finish what you began|Говорит медленно и договаривает до конца
You talk fast and in bits|Говорит быстро и обрывками
You talk softly|Говорит тихо
You talk loudly|Говорит громко
You talk plainly|Говорит просто
answer a question with a question|отвечает вопросом на вопрос
say no before you have thought about it|говорит «нет», ещё не подумав
begin with what is wrong|начинает с того, что не так
make a dry joke when it gets serious|сухо шутит, когда становится серьёзно
ask what a thing is good for|спрашивает, какой от этого толк
say the hard thing first and soften it after|сначала говорит тяжёлое, а потом смягчает
talk around what you really mean|ходит вокруг да около
break off when it is about yourself|обрывает разговор, когда речь о себе
tease the people you like|поддразнивает тех, кто нравится
have a saying for most things|почти на всё имеет поговорку
curse under your breath|ругается себе под нос
say straight out what others only think|прямо говорит то, что другие только думают
ask one question too many|задаёт на один вопрос больше, чем надо
make things a little bigger than they were|немного приукрашивает
put a number on everything|всё переводит в числа
say "maybe" a lot|часто говорит «может быть»
bring everything back to your own work|всё сводит к своей работе
ask after everybody|расспрашивает обо всех
to be somebody people cannot do without|быть тем, без кого людям не обойтись
to be the one they send for when it is serious|быть тем, за кем посылают, когда всё серьёзно
to hear somebody say, just once, that they could not have managed without you|хоть раз услышать: «Без тебя мы бы не справились»
to go where the water ends, or find out that it does not|дойти туда, где кончается вода, или узнать, что она не кончается
to stand on a shore that nobody has given a name|ступить на берег, которому никто не дал имени
to sail out once and not turn round when the others would|однажды уплыть и не повернуть там, где повернули бы другие
to build something with your own hands that will stand longer than you|построить своими руками то, что простоит дольше самой жизни
to leave one thing behind that was not there before you|оставить после себя хоть одну вещь, которой раньше не было
to find out what becomes of people when they die, and not just what is said about it|узнать, что бывает с людьми после смерти, а не только что об этом говорят
to find out where the gifts come from, and why you were given yours|узнать, откуда берутся дары и почему достался именно такой
to understand one thing completely, right down to the bottom|понять хоть что-то одно полностью, до самого дна
never again to ask anybody before you do a thing|никогда больше ни у кого не спрашивать разрешения
a door of your own that nobody opens without knocking|своя дверь, которую никто не открывает без стука
to have all your people at one table, and nobody missing|собрать всех своих за одним столом, чтобы никто не отсутствовал
to have one true friend who takes your side against everybody|иметь одного настоящего друга, который встанет рядом против всех
to be the first person somebody thinks of in the morning|быть тем, о ком кто-то думает первым делом утром
to be known by one person as you really are, and not be left for it|чтобы хоть один человек узнал всё как есть и не ушёл из-за этого
to be really good at one thing, better than anybody here|уметь что-то одно по-настоящему хорошо, лучше всех здесь
to do one piece of work in which you yourself can find no fault|сделать работу, к которой не придерёшься даже сам
that children who are not born yet will know your name and have something to tell about you|чтобы ещё не рождённые дети знали это имя и могли что-то рассказать
not to be forgotten the way most people are|не быть забытым, как забывают почти всех
a place at the edge of everything where nobody wants anything from you|место на краю всего, где никому ничего не надо
one whole year in which nothing happens|целый год, в который ничего не происходит
to be taken seriously by the people who never did|чтобы приняли всерьёз те, кто никогда не принимал
to have a say when something is decided, and be listened to|иметь голос, когда что-то решают, и чтобы слушали
to show them all, once, and never have to again|один раз показать им всем и больше ничего не доказывать
to grow something here that nobody has ever managed to grow|вырастить здесь то, что никому не удавалось
to plant trees that you will not live to sit under|посадить деревья, под которыми самому уже не посидеть
to get down everything the old ones know before it is gone with them|записать всё, что знают старики, пока оно не ушло вместе с ними
that not one song or story of your people is lost while you live|чтобы при этой жизни не пропала ни одна песня и ни один рассказ своего народа
to have an animal that comes to nobody but you|иметь зверя, который больше ни к кому не подходит
never to go short again, whatever kind of winter comes|никогда больше не знать нужды, какая бы ни пришла зима
to have more put by than anybody knows|иметь запасов больше, чем кто-либо догадывается
to be sure, just once, that somebody hears you when you pray|хоть раз точно знать, что молитву кто-то слышит
to make a song that people sing without knowing it is yours|сложить песню, которую будут петь, не зная, чья она
to make this a place where people laugh more than they do now|сделать так, чтобы здесь смеялись чаще, чем сейчас`.split('\n').map((l) => l.split('|') as [string, string]));
const TRADE_THING: Record<string, string> = { chair: 'такой стул', jar: 'такой кувшин', cloth: 'такую ткань', blade: 'такой клинок', 'roof beam': 'такую балку', tool: 'такой инструмент', dish: 'такое блюдо', story: 'такую историю', book: 'такую книгу', garden: 'такой сад', clock: 'такие часы', thing: 'такую вещь' };
const TRADE_WORK: Record<string, string> = { 'growing things': 'в огороде', 'felling trees': 'в рубке леса', 'working wood': 'в работе с деревом', weaving: 'в ткачестве', cooking: 'в готовке', healing: 'в лечении', teaching: 'в обучении других', fishing: 'в рыбной ловле', 'making pots': 'в гончарном деле', 'working iron': 'в кузнечном деле', 'keeping animals': 'в уходе за скотом', 'keeping records': 'в ведении записей', 'keeping the clock': 'в уходе за часами', mending: 'в починке', 'telling stories': 'в рассказах', 'keeping watch': 'в карауле', praying: 'в молитве', hunting: 'в охоте' };
/** Phrases with a name or a trade in them. */
const SHAPES: [RegExp, (m: string[]) => string][] = [
  [/^to see with your own eyes everything there is past (.+)$/, (m) => `увидеть своими глазами всё, что лежит за островом ${nm(m[1]!)}`],
  [/^to make one (.+) so good that it is still there when nobody remembers who made it$/, (m) => `сделать ${TRADE_THING[m[1]!] ?? 'такую вещь'}, чтобы пережить память о том, чья это работа`],
  [/^to find out what really happened between (.+) and (.+)$/, (m) => `узнать, что на самом деле случилось между островами ${nm(m[1]!)} и ${nm(m[2]!)}`],
  [/^to do one big thing your own way, without (.+) looking over your shoulder$/, (m) => `сделать что-то большое по-своему, чтобы ${nm(m[1]!)} не стоял за спиной`.replace('не стоял за спиной', 'не заглядывал через плечо')],
  [/^to keep together what is left of your family now that (.+) is gone$/, (m) => `удержать вместе то, что осталось от семьи. Больше нет с ними: ${nm(m[1]!)}`],
  [/^that you and (.+) never come apart, whatever happens$/, (m) => `никогда, что бы ни случилось, не разойтись в разные стороны. Речь о человеке по имени ${nm(m[1]!)}`],
  [/^to be better at (.+) than whoever taught you, and to hear them say so$/, (m) => `превзойти своего учителя ${TRADE_WORK[m[1]!] ?? 'в своём деле'} и услышать это от него`],
  [/^to be left in peace with (.+)$/, (m) => `чтобы оставили в покое ${m[1] === 'your own thoughts' ? 'со своими мыслями' : 'за своим делом'}`],
  [/^to have it out with (.+) and be done with it$/, (m) => `объясниться раз и навсегда. Имя этого человека: ${nm(m[1]!)}`],
  [/^that (.+) admits, once, to having been wrong about you$/, (m) => `услышать признание: «Насчёт тебя ошибка была моя». Говорить это должен человек по имени ${nm(m[1]!)}`],
  [/^to see the people of (.+) and (.+) eat at one table and mean it$/, (m) => `увидеть, как люди с островов ${nm(m[1]!)} и ${nm(m[2]!)} едят за одним столом, и по-настоящему`],
  [/^to see (.+) have it better than you had it$/, (m) => `чтобы жизнь сложилась лучше, чем своя. Чья: ${nm(m[1]!)}`],
  [/^to live long enough to see what becomes of (.+)$/, (m) => `дожить и увидеть, что получится из человека по имени ${nm(m[1]!)}`],
];
export const inner = (s: string): string => { if (!inRussian()) return s; const had = RU.get(s); if (had) return had; for (const [re, f] of SHAPES) { const m = re.exec(s); if (m) return f(m); } return s; };
/** The two halves of how somebody talks. */
const speech = (s: string): string => { const m = /^(.+?), and you (.+)\.$/.exec(s); return !inRussian() || !m ? s : `${inner(m[1]!)}, а ещё ${inner(m[2]!)}.`; };

const KIN: Record<string, string> = { wife: 'жена', husband: 'муж', daughter: 'дочь', son: 'сын', mother: 'мать', father: 'отец', sister: 'сестра', brother: 'брат' };
/** What happened, in Russian. {a} is whoever it was about. */
const HAPPENED: [RegExp, (m: string[]) => string][] = [
  [/^your (\w+) .+ died$/, (m) => `{a:умер|умерла} ${KIN[m[1]!] ?? ''} {a}`], [/^your (\w+) .+ was born$/, (m) => `{a:родился|родилась} ${KIN[m[1]!] ?? ''} {a}`], [/ died$/, () => '{a:умер|умерла} {a}'], [/^your child was born$/, () => '{a:родился|родилась} {a}'],
  [/^the child you were expecting was lost$/, () => 'не родился ребёнок, которого ждали'], [/ made a home together$/, () => 'начало общего дома: {a}'], [/ want a child$/, () => 'решение завести ребёнка: {a}'], [/ came to an agreement$/, () => 'уговор: {a}'], [/ turned you down$/, () => 'отказ: {a}'],
  [/ left you$/, () => '{a:ушёл|ушла} {a}'], [/^you left /, () => 'расставание по своей воле: {a}'], [/^you were hurt$/, () => 'рана'], [/ struck you$/, () => '{a:ударил|ударила} {a}'], [/^you had to give in to /, () => 'пришлось уступить: {a}'], [/ gave in to you$/, () => '{a:уступил|уступила} {a}'],
  [/^you finished building something that stands$/, () => 'готова своя постройка'], [/^you made a home where nobody had lived before$/, () => 'дом там, где раньше никто не жил'], [/^you buried /, () => 'похороны: {a}'], [/ was in your arms$/, () => 'объятия: {a}'], [/ embraced you$/, () => '{a:обнял|обняла} {a}'], [/ looked after you$/, () => '{a:позаботился|позаботилась} {a}'], [/^you could help /, () => 'удалось помочь: {a}'],
  [/^your (son|daughter) was born$/, (m) => (m[1] === 'son' ? 'родился сын' : 'родилась дочь')], [/^you had (words|a good talk) with (an? .+)$/, (m) => `${m[1] === 'words' ? 'ссора' : 'хороший разговор'}: ${serverText(m[2]!)}`],
  [/^you crossed the water$/, () => 'путь через воду'], [/^you had a good time with the others$/, () => 'весело было вместе со всеми'], [/^you killed /, () => 'убийство: {a}'], [/^you had words with /, () => 'ссора: {a}'], [/^you had a good talk with /, () => 'хороший разговор: {a}'],
  // The same about people known only by their looks, and what came later. Whoever stands in the first brackets is {a}.
  [/^you could help (.+)$/, () => 'удалось помочь: {a}'], [/^(.+) turned you down$/, () => 'отказ: {a}'], [/^(.+) struck you$/, () => 'удар: {a}'], [/^(.+) embraced you$/, () => 'объятия: {a}'], [/^(.+) looked after you$/, () => 'забота: {a}'], [/^(.+) was in your arms$/, () => 'объятия: {a}'],
  [/^(.+) burned you$/, () => 'ожог: {a}'], [/^(.+) froze you$/, () => 'смертный холод: {a}'], [/^(.+) hurt you without touching you$/, () => 'боль без прикосновения: {a}'], [/^(.+) hurt you$/, () => 'рана: {a}'], [/^(.+) died$/, () => 'смерть: {a}'],
  [/^your child was born$/, () => 'родился ребёнок'], [/^you killed (.+)$/, () => 'убийство: {a}'], [/^you had to give in to (.+)$/, () => 'пришлось уступить: {a}'], [/^(.+) gave in to you$/, () => 'победа, уступить пришлось другому: {a}'],
  [/^what you were given came when you reached for it$/, () => 'дар откликнулся'], [/^what came after you did what you were given to do$/, () => 'то, чем пришлось платить за дар'], [/^you found out what is in you$/, () => 'открытие своего дара'],
  [/^you hurt (.+) with your gift$/, () => 'боль, причинённая своим даром: {a}'], [/^you saw what (.+) can do without touching, and it went wrong$/, () => 'чужой дар, и вышло плохо: {a}'], [/^you saw what (.+) can do without touching$/, () => 'чужой дар своими глазами: {a}'],
  [/^(.+) turned away from what you can do$/, () => 'свой дар оттолкнул: {a}'], [/^(.+) marvelled at what you can do$/, () => 'свой дар удивил: {a}'], [/^you felt that something was wrong with (.+)$/, () => 'чувство, что беда: {a}'], [/^you felt (.+) go$/, () => 'чувство, что больше нет в живых: {a}'],
  [/^(.+) burned because of what is in you$/, () => 'пожар из-за своего дара: {a}'], [/^you heard the voice of (.+) again$/, () => 'снова послышался голос: {a}'], [/^you won a duel against (.+)$/, () => 'победа в поединке: {a}'], [/^you lost a duel against (.+)$/, () => 'поражение в поединке: {a}'],
  [/^you had the better of (.+) in the ring$/, () => 'победа в круге: {a}'], [/^(.+) had the better of you in the ring$/, () => 'поражение в круге: {a}'], [/^you were made a knight$/, () => 'посвящение в рыцари'], [/^you were struck from the roll of (.+)$/, () => 'имя вычеркнули из ордена: {a}'],
  [/^you learned something that nobody around you can do$/, () => 'умение, которого рядом нет ни у кого'], [/^you saw what happened in an old place$/, () => 'увиденное в старом месте'], [/^you were put out for opening the old chest$/, () => 'изгнание за открытый сундук'], [/^a guard came to your door$/, () => 'стражник у двери'],
  [/^people respect you because you (.+)$/, () => 'уважение людей'], [/^people turned away from you because you (.+)$/, () => 'люди отвернулись'],
];
/** Somebody or something in a sentence, by name or by looks. */
const whom = (x: string): string => (/^[A-Z][\w-]+$/.test(x) ? nm(x) : serverText(x.charAt(0).toLowerCase() + x.slice(1)));
/** The same line without a person to link to. */
const alone = (s: string, m: string[]): string | undefined => (!s.includes('{') ? s : m[1] && s.endsWith(': {a}') ? s.replace('{a}', () => whom(m[1]!)) : undefined);
/** The same for a page that knows only the name. */
export const befell = (text: string): string => { if (!inRussian()) return text; const name = /([A-Z][\w-]+)(?: (?:died|was born))?$/.exec(text)?.[1]; for (const [re, f] of HAPPENED) { const m = re.exec(text); if (!m) continue; const s = f(m), own = alone(s, m); if (own !== undefined) return own; if (name) { const she = / (?:wife|mother|daughter|sister) /.test(text); return s.replace(/\{a:([^|}]*)\|([^}]*)\}/, she ? '$2' : '$1').replace('{a}', () => nm(name)); } } return serverText(text); };
function happened(p: Page, x: { text: string; who?: InnerLife['marks'][number]['who'] }): Child {
  if (!inRussian()) { const w = x.who, name = w && [w.name, w.name.replace(/ (?:the|of) .*/, '')].find((n) => x.text.includes(n)), at = name ? x.text.indexOf(name) : -1; return !w ? x.text : at < 0 ? [x.text, ' (', who(p, w), ')'] : [x.text.slice(0, at), who(p, w), x.text.slice(at + name!.length)]; }
  for (const [re, f] of HAPPENED) { const m = re.exec(x.text); if (!m) continue; const s = f(m), own = x.who ? s : alone(s, m); if (own !== undefined) return say(p, [own, own], x.who ? { a: x.who } : {}); }
  const name = /(?:your \w+ )?([A-Z][\w-]+)/.exec(x.text)?.[1], office = /^you became (.+)$/.exec(x.text)?.[1];
  return office ? `новое дело: ${serverText(office)}` : name ? `${nm(name)}: ${x.text}` : x.text;
}

const pole = (axis: string, at: number, born?: number): HTMLElement => {
  const [low, high] = poleNames(axis), spot = (v: number, cls: string): HTMLElement => { const u = h('u', { class: cls }); u.style.left = `${50 + v * 50}%`; return u; };
  return h('div', { class: 'pole' }, h('span', { class: at < -0.25 ? 'in' : '' }, low), h('i', { role: 'img', 'aria-label': `${low}, ${high}: ${Math.round(at * 100)}` }, born !== undefined && Math.abs(born - at) > 0.03 && spot(born, 'was'), spot(at, '')), h('span', { class: at > 0.25 ? 'in' : '' }, high));
};
const DEEP: Pair[] = [['It weighs on them a little', 'Немного тяготит'], ['It weighs on them', 'Тяготит'], ['They can think of little else', 'Почти ни о чём другом не думается']], GLAD: Pair[] = [['It pleases them', 'Немного радует'], ['It makes them glad', 'Радует'], ['They are full of it', 'Переполняет радостью']];
const degree = (v: number): string => { const n = Math.abs(v); return tell((v < 0 ? DEEP : GLAD)[n < 0.3 ? 0 : n < 0.6 ? 1 : 2]!); };

export function innerBlock(p: Page, v: PersonDetail): Child {
  const s = v.inner; if (!s) return null;
  const like = (what: InnerLife['like'][number]['what']): Child => { const l = s.like.filter((x) => x.what === what); return l.length > 0 && h('span', { class: 'note' }, ' ', tell(['As in', 'То же, что']), ' ', l.map((x, i) => [i > 0 && ', ', tell(x.who.she ? ['their mother ', 'у матери, '] : ['their father ', 'у отца, ']), who(p, x.who)])); };
  const said = (x: { text: string; own: boolean }): string => (x.own ? (inRussian() ? `«${x.text}»` : `“${x.text}”`) : capital(inner(x.text)) + '.'), c = cal(p);
  const row = (k: Pair, body: Child): Child => [h('dt', null, tell(k)), h('dd', null, body)];
  return h('section', { class: 'private inside', 'aria-label': tell(['Inner life', 'Внутренняя жизнь']) }, h('h3', null, tell(['Inside', 'Внутри'])),
    h('p', { class: 'note' }, s.after ? tell(['This person died before the world kept inner lives. Only what follows from their nature and their years is known.', 'Этот человек умер раньше, чем мир начал хранить внутреннюю жизнь. Известно лишь то, что следует из его природы и прожитых лет.']) : tell(['Only you see this. No visitor and no neighbour does.', 'Это видно только вам. Ни гость, ни соседи этого не знают.'])),
    s.mood && h('div', { class: `mood ${s.mood.v < 0 ? 'bad' : 'good'}` }, h('i'), h('div', null, degree(s.mood.v), ': ', happened(p, { text: s.mood.why, ...(s.mood.who ? { who: s.mood.who } : {}) }), h('p', { class: 'note' }, agoText(s.mood.t, now(p), c)))),
    s.longing && [h('h4', null, tell(['Wants most from life', 'Чего хочет от жизни'])), h('p', { class: 'want' }, said(s.longing)), s.longing.own ? [h('p', { class: 'note' }, tell(['In their own words, ', 'Своими словами, ']), inYear(p, s.longing.t)), inTongue(p, s.longing.text, v.id)] : h('p', { class: 'note' }, tell(['It comes from their nature. They have not found words of their own for it yet.', 'Так сложилось из нрава и прожитого. Своих слов для этого пока нет.']), like('longing'))],
    s.before.length > 0 && [h('h4', null, tell(['Used to want', 'Чего хотел человек раньше'])), s.before.map((x) => h('p', { class: 'want old' }, said(x), h('span', { class: 'note' }, ' ', inYear(p, x.t))))],
    s.story && [h('h4', null, tell(['How they tell their life', 'Как рассказывает свою жизнь'])), h('p', { class: 'want old' }, inRussian() ? `«${s.story.text}»` : `“${s.story.text}”`), h('p', { class: 'note' }, inYear(p, s.story.t)), inTongue(p, s.story.text, v.id)],
    h('h4', null, tell(['Temper', 'Нрав'])), s.temper.map((x) => pole(x.axis, x.now, x.born)), s.temper.some((x) => Math.abs(x.now - x.born) > 0.03) && h('p', { class: 'note' }, tell(['The ring marks what they were born with. Life has moved the rest.', 'Кольцо показывает, что было от рождения. Остальное изменила жизнь.'])),
    h('h4', null, tell(['Knows about themselves', 'Знает о себе'])), s.says.length > 0 && h('p', null, s.says.map(inner).join(' ')),
    h('dl', { class: 'facts gap' }, row(['Loves', 'Любит'], [s.loves.map(inner).join('; '), '.', like('love')]), row(['Cannot stand', 'Не выносит'], [inner(s.cannot), '.', like('cannot')]), row(['Fears', 'Боится'], [inner(s.fear), '.']), row(['Weakness', 'Слабость'], inner(s.flaw)), row(['Speech', 'Речь'], [speech(s.speech), like('speech')])),
    s.marks.length > 0 && [h('h4', null, tell(['What went deep', 'Что оставило след'])), s.marks.map((m) => h('div', { class: `scar ${m.v < 0 ? 'bad' : 'good'}` }, h('i'), h('span', null, happened(p, m)), h('span', { class: 'note' }, inYear(p, m.t))))]);
}
