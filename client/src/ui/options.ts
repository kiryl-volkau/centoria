import { carried } from '../audio/chrome.ts';
import type { Prefs, Quality, Settings } from '../settings.ts';
import { h, type Child } from './dom.ts';
import { googled, hereRow, modelRow } from './hearing.ts';
import { t, type Word } from './words.ts';

export interface Abilities { /** Every animal is somebody here. */ animals?: boolean; listening?: boolean; speaking?: boolean; live?: boolean; /** There is a place for the dead. */ beyond?: boolean; /** The seed of an endless land, for whoever may open its map. */ land?: string; /** Other people may come in person, and this is the owner's page. */ players?: boolean; /** This page is a player's. */ guest?: boolean; /** Whoever turns sixteen receives something at the church. */ rite?: boolean; /** Things nobody thought of beforehand can happen, and this is the owner's page. */ strange?: boolean; /** There was an age before this one. */ oldAge?: boolean }

/** Everything that belongs to this window and not to the world. Shared by the Keeper's panel and the visitor's pause page. */
export function options(prefs: Prefs, can: Abilities, inside: boolean): Child {
  const s = prefs.value, model = modelRow(() => prefs.value.captionLang, prefs, can.guest), here = hereRow(prefs, can.guest);
  const pick = <K extends keyof Settings>(label: Word, key: K, among: [Settings[K] & string, string][], note?: string): HTMLElement => {
    const q = h('select', { onchange: () => { prefs.set({ [key]: q.value } as unknown as Partial<Settings>); model.draw(); here.draw(); } }, among.map(([v, text]) => h('option', { value: v }, text)));
    q.value = s[key] as string;
    return h('label', { class: 'field' }, h('span', null, t(label)), q, note && h('div', { class: 'hint' }, note));
  };
  const slide = (label: Word, key: 'volume' | 'voices' | 'nature' | 'life' | 'text' | 'look', min: number, max: number, late = false): HTMLElement => {
    const q = h('input', { type: 'range', min, max, step: 0.05, value: s[key], [late ? 'onchange' : 'oninput']: () => prefs.set({ [key]: Number(q.value), ...(key === 'volume' ? { muted: false } : {}) }) });
    return h('label', { class: 'field slide' }, h('span', null, t(label)), q);
  };
  const tick = (label: Word, key: 'captions' | 'original' | 'bob' | 'muted' | 'interpret' | 'calm'): HTMLElement => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s[key], onchange: (e: Event) => prefs.set({ [key]: (e.currentTarget as HTMLInputElement).checked }) }), h('span', null, t(label)));
  const group = (title: Word, ...c: Child[]): HTMLElement => h('fieldset', { class: 'opts' }, h('legend', null, t(title)), c);
  // Off until somebody ticks it, and never offered where it is not there.
  const google = carried() && h('div', { class: 'field' }, h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: s.ear === 'google', onchange: (e: Event) => { prefs.set({ ear: (e.currentTarget as HTMLInputElement).checked ? 'google' : 'here' }); model.draw(); here.draw(); } }), h('span', null, t('googleTitle'))), h('div', { class: 'hint' }, t('googleWhat')));
  const tongues: ['en' | 'ru', string][] = [['en', 'English'], ['ru', 'Русский']];
  return h('div', { class: 'options' },
    group('optHearing',
      tick('optCaptions', 'captions'), tick('optOriginal', 'original'),
      pick('optCaptionLang', 'captionLang', tongues, s.captionLang === 'ru' ? t('optCaptionRu') : undefined),
      pick('optSpeak', 'speak', [['own', t('speakOwn')], ['en', 'English'], ['ru', 'Русский'], ['off', t('speakOff')]], can.speaking === false ? t('noVoices') : undefined)),
    group('optTalking', tick('optInterpret', 'interpret'), pick('optSend', 'send', [['now', t('sendNow')], ['check', t('sendCheck')]], can.listening === false && !googled(s) ? t('noListening') : undefined), h('p', { class: 'note' }, t('optOpenMic')), here.root, google, model.root),
    group('optSound', s.soundsMoved && h('p', { class: 'note' }, t('soundsMoved')), tick('optMuted', 'muted'), tick('optCalm', 'calm'), slide('volume', 'volume', 0, 1), slide('volVoices', 'voices', 0, 1), slide('volNature', 'nature', 0, 1), slide('volLife', 'life', 0, 1)),
    group('optWindow',
      pick('optLang', 'lang', tongues),
      pick('optQuality', 'quality', (['low', 'medium', 'high'] as Quality[]).map((q) => [q, t(q)])),
      slide('optText', 'text', 0.85, 1.5, true), inside && slide('optLook', 'look', 0.3, 2.5), inside && tick('optBob', 'bob')));
}
