// What somebody knows, feels and can do, told to themselves in Russian. The world writes these sentences in English,
// a mind of the village that speaks Russian gets them from here, so it can go on thinking in its own language.
// In braces: {N.g} a name in a case, {N:умер|умерла} a word by the gender of that person, {|а} an ending by the gender of whoever it is told to.
import { many, type Case, type Noun } from './noun.ts';
import { anybody, looks, place, skill, thing, to, trade, type Sex } from './things.ts';
import { FURTHER } from './skilled.ts';
import { KIN } from './peoples.ts';

const table = (s: string): Map<string, string> => new Map(s.split('\n').filter(Boolean).map((l) => { const i = l.indexOf('|'); return [l.slice(0, i), l.slice(i + 1)] as const; }));

const TEMPER = `It takes a lot to make you angry, and then it lasts for weeks.|Разозлить тебя трудно, но уж тогда это на недели.
You let most things pass, even some you should not.|Ты многое спускаешь, даже то, чего не следовало бы.
When others shout you go quiet.|Когда другие кричат, ты замолкаешь.
You flare up fast and are often sorry by evening.|Ты быстро вспыхиваешь и к вечеру часто жалеешь об этом.
You cannot let a wrong word go by.|Ты не можешь пропустить мимо ушей неверное слово.
Your temper is there before you are.|Ты сперва вспылишь, а потом подумаешь.
You see first what can go wrong.|Ты первым делом видишь, что может пойти не так.
Some mornings everything feels heavy, for no reason you could name.|Иногда с утра всё тяжело, а почему, не сказать.
You find it hard to be as merry as the others.|Тебе трудно веселиться так, как другие.
You find something to laugh about in almost anything.|Ты почти во всём находишь смешное.
You wake up in a good mood and it annoys people.|Ты просыпаешься в хорошем настроении, и людей это злит.
Trouble does not stick to you for long.|Неприятности к тебе надолго не пристают.
You think of what could happen long before it does.|Ты думаешь о том, что может случиться, задолго до того, как оно случится.
You would rather be called a coward than get hurt.|Пусть лучше назовут трусом, чем покалечат.
You hang back until you see how others fare.|Ты ждёшь в стороне, пока не увидишь, как вышло у других.
You go first when others hang back.|Ты идёшь {первым|первой}, когда другие мнутся.
You do things before you have thought about being afraid.|Ты делаешь раньше, чем успеваешь испугаться.
You would rather be hurt than be laughed at for hiding.|Пусть лучше будет больно, чем засмеют за то, что {спрятался|спряталась}.
People tire you after a while, even those you like.|Люди тебя утомляют, даже те, кто тебе нравится.
You keep things to yourself until somebody asks twice.|Ты держишь всё при себе, пока не спросят дважды.
You are most yourself when nobody is looking.|Ты больше всего похож{|а} на себя, когда никто не смотрит.
You are no good at being alone.|Ты не умеешь быть {один|одна}.
In a fright you shout before you think.|С перепугу ты сперва кричишь, а потом думаешь.
In a fright no word comes out of you.|С перепугу из тебя слова не вытянешь.
In a fright you cannot stop talking.|С перепугу тебя не остановить: говоришь и говоришь.
In a fright you swear at whoever stands nearest.|С перепугу ты ругаешь того, кто ближе стоит.
In a fright you run first and look back later.|С перепугу ты сначала бежишь, а оглядываешься потом.
In a fright you grow quite cold and see every small thing.|С перепугу у тебя внутри всё холодеет, и ты замечаешь каждую мелочь.
In a fright you laugh, and you hate it.|С перепугу тебя разбирает смех, и ты это ненавидишь.
In a fright you go for whatever frightened you.|С перепугу ты кидаешься на то, что тебя напугало.
In a fright you grab hold of somebody and do not let go.|С перепугу ты вцепляешься в кого-нибудь и не отпускаешь.
When you lose somebody you want everybody gone.|В горе ты никого не хочешь видеть.
When you lose somebody you cry in front of anybody.|В горе ты плачешь при ком угодно.
When you lose somebody you look for whoever is to blame.|В горе ты ищешь виноватого.
When you lose somebody you work until your hands give out.|В горе ты работаешь, пока руки не отвалятся.
When you lose somebody you will not hear of it for days.|В горе ты по нескольку дней и слышать ничего об этом не хочешь.
When you lose somebody you talk to them as if they were there.|В горе ты говоришь с умершим, будто он рядом.
When you lose somebody you say nothing about it, and snap at people.|В горе ты молчишь о нём и огрызаешься на людей.
Coarse words come easily to you.|Крепкое словцо у тебя всегда на языке.
A coarse word never passes your lips.|Грубого слова от тебя не услышишь.
You say what you want and forget to ask nicely.|Ты говоришь, что тебе надо, а попросить по-хорошему забываешь.
You call people by names you made up for them.|Ты зовёшь людей прозвищами, которые {сам|сама} и придумываешь.
You contradict first and listen after.|Ты сначала споришь, а слушаешь потом.
You nag, and you know it.|Ты ворчишь и знаешь это за собой.
You flatter when you want something.|Ты подлизываешься, когда тебе что-то нужно.
You ask what is none of your business.|Ты спрашиваешь о том, что тебя не касается.
You mumble, and people ask you twice.|Ты бормочешь себе под нос, и люди переспрашивают.
You leave your sentences hanging.|Ты не договариваешь фразы до конца.
You were brought up to keep an eye on strangers.|Тебя с детства учили за чужими приглядывать.
You were brought up to give a stranger bread first and ask later.|Тебя с детства учили чужого сперва накормить, а потом расспрашивать.
You were brought up never to raise a hand.|Тебя с детства учили руку ни на кого не поднимать.
You were brought up to leave no wrong unanswered.|Тебя с детства учили обиду без ответа не оставлять.
You were brought up to forget no wrong.|Тебя с детства учили зла не забывать.
You were brought up to let a wrong be made good.|Тебя с детства учили, что вину можно загладить.
You were brought up to trust your hands more than prayers.|Тебя с детства учили надеяться на руки, а не на молитвы.
You were brought up to pray when nothing else is left.|Тебя с детства учили молиться, когда больше ничего не остаётся.
You have to tell somebody a thing before it feels real.|Пока ты кому-нибудь не расскажешь, оно как будто и не случилось.
You know who is not speaking to whom, and why.|Ты знаешь, кто с кем не разговаривает и почему.
You start a lot and finish little.|Ты многое начинаешь и мало что доводишь до конца.
You lose things, forget things and get by all the same.|Ты теряешь вещи, забываешь дела и всё равно как-то обходишься.
Good enough is good enough for you.|Сойдёт и так, считаешь ты.
You cannot leave a thing half done.|Ты не можешь бросить дело на половине.
You notice at once when something stands crooked.|Ты сразу замечаешь, если что-то стоит криво.
You do a thing twice rather than do it badly.|Ты лучше сделаешь дважды, чем сделаешь плохо.
You like things the way they have always been.|Тебе нравится, когда всё так, как было всегда.
You do not see why anything should be changed that works.|Ты не понимаешь, зачем менять то, что и так работает.
New things can wait until they are old.|Новое подождёт, пока не станет старым.
You take things apart to see what is inside.|Ты разбираешь вещи, чтобы посмотреть, что внутри.
You want to know what is behind every hill and every silence.|Тебе надо знать, что за каждым холмом и за каждым молчанием.
You get bored with whatever you already know.|Тебе скучно со всем, что ты уже знаешь.
What is yours is yours, and you know exactly where it lies.|Твоё — это твоё, и ты точно знаешь, где оно лежит.
You remember who owes you what.|Ты помнишь, кто и что тебе должен.
You look after yourself first, since nobody else will.|Ты сперва заботишься о себе, ведь больше никто не станет.
You give things away and miss them later.|Ты раздаёшь вещи, а потом тебе их не хватает.
You cannot eat while somebody near you is hungry.|Ты не можешь есть, когда рядом кто-то голоден.
You say yes before you know what it costs you.|Ты говоришь «да» раньше, чем узнаёшь, чего это тебе будет стоить.
You are envious, and it shows when somebody else is praised.|Ты завидуешь, и это видно, когда хвалят другого.
You hold a grudge longer than you admit.|Ты держишь обиду дольше, чем признаёшься.
You make yourself scarce when there is hard work.|Когда есть тяжёлая работа, тебя не найти.
You tell small lies to get out of trouble.|Ты привираешь, чтобы выпутаться.
You cannot say that you are sorry.|Ты не умеешь просить прощения.
You promise more than you can keep.|Ты обещаешь больше, чем можешь сделать.
You meddle in what is not your business.|Ты лезешь не в своё дело.
You need the last word.|Последнее слово должно быть за тобой.
You pass on what you were told in secret.|Ты разбалтываешь то, что тебе сказали по секрету.
You count favours, and you let people feel it.|Ты считаешь, кто чем тебе обязан, и даёшь это почувствовать.
You look down on people who work badly.|Ты смотришь свысока на тех, кто плохо работает.
You keep quiet when you should speak up, and hate yourself for it.|Ты молчишь, когда надо бы сказать, и ненавидишь себя за это.
You feel sorry for yourself.|Ты жалеешь себя.
You take things that lie about, if nobody seems to need them.|Ты берёшь то, что лежит без присмотра, если оно вроде никому не нужно.
You get jealous when a friend has other friends.|Ты ревнуешь, когда у друга есть другие друзья.
You say yes and then do as you like.|Ты говоришь «да», а потом делаешь по-своему.
You show off when somebody is watching.|Ты красуешься, когда на тебя смотрят.
You are late for everything.|Ты всюду опаздываешь.
You think you know better, and are not always wrong.|Ты думаешь, что знаешь лучше, и не всегда ошибаешься.
You can be spiteful when you are hurt.|Когда тебя заденут, ты бываешь {злым|злой}.
You take risks that others have to pay for.|Ты рискуешь, а расплачиваются другие.
You put off what is unpleasant until it is worse.|Ты откладываешь неприятное, пока не станет хуже.
You are mean with praise.|От тебя похвалы не дождёшься.
You let others take the blame.|Ты позволяешь, чтобы вину взяли на себя другие.
You are vain about your looks.|Ты слишком дорожишь тем, как выглядишь.
You give up on people quickly.|Ты быстро ставишь на людях крест.
You have never told anybody.|Ты никому об этом не говорил{|а}.
You would laugh if somebody asked you about it.|Спроси тебя кто об этом, ты бы {отшутился|отшутилась}.
It comes back mostly at night.|Чаще всего это приходит ночью.
You do not know where you have it from.|Ты не знаешь, откуда это в тебе.`;
/** After "you love". */
const LOVES = table(`the smell of fresh cut wood|запах свежего дерева
rain on the roof when you are inside|дождь по крыше, когда ты под ней
the first hour, before anybody is up|самый первый час, пока никто не встал
warm stones under bare feet|тёплые камни под босыми ногами
bread that is still too hot|хлеб, который ещё слишком горячий
a blade that has just been sharpened|только что наточенный клинок
a cat asleep on your things|когда кошка спит на твоих вещах
old quarrels told as funny stories|старые ссоры, рассказанные как смешные истории
loud evenings with too many people in one room|шумные вечера, когда в комнату набилось слишком много народу
the sea when it is flat and grey|море, когда оно гладкое и серое
knowing something nobody else knows yet|знать то, чего ещё никто не знает
a row of things put away in order|когда вещи убраны и стоят рядком
the smell of smoke in wool|запах дыма от шерсти
small stones and shells, of which you keep far too many|камешки и ракушки, которых у тебя уже слишком много
winning, even at children’s games|выигрывать, даже в детских играх
being asked what you think|когда спрашивают, что ты думаешь
the last light on the water|последний свет на воде
babies, as long as they do not cry|младенцев, пока они не плачут
watching somebody who is really good at their work|смотреть на того, кто по-настоящему умеет своё дело
berries eaten straight from the bush|ягоды прямо с куста
goats, for their bad manners|коз за их дурные манеры
thunder a long way off|далёкий гром
a tune that will not leave your head|песню, которая никак не выходит из головы
sitting with your back against a warm wall|сидеть спиной к тёплой стене
mud, digging and what turns up in it|грязь, копание и то, что в ней находится
a story you have heard many times|историю, которую ты слышал{|а} много раз
high places with a wide view|высокие места, откуда далеко видно
the sound of oars|звук вёсел
clean hands after dirty work|чистые руки после грязной работы
hens, who are all different if you look|кур, которые все разные, если приглядеться
arguing for the fun of it|спорить просто ради удовольствия
soup on the second day|вчерашний суп
walking where there is no path|ходить там, где нет тропы
a door that shuts well|дверь, которая хорошо закрывается
the letters of a page, even before you read them|буквы на странице, ещё до того, как их прочтёшь
the quiet when snow has fallen|тишину, когда выпал снег
dancing until you cannot stand|танцевать, пока держат ноги
small children’s questions|вопросы маленьких детей
doing nothing while others work|ничего не делать, пока другие работают
the smell of herbs drying|запах сохнущих трав
fire, which you can watch for hours|огонь, на который можешь смотреть часами
making somebody laugh who did not want to|рассмешить того, кто смеяться не хотел`);
/** After "you cannot stand". */
const CANNOT = table(`people who talk while you are thinking|когда говорят, пока ты думаешь
being told what you already know|когда тебе говорят то, что ты и так знаешь
food thrown away|когда выбрасывают еду
whining|нытья
somebody touching your things|когда трогают твои вещи
being pitied|когда тебя жалеют
people who promise and do not come|тех, кто обещает и не приходит
whispering that stops when you come in|шёпота, который стихает, когда ты входишь
boasting|хвастовства
cruelty to animals|жестокости к животным
long silences at table|долгого молчания за столом
work done carelessly|небрежной работы
being hurried|когда тебя торопят
being laughed at|когда над тобой смеются
orders from people your own age|когда приказывают ровесники
a mess that somebody else made|беспорядка, который устроил кто-то другой
flattery|лести
children being shouted at|когда кричат на детей
being left out|когда тебя не зовут
people who are always cheerful|тех, кто всегда весел
people who never laugh|тех, кто никогда не смеётся
the same talk every evening|одних и тех же разговоров каждый вечер
anything being moved from its place|когда что-то переставляют с места
having to ask for help|просить о помощи
somebody deciding for you|когда решают за тебя
wet clothes|мокрой одежды
people who take the biggest piece|тех, кто берёт самый большой кусок
being stared at|когда на тебя глазеют`);
/** After "you are afraid". */
const FEARS = table(`deep water|глубокой воды
being forgotten|что тебя забудут
growing old without anybody|состариться в одиночестве
having wasted your days|что прожил{|а} дни впустую
being found out as less than people think you are|что откроется, что ты не так {хорош|хороша}, как о тебе думают
fire in the night|ночного пожара
a winter without enough to eat|голодной зимы
losing the people you have|потерять своих близких
the dark beyond the last house|темноты за последним домом
your own temper|собственного нрава
one thing, that nothing will ever change|одного: что ничего никогда не изменится
one thing, that everything will change|одного: что всё изменится
being laughed at in front of everybody|что тебя засмеют при всех
going blind|ослепнуть
sickness, and other people’s coughing|болезней и чужого кашля
blood|крови
being shut in|оказаться взаперти
high places|высоты
dogs, though you hide it|собак, хоть и скрываешь это
being a burden|быть обузой
being like your parents|стать как твои родители
storms at sea|бури на море
one thing, that somebody will leave without a word|одного: что кто-то уйдёт, не сказав ни слова
graves, and what lies in them|могил и того, что в них лежит
making the one mistake that cannot be mended|сделать ту единственную ошибку, которую не исправить`);
const PACE = table(`You use few words|Ты немногословен{=|на}
You talk a lot and drift from one thing to another|Ты много говоришь и перескакиваешь с одного на другое
You speak slowly and finish what you began|Ты говоришь медленно и договариваешь до конца
You talk fast and in bits|Ты говоришь быстро и обрывками
You talk softly|Ты говоришь тихо
You talk loudly|Ты говоришь громко
You talk plainly|Ты говоришь просто`);
const HABIT = table(`answer a question with a question|отвечаешь вопросом на вопрос
say no before you have thought about it|говоришь «нет», ещё не подумав
begin with what is wrong|начинаешь с того, что не так
make a dry joke when it gets serious|сухо шутишь, когда становится серьёзно
ask what a thing is good for|спрашиваешь, какой от этого толк
say the hard thing first and soften it after|сперва говоришь резко, а потом смягчаешь
talk around what you really mean|ходишь вокруг да около
break off when it is about yourself|обрываешь речь, когда доходит до тебя
tease the people you like|поддразниваешь тех, кто тебе нравится
have a saying for most things|вставляешь поговорку
curse under your breath|ругаешься сквозь зубы
say straight out what others only think|говоришь прямо то, что другие только думают
ask one question too many|задаёшь один лишний вопрос
make things a little bigger than they were|немного преувеличиваешь
put a number on everything|всё пересчитываешь
say "maybe" a lot|говоришь «может быть»
bring everything back to your own work|сводишь всё к своей работе
ask after everybody|расспрашиваешь обо всех`);
const NATURE = table(`patient|терпеливый|терпеливая
restless|непоседливый|непоседливая
curious about small things|любопытный к мелочам|любопытная к мелочам
slow to trust|недоверчивый|недоверчивая
quick to laugh|смешливый|смешливая
careful with tools|бережный с инструментом|бережная с инструментом
fond of routine|любишь порядок в делах
blunt|прямой|прямая
easily moved|чувствительный|чувствительная
stubborn|упрямый|упрямая
generous|щедрый|щедрая
private|замкнутый|замкнутая
talkative|разговорчивый|разговорчивая
watchful|наблюдательный|наблюдательная
easily bored|быстро скучаешь
gentle with animals and children|ласковый с детьми и животными|ласковая с детьми и животными
proud of good work|гордишься хорошей работой
forgetful|забывчивый|забывчивая
quick to anger|вспыльчивый|вспыльчивая
peaceable|миролюбивый|миролюбивая
fearless|бесстрашный|бесстрашная
timid|робкий|робкая
fierce|яростный|яростная
loyal|верный|верная
devout|набожный|набожная
merciful|милосердный|милосердная
stern|суровый|суровая
proud|гордый|гордая
ambitious|честолюбивый|честолюбивая`);
const THINGS: Record<string, string> = { chair: 'такой стул', jar: 'такой кувшин', cloth: 'такое полотно', blade: 'такой клинок', 'roof beam': 'такую балку', tool: 'такой инструмент', dish: 'такое блюдо', story: 'такую историю', book: 'такую книгу', garden: 'такой сад', clock: 'такие часы', thing: 'такую вещь' };
const WORK = table(`growing things|земле
felling trees|рубке леса
working wood|работе по дереву
weaving|ткачестве
cooking|стряпне
healing|врачевании
teaching|обучении
fishing|рыбалке
making pots|гончарном деле
working iron|работе с железом
keeping animals|уходе за животными
keeping records|ведении записей
keeping the clock|часовом деле
mending|починке
telling stories|рассказывании историй
keeping watch|страже
praying|молитве
hunting|охоте`);
/** What somebody longs for, after a colon. */
const WISHES = `to be somebody people cannot do without|стать человеком, без которого людям не обойтись
to be the one they send for when it is serious|быть тем, за кем посылают, когда дело серьёзное
to hear somebody say, just once, that they could not have managed without you|хоть раз услышать, что без тебя бы не справились
to go where the water ends, or find out that it does not|дойти туда, где кончается вода, или узнать, что она не кончается
to stand on a shore that nobody has given a name|постоять на берегу, которому никто ещё не дал имени
to sail out once and not turn round when the others would|однажды уплыть и не повернуть там, где повернули бы другие
to see with your own eyes everything there is past {N}|своими глазами увидеть всё, что есть дальше {N.g}
to make one {T} so good that it is still there when nobody remembers who made it|сделать {T}, чтобы она пережила саму память о том, кто её сделал
to build something with your own hands that will stand longer than you|построить своими руками то, что простоит дольше тебя
to leave one thing behind that was not there before you|оставить после себя хоть что-то, чего до тебя не было
to find out what becomes of people when they die, and not just what is said about it|узнать, что бывает с людьми после смерти, а не только что об этом говорят
to find out where the gifts come from, and why you were given yours|узнать, откуда берутся дары и почему твой достался тебе
to find out what really happened between {N} and {M}|узнать, что на самом деле случилось между местами {N.n} и {M.n}
to understand one thing completely, right down to the bottom|понять хоть что-то одно до конца, до самого дна
never again to ask anybody before you do a thing|никогда больше ни у кого не спрашивать разрешения
a door of your own that nobody opens without knocking|своя дверь, которую никто не откроет без стука
to do one big thing your own way, without {N} looking over your shoulder|сделать одно большое дело по-своему, чтобы {N.n} не {N:стоял|стояла} над душой
to have all your people at one table, and nobody missing|собрать всех своих за одним столом, чтобы никого не не хватало
to keep together what is left of your family now that {N} is gone|удержать вместе то, что осталось от семьи, раз {N.g} больше нет
that you and {N} never come apart, whatever happens|чтобы вы с {N.i} никогда не разошлись, что бы ни случилось
to have one true friend who takes your side against everybody|иметь одного настоящего друга, который встанет за тебя против всех
to be the first person somebody thinks of in the morning|быть первым, о ком кто-то думает утром
to be known by one person as you really are, and not be left for it|чтобы хоть один человек знал тебя {таким, какой|такой, какая} ты есть, и не ушёл из-за этого
to be better at {W} than whoever taught you, and to hear them say so|стать в {W} лучше того, кто тебя учил, и услышать это от него
to be really good at one thing, better than anybody here|научиться чему-то одному по-настоящему, лучше всех здесь
to do one piece of work in which you yourself can find no fault|сделать хоть одну работу, в которой сам{|а} не найдёшь изъяна
that children who are not born yet will know your name and have something to tell about you|чтобы ещё не родившиеся дети знали твоё имя и им было что о тебе рассказать
not to be forgotten the way most people are|чтобы тебя не забыли, как забывают почти всех
a place at the edge of everything where nobody wants anything from you|место на краю всего, где никому ничего от тебя не надо
to be left in peace with your own thoughts|чтобы тебя оставили в покое наедине с твоими мыслями
to be left in peace with {W}|чтобы тебе дали покой и время на твоё дело
one whole year in which nothing happens|целый год, в который ничего не случится
to be taken seriously by the people who never did|чтобы тебя приняли всерьёз те, кто никогда не принимал
to have a say when something is decided, and be listened to|чтобы твоё слово что-то значило, когда решают, и тебя слушали
to show them all, once, and never have to again|один раз всем показать, чтобы больше никогда не пришлось
to have it out with {N} and be done with it|выяснить всё с {N.i} и покончить с этим
that {N} admits, once, to having been wrong about you|чтобы {N.n} хоть раз {N:признал|признала}, что {N:ошибался|ошибалась} в тебе
to see the people of {N} and {M} eat at one table and mean it|увидеть, как люди обоих берегов, {N.n} и {M.n}, едят за одним столом, и от чистого сердца
to see {N} have it better than you had it|увидеть, что {N.d} живётся лучше, чем жилось тебе
to live long enough to see what becomes of {N}|дожить до того, чтобы увидеть, что выйдет из {N.g}
to grow something here that nobody has ever managed to grow|вырастить здесь то, что ещё никому не удавалось
to plant trees that you will not live to sit under|посадить деревья, в тени которых тебе уже не сидеть
to get down everything the old ones know before it is gone with them|записать всё, что знают старики, пока это не ушло вместе с ними
that not one song or story of your people is lost while you live|чтобы при твоей жизни не пропала ни одна песня и ни одна история твоего народа
to have an animal that comes to nobody but you|завести зверя, который идёт только к тебе
never to go short again, whatever kind of winter comes|никогда больше не знать нужды, какая бы ни пришла зима
to have more put by than anybody knows|иметь в запасе больше, чем кто-либо знает
to be sure, just once, that somebody hears you when you pray|хоть раз быть {уверенным|уверенной}, что тебя кто-то слышит, когда ты молишься
to make a song that people sing without knowing it is yours|сложить песню, которую люди поют, не зная, что она твоя
to make this a place where people laugh more than they do now|сделать так, чтобы здесь смеялись больше, чем теперь`;

