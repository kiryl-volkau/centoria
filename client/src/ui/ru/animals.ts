// The sentences about animals as somebody: what they do to one another and to people, what people say of them, in the form of templates.ts.
// {A} stands for the ways of an animal, one or two of them, as server/animal-tell.ts words them.
const WAYS: [now: string, used: string, ru: string, was: string][] = [
  ['follows people about', 'follow people about', 'ходит за людьми следом', 'ходить следом за людьми'],
  ['never strays from its companion', 'never stray from its companion', 'не отходит от своей пары', 'не отходить от своей пары'],
  ['keeps apart from the others', 'keep apart from the others', 'держится в стороне от других', 'держаться в стороне от других'],
  ['wanders all over the place', 'wander all over the place', 'бродит где попало', 'бродить где попало'],
  ['is full of games', 'be full of games', 'всё время играет', 'всё время играть'],
  ['picks quarrels with the others', 'pick quarrels with the others', 'задирает остальных', 'задирать остальных'],
  ['steals food when nobody looks', 'steal food when nobody looks', 'таскает еду, пока никто не видит', 'таскать еду, пока никто не видит'],
  ['stands and watches people', 'stand and watch people', 'стоит и смотрит на людей', 'стоять и смотреть на людей'],
  ['lies about most of the day', 'lie about most of the day', 'почти весь день лежит', 'почти весь день лежать'],
  ['always goes back to the same spot', 'always go back to the same spot', 'всегда возвращается на одно и то же место', 'всегда возвращаться на одно и то же место'],
  ['thinks of nothing but eating', 'think of nothing but eating', 'думает только о еде', 'думать только о еде'],
  ['shies at everything', 'shy at everything', 'всего пугается', 'всего пугаться'],
  ['is quick to bite', 'be quick to bite', 'чуть что кусается', 'чуть что кусаться'],
  ['digs in its feet when it is led', 'dig in its feet when it is led', 'упирается, когда её ведут', 'упираться на поводу'],
  ['lies about and does not care for anything', 'lie about and not care for anything', 'лежит безучастно', 'лежать безучастно'],
  ['goes about looking for somebody', 'go about looking for somebody', 'всё ходит и кого-то ищет', 'ходить и кого-то искать'],
];
const SAID = new Map(WAYS.flatMap(([a, b, c, d]) => [[a, c], [b, d]]));
/** One way or two of them, in Russian. */
export function ways(en: string): string | undefined {
  const one = SAID.get(en); if (one) return one;
  for (const [x, ru] of SAID) if (en.startsWith(x + ' and ')) { const rest = SAID.get(en.slice(x.length + 5)); if (rest) return ru + ' и ' + rest; }
  return undefined;
}

