// Russian for phrases that the server says often. Sentences with names and things in them are in ru/, words of people are translated by the server.
import { DOOR } from './ru/door.ts';
import { line } from './ru/lines.ts';
import { described } from './ru/looks.ts';
import { PEOPLE_NAMES } from './ru/peoples.ts';
import { known, learn } from './ru/things.ts';

const DOING = `walking|идёт
running|бежит
swimming|плывёт
standing|стоит
sitting|сидит
lying down|лежит
lying still|лежит без движения
lying on the ground|лежит на земле
sleeping|спит
being carried|на руках
in the water|в воде
speaking|говорит
talking|разговаривает
listening|слушает
thinking|думает
thinking something over|что-то обдумывает
eating|ест
drinking|пьёт
reading|читает
writing|пишет
cutting|режет
cutting wood|рубит дрова
working wood|работает по дереву
working material|обрабатывает материал
working at the anvil|работает у наковальни
making something|что-то мастерит
mending something|что-то чинит
fastening something|что-то скрепляет
fastening timber together|скрепляет брёвна
shaping clay|лепит из глины
weaving|ткёт
building|строит
digging|копает
sowing|сеет
harvesting|убирает урожай
gathering|собирает
gardening|работает в огороде
tending the crops|ухаживает за посадками
looking after the animals|ухаживает за животными
cooking|готовит
lighting a fire|разводит огонь
lighting lanterns|зажигает фонари
putting out lanterns|гасит фонари
fetching water|идёт с водой
fishing|рыбачит
cleaning|убирает
resting|отдыхает
visiting|в гостях
taking a walk|гуляет
keeping company|проводит время с другими
at the computer|за компьютером
at lessons|на уроке
teaching|учит
learning|учится
showing how something is done|показывает, как это делается
playing|играет
singing|поёт
dancing|танцует
laughing|смеётся
crying|плачет
minding a child|присматривает за ребёнком
feeding somebody|кормит
holding somebody close|обнимает
tending somebody|ухаживает
tending the sick|ухаживает за больным
burying the dead|хоронит умершего
standing at a grave|стоит у могилы
ringing the bell|звонит в колокол
looking closely at something|что-то разглядывает
speaking quietly with somebody|тихо говорит с кем-то
fighting|дерётся
striking|наносит удар
shooting|стреляет
throwing|бросает
sparring|упражняется в бою
standing guard|стоит на страже
on watch|в дозоре
defending|защищается
threatening somebody|угрожает
hunting|охотится
praying|молится
leading prayers|ведёт молитву
praying alone|молится в одиночестве
reading a stone|читает слова на камне
standing with a hand held out|стоит с протянутой рукой
dead|нет в живых
gardener|огород
woodcutter|дрова
carpenter|столярное дело
weaver|ткачество
cook|кухня
healer|лечение
teacher|учительство
fisher|рыбалка
potter|гончарное дело
smith|кузнечное дело
herder|животные
keeper of records|книги записей
clock keeper|часы
mender|починка
storyteller|рассказы
guard|стража
priest|священник
hunter|охота`;

const THINGS = `lived|пережито
read|прочитано
told|рассказали
inferred|вывод
upbringing|из детства
pine|сосна
pine tree|сосна
birch tree|берёза
driftwood|плавник
fiber|волокно
cloth|ткань
stone|камень
clay|глина
fired clay|обожжённая глина
copper|медь
iron|железо
bronze|бронза
paper|бумага
leather|кожа
glass|стекло
plastic|пластик
sand|песок
water|вода
ash|зола
resin|смола
repository|репозиторий
app|программа
firmware|прошивка
document|документ
visit|открытие
use|использование
save|сохранение
dependency|опора для другого
contribution|вклад
repair|починка
the computer|компьютер
the well|колодец
fresh water|пресная вода
the rain|дождь
the shore|берег
the ground|земля
the floor|пол
where you are|вы сами
silver|серебро
gold|золото
legendary|легендарный
air|воздух
heat|тепло
bond|связь
echo|эхо
old age|старость
head|голова
chest|грудь
back|спина
left hand|левая рука
right hand|правая рука
left arm|левая рука
torso|грудь
left hand|левая ладонь
right hand|правая ладонь
right arm|правая рука
left leg|левая нога
right leg|правая нога`;

