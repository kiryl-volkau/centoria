// The sentences about quarrels between neighbours and about the ways of a village, in the form of templates.ts.
// What a quarrel is about stands in many of them, so those lines are put together here.

/** What somebody holds against another: as it is told of others, as it is told to whoever was wronged, and in Russian. */
const OVER: [others: string, you: string, ru: string][] = [
  ['insulted them before others', 'insulted you before others', 'обидные слова при людях'],
  ['insulted them', 'insulted you', 'обидные слова'],
  ['took {t} of theirs', 'took {t} of yours', 'без спроса взято чужое, {t}'],
  ['brought in the crop they had sown', 'brought in the crop you had sown', 'чужие руки убрали посеянный урожай'],
  ['struck them', 'struck you', 'удар'],
  ['shot at them', 'shot at you', 'выстрел'],
  ['hurt {r}', 'hurt {r}', 'рана, пострадавшая сторона: {r}'],
  ['killed {r}', 'killed {r}', 'смерть {r.g}'],
  ['moved in with {r}, whom they had asked', 'moved in with {r}, whom you had asked', 'общий дом с {r.i} вопреки прежнему предложению'],
  ['left them', 'left you', 'уход из общего дома'],
  ['never settled the quarrel with {r}', 'never settled the quarrel with {r}', 'давняя ссора с {r.i}'],
  ['had words with them', 'had words with you', 'прежняя ссора'],
  ['beat them in the ring', 'beat you in the ring', 'поражение в круге'],
  ['fenced off the ground they had sown', 'fenced off the ground you had sown', 'засеянная земля огорожена чужими'],
  ['reaped on their ground without leave', 'reaped on your ground without leave', 'урожай с чужой земли без спроса'],
  ['ran away from what they had promised them', 'ran away from what they had promised you', 'бегство от обещанного'],
  ['broke their word to them', 'broke their word to you', 'нарушенное слово'],
];
const STAGE: [en: string, ru: string][] = [
  ['It has not been settled.', 'Это не улажено.'], ['You told them so and they would not hear of it.', 'Разговор ни к чему не привёл.'],
  ['They promised to make it good and have not yet.', 'Обещание загладить вину ещё не исполнено.'], ['They promised to make it good and did not.', 'Обещание загладить вину не сдержано.'],
];
const DEEDS: [deed: string, ru: string][] = [
  ['asked {q} for pardon', 'просьба о прощении, обращённая к {q.d}'], ['went for {q} in a quarrel', 'драка с {q.i} из-за ссоры'], ['settled a quarrel in the ring', 'ссора, решённая в круге'],
  ['did grave harm to a neighbour', 'тяжёлый вред соседу'], ['made good what they owed', 'заглаженная вина'],
];
const TURNS: [en: string, ru: string][] = [
  ['fewer people hold that a wrong has to be answered', 'всё меньше людей считают, что на обиду надо отвечать'], ['more people hold that a wrong has to be answered', 'всё больше людей считают, что на обиду надо отвечать'],
  ['people are less ready to let a wrong be made good', 'люди реже дают загладить вину'], ['people are readier to let a wrong be made good', 'люди охотнее дают загладить вину'],
  ['people settle their quarrels among themselves more than before', 'люди чаще решают ссоры между собой'], ['quarrels are brought before somebody who judges more than before', 'со ссорами чаще идут к тому, кто рассудит'],
  ['prayer counts for less', 'молитва значит меньше'], ['prayer counts for more', 'молитва значит больше'],
  ['weapons and the skill to use them count for less', 'оружие и умение им владеть ценят меньше'], ['weapons and the skill to use them count for more', 'оружие и умение им владеть ценят больше'],
  ['books count for less', 'книги значат меньше'], ['books count for more', 'книги значат больше'],
  ['people look more to themselves', 'каждый больше думает о себе'], ['people look out for one another more', 'люди больше заботятся друг о друге'],
  ['strangers are met with more reserve', 'чужих встречают холоднее'], ['strangers are met more warmly', 'чужих встречают теплее'],
  ['people live more off the land', 'люди больше живут землёй'], ['people live more off the water', 'люди больше живут морем'],
];

