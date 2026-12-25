// What a player sees before the world: registering, signing in, and waiting while the door is shut. The owner never comes by here.
import type { SessionInfo } from '../../../shared/api.ts';
import { RIGHTS, type DoorMessage, type DoorView, type PlayersInfo, type Right } from '../../../shared/players.ts';
import type { VisitorSelf } from '../../../shared/visitor.ts';
import { get, messageOf, post } from '../net/api.ts';
import type { Prefs, Tongue } from '../settings.ts';
import { btn, chips, link, tag } from './bits.ts';
import { fill, h, icon, portrait, type Child } from './dom.ts';
import { KIND, lacks } from './device.ts';
import { hills } from './entry.ts';
import { whoAmI } from './self.ts';
import { accusative, setTongue, some, t, tell, wallText, type Pair } from './words.ts';
import './door.css';
import { yearsAt } from '../../../shared/races.ts';

export const RIGHT: Record<Right, { name: Pair; note: Pair }> = {
  powers: { name: ['Abilities of their own', 'Свои способности'], note: ['Flying, going unseen, walking through walls. Nothing that changes others.', 'Летать, быть невидимкой, ходить сквозь стены. Ничего, что меняет других.'] },
  make: { name: ['Making and changing things', 'Создавать и менять вещи'], note: ['With an ability: out of nothing, away again, whole again, growing.', 'Способностью: из ничего, убирать, чинить, растить.'] },
  arms: { name: ['Harm', 'Причинять вред'], note: ['Striking somebody who did not begin it, and fire outside a hearth. Without it they can only defend themselves.', 'Бить того, кто не начинал, и разводить огонь вне очага. Без этого можно только защищаться.'] },
  computers: { name: ['The village computers', 'Компьютеры деревень'], note: ['Sitting down at them and using them.', 'Садиться за них и пользоваться ими.'] },
  see: { name: ['Seeing as Keeper', 'Видеть как хранитель'], note: ['The world from above, everybody in it and what they think.', 'Мир сверху, всех жителей и их мысли.'] },
  pace: { name: ['The pace of time', 'Ход времени'], note: ['Pausing, letting go and hurrying it, once nobody is inside.', 'Останавливать, пускать и ускорять, когда внутри никого нет.'] },
  guests: { name: ['Guests', 'Гости'], note: ['Inviting, leading out and banning people without rights.', 'Приглашать, выводить и не пускать тех, у кого нет прав.'] },
  all: { name: ['Everything you can do in the world', 'Всё, что можете вы сами'], note: ['All of the above, looks and abilities at any time, and the role of God if this world has it.', 'Всё перечисленное, облик и способности в любое время и роль Бога, если она есть в этом мире.'] },
};
const WHY: Record<NonNullable<DoorView['why']>, Pair> = {
  off: ['The owner of this world keeps the door shut for now.', 'Владелец мира пока держит дверь закрытой.'],
  pace: ['Time in the world is running faster than in life. Nobody can walk in it until it goes at its ordinary pace again.', 'Время в мире идёт быстрее, чем в жизни. Войти можно только тогда, когда оно снова пойдёт обычным ходом.'],
  paused: ['Time in the world is standing still. Nobody can come in until it moves again.', 'Время в мире стоит. Войти можно будет, когда оно снова пойдёт.'],
  full: ['As many people as may come in are inside already.', 'Внутри уже столько людей, сколько может войти.'],
  closing: ['Everybody is being led out just now.', 'Сейчас всех выводят из мира.'],
};
const TOLD: Pair = ['What you say near the people of this world is turned into text on the owner’s computer. That text goes to the service that does the thinking for them, and the owner can read it. Your voice itself goes only to players who stand near you. It is never recorded.', 'То, что вы говорите рядом с жителями этого мира, на компьютере владельца превращается в текст. Этот текст уходит сервису, который думает за жителей, и владелец может его прочитать. Сам голос слышат только игроки, которые стоят рядом. Он нигде не записывается.'];

/** Marks the page with what this player may do, so that nothing is offered that the server would refuse. The server asks again. */
export function markGuest(ui: HTMLElement, p: PlayersInfo | undefined): void {
  const mine = p?.guest?.rights ?? [];
  ui.classList.toggle('guest', !!p && !p.owner);
  ui.classList.toggle('someone', p?.guest?.someone === true);
  for (const r of RIGHTS) ui.classList.toggle(`r-${r}`, mine.includes(r) || mine.includes('all'));
}