const SAID = `This computer does not understand that spoken language yet.|Этот компьютер пока не понимает эту речь на слух.
Another speech model is still on its way.|Ещё скачивается другая модель речи.
This computer cannot recognise that language.|Этот компьютер не умеет распознавать этот язык.
You feel rested.|Вы хорошо отдохнули.
You are seated at the computer.|Вы сидите за компьютером.
The computer does not respond.|Компьютер не отвечает.
You are not sitting at the computer.|Вы не сидите за компьютером.
Someone is already sitting there.|Там уже кто-то сидит.
The screen is dark.|Экран тёмный.
You are tired.|Вы устали.
You can hardly keep your eyes open.|Глаза слипаются.
You could eat.|Можно бы и поесть.
Hunger gnaws at you.|Очень хочется есть.
You are weak with hunger.|Вы ослабли от голода.
You are well fed.|Вы сыты.
You are a little thirsty.|Немного хочется пить.
You are very thirsty.|Очень хочется пить.
Your mouth is dry and your head pounds.|Во рту сухо, стучит в висках.
You are cold.|Вам холодно.
You are numb with cold.|Вы окоченели.
You do not feel well.|Вам нехорошо.
You feel faint and very unwell.|Вам очень плохо, темнеет в глазах.
Your heart is racing.|Сердце колотится.
Your hands are shaking and you can hardly get your breath.|Руки трясутся, и никак не отдышаться.
Your body is what it was before.|Тело снова такое, каким было.
You lay without breath, and you get up again.|Вы лежали без дыхания и снова встаёте.
You do not grow older.|Вы не стареете.
You sleep by day and are awake at night.|Днём вы спите, а ночью бодрствуете.
You are in the water, afloat. Your hands are busy keeping you moving.|Вы в воде, на плаву. Руки заняты, чтобы держаться.
You are no longer being carried.|Вас больше не несут.
Your feet touch ground.|Ноги касаются дна.
You are standing on it.|Вы стоите на этом.
You are standing on it. It moves under your weight.|Вы стоите на этом. Оно шевелится под вами.
You wake.|Вы проснулись.
You come round slowly, lying where you fell.|Вы медленно приходите в себя там, где упали.
Time is standing still.|Время стоит.
Time runs at human pace while somebody is visiting.|Пока в мире гость, время идёт как в жизни.
Somebody is already visiting from another window.|Вы уже в гостях из другого окна.
There is no ground to stand on there.|Там не на чем стоять.
Only somebody who is there can speak.|Говорить можно, только когда вы там.
Only somebody who is there can do that.|Для этого надо быть там.
There is nothing to say.|Говорить нечего.
There is nothing to read within reach.|Рядом нечего читать.
There is nothing written on it.|Здесь ничего не написано.
It is not here.|Этого здесь нет.
It is not here any more.|Этого здесь уже нет.
It is gone.|Этого больше нет.
It is out of reach.|Не дотянуться.
That is out of reach.|Не дотянуться.
It is no longer within reach.|Уже не дотянуться.
It has moved away.|Оно сдвинулось с места.
It is empty.|Здесь пусто.
It is full.|Здесь полно.
It is lit.|Горит.
It is out.|Погасло.
It is shut.|Закрыто.
It is shut away.|Это заперто внутри.
It has no lock.|Здесь нет замка.
It does not give. It is locked.|Не поддаётся. Заперто.
None of your keys fits.|Ни один ключ не подходит.
The case is shut and needs a key.|Закрыто, нужен ключ.
It does not move.|Не двигается.
It will not move.|Не двигается.
It barely stirs.|Едва шевельнулось.
It shifts a finger-width and falls back.|Сдвинулось на палец и вернулось.
It is too heavy for you to lift.|Слишком тяжело, не поднять.
It belongs to somebody else.|Это чужое.
It holds.|Держится.
It is finished.|Готово.
It is sound.|Целое.
It is sound again.|Снова целое.
It clicks on.|Щёлк, включилось.
It clicks off.|Щёлк, выключилось.
It has no oil left.|Масло кончилось.
It will not burn.|Не горит.
It is too wet to catch.|Слишком сыро, не загорается.
It tasted wrong.|Вкус был не тот.
You have eaten.|Вы поели.
The water is good.|Вода хорошая.
The fire takes.|Огонь занялся.
The meal is ready.|Еда готова.
The food is gone.|Еда кончилась.
The tree comes down.|Дерево падает.
The sand holds the mark.|На песке остался след.
There is no food here.|Здесь нет еды.
There is no fresh water here.|Здесь нет пресной воды.
There is no dry wood at hand.|Сухих дров под рукой нет.
There is no open soil here.|Здесь нет свободной земли.
There is no open ground here to dig.|Здесь негде копать.
There is no room for it.|Для этого нет места.
There is no room in it.|Внутри нет места.
There is no second piece beside it.|Рядом нет второй части.
There is no such offer any more.|Этого предложения больше нет.
There is not enough left.|Осталось слишком мало.
There is nothing on it yet.|Здесь пока ничего нет.
There is nothing to cook.|Готовить не из чего.
There is nothing to cut.|Резать нечего.
There is nothing to hold.|Держаться не за что.
There is nothing to light.|Зажигать нечего.
There is nothing to push against.|Упереться не во что.
No fire is burning here.|Здесь нет огня.
Nothing here is ready.|Здесь ещё ничего не созрело.
Nothing much happens.|Ничего особенного не происходит.
Nothing came of it.|Ничего не вышло.
Nothing bites.|Не клюёт.
Nothing was left.|Ничего не осталось.
The moment passed.|Момент прошёл.
Nobody is close enough.|Рядом никого нет.
They are no longer here.|Их здесь уже нет.
They have gone.|Они ушли.
They are no longer within reach.|До них уже не дотянуться.
They are not close enough.|Они слишком далеко.
They are too heavy for you.|Их не поднять.
They could not take it.|Им это не взять.
They did not stay.|Они не остались.
They do not let you.|Они этого не хотят.
They do not touch.|Они не соприкасаются.
They seem a little easier.|Кажется, стало чуть легче.
Somebody is lying there.|Там кто-то лежит.
Someone is already sitting there.|Там уже сидят.
Someone is holding it.|Это кто-то держит.
Someone was here before you.|Кто-то успел раньше.
Something solid is in the way.|Мешает что-то твёрдое.
You had to stop. Something solid is in the way.|Пришлось остановиться. Мешает что-то твёрдое.
You stopped where the water begins.|Вы остановились у воды.
You can see no way to walk there.|Туда не пройти.
You see no way to get there.|Туда не попасть.
You cannot get close enough.|Ближе не подойти.
You cannot do that like this.|Так не получится.
You cannot fish like this.|Так рыбу не поймать.
You cannot get down to the water here.|Здесь к воде не спуститься.
You cannot get up on that.|Туда не забраться.
You cannot see them.|Вы их не видите.
You cannot sleep here.|Здесь не поспать.
You could not finish.|Закончить не удалось.
You already have it.|Это у вас уже есть.
You are not holding anything.|У вас пустые руки.
You are not holding that.|Этого у вас в руках нет.
You are not tired.|Вы не устали.
You are too worn out.|Вы слишком устали.
Your hands are full.|Руки заняты.
Your hands are not free.|Руки заняты.
Your hands find nothing but weed and sand.|Под руками только трава и песок.
You found no words.|Слов не нашлось.
You have a bundle of dead wood.|У вас вязанка хвороста.
You have made your offer.|Вы предложили.
You have no food for them.|У вас нет для них еды.
You have no food to cook.|Вам нечего готовить.
You have no rope or cord.|У вас нет верёвки.
You have no seed.|У вас нет семян.
You have no vessel.|У вас нет посуды.
You have nothing that would cut it.|Вам нечем это резать.
You have nothing to fill.|Вам нечего наполнить.
You have nothing to write on.|Вам не на чем писать.
You need a blade for that.|Для этого нужно лезвие.
You need an axe or a handsaw in your hands.|Нужен топор или пила в руках.
You see nothing here to gather.|Собирать здесь нечего.
You ran out of material.|Материал кончился.
Sign in first.|Сначала войдите.
Paused by the Keeper.|Вы поставили на паузу.
The computer is not running.|Компьютер не работает.
Listening is not available on this computer.|Этот компьютер пока не распознаёт речь.
That recording is too long.|Запись слишком длинная.
Something went wrong. See the log.|Что-то пошло не так. Подробности в журнале.`;