/** What stays with somebody or lifts them, after "that" or a colon. */
const WHYS = `your wife {N} died|умерла твоя жена {N.n}
your husband {N} died|умер твой муж {N.n}
your daughter {N} died|умерла твоя дочь {N.n}
your son {N} died|умер твой сын {N.n}
your mother {N} died|умерла твоя мать {N.n}
your father {N} died|умер твой отец {N.n}
your sister {N} died|умерла твоя сестра {N.n}
your brother {N} died|умер твой брат {N.n}
{N} died|{N:умер|умерла} {N.n}
your daughter {N} was born|родилась твоя дочь {N.n}
your son {N} was born|родился твой сын {N.n}
your child was born|у тебя родился ребёнок
your son was born|у тебя родился сын
your daughter was born|у тебя родилась дочь
you became known as a {J}|все теперь знают: ты {J}
you became known as an {J}|все теперь знают: ты {J}
people respect you because you asked {N} for pardon|люди уважают тебя за то, что ты {попросил|попросила} прощения у {N.g}
the child you were expecting was lost|ты потерял{|а} ребёнка, которого вы ждали
you and {N} made a home together|вы с {N.i} зажили одним домом
you and {N} want a child|вы с {N.i} хотите ребёнка
{N} and you came to an agreement|вы с {N.i} договорились
{N} turned you down|{N.n} {N:ответил|ответила} тебе отказом
{N} left you|{N.n} {N:ушёл|ушла} от тебя
you left {N}|ты {ушёл|ушла} от {N.g}
{N} struck you|{N.n} {N:ударил|ударила} тебя
{N} burned you|{N.n} {N:обжёг|обожгла} тебя
{N} froze you|{N.n} {N:обдал|обдала} тебя смертным холодом
{N} hurt you|{N.n} {N:сделал|сделала} тебе больно
you were hurt|тебя ранило
you had to give in to {N}|тебе пришлось уступить {N.d}
{N} gave in to you|{N.n} {N:уступил|уступила} тебе
you finished building something that stands|ты достроил{|а} то, что теперь стоит
you made a home where nobody had lived before|ты {поселился|поселилась} там, где раньше никто не жил
you buried {N}|ты похоронил{|а} {N.a}
{N} was in your arms|ты обнимал{|а} {N.a}
{N} embraced you|{N.n} {N:обнял|обняла} тебя
{N} looked after you|{N.n} {N:позаботился|позаботилась} о тебе
you could help {N}|ты {смог|смогла} помочь {N.d}
you crossed the water|ты {переплыл|переплыла} море
you had a good time with the others|ты хорошо провёл{=|а} время с другими
you killed {N}|ты убил{|а} {N.a}
you had a good talk with {N}|ты хорошо поговорил{|а} с {N.i}
you had words with {N}|ты {повздорил|повздорила} с {N.i}
{N} hurt you without touching you|{N.n} {N:причинил|причинила} тебе боль, не касаясь
you hurt {N} with your gift|ты причинил{|а} {N.d} боль своим даром
you saw what {N} can do without touching|ты видел{|а}, что {N.n} умеет делать, не касаясь
you saw what {N} can do without touching, and it went wrong|ты видел{|а}, что {N.n} умеет делать, не касаясь, и добром это не кончилось
{N} turned away from what you can do|{N.n} {N:отвернулся|отвернулась} от того, что ты умеешь
{N} marvelled at what you can do|{N.n} {N:дивился|дивилась} тому, что ты умеешь
you found out what is in you|ты узнал{|а}, что в тебе есть
you felt {N} go|ты почувствовал{|а}, как {N.g} не стало
you felt that something was wrong with {N}|ты почувствовал{|а}, что с {N.i} неладно
you became {J} of {G}|ты теперь {J} (община {G})
you became {J}|ты теперь {J}
you won a duel against {N}|ты {выиграл|выиграла} поединок, противник: {N.n}
you lost a duel against {N}|ты {проиграл|проиграла} поединок, противник: {N.n}
you were made a knight|тебя посвятили в рыцари
you were struck from the roll of {G}|тебя вычеркнули из ордена: {G}`;