export const QUARRELS = [
  ...OVER.flatMap(([o, y, ru]) => [
    [o, ru], [`They ${y}`, ru], [`You stand before {p}. They ${y}.`, `Перед {Y.i} {p}. Повод для разговора: ${ru}.`],
    [`{p} confronts you because you ${o}.`, `{p} требует от {Y.g} ответа: ${ru}.`],
    ...STAGE.map(([e, r]) => [`{p} ${y}. ${e}`, `Обида на {p.a}: ${ru}. ${r}`]), [`You owe {p} amends, because you ${o}.`, `За {Y.i} долг перед {p.i}: ${ru}.`],
  ]),
  ...DEEDS.flatMap(([deed, ru]) => [
    [`People gave {p} their respect, who ${deed}`, `Люди отнеслись к {p.d} с уважением. Причина: ${ru}`], [`People turned away from {p}, who ${deed}`, `Люди отвернулись от {p.g}. Причина: ${ru}`],
    [`People gave me their respect because I ${deed}.`, `Люди отнеслись ко мне с уважением. Причина: ${ru}.`], [`People turned away from me because I ${deed}.`, `Люди отвернулись от меня. Причина: ${ru}.`],
    [`people respect you because you ${deed}`, `уважение людей, причина: ${ru}`], [`people turned away from you because you ${deed}`, `люди отвернулись, причина: ${ru}`],
  ]),
  ...TURNS.flatMap(([en, ru]) => [
    [`In {l} ${en}. It came little by little, with nothing that stands out`, `{l}: ${ru}. Это пришло понемногу, без одной заметной причины`],
    [`In {l} ${en}. What did most to bring it about: {L}`, `{l}: ${ru}. Больше всего повлияло: {L}`],
    [`In {l} ${en}. What did most to bring it about: {L}, and {L1}`, `{l}: ${ru}. Больше всего повлияло: {L}; {L1}`],
  ]),
].map(([en, ru]) => en + ' | ' + ru).join('\n') + `
{p} spoke to {q} in a way that hurt, over a small thing | {p~задел} {q.a} обидным словом из-за пустяка
{p} spoke to {q} in a way that hurt, over the ale | {p~задел} {q.a} обидным словом за элем
{p} spoke to {q} in a way that hurt, worn out | {p~задел} {q.a} обидным словом от усталости
{p} spoke to {q} in a way that hurt, hungry and short of temper | {p~задел} {q.a} обидным словом на голодный желудок
{p} spoke to {q} in a way that hurt, out of old dislike | {p~задел} {q.a} обидным словом по старой неприязни
{p} spoke to {q} in a way that hurt, with too much on their mind | {p~задел} {q.a} обидным словом, когда забот было слишком много
{p} speaks to you in a way that hurts. | {p} говорит {Y.d} обидные слова.
{p} speaks sharply to {q}. | {p} резко говорит с {q.i}.
{p} took {t} that belonged to {q} | {p~взял} без спроса {t.a}, чужое добро. Чьё оно: {q}
{p} took {t} that belonged to {q}, and {r} told them | {p~взял} без спроса {t.a}, чужое добро. Чьё оно: {q}. Об этом {r~рассказал} {r}
{p} took {t} of mine. | {p~взял} без спроса моё: {t}.
{p} took {t} of mine. {q} saw it and told me. | {p~взял} без спроса моё: {t}. {q} всё {q~видел} и {q~рассказал} мне.
{p} brought in a crop that {q} had sown, and {r} minded | {p~убрал} урожай, который {q~посеял} {q}, и это вызвало обиду
{p} brought in what I had sown. | {p~убрал} то, что было посеяно мной.
{p} took over the quarrel of {q} with {r} | {p~принял} на себя ссору {q.g} с {r.i}
{p} died and the quarrel with {q} was never settled. | {p~умер}, а ссора с {q.i} так и не была улажена.
{p} had promised {q} to make it good and did not | {p~обещал} {q.d} загладить вину и не {p~сделал} этого
{p} had promised {q} before a judge to make it good and did not | {p~обещал} {q.d} перед судьёй загладить вину и не {p~сделал} этого
They promised to make it good and did not | несдержанное обещание
{p} let the quarrel with {q} rest | {p~оставил} ссору с {q.i} в прошлом
{p} had words with {q}, who {L} | {p~высказал} {q.d} обиду: {L}
{p} promised {q} to make it good | {p~обещал} {q.d} загладить вину
I promised {p} to make it good. | {M} {M~обещал} {p.d} загладить вину.
{p} would not hear of it | {p} и слышать об этом не {p~захотел}
{p} asked {q} for pardon, and got it | {p~попросил} прощения у {q.g} и {p~получил} его
{p} asked {q} for pardon, and got it, with {r} standing by | {p~попросил} прощения у {q.g} и {p~получил} его, рядом {r~стоял} {r}
{p} asked {q} for pardon | {p~попросил} прощения у {q.g}
{p} went for {q} with bare hands | {p~полез} на {q.a} с кулаками
{p} went for {q} with {t} | {p~напал} на {q.a}, в руках {t}
{p} went for {q} in a quarrel | {p~полез} в драку с {q.i} из-за ссоры
{p} and {q} agreed to settle it in {l} | {p} и {q} договорились решить дело боем. Место: {l}
{p} and {q} settled their quarrel in {l} with bare hands. {r} had the better of it | {p} и {q} решили ссору в бою на кулаках. Место: {l}. Верх {r~взял} {r}
{p} settled a quarrel in the ring | {p~решил} ссору в круге
you had the better of {p} in the ring | победа над {p.i} в круге
{p} had the better of you in the ring | поражение в круге, а верх {p~взял} {p}
{p} and {q} let it be over after that | {p} и {q} на этом помирились
You had a quarrel and settled it | улаженная ссора
The quarrel with {p} is settled. | Ссора с {p.i} улажена.
{p} promised to make it good to {q}, after {r} had spoken to them | После разговора с {r.i} {p} {p~обещал} загладить вину перед {q.i}
After {q} spoke to me I promised to make it good to {p}. | После разговора с {q.i} {M} {M~обещал} загладить вину перед {p.i}.
{p} brought {q} {t}, and with that it was made good | {p~принёс} {q.d} {t.a}, и вина была заглажена
{p} came to {q} with empty hands and offered to work it off, and with that it was made good | {p~предложил} {q.d} отработать долг, и вина была заглажена
{p} brought {q} {t}. Nobody called it even, but it was heard | {p~принёс} {q.d} {t.a}. Расплатой это никто не назвал, но это услышали
{p} came to {q} with empty hands and offered to work it off. Nobody called it even, but it was heard | {p~предложил} {q.d} отработать долг. Расплатой это никто не назвал, но это услышали
{p} made good what they owed | {p~загладил} свою вину
They came to answer for what they did | приход с повинной
{p} came to answer for the death. I have not forgotten it. | {p~явился} ответить за смерть. {M} этого не {M~забыл}.
{p} asked {q} to judge between them and {r}, who {L} | {p~попросил} {q.a} рассудить спор с {r.i}: {L}
{p} asked the {o} {q} to judge between them and {r}, who {L} | {p~попросил} рассудить спор с {r.i}: {L}. Кто судит: {o} {q}
{p} asks you to judge between them and {q}, who {L}. | {p} просит {Y.a} рассудить спор с {q.i}: {L}.
{p} heard {q} against {r} and found that nothing was owed | {p~выслушал} жалобу {q.g} на {r.a} и {p~решил}, что долга нет
the {o} {p} heard {q} against {r} and found that nothing was owed | {o} {p} {p~выслушал} жалобу {q.g} на {r.a} и {p~решил}, что долга нет
{p} judged that {q} owes {r} amends | {p~рассудил}: {q} в долгу перед {r.i}
the {o} {p} judged that {q} owes {r} amends | {o} {p} {p~рассудил}: {q} в долгу перед {r.i}
{p} judged that {q} has blood on their hands, shall go without weapons for two years and owes {r} amends | {p~рассудил}: на руках {q.g} кровь. Два года без оружия и долг перед {r.i}
the {o} {p} judged that {q} has blood on their hands, shall go without weapons for two years and owes {r} amends | {o} {p} {p~рассудил}: на руках {q.g} кровь. Два года без оружия и долг перед {r.i}
{p} judged that {q} did grave harm, shall go without weapons for two years and owes {r} amends | {p~рассудил}: вред, который {q~причинил} {q}, тяжёлый. Два года без оружия и долг перед {r.i}
the {o} {p} judged that {q} did grave harm, shall go without weapons for two years and owes {r} amends | {o} {p} {p~рассудил}: вред, который {q~причинил} {q}, тяжёлый. Два года без оружия и долг перед {r.i}
{p} judged that {q} owes me nothing. | {p~рассудил}: {q} ничего мне не {q:должен|должна|должны}.
{p} judged that I owe {q} nothing. | {p~рассудил}: за мной нет долга перед {q.i}.
{p} judged that {q} owes me amends. | {p~рассудил}: {q} в долгу передо мной.
{p} judged that I owe {q} amends. | {p~рассудил}: за мной долг перед {q.i}.
{p} judged against {q} | {p~рассудил} не в пользу {q.g}
{p} judges the quarrel between {q} and {r}. | {p} судит ссору между {q.i} и {r.i}.
a judgement of {p} | суд, который {p~вершил} {p}
They judged against you | приговор не в вашу пользу
They judged fairly | справедливый приговор
The guard {p} came to {q} and took {t} for {r} | Страж {p} {p~забрал} у {q.g} {t.a} для {r.g}
The guard {p} came to {q} and took nothing, for there was nothing to take for {r} | Страж {p} {p~побывал} у {q.g} ради {r.g}, но взять было нечего
{p} has come to take what you owe {q}. | {p~явился} забрать то, что {q.d} причитается от {Y.g}.
{p} takes from {q} what they owe {r}. | {p} забирает у {q.g} то, что причитается {r.d}.
They took from you what a judge said you owed | взысканный по суду долг
With that the matter between {p} and {q} was closed | На этом дело между {p.i} и {q.i} закрыто
{p} brewed a jar of ale | {p~сварил} кувшин эля
The ale has gone to your head. | Эль ударил в голову.
{p} grew up {L}, which is what those around them praised, and is no longer {L1} | Детство кончилось, и люди вокруг оставили след, {p}. Что хвалили и что осталось: {L}. Что ушло: {L1}
When I was a child people here praised me most when I was {L}. | В детстве меня здесь больше всего хвалили за одно: {L}.
the daily prayers | ежедневные молитвы
practice with weapons | упражнения с оружием
the school | школа
work in the gardens | работа на грядках
keeping animals | уход за животными
what is told, "{x}" | то, что рассказывают: «{x}»
{p}, whose home is elsewhere, taught {q} | {p}, чей дом далеко, {p~научил} {q.a}
{p}, whose home is elsewhere, gave {q} something | {p}, чей дом далеко, {p~подарил} кое-что {q.d}
{p}, whose home is elsewhere, was good to {q} | {p}, чей дом далеко, {p~сделал} добро {q.d}
{p} taught {q}: "{x}" | {q~усвоил} {q}, чему учит {p}: «{x}»
{p} and {q} fight out a quarrel in the ring. {r} has the better of it. | {p} и {q} решают ссору боем в круге. Верх берёт {r}.
You hear raised voices. | Слышны громкие голоса.
{p} and {q} are quarrelling. | {p} и {q} ссорятся.
having it out | выясняет отношения
having words with somebody | выясняет отношения
asking for a judgement | просит рассудить
bringing a quarrel before a judge | идёт со ссорой к судье
carrying out a judgement | исполняет приговор
helping themselves | берёт без спроса
making amends | заглаживает вину
brewing | варит эль
brewing ale | варит эль
drinking together | пьёт в компании
sitting over the ale | сидит за элем
speaking sharply | говорит резко
asking for pardon | просит прощения
standing before somebody | стоит перед кем-то`;