const clockText = (wall: number): string => wallText(wall).split(', ').at(-1) as string;
/** When it was last open, in words. */
export function lastOpen(d: DoorView): string {
  if (!d.fromWall || !d.toWall) return tell(['It has not been open yet.', 'Она ещё ни разу не открывалась.']);
  const same = new Date(d.fromWall).toDateString() === new Date(d.toWall).toDateString();
  return tell(['It was last open from {a} to {b}.', 'В последний раз она была открыта с {a} до {b}.']).replace('{a}', () => wallText(d.fromWall as number)).replace('{b}', () => (same ? clockText(d.toWall as number) : wallText(d.toWall as number)));
}
export const whyShut = (d: DoorView): string => (d.why ? tell(WHY[d.why]) : '');

export interface Doorstep { prefs: Prefs; ui: HTMLElement; /** Why they are out here again. */ said?: Pair; enter(s: SessionInfo, above: boolean): void }
/** Takes the code out of a link, or takes it as it is. */
const codeOf = (s: string): string => /invite=([\w-]+)/.exec(s)?.[1] ?? s.trim();

export function doorstep(host: HTMLElement, first: SessionInfo, o: Doorstep): () => void {
  let s = first, self: VisitorSelf | null = null, said = o.said, fault = '', busy = false, gone = false, waited = false, shown = '';
  let code = codeOf(new URLSearchParams(location.hash.slice(1)).get('invite') ?? ''), fresh = code !== '' || s.players?.door.join === 'open';
  const short = lacks();
  /** What this device cannot do here is said before anybody gives their name. */
  const honest = (): Child => [short.stop && h('div', { class: 'told cannot', role: 'alert' }, tell(short.stop)), short.notes.map((n) => h('div', { class: 'told' }, tell(n)))];
  const typed: Record<string, string> = {}, card = h('section', { class: 'glass doorcard', 'aria-live': 'polite' }), root = h('main', { class: 'entry' }, hills(), card);
  const tongue = (): HTMLElement => chips('Language', [['en', 'English'], ['ru', 'Русский']] as const, o.prefs.value.lang, (lang: Tongue) => { o.prefs.set({ lang, captionLang: lang }); setTongue(lang); draw(); });
  const head = (title: string): Child => h('div', { class: 'doorhead' }, h('h1', null, title), tongue());

  const send = (path: string, body: unknown): void => {
    if (busy) return;
    busy = true; fault = '';
    post<SessionInfo>(path, body).then((v) => {
      if (location.hash) history.replaceState(null, '', location.pathname);
      code = ''; for (const k of Object.keys(typed)) delete typed[k];
      s = v; said = undefined; waited = false; markGuest(o.ui, s.players);
      return s.signedIn ? look() : undefined;
    }).catch((e: unknown) => { fault = messageOf(e); }).finally(() => { busy = false; if (!gone) draw(); });
  };
  /** Who they are there has been asked and answered. Until then its place is kept, so that nothing moves under a finger. */
  let looked = false;
  const look = (): Promise<void> => get<VisitorSelf>('/api/visitor').then((v) => { self = v; }, () => { self = null; }).finally(() => { looked = true; });

  const field = (label: Pair, name: string, attrs: Record<string, unknown>, hint?: Pair): HTMLElement => {
    const q = h('input', { name, required: true, value: typed[name] ?? '', oninput: () => { typed[name] = q.value; }, ...attrs });
    return h('label', { class: 'field' }, h('span', null, tell(label)), q, hint && h('div', { class: 'hint' }, tell(hint)));
  };
  /** Registering, or signing in again. */
  const form = (): Child => {
    const open = s.players?.door.join === 'open', agreed = h('input', { type: 'checkbox', name: 'agreed', required: true });
    return [head('Centoria'),
      h('p', null, said ? tell(said) : tell(fresh && code ? ['You are invited to live in this world as one of its people.', 'Вас приглашают пожить в этом мире одним из его жителей.'] : ['A world with people of its own. You can live in it as one of them.', 'Мир, где живут свои люди. В нём можно пожить одним из них.'])),
      honest(),
      h('div', { class: 'two' }, ([[true, ['I am new here', 'Я здесь впервые']], [false, ['I have been here', 'Я здесь уже был']]] as const).map(([v, text]) => h('button', { class: 'btn', type: 'button', 'aria-pressed': v === fresh ? 'true' : 'false', onclick: () => { fresh = v; fault = ''; draw(); } }, tell(text)))),
      h('form', { onsubmit: (e: Event) => {
        e.preventDefault();
        const username = (typed.username ?? '').trim(), password = typed.password ?? '';
        if (!fresh) { send('/api/login', { username, password }); return; }
        if (password !== (typed.again ?? '')) { fault = t('passwordsDiffer'); draw(); return; }
        const by = code || codeOf(typed.code ?? '');
        send('/api/register', { username, password, agreed: true, ...(by ? { code: by } : {}) });
      } },
      fresh && !code && !open && field(['Your invitation', 'Приглашение'], 'code', { autocomplete: 'off', spellcheck: 'false' }, ['The link the owner of this world sent you.', 'Ссылка, которую прислал владелец мира.']),
      field(['Name to sign in with', 'Имя для входа'], 'username', { autocomplete: 'username', maxlength: 30, spellcheck: 'false', autocapitalize: 'none' }, fresh ? ['The owner sees it. In the world you can go by another name.', 'Его видит владелец мира. В самом мире можно назваться иначе.'] : undefined),
      field(['Password', 'Пароль'], 'password', { type: 'password', maxlength: 200, minlength: fresh ? 10 : undefined, autocomplete: fresh ? 'new-password' : 'current-password' }, fresh ? ['At least 10 characters. Take one you use nowhere else.', 'Не короче 10 знаков. Возьмите такой, какого больше нигде нет.'] : undefined),
      fresh && field(['Password again', 'Пароль ещё раз'], 'again', { type: 'password', maxlength: 200, autocomplete: 'new-password' }),
      fresh && h('div', { class: 'told' }, tell(TOLD)),
      fresh && h('label', { class: 'check' }, agreed, h('span', null, tell(['I am 16 or older and agree to this.', 'Мне есть 16 лет, и я согласен с этим.']))),
      h('p', { class: 'fault', role: 'alert' }, fault),
      h('button', { class: 'btn primary', type: 'submit', disabled: busy || fresh && !!short.stop }, tell(fresh ? ['Register', 'Зарегистрироваться'] : ['Sign in', 'Войти'])))];
  };

  /** Signed in: who they are there, whether the door is open, and the way in. */
  const waiting = (): Child => {
    const p = s.players as PlayersInfo, g = p.guest, rights = g?.rights ?? [], dead = (g?.againWall ?? 0) > Date.now() ? g!.againWall! : 0, open = p.door.open && !dead, above = rights.includes('see') || rights.includes('all');
    const mins = Math.max(1, Math.ceil((dead - Date.now()) / 60_000));
    return [head(open ? 'Centoria' : dead ? tell(['A life has ended', 'Жизнь окончена']) : tell(['The door is shut', 'Дверь закрыта'])),
      said && h('p', { class: 'said' }, tell(said)),
      dead ? h('p', null, tell(['The one you were has died and stays dead in this world. You can begin another life in {n}.', 'Тот, кем вы были, умер, и в этом мире это навсегда. Другую жизнь можно начать через {n}.']).replace('{n}', () => accusative(some(mins, 'minute'))))
        : !open && [h('p', null, whyShut(p.door)), h('p', { class: 'note' }, lastOpen(p.door), ' ', tell(['This page looks by itself and tells you when it opens.', 'Страница сама следит и скажет, когда она откроется.']))],
      open && waited && h('p', { class: 'said', role: 'status' }, tell(['The door is open now.', 'Дверь открыта.'])),
      !self && !looked && h('div', { class: 'me yet' }),
      self && h('div', { class: 'me' }, portrait(self.look, yearsAt(self.look.blood, self.years), 72), h('div', null, h('b', null, self.name), h('span', { class: 'note' }, g?.someone
        ? tell(['You come back as the same person, near where you left.', 'Вы вернётесь тем же человеком, рядом с местом, откуда ушли.'])
        : tell(['You will arrive on foot at the edge of a village. Nobody there knows you yet.', 'Вы придёте пешком к окраине деревни. Там вас ещё никто не знает.'])),
        !g?.someone && btn(tell(['Choose name and looks', 'Выбрать имя и облик']), () => { void whoAmI({ inside: () => true, on: () => [], kept: (v) => { self = v; }, enter: () => {}, opened: () => {}, closed: () => { if (!gone) draw(); } }).catch((e: unknown) => { fault = messageOf(e); draw(); }); }))),
      rights.length > 0 && h('div', { class: 'given' }, h('span', { class: 'note' }, tell(['The owner lets you:', 'Владелец разрешил вам:'])), ' ', rights.map((r) => [tag(r === 'all' ? tell(['Everything the owner can do in the world', 'Всё, что может сам владелец']) : tell(RIGHT[r].name), 'wait'), ' '])),
      honest(),
      h('p', { class: 'note' }, tell(['Players near you hear your voice while you speak. Headphones keep it free of echo.', 'Пока вы говорите, игроки рядом слышат ваш голос. В наушниках не будет эха.'])),
      h('p', { class: 'fault', role: 'alert' }, fault),
      h('button', { class: 'btn primary', type: 'button', disabled: !open || busy || !!short.stop, onclick: () => o.enter(s, false) }, tell(['Come in', 'Войти в мир'])),
      above && h('button', { class: 'btn above', type: 'button', onclick: () => o.enter(s, true) }, tell(['Look from above', 'Посмотреть сверху'])),
      h('div', { class: 'doorfoot' }, h('span', { class: 'note' }, tell(['Signed in as {n}', 'Вы вошли как {n}']).replace('{n}', () => s.username ?? '')), link(tell(['Sign out', 'Выйти']), () => { self = null; fresh = false; send('/api/logout', {}); }))];
  };
  const draw = (): void => { shown = JSON.stringify([s.signedIn, s.players]); fill(card, s.signedIn && s.players?.guest ? waiting() : form()); };

  const poll = (): void => {
    if (gone || busy || document.hidden) return;
    void get<SessionInfo>('/api/session').then((v) => {
      if (gone || busy) return;
      const was = s.players?.door.open, half = !s.signedIn && !v.signedIn && (Object.keys(typed).length > 0 || card.contains(document.activeElement));
      if (s.signedIn && !v.signedIn) { self = null; fresh = false; said = ['You were signed out.', 'Вы вышли из учётной записи.']; }
      s = v;
      if (s.signedIn && was === false && s.players?.door.open) { waited = true; said = undefined; }
      if (!s.players?.door.open) waited = false;
      markGuest(o.ui, s.players);
      const dying = (s.players?.guest?.againWall ?? 0) > Date.now();
      if (half || document.querySelector('.selfpage') || !dying && shown === JSON.stringify([s.signedIn, s.players]) && !waited) return;
      draw();
    }, () => { /* The next look tells more. */ });
  };
  const timer = window.setInterval(poll, 4000);
  markGuest(o.ui, s.players);
  host.appendChild(root);
  draw();
  if (s.signedIn) void look().then(() => { if (!gone) draw(); });
  // A phone would open its keyboard over the page before anybody has read it.
  if (KIND === 'desk') card.querySelector('input')?.focus();
  return () => { gone = true; window.clearInterval(timer); root.remove(); };
}