// What comes of a power or a step of the visitor's own, and why it did not.
const CAME = `You have no such power.|Такой способности у вас нет.
You are in no state to do that.|Сейчас вы не в силах.
That is a child. It will not turn on them.|Это ребёнок. Против него ничего не выйдет.
That is a child. Your arm will not do it.|Это ребёнок. Рука не поднимется.
You cannot see that from here.|Отсюда этого не видно.
It takes no hold on the living.|На живых это не действует.
There is nothing there to unmake.|Там нечего убирать.
It belongs to the place and stays.|Это часть места, оно останется.
You cannot lift yourself.|Себя так не поднять.
It does not stir.|Оно не шелохнулось.
Somebody else is carrying them.|Их уже кто-то несёт.
They hang before you.|Человек висит перед вами.
There is nothing there to lift.|Там нечего поднимать.
It is held fast.|Оно закреплено намертво.
Somebody is holding it.|Это у кого-то в руках.
It hangs before you.|Оно висит перед вами.
There is nobody there to give it to.|Там некого наделить.
It does not take.|Дар не приживается.
They already have as much.|У них уже есть такой же дар.
It has passed to them.|Дар перешёл к ним.
Nothing in you answers.|Внутри ничто не откликается.
There is nowhere to stand there.|Там негде встать.
There is already too much of your making in the world.|В мире уже слишком много созданных вами вещей.
It is there.|Готово, оно здесь.
You cannot push yourself.|Себя так не толкнуть.
They hardly notice.|Они почти не заметили.
There is nothing there to push.|Там нечего толкать.
Nobody there is hurt.|Там никто не ранен.
What was hurt is whole.|Раны зажили.
Nobody there is asleep.|Там никто не спит.
They wake.|Они проснулись.
Nobody there is awake.|Там все уже спят.
They sleep.|Они уснули.
Everything there is sound.|Там всё и так цело.
It is whole again.|Снова целое.
Nothing there has any growing left to do.|Там всему уже некуда расти.
It has grown.|Всё выросло.
There is nothing there that could be lit.|Там нечего зажечь.
Nothing burns there.|Там ничего не горит.
They burn.|Горит.
They are out.|Погасло.
The clouds draw apart and the sky is clear.|Облака расходятся, небо ясное.
Clouds close over the sky and rain begins to fall.|Небо затягивает, начинается дождь.
Clouds close over the sky and snow begins to fall.|Небо затягивает, начинается снег.
Clouds close over the sky, the wind rises and rain lashes down.|Небо затягивает, поднимается ветер, хлещет дождь.
Fog rises and closes in.|Поднимается туман.
The wind drops to nothing.|Ветер стих совсем.
There is no land under this sky.|Под этим небом нет острова.
That is not possible now.|Сейчас это невозможно.
It is out of reach from up here.|Отсюда, сверху, не дотянуться.
It cannot be done that way.|Так это не делается.
That is not something you can agree to.|На это вы согласиться не можете.
You are no longer there.|Вас там уже нет.
Nobody is in the world now.|Сейчас вы не в мире.
You fall.|Вы падаете.
Two powers share one key.|Две способности на одной клавише.
Two powers share one id.|Такая способность уже есть.
The local model did not take the wish.|Местная модель не приняла пожелание.
The local model took too long over the wish.|Местная модель думала слишком долго. Попробуйте ещё раз.
The local model gave no usable answer. Put the wish in other words.|Ничего не вышло. Скажите то же другими словами.
The local model does not answer.|Местная модель не отвечает.
They are asked first. It comes to them only if they say yes.|Гостя сначала спросят. Придёт, только если он скажет «да».
An animal stays on the ground and in sight.|Зверь остаётся на земле и на виду.
Too many programs set each other off.|Слишком много программ запустили друг друга.
They are dead.|Их нет в живых.
Something is being thought up already.|Одно уже придумывается, дождитесь его или остановите.
A program was written for this several times and failed each time when it was tried out. Put it in other words, or ask for less at once.|Программа писалась несколько раз, и каждый раз проба находила ошибку. Скажите другими словами или попросите меньше за один раз.
Nothing of that kind happens in this world.|В этом мире такого не бывает.
That is no longer on the desk. Think it up again.|Этого уже нет под рукой. Придумайте заново.
That is not on your shelf.|Этого нет на вашей полке.
They do not have it.|Этого у человека нет.
They have it already.|Это уже есть.
Somebody still has it. End it for all first.|Это ещё у кого-то есть. Сначала прекратите у всех.
Nobody like that is known here.|Таких здесь нет.
Nobody holds that office.|Эту должность сейчас никто не занимает.
That thing is no longer there.|Этой вещи больше нет.
There is no priest where they live.|Там, где они живут, нет священника.
Say what they are to be told.|Напишите, что им сказать.
They are dead. It can come to them when they return.|Их нет в живых. Это может прийти к ним, когда они оживут.
They have been given so much already that no more has room.|Дано уже столько, что больше не вместить.
What is used by hand is made among their own powers.|То, что применяют сами, создаётся среди своих способностей.
Only living people can have one.|Это только для живых людей.
The mind that writes programs does not answer.|Разум, который пишет программы, не отвечает.
The answer could not be used. Put it in other words.|Ответ не удалось понять. Скажите другими словами.
The cloud did not read the wish. Try again a little later.|Облако не прочитало желание. Попробуйте чуть позже.
Writing the program took too long.|Программа писалась слишком долго. Попробуйте ещё раз.
The mind that writes programs did not answer. Try again a little later.|Модель, которая пишет программы, не ответила. Попробуйте чуть позже.
The program was written, but it could not be tried out just now. Try again a little later.|Программа написана, но проверить её сейчас не вышло. Попробуйте чуть позже.
A program was written for the wish several times and failed each time when it was tried out. Put the wish in other words, or ask for less at once.|Программа для желания писалась несколько раз, и каждый раз проба находила ошибку. Скажите другими словами или попросите меньше за один раз.
The program of this power failed. Look at it on its page.|Программа этой способности дала сбой. Посмотрите на её странице.
You have no such power.|У вас нет такой способности.
You no longer know where that is.|Вы уже не знаете, где это.
There is nothing there to step onto.|Там не на что встать.
It is too far to step onto.|Слишком далеко, чтобы шагнуть туда.
You have to choose a direction or a destination.|Нужно выбрать, куда идти.
You cannot stay afloat with so much in your hands.|С такой ношей не поплывёшь.
There is water between here and there.|Между вами вода.
The water begins here.|Здесь начинается вода.
It sinks and slides from under you.|Оно тонет и уходит из-под ног.
You cannot follow there.|Туда за ними не пройти.
There is nothing to measure.|Измерять нечего.
It is fastened to other pieces.|Оно скреплено с другими частями.
You cannot lift that while afloat.|На плаву этого не поднять.
You cannot think how to use that on them.|Непонятно, как это к ним применить.
You wedge the felt back against the fork.|Вы прижали войлок обратно к камертону.
You lift the felt away. The fork hums.|Вы убрали войлок. Камертон гудит.
You need more fibre to weave.|Нужно больше волокна, чтобы ткать.
You have a new length of cloth.|У вас новый отрез ткани.
The needle does not stir.|Стрелка не шелохнулась.
The sand trembles and settles as it was. The handle rests in its other position.|Песок дрогнул и лёг как был. Рычаг в другом положении.
The sand flows and settles as it was.|Песок потёк и лёг как был.
Stone grinds on stone. A way in stands open.|Камень скрежещет о камень. Вход открыт.
The way in closes.|Вход закрылся.
The shaft turns stiffly and hums.|Вал туго проворачивается и гудит.
It has nothing to turn.|Там нечего крутить.
The water gives and you move a little.|Вода поддаётся, вы немного сдвинулись.
There is no one to lift.|Поднимать некого.
There was little to treat.|Лечить было почти нечего.
There is no one to steady.|Поддерживать некого.
There is no timber in it.|Дерева на поделки из этого не выйдет.
It cannot be worked by hand.|Руками этого не обработать.
It is fastened to something else.|Оно скреплено с чем-то ещё.
You need two pieces.|Нужны две части.
Set the pieces against each other first.|Сначала приложите части друг к другу.
You have no bolts or pins.|Нет ни болтов, ни штифтов.
A piece is gone.|Одной из частей уже нет.
It is not fastened to anything.|Оно ни с чем не скреплено.
It comes free.|Отсоединилось.
Nothing gave.|Ничего не поддалось.
There is a floor here.|Здесь пол.
The water lies too deep under this ground.|Вода под этой землёй слишком глубоко.
A pump stands here already.|Насос здесь уже стоит.
It catches.|Загорелось.
There is no one to feed.|Кормить некого.
The shore has been picked bare for now.|На берегу пока всё собрано.
It will not take writing.|На этом не написать.
That was the last part. You have come to the end.|Это была последняя часть. Вы дочитали.
You have no paper.|У вас нет бумаги.
You have a copy.|Список готов.
They are not here to answer.|Их здесь нет, ответить некому.
That is not something you can offer.|Этого вы предложить не можете.
Nobody could live there.|Жить там нельзя.
You live there already.|Вы там уже живёте.
Other people live there.|Там живут другие.
It is your home now.|Теперь это ваш дом.
Somebody is called that already.|Так уже кого-то зовут.
They are not here to learn.|Их здесь нет, учить некого.
You do not know it well enough to show.|Вы сами умеете это недостаточно хорошо.
It needs a name.|Нужно название.
There is no one to invite.|Приглашать некого.
You belong to no such group.|Вы не состоите в таком обществе.
They are not a member.|Этот человек не из общества.
That is not in you.|Такого дара у вас нет.
It does not answer yet.|Дар пока не откликается.
These beds need nothing more for now.|Грядкам пока больше ничего не нужно.
Nothing is growing here that needs you.|Здесь не за чем ухаживать.
Nothing here needs you any more.|Вы здесь больше не нужны.
The plants stand strong. There will be more to bring in.|Растения крепкие. Урожай будет больше.
The soil is dark and loose again.|Земля снова тёмная и рыхлая.
The weeds are out, but the soil is dry.|Сорняков нет, но земля сухая.
The beds are clean.|Грядки чистые.
There is no water near enough.|Рядом нет воды.
The water has drawn back.|Вода отступила.
The rocks have been picked bare for now.|С камней пока всё собрано.
The water is empty. This shore needs time.|Рыбы нет. Этому берегу нужно время.
The wind drags the line about and nothing bites.|Ветер сносит леску, ничего не клюёт.
Two bundles lie ready to burn.|Две вязанки дров готовы.
It fits. You wear something new.|Впору. На вас обновка.
It fits them well.|Им впору.
You need written sheets of your own, or a stack of empty ones.|Нужны свои исписанные листы или стопка пустых.
Rusty earth like that lies low, near the shore.|Такая рыжая земля лежит внизу, у берега.
Clay lies low, near the shore.|Глина лежит внизу, у берега.
The loose stones lie near the shore.|Камни лежат у берега.
You have no grain here.|Здесь нет зерна.
You need a stone or a bowl to grind in.|Нужен камень или миска, чтобы молоть.
The flour is fine and dry.|Мука мелкая и сухая.
You have no flour or grain here.|Здесь нет ни муки, ни зерна.
The bread comes out brown and warm.|Хлеб вышел румяный и тёплый.
There is nothing here that would dry well.|Сушить здесь нечего.
You need a fire, or sun and dry air.|Нужен огонь или солнце и сухой воздух.
It is dry through and will keep.|Просохло насквозь, будет храниться.
There is no goat with milk close by.|Рядом нет козы с молоком.
You need something to catch the milk in.|Нужно, во что доить.
The goat gives a little milk.|Коза дала немного молока.
You need more milk.|Нужно больше молока.
The cheese is pressed and will keep.|Сыр отжат, будет храниться.
The empty pages are bound.|Пустые страницы переплетены.
There is no raw clay ware here to fire.|Здесь нечего обжигать.
It comes out hard and rings when you tap it.|Вышло крепкое, звенит, если постучать.
That has to be done at an anvil.|Это делают у наковальни.
The metal has to be heated first. No fire is burning here.|Металл сначала нужно нагреть. Огня здесь нет.
That needs a loom.|Для этого нужен ткацкий станок.
You need water for that.|Для этого нужна вода.
You know no usual way to make that.|Вы не знаете, как такое делают.
There is nothing wrong with it.|Чинить нечего, всё цело.
You need a tool to work the wood with.|Нужен инструмент по дереву.
You need a hammer.|Нужен молоток.
You would not know how to mend that.|Вы не знаете, как это чинить.
It has stood too long to be mended by one pair of hands.|Одной паре рук такое старьё не починить.
It is better than it was. There is more to do.|Стало лучше. Работа ещё осталась.
The fastening holds again.|Крепление снова держит.
It is as good as it ever was.|Как новое.
It will serve again.|Ещё послужит.
The hut stands, and it is yours to live in.|Хижина готова, в ней можно жить.
The hut stands. Somebody could live here.|Хижина готова. Здесь можно жить.
A hearth belongs under a roof.|Очаг ставят под крышей.
This is not your home to change.|Это не ваш дом.
There is a hearth here already.|Очаг здесь уже есть.
That belongs out of doors.|Это делают на улице.
Nothing is being raised here. You have to settle on what it should be.|Здесь ничего не строят. Выберите, что это будет.
You have to be out in the open.|Нужно выйти на открытое место.
You need an axe, a saw or a hammer.|Нужен топор, пила или молоток.
You find no open level ground here.|Здесь нет ровного свободного места.
The post stands firm. The board is empty.|Столб стоит крепко. Табличка пустая.
The hearth is built. It only needs wood.|Очаг сложен. Осталось принести дрова.
You mark out the ground. Now it needs hands and timber.|Место размечено. Теперь нужны руки и брёвна.
The frame is higher than it was.|Сруб стал выше.
The roof is coming together.|Крыша складывается.
You need at least two like pieces lying loose here.|Нужны хотя бы две одинаковые части рядом.
The pieces are out of reach.|До частей не дотянуться.
There are not enough pieces left.|Частей не хватает.
You ran out of rope before anything held.|Верёвка кончилась раньше, чем что-то схватилось.
Nothing carries you.|Под вами ничего нет.
It lies on the ground.|Оно лежит на земле.
Your arms will not do any more.|Руки больше не слушаются.
You have come as far as you meant to.|Вы доплыли, куда хотели.
It scrapes on the bottom. The shore is close enough to step off.|Дно шуршит. До берега можно шагнуть.
Wind and water hold you where you are.|Ветер и вода не пускают.
They lie at rest already.|Этот человек уже похоронен.
The earth is open. There is more to do.|Могила открыта. Работа ещё осталась.
The earth is closed. A board bears the name.|Могила закрыта. На табличке имя.
There is nobody here to bury.|Хоронить здесь некого.
They are alive.|Этот человек жив.
It is better left where it lies.|Лучше оставить там, где лежит.
Somebody is carrying them already.|Их уже кто-то несёт.
They are out of reach.|До них не дотянуться.
You had to lay them down.|Пришлось опустить на землю.
You could not carry them further.|Дальше нести не вышло.
The floor is swept clean.|Пол выметен.
It is caught.|Удар перехвачен.
You touch them lightly.|Вы слегка их задели.
You miss.|Мимо.
It is turned aside.|Удар отбит.
You strike home.|Удар попал в цель.
It falls and does not get up.|Оно упало и не встаёт.
They fall and do not breathe.|Человек упал и не дышит.
They go down.|Человек падает.
There is nobody to strike.|Бить некого.
There is no life left in them.|Человек уже мёртв.
You cannot reach them in the water.|В воде до них не достать.
You no longer hold it.|Этого уже нет в руках.
You hold your hand.|Вы сдержали руку.
You have no bow.|У вас нет лука.
You have no arrows.|У вас нет стрел.
There is nothing to aim at.|Целиться не во что.
It is too far for an arrow.|Для стрелы слишком далеко.
You have no clear sight of it.|Цель плохо видно.
You have lost sight of it.|Цель пропала из виду.
The arrow strikes where you meant it.|Стрела попала, куда вы хотели.
The arrow goes past.|Стрела прошла мимо.
The arrow strikes a shield.|Стрела попала в щит.
The arrow hits.|Стрела попала.
The arrow hits. It falls and does not get up.|Стрела попала. Оно упало и не встаёт.
The arrow hits. They do not get up.|Стрела попала. Человек не встаёт.
A breath of air goes where you lean.|Лёгкий ветерок пошёл туда, куда вы направили.
The air goes where you lean.|Воздух пошёл туда, куда вы направили.
It is beyond your reach.|Туда не дотянуться.
Burning heat washes over you.|Вас обдало жаром.
Warmth washes over you.|Вас обдало теплом.
Cold sinks into you.|Холод пробирает до костей.
Warmth leaves it.|Тепло ушло оттуда.
Warmth gathers there.|Там собирается тепло.
There is nothing within reach to hold together.|Рядом нечего соединять.
It is one piece, and whole.|Оно цельное и не сломано.
One joint is close to giving way.|Одно соединение вот-вот не выдержит.
One joint carries more than the rest.|На одно соединение приходится больше других.
Every joint sits easily.|Все соединения держатся легко.
It gives back what it kept.|Оно вернуло то, что хранило.
Nothing you have heard comes back.|Ничего из услышанного не вернулось.
It will not take the sound.|Звук в нём не держится.
It is too far away to take the sound.|Слишком далеко, звук не дойдёт.
The sound settles into it.|Звук остался внутри.
The sound returns exactly as it was.|Звук вернулся точно таким, как был.
The round is over.|Круг закончен.
The swing is too far away.|До качелей слишком далеко.
Somebody is on the swing.|На качелях уже кто-то есть.
Nobody near wants to run about.|Рядом никто не хочет бегать.
Nobody near wants to hide and seek.|Рядом никто не хочет играть в прятки.
There is no ball at hand out of doors.|На улице рядом нет мяча.
There is no hoop at hand out of doors.|На улице рядом нет обруча.
There is no warm shallow water here.|Здесь нет тёплого мелководья.
There is no room.|Нет места.
You cannot play like this.|Так играть не выйдет.
You are too worn out to play.|Вы слишком устали, чтобы играть.
The ground tips and comes back.|Земля качнулась и встала на место.
The game is over.|Игра закончилась.
The game comes to an end.|Игра подошла к концу.
The voices go together well.|Голоса хорошо слились.
The last note hangs in the air.|Последняя нота тает в воздухе.
Those near by have been listening.|Те, кто рядом, слушали.
The song has done you good.|От песни стало легче.
There is no one to embrace.|Обнимать некого.
They draw back.|Человек отстранился.
They are cold and do not stir.|Человек холодный и не шевелится.
It lets you, warm and patient.|Зверь терпит, тёплый и спокойный.
It is cold to the touch.|Оно холодное на ощупь.
They sleep on in your arms.|Человек спит у вас на руках.
They hold on to you for a while.|Человек прижался к вам на какое-то время.
You hold each other for a moment.|Вы обнялись.
There is no controller board within reach of the desk.|До платы от стола не дотянуться.
You have to name a program file.|Нужно назвать файл программы.
You need a piece and a bench.|Нужны деталь и верстак.
Something is already fixed there.|Там уже что-то закреплено.
It cannot be fixed on the bench.|На верстаке это не закрепить.
It is held fast on the bench.|Держится на верстаке крепко.
It is free.|Свободно.
Nothing is fixed on the bench.|На верстаке ничего не закреплено.
You need two devices and two posts.|Нужны два прибора и две клеммы.
The wire will not reach.|Провод не дотянется.
It has no wires.|Проводов на нём нет.
The board does not respond.|Плата не отвечает.
The program is on the board and runs there now.|Программа на плате и уже работает.
You cannot see the screen from here.|Отсюда не видно экрана.
The page could not be read.|Страницу не удалось прочитать.
You could not get close enough.|Не удалось подойти достаточно близко.
A fastening gives way.|Крепление лопнуло.
Something cracks.|Что-то треснуло.
Your feet leave the ground and nothing holds you.|Ноги отрываются от земли, и вас ничто не держит.`;

