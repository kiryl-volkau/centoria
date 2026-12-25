// The owner's page about the people who come in person: the door, invitations, what each of them may do, and what they did with it.
import type { Fault } from '../../../shared/units.ts';
import { RIGHTS, type PlayerRow, type PlayersView, type Right } from '../../../shared/players.ts';
import { ApiError, get, messageOf, post } from '../net/api.ts';
import { block, btn, chips, empty, link, tag } from './bits.ts';
import { lastOpen, RIGHT, whyShut } from './door.ts';
import { fill, h, type Child } from './dom.ts';
import { openLayer } from './layer.ts';
import { nm } from './said.ts';
import type { Page } from './panel.ts';
import { count, inRussian, serverText, some, t, tell, wallText, type Pair } from './words.ts';

const YOURS: Pair = ['Always only yours, on this computer, whatever you tick: the account of the models, keys, files, limits, stopping and deleting worlds, and giving rights.', 'Только вашим, на этом компьютере, что бы вы ни отметили, остаются: учётная запись моделей, ключи, файлы, пределы, остановка и удаление миров и сама раздача прав.'];
/** What the record of rights says, put into Russian where it is one of our own phrases. */
const DID: Record<string, string> = { 'saw the world as Keeper': 'смотрел на мир как хранитель', 'changed their abilities': 'менял свои способности', 'read the records of the Keeper': 'читал записи хранителя', resume: 'пустил время', pause: 'остановил время', human: 'время как в жизни', day: 'день за минуту', week: 'неделя за минуту', max: 'время без предела', 'made an invitation': 'сделал приглашение', strike: 'ударил', shoot: 'выстрелил', kindle: 'развёл огонь', use: 'пользовался компьютером', sit: 'сел за компьютер' };
const FORMS: [RegExp, string][] = [[/^given to (.+)$/, 'дано: $1'], [/^taken from (.+)$/, 'снято: $1'], [/^banned (.+)$/, 'не пускает: $1'], [/^let in again (.+)$/, 'снова пускает: $1'], [/^led out (.+)$/, 'вывел: $1'], [/^as God: (.+)$/, 'как Бог: $1']];
const did = (s: string): string => { if (!inRussian()) return s; for (const [f, r] of FORMS) if (f.test(s)) return s.replace(f, r); return DID[s] ?? serverText(s); };
const minutes = (ms: number): string => some(Math.max(1, Math.round(ms / 60_000)), 'minute');

