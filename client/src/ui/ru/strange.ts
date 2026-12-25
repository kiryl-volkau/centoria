// The sentences about abilities that nobody gave and bodies that are no longer like others, in the form of templates.ts. The words are those of server/natures.ts and server/finds.ts.
const WAY: [string, string][] = [['at the altar', 'у алтаря'], ['out of an old page', 'со старой страницы'], ['from a thing they had touched', 'от старой вещи, до которой дотронулись'], ['in a dream', 'во сне'], ['by accident', 'случайно'], ['from somebody who died beside them', 'от того, кто умер рядом'], ['out of a machine', 'из машины'], ['from another body', 'от другого тела'], ['through what somebody did', 'из-за чужого поступка'], ['by being shown', 'в учении'], ['by taking it', 'отняв её']];
const MARK: [string, string][] = [['skin without any colour', 'кожа без всякого цвета'], ['dark lines under the skin', 'тёмные линии под кожей'], ['eyes like dull silver', 'глаза как тусклое серебро'], ['eyes that throw light back', 'глаза отсвечивают в темноте'], ['white hair', 'белые волосы'], ['hardly ever blinks', 'почти не моргает'], ['skin as rough as bark', 'кожа шершавая, как кора'], ['salt at the temples', 'соль на висках'], ['green under the nails', 'зелень под ногтями'], ['a faint shadow', 'слабая тень'], ['long eye teeth', 'длинные клыки'], ['a smell of wet earth', 'запах сырой земли'], ['frost on the sleeves', 'иней на рукавах'], ['a low hum about them', 'тихий гул вокруг'], ['black fingertips', 'чёрные кончики пальцев']];
const ASKED: [string, string][] = [['warm blood', 'тёплая кровь'], ['raw meat or fish', 'сырое мясо или рыба'], ['salt water', 'солёная вода'], ['the earth of a grave', 'земля с могилы'], ['ash', 'зола'], ['the open sky at night', 'открытое ночное небо'], ['the taste of iron', 'вкус железа'], ['the breath of somebody asleep', 'дыхание спящего']];
const CURE: [string, string][] = [['herbs from another’s hand', 'травы из чужих рук'], ['a bath in open water', 'купание в открытой воде'], ['the sound of a bell', 'звон колокола'], ['an hour in full daylight', 'час на ярком свету'], ['the smoke of a fire, close by', 'дым огня совсем рядом'], ['iron laid on the skin', 'железо, приложенное к коже'], ['going without what the body asks for', 'долгое воздержание'], ['their name, spoken by somebody who loves them', 'имя, произнесённое тем, кто любит'], ['only the end of the one it came from', 'конец того, от кого это пришло']];
export const STRANGELY = [
  ...WAY.flatMap(([en, ru]) => [[`{p} came upon an ability ${en}`, `{p~получил} способность ${ru}`], [`{p} came upon an ability ${en}, from {q}`, `{p~получил} способность ${ru}. От кого: {q}`]]),
  ...MARK.map(([en, ru]) => [`{p} is changed: ${en}`, `{p~изменился}: ${ru}`]),
  ...ASKED.map(([en, ru]) => [`{p} gave their body what it asked for: ${en}`, `{p~дал} телу то, чего оно просит: ${ru}`]),
  ...CURE.flatMap(([en, ru]) => [[`{p} has their own body back, by ${en}`, `{p~вернул} себе прежнее тело. Помогло: ${ru}`], [`{p} tried whether this helps: ${en}`, `{p~проверил}, поможет ли это: ${ru}`], [`{p} for {q} tried whether this helps: ${en}`, `{p~проверил}, поможет ли это. Кому: {q}. Что: ${ru}`]]),
].map(([en, ru]) => en + ' | ' + ru).join('\n') + `
{p} is no longer quite as they were | {p} уже не совсем такой человек, как прежде
{p} is no longer quite as they were, and it came from {q} | {p} уже не совсем такой человек, как прежде. От кого: {q}
{p} has their own body back | {p~вернул} себе прежнее тело
{p} drank the blood of {q} | {p~выпил} кровь. Чья: {q}
{p} drank the blood of {u} | {p~выпил} кровь. Чья: {u}
{p} bit {q} and drank | {p~укусил} {q.a} и {p~выпил} крови
{p} bit {q} in their sleep and drank | {p~укусил} {q.a} во сне и {p~выпил} крови
{p} tried to bite {q} | {p~попытался} укусить {q.a}
{p}, who kept watch, drove {q} away from {r} | {p~сторожил} и {p~отогнал} {q.a} от {r.g}
`;
