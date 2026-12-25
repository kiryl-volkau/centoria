import type { StructureKind, ThingModel } from '../../../shared/scene.ts';
import type { Deed } from '../../../shared/visitor.ts';
import { plain, tell, type Pair } from './words.ts';

// Everything a pair of hands can do, in the words of whoever does it, and the names of what it is done with.

export type Field = Deed['fields'][number];
export type Group = 'person' | 'thing' | 'make' | 'body' | 'further';
export const GROUPS: readonly Group[] = ['person', 'make', 'thing', 'body', 'further'];
/** Where a second thing or person comes from: people in sight, things at hand, things in the hands, anything, buildings, open offers. */
export type Source = 'person' | 'thing' | 'held' | 'any' | 'place' | 'offer';
interface Ask { label: Pair; from?: Source; /** The deed makes no sense without it. */ need?: boolean; least?: number; most?: number; step?: number; start?: number }
interface Shape { name: Pair; group: Group; ask: Partial<Record<Field, Ask>> }

const pick = (from: Source, en: string, ru: string, need = true): Ask => ({ label: [en, ru], from, ...(need ? { need } : {}) });
const words = (en: string, ru: string, need = true): Ask => ({ label: [en, ru], ...(need ? { need } : {}) });
const much = (en: string, ru: string, least: number, most: number, step: number, start?: number): Ask => ({ label: [en, ru], least, most, step, ...(start !== undefined ? { start } : {}) });
const minutes = (start?: number, most = 480): Ask => much('Minutes', 'Минут', 1, most, 1, start);
const way = (en = 'Which way', ru = 'Куда'): Ask => ({ label: [en, ru] });
const how = (en = 'How', ru = 'Как'): Ask => ({ label: [en, ru] });
const effort = much('Effort, 0 to 1', 'Усилие, от 0 до 1', 0, 1, 0.1);
const whom = pick('person', 'Whom', 'Кого'), toWhom = pick('person', 'To whom', 'Кому'), what = pick('thing', 'What', 'Что');