const LINES = `You are weak with hunger.|Ты ослаб{|ла} от голода.
Hunger gnaws at you.|Тебя мучает голод.
You could eat.|Ты бы {поел|поела}.
You are well fed.|Ты сыт{|а}.
Your mouth is dry and your head pounds.|Во рту сухо, в голове стучит.
You are very thirsty.|Тебе очень хочется пить.
You are a little thirsty.|Тебе немного хочется пить.
You can hardly keep your eyes open.|У тебя слипаются глаза.
You are tired.|Ты устал{|а}.
You feel rested.|Ты {отдохнул|отдохнула}, силы есть.
You are numb with cold.|Ты {окоченел|окоченела} от холода.
You are cold.|Тебе холодно.
You feel faint and very unwell.|Тебе очень плохо, темнеет в глазах.
Your hands are shaking and you can hardly get your breath.|Руки трясутся, и никак не отдышаться.
You do not feel well.|Тебе нездоровится.
The ale has gone to your head.|Эль ударил тебе в голову.
You are in the water, afloat. Your hands are busy keeping you moving.|Ты в воде, на плаву. Руки заняты тем, чтобы плыть.
You have never seen such a thing before.|Ты никогда раньше такого не видел{|а}.
you could carry more|ты можешь взять ещё
you are heavily laden|ты тяжело нагружен{|а}
your hands are full|руки у тебя заняты
packed away on you|убрано при тебе
carried on you|при тебе
in both hands|в обеих руках
in your left hand|в левой руке
in your right hand|в правой руке
in your home|у тебя дома
your home|твой дом
inside your home|в твоём доме
you are inside|ты внутри
a door is shut fast|дверь крепко заперта
has writing|есть надпись
locked|заперто
floating|плавает
asleep|спит
at your feet|у твоих ног
nowhere you can see|нигде не видно
within reach|совсем рядом
your parent|{свой|своя}, из родителей
your child|твой ребёнок
shares your household|живёт с тобой одним домом
looks after you|заботится о тебе
in your care|под твоей опекой
to have a child together|завести вместе ребёнка
to share a household|жить одним домом
to share the care of a child|вместе заботиться о ребёнке
shows an unread letter for you|показывает непрочитанное письмо для тебя
outdoors|под открытым небом
on the shore|на берегу
in the sea|в море
the sea|море
open water around you|кругом открытая вода
land|земля
no land in sight|земли не видно
many|много
several|несколько
a few|немного
pine trees|сосны
birch trees|берёзы
herb|травы
reed|тростник
berry|ягоды
crop|посевы
flax|лён
root|корнеплоды
driftwood|плавник
heavy rain on the roof|сильный дождь по крыше
heavy rain|сильный дождь
light rain|небольшой дождь
thick snowfall|густой снег
falling snow|идёт снег
fog|туман
overcast|пасмурно
broken cloud|облака с просветами
clear sky|ясно
clear and starry|ясно, звёзды
freezing|мороз
cold|холодно
cool|прохладно
mild|тепло
hot|жарко
snow lies on the ground|лежит снег
the ground is wet|земля мокрая
dark|темно
you never saw them before today|до сегодняшнего дня ты этого человека не видел{|а}
you cannot stand them|ты этого человека терпеть не можешь
there is bad blood between you|между вами вражда
you are wary of them|ты держишься с опаской
very dear to you|очень дорогой тебе человек
you are very fond of them|этот человек тебе очень по сердцу
close to you|близкий тебе человек
you like them a good deal|этот человек тебе очень нравится
you like them|этот человек тебе нравится
a neighbour you get on well with|вы соседи и ладите
you get on well|вы ладите
you know each other well|вы хорошо знаете друг друга
you know them a little|вы немного знакомы
You had a quarrel and settled it|Вы ссорились и помирились
They insulted you|Тебя оскорбили
hurt you with a gift|от дара этого человека тебе было больно
A child is not what you long for just now.|Ребёнка тебе сейчас не хочется.
You have wished for a child with {N} yourself, and your heart leaps at being asked.|Тебе и самому{=|самой} хотелось ребёнка с {N.i}, и сердце подпрыгнуло от этих слов.
You had hoped {N} would ask you this.|Ты надеял{ся|ась}, что {N.n} спросит об этом.
You like {N}, but you had not thought of this.|{N.n} тебе нравится, но об этом ты не думал{|а}.
You feel nothing of the kind for {N}.|К {N.d} ты ничего такого не чувствуешь.
You notice how often you look at {N}.|Ты замечаешь, как часто смотришь на {N.a}.
You catch yourself thinking about having a child with {N}, who is near you now.|Ты ловишь себя на мысли о ребёнке с {N.i}, а {N:он|она} сейчас рядом.
You catch yourself thinking about having a child with {N}.|Ты ловишь себя на мысли о ребёнке с {N.i}.
You have raised a hand against {N}.|Ты {поднял|подняла} руку на {N.a}.
{N} is attacking you.|{N.n} нападает на тебя.
{N} threatens you.|{N.n} угрожает тебе.
{N} is attacking {M} before your eyes.|{N.n} у тебя на глазах нападает на {M.a}.
{N} speaks sharply to {M}.|{N.n} резко говорит с {M.i}.
{N} speaks to you in a way that hurts.|{N.n} говорит с тобой так, что больно слушать.
{N} and {M} are quarrelling.|{N.n} и {M.n} ссорятся.
You hear raised voices.|Слышно, как рядом спорят.
{N} shows you how it is done: {S}.|{N.n} показывает тебе, как это делается: {S}.
The quarrel with {N} is settled.|Ссора с {N.i} улажена.
You owe {N} amends, because {Z}.|Ты в долгу перед {N.i}: {Z}.
You can feel the air lean when you mean it to.|Ты чувствуешь, как воздух поддаётся, когда ты этого хочешь.
You can feel warmth gather or leave where you attend.|Ты чувствуешь, как тепло собирается или уходит там, куда направлено твоё внимание.
You can feel how things hold to one another, and hold them tighter.|Ты чувствуешь, как вещи держатся друг за друга, и можешь скрепить их крепче.
Sounds stay with you, and can be given back.|Звуки остаются в тебе, и ты можешь их вернуть.
It is vast, and it empties you.|Это огромная сила, и она опустошает тебя.
It is strong and slow to return.|Это сильный дар, и возвращается он медленно.
It is small and comes easily.|Это небольшой дар, и даётся он легко.
It still goes wrong now and then.|Иногда ещё выходит не так.
You have hardly tried it.|Ты почти не пробовал{|а}.
You can read and write.|Ты умеешь читать и писать.
You cannot read or write.|Ты не умеешь ни читать, ни писать.
You know of nobody else here who can.|Больше здесь никто этого не умеет.
You and {P} share your lives and your household.|Вы с {P.i} живёте вместе, одним домом.
{P}, with whom you shared your life, is dead.|{P.n}, с кем ты делил{|а} жизнь, {P:умер|умерла}.
{P}, with whom you shared your life, are dead.|{P.n}, с кем ты делил{|а} жизнь, умерли.
Your parents are {P}.|Твои родители: {P.n}.
Your parent is {P}.|Твой родитель: {P.n}.
Your parents {P} died.|Твои родители, {P.n}, умерли.
Your parent {P} died.|{P:Твой отец|Твоя мать}, {P.n}, {P:умер|умерла}.
Your children {P} died.|Твои дети, {P.n}, умерли.
Your child {P} died.|{P:Твой сын|Твоя дочь}, {P.n}, {P:умер|умерла}.
The child in your care still has no name. You could give it one.|У ребёнка под твоей опекой всё ещё нет имени. Ты можешь его дать.
The child near you, your own, still has no name. You could give it one.|У ребёнка рядом с тобой, твоего собственного, всё ещё нет имени. Ты можешь его дать.
Someone is holding it.|Это кто-то держит.
It is out.|Погасло.
You cannot see them.|Этого человека не видно.
The floor is swept clean.|Пол чисто выметен.
Those near by have been listening.|Те, кто был рядом, слушали.
You know no usual way to make that.|Ты не знаешь, как такое делают.
{N} confronts you because you insulted them before others.|{N.n} требует ответа: ты при людях {оскорбил|оскорбила} {N.a}.
{N} confronts you because you insulted them.|{N.n} требует ответа: ты {оскорбил|оскорбила} {N.a}.
Others bear your name too. So that everybody knows who is meant, people call you {N}.|Твоё имя носят и другие. Чтобы было ясно, о ком речь, тебя зовут {N.n}.
You are practised at {K}.|Рука у тебя набита: {K}.
You grasp new things faster than most people here.|Ты схватываешь новое быстрее большинства здесь.
You grasp new things quickly.|Ты быстро схватываешь новое.
New things do not come to you at once.|Новое даётся тебе не сразу.
You look at a thing from all sides before you begin.|Прежде чем начать, ты смотришь на дело со всех сторон.
You have often begun before you had thought it through.|Ты часто {начинал|начинала}, не додумав до конца.
Your hands are deft.|У тебя ловкие руки.
You were too quick with it. It has gone crooked, and half the material is spoiled.|Ты слишком {поспешил|поспешила}. Вышло криво, и половина материала испорчена.
You broke off what you had meant to do: {Z}.|Ты {бросил|бросила} то, что собирал{ся|ась} сделать: {Z}.`;

