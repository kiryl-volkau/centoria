// Ordinary words of both real languages side by side, so that a sentence can be recognised in the other one.
// English forms, then Russian ones. Only the beginning of a word counts, so cases and endings need no entry of their own.
import { sound } from '../../client/src/ui/ru/sound.ts';
import { stemRu } from './natural.ts';
import { looksEnglish } from './words.ts';

const PAIRS = `bell|колокол
crack cracked|трещина треснуть треснул треснутый раскол
tower|башня
door|дверь
gate|ворота калитка
key|ключ
lock locked|замок запереть заперт запирать
open opened|открыть открыт открыл открывать
shut close closed|закрыть закрыт закрыл закрывать
seal sealed|печать запечатать запечатан
book|книга
page leaf|страница лист
word|слово
read|читать прочитать прочёл читал
write wrote written|писать написать написано писал
copy|копия переписать список переписывать
true truth|правда истина правдивый
lie lies|ложь врать лгать солгал
false|ложный неверно
name called|имя назвать назван зовут
night|ночь ночью
evening|вечер
morning|утро
dawn sunrise|рассвет восход
sunset dusk|закат сумерки
midnight|полночь
noon|полдень
day|день дня дни
week|неделя
month|месяц
year|год года годы
winter|зима зимний
summer|лето летний
spring|весна весенний
autumn|осень осенний
first|первый
second|второй
third|третий
fourth|четвёртый
fifth|пятый
last|последний
beginning begin began|начало начать начал начинать
end ended|конец закончить кончиться
before|раньше прежде
wind|ветер ветра ветром
storm|буря шторм гроза
thunder|гром
lightning|молния
rain|дождь дождя дожди
snow|снег
frost ice|мороз иней лёд льда льдом
fog mist|туман
cloud|облако туча
sky|небо
sun|солнце
moon|луна месяца
star|звезда звёзды
sea ocean|море моря морской
water|вода воды водой
wave|волна
foam|пена
shore coast beach|берег берега
harbour port|гавань порт причал
island isle|остров острова
land|земля край суша
earth ground soil|почва грунт
hill|холм
cliff|скала утёс обрыв
mountain|гора горы
valley|долина
forest wood|лес леса
tree|дерево деревья
stone rock|камень камня камни каменный
sand|песок песка
field|поле поля
river stream|река ручей
well|колодец колодца
road path way|дорога тропа путь пути
bridge|мост моста
wall|стена
roof|крыша
window|окно окна окон
floor|пол полу
house home|дом дома домой
room|комната
cellar|подвал погреб
archive|архив
library|библиотека
store|склад кладовая
barn shed|сарай амбар
mill|мельница
smithy forge|кузница
harbor|гавань
town village|деревня селение город посёлок
chest box|сундук ящик коробка
cabinet cupboard|шкаф
shelf|полка
table|стол стола
bed|кровать постель
chair stool|стул табурет
lamp lantern|лампа фонарь фонаря
candle|свеча
light|свет света
fire flame|огонь огня пламя
smoke|дым дыма
ash|пепел зола
hearth|очаг очага
heat warm warmth|тепло тёплый жар
cold|холод холодный холодно
dark darkness|тьма темнота тёмный темно
black|чёрный черный
white pale|белый бледный
grey|серый
red|красный
green|зелёный
blue|синий голубой
gold golden|золото золотой
silver|серебро серебряный
iron|железо железный
glass|стекло стеклянный
clay|глина глиняный
salt|соль солёный
wool|шерсть
cloth linen|ткань полотно полотна холст
thread yarn|нить нитка
rope cord|верёвка верёвки шнур
loom|станок станка
net|сеть сети
boat|лодка
raft|плот плота плоты
ship|корабль корабля
sail|парус
oar paddle|весло весла вёсла
sword|меч меча мечом
blade knife|нож ножа клинок клинка лезвие
spear|копьё копья
arrow|стрела
bow|лук лука
shield|щит щита
axe|топор
hammer|молот молоток
hook|крюк крючок
ring|кольцо кольца
bowl|миска чаша
cup|чашка кубок
sack|мешок мешка мешки
bucket|ведро вёдра
basket|корзина
wheel|колесо колёса
bread|хлеб хлеба
grain corn|зерно зерна
flour|мука муки
chaff|мякина
seed|семя семена
egg|яйцо яйца яйцом
milk|молоко молока
fish|рыба
meat|мясо
supper dinner|ужин
food meal|еда еды пища
herb leaf|трава травы
medicine remedy|лекарство снадобье
fever|жар лихорадка горячка
sick ill illness|болезнь больной заболеть болел
wound|рана ранить
blood|кровь крови
bone|кость кости
hand|рука руки рукой
arm|плечо
eye|глаз глаза
mouth|рот рта губы
face|лицо лица
head|голова
heart|сердце
voice|голос
breath breathe|дыхание вздох дышать
silence silent quiet|тишина тихий молчание молчать молча
sound noise|звук шум
song sing sang|песня петь пел пела спеть
tale story legend|сказка рассказ история предание
prayer pray|молитва молиться молился
god|бог бога
devil|дьявол чёрт
holy sacred|святой священный
scripture|писание
priest|священник священница жрец
chief leader head|вождь глава старейшина
guard keeper|страж стражник хранитель сторож
healer|целитель лекарь
teacher|учитель
smith|кузнец кузнеца
weaver|ткач ткачиха
carpenter|плотник
fisher fisherman|рыбак
farmer gardener|огородник
herder shepherd|пастух
cook|повар повариха
storyteller|рассказчик рассказчица
captain|капитан начальник
guest visitor|гость гости
stranger|чужак незнакомец чужой
neighbour neighbor|сосед соседи
friend|друг друзья подруга
enemy|враг враги
thief|вор вора воры
man men|мужчина муж
woman women wife|женщина жена
child children|ребёнок дети детей
baby|младенец
girl|девочка девушка
boy|мальчик
father|отец отца
mother|мать матери
parent|родители родитель
son|сын сына
daughter|дочь дочери
brother|брат брата
sister|сестра
family|семья семьи
ancestor|предок предки
predecessor|предшественник предшественница
dead died death|мёртвый умер умерла умереть смерть
killed kill|убить убил убит убийство
grave buried|могила похоронить похоронен
born birth|рождение родиться родился родилась
life live lived|жизнь жить жил жила
love loved|любовь любить любил любила
hate|ненависть ненавидеть
fear afraid|страх бояться боялся боится испугаться
anger angry|гнев злость сердитый злой
hope|надежда надеяться
dream|сон сна сниться мечта
secret|тайна секрет тайный
promise promised|обещание обещать обещал
oath swear swore sworn|клятва поклясться клясться клялся
debt owe owed|долг долга должен
gift give gave given|дар подарок дать дал дала подарить
take took taken|взять взял взяла забрать
steal stole stolen rob robbed robbery|украсть украл украден кража ограбить
hide hidden hid|спрятать спрятан скрыть скрыт прятать
find found|найти нашёл нашла найден находить
lose lost|потерять потерян потерял пропасть
search searched seek|искать искал искали
see saw seen|видеть видел видела увидеть
hear heard|слышать слышал услышать
tell told|рассказать рассказал
ask asked|спросить спросил
answer answered|ответ ответить ответил
know knew known|знать знал знает
remember memory|помнить память вспомнить
forget forgot forgotten|забыть забыл забыт
understand understood|понять понял понимать
teach taught learn learned|учить научить научиться
think thought|думать мысль
believe belief faith|верить вера
laugh laughed|смеяться засмеялся смех
weep wept cry|плакать плач слёзы
shout shouted|кричать крик крикнул
speak spoke spoken|говорить сказать
sleep slept asleep|спать спал уснуть
wake woke awake|проснуться бодрствовать разбудить
eat ate eaten|есть съесть ел
drink drank|пить выпить
walk walked go went|идти пойти пошёл пошла
run ran|бежать бежал побежал
come came|прийти пришёл пришла
return returned|вернуться вернулся вернуть возвращаться
leave left|уйти ушёл ушла оставить
stay stayed|остаться остался
wait waited|ждать ждал
sit sat|сидеть сидел сесть
stand stood|стоять стоял встать
fall fell fallen|упасть упал падать
rise rose risen|подняться поднялся взойти
sink sank sunk|утонуть тонуть затонуть
hold held|держать держал
carry carried|нести нёс принести отнести
throw threw thrown|бросить бросил
push pushed|толкать толкнул
pull pulled|тянуть тащить
strike struck beat hit|ударить бить удар бил
break broke broken|сломать сломан разбить разбит
burn burned burnt|гореть сжечь сгорел сожгли
build built|строить построить построил
make made|сделать сделал
cut|резать отрезать порезать
sew sewn|шить сшить
weave wove woven|ткать соткать
dig dug|копать выкопать
melt melted|таять растаять плавить
count counted number|считать сосчитать счёт число
measure|мерить мера измерить
weigh weight|вес весить взвесить
two twice|два две двух дважды
three|три трёх трижды
four|четыре четырёх
five|пять пяти
six|шесть шести
seven|семь семи
eight|восемь восьми
nine|девять девяти
ten|десять десяти
eleven|одиннадцать
twelve|двенадцать
hundred|сто сотня
many much|много многие
half|половина пол-
whole|целый весь
small little|маленький небольшой малый
great big large huge|большой огромный великий
long|длинный долгий долго
short|короткий
high tall|высокий высоко
low|низкий низко
deep|глубокий глубоко
far|далёкий далеко
old ancient|старый древний старинный
young|молодой юный
new|новый
strong|сильный сила
weak|слабый
heavy|тяжёлый
soft|мягкий
hard|твёрдый трудный
thick|толстый густой
thin|тонкий
round|круглый
clean|чистый
beautiful|красивый
good|хороший добрый хорошо
bad evil|плохой зло дурной
better best|лучше лучший
wrong mistake error|ошибка ошибиться неправильно
missing|недостаёт отсутствует
public|публично всем
bird|птица
cat|кошка кот кота
dog|собака пёс
goat|коза козы
sheep|овца овцы
hen chicken|курица куры
horse|лошадь конь
wolf|волк
mark sign|знак метка отметина
drawing picture|рисунок чертёж картина
machine|машина механизм
computer|компьютер
screen|экран
tool|инструмент орудие
clock|часы
time|время времени
law rule|закон правило
order circle|орден круг
fellowship guild|братство община цех
council|совет
judge judgement|суд судья приговор
toll|звон удары
debtor|должник
trade|торговля обмен
price cost|цена цены стоить
worth|достоин ценность
war fight battle|война битва драка бой
peace|мир мира
danger dangerous|опасность опасный
free freedom|свобода свободный
slave|раб раба
power|власть мощь
magic|магия волшебство чары
ghost spirit|призрак дух духи
shadow|тень тени
dust|пыль
hole|дыра
corner|угол угла
north|север
south|юг юга
east|восток
west|запад
ruin|развалины руины
marble|мрамор
drown drowned|утонул утонула
flood|наводнение потоп
cross crossed|пересечь переправа переплыть
swim swam|плыть плавать
fly flew|лететь летать
ring rang rung|звонить звенеть зазвонил
kneel knelt|колени преклонить
bless blessing|благословить благословение
curse|проклятие проклясть
beneath below under|внизу подо
above|наверху
inside|внутри внутрь
outside|снаружи наружу
behind|позади сзади
nobody none|никто никого
nothing|ничего ничто
alone|один одна одинокий
together|вместе
harbourmaster|смотритель
warden|смотритель
register|реестр
loan borrow borrowed|заём занять одолжить
harvest|урожай
sow sowed sown|сеять посеять
grow grew grown|расти вырасти вырос растёт
garden|огород сад
flower|цветок цветы
berry|ягода
root|корень корни
mushroom|гриб
honey bee|мёд пчела
paint painted colour|краска цвет красить
hair|волосы
beard|борода
finger|палец пальцы
foot feet leg|нога ноги
shoulder|плечо
skin|кожа
tooth teeth|зуб зубы
tear|слеза
hunger hungry|голод голодный
thirst|жажда
poor|бедный
rich|богатый
proud|гордый
brave|храбрый смелый
kind|добрый
honest|честный
quarrel|ссора поссориться
insult offended|оскорбление обида оскорбить обидеть
forgive forgiven|простить прощение
help helped|помочь помощь помог
save saved|спасти спас спасла
protect|защитить защищать
follow followed|следовать следом
choose chose chosen|выбрать выбор выбрал
change changed|изменить изменить измениться сменить
turn turned|повернуть поворот
move moved|двигаться двинуть
stop stopped|остановить остановиться
shake shook shaken|трясти дрожать
hang hung|висеть повесить
touch touched|трогать тронуть коснуться
play played|играть игра
dance danced|танцевать танец
bring brought|принёс принесла
send sent|послать отправить
letter|письмо письма
message|послание весть
news|новость новости
question|вопрос
reason|причина
place|место места
people|люди людей народ
person|человек человека
world|мир
thing|вещь вещи
piece part|часть кусок куска
edge|край края
middle centre center|середина
side|сторона
top|верх вершина
line row|строка ряд
story|повесть`;