const DEEDS: Record<string, Shape> = {
  say: { name: ['Talk', 'Поговорить'], group: 'person', ask: { target: pick('person', 'To whom', 'С кем', false), text: words('What to say', 'Что сказать'), manner: how() } },
  give: { name: ['Give', 'Дать'], group: 'person', ask: { target: pick('held', 'What from your hands', 'Что из рук'), other: toWhom } },
  propose: { name: ['Offer or trade', 'Предложить'], group: 'person', ask: { target: toWhom, manner: how('What you offer', 'Что предложить'), text: words('In your own words', 'Своими словами', false) } },
  answer: { name: ['Answer an offer', 'Ответить на предложение'], group: 'person', ask: { target: pick('offer', 'Which offer', 'Какое предложение'), manner: how('Your answer', 'Ваш ответ'), text: words('A word to it', 'Пара слов', false) } },
  show_how: { name: ['Teach', 'Научить'], group: 'person', ask: { target: whom, label: words('What you know well', 'Чему: то, что хорошо умеете', false), minutes: minutes(20, 120) } },
  embrace: { name: ['Embrace', 'Обнять'], group: 'person', ask: { target: whom } },
  support: { name: ['Help', 'Помочь'], group: 'person', ask: { target: pick('person', 'Whom', 'Кому'), other: pick('thing', 'With cloth or herbs', 'Чем: повязкой или травами', false), minutes: minutes() } },
  play: { name: ['Play', 'Играть'], group: 'person', ask: { target: pick('person', 'With whom', 'С кем', false), other: pick('thing', 'With what', 'Чем', false), manner: how('What to play', 'Во что') } },
  follow: { name: ['Walk along', 'Идти следом'], group: 'person', ask: { target: pick('person', 'With whom', 'За кем'), minutes: minutes(10) } },
  feed: { name: ['Feed', 'Покормить'], group: 'person', ask: { target: whom, other: pick('thing', 'With what', 'Чем', false), amount: much('Portions', 'Порций', 1, 10, 1) } },
  gesture: { name: ['Make a sign', 'Показать знаком'], group: 'person', ask: { text: words('Which sign: wave, nod, point', 'Какой знак: помахать, кивнуть, указать'), target: pick('person', 'To whom', 'Кому', false) } },
  hold: { name: ['Hold', 'Удержать'], group: 'person', ask: { target: pick('any', 'Whom or what', 'Кого или что') } },
  carry: { name: ['Carry in your arms', 'Взять на руки'], group: 'person', ask: { target: whom } },
  release: { name: ['Let go', 'Отпустить'], group: 'person', ask: { target: pick('thing', 'Set down on', 'Куда посадить или положить', false) } },
  guard: { name: ['Guard', 'Защищать'], group: 'person', ask: { target: pick('any', 'Whom, or from whom', 'Кого или от кого', false), minutes: minutes(5, 60) } },
  strike: { name: ['Strike', 'Ударить'], group: 'person', ask: { target: pick('any', 'Whom or what', 'Кого или что'), other: pick('held', 'With what', 'Чем', false), manner: how('How hard', 'Насколько сильно'), label: words('Which technique, if any', 'Каким приёмом, если знаете', false) } },
  devise: { name: ['Work out a technique', 'Придумать приём или слова для дара'], group: 'further', ask: { manner: how('With arms, or words for a gift', 'С оружием или для дара'), text: words('What it is called', 'Название'), label: words('Its movements in order (high cut, low cut, side cut, rising cut, turning cut, lunge, parry, shield push, step back, feint, high guard, low guard), or for a gift thread, wall, ring, point or veil, a colon and the words', 'Движения по порядку (удар сверху, удар понизу, удар сбоку, удар снизу вверх, удар с разворота, выпад, парирование, толчок щитом, отскок, обманное движение, высокая стойка, низкая стойка), а для дара нить, стена, кольцо, точка или пелена, двоеточие и сами слова', false), other: words('Write secret to keep it to yourself', 'Напишите «тайна», чтобы никому не показывать', false), minutes: minutes(5, 120) } },
  shoot: { name: ['Shoot', 'Выстрелить'], group: 'person', ask: { target: pick('any', 'At whom or what', 'В кого или во что'), manner: how('How', 'Как') } },

  build: { name: ['Build', 'Построить'], group: 'make', ask: { manner: how('Or something small', 'Или что-то небольшое'), target: pick('any', 'By this plan, or at this building', 'По этому чертежу или на этой стройке', false), other: pick('any', 'Together with', 'Вместе с чем', false), text: words('The building in your own words, or what should change', 'Здание своими словами или что изменить', false), minutes: minutes() } },
  draw_plan: { name: ['Draw a plan', 'Начертить план'], group: 'make', ask: { target: pick('any', 'On this sheet, or a change of this plan or building', 'На этом листе или изменить этот план или здание', false), text: words('What is to stand there', 'Что должно стоять', false), manner: how('Or a large work for many hands', 'Или большая стройка для многих рук') } },
  quarry: { name: ['Cut stone or dig clay', 'Добыть камень или глину'], group: 'make', ask: { target: pick('place', 'For which building', 'Для какой стройки', false), manner: how('What', 'Что'), minutes: minutes(40) } },
  haul: { name: ['Bring it to the building', 'Отвезти на стройку'], group: 'make', ask: { target: pick('any', 'For which building', 'Для какой стройки', false) } },
  make: { name: ['Make', 'Смастерить'], group: 'make', ask: { manner: how('What', 'Что'), target: pick('person', 'For whom', 'Для кого', false), text: words('Title or colour', 'Название или цвет', false) } },
  write: { name: ['Write', 'Написать'], group: 'make', ask: { target: pick('thing', 'On what', 'На чём', false), text: words('Your words', 'Что написать'), label: words('Title', 'Заглавие', false) } },
  repair: { name: ['Mend', 'Починить'], group: 'make', ask: { target: pick('any', 'What', 'Что') } },
  plant: { name: ['Sow', 'Посадить'], group: 'make', ask: { target: pick('held', 'Which seed', 'Какие семена', false), amount: much('Handfuls', 'Горстей', 1, 20, 1) } },
  cook: { name: ['Cook', 'Готовить'], group: 'make', ask: { target: pick('thing', 'What', 'Что', false), amount: much('Portions', 'Порций', 1, 20, 1) } },
  dig: { name: ['Dig', 'Копать'], group: 'make', ask: { amount: much('Depth in metres, below zero heaps up', 'Глубина в метрах, меньше нуля значит насыпать', -1, 1, 0.1, 0.3) } },
  delve: { name: ['Dig under the ground', 'Рыть под землёй'], group: 'make', ask: { text: words('What, and which way: a cellar 4 by 3, a passage north, deeper, a prop, a door', 'Что и куда: погреб 4 на 3, ход на север, глубже, подпорка, дверь'), minutes: minutes() } },
  cut: { name: ['Cut or fell', 'Резать, рубить'], group: 'make', ask: { target: pick('any', 'What', 'Что'), manner: how(), amount: much('Metres from the edge', 'Метров от края', 0.05, 10, 0.05) } },
  shape: { name: ['Shape', 'Придать форму'], group: 'make', ask: { target: what, manner: how('Which form', 'Какую'), amount: much('Size in metres', 'Размер в метрах', 0.01, 3, 0.01) } },
  join: { name: ['Fasten together', 'Скрепить'], group: 'make', ask: { target: what, other: pick('thing', 'To what', 'С чем'), manner: how(), bearing: way('Turns along where you look', 'Ось туда, куда смотрю') } },
  loosen: { name: ['Undo fastenings', 'Разобрать'], group: 'make', ask: { target: what, other: pick('thing', 'Only from', 'Только от', false) } },
  lay: { name: ['Lash a raft or floor', 'Связать настил'], group: 'make', ask: { target: pick('thing', 'Which logs or planks', 'Какие брёвна или доски', false), amount: much('How many', 'Сколько штук', 2, 9, 1) } },
  gather: { name: ['Gather', 'Собирать'], group: 'make', ask: { target: pick('any', 'What', 'Что', false) } },
  harvest: { name: ['Harvest', 'Убрать урожай'], group: 'make', ask: { target: pick('any', 'What', 'Что', false) } },
  tend: { name: ['Tend the crops', 'Ухаживать за грядками'], group: 'make', ask: { target: pick('any', 'Which', 'За чем', false), minutes: minutes() } },
  fish: { name: ['Fish', 'Рыбачить'], group: 'make', ask: { minutes: minutes() } },
  clean: { name: ['Tidy up', 'Прибраться'], group: 'make', ask: { minutes: minutes() } },
  copy: { name: ['Copy a text', 'Переписать'], group: 'make', ask: { target: what } },
  bury: { name: ['Bury', 'Похоронить'], group: 'make', ask: { target: pick('person', 'Whom', 'Кого'), text: words('Words on the stone', 'Надпись', false) } },

  take: { name: ['Take', 'Взять'], group: 'thing', ask: { target: what, amount: much('How many, if not all', 'Сколько, если не всё', 1, 100, 1) } },
  put: { name: ['Put down', 'Положить'], group: 'thing', ask: { target: pick('held', 'What from your hands', 'Что из рук'), other: pick('any', 'Where, if not on the ground', 'Куда, если не на землю', false), manner: how(), bearing: way('Pointing where you look', 'Концом туда, куда смотрю') } },
  look: { name: ['Look closely', 'Рассмотреть'], group: 'thing', ask: { target: pick('any', 'Whom or what', 'Кого или что') } },
  read: { name: ['Read', 'Прочитать'], group: 'thing', ask: { target: what } },
  use: { name: ['Use', 'Применить'], group: 'thing', ask: { target: what, other: pick('any', 'On whom or what', 'К кому или к чему', false), amount: effort } },
  open: { name: ['Open', 'Открыть'], group: 'thing', ask: { target: pick('any', 'What', 'Что') } },
  close: { name: ['Close', 'Закрыть'], group: 'thing', ask: { target: pick('any', 'What', 'Что') } },
  lock: { name: ['Lock', 'Запереть'], group: 'thing', ask: { target: pick('any', 'What', 'Что') } },
  unlock: { name: ['Unlock', 'Отпереть'], group: 'thing', ask: { target: pick('any', 'What', 'Что') } },
  push: { name: ['Push', 'Толкнуть'], group: 'thing', ask: { target: pick('any', 'Whom or what', 'Кого или что', false), manner: how(), bearing: way('Where you look', 'Туда, куда смотрю') } },
  pull: { name: ['Pull', 'Потянуть'], group: 'thing', ask: { target: pick('any', 'Whom or what', 'Кого или что', false), manner: how(), bearing: way('Where you look', 'Туда, куда смотрю') } },
  pour: { name: ['Pour or fill', 'Налить или вылить'], group: 'thing', ask: { target: pick('thing', 'From or into which vessel', 'Какой сосуд', false), other: pick('any', 'Over what', 'На что', false) } },
  kindle: { name: ['Light a fire', 'Разжечь'], group: 'thing', ask: { target: what } },
  douse: { name: ['Put out', 'Потушить'], group: 'thing', ask: { target: what } },
  measure: { name: ['Measure', 'Измерить'], group: 'thing', ask: { target: what } },
  turn_handle: { name: ['Turn a crank', 'Крутить ручку'], group: 'thing', ask: { target: what, amount: effort } },
  load: { name: ['Fix on the workbench', 'Закрепить на верстаке'], group: 'thing', ask: { target: what } },
  unload: { name: ['Take off the workbench', 'Снять с верстака'], group: 'thing', ask: {} },
  connect: { name: ['Connect', 'Соединить проводом'], group: 'thing', ask: { target: what, other: pick('thing', 'With what', 'С чем'), label: words('Which posts, written as one > other', 'Какие клеммы, записать как одна > другая') } },
  disconnect: { name: ['Take the wires off', 'Снять провода'], group: 'thing', ask: { target: what } },
  install: { name: ['Put a program in', 'Загрузить программу'], group: 'thing', ask: { target: what, label: words('Which program', 'Какую программу') } },
  allow: { name: ['Let the bench work', 'Разрешить станку работать'], group: 'thing', ask: { amount: much('How many operations', 'Сколько операций', 1, 40, 1) } },

  go: { name: ['Go', 'Идти'], group: 'body', ask: { target: pick('any', 'To whom or what', 'К кому или к чему', false), bearing: way('Where you look', 'Туда, куда смотрю'), amount: much('Metres', 'Метров', 1, 100, 1, 20), manner: how() } },
  turn: { name: ['Turn', 'Повернуться'], group: 'body', ask: { target: pick('any', 'To whom or what', 'К кому или к чему', false), bearing: way('Where you look', 'Туда, куда смотрю') } },
  sit: { name: ['Sit', 'Сесть'], group: 'body', ask: { target: pick('thing', 'On what, if not the ground', 'Куда, если не на землю', false) } },
  stand: { name: ['Stand up', 'Встать'], group: 'body', ask: {} },
  lie_down: { name: ['Lie down', 'Лечь'], group: 'body', ask: { target: pick('thing', 'On what, if not the ground', 'Куда, если не на землю', false) } },
  sleep: { name: ['Sleep', 'Спать'], group: 'body', ask: { target: pick('thing', 'On what, if not the ground', 'Куда, если не на землю', false), minutes: minutes() } },
  rest: { name: ['Rest', 'Отдохнуть'], group: 'body', ask: { minutes: minutes() } },
  wait: { name: ['Wait', 'Подождать'], group: 'body', ask: { minutes: minutes() } },
  eat: { name: ['Eat', 'Поесть'], group: 'body', ask: { target: pick('thing', 'What', 'Что', false), amount: much('Portions', 'Порций', 1, 10, 1) } },
  drink: { name: ['Drink', 'Попить'], group: 'body', ask: {} },
  pray: { name: ['Pray', 'Помолиться'], group: 'body', ask: { text: words('Words, if any', 'Слова, если есть', false) } },
  sing: { name: ['Sing or play', 'Петь или играть'], group: 'body', ask: { label: words('Which tune, if you know its name', 'Какой напев, если знаете название', false), text: words('New words, if any', 'Новые слова, если есть', false), manner: how(), minutes: minutes() } },
  compose: { name: ['Make a tune', 'Сложить напев'], group: 'further', ask: { text: words('What it is called, and behind it its words, with a / before every line', 'Название, а за ним слова, перед каждой строкой /', false), manner: how('What it is for', 'Для чего'), label: words('Notes from 1 to 7, if you have them', 'Ноты от 1 до 7, если есть', false) } },

  claim: { name: ['Claim as your own', 'Объявить своим'], group: 'further', ask: { manner: how('What', 'Что') } },
  grant: { name: ['Give land, a house or the crown', 'Пожаловать землю, дом или корону'], group: 'person', ask: { target: toWhom, manner: how('What', 'Что') } },
  acknowledge: { name: ['Answer the ruler', 'Признать власть или восстать'], group: 'further', ask: { manner: how('Your answer', 'Ваш ответ') } },
  decree: { name: ['Make a law', 'Издать указ'], group: 'further', ask: { manner: how('Which law', 'Какой'), amount: much('Share of the harvest, or 1 for yes and 0 for no', 'Доля урожая, или 1: ввести, 0: отменить', 0, 1, 0.05, 1) } },
  quit: { name: ['End what binds you', 'Разорвать уговор'], group: 'further', ask: { manner: how('What', 'Что'), target: pick('person', 'With whom', 'С кем', false) } },
  found_group: { name: ['Found a society', 'Основать общество'], group: 'further', ask: { text: words('Its name', 'Название'), manner: how('Who may see it', 'Для кого'), label: words('For an order: its vow', 'Для ордена: обет', false), other: words('For an order: its sign, such as a white star on blue', 'Для ордена: знак, например белая звезда на синем', false) } },
  name: { name: ['Name a place, a thing or a person', 'Дать имя месту, вещи или человеку'], group: 'further', ask: { target: pick('any', 'What, if not this place', 'Чему, если не этому месту', false), text: words('The name', 'Имя') } },
  gift: { name: ['Use a gift of your own', 'Применить свой дар'], group: 'further', ask: { manner: how('Which gift', 'Какой'), target: pick('any', 'On whom or what', 'На кого или на что', false), bearing: way('Where you look', 'Туда, куда смотрю'), amount: much('Strength, 0 to 1', 'Сила, от 0 до 1', 0, 1, 0.1), label: words('Which words, if you know any', 'Какими словами, если знаете', false) } },
  dwell: { name: ['Make a home here', 'Поселиться'], group: 'further', ask: { target: pick('place', 'Where', 'Где', false) } },
  invite: { name: ['Invite into a society', 'Пригласить в общество'], group: 'further', ask: { target: whom, label: words('Which society', 'В какое общество', false) } },
  resign: { name: ['Leave a society', 'Уйти из общества'], group: 'further', ask: { label: words('Which society', 'Из какого общества', false) } },
  appoint: { name: ['Give an office', 'Назначить на должность'], group: 'further', ask: { target: whom, text: words('Which office', 'Какая должность'), label: words('In which society', 'В каком обществе', false) } },
  issue: { name: ['Put a seal on a text', 'Скрепить печатью'], group: 'further', ask: { target: what } },
  dispute: { name: ['Dispute a text', 'Оспорить текст'], group: 'further', ask: { target: what, text: words('Why', 'Почему') } },
  restrict: { name: ['Set aside for a society', 'Оставить для своих'], group: 'further', ask: { target: what, label: words('For which society', 'Для какого общества', false) } },
};
const UNKNOWN: Shape = { name: ['', ''], group: 'further', ask: {} };
const SPARE: Record<Field, Ask> = { target: pick('any', 'Whom or what', 'Кого или что', false), other: pick('any', 'With whom or what', 'С кем или с чем', false), text: words('Words', 'Слова', false), manner: how(), amount: much('How much', 'Сколько', -100, 100, 0.1), minutes: minutes(), bearing: way('Where you look', 'Туда, куда смотрю'), label: words('Name', 'Название', false) };