/** A strip over the world with the time that is left before everybody is led out. */
export class Farewell {
  root = h('div', { class: 'farewell glass', role: 'alert', hidden: true });
  private timer = 0;
  tell(m: Extract<DoorMessage, { state: 'closing' }>): void {
    window.clearInterval(this.timer);
    const until = Date.now() + m.inMs, why: Pair = m.why === 'pace' ? ['The owner wants to change the pace of time.', 'Владелец хочет сменить ход времени.'] : m.why === 'paused' ? ['Time has stopped.', 'Время остановилось.'] : ['The owner is shutting the door.', 'Владелец закрывает дверь.'];
    const line = h('p', { class: 'note' }), tick = (): void => { const left = Math.ceil((until - Date.now()) / 1000); line.textContent = left > 0 ? tell(['You have {n} to say goodbye. Then you walk off, and the world is saved.', 'У вас {n}, чтобы попрощаться. Потом вы уйдёте, и мир сохранится.']).replace('{n}', () => some(left, 'second')) : tell(['You are walking off.', 'Вы уходите.']); };
    tick();
    this.timer = window.setInterval(tick, 500);
    fill(this.root, icon('door'), h('div', null, h('b', null, tell(why)), line));
    this.root.hidden = false;
  }
  clear(): void { window.clearInterval(this.timer); this.root.hidden = true; }
}