export function players(p: Page): Child {
  p.title(tell(['Players', 'Игроки']));
  const root = h('div', { 'aria-busy': 'true' }, empty(t('readingRecord')));
  let last: PlayersView | null = null, shown = '', open: string | null = null, sure = '', made: { link: string; text: string } | null = null, inviting = false;
  const label = h('input', { type: 'text', maxlength: 60, autocomplete: 'off' }), uses = h('input', { type: 'number', min: 1, max: 20, value: 1 }), days = h('input', { type: 'number', min: 1, max: 60, value: 7 }), site = h('select');
  const draw = (v: PlayersView, force = true): void => { const k = JSON.stringify(v); last = v; if (!force && (k === shown || root.contains(document.activeElement) && document.activeElement?.matches('input[type=text],input[type=number],select'))) return; shown = k; root.removeAttribute('aria-busy'); const box = root.closest('.scroll'), y = box?.scrollTop ?? 0; fill(root, view(v)); if (box) box.scrollTop = y; };
  const again = (): void => { if (last) draw(last); };
  const act = (what: string, body: unknown, said?: Pair): void => { post<PlayersView>(`/api/keeper/players/${what}`, body).then((v) => { draw(v); if (said) p.toast(tell(said)); }, (e: unknown) => p.toast(messageOf(e))); };
  const read = (force: boolean): void => { get<PlayersView>('/api/keeper/players').then((v) => draw(v, force), (e: unknown) => { if (force) fill(root, empty(messageOf(e))); }); };
  /** The first press asks, the second does it. */
  const twice = (id: string, name: Pair, really: Pair, go: () => void): HTMLElement => btn(tell(sure === id ? really : name), () => { if (sure === id) { sure = ''; go(); } else { sure = id; again(); } }, 'warn');

  const door = (v: PlayersView): HTMLElement => block(null,
    h('p', null, tag(tell(v.door.open ? ['open', 'открыта'] : ['shut', 'закрыта']), v.door.open ? 'good' : 'wait'), ' ', v.door.open ? tell(['The door is open. Time runs as in life.', 'Дверь открыта. Время идёт как в жизни.']) : whyShut(v.door)),
    !v.door.open && h('p', { class: 'note' }, lastOpen(v.door)),
    h('label', { class: 'check switch' }, h('input', { type: 'checkbox', role: 'switch', checked: v.on, onchange: (e: Event) => act('door', { on: (e.currentTarget as HTMLInputElement).checked }) }), h('span', null, tell(['Let players in whenever time runs as in life', 'Пускать игроков, когда время идёт как в жизни']))),
    h('label', { class: 'check switch' }, h('input', { type: 'checkbox', role: 'switch', checked: v.voice, onchange: (e: Event) => act('door', { voice: (e.currentTarget as HTMLInputElement).checked }) }), h('span', null, tell(['Players hear each other’s voices', 'Игроки слышат голоса друг друга']))),
    h('div', { class: 'gap' }, chips(tell(['Who may register', 'Кто может зарегистрироваться']), [['invite', tell(['By invitation', 'По приглашению'])], ['open', tell(['Anybody', 'Кто угодно'])]] as const, v.door.join, (join) => act('door', { join }))),
    v.stuck && h('p', { class: 'fault' }, serverText(v.stuck)),
    h('p', { class: 'note' }, tell(['They come to', 'Их страница:']), ' ', h('code', null, v.address), '. ', v.here && tell(['Only this computer reaches it. How friends can reach it is told by the command node ops/door.ts in the terminal.', 'Она открывается только на этом компьютере. Как впустить друзей, расскажет команда node ops/door.ts в терминале.'])));

  const invitations = (v: PlayersView): HTMLElement => {
    fill(site, h('option', { value: '' }, tell(['any village', 'любая деревня'])), v.places.map((x) => h('option', { value: x.id }, serverText(x.label))));
    const make = (): void => { post<{ code: string }>('/api/keeper/players/invite', { label: label.value.trim(), uses: Number(uses.value) || 1, days: Number(days.value) || 7, ...(site.value ? { site: site.value } : {}) }).then((r) => { made = { link: `${v.address}/#invite=${r.code}`, text: label.value.trim() }; inviting = false; label.value = ''; read(true); }, (e: unknown) => p.toast(messageOf(e))); };
    return block(tell(['Invitations', 'Приглашения']),
      made && h('div', { class: 'private plain' }, h('p', null, tell(['Send this link. It is shown only now.', 'Отправьте эту ссылку. Она видна только сейчас.'])), h('input', { class: 'copy', type: 'text', readonly: true, value: made.link, onfocus: (e: Event) => (e.currentTarget as HTMLInputElement).select() }), h('div', { class: 'acts' }, btn(tell(['Copy', 'Скопировать']), () => { void navigator.clipboard.writeText(made?.link ?? '').then(() => p.toast(tell(['Copied.', 'Скопировано.'])), () => {}); }, 'primary'), btn(tell(['Done', 'Готово']), () => { made = null; again(); }))),
      v.invites.map((i) => h('div', { class: 'inv' }, h('span', { class: 'grow' }, i.label || tell(['without a note', 'без пометки']), h('small', { class: 'note' }, ` ${tell(['for {n} more, until {d}', 'ещё {n}, до {d}']).replace('{n}', () => some(i.left, 'person')).replace('{d}', () => wallText(i.untilWall))}${i.by ? `, ${i.by}` : ''}`)), btn(tell(['Take back', 'Отозвать']), () => act('uninvite', { id: i.id })))),
      inviting ? h('form', { onsubmit: (e: Event) => { e.preventDefault(); make(); } },
        h('label', { class: 'field' }, h('span', null, tell(['For whom, as a note to yourself', 'Для кого, пометка для себя'])), label),
        h('div', { class: 'inline' }, h('label', { class: 'field' }, h('span', null, tell(['People', 'Сколько людей'])), uses), h('label', { class: 'field' }, h('span', null, tell(['Days', 'Дней'])), days), h('label', { class: 'field' }, h('span', null, tell(['Where they arrive', 'Где появятся'])), site)),
        h('div', { class: 'acts' }, h('button', { class: 'btn small primary', type: 'submit' }, tell(['Make the link', 'Создать ссылку'])), btn(t('cancel'), () => { inviting = false; again(); })))
        : h('div', { class: 'acts' }, btn(tell(['Invite somebody', 'Пригласить']), () => { inviting = true; made = null; again(); label.focus(); }, 'primary')));
  };

  const one = (v: PlayersView, a: PlayerRow): HTMLElement => {
    const more = open === a.id, who = a.person, mine = new Set(a.rights), all = mine.has('all');
    const give = (r: Right, on: boolean): void => { const next = new Set(mine); if (on) next.add(r); else next.delete(r); act('rights', { id: a.id, rights: [...next] }); };
    return h('div', { class: a.inside ? 'player in' : 'player' }, h('div', { class: 'head' }, h('i', { class: 'dot', title: tell(a.inside ? ['in the world', 'в мире'] : ['away', 'не в мире']) }), h('div', { class: 'grow' }, h('b', null, a.name), h('small', null, who ? [a.inside ? link(nm(who.name), () => p.go('person', who.id)) : nm(who.name), who.place && `, ${serverText(who.place)}`] : tell(['has not been in the world', 'ещё не был в мире']), ', ', a.inside ? minutes(Date.now() - (a.sinceWall ?? Date.now())) : a.lastWall ? wallText(a.lastWall) : '')),
      a.banned && tag(tell(['banned', 'не пускать']), 'bad'), all ? tag(tell(['like you', 'как вы']), 'wait') : a.rights.length > 0 && tag(some(a.rights.length, 'right'), 'wait'),
      h('button', { class: 'btn small icon', type: 'button', 'aria-expanded': more ? 'true' : 'false', 'aria-label': `${t('more')}: ${a.name}`, onclick: () => { open = more ? null : a.id; sure = ''; again(); } }, '⋯')),
      more && h('div', { class: 'more' },
        h('div', { class: 'acts' }, a.inside && who && btn(tell(['Show', 'Показать']), () => p.follow(who.id)), a.inside && btn(tell(['Lead out', 'Вывести']), () => act('out', { id: a.id }), 'warn'), !a.banned && btn(a.silent ? tell(['Give the voice back', 'Вернуть голос']) : tell(['Silence', 'Лишить голоса']), () => act('silent', { id: a.id, on: !a.silent })),
          a.banned ? btn(tell(['Let in again', 'Снова пускать']), () => act('ban', { id: a.id, on: false })) : twice(`ban ${a.id}`, ['Ban', 'Не пускать'], ['Really ban?', 'Точно не пускать?'], () => act('ban', { id: a.id, on: true })), twice(`remove ${a.id}`, ['Remove', 'Удалить'], ['Remove account and person?', 'Удалить запись и человека?'], () => act('remove', { id: a.id }))),
        !a.banned && RIGHTS.map((r) => h('label', { class: r === 'all' ? 'check right all' : 'check right' }, h('input', { type: 'checkbox', checked: mine.has(r) || all, disabled: all && r !== 'all', onchange: (e: Event) => give(r, (e.currentTarget as HTMLInputElement).checked) }), h('span', null, tell(RIGHT[r].name), h('small', null, tell(RIGHT[r].note))))),
        !a.banned && h('p', { class: 'note yours' }, tell(YOURS)),
        h('p', { class: 'note' }, tell(['In the last hour: {a} answers of residents out of {b} that come first, {c} of {d} minutes of speech put into words. In all: {e} answers, {f} minutes of speech.', 'За последний час: {a} ответов жителей из {b} первоочередных, {c} из {d} минут речи распознано. Всего: {e} ответов, {f} минут речи.']).replace('{a}', count(a.answers)).replace('{b}', count(v.answers)).replace('{c}', count(a.listenMinutes)).replace('{d}', count(v.listen)).replace('{e}', count(a.total.answers)).replace('{f}', count(a.total.listenMinutes)))));
  };

  const share = (v: PlayersView): HTMLElement => {
    const n = (name: Pair, value: number, min: number, max: number): [HTMLElement, () => number] => { const q = h('input', { type: 'number', min, max, step: 1, value }); return [h('label', { class: 'field' }, h('span', null, tell(name)), q), () => Math.min(max, Math.max(min, Math.round(Number(q.value) || 0)))]; };
    const [a, most] = n(['At once', 'Сразу'], v.most, 1, 16), [b, answers] = n(['Answers an hour', 'Ответов в час'], v.answers, 0, 500), [c, listen] = n(['Minutes of speech', 'Минут речи'], v.listen, 0, 60);
    return block(tell(['Fair share', 'Справедливая доля']), h('form', { onsubmit: (e: Event) => { e.preventDefault(); act('door', { most: most(), answers: answers(), listen: listen() }, ['Saved.', 'Сохранено.']); } }, h('div', { class: 'inline' }, a, b, c), h('button', { class: 'btn small', type: 'submit' }, t('save'))),
      h('p', { class: 'note' }, tell(['For each player. Every sentence a resident answers is one thought of your model. After so many in an hour a player no longer comes first, and residents answer when they get round to it.', 'На каждого игрока. Каждый ответ жителя: одна мысль вашей модели. После стольких ответов за час игрок больше не идёт первым, и жители отвечают, когда до них дойдёт очередь.']), v.allowance ? ` ${tell(['The whole world may think {n} times an hour in the cloud.', 'Всему миру в облаке положено {n} мыслей в час.']).replace('{n}', count(v.allowance))}` : ''));
  };

  const view = (v: PlayersView): Child => [
    v.reports.length > 0 && h('section', { class: 'private' }, h('h3', null, tell(['Reports', 'Жалобы'])), v.reports.map((r) => { const a = v.players.find((x) => x.id === r.about); return h('div', { class: 'rep' }, h('p', null, h('b', null, r.by), ' ', tell(['about', 'на']), ' ', h('b', null, r.name), h('small', { class: 'note' }, ` ${wallText(r.wall)}${r.place ? `, ${serverText(r.place)}` : ''}`)), r.why && h('p', { class: 'note' }, r.why), h('div', { class: 'acts' }, a && !a.banned && btn(tell(['Ban', 'Не пускать']), () => act('ban', { id: a.id, on: true }), 'warn'), a?.inside && btn(tell(['Lead out', 'Вывести']), () => act('out', { id: a.id }), 'warn'), btn(tell(['Settled', 'Разобрано']), () => act('done', { id: r.id })))); })),
    door(v), invitations(v),
    block(tell(['People in person', 'Люди за своими экранами']), v.players.length ? v.players.map((a) => one(v, a)) : empty(tell(['Nobody has registered yet.', 'Пока никто не зарегистрировался.']))),
    share(v),
    v.used.length > 0 && h('details', { class: 'block' }, h('summary', null, h('h3', null, tell(['What was done with rights', 'Что делали с правами']))), v.used.map((u) => h('p', { class: 'used' }, h('b', null, u.who === 'owner' ? tell(['You', 'Вы']) : u.who), `, ${u.right in RIGHT ? tell(RIGHT[u.right as Right].name) : u.right}: ${did(u.what)} `, h('small', { class: 'note' }, wallText(u.wall))))),
  ];
  read(true);
  p.every(4000, () => { if (root.isConnected && !sure && !inviting && !root.querySelector('details[open]')) read(false); });
  return root;
}