export const deedName = (verb: string): string => (DEEDS[verb] ? tell(DEEDS[verb].name) : plain(verb));
export const deedGroup = (verb: string): Group => (DEEDS[verb] ?? UNKNOWN).group;
export const deedAsk = (verb: string, f: Field): Ask => (DEEDS[verb] ?? UNKNOWN).ask[f] ?? SPARE[f];
/** Place of a verb in its group: the everyday ones first, as they are listed above. */
const ORDER = new Map(Object.keys(DEEDS).map((k, i) => [k, i]));
export const deedOrder = (verb: string): number => ORDER.get(verb) ?? 999;
/** Both languages, so that a search in either one finds it. */
export const deedWords = (d: Deed): string => [...(DEEDS[d.verb]?.name ?? []), plain(d.verb), ...(d.manners ?? []).flatMap((m) => MANNERS[`${d.verb}.${m}`] ?? MANNERS[m] ?? [m])].join(' ').toLowerCase();

const MANNERS: Record<string, Pair> = {
  'compose.lullaby': ['a lullaby', 'колыбельная'], 'compose.work': ['for work', 'для работы'], 'compose.dance': ['to dance to', 'для танца'], 'compose.march': ['to walk to', 'в дорогу'], 'compose.lament': ['for the dead', 'по умершим'], 'compose.hymn': ['for prayer', 'для молитвы'], 'compose.song': ['a song', 'песня'], 'compose.call': ['a call', 'клич'],
  'propose.pupil': ['ask to be taught', 'проситься в ученики'], 'propose.proof': ['ask to be judged a master', 'показать работу на звание мастера'], 'propose.duel': ['a duel by agreed rules', 'поединок по правилам'], 'propose.squire': ['ask to be their squire', 'проситься в оруженосцы'], 'propose.accolade': ['make them a knight', 'посвятить в рыцари'], 'found_group.order': ['an order of knights', 'рыцарский орден'], 'devise.blow': ['with arms', 'с оружием'],
  'iron cap': ['an iron cap', 'железная шапка'], 'closed helmet': ['a closed helmet', 'глухой шлем'], 'ring coat': ['a coat of iron rings', 'кольчуга'], 'plate armour': ['an armour of iron plates', 'железные латы'], 'leather cap': ['a leather cap', 'кожаная шапка'], 'leather jerkin': ['a leather jerkin', 'кожаная куртка'], 'padded coat': ['a padded coat', 'стёганая куртка'],
  'propose.serve': ['ask to serve in their house', 'проситься на службу в дом'], 'propose.hire': ['take them into your service', 'взять на службу в свой дом'], 'propose.tenancy': ['ask for ground to work for a share', 'просить землю за долю урожая'], 'propose.lease': ['offer your ground for a share', 'дать свою землю за долю урожая'], 'propose.oath': ['swear to stand by them with arms', 'присягнуть с оружием'], 'propose.retain': ['ask them to swear to you', 'взять присягу'], 'propose.borrow': ['ask for food on credit', 'просить еды в долг'], 'propose.lend': ['lend food', 'дать еды в долг'], 'propose.relief': ['ask to be let off', 'просить послабления'],
  'claim.ground': ['the ground here', 'эту землю'], 'claim.house': ['this house', 'этот дом'], 'claim.rule': ['the rule over this place', 'власть над этим местом'], 'claim.work': ['this great building', 'эту большую постройку'], 'claim.open': ['it, for everybody', 'что эта постройка принадлежит всем'], 'grant.work': ['a great building', 'большую постройку'], 'grant.ground': ['ground', 'землю'], 'grant.house': ['a house', 'дом'], 'grant.rule': ['the rule', 'власть'], 'grant.crown': ['the crown, on their head', 'корону, возложить на голову'],
  'acknowledge.yes': ['acknowledge', 'признать'], 'acknowledge.no': ['refuse', 'отказаться признать'], 'acknowledge.stand up': ['stand up against them', 'восстать'], 'decree.part': ['a share of every harvest', 'доля от урожая'], 'decree.peace': ['whoever strikes pays', 'кто ударил, платит'], 'decree.theft': ['whoever steals pays twice', 'за кражу вдвое'], 'decree.arms': ['arms only for the sworn', 'оружие только присягнувшим'], 'decree.land': ['no ground without leave', 'земля только с разрешения'], 'decree.free': ['nobody serves for a debt', 'никто не служит за долг'],
  'quit.service': ['service', 'службу'], 'quit.oath': ['an oath', 'присягу'], 'quit.lease': ['a lease', 'землю за долю'], 'quit.debt': ['a debt', 'долг'], 'quit.rule': ['give up ruling', 'отказаться от власти'],
  walk: ['at a walk', 'шагом'], run: ['running', 'бегом'], swim: ['swimming', 'вплавь'], onto: ['step onto it', 'встать на него'], launch: ['push it into the water', 'спустить на воду'],
  whisper: ['whisper', 'шёпотом'], normal: ['normally', 'обычно'], shout: ['shout', 'громко'],
  on: ['on it', 'на него'], in: ['into it', 'внутрь'], beside: ['beside it', 'рядом'], across: ['across it', 'поперёк'], 'cut.across': ['shorter', 'поперёк, короче'], 'cut.along': ['narrower', 'вдоль, уже'], 'cut.thin': ['thinner', 'на тонкие'],
  gentle: ['gently', 'легко'], firm: ['firmly', 'сильно'], hard: ['with all your strength', 'изо всех сил'],
  round: ['round', 'круглую'], flat: ['flat', 'плоскую'], hollow: ['hollow', 'полую'], pointed: ['pointed', 'острую'], lash: ['tie with rope', 'связать верёвкой'], pin: ['with pins', 'на штифтах'], pivot: ['so that it turns', 'чтобы вращалось'],
  trade: ['a trade', 'обмен'], other: ['something else', 'что-то другое'], agree: ['agree', 'согласиться'], decline: ['decline', 'отказаться'], open: ['open to all', 'для всех'], private: ['private', 'только для своих'],
  air: ['air', 'воздух'], heat: ['heat', 'тепло'], cold: ['cold', 'холод'], bond: ['bond', 'связь'], echo: ['echo', 'отзвук'],
  warn: ['only threaten', 'только пригрозить'], 'shoot.warn': ['past them', 'мимо'], 'hold back': ['holding back', 'вполсилы'], full: ['in earnest', 'всерьёз'],
  chase: ['tag', 'в догонялки'], hide: ['hide and seek', 'в прятки'], 'play.ball': ['ball', 'в мяч'], 'play.hoop': ['hoop', 'с обручем'], dance: ['dance', 'танцевать'], pretend: ['make-believe', 'понарошку'], splash: ['splash', 'плескаться'], softly: ['softly', 'тихо'], aloud: ['aloud', 'в голос'],
  hut: ['a hut', 'хижина'], shed: ['a shed', 'сарай'], pen: ['a pen for animals', 'загон'], fence: ['a fence', 'забор'], shrine: ['a shrine', 'часовня'], hearth: ['a hearth', 'очаг'], marker: ['a marker', 'указатель'],
  stool: ['a stool', 'табурет'], bench: ['a bench', 'скамья'], table: ['a table', 'стол'], shelf: ['a shelf', 'полка'], bed: ['a bed', 'кровать'], cot: ['a cot', 'детская кроватка'], chest: ['a chest', 'сундук'], box: ['a small box', 'коробочка'], crate: ['a crate', 'ящик'], bucket: ['a bucket', 'ведро'], hoop: ['a hoop', 'обруч'], flute: ['a flute', 'флейта'], broom: ['a broom', 'метла'], 'fishing rod': ['a fishing rod', 'удочка'], 'tool handle': ['a tool handle', 'рукоять'], 'wooden bowl': ['a wooden bowl', 'деревянная миска'],
  firewood: ['firewood', 'дрова'], lantern: ['a lantern', 'фонарь'], jar: ['a jar', 'кувшин'], 'cooking pot': ['a cooking pot', 'горшок для еды'], bowl: ['a clay bowl', 'глиняная миска'], basket: ['a basket', 'корзина'], 'egg basket': ['an egg basket', 'корзинка для яиц'], rope: ['rope', 'верёвка'], net: ['a net', 'сеть'], cloth: ['cloth', 'ткань'], blanket: ['a blanket', 'одеяло'], doll: ['a doll', 'кукла'], ball: ['a ball', 'мяч'], garment: ['clothes', 'одежда'],
  paper: ['paper', 'бумага'], ink: ['ink', 'чернила'], book: ['a book', 'книга'], club: ['a club', 'дубина'], spear: ['a spear', 'копьё'], bow: ['a bow', 'лук'], arrows: ['arrows', 'стрелы'], shield: ['a shield', 'щит'], 'iron spear': ['an iron spear', 'железное копьё'], axe: ['an axe', 'топор'], hammer: ['a hammer', 'молоток'], handsaw: ['a handsaw', 'пила'], hoe: ['a hoe', 'мотыга'], spade: ['a spade', 'лопата'], knife: ['a knife', 'нож'], needle: ['a needle', 'игла'], sword: ['a sword', 'меч'],
  'iron bar': ['an iron bar', 'железный брусок'], 'bog ore': ['bog ore', 'болотная руда'], clay: ['clay', 'глина'], stone: ['stone', 'камень'], flour: ['flour', 'мука'], bread: ['bread', 'хлеб'], 'dried food': ['dried food', 'сушёная еда'], milk: ['milk', 'молоко'], cheese: ['cheese', 'сыр'], firing: ['fire clay ware', 'обжечь глину'],
};
export const mannerName = (verb: string, m: string): string => { const p = MANNERS[`${verb}.${m}`] ?? MANNERS[m]; return p ? tell(p) : m; };

