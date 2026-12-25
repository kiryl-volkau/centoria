// The sentences about masters, techniques, duels, armour and orders, in the form of templates.ts. O is a phrase the engine put together or a name somebody gave: hands.ts knows the first, the second is translated once.
export const SKILLED = `# How somebody grows in a craft
Your hands do something at {s} that they could not do for a long time. | Руки вдруг делают то, что долго не давалось. Умение: {s}.
After a long time without any change I got better at {s}. | После долгого застоя у меня стало получаться лучше. Умение: {s}.
{p} became a pupil of {q} in {s} | {p~пошёл} в ученики к {q.d}. Чему учиться: {s}
I became a pupil of {p}, to learn {s}. | Я теперь учусь у {p.g}. Умение: {s}.
I took {p} as a pupil in {s}. | {p} теперь учится у меня. Умение: {s}.
My time as a pupil of {p} is over. | Моё ученичество у {p.g} закончилось.
{p} had learned all that {q} could teach of {s} | {p~перенял} у {q.g} всё, чему можно было научиться. Умение: {s}
{p} was no longer a pupil of {q} | {p} больше не учится у {q.g}
{P} called {q} a master of {s}, on the strength of {t} called {O} | {q} теперь по праву мастер. Умение: {s}. Кто признал: {P}. Что показано: {t} «{O}»
{P} called {q} a master of {s}, on the strength of {t} | {q} теперь по праву мастер. Умение: {s}. Кто признал: {P}. Что показано: {t}
{P} called {q} a master of {s} | {q} теперь по праву мастер. Умение: {s}. Кто признал: {P}
{P} did not yet call {q} a master of {s} | {q} пока не мастер. Умение: {s}. Кто судил: {P}
{p} is called a master of {s}. | {p} теперь по праву мастер. Умение: {s}.
{p} is not yet called a master of {s}. | {p} пока не мастер. Умение: {s}.
{P} call you a master of {s}. | Теперь вы мастер. Умение: {s}. Кто признал: {P}.
{P} look for a long time and say that it is not enough yet. | Смотрят долго и говорят, что пока этого мало. Кто судил: {P}.
{P} called me a master of {s}. | Меня признали мастером. Умение: {s}. Кто признал: {P}.
{P} did not call me a master of {s} yet. | Меня пока не признали мастером. Умение: {s}. Кто судил: {P}.
You are called a master of {s}. | Вы признанный мастер. Умение: {s}.
You are called a master of {s}. Your manner of it is {O}. | Вы признанный мастер. Умение: {s}. Ваша манера: {O}.
You are called a master of {s}. Your manner of it is {O}, as {p} does it. | Вы признанный мастер. Умение: {s}. Ваша манера: {O}, как у {p.g}.
At {s} you are {O}. | Умение: {s}, {O}.
At {s} you are {O}. Your manner of it is {O2}. | Умение: {s}, {O}. Ваша манера: {O2}.
At {s} you are {O}. Your manner of it is {O2}, as {p} does it. | Умение: {s}, {O}. Ваша манера: {O2}, как у {p.g}.
You have not got any better at it for a good while. | Уже давно без перемен к лучшему.
You are a pupil of {p} in {s}. | Вы учитесь у {p.g}. Умение: {s}.
Your pupils are {P}. | У вас учатся: {P}.
known as a master of {s} | признанный мастер, умение: {s}
quick to understand | всё схватывает на лету
slow to understand | соображает не сразу
thorough in everything | всё делает основательно
deft with their hands | ловкие руки
The Keeper gave {p} another mind | Хранитель дал другой ум: {p}
{p} made {t} called {O}, the best of its kind anybody here remembers | {p~сделал} {t.a} «{O}». Лучшей работы здесь никто не помнит
{p} made {t}, the best of its kind anybody here remembers | {p~сделал} {t.a}. Лучшей работы здесь никто не помнит
{t} has come out better than anything you made before. | Лучшая из ваших работ: {t}.
{p} gave {t} the name {O} | {p~дал} имя вещи: {t}. Теперь это «{O}»
wearing {t} | надето: {t}
bearing {O}, the sign of {O2} | на груди знак: {O}, это {O2}
bearing {O} | на груди знак: {O}
called {O} | зовётся «{O}»
made as well as such a thing can be made | лучше такую вещь не сделать
very well made | сделано очень хорошо
well made | сделано хорошо
plainly made | сделано просто
known by {O} | примета: {O}
the work of {p} | работа {p.g}
# Techniques and spoken words
{p} found a technique with {O} and called it {O2} | {p~придумал} новый приём {O}. Название: «{O2}»
{p} found a technique with {O} and called it {O2}, and told nobody | {p~придумал} новый приём {O} и никому не {p~сказал}. Название: «{O2}»
{p} found words for a gift of {t} and called it {O} | {p~нашёл} слова для дара ({t}). Название: «{O}»
{p} found words for a gift of {t} and called it {O}, and told nobody | {p~нашёл} слова для дара ({t}) и никому не {p~сказал}. Название: «{O}»
I worked out a technique with {O} of my own and call it {O2}: {O3}. | Я {M~придумал} свой приём {O}, «{O2}»: {O3}.
I worked out words for a gift of {t} of my own and call it {O}: {O2}. | Мои собственные слова для дара ({t}), «{O}»: {O2}.
{p} taught {q} the technique {O} | {p~научил} {q.a} приёму «{O}»
{p} taught {q} the words {O} | {p~научил} {q.a} словам «{O}»
{p} taught me the technique {O}: {O2}. | {p~научил} меня приёму «{O}»: {O2}.
{p} taught me the words {O}: {O2}. | {p~научил} меня словам «{O}»: {O2}.
{p} learned the technique {O} by watching {q} | {p~перенял} приём «{O}», глядя на {q.a}
{p} learned the words {O} by watching {q} | {p~перенял} слова «{O}», глядя на {q.a}
{p} learned the technique {O} by watching {q}, who kept it secret | {p~подсмотрел} приём «{O}», который {q} {q~держал} в тайне
{p} learned the words {O} by watching {q}, who kept it secret | {p~подслушал} слова «{O}», которые {q} {q~держал} в тайне
I watched {p} until I could do it myself: {O}. | Подсмотрено у {p.g}, и теперь получается: «{O}».
I watched {p} until I could do it myself: {O}. It was not meant for me. | Подсмотрено у {p.g}: «{O}». Мне этого знать не полагалось.
{p} shows you the technique {O}. You cannot do it yet. | {p} показывает вам приём «{O}». Пока не выходит.
{p} shows you the words {O}. You cannot do it yet. | {p} учит вас словам «{O}». Пока не выходит.
You can do it now: {O}. | Теперь получается: «{O}».
{p} can do it now. | У {p.g} теперь получается.
They do not have it yet. | Пока не выходит.
It is gone from your mind. | Это забыто.
They are too young for that. A stick and a game will do. | Рано ещё. Хватит палки и игры.
They say the words, and nothing answers in them. | Слова сказаны, но внутри ничего не откликается.
With {p} died the last who knew {O} | {p~умер}, и больше никто не знает: «{O}»
Nobody knows {O} any more | Больше никто не знает: «{O}»
{p} lost the words of {O}, and it turned on {q} | {p~сбился} на словах «{O}», и дар обернулся против {q.g}
You lose the words half way, and what you called turns round. | Слова сбились на середине, и вызванное обернулось против вас.
You know {O}, which you found yourself: {O2}. | Вы знаете «{O}», собственная находка: {O2}.
You know {O}, which you found yourself: {O2}. Nobody else is meant to know it. | Вы знаете «{O}», собственная находка: {O2}. Больше никому знать не полагается.
You know {O}, taught to you by {p}: {O2}. | Вы знаете «{O}», этому учит {p}: {O2}.
You know {O}, which you picked up by watching {p}: {O2}. | Вы знаете «{O}», подсмотрено у {p.g}: {O2}.
You know {O}: {O2}. | Вы знаете «{O}»: {O2}.
It needs a name. | Нужно имя.
Something else is called that already. | Так уже зовётся что-то другое.
You have found so many that you mix them up. First hand some of them on. | Приёмов уже столько, что они путаются. Сначала передайте часть другим.
Nothing in you answers to that. | Внутри ничего на это не откликается.
You are too young for that. You could play at it with a stick. | Рано ещё. Можно поиграть с палкой.
You are too young for that. | Рано ещё.
You do not know enough about fighting to find anything new. | Для новых приёмов умения пока мало.
It does not come together yet. You learned something by trying. | Пока не складывается. Но попытка чему-то научила.
The words hold. You call it {O}. | Слова держатся. Название: «{O}».
It holds together. You call it {O}. | Получилось. Название: «{O}».
# Duels
{p} and {q} agreed on a duel {O} | {p} и {q} договорились о поединке {O}
{p} won a duel against {q} {O}, {n} to {m} | {p~победил} {q.a} в поединке {O}. Счёт {n}:{m}
{p} won a duel against {q} {O} | {p~победил} {q.a} в поединке {O}
You have won the duel against {p}. | Поединок выигран. Противник: {p}.
{p} has won the duel against you. | {p} {p~победил} вас в поединке.
{p} wins a duel against {q}. | {p} побеждает {q.a} в поединке.
You have won {n} and lost {m} duels. | Поединков выиграно: {n}, проиграно: {m}.
won a duel against {p} | победа в поединке, противник: {p}
laid on the shoulder of {p} when they became a knight | посвящение в рыцари: {p}
a touch in a duel | касание в поединке
a gift that turned round | обернувшийся дар
That is nobody to fight a duel with. | С таким противником поединка не будет.
One duel is agreed already. | Один поединок уже назначен.
# Orders of knights
{p} founded {O} under the vow {O2} | {p~основал} {O}. Обет: {O2}
{p} founds {O} and vows {O2}. | {p} основывает {O} и даёт обет: {O2}.
I founded {O}. Its vow is {O2}, and its sign is {O3}. | Мной основан {O}. Обет: {O2}. Знак: {O3}.
{p} took {q} into {O} as a squire | {p~взял} {q.a} в оруженосцы: {O}
I am a squire of {O} now, under {p}. The vow is {O2}. | Я теперь оруженосец у {p.g}: {O}. Обет: {O2}.
{p} made {q} a knight of {O} | {p~посвятил} {q.a} в рыцари: {O}
{p} made me a knight of {O}. I vowed {O2}. | {p~посвятил} меня в рыцари: {O}. Мой обет: {O2}.
{p} lays a blade on the shoulder of {q}, who rises as a knight of {O}. | {p} кладёт клинок на плечо {q.d} и посвящает в рыцари: {O}.
{p} lays a spear on the shoulder of {q}, who rises as a knight of {O}. | {p} кладёт копьё на плечо {q.d} и посвящает в рыцари: {O}.
{p} lays a club on the shoulder of {q}, who rises as a knight of {O}. | {p} кладёт дубинку на плечо {q.d} и посвящает в рыцари: {O}.
{p} lays a bow on the shoulder of {q}, who rises as a knight of {O}. | {p} кладёт лук на плечо {q.d} и посвящает в рыцари: {O}.
{p} lays a shield on the shoulder of {q}, who rises as a knight of {O}. | {p} кладёт щит на плечо {q.d} и посвящает в рыцари: {O}.
{p} lays a axe on the shoulder of {q}, who rises as a knight of {O}. | {p} кладёт топор на плечо {q.d} и посвящает в рыцари: {O}.
{p} lays a hand on the shoulder of {q}, who rises as a knight of {O}. | {p} кладёт руку на плечо {q.d} и посвящает в рыцари: {O}.
{O} struck {p} from its roll, because they {O2} | {p} больше не рыцарь: {O}. За что: {O2}
I was struck from the roll of {O}, because I {O2}. I may not wear its sign any more. | Меня вычеркнули, {O} больше не мой. За что: {O2}. Носить знак мне нельзя.
The sign of {O} is taken from {p}, who {O2}. | {p} больше не носит знак: {O}. За что: {O2}.
With {p} died the last knight of {O} | {p~умер}, живых рыцарей больше нет: {O}
{p} struck {q}, who had given in | {p~ударил} {q.a}, хотя {q} уже {q~сдался}
You are a squire of {O} under {p}. Its vow is {O2}. Its sign is {O3}. | Вы оруженосец у {p.g}: {O}. Обет: {O2}. Знак: {O3}.
You are a squire of {O}. Its vow is {O2}. Its sign is {O3}. | Вы оруженосец: {O}. Обет: {O2}. Знак: {O3}.
You are a knight of {O}. You vowed {O2}. You wear {O3}, and serve {p}. | Вы рыцарь: {O}. Ваш обет: {O2}. Ваш знак: {O3}. Кому служба: {p}.
You are a knight of {O}. You vowed {O2}. You wear {O3}, and serve no lord. | Вы рыцарь: {O}. Ваш обет: {O2}. Ваш знак: {O3}. Господина над вами нет.
You were a knight of {O} until it struck you from its roll, because you {O2}. | Вы больше не рыцарь: {O}. За что: {O2}.
An order needs a vow (label). | Ордену нужен обет (label).
You are sworn to an order already. | Вы уже в ордене.
Nobody would follow you in arms yet. | С оружием за вами пока никто не пойдёт.
They are no knight. | Это не рыцарь.
They are a knight already. | Это уже рыцарь.
They are too young. | Рано ещё.
Their time as a squire is not over. | Срок службы оруженосцем ещё не вышел.
They do not know enough of arms yet. | Умения с оружием пока мало.
Only a knight can do that. | Это может только рыцарь.
They belong to no order. | Ордена у них нет.
That is not somebody to make a knight. | Такого в рыцари не посвятить.
You vow it, and rise as a knight. | Обет дан, и вы поднимаетесь рыцарем.
They have nothing to teach you that you do not know. | Научить вас чему-то новому здесь не смогут.
You are their pupil already. | Вы уже здесь в учениках.
You have nothing to show. | Показать пока нечего.
You are called a master of that already. | В этом деле вы уже мастер.
to become your pupil in {s} | пойти в ученики, умение: {s}
to judge their work in {s} | оценить работу, умение: {s}
to be taken as your squire in {O} | пойти к вам в оруженосцы: {O}
to make you a knight of {O}, if you vow {O2} | посвятить вас в рыцари: {O}. Обет: {O2}
a duel {O} | поединок {O}
# What somebody is seen doing
putting on armour | надевает доспех
taking off armour | снимает доспех
taking up a sword | берёт меч
training at arms | упражняется с оружием
waiting for a duel | ждёт противника
fighting a duel | бьётся в поединке
greeting before a duel | приветствует противника
asking for a duel | вызывает на поединок
trying out movements alone | пробует движения в одиночку
murmuring the same words over and over | твердит одни и те же слова
showing a technique | показывает приём
speaking a vow before others | произносит обет перед всеми
asking to be taken as a squire | просится в оруженосцы
asking to be taken as a pupil | просится в ученики
keeping vigil | проводит ночь в бдении
making somebody a knight | посвящает в рыцари
kneeling before a knight | стоит на коленях перед рыцарем
keeping a vow | исполняет обет
drilling a squire | учит оруженосца
sitting with somebody who needs it | сидит с тем, кому это нужно
having a lesson | на уроке у мастера
showing their work | показывает свою работу
standing before those who judge | стоит перед судьями`;
/** What the engine adds to the meaning of a verb where people have ranks or go on growing in a craft, for the list of possibilities. */
export const FURTHER: readonly (readonly [en: string, ru: string])[] = [
  ['With "pupil" you ask', '"pupil": попроситься в ученики, "proof": попросить признать тебя мастером, в text назвать ремесло.'],
  ['With "duel" the text', '"duel": поединок, в text условия: на палках, на обёрнутых клинках или на голой стали, до первого касания, до трёх касаний или пока кто-то не сдастся.'],
  ['With "squire" you ask', '"squire": попроситься к рыцарю в оруженосцы, "accolade": рыцарь предлагает посвятить оруженосца в рыцари.'],
  ['With "serve" you ask', '"serve": попроситься на службу в чей-то дом, "hire": взять к себе. "tenancy": попросить чужую землю в работу за долю, "lease": дать свою. "oath": присягнуть служить с оружием, "retain": попросить о такой присяге. "borrow": взять еды в долг, "lend": дать. "relief": попросить простить часть долга. amount: число порций или доля от 0 до 1.'],
  ['Manner "order" founds', '"order": рыцарский орден, label: обет его людей, other: какой знак они носят, например белая звезда на синем.'],
  ['The label names a technique', 'label: название приёма, который ты знаешь.'],
  ['The label names words', 'label: название слов для этого дара, которые ты знаешь.'],
  ['Helmets and armour you put on', 'Шлем и доспех так надевают, даже если они уже в руках.'],
];