export const ANIMALS_RU = `# What an animal does to somebody
{p} butted {q} | {p~боднул} {q.a}
{p} snapped at {q} | {p~цапнул} {q.a}
{p} scratched {q} | {p~оцарапал} {q.a}
{p} pecked at {q} | {p~клюнул} {q.a}
{p} butts {q}. | {p} бодает {q.a}.
{p} snaps at {q}. | {p} огрызается и хватает зубами: {q}.
{p} scratches {q}. | {p} царапает {q.a}.
{p} pecks at {q}. | {p} клюёт {q.a}.
{p} butts you. | {p} бодает вас.
{p} snaps at you. | {p} хватает вас зубами.
{p} scratches you. | {p} царапает вас.
{p} pecks at you. | {p} клюёт вас.
{p} butted me. | {p} {p~боднул} меня.
{p} snapped at me. | {p} {p~цапнул} меня.
{p} scratched me. | {p} {p~оцарапал} меня.
{p} pecked at me. | {p} {p~клюнул} меня.
{p} digs in its feet and will not come on. | {p} упирается и не идёт дальше.
{p} barks close by. | {p} лает совсем рядом.
{p} barks, {w}. | {p} лает, {w}.
{p} comes running to you. | {p} бежит к вам со всех ног.
{p} came looking for me. | {p} {p~пришёл} меня искать.

# What it does among its own
{p} drove off another goat | {p~прогнал} другую козу
{p} lost a fight with another goat | {p~проиграл} драку с другой козой
{p} goes for another goat, which gives way. | {p} бросается на другую козу, и та отступает.
{p} goes for another goat and gets the worst of it. | {p} бросается на другую козу, но проигрывает.
{p} drove off another hen | {p~прогнал} другую курицу
{p} lost a fight with another hen | {p~проиграл} драку с другой курицей
{p} goes for another hen, which gives way. | {p} бросается на другую курицу, и та отступает.
{p} goes for another hen and gets the worst of it. | {p} бросается на другую курицу, но проигрывает.
{p} drove off another cat | {p~прогнал} другую кошку
{p} lost a fight with another cat | {p~проиграл} драку с другой кошкой
{p} goes for another cat, which gives way. | {p} бросается на другую кошку, и та отступает.
{p} goes for another cat and gets the worst of it. | {p} бросается на другую кошку, но проигрывает.
{p} drove off another dog | {p~прогнал} другую собаку
{p} lost a fight with another dog | {p~проиграл} драку с другой собакой
{p} goes for another dog, which gives way. | {p} бросается на другую собаку, и та отступает.
{p} goes for another dog and gets the worst of it. | {p} бросается на другую собаку, но проигрывает.
{p} goes for {q}, which gives way. | {p} бросается на {q.a} и берёт верх.
{p} goes for {q} and gets the worst of it. | {p} бросается на {q.a}, но проигрывает.

# Food, ways home and grief
{p} helped itself to {t} | {p~стащил} {t.a}
{p} is eating from {t} that nobody gave it. | {p} ест {t.a} без спроса.
{p} found its way back to where it had lived | {p~вернулся} туда, где {p:жил|жила|жило} раньше
{p} that was taken away stands here again. It has come back by itself. | {p} снова здесь, хотя {p:его увели|её увели|его увели}. Дорогу назад {p:он нашёл сам|она нашла сама|оно нашло само}.
{p} lay where {q} was last | {p~лёг} там, где в последний раз {q:был|была|было} {q}
{p} lies where {q} was last, and will not come away. | {p} лежит там, где в последний раз {q:был|была|было} {q}, и не уходит.
{p} lies there and will not come away. | {p} лежит там и не уходит.

# What people say of it
{p} called a goat {b} | {p~назвал} козу так: {b}
I call the goat that has taken to me {b}. | {b}: так я зову козу, которая ко мне привязалась.
a goat you were fond of is dead | умерла любимая коза
{p} called a hen {b} | {p~назвал} курицу так: {b}
I call the hen that has taken to me {b}. | {b}: так я зову курицу, которая ко мне привязалась.
a hen you were fond of is dead | умерла любимая курица
{p} called a cat {b} | {p~назвал} кошку так: {b}
I call the cat that has taken to me {b}. | {b}: так я зову кошку, которая ко мне привязалась.
a cat you were fond of is dead | умерла любимая кошка
{p} called a dog {b} | {p~назвал} собаку так: {b}
I call the dog that has taken to me {b}. | {b}: так я зову собаку, которая ко мне привязалась.
a dog you were fond of is dead | умерла любимая собака
{p} {A}. | {p} {A}.
{p} is dead | {p} {p:умер|умерла|умерло}
{p} is dead. It used to {A}. | {p} {p:умер|умерла|умерло}. Привычки были такие: {A}.
{p} that I used to feed is dead. | {p}, {p:которого|которую|которое} {M~кормил} {M}, {p:умер|умерла|умерло}.
{p} that I used to feed is dead. It used to {A}. | {p}, {p:которого|которую|которое} {M~кормил} {M}, {p:умер|умерла|умерло}. Привычки были такие: {A}.
it holds to you more than to anybody | к вам привязанность сильнее, чем к кому-либо
it keeps away from you | держится от вас подальше
it knows you | узнаёт вас
it hardly stirs and does not care for its food | почти не шевелится и не хочет есть
{A} | {A}

# A creature that thinks
{p} laid {t} before {q} | {p~положил} {t.a} перед {q.i}
{p} lays {t} on the ground before {q} and steps back. | {p} кладёт {t.a} на землю перед {q.i} и отступает.`;