const MODELS: Record<ThingModel, Pair> = {
  part: ['a piece of wood', 'кусок дерева'], log: ['a log', 'бревно'], plank: ['a plank', 'доска'], offcut: ['an offcut', 'обрезок'], rope: ['rope', 'верёвка'], cloth: ['cloth', 'ткань'], boulder: ['a stone', 'камень'], clay_lump: ['clay', 'глина'], firewood: ['firewood', 'дрова'],
  table: ['a table', 'стол'], bench: ['a bench', 'скамья'], stool: ['a stool', 'табурет'], bed: ['a bed', 'кровать'], desk: ['a desk', 'письменный стол'], monitor: ['a computer', 'компьютер'], workbench: ['a workbench', 'верстак'], saw: ['a bench saw', 'станок с пилой'], scale: ['scales', 'весы'], ruler: ['a measuring rod', 'мерная рейка'], shelf: ['a shelf', 'полка'], cabinet: ['a cabinet', 'шкаф'], chest: ['a chest', 'сундук'], box: ['a small box', 'коробочка'],
  crate: ['a crate', 'ящик'], barrel: ['a barrel', 'бочка'], basket: ['a basket', 'корзина'], jar: ['a jar', 'кувшин'], bowl: ['a bowl', 'миска'], hearth: ['a hearth', 'очаг'], lantern: ['a lantern', 'фонарь'], loom: ['a loom', 'ткацкий станок'], clock: ['a clock', 'часы'], bell: ['a bell', 'колокол'],
  sword: ['a sword', 'меч'], spear: ['a spear', 'копьё'], bow: ['a bow', 'лук'], arrow: ['arrows', 'стрелы'], club: ['a club', 'дубина'], shield: ['a shield', 'щит'], helmet: ['a helmet', 'шлем'], armour: ['armour', 'доспех'], axe: ['an axe', 'топор'], knife: ['a knife', 'нож'], handsaw: ['a handsaw', 'пила'], hammer: ['a hammer', 'молоток'], spade: ['a spade', 'лопата'], hoe: ['a hoe', 'мотыга'], needle: ['a needle case', 'игольница'], cord_reel: ['a reel of cord', 'катушка шнура'],
  book: ['a book', 'книга'], sheet: ['a sheet of paper', 'лист бумаги'], register: ['a register', 'книга записей'], plaque: ['a plate with markings', 'табличка со знаками'], relief: ['a carved relief', 'резной рельеф'], key: ['a key', 'ключ'], seal: ['a seal', 'печать'], tally: ['a tally', 'счётная бирка'], food: ['food', 'еда'], seed: ['seed', 'семена'], herb: ['herbs', 'травы'],
  drawer: ['a stone drawer', 'каменный ящик'], cradle: ['a bronze table with sand', 'бронзовый стол с песком'], counterweight: ['a hanging stone', 'подвесной камень'], lever: ['a lever', 'рычаг'], resonator: ['a bronze fork', 'бронзовый камертон'], drum: ['a drum with a crank', 'барабан с ручкой'], sign: ['a sign on a post', 'табличка на столбе'],
  ball: ['a ball', 'мяч'], doll: ['a doll', 'кукла'], hoop: ['a hoop', 'обруч'], swing: ['a swing', 'качели'], flute: ['a flute', 'флейта'], broom: ['a broom', 'метла'], bucket: ['a bucket', 'ведро'], fishing_rod: ['a fishing rod', 'удочка'], fish: ['a fish', 'рыба'], pot: ['an iron pot', 'котелок'], cot: ['a cot', 'детская кроватка'], anvil: ['an anvil', 'наковальня'], oven: ['a clay oven', 'глиняная печь'], egg_basket: ['an egg basket', 'корзинка для яиц'], slate_board: ['a slate board', 'грифельная доска'], blanket: ['a blanket', 'одеяло'],
  controller: ['a small circuit board', 'маленькая плата'], battery: ['a battery', 'батарея'], generator: ['a hand generator', 'ручной генератор'], wire: ['wire', 'провод'], switch: ['a switch', 'выключатель'], lamp: ['an electric lamp', 'электрическая лампа'], light_sensor: ['a light cell', 'датчик света'], compass: ['a compass', 'компас'], motor: ['a motor', 'мотор'], actuator: ['a sliding rod', 'выдвижной стержень'], fastener: ['bolts and pins', 'болты и штифты'],
  throne: ['a high seat', 'трон'], ashlar: ['dressed stone', 'тёсаный камень'], sledge: ['a sledge', 'волокуша'], ram: ['a ram', 'таран'],
  lute: ['a lute', 'лютня'], harp: ['a small harp', 'малая арфа'], horn: ['a blowing horn', 'рог'], fiddle: ['a fiddle', 'скрипка'], handdrum: ['a hand drum', 'бубен'], handbell: ['a hand bell', 'колокольчик'], speaker: ['a speaker box', 'звучащий ящик'],
};
export const modelName = (m: ThingModel): string => tell(MODELS[m] ?? [plain(m), plain(m)]);
/** What a new thing can be, the everyday things first and the rest by name. */
export const MODEL_LIST: readonly ThingModel[] = ['food', 'table', 'bench', 'stool', 'bed', 'lantern', 'log', 'plank', 'firewood', 'rope', 'cloth', 'boulder', ...(Object.keys(MODELS) as ThingModel[]).filter((m) => !['food', 'table', 'bench', 'stool', 'bed', 'lantern', 'log', 'plank', 'firewood', 'rope', 'cloth', 'boulder'].includes(m))];