const CYR = /\p{Script=Cyrillic}/u;
const enStem = (x: string): string => { const s = x.replace(/(?:ing|ed|es|s)$/, '').replace(/e$/, ''); return s.length < 3 ? x : s.replace(/([b-df-hj-np-tv-z])\1$/, '$1'); };
const ruStem = (x: string): string => stemRu(x).slice(0, 6);
const SENSE = new Map<string, string>();
PAIRS.split('\n').forEach((l) => { const [en, ru] = l.split('|') as [string, string], id = '=' + en.split(' ')[0]!; for (const x of en.split(' ')) if (!SENSE.has(enStem(x))) SENSE.set(enStem(x), id); for (const x of ru.replaceAll('ё', 'е').split(' ')) if (!SENSE.has(ruStem(x))) SENSE.set(ruStem(x), id); });
/** What a word is about, the same in both languages as far as this list and the names go. Every other word stands for itself. */
export function sense(word: string): string {
  const low = word.toLowerCase().replaceAll('ё', 'е'); if (CYR.test(low)) return SENSE.get(ruStem(low)) ?? low.slice(0, 5);
  const hit = SENSE.get(enStem(low)); if (hit) return hit; return /^\p{Lu}/u.test(word) && !looksEnglish(low) ? sound(word).toLowerCase().replaceAll('ё', 'е').slice(0, 5) : enStem(low);
}