const NAMES = `the shared table|общий стол
firing|обожжённая глина
unknown|неизвестно кто
Sign in with ChatGPT|вход через ChatGPT
the village register|книга записей
somebody long ago|кто-то очень давно
the church|церковь
the lending shelf|полка для всех
the garden|огород
the kitchen|кухня
the school|школа
the workshop|мастерская
the storehouse|кладовая
the smithy|кузница
the bell tower|колокольня
the banner|флаг
a bench|скамья
a stool|табурет
a table|стол
a workbench|верстак
a desk|письменный стол
a computer|компьютер
a bed|кровать
a wide bed|широкая кровать
a cot|детская кроватка
a shelf|полка
a crate|ящик
a small box|коробочка
a basket|корзина
an egg basket|корзинка для яиц
a bucket|ведро
a water jar|кувшин для воды
a jug|кувшин
a bowl|миска
a wooden bowl|деревянная миска
an iron pot|чугунный котелок
a cooked meal|готовая еда
a loaf of bread|буханка хлеба
a bowl of soup|миска супа
a fish|рыба
an axe|топор
a sword|меч
a wooden sword|деревянный меч
a spear|копьё
a bow|лук
an arrow|стрела
a bundle of arrows|связка стрел
a quiver of arrows|колчан со стрелами
a club|дубина
a shield|щит
a handsaw|пила
a hammer|молоток
a knife|нож
a spade|лопата
a hoe|мотыга
a fishing rod|удочка
a net|сеть
an anvil|наковальня
a loom|ткацкий станок
a hearth|очаг
a lantern|фонарь
a wooden lantern|деревянный фонарь
a clock|часы
a key|ключ
a rag doll|тряпичная кукла
a leather ball|кожаный мяч
a wooden hoop|деревянный обруч
a wooden flute|деревянная флейта
a new flute|новая флейта
a swing|качели
a woollen blanket|шерстяное одеяло
a length of cloth|отрез ткани
clean bandage cloth|чистые повязки
a needle case|игольница
a coil of rope|моток верёвки
a reel of cord|катушка шнура
a length of wire|кусок провода
a sheet of paper|лист бумаги
a stack of paper|стопка бумаги
a pen|ручка
a slate board|грифельная доска
a first reader|букварь
a lump of clay|ком глины
a log|бревно
a driftwood log|бревно с берега
a plank|доска
an offcut|обрезок
a piece of wood|кусок дерева
a split branch|расколотая ветка
a heap of branches|куча веток
a bundle of healing herbs|пучок лечебных трав
a pouch of seed|мешочек семян
a stone|камень
a hut|хижина
an open grave|открытая могила
a hen|курица
a goat|коза
a cat|кошка
a dog|собака`;
const WHO: Record<string, string> = { 'a baby': 'малыш', 'a girl': 'девочка', 'a boy': 'мальчик', 'a young woman': 'девушка', 'a young man': 'юноша', 'an old woman': 'пожилая женщина', 'an old man': 'пожилой мужчина', 'a broad-shouldered woman': 'широкоплечая женщина', 'a broad-shouldered man': 'широкоплечий мужчина', 'a woman': 'женщина', 'a man': 'мужчина', 'a child': 'ребёнок', 'a young person': 'кто-то молодой', 'an old person': 'кто-то пожилой', 'a broad-shouldered person': 'кто-то широкоплечий', 'a person': 'незнакомый человек' };
/** What strangers see of a people at once: for a man or a child, and for a woman. */
for (const [mark, m, f] of [['long-eared', 'длинноухий', 'длинноухая'], ['stocky', 'коренастый', 'коренастая'], ['tusked', 'клыкастый', 'клыкастая']]) for (const [k, v] of Object.entries(WHO)) if (!/broad|long-eared|stocky|tusked/.test(k)) { const at = k.lastIndexOf(' '); WHO[k.slice(0, at) + ' ' + mark + k.slice(at)] = (/(?:woman|girl)$/.test(k) ? f : m) + ' ' + v; }
const HAIR: Record<string, string> = { dark: 'тёмные волосы', pale: 'светлые волосы', brown: 'каштановые волосы', red: 'рыжие волосы' };