/** Whether the server refused because players are in the world, and how many. */
export function crowd(e: unknown): number {
  const f: Fault | undefined = e instanceof ApiError ? e.fault : undefined, d = e instanceof ApiError ? (e.data as { players?: unknown } | undefined) : undefined;
  return f?.code === 'conflict' && typeof d?.players === 'number' ? d.players : 0;
}
/** The owner is inside from another window that still answers. */
export const elsewhere = (e: unknown): boolean => e instanceof ApiError && (e.data as { elsewhere?: unknown } | undefined)?.elsewhere === true;
/** Whether to go on in this window. */
export function comeOver(): Promise<boolean> {
  return new Promise((done) => {
    let here = false; const title = tell(['You are already in the world', 'Вы уже в мире']);
    openLayer('ask', title, (close) => h('form', { class: 'glass', onsubmit: (e: Event) => e.preventDefault() }, h('h2', null, title),
      h('p', null, tell(['Another window is open with you inside. If you come over here, you go on where you stand there, and that window lets go.', 'Вы вошли из другого окна, и оно ещё открыто. Если перейти сюда, вы продолжите с того же места, а то окно отпустит вас.'])),
      h('div', { class: 'foot' }, btn(tell(['Leave it as it is', 'Оставить как есть']), close), btn(tell(['Go on here', 'Продолжить здесь']), () => { here = true; close(); }, 'primary'))), () => done(here), true);
  });
}
/** Time is to change while players are inside. Resolves to true once they have been led out and the world is saved. */
export function leadOut(n: number): Promise<boolean> {
  return new Promise((done) => {
    let went = false, gone = false;
    openLayer('ask', tell(['Players are in the world', 'В мире игроки']), (close) => {
      const line = h('p', { class: 'came', role: 'status' }), stay = btn(tell(['Leave time as it is', 'Оставить время как есть']), close), go = btn(tell(['Lead them out', 'Вывести их']), () => {
        go.disabled = true;
        fill(line, h('i', { class: 'busy', 'aria-hidden': 'true' }), tell(['They are saying goodbye and walking off. This takes up to a minute.', 'Они прощаются и уходят. Это займёт до минуты.']));
        post('/api/keeper/players/clear', {}).then(() => { went = true; if (!gone) close(); }, (e: unknown) => { fill(line, messageOf(e)); go.disabled = false; });
      }, 'primary');
      return h('form', { class: 'glass', onsubmit: (e: Event) => e.preventDefault() }, h('h2', null, tell(['Players are in the world', 'В мире игроки'])),
        h('p', null, tell(['{n} in person. Nobody can walk in a world that stands still or races. They get twenty seconds to say goodbye, walk off, and the world is saved. Then time changes.', 'Живых людей: {n}. Никто не может ходить по миру, который стоит или мчится. У них будет двадцать секунд, чтобы попрощаться, потом они уйдут, и мир сохранится. После этого время изменится.']).replace('{n}', count(n))), line, h('div', { class: 'foot' }, stay, go));
    }, () => { gone = true; done(went); }, true);
  });
}