const HOUSES: Record<StructureKind, Pair> = {
  house: ['a house', 'дом'], hall: ['the hall', 'общий дом'], belltower: ['the bell tower', 'колокольня'], workshop: ['the workshop', 'мастерская'], library: ['the library', 'библиотека'], shed: ['a shed', 'сарай'], well: ['the well', 'колодец'], fence: ['a fence', 'забор'], pier: ['the pier', 'причал'], ruin_wall: ['an old wall', 'старая стена'], ruin_hall: ['a ruined hall', 'разрушенный зал'], ruin_tower: ['a ruined tower', 'разрушенная башня'], archive: ['the archive', 'архив'], loft: ['a loft', 'чердак'], banner: ['the banner', 'флаг'],
  school: ['the school', 'школа'], kitchen: ['the kitchen', 'кухня'], smithy: ['the smithy', 'кузница'], mill: ['the mill', 'мельница'], shrine: ['a shrine', 'часовня'], pen: ['a pen', 'загон'], hut: ['a hut', 'хижина'], grave: ['a grave', 'могила'],
  rampart: ['a rampart', 'крепостная стена'], tower: ['a tower', 'башня'], gatehouse: ['a gatehouse', 'надвратная башня'], bridge: ['a bridge', 'мост'], keep: ['a great hall', 'большой зал'], chapel: ['a chapel', 'часовня'], stable: ['a stable', 'конюшня'], cells: ['the cells', 'темница'], road: ['a road', 'дорога'], building: ['a building', 'здание'],
};
export const houseName = (k: StructureKind): string => tell(HOUSES[k] ?? [plain(k), plain(k)]);