const RU = new Map([DOING, THINGS, SAID, CAME, NAMES].flatMap((s) => s.split('\n').map((l) => l.split('|') as [string, string])));
learn((NAMES + '\n' + PEOPLE_NAMES).split('\n').map((l) => l.split('|') as [string, string]));
const STUFF: Record<string, string> = { timber: 'брёвна или доски', wood: 'дерево', cloth: 'ткань', 'flax or reeds': 'лён или тростник', 'rope or cord': 'верёвка или шнур', clay: 'глина', stone: 'камень', 'reeds, branches or cloth': 'тростник, ветки или ткань', paper: 'бумага', iron: 'железо', 'bog ore': 'болотная руда' };
const PARTS: [RegExp, (part: string) => string][] = [
  [/^Nothing in this world can do what this asks for: (\w+)\. Nothing was given\. Put it in other words, or ask for less at once\.$/, (p) => `В этом мире нет того, что для этого нужно: ${p}. Ничего не дано. Скажите другими словами или попросите меньше за один раз.`],
  [/^A program was written for this several times and failed .+ at once\. The last fault: (.+)$/s, (p) => `Программа писалась несколько раз, и каждый раз проба находила ошибку. Скажите другими словами или попросите меньше за один раз. Последняя ошибка: ${p}`],
  [/^Your (.+) aches\.$/, (p) => `Ноет ${p}.`],
  [/^Your (.+) is wounded, and you do not feel it\.$/, (p) => `Рана: ${p}. Боли нет.`],
  [/^The skin of your (.+) is burnt raw, and every movement tears at it\.$/, (p) => `Сильный ожог: ${p}. Больно от каждого движения.`],
  [/^Your (.+) hurts when you use it\.$/, (p) => `${p[0].toUpperCase()}${p.slice(1)} болит при каждом движении.`],
  [/^Your (.+) hurts badly and will hardly obey you\.$/, (p) => `${p[0].toUpperCase()}${p.slice(1)} сильно болит и почти не слушается.`],
];
export function russian(s: string): string | undefined {
  const whole = RU.get(s) ?? WHO[s] ?? DOOR[s];
  if (whole) return whole;
  const who = /^(an? [a-z -]+) with (dark|pale|brown|red) hair( and a beard)?$/.exec(s);
  if (who && WHO[who[1]]) return `${WHO[who[1]]}, ${HAIR[who[2]]}${who[3] ? ' и борода' : ''}`;
  if (/^an? .*\b(?:with|in|woman|man|person|figure)\b/.test(s)) { const x = described(s); if (x) return x.n; }
  // What the visitor notices about somebody: "A woman with brown hair is singing."
  const does = /^(An? [a-z ,-]+?) is ([a-z -]+)\.$/.exec(s), one = does && russian(does[1][0].toLowerCase() + does[1].slice(1)), doing = does && RU.get(does[2]);
  if (one && doing) return `${doing[0].toUpperCase()}${doing.slice(1)} ${one}.`;
  const at = /^the computer, (.+) is using it$/.exec(s);
  if (at) return `компьютер, за ним ${russian(at[1]) ?? at[1]}`;
  if (s.startsWith('the door of ')) return `дверь: ${RU.get(s.slice(12)) ?? s.slice(12)}`;
  const some = /^(\d+) of these are there\.$/.exec(s);
  if (some) return `Готово, здесь их ${some[1]}.`;
  const lack = /^You need (?:about ([\d.]+) kilograms of|more|some) (.+)\. (?:There is (not enough|none) here|The pieces here are (too short))\.$/.exec(s);
  if (lack) return `Нужно: ${STUFF[lack[2]] ?? lack[2]}${lack[1] ? `, около ${lack[1].replace('.', ',')} кг` : ''}. ${lack[4] ? 'Куски здесь слишком короткие.' : lack[3] === 'none' ? 'Здесь этого нет.' : 'Здесь не хватает.'}`;
  if (s.startsWith('No local model is ready to read the wish.')) return 'Сейчас нет готовой местной модели, которая прочитала бы пожелание. Способность можно собрать вручную.';
  for (const [form, say] of PARTS) { const m = form.exec(s), part = m && RU.get(m[1]); if (part) return say(part); }
  // Several things may have come of one step. They are put side by side when each of them is known.
  const each = s.split(/(?<=\.) (?=[A-Z])/);
  if (each.length > 1) { const all = each.map((x) => russian(x)); if (all.every((x) => x !== undefined)) return all.join(' '); }
  return line(s) ?? known(s)?.n;
}