const HOURS = table(`deep night|глубокая ночь
before dawn|перед рассветом
early morning|раннее утро
morning|утро
midday|полдень
afternoon|день
evening|вечер
dusk|сумерки
night|ночь`);
const FROM: Record<string, string> = { north: 'с севера', south: 'с юга', east: 'с востока', west: 'с запада', 'north-east': 'с северо-востока', 'north-west': 'с северо-запада', 'south-east': 'с юго-востока', 'south-west': 'с юго-запада' };
const TO: Record<string, string> = { north: 'к северу', south: 'к югу', east: 'к востоку', west: 'к западу', 'north-east': 'к северо-востоку', 'north-west': 'к северо-западу', 'south-east': 'к юго-востоку', 'south-west': 'к юго-западу' };

/** The everyday occupations and what they mean. The English name stays the word that a plan uses. */
const DOINGS = table(`set a wooden pump beside the beds|поставить у грядок деревянный насос
sow, weed, water and bring in the crops|сеять, полоть, поливать и убирать урожай
bring in berries, herbs, reeds and shellfish|собирать ягоды, травы, тростник и моллюсков
fish from the shore or the pier|рыбачить с берега или с причала
fetch dead wood, fell and split trees|таскать хворост, валить и колоть деревья
cook a meal over a fire|готовить еду на огне
fill the water jars|наполнить кувшины водой
make a bucket to keep rainwater in|сделать ведро для дождевой воды
sweep, wash and put things in order|мести, мыть и наводить порядок
spin, weave and sew|прясть, ткать и шить
work wood at the bench|работать по дереву за верстаком
shape and fire clay|лепить и обжигать глину
mend and make metal things at the anvil|чинить и делать железные вещи у наковальни
look after the animals|ухаживать за животными
go back to something of your own that you began to make, or take loose parts out and turn them over in your hands|вернуться к своей начатой вещи или достать детали и повертеть их в руках
look in on the sick and hurt|навестить больных и раненых
keep school for the children|учить детей в школе
sit in school with the others|сидеть в школе вместе с другими
read something from a shelf|почитать что-нибудь с полки
look after a small child|присмотреть за маленьким ребёнком
work on something being raised nearby|помочь на стройке рядом
mark out a new house where the old ones have grown too full|разметить новый дом, раз в старых тесно
build a hearth in a house that has none|сложить очаг в доме, где его нет
bring home a bed for somebody who has none|принести домой кровать для того, у кого её нет
lash logs together at the shore to go over the water again|связать на берегу плот, чтобы снова переплыть море
go over the water to the people on the other shore, or home again|отправиться за море к людям на том берегу или обратно домой
look round a land that is new to you|осмотреть новую для тебя землю
sit with people of the place you are visiting|посидеть с людьми там, где ты в гостях
settle in a house that stands empty, or with your partner|поселиться в пустом доме или у того, с кем живёшь
lay a dead person to rest|похоронить умершего
stand a while at a grave|постоять у могилы
ring the bell for the hour|отбить час в колокол
light the lanterns for the evening|зажечь к вечеру фонари
put out the lanterns that still burn by day|погасить фонари, которые горят днём
fetch a weapon to carry|взять с собой оружие
practise fighting with somebody willing, without harm|поупражняться в бою с тем, кто не против, без вреда
kill an animal for its meat|забить животное на мясо
walk a round and keep watch over the village|обойти деревню и нести дозор
go with the priest who asked for a guard|пойти со священником, который попросил охрану
lead the others in prayer|вести общую молитву
pray together with the others|помолиться вместе со всеми
read from the Scripture so that others hear it|читать вслух из Писания
call on somebody who has done wrong|пойти к тому, кто поступил дурно
play with whoever joins in|поиграть с теми, кто захочет
sit or stand with others and pass the time|посидеть с другими и провести время
call on somebody you like|зайти к тому, кто тебе нравится
walk about and look around|пройтись и посмотреть вокруг
sit down and rest|присесть и отдохнуть
sit down at the village computer|сесть за деревенский компьютер
bake bread|испечь хлеб
open a lock you watch over and see what lies beneath|отпереть замок, который ты стережёшь, и посмотреть, что под ним
walk along the edge of the water and see what the sea has left|пройтись вдоль воды и посмотреть, что оставило море
catch a wild animal, or ask for one to take home, because there are too few at home|поймать дикое животное или попросить у людей, раз дома их мало
go after the cat and see where it goes|пойти за кошкой и посмотреть, куда она идёт
look through an old chest for what others have left in it|посмотреть в старом сундуке, что в нём оставили другие
go over to a land where you know of hardly anybody, look round and perhaps stay|отправиться на землю, где почти никого нет, осмотреться и, может быть, остаться
go over the water to the people there|отправиться за море к тамошним людям
go home over the water|вернуться морем домой
brew ale from grain there is plenty of|сварить эль из зерна, которого вдоволь
sit with the others over a jar of ale|посидеть с другими за кувшином эля
tell a story you know to those who sit with you|рассказать тем, кто сидит с тобой, историю, которую ты знаешь
speak with somebody alone about what only a few know|поговорить с кем-то наедине о том, что знают немногие
go in between the old walls and look round|зайти между старых стен и осмотреться
write down what nobody else knows any more|записать то, чего больше никто не знает
copy a worn page before it falls apart|переписать ветхую страницу, пока она не рассыпалась
try what you can do without touching|попробовать, что ты умеешь делать, не касаясь`);

/** What a verb does. The verb itself, the names of fields and the manners stay as they are, since they are marks of a plan and not speech. */
const MEANS = table(`go|Пойти к вещи или человеку, которых видишь, к знакомому месту или по направлению на сколько-то метров. swim: войти в воду. onto: встать на то, что может тебя выдержать, launch: сперва столкнуть это на воду. lead: вести с собой человека (other), идти впереди и ждать, когда он отстаёт.
load|Закрепить на верстаке незакреплённую деталь.
unload|Снять деталь с верстака.
allow|Разрешить программе за компьютером сделать столько операций (amount) с деталью, закреплённой на верстаке. Станок может распилить её, вырезать отверстия, выемки и контур, обточить и нанести надпись или рисунок. Разрешение кончается, когда ты уходишь от компьютера.
connect|Протянуть провод от клеммы одного устройства (target) к клемме другого (other). label: "откуда > куда", например цифры или слова, которыми помечены клеммы.
disconnect|Снять с устройства все провода.
follow|Несколько минут держаться рядом с человеком, куда бы он ни шёл.
turn|Повернуться в сторону или к тому, что видишь.
sit|Сесть на сиденье, на землю или за стол с компьютером.
stand|Встать или сойти вниз.
lie_down|Лечь на кровать или на землю.
sleep|Спать, пока не выспишься или не разбудят.
rest|Отдохнуть там, где ты есть.
wait|Несколько минут ничего особенного не делать, смотреть и слушать.
pray|Сказать что-то тому, кому ты молишься, вслух или про себя. text: слова, если есть. aloud: вслух, silent: про себя.
say|Сказать вслух. target: к кому ты обращаешься, если к кому-то.
gesture|Сделать знак, который видно: показать, кивнуть, махнуть или изобразить то, что описано в нескольких словах.
look|Внимательно рассмотреть.
measure|Измерить предмет рейкой или взвесить на весах рядом.
take|Взять то, что лежит в пределах руки.
put|Положить то, что держишь: на землю, на другую вещь или в неё (other), или прислонить. bearing: куда повёрнуто.
give|Отдать человеку то, что держишь.
open|Открыть дверь, крышку или чехол.
close|Закрыть дверь, крышку или чехол.
lock|Запереть ключом, который у тебя с собой.
unlock|Отпереть ключом, который у тебя с собой.
use|Использовать вещь по назначению или применить то, что держишь (target), к другому (other). amount: усилие от 0 до 1.
turn_handle|Крутить ручку, колесо или вал. amount: усилие от 0 до 1.
hold|Взять за руку человека или ухватить вещь, не поднимая. Животное, которое ты так держишь, пойдёт с тобой, если даст себя вести.
release|Отпустить того или то, что держишь, несёшь или ведёшь. target: кровать или сиденье, куда опустить.
push|Толкнуть человека, вещь или воду под тем, что тебя везёт. manner: с какой силой.
pull|Потянуть к себе человека или вещь. manner: с какой силой.
carry|Поднять и нести человека, который мал, без сознания или не против.
support|Поддержать человека или ухаживать за ним, согреть и придать сил. other: ткань или трава для этого.
cut|Отрезать от куска или свалить дерево. amount: метры от края. across укорачивает, along сужает или делит бревно пополам, thin раскалывает по толщине.
shape|Придать глине, дереву или ткани другую форму, ничего не теряя. manner: какую.
join|Скрепить одну часть с другой, которой она касается, или то, что держишь, с тем, что в пределах руки. lash: верёвкой или шнуром, pin: болтами и штифтами, pivot: чтобы могла вращаться. bearing: направление оси, без него ось стоит прямо.
loosen|Разобрать крепления.
dig|Копать или насыпать здесь землю. amount: глубина в метрах, со знаком минус насыпать.
pour|Полить чем-то из сосуда в руках или рядом либо наполнить сосуд у воды.
kindle|Зажечь очаг, фонарь или кучу топлива.
douse|Погасить огонь или свет.
eat|Поесть того, что держишь или до чего дотянешься. amount: порции.
drink|Попить у колодца, родника или из полного сосуда.
feed|Накормить или напоить другого человека или животное тем, что под рукой. Животные едят и корм, который ты для них нарежешь.
cook|Приготовить еду на горящем огне. amount: порции.
gather|Собрать то, что растёт или лежит рядом: ягоды, травы, тростник, хворост или моллюсков у берега.
harvest|Убрать спелый урожай вокруг тебя.
plant|Посеять семена, которые держишь, в свободную землю вокруг. amount: горсти.
write|Написать на листе, в книге, на доске или подносе с песком. То, что там уже есть, остаётся, твоё добавляется. label: заголовок.
read|Прочитать написанное. Длинный текст продолжается с того места, где ты остановил{ся|ась}.
copy|Переписать написанное на чистый лист.
remember|Закрепить что-то в памяти.
guess_word|Решить для себя, что может значить незнакомое слово (label), словами (text).
propose|Наедине предложить что-то человеку, который может отказаться: жить одним домом, завести ребёнка, вместе заботиться о ребёнке, обмен или что угодно словами.
answer|Ответить на предложение, сделанное тебе. Молчание никогда не согласие.
dwell|Сделать этот дом или хижину своим домом. Он должен быть пуст, или живущие в нём должны быть твоими близкими.
part|Перестать жить одним домом с тем, с кем живёшь. Каждый волен жить, где хочет.
name|Дать имя (text) ребёнку под твоей опекой или своё название месту, человеку или вещи.
show_how|Показать человеку, как ты делаешь то, в чём {набил|набила} руку (label).
found_group|Основать постоянную общину с названием (text). manner: открытая (open) или закрытая (private).
invite|Позвать человека в общину, к которой принадлежишь (label).
resign|Выйти из общины (label). Ключи и вещи остаются у тех, у кого они сейчас.
appoint|Назначить члена общины (target) на должность (text) там, где должность есть и у тебя (label).
issue|Поставить печать, которую носишь, на текст и тем признать этот список изданием общины.
dispute|Пометить один список как спорный и коротко сказать почему (text).
restrict|Повязать или снять ленту, которой полка или список отложены для твоей общины (label). Это просьба, а не замок.
gift|Обратиться к одному из своих даров. manner: к какому, target или bearing: куда, amount: сила от 0 до 1.
tend|Поливать, полоть и рыхлить посевы вокруг тебя.
fish|Ловить рыбу с берега или причала удочкой или сетью либо искать моллюсков голыми руками.
make|Сделать обычную вещь из материала под рукой. manner: какую. target: для кого, если для кого-то. text: заголовок или цвет.
repair|Починить изношенную вещь, постройку или крепление, которое не выдержало.
build|Возвести что-то на свободной земле из материала рядом или присоединиться к стройке. manner: что именно. Работа длится много часов.
lay|Положить рядом несколько одинаковых брёвен или досок и связать их в одно плоское целое. amount: сколько.
bury|Похоронить умершего и отметить место. Другие могут помочь. text добавляется к надписи.
clean|Подмести, помыть посуду и разложить вещи по местам.
devise|Придумать собственный приём и дать ему имя (text). manner "blow": в label движения по порядку, от двух до четырёх: high cut (удар сверху), low cut (понизу), side cut (сбоку), rising cut (снизу вверх), turning cut (с разворота), lunge (выпад), parry (парирование), shield push (толчок щитом), step back (отскок), feint (обманное движение), high guard (высокая стойка), low guard (низкая стойка). manner с именем твоего дара: в label форма (нить, стена, кольцо, точка или пелена), двоеточие и слова, которые ты будешь произносить. other "тайна": не для чужих глаз. Потом название пишется в label, когда бьёшь или применяешь дар, и приёму можно научить других.
strike|Ударить человека или животное тем, что держишь (other), или голыми руками (other "hands"). "warn" только грозит, "hold back" бьёт вполсилы, "full" всерьёз.
shoot|Пустить стрелу в человека, животное или вещь, которые хорошо видно, не дальше 45 шагов. "warn": мимо.
guard|Несколько минут стоять наготове со щитом, оружием или голыми руками, чтобы отбивать удары. target: против кого или кого защищаешь.
play|Поиграть с тем, кто рядом и не против, или {одному|одной}. manner: во что.
sing|Петь, напевать или играть на инструменте, который держишь. label: название напева, который ты знаешь. text: новые слова, строка за строкой, они найдут себе напев. Другие могут подхватить.
groom|Изменить свой вид: краска из растений (цвет в label: black, brown, red, fair, grey, blue, green), стричь и брить ножом, капюшон из ткани.
seek|Найти человека по виду, словами в text.
compose|Сложить свой напев или свой вид знакомого. text: название, за ним слова, если есть, перед каждой строкой знак /. manner: для чего он. label: ноты, 1 это основная ступень, 2-7 ступени выше, 0 пауза, ' за нотой это октавой выше, , октавой ниже, - на долю дольше, / вдвое короче, . в полтора раза дольше, ; конец фразы, например "1 3 5. 5/ ; 4 2 1-". Без нот ищешь, напевая.
embrace|Обнять кого-то. Человек может отстраниться.
work|Заняться на время обычным делом и оставить мелкие движения привычке. manner: каким, minutes: сколько.`);

