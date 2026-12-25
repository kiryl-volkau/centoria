import { carried } from '../audio/chrome.ts';
import { get, messageOf, post, type Session } from '../net/api.ts';
import type { SystemView } from '../../../shared/api.ts';
import type { Prefs, Settings, Tongue } from '../settings.ts';
import { fill, h } from './dom.ts';
import { serverText, t, type Word } from './words.ts';

type Known = Pick<Session, 'hears' | 'fetching' | 'unfetched' | 'lacks' | 'real' | 'live'>;
let known: Known = {}, timer = 0;
const rows = new Set<() => void>();

/** What the server last said about the spoken languages this computer understands. */
export function learn(s: Partial<Session>): void {
  known = { hears: s.hears, fetching: s.fetching, unfetched: s.unfetched, lacks: s.lacks, real: s.real, live: s.live };
  for (const draw of [...rows]) draw();
  if (known.fetching && !timer) timer = window.setTimeout(() => { timer = 0; void get<Session>('/api/session').then((n) => { if (n.signedIn) learn(n); }, () => learn(known)); }, 2000);
}
export const hears = (l: Tongue): 'ready' | 'missing' | 'unsupported' | undefined => known.hears?.[l];
export const fetching = (): boolean => known.fetching !== undefined;

const EARS: Record<string, Word> = { listen_preparing: 'lackListenPreparing', listen_system: 'lackListenSystem', listen_tools: 'lackListenTools', listen_failed: 'lackListenFailed', listen_command: 'lackListenCommand' };
const PAID: Record<string, Word> = { live_refused: 'lackLiveRefused', live_unpaid: 'lackLiveUnpaid', live_spent: 'lackLiveSpent', live_away: 'lackLiveAway', live_file: 'lackLiveFile' };
/** Why no spoken word can be understood at all, with what helps. */
export function deaf(): string { const k = known.lacks?.find((x) => x in EARS); return t(k ? EARS[k] : 'noListening'); }
export const isDeaf = (): boolean => !!known.lacks?.some((x) => x in EARS);
/** Everything that keeps the visitor from hearing people and being understood by them, apart from recognition, which has its own offer. */
export function lacking(s: Settings): string[] {
  const l = known.lacks ?? [], has = (k: string): boolean => l.includes(k), out: Word[] = [];
  if (s.muted || !s.volume || !s.voices) out.push('lackSound'); else if (s.speak === 'off') out.push('lackSpeak'); else if (has('voices_none')) out.push('lackVoices'); else {
    // Where people speak languages of ours, their own words are nothing to be explained.
    if (s.speak === 'own') { if (!known.real) out.push('lackOwn'); } else if (has(`voice_${s.speak}`)) out.push(s.speak === 'ru' ? 'lackVoiceRu' : 'lackVoiceEn');
    if (has('voice_failed')) out.push('lackVoiceFailed');
  }
  if (has('translator') && known.real) out.push('lackBetween'); else if (has('translator') && (s.captionLang === 'ru' || s.speak === 'ru')) out.push('lackTranslator');
  for (const k of l) if (k in PAID) out.push(PAID[k]);
  return out.map((w) => t(w));
}
/** Asks the server again before anything is said about it. */
export const look = (): Promise<void> => get<Session>('/api/session').then((n) => { if (n.signedIn) learn(n); }, () => {});
const told = new Map<string, number>();
/** What keeps them from it and was not said in the last ten minutes. */
export const unsaid = (s: Settings): string | undefined => lacking(s).find((x) => performance.now() - (told.get(x) ?? -1e9) > 600_000);
export const said = (x: string): void => { told.set(x, performance.now()); };
/** A sentence stayed silent. Gives the reason, each one once in ten minutes. */
export async function unheard(prefs: Prefs): Promise<string | undefined> {
  await look();
  const why = unsaid(prefs.value);
  if (why) said(why);
  return why;
}

/** What the paid voice is, what it costs, whether it is on and how to change that. The key itself never comes near the page. */
function liveRow(): HTMLElement {
  const root = h('div', { class: 'model' });
  let seen = false;
  const draw = async (): Promise<void> => {
    if (root.isConnected) seen = true; else if (seen) return;
    const l = await get<SystemView>('/api/keeper/system').then((v) => v.voice.live, () => undefined), left = l && Math.max(0, Math.floor(l.minutes - l.usedMinutes));
    if (l) fill(root, h('p', null, h('b', null, t('liveTitle'))), h('p', { class: 'note' }, t('liveWhat'), ' ', t('liveCost')),
      h('p', null, !l.configured ? t('liveOff') : l.ready ? t('liveOn', { left: left!, all: l.minutes }) : t('liveStuck', { why: serverText(l.detail), left: left!, all: l.minutes })), h('code', null, 'pnpm voice 60'));
    window.setTimeout(() => void draw(), 5000);
  };
  void draw();
  return root;
}

