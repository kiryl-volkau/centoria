// The sentences about ground and stores, service, oaths, debts and rule, in the form of templates.ts.
const LAW: [string, string][] = [['that whoever strikes another pays for it', 'кто ударил другого, тот платит'], ['that whoever takes what is not theirs pays it back twice', 'кто взял чужое, возвращает вдвое'], ['that nobody carries weapons but those who are sworn to the ruler', 'оружие носят только те, кто присягнул правителю'], ['that nobody claims ground without leave from the ruler', 'без разрешения правителя никто не занимает землю'], ['that nobody has to serve for a debt', 'никто не обязан служить за долг'],
  ['that blows are a matter between those who strike them', 'драка касается только тех, кто дерётся'], ['that theft is a matter between those it concerns', 'кража касается только тех, между кем она была'], ['that everybody may carry weapons', 'оружие может носить каждый'], ['that everybody may claim ground nobody holds', 'ничью землю может занять каждый'], ['that a debt may be worked off in service', 'долг можно отработать службой'], ['that nothing is due to the ruler any more', 'правителю больше ничего не платят'], ['that {n} parts in a hundred of every harvest are due to the ruler', 'правителю идёт {n} из ста частей каждого урожая']];
const OF: [string, string][] = [['the oath', 'присяга'], ['the service', 'служба в доме'], ['the lease', 'земля за долю'], ['the debt', 'долг']];
const PART: [string, string][] = [['a tenth', 'десятая часть'], ['a sixth', 'шестая часть'], ['a fifth', 'пятая часть'], ['a quarter', 'четверть'], ['a third', 'треть'], ['half', 'половина'], ['more than half', 'больше половины']];
const WHY: [string, string][] = [['fenced off the ground they had sown', 'занятая земля, которую засеял другой'], ['reaped on their ground without leave', 'урожай с чужой земли без разрешения'], ['had nothing for them at their table', 'пустой стол для того, кто служит'], ['ran away from what they had promised them', 'бегство от обещанного'], ['broke their word to them', 'нарушенное слово'], ['kept back what is due to them', 'неотданная доля'], ['took their ground for a debt', 'земля, взятая за долг'], ['had food fetched from their house for a debt', 'еда, взятая из дома за долг'], ['inherited everything, and they nothing', 'наследство, которое досталось одному'], ['got the seat that they wanted', 'власть, которой хотел другой'], ['refused their rule before everybody', 'отказ признать власть'], ['asks for too much of every harvest', 'слишком большая доля от урожая'], ['laid a burden on everybody', 'новая тягота для всех'], ['made them pay for breaking a law', 'плата за нарушенный закон'], ['made everybody pay who had stood up', 'расплата за восстание'], ['drove them from the seat', 'отнятая власть'], ['took their walls and hall', 'отнятые стены и зал'], ['kept for themselves what they had helped to build', 'общая постройка, которую один взял себе'], ['spoke against them behind their back', 'речи против правителя за его спиной']];
/** What somebody leaves, in every combination that can come up: ground, houses, great works, food. */
const LEFT = (() => { const kinds: [string, string, string, string][] = [['a piece of ground', 'участок земли', '{} pieces of ground', 'участков земли: {}'], ['a house', 'дом', '{} houses', 'домов: {}'], ['a great work', 'большая постройка', '{} great works', 'больших построек: {}'], ['', '', '{} portions of food', 'порций еды: {}']]; let all: [string[], string[], number][] = [[[], [], 0]]; for (const [one, eins, many, viele] of kinds) all = all.flatMap(([en, ru, n]) => [[en, ru, n] as [string[], string[], number], ...(one ? [[[...en, one], [...ru, eins], n] as [string[], string[], number]] : []), ...(n < 3 ? [[[...en, many.replace('{}', `{${'nmk'[n]}}`)], [...ru, viele.replace('{}', `{${'nmk'[n]}}`)], n + 1] as [string[], string[], number]] : [])]); return all.filter(([en]) => en.length).map(([en, ru]) => [en.join(', '), ru.join(', ')] as const); })();
export const RANKS = [
  ...LAW.flatMap(([en, ru]) => [[`{p} decreed ${en}`, `Указ, который {p~объявил} {p}: ${ru}`], [`{p} says ${en}.`, `{p} объявляет: ${ru}.`]]),
  ...OF.flatMap(([en, ru]) => [[`{p} released {q} from ${en}`, `{p} {p~отпустил} {q.a}. Больше не держит: ${ru}`], [`{p} left ${en} with {q}`, `{p} {p~ушёл} от {q.g}. Кончилось: ${ru}`], [`{p} broke ${en} to {q}`, `{p} {p~нарушил} слово перед {q.i}. Что это было: ${ru}`], [`{p} ran away from ${en} with {q}`, `{p} {p~сбежал} от {q.g}. От чего: ${ru}`], [`{p} forgave {q} ${en}`, `{p} {p~простил} {q.d}: ${ru}`], [`${en[0]!.toUpperCase()}${en.slice(1)} between {p} and {q} no longer holds`, `Между {p.i} и {q.i} больше нет уговора: ${ru}`]]),
  ...PART.flatMap(([en, ru]) => [[`{p} works the ground of {q}, who gets ${en} of the crop`, `{p} работает на земле {q.g}. Владельцу идёт ${ru} урожая`]]),
  ...WHY.flatMap(([en, ru]) => { const you = en.replace(/\bthem\b/g, 'you').replace(/\btheir\b/g, 'your').replace(/\bthey\b/g, 'you'); return [...new Set([en, you, en.replace(/\bthem\b/g, 'you')])].map((x) => [x, ru]); }),
  ...LEFT.flatMap(([en, ru]) => [[`{p} inherited ${en} from {q}`, `{p~получил} наследство от {q.g}: ${ru}`], [`What {p} left is mine now: ${en}.`, `Наследство от {p.g}: ${ru}.`]]),
].map(([en, ru]) => en + ' | ' + ru).join('\n') + `
{p} claimed a piece of ground as their own | {p~объявил} участок земли своим
{p} claimed {t} as their own | {p~объявил} своим: {t}
{p} says before everybody that {t} is theirs from now on. | {p} объявляет при всех своим: {t}.
{p} wanted {t} for themselves, and those who had built it would not have it | {p~захотел} взять себе {t.a}, но те, кто строил, не согласились
{p} wants {t} for themselves, and those who built it will not have it. | {p} хочет взять себе {t.a}, но те, кто строил, не согласны.
{p} took {t} from {q}, and nobody was there to keep it | {p~забрал} {t.a} у {q.g}: охранять было некому
{p} takes {t} from {q}. | {p} забирает {t.a} у {q.g}.
{p} opened {t} to everybody | {p~открыл} {t.a} для всех
{p} says before everybody that {t} belongs to all from now on. | {p} объявляет при всех, что {t} теперь принадлежит всем.
{p} holds {t} now. You gave an hour of work to it. | {p} теперь держит {t.a}. Ваш труд там: один час.
{p} holds {t} now. You gave {n} hours of work to it. | {p} теперь держит {t.a}. Ваш труд там, часов: {n}.
You hold {t} here. | Вы держите здесь {t.a}.
{p} holds {t} here. | {p} держит здесь {t.a}.
{t} here belongs to nobody, and everybody may use it. | {t}: никому не принадлежит, пользоваться может каждый.
You gave an hour of work to it. | Ваш труд там: один час.
You gave {n} hours of work to it. | Ваш труд там, часов: {n}.
{p} is here and holds it. | {p} здесь и не отдаёт.
{p} is here and keeps it for {q}. | {p} здесь и охраняет для {q.g}.
{p} is here and will not have it. | {p} здесь и не согласен.
{t} here belongs to nobody. Whoever says that it is theirs and is respected holds it from then on. | {t}: никому не принадлежит. Кто объявит постройку своей и пользуется уважением, тот её и держит.
Your home is elsewhere. Nobody here would have it. | Ваш дом не здесь. Никто здесь этого не признает.
There is no great work here. | Здесь нет большой постройки.
Those who built it will not have it. | Те, кто строил, не согласны.
It belongs to nobody, and everybody may use it. | Постройка ничья, пользоваться может каждый.
It belongs to everybody now. | Теперь постройка принадлежит всем.
{p} marks out a piece of ground and calls it their own. | {p} размечает участок и называет его своим.
{p} marks out {t} and calls it their own. | {p} называет своим: {t}.
{p} gave {q} a piece of ground to hold | {p~отдал} {q.d} во владение участок земли
{p} gave {q} {t} to hold | {p~отдал} {q.d} во владение: {t}
{p} gives {q} a piece of ground to hold. | {p} отдаёт {q.d} во владение участок земли.
Ground that {p} held lay bare for so long that it is common again | Участок, которым {p~владел} {p}, долго пустовал и снова стал общим
{p} brought in {n} portions from ground that {q} holds, without leave | {p~убрал} без разрешения урожай с чужой земли, порций: {n}. Чья земля: {q}
{p} took a piece of ground from {q} for a debt | {p~забрал} у {q.g} участок земли за долг
{p} had {n} portions fetched from the house of {q} for a debt | {p~взыскал} долг с {q.g}, порций: {n}
{p} measured out {n} portions for {q} | {p~отмерил} {q.d} порций: {n}
{p} keeps back the share that is due to {q} | {p} больше не отдаёт долю, которая причитается {q.d}
{p} let {q} off a part of what was asked of them | {p~простил} {q.d} часть того, что было положено отдавать
{p} gave {q} {n} portions of food | {p~дал} {q.d} порций еды: {n}
{p} fed {n} people at a feast | {p~накормил} гостей на пиру: {n}
{p} feeds everybody who comes. | {p} кормит каждого, кто придёт.
{p} took over what {q} had sworn to {r} | {p~принял} на себя присягу, которую {q~дал} {q}. Кому: {r}
{p} swore to stand by {q} with arms | {p~присягнул} {q.d} служить с оружием
{p} entered the service of {q} | {p~поступил} на службу в дом. Чей дом: {q}
{p} entered the service of {q} to work off a debt | {p~поступил} на службу, чтобы отработать долг. Чей дом: {q}
{p} pays {q} for living in their house | {p} платит {q.d} за жильё
{p} owes {q} {n} portions of food | За {p.i} долг перед {q.i}, порций еды: {n}
{p} swears to stand by {q}. | {p} присягает {q.d}.
{p} enters the service of {q}. | {p} поступает на службу. Чей дом: {q}.
{p} will work the ground of {q}. | {p} будет работать на земле {q.g}.
{p} left the debt to {q} | {p~бросил} долг перед {q.i}
{p} ran away from the debt to {q} | {p~сбежал} от долга перед {q.i}
{p} broke their word to {q} | {p~нарушил} слово перед {q.i}
{p} paid {q} everything they owed | {p~выплатил} {q.d} весь долг
{p} forgave {q} a debt of {n} portions | {p~простил} {q.d} долг, порций: {n}
{p} took what {q} had, for a debt | {p~забрал} за долг то, что было у {q.g}
{p} wanted to rule over {l}, and too few would have it | {p~захотел} править, но согласились немногие. Место: {l}
{p} rules over {l} from now on | {p~стал} править. Место: {l}
{p} rules over {l} from now on, acknowledged by {n} of {m} | {p~стал} править. Место: {l}. Признали {n} из {m}
{p} says before everybody that they rule here from now on. | {p} при всех объявляет, что теперь правит здесь.
{p} acknowledged the rule of {q} | {p~признал} власть. Чью: {q}
{p} refused to be ruled by {q} | {p~отказался} признать власть. Чью: {q}
{p} crowned {q} king of {l} | {p~возложил} корону на {q.a}. Новый король, место: {l}
{p} crowned {q} queen of {l} | {p~возложил} корону на {q.a}. Новая королева, место: {l}
{p} put on the crown and is king of {l} | {p~надел} корону. Теперь это король, место: {l}
{p} put on the crown and is queen of {l} | {p~надел} корону. Теперь это королева, место: {l}
{p} crowned {q} mother of the hall of {l} | {p~возложил} корону на {q.a}. Новый титул: мать зала, место: {l}
{p} crowned {q} father of the hall of {l} | {p~возложил} корону на {q.a}. Новый титул: отец зала, место: {l}
{p} crowned {q} lady of the wood of {l} | {p~возложил} корону на {q.a}. Новый титул: владычица леса, место: {l}
{p} crowned {q} lord of the wood of {l} | {p~возложил} корону на {q.a}. Новый титул: владыка леса, место: {l}
{p} crowned {q} first at the fire of {l} | {p~возложил} корону на {q.a}. Новый титул: первое место у огня, место: {l}
{p} is crowned king. | Коронация: {p}, новый король.
{p} is crowned queen. | Коронация: {p}, новая королева.
Nobody rules over {l} since {p} died | После смерти {p.g} никто не правит. Место: {l}
{p} came to rule over {l} after {q} | {p~получил} власть после {q.g}. Место: {l}
{p} rules here now, after {q}. | {p} теперь правит здесь после {q.g}.
{p} rules for {q}, who is still a child | {p} правит за {q.a}: наследник ещё ребёнок
{p} is grown and rules over {l} from now on | {p~вырос} и теперь правит. Место: {l}
{p} gave up the rule over {l} | {p~отказался} от власти. Место: {l}
{p} gave up the rule over {l} to {q} | {p~передал} власть {q.d}. Место: {l}
{p} no longer rules here. | {p} больше не правит здесь.
Nobody has ruled over {l} for so long that the rule is over | Так давно никто не правит, что власти больше нет. Место: {l}
{p} let {q} off, who had broken the law | {p~помиловал} {q.a} за нарушенный закон
{p} said that {q} owes {r} {n} portions for breaking the law | {p~решил}: {q} в долгу перед {r.i} за нарушенный закон, порций: {n}
{p} said that {q} owes them {n} portions for breaking the law | {p~решил}: {q} в долгу за нарушенный закон, порций: {n}
{p} had {q} pay {n} portions for breaking the law | {p~взыскал} с {q.g} за нарушенный закон, порций: {n}
{p} had {q} pay {n} portions to {r} for breaking the law | {p~взыскал} с {q.g} за нарушенный закон, порций: {n}. Кому: {r}
{p} told {q} that {r} speaks against them | {p~донёс} {q.d}, что {r} говорит против власти
{n} people led by {p} stood up against {q}, and {m} stood by the ruler | Восстание против {q.g}. Кто повёл: {p}. Против власти {n}, за неё {m}
{p} and many others stand up against {q}. | {p} и многие другие встают против {q.g}.
The rule of {p} over {l} was ended, and nobody was set in their place | Власть {p.g} отменили и никого не поставили взамен. Место: {l}
{p} was driven from the seat, and {q} took it | {p~потерял} власть, теперь правит {q}
{p} gave way, asks for half as much from now on, and lets everybody claim ground and carry arms | {p~уступил}: доля вдвое меньше, землю и оружие снова разрешено иметь каждому
{p} stayed, and made those who had stood up pay for it | {p~удержался} у власти, и восставшие за это заплатили
{p} stayed, and let those who had stood up go home | {p~удержался} у власти и {p~отпустил} восставших по домам
{p} still rules here. | {p} по-прежнему правит здесь.
a piece of ground | участок земли
marking out a piece of ground | размечает участок земли
feeding everybody who comes | кормит гостей
bringing food to somebody | несёт кому-то еду
asking somebody for something | просит о чём-то
asking for work | ищет работу
looking for somebody to work for them | ищет работников
asking for food | просит еды
carrying food to somebody it is owed to | несёт долг
at work in the house they serve | хлопочет по дому, где служит
sweeping the floor of the house they serve | метёт пол в доме, где служит
cooking for the house they serve | готовит в доме, где служит
washing for the house they serve | стирает в доме, где служит
fetching and pouring for the house they serve | подаёт на стол в доме, где служит
asking somebody to stand by them | зовёт кого-то на службу с оружием
pleading with somebody | просит о послаблении
speaking before everybody | говорит перед всеми
standing before everybody to be crowned | ждёт коронации
standing before everybody with the crown | стоит в короне перед всеми
hearing whoever comes | принимает просителей
talking quietly about the ruler | шепчется о правителе
standing up to the ruler | встаёт против правителя
bowing to somebody | кланяется
{n} people from over the sea live on {l}, under {p}, who is their queen | Люди из-за моря. Место: {l}, их {n}. Ими правит королева {p}
to leave nobody behind in the water | никого не оставлять в воде
I struck a man down over a word, and he did not get up. My father never spoke of the crown to me again. | Из-за одного слова я сбил человека с ног, и он не встал. Отец больше никогда не говорил со мной о короне.
I knelt before my sister and swore to stand by her. | Я встал на колени перед сестрой и поклялся служить ей.
I pulled out the stumps with two others and a rope. What I cleared was to be mine, said {p}, and it is. | Мы втроём верёвкой выдирали пни. {p} {p~сказал}, что расчищенная земля будет моей. Так и есть.
I pulled {p} out of the water when the ferry turned over. He gave me ground and a sword for it. | Когда паром перевернулся, мне удалось вытащить {p.a} из воды. За это мне достались земля и меч.
We came over the sea in five boats, and three arrived. My father carried the crown in a bucket under a cloth. | Мы плыли через море на пяти лодках, дошли три. Отец вёз корону в ведре, под тряпкой.
My father {p} died, and {q} put the crown on my head and not on the head of my brother. | Умер мой отец {p}. Корону {q} {q~возложил} на голову мне, а не моему брату.
I swore to stand by {p}, and she gave me the house by the shore. | Мной дана присяга служить {p.d}, и она дала мне дом у берега.
I read the roll aloud on the day {p} was crowned, and only one man did not answer: {q}. | В день, когда короновали {p.a}, список имён вслух читали моим голосом. Не отозвался только один: {q}.
My father lost our ground for a debt of thirty portions, and we carried the table out ourselves. | Отец потерял нашу землю за долг в тридцать порций, и стол мы выносили сами.`;