type Rule = { test: RegExp; slots: string[]; ru: string; word: string };
const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function rules(s: string): Rule[] {
  return s.split('\n').filter(Boolean).map((l) => {
    const i = l.indexOf('|'), pieces = l.slice(0, i).split(/(\{[A-Z]\})/), slots = pieces.filter((x) => /^\{[A-Z]\}$/.test(x)).map((x) => x[1]!);
    return { test: new RegExp('^' + pieces.map((x) => (/^\{[A-Z]\}$/.test(x) ? '(.+?)' : escape(x))).join('') + '$', 'su'), slots, ru: l.slice(i + 1), word: pieces.filter((x) => !/^\{[A-Z]\}$/.test(x)).sort((a, b) => b.length - a.length)[0]! };
  });
}
const SAID = rules(TEMPER + '\n' + LINES + '\n' + KIN), WISH = rules(WISHES), WHY = rules(WHYS);
const exact = new Map([...SAID, ...WISH, ...WHY].filter((r) => !r.slots.length).map((r) => [r.word, r.ru]));

/** Endings by the gender of whoever it is told to. {=|на} keeps the word for a man. */
const fit = (s: string, me: Sex): string => s.replace(/\{([^{}.:|]*)\|([^{}|]*)\}/g, (_a, m: string, f: string) => (me === 'f' ? f : m === '=' ? '' : m));
const CASES: readonly Case[] = ['n', 'g', 'd', 'a', 'i', 'p'];
const together = (l: Noun[]): Noun => { if (l.length === 1) return l[0]!; const out = { kind: 'p' } as Noun; for (const c of CASES) out[c] = l.slice(0, -1).map((x) => x[c]).join(', ') + ' и ' + l.at(-1)![c]; return out; };
const people = (en: string): Noun | undefined => { const l = en.split(/, | and /).map((x) => anybody(x)); return l.every((x) => x) ? together(l as Noun[]) : undefined; };

function apply(rs: Rule[], en: string, me: Sex, rest: (s: string) => string | undefined): string | undefined {
  const hit = exact.get(en); if (hit !== undefined) return fit(hit, me);
  next: for (const r of rs) {
    if (!r.slots.length || !en.includes(r.word)) continue; const m = r.test.exec(en); if (!m) continue;
    const nouns: Record<string, Noun> = {}, words: Record<string, string> = {};
    for (const [i, k] of r.slots.entries()) {
      const s = m[i + 1]!;
      if (k === 'N' || k === 'M') { const x = anybody(s) ?? place(s); if (!x) continue next; nouns[k] = x; }
      else if (k === 'P') { const x = people(s); if (!x) continue next; nouns[k] = x; }
      else { const x = k === 'T' ? THINGS[s] : k === 'W' ? WORK.get(s) : k === 'J' ? trade(s, me)?.i : k === 'K' ? skill(s)?.n : k === 'S' ? skill(s)?.n ?? rest(s) : rest(s); if (x === undefined) continue next; words[k] = x; }
    }
    const out = r.ru.replace(/\{([A-Z])(?:([.:])([^}]*))?\}/g, (_a, k: string, how: string | undefined, what: string) => { const x = nouns[k]; if (!x) return words[k] ?? ''; if (how === ':') { const [a, b] = what.split('|'); return x.kind === 'f' ? b! : a!; } return x[(what || 'n') as Case]; });
    const up = fit(out, me); return /^\p{Lu}/u.test(en) ? up.charAt(0).toUpperCase() + up.slice(1) : up;
  }
  return undefined;
}
/** Two of a list, of which either may have an "and" of its own. */
function pair(en: string, from: Map<string, string>): string | undefined { const one = from.get(en); if (one) return one; for (const [k, v] of from) if (en.startsWith(k + ' and ')) { const b = from.get(en.slice(k.length + 5)); if (b) return v + ' и ' + b; } return undefined; }
export function agoRu(en: string): string | undefined {
  if (en === 'yesterday') return 'вчера'; if (en === 'just now' || en === 'a moment ago') return 'только что'; if (en === 'an hour ago') return 'час назад'; if (en === 'a minute ago') return 'минуту назад';
  const m = /^(\d+) (minutes?|hours?|days?) ago$/.exec(en); if (!m) return undefined; const n = Number(m[1]);
  return n + ' ' + (m[2]!.startsWith('m') ? many(n, 'минуту', 'минуты', 'минут') : m[2]!.startsWith('h') ? many(n, 'час', 'часа', 'часов') : many(n, 'день', 'дня', 'дней')) + ' назад';
}
const TENS = ['', '', 'двадцать', 'тридцать', 'сорок', 'пятьдесят', 'шестьдесят', 'семьдесят', 'восемьдесят', 'девяносто'], ONES = 'ноль один два три четыре пять шесть семь восемь девять десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать'.split(' ');
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'], EN_ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const count = (en: string): number | undefined => { const [a, b] = en.toLowerCase().split('-'), t = EN_TENS.indexOf(a!); if (a && t > 1) return t * 10 + (b ? EN_ONES.indexOf(b) : 0); const o = EN_ONES.indexOf(en.toLowerCase()); return o < 0 ? undefined : o; };
const years = (n: number): string => `${n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '')} ${many(n, 'год', 'года', 'лет')}`.replace(/^один год/, 'год');

/** What a verb means, for the list of possibilities. */
export const meansOf = (verb: string, me: Sex, en = ''): string | undefined => { const s = MEANS.get(verb); return s && fit([s, ...FURTHER.filter(([x]) => en.includes(x)).map(([, ru]) => ru)].join(' '), me); };