/** The visitor chose the recogniser of Google Chrome, and this browser has it. */
export const googled = (s: Settings): boolean => s.ear === 'google' && carried();
/** Google Chrome's own recogniser as a choice, with where the sound then goes. Nothing in browsers without it. */
export function googleRow(prefs: Prefs, chosen: () => void): HTMLElement | false {
  return carried() && h('div', { class: 'model' }, h('button', { class: 'btn small', type: 'button', onclick: () => { prefs.set({ ear: 'google' }); chosen(); } }, t('googleOn')), h('small', null, t('googleWhat')));
}

/** That nobody needs Google here, where the computer of the world knows the language itself. Nothing while the paid voice listens. */
export function here(s: Settings, guest: boolean): string | undefined {
  const ru = s.captionLang === 'ru';
  if (isDeaf() || known.live || hears(s.captionLang) !== 'ready') return undefined;
  return t(guest ? (ru ? 'hereGuestRu' : 'hereGuestEn') : googled(s) ? (ru ? 'hereTooRu' : 'hereTooEn') : ru ? 'hereRu' : 'hereEn');
}
export function hereRow(prefs: Prefs, guest = false): { root: HTMLElement; draw(): void } {
  const root = h('p', { class: 'note' });
  let seen = false;
  const draw = (): void => { if (root.isConnected) seen = true; else if (seen) { rows.delete(draw); return; } const text = here(prefs.value, guest); root.hidden = !text; root.textContent = text ?? ''; };
  rows.add(draw);
  draw();
  return { root, draw };
}

/** Offers the system's own model for a spoken language, and follows it until it is there. Nothing is fetched without the click. */
export function modelRow(lang: () => Tongue, /** Also says what else is missing. */ all?: Prefs, /** Only the owner can have a model fetched or pay for a voice. */ guest = false): { root: HTMLElement; draw(): void } {
  const live = all && !guest ? liveRow() : null, root = h('div', { class: 'model', role: 'status' }), clock = h('span', { class: 'since' });
  let was = '', wanted = false, seen = false, fault = '';
  const ask = (): void => { wanted = true; fault = ''; post<Session>('/api/keeper/listen-model', { language: lang() }).then(learn, (e: unknown) => { fault = messageOf(e); draw(); }); };
  const draw = (): void => {
    if (root.isConnected) seen = true; else if (seen) { rows.delete(draw); return; }
    const l = lang(), ru = l === 'ru', on = known.fetching, other = !!all && googled(all.value), state = other ? 'ready' : hears(l);
    if (on) { wanted = true; const s = Math.max(0, Math.round((Date.now() - on.sinceWall) / 1000)); clock.textContent = ` ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
    const others = all ? [...(isDeaf() && !other ? [deaf()] : []), ...lacking(all.value)] : [], rest = others.map((x) => h('p', { class: 'note' }, x));
    const key = `${l}|${state}|${other}|${on?.language ?? ''}|${known.unfetched ?? ''}|${fault}|${wanted}|${others.join('|')}`;
    if (key === was) return;
    was = key;
    if (on) { fill(root, h('p', null, h('i', { class: 'busy', 'aria-hidden': 'true' }), t(on.language === 'ru' ? 'modelComingRu' : 'modelComingEn'), clock), rest); return; }
    if (state === 'ready') { fill(root, wanted && !other && h('p', null, t(ru ? 'modelHereRu' : 'modelHereEn')), rest); return; }
    if (state !== 'missing') { fill(root, rest); return; }
    fill(root, h('p', null, fault || t(known.unfetched === l ? 'modelFailed' : ru ? 'modelMissingRu' : 'modelMissingEn')),
      !guest && [h('button', { class: 'btn small primary', type: 'button', onclick: ask }, t('modelGet')), h('small', null, t('modelNote'))], rest);
  };
  rows.add(draw);
  draw();
  return { root: live ? h('div', { class: 'model' }, root, live) : root, draw };
}