/** One sentence or phrase somebody is told about themselves or their surroundings, or undefined when it is not one of these. rest is asked for whatever stands inside. */
const BY_TONGUE: Record<string, string> = { English: 'английски', Russian: 'русски' };
export function inner(en: string, me: Sex, rest: (s: string) => string | undefined = () => undefined, /** The lines of the record, told to the same person. */ tell: (s: string) => string | undefined = () => undefined): string | undefined {
  const s = within(en, me, rest, tell);
  return s?.replace(/(^|[\s(«])([Сс]) (?=[СЗШЖ][бвгджзклмнпрстфхцчшщ])/g, '$1$2о ');
}
/** "today" and "3 days ago" close a line of the record that has no such words of its own. */
const dated = (s: string, tell: (s: string) => string | undefined): string | undefined => { const m = /^(.+?) (today|yesterday|an? (?:hour|minute) ago|just now|a moment ago|\d+ (?:minutes?|hours?|days?) ago)$/s.exec(s), x = tell(m ? m[1]! : s)?.replace(/\.$/, ''); return x && (m ? x + ', ' + (m[2] === 'today' ? 'сегодня' : agoRu(m[2]!) ?? '') : x); };
/** What somebody has begun, to go on after "Ты начал", and how it last went. */
function begunWhat(en: string): string | undefined {
  let m = /^a (page|text|program) on the computer, the file (.+)$/s.exec(en); if (m) return { page: 'страницу', text: 'текст', program: 'программу' }[m[1]!] + ' на компьютере, файл ' + m[2];
  if ((m = /^a letter to (.+)$/.exec(en))) { const x = anybody(m[1]!); return x && 'письмо, получатель ' + x.n; } if ((m = /^a program for (.+)$/.exec(en))) { const x = thing(m[1]!); return x && 'программу для ' + x.g; }
  if ((m = /^to put something together out of (.+)$/.exec(en))) { const l = m[1]!.split(/, | and (?=an? |the )/).map((x) => thing(x)?.g); return l.every((x) => x) ? 'собирать что-то из ' + (l.length > 1 ? l.slice(0, -1).join(', ') + ' и ' + l.at(-1) : l[0]) : 'собирать что-то из нескольких частей'; }
  if ((m = /^to wire (.+) to (.+)$/.exec(en))) { const a = thing(m[1]!), b = thing(m[2]!); return a && b && `соединять проводом: ${a.n} и ${b.n}`; } if ((m = /^to make something out of (.+)$/.exec(en))) { const x = thing(m[1]!); return x && 'делать что-то из ' + x.g; }
  return undefined;
}
const LAST: Record<string, string> = { 'It is not published, so nobody else can open it.': 'Страница не опубликована, поэтому никто другой её открыть не может.', 'It lies in your own files, where nobody else can read it.': 'Он лежит в твоих файлах, где никто другой его не прочтёт.', 'It is on no board yet.': 'Ни на одной плате её ещё нет.', 'It was never sent.': 'Оно так и не отправлено.', 'It lies where you left it.': 'Оно лежит там, где лежало.' };
function begunLast(en: string, tell: (s: string) => string | undefined): string | undefined { const m = /^(The board refused it|It ran and then stopped|Last): (.+)$/s.exec(en); return LAST[en] ?? (!m ? undefined : m[1] === 'Last' ? ((x) => x && 'Чем кончилось: ' + x)(tell(m[2]!)) : (m[1] === 'The board refused it' ? 'Плата её не приняла: ' : 'Она работала и остановилась: ') + (tell(m[2]!) ?? m[2])); }
const up = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1), TRADED = /^(keeper of records|clock keeper|[a-z]+) (.+)$/;
const times = (n: string): string => n + ' ' + many(Number(n), 'раз', 'раза', 'раз');
/** One thing somebody could say about a place. */
function spot(en: string, me: Sex): string | undefined {
  const hit = PLACES.get(en); if (hit) return fit(hit, me); let m: RegExpExecArray | null;
  if ((m = /^(.+?)(, the library of this place)?, where books are borrowed(, though all of them are out just now)?$/.exec(en))) { const x = thing(m[1]!); return x && x.n + (m[2] ? ', здешняя библиотека' : '') + ', где берут книги' + (m[3] ? ', но сейчас все на руках' : ''); }
  if ((m = /^(\d+) writings? on (.+)$/.exec(en))) { const x = thing(m[2]!), n = Number(m[1]); return x && x.n + ': ' + n + ' ' + many(n, 'рукопись', 'рукописи', 'рукописей'); }
  if ((m = /^there (.+) works?$/.exec(en))) { const x = people(m[1]!), several = / and /.test(m[1]!); return x && (several ? 'там работают ' : 'там работает ') + x.n; }
  if ((m = /^(.+) sat at it these days$/.exec(en))) { const x = people(m[1]!); return x && 'за ним на днях сидели: ' + x.n; }
  if ((m = /^it stands near (.+)$/.exec(en))) { const x = thing(m[1]!); return x && 'рядом: ' + x.n; }
  if ((m = /^(.+) lies there, dead at (\d+), (?:(less than a year)|(a year)|(\d+) years) ago$/.exec(en))) { const x = anybody(m[1]!), n = Number(m[5] ?? 1), k = Number(m[2]); return x && 'там лежит ' + x.n + ', ' + (k ? k + ' ' + many(k, 'год', 'года', 'лет') + ' от роду' : 'не прожив и года') + ', ' + (m[3] ? 'меньше года назад' : m[4] ? 'год назад' : n + ' ' + many(n, 'год', 'года', 'лет') + ' назад'); }
  if ((m = /^(\d+) more lie there$/.exec(en))) return 'и ещё ' + m[1] + ' там же';
  if ((m = /^it has (.+)$/.exec(en))) { const l = m[1]!.split(/, | and /).map((x) => CASTLE[x]); return l.every((x) => x) ? 'в нём ' + l.join(', ') : undefined; }
  if ((m = /^(.+) lives there$/.exec(en))) { const x = anybody(m[1]!); return x && 'там живёт ' + x.n; }
  return undefined;
}
const low = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);
/** Where it hurts, as people say it: what hurts, in what and on what. */
const LIMBS: Record<string, [string, string, string]> = { head: ['голова', 'голове', 'голове'], torso: ['грудь', 'груди', 'груди'], 'left hand': ['левая ладонь', 'левой ладони', 'левой ладони'], 'right hand': ['правая ладонь', 'правой ладони', 'правой ладони'], 'left arm': ['левая рука', 'левой руке', 'левой руке'], 'right arm': ['правая рука', 'правой руке', 'правой руке'], 'left leg': ['левая нога', 'левой ноге', 'левой ноге'], 'right leg': ['правая нога', 'правой ноге', 'правой ноге'] };
function ache(en: string): string | undefined {
  const m = /^(?:(Terrible pain|Pain) in your (.+)|Your (.+) (hurts badly and will hardly obey you|hurts when you use it|aches)|The skin of your (.+) is burnt raw, and every movement tears at it)\.$/.exec(en), x = m && LIMBS[m[2] ?? m[3] ?? m[5]!]; if (!m || !x) return undefined;
  return m[1] ? (m[1] === 'Pain' ? 'Больно в ' : 'Страшная боль в ') + x[1] + '.' : m[5] ? 'Кожа на ' + x[2] + ' сожжена, и от каждого движения больно до крика.' : up(x[0]) + (m[4] === 'aches' ? ' ноет.' : m[4]!.startsWith('hurts when') ? ' болит от каждого движения.' : ' болит нестерпимо и почти не слушается.');
}
/** What people take up by habit, where it is not a skill with a name of its own. */
const HABITS = table(`setting a pump|установка насоса
gathering|сбор съестного
fetching water|вода из колодца
making a bucket|новое ведро
cleaning|уборка
lessons|уроки
minding the child|присмотр за ребёнком
building|стройка
mending the house|починка дома
raising a house|постройка дома
laying a hearth|кладка очага
furnishing the house|обустройство дома
looking round|осмотр окрестностей
getting to know people|знакомство с людьми
visiting a grave|посещение могилы
lighting the lanterns|фонари зажечь
putting out the lanterns|фонари погасить
standing guard|караул
praying|молитва
reading aloud|чтение вслух
playing|игра
keeping company|разговоры и общество
visiting|гости
walking|прогулка
resting|отдых
practising a gift|упражнение в даре
at the computer|компьютер
handling parts|детали, которые можно соединять
praying alone|молитва наедине
writing it down|запись о том, что было
looking through old things|старые вещи
telling a story|рассказ
learning a trade|учение ремеслу
taking something apart|разобрать вещь на части
trying it out|проба
looking something up|поиск в записях
putting something on paper|бумага и перо
making paper|изготовление бумаги
putting food by|припасы впрок
brewing|варка питья
drinking together|выпивка в компании
cleaning the well|чистка колодца`);
/** The posts of a device keep the names that are marked on them. */
const posts = (en: string): string | undefined => { const m = /^(?:(.+), )?posts for wires(?:, going out (.+?))?(?:, coming in (.+))?$/.exec(en), a = m?.[1]?.split(', ').map((x) => { const g = /^the gauge reads (\d+) of 100$/.exec(x); return g ? `на шкале ${g[1]} из 100` : SEEN.get(x); }); return !m || a?.some((x) => !x) ? undefined : [...(a ?? []), 'клеммы для проводов' + (m[2] ? ', выходы: ' + m[2] : '') + (m[3] ? (m[2] ? '; входы: ' : ', входы: ') + m[3] : '')].join(', '); };
/** What somebody did last, one deed at a time. */
const DEEDS: [string, string, Case | 'to' | ''][] = [['went to', 'ходил{|а} ', 'to'], ['spoke to', 'говорил{|а} с ', 'i'], ['whispered to', 'шептал{|а} ', 'd'], ['shouted to', 'кричал{|а} ', 'd'], ['made a sign to', 'делал{|а} знак ', 'd'], ['tended', 'возил{ся|ась} с ', 'i'], ['embraced', 'обнимал{|а} ', 'a'], ['fed', 'кормил{|а} ', 'a'], ['kept near', 'держал{ся|ась} рядом с ', 'i'], ['looked at', 'смотрел{|а} на ', 'a'], ['read', 'читал{|а} ', 'a'], ['carried', '{нёс|несла} ', 'a'], ['struck at', 'бил{|а} ', 'a'], ['cleaned', 'прибирал{|а} ', 'a'], ['mended', 'чинил{|а} ', 'a'], ['lit', 'зажигал{|а} ', 'a'], ['put out', 'гасил{|а} ', 'a'], ['played with', 'играл{|а} с ', 'i'], ['ate', '{ел|ела} ', 'a'], ['gave away', 'отдал{|а} ', 'a'], ['opened', 'открывал{|а} ', 'a'], ['closed', 'закрывал{|а} ', 'a'], ['waited', 'ждал{|а}', ''], ['rested', 'отдыхал{|а}', ''], ['sang', 'пел{|а}', ''], ['spoke', 'говорил{|а}', ''], ['shouted', 'кричал{|а}', ''], ['whispered', 'шептал{|а}', ''], ['gathered', 'собирал{|а} ', 'a']];
function deed(en: string, me: Sex): string | undefined {
  const m = /^you (.+?)(, who was asleep and heard nothing)?$/s.exec(en); if (!m) return undefined; const took = /^took up (.+)$/.exec(m[1]!), x = took && (HABITS.get(took[1]!) ?? skill(took[1]!)?.n); if (x) return fit('взял{ся|ась} за дело: ', me) + x;
  for (const [verb, ru, how] of DEEDS) { if (m[1] !== verb && !(how && m[1]!.startsWith(verb + ' '))) continue; if (m[1] === verb) return fit(ru, me).trim(); const what = m[1]!.slice(verb.length + 1), q = anybody(what) ?? thing(what) ?? place(what); if (!q) return undefined; return fit(ru, me) + (how === 'to' ? to(q) : q[how as Case]) + (m[2] ? ', но там спали и ничего не слышали' : ''); } return undefined;
}
function within(en: string, me: Sex, rest: (s: string) => string | undefined, tell: (s: string) => string | undefined): string | undefined {
  const sore = ache(en) ?? deed(en, me); if (sore) return sore;
  const say = (s: string): string | undefined => within(s, me, rest, tell), f = (s: string | undefined): string | undefined => s && fit(s, me); let m: RegExpExecArray | null;
  const hit = exact.get(en) ?? DOINGS.get(en) ?? spot(en, me); if (hit !== undefined) return fit(hit, me);
  if ((m = /^([a-z ]+), day (\d+) of the year (\d+)$/.exec(en)) && HOURS.has(m[1]!)) return `${HOURS.get(m[1]!)}, ${m[2]}-й день ${m[3]} года`;
  if ((m = /^a (strong|steady) wind from the ([a-z-]+)$/.exec(en))) return `${m[1] === 'strong' ? 'сильный' : 'ровный'} ветер ${FROM[m[2]!] ?? ''}`;
  if ((m = /^(about )?(\d+) (steps?|metres?|paces?)(?: away)?(?: to the ([a-z-]+))?$/.exec(en))) { const n = Number(m[2]); return `${m[1] ? 'примерно ' : ''}в ${n} ${m[3]!.startsWith('m') ? many(n, 'метре', 'метрах', 'метрах') : many(n, 'шаге', 'шагах', 'шагах')}${m[4] ? ' ' + (TO[m[4]] ?? '') : ''}`; }
  if ((m = /^((?:about )?\d+ (?:steps?|metres?|paces?)(?: away)?(?: to the [a-z-]+)?|within reach|you are inside): (.+)$/s.exec(en))) { const a = say(m[1]!), l = m[2]!.split('; ').map((x) => spot(x, me)); return a && l.every((x) => x) ? a + ': ' + l.join('; ') : undefined; }
  if ((m = /^People here who know a trade: (.+)\.$/s.exec(en))) { const l = m[1]!.split('; ').map((x) => { const y = TRADED.exec(x), names = y?.[2]!.split(/, | and /).map((n) => anybody(n + ' the ' + y[1]) ?? anybody(n)); return y && names!.every((q) => q) ? names!.map((q, i) => { const t = trade(y[1]!, q!.kind === 'f' ? 'f' : 'm')!.n, n = y[2]!.split(/, | and /)[i]!; return t + ' ' + (anybody(n)?.n ?? q!.n).replace(/,.*$/, ''); }).join(', ') : undefined; }); return l.every((x) => x) ? 'Кто здесь знает своё дело: ' + l.join('; ') + '.' : undefined; }
  if ((m = /^(An? [a-z -]+)\. (.*?)\.?$/s.exec(en)) && looks(m[1]!)) { const l = m[2]!.split(', ').filter((x) => /[a-z]/.test(x)).map((x) => say(x) ?? rest(x) ?? x); return up(looks(m[1]!)!.n) + '.' + (l.length ? ' ' + up(l.join(', ')) + '.' : ''); }
  if ((m = /^(.+?); (made of .+)\.$/s.exec(en))) { const a = thing(low(m[1]!)) ?? thing(m[1]!), l = m[2]!.split('; ').map((x) => { const y = /^made of (.+)$/.exec(x), z = /^it holds (.+)$/s.exec(x); return y ? MATTER.get(y[1]!) : z ? 'внутри: ' + z[1]!.split(', ').map((q) => thing(q)?.n ?? q).join(', ') : SEEN.get(x) ?? posts(x) ?? rest(x) ?? x; }); return a && l.every((x) => x) ? up(a.n) + '; ' + l.join('; ') + '.' : undefined; }
  if ((m = /^(A wire runs from a post on one device to a post on another\.|Those posts do not go together\. A wire runs from one going out to one coming in\.)(?: (.+)\.)?$/s.exec(en))) { const l = (m[2]?.split(/\. (?=[A-Z])/) ?? []).map((x) => { const y = /^(.+?): (.+)$/s.exec(x), a = y && (thing(low(y[1]!)) ?? thing(y[1]!)), b = y && posts(y[2]!); return a && b ? up(a.n) + ': ' + b + '.' : x + '.'; }); return [m[1]!.startsWith('A wire') ? 'Провод идёт от клеммы одного устройства к клемме другого.' : 'Эти клеммы не соединяются. Провод идёт от выхода к входу.', ...l].join(' '); }
  if ((m = /^You ran a wire from (.+), (\w+), to (.+), (\w+)\.$/.exec(en))) { const a = thing(m[1]!), b = thing(m[3]!); return a && b ? fit('Ты протянул{|а} провод. Откуда: ', me) + `${a.n}, ${m[2]}. Куда: ${b.n}, ${m[4]}.` : undefined; }
  if ((m = /^to share the care of a child: (.+)$/s.exec(en))) return 'вместе заботиться о ребёнке: ' + (rest(m[1]!) ?? m[1]);
  if ((m = /^(.+), part (\d+) of (\d+)(, the end)?$/.exec(en))) { const x = thing(m[1]!); return x && x.n + ', часть ' + m[2] + ' из ' + m[3] + (m[4] ? ', конец' : ''); }
  if ((m = /^(\d+) ready to gather$/.exec(en))) return `${m[1]} ${many(Number(m[1]), 'спелый', 'спелых', 'спелых')}, можно собрать`;
  if ((m = /^you first saw them (.+)$/.exec(en))) { const t = agoRu(m[1]!); return t && f('впервые ты {увидел|увидела} этого человека ' + t); }
  if ((m = /^with (.+?)( and more)? in it$/.exec(en))) { const l = m[1]!.split(', ').map((x) => thing(x)?.n ?? rest(x) ?? x); return 'внутри: ' + l.join(', ') + (m[2] ? ' и другое' : ''); }
  if ((m = /^holding (.+)$/s.exec(en))) { const x = thing(m[1]!); return x && 'держит ' + x.a; }
  if ((m = /^held by (.+)$/.exec(en))) { const x = anybody(m[1]!); return x && 'держит ' + x.n; }
  if ((m = /^in (.+)$/.exec(en)) && thing(m[1]!)) return 'лежит: ' + thing(m[1]!)!.n;
  if ((m = /^you call it (.+)$/s.exec(en))) return 'ты зовёшь это «' + m[1] + '»';
  // What stands between two people, and what one of them did.
  if ((m = /^(.+?)\. (They .+)$/s.exec(en))) { const a = say(m[1]!), b = say(m[2]!); return a && b && a + '. ' + b; }
  if ((m = /^They (burned|froze|hurt|struck|killed|threatened) (.+)$/.exec(en))) { const x = m[2] === 'you' ? 'тебя' : anybody(m[2]!)?.a, d = { burned: 'обжёг', froze: 'обморозил', hurt: 'покалечил', struck: 'ударил', killed: 'убил', threatened: '' }[m[1]!]; if (m[1] === 'threatened') return m[2] === 'you' ? 'Этот человек угрожал тебе' : undefined; if (x) return `Этот человек ${d} ${x}`; }
  if ((m = /^one of (\d+) pieces fastened together$/.exec(en))) return `скреплено из ${m[1]} частей`;
  if ((m = /^shows (\d+) unread letters for you$/.exec(en))) return `показывает непрочитанные письма для тебя: ${m[1]}`;
  if ((m = /^child of (.+)$/.exec(en))) { const x = people(m[1]!); return x && 'ребёнок ' + x.g; }
  if ((m = /^shares a household with (.+)$/.exec(en))) { const x = anybody(m[1]!); return x && 'живёт одним домом с ' + x.i; }
  if ((m = /^([a-z ]+), (shares a household with .+|child of .+)$/.exec(en))) { const a = trade(m[1]!, undefined)?.n, b = say(m[2]!); return a && b && a + ', ' + b; }
  if ((m = /^(an old|a young|a) (woman|man|girl|boy) of ([a-z-]+)$/.exec(en))) { const n = count(m[3]!), young = m[1] === 'a young', old = m[1] === 'an old', who = m[2] === 'woman' ? (old ? 'старая женщина' : young ? 'девушка' : 'женщина') : m[2] === 'man' ? (old ? 'старик' : young ? 'юноша' : 'мужчина') : m[2] === 'girl' ? 'девочка' : 'мальчик'; return n === undefined ? undefined : `${who}, ${n ? years(n) : 'ещё нет и года'}`; }
  const by = NATURE.get(en); if (by) { const [a, b] = by.split('|'); return me === 'f' ? b ?? a : a; }
  if ((m = /^You love (.+?)\.(?: You cannot stand (.+)\.)?$/s.exec(en))) { const a = pair(m[1]!, LOVES), b = m[2] === undefined ? '' : CANNOT.get(m[2]); const that = (x: string): string => (/^(?:когда|как|чтобы|что) /.test(x) ? ', ' : ' ') + x; return a && b !== undefined ? f(`Ты любишь${that(a)}.` + (b ? ` Терпеть не можешь${that(b)}.` : '')) : undefined; }
  if ((m = /^You are afraid of (.+?)\.(?: (.+))?$/s.exec(en)) && FEARS.has(m[1]!)) { const b = m[2] === undefined ? '' : say(m[2]); return b === undefined ? undefined : f((FEARS.get(m[1]!)!.startsWith('что ') ? 'Ты боишься, ' : 'Ты боишься ') + FEARS.get(m[1]!) + '.') + (b ? ' ' + b : ''); }
  if ((m = /^(You .+?), and (now and then )?you (.+)\.$/.exec(en)) && PACE.has(m[1]!) && HABIT.has(m[3]!)) return f(PACE.get(m[1]!)! + (m[2] ? ', а порой ' : ', и ты ') + HABIT.get(m[3]!) + '.');
  const wish = (s: string): string | undefined => apply(WISH, s, me, rest);
  if ((m = /^(Lately one wish keeps coming back|One wish has never left you): (.+?)\.( (?:You (?:have never|would laugh|do not know)|It comes).+)?$/s.exec(en))) { const a = wish(m[2]!), b = m[3] ? say(m[3].trim()) : ''; return a && b !== undefined ? (m[1]!.startsWith('L') ? 'В последнее время к тебе возвращается одно желание: ' : 'Одно желание тебя никогда не оставляло: ') + a + '.' + (b ? ' ' + b : '') : undefined; }
  if ((m = /^What you want most from life, as you once put it: "(.+)"$/s.exec(en))) return f('Чего ты больше всего хочешь от жизни, как ты однажды {сказал|сказала} себе: «') + (rest(m[1]!) ?? m[1]) + '»';
  if ((m = /^When you were younger it was something else: (?:"(.+)"|(.+)\.)$/s.exec(en))) { const a = m[1] ? rest(m[1]) ?? m[1] : wish(m[2]!); return a && f('Когда ты {был моложе|была моложе}, хотелось другого: ') + a + '.'; }
  if ((m = /^How you told your life to yourself (.+?): "(.+)"$/s.exec(en))) return f(`Как ты {рассказал|рассказала} себе свою жизнь (${agoRu(m[1]!) ?? m[1]}): «`) + (rest(m[2]!) ?? m[2]) + '»';
  const why = (s: string): string | undefined => apply(WHY, s, me, rest);
  if ((m = /^This is still with you: (.+)\.$/s.exec(en))) { const l = m[1]!.split(/(?<=\)), /).map((x) => { const y = /^(.+) \((.+)\)$/s.exec(x), a = y && why(y[1]!); return a ? a + ' (' + (agoRu(y![2]!) ?? y![2]) + ')' : undefined; }); return l.every((x) => x) ? 'Это всё ещё с тобой: ' + l.join(', ') + '.' : undefined; }
  if ((m = /^(You can hardly think of anything else: |It weighs on you that |It still bothers you a little that |You could tell everybody: |You are glad that |You are in a better mood than usual, because )(.+)\.$/s.exec(en))) { const a = why(m[2]!); return a && ({ 'You can hardly think of anything else: ': 'Ты почти ни о чём другом не можешь думать: ', 'It weighs on you that ': 'Тебя гнетёт одно: ', 'It still bothers you a little that ': 'Тебя ещё немного задевает одно: ', 'You could tell everybody: ': 'Тебе хочется всем рассказать: ', 'You are glad that ': 'Ты радуешься: ', 'You are in a better mood than usual, because ': 'На душе у тебя светлее обычного: ' } as Record<string, string>)[m[1]!] + a + '.'; }
  if ((m = /^You broke off what you had meant to do: (.+)\.$/s.exec(en))) return (me === 'f' ? 'Ты не довела до конца то, что собиралась: ' : 'Ты не довёл до конца то, что собирался: ') + m[1]!.replace(/\((\w+), ([^)]+)\)/g, (_a, ref: string, x: string) => '(' + ref + ', ' + (anybody(x)?.n ?? thing(x)?.n ?? x) + ')').replace(/\bgo, (\d+) steps more to the ([a-z-]+)/g, (_a, n: string, to: string) => 'go, ещё ' + n + ' ' + many(Number(n), 'шаг', 'шага', 'шагов') + ' ' + (TO[to] ?? to)).replaceAll(', then ', ', потом ') + '.';
  if ((m = /^You speak (English|Russian) as well as (English|Russian)\.$/.exec(en))) return 'Ты говоришь не только по-' + BY_TONGUE[m[2]!] + ', но и по-' + BY_TONGUE[m[1]!] + '.';
  if ((m = /^You know some (English|Russian)\.$/.exec(en))) return 'По-' + BY_TONGUE[m[1]!] + ' ты знаешь немного: отдельные слова и простые фразы.';
  if ((m = /^By trade you are an? (.+)\.$/.exec(en))) { const x = trade(m[1]!, me); return x && 'Твоё дело: ты ' + x.n + '.'; }
  if ((m = /^On (\d+) of the last eight evenings you went from lantern to lantern and lit them by hand, (\d+) in all\.$/.exec(en))) return fit(`За последние восемь вечеров ты ${times(m[1]!)} {обходил|обходила} фонари и {зажигал|зажигала} их руками, всего ${m[2]}.`, me);
  if ((m = /^You went to the bell and rang it by hand (\d+) times in the last eight days\.$/.exec(en))) return fit(`За последние восемь дней ты ${times(m[1]!)} {ходил|ходила} к колоколу и {звонил|звонила} в него руками.`, me);
  if ((m = /^You carried water to the beds in your hands and watered them (\d+) times in the last eight days\.$/.exec(en))) return fit(`За последние восемь дней ты ${times(m[1]!)} {носил|носила} воду к грядкам в руках и {поливал|поливала} их.`, me);
  if ((m = /^You worked the handle of the pump (\d+) times in the last eight days\.$/.exec(en))) return fit(`За последние восемь дней ты ${times(m[1]!)} {качал|качала} ручку насоса.`, me);
  if ((m = /^You began (.+?) (just now|yesterday|an hour ago|\d+ \w+ ago)(?:, and went back to it (once|\d+ times), last (just now|yesterday|an hour ago|\d+ \w+ ago))?\. It is not finished\. (.+)$/s.exec(en))) { const x = begunWhat(m[1]!), l = begunLast(m[5]!, tell); return x && fit(`Ты {начал|начала} ${x} ${agoRu(m[2]!)}${m[3] ? `, {возвращался|возвращалась} к этому ${m[3] === 'once' ? 'один раз' : times(m[3].split(' ')[0]!)}, последний раз ${agoRu(m[4]!)}` : ''}. Это не закончено.${l ? ' ' + l : ''}`, me); }
  if ((m = /^(?:A letter|Letters) for you from (.+) lies? on the computer\. You have not opened (it|them) yet\.$/.exec(en))) { const l = m[1]!.split(/, | and /).map((x) => anybody(x)); if (l.some((x) => !x)) return undefined; return m[2] === 'it' ? `На компьютере лежит письмо тебе от ${l[0]!.g}. Ты его ещё не ${me === 'f' ? 'открывала' : 'открывал'}.` : `На компьютере лежат письма тебе от ${l.map((x) => x!.g).join(', ')}. Ты их ещё не ${me === 'f' ? 'открывала' : 'открывал'}.`; }
  if ((m = /^You live in (.+?)(?: with (.+))?\.$/.exec(en))) { const h = thing(m[1]!), l = m[2]?.split(' and ').map((x) => anybody(x)); if (!h || l?.some((x) => !x)) return undefined; return 'Твой дом: ' + h.n + '.' + (l ? ' С тобой живут: ' + together(l as Noun[]).n + '.' : ''); }
  if ((m = /^(.+) other people live here\. You know (every one|nearly all|most) of them by name\.$/.exec(en))) { const n = count(m[1]!); return n === undefined ? undefined : `Кроме тебя здесь ${many(n, 'живёт', 'живут', 'живёт')} ${n} ${many(n, 'человек', 'человека', 'человек')}. ${m[2] === 'most' ? 'Большинство из них ты знаешь' : m[2] === 'every one' ? 'Ты всех знаешь' : 'Почти всех ты знаешь'} по имени.`; }
  if ((m = /^Your child(?:ren)? (?:is|are) (.+)\.$/.exec(en))) { const l = m[1]!.split(/(?<=\))(?:, | and )/).map((x) => { const y = /^(.+) \((.+)\)$/.exec(x), q = y && anybody(y[1]!); return q ? q.n + (y![2] === 'not yet one' ? ' (ещё нет года)' : ` (${y![2]} ${many(Number(y![2]), 'год', 'года', 'лет')})`) : undefined; }); return l.every((x) => x) ? (l.length > 1 ? 'Твои дети: ' : 'Твой ребёнок: ') + l.join(', ') + '.' : undefined; }
  if ((m = /^You belong to (.+?)(?: and serve as (.+))?\.$/s.exec(en))) return 'Ты принадлежишь к общине «' + (thing(m[1]!)?.n ?? rest(m[1]!) ?? m[1]) + '»' + (m[2] ? ', твоя должность: ' + (trade(m[2], me)?.n ?? rest(m[2]) ?? m[2]) : '') + '.';
  if ((m = /^(You can feel .+?\.|Sounds stay .+?\.)( .+)?$/s.exec(en)) && exact.has(m[1]!)) {
    let out = say(m[1]!)!, left = (m[2] ?? '').trim(); const last = /(?:^| )You last did it (.+?): (.+)$/s.exec(left); if (last) left = left.slice(0, last.index).trim();
    for (const s of left.match(/[^.]+\./g) ?? []) { const x = say(s.trim()); if (!x) return undefined; out += ' ' + x; }
    if (last) { const felt = last[2]!, x = say(felt) ?? rest(felt); out += f(` В последний раз ты {сделал|сделала} это ${agoRu(last[1]!) ?? last[1]}`) + (x ? ': ' + x : '.'); } return out;
  }
  if ((m = /^You feel (.+?), (.+?)\. (It is slow and even|It is steady|It is thin and slack, as if something were wrong|It sways, as over water)\.$/.exec(en))) { const x = anybody(m[1]!); return x && `Ты чувствуешь ${x.a}. ${({ 'It is slow and even': 'Связь медленная и ровная.', 'It is steady': 'Связь спокойная.', 'It is thin and slack, as if something were wrong': 'Связь тонкая и вялая, будто что-то неладно.', 'It sways, as over water': 'Связь качается, как над водой.' } as Record<string, string>)[m[3]!]}`; }
  if ((m = /^You know how to (.+?)(, and have it from a book|, since you took one apart|, and have it from (.+?))?(?:\. You do it by (.+?))?\.( You know of nobody else here who can\.)?$/s.exec(en))) { const x = CRAFTS.get(m[1]!), q = m[3] ? anybody(m[3]) : undefined; return x ? f(`Ты умеешь ${x}` + (m[2] === ', and have it from a book' ? ', выучил{|а} по книге' : m[2]?.startsWith(', since') ? ', разобрал{|а} одну вещь и понял{|а}, как она сделана' : q ? ', тебя {научил|научила} '.replace('{научил|научила}', q.kind === 'f' ? 'научила' : 'научил') + q.n : '') + '.' + (m[4] ? ' Ты знаешь особый приём.' : '') + (m[5] ? ' Больше здесь никто этого не умеет.' : '')) : undefined; }
  if (/^\p{Lu}/u.test(en) && /[.!?] \p{Lu}/u.test(en)) { const l = en.match(/[^.!?]+[.!?]+(?=\s|$)/g)?.map((x) => say(x.trim())); if (l && l.length > 1 && l.every((x) => x)) return l.join(' '); }
  if ((m = /^News of these days: (.+)\.$/s.exec(en))) { const l = m[1]!.split(/(?<= ago|yesterday|just now), /).map((x) => { const y = /^(.+) and (.+) have a home together now (.+)$/.exec(x), a = y && anybody(y[1]!), b = y && anybody(y[2]!); return a && b ? `${a.n} и ${b.n} теперь живут одним домом, ${agoRu(y![3]!) ?? ''}` : dated(x, tell); }).filter((x) => x); return l.length ? 'Новости последних дней: ' + l.join('; ') + '.' : undefined; }
  if ((m = /^Today you ((?:[^.]|\.(?! \p{Lu}))+)\.(?: (.+))?$/su.exec(en))) { const l = m[1]!.split(/, (?=[a-z]+(?:ed|d|t|e|k|w|g|ught)\b)/).map((x) => { const more = / and more of that$/.test(x), own = x.replace(/ and more of that$/, ''), of = /^read (.+)$/s.exec(own), took = /^agreed to (.+?)(?:'s|’s|'|’) offer of (?:a )?(.+)$/s.exec(own), who = took && anybody(took[1]!), about = of && thing(of[1]!), y = about ? fit('{читал|читала} ', me) + about.a : who ? fit('{принял|приняла} предложение ', me) + who.g + ({ care: ' вместе заботиться о ребёнке', trade: ' об обмене', household: ' жить одним домом', child: ' завести вместе ребёнка' }[took![2]!] ?? '') : tell('You ' + own); return y && y.replace(/^Ты /, '').replace(/\.$/, '') + (more ? ', и не раз' : ''); }).filter((x) => x), b = m[2] ? say(m[2]) : ''; return l.length || b ? [l.length ? 'Сегодня ты ' + l.join('; ') + '.' : '', b ?? ''].filter(Boolean).join(' ') : undefined; }
  if (/ today\.$/.test(en)) { const l = en.split(/(?<= today\.) /).map((x) => dated(x.replace(/\.$/, ''), tell)).filter((x) => x); return l.length ? l.join('. ') + '.' : undefined; }
  if ((m = /^([a-z][^.]+)\. (.+)$/s.exec(en))) { const a = exact.get(m[1]!), b = a && (say(m[2]!) ?? rest(m[2]!)); if (a) return fit(a, me) + '. ' + (b ?? m[2]); }
  return apply(SAID, en, me, rest);
}
const CASTLE: Record<string, string> = { 'a gatehouse': 'надвратная башня', 'a drawbridge': 'подъёмный мост', 'a great hall': 'большой зал', towers: 'башни', cells: 'камеры', 'a stable': 'конюшня', walls: 'стены' };
/** What a place is there for, as whoever knows the village would say it. */
const PLACES = table(`wood is cut and joined there|там пилят и сколачивают дерево
iron is worked there|там куют железо
cloth is woven there|там ткут полотно
children are taught there|там учат детей
bread is baked and meals are cooked there|там пекут хлеб и готовят еду
people pray there|там молятся
the dead of this place are buried there|там хоронят здешних умерших
some boards there can no longer be read|на некоторых дощечках там уже ничего не прочесть
an open grave there is empty|одна раскрытая могила там пуста
grain is ground there|там мелют зерно
food and goods are kept there|там хранят еду и добро
somebody can be locked up there|там могут запереть
stone is dug there|там добывают камень
iron ore has come out of it|оттуда выносили железную руду
the dead are laid in its walls|мёртвых кладут там в стены
it is only begun|его только начали
water is drawn there|там берут воду
people fish there|там ловят рыбу
food grows there|там растёт еда
its bell is heard everywhere|его колокол слышно повсюду
people practise fighting there|там учатся драться
animals are kept there|там держат скотину
the computer|там компьютер
the computer, the only one here|там компьютер, единственный здесь
a computer, a thing with a bright glass that grown people sit at|там компьютер, вещь со светящимся стеклом, за которой сидят взрослые
whoever sits down at it can send letters to people here, write where everybody reads it, read, and use or make programs|кто за него сядет, может слать письма здешним, писать там, где читают все, читать, запускать и делать программы
whoever sits down at it is on the small network of this place, with letters to people here, a page where everybody writes, things to read and programs|кто за него сядет, попадает в маленькую здешнюю сеть: письма здешним, страница, где пишут все, чтение и программы
a while ago you said there was none here, and that was not so|недавно ты {говорил|говорила}, что этого здесь нет, и это было не так
on it you only ever met people from here|на нём тебе встречались только здешние
you have never sat at it yourself|ты за ним ещё ни разу не {сидел|сидела}
you last sat at it today|в последний раз ты {сидел|сидела} за ним сегодня
you last sat at it yesterday|в последний раз ты {сидел|сидела} за ним вчера
you last sat at it some days ago|в последний раз ты {сидел|сидела} за ним несколько дней назад
you last sat at it long ago|в последний раз ты {сидел|сидела} за ним давно`);
const MATTER = table(`pine|из сосны
driftwood|из плавника
fiber|из волокна
fired clay|из обожжённой глины
copper|из меди
resin|из смолы
ash|из золы
sand|из песка
water|из воды
iron|из железа
bronze|из бронзы
stone|из камня
clay|из глины
paper|из бумаги
cloth|из ткани
leather|из кожи
glass|из стекла
food|съедобноеplastic|из пластика`);
const SEEN = table(`there is writing on it|на ней что-то написано
it is locked|заперто
it has an open lock|замок открыт
it is empty|внутри пусто
it is on|включено
it is off|выключено
a small red light shows|горит красный огонёк
a small green light blinks|мигает зелёный огонёк
it is running|идёт`);
const CRAFTS = table(`read and write|читать и писать
weave cloth|ткать полотно
sew clothes|шить одежду
knot nets|вязать сети
shape and fire pots|лепить и обжигать горшки
join wood|соединять дерево
make bows and arrows|делать луки и стрелы
make flutes|делать флейты
smelt iron|выплавлять железо
forge tools|ковать инструменты
forge swords and spearheads|ковать мечи и наконечники копий
make lanterns|делать фонари
make paper and ink|делать бумагу и чернила
bind books|переплетать книги
bake bread|печь хлеб
make cheese|делать сыр
dry and smoke food|сушить и коптить еду
heal with herbs|лечить травами`);
