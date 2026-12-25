import type { Limits, SystemView } from '../../../shared/api.ts';
import type { MindProfile } from '../../../shared/mind.ts';
import { DAY } from '../../../shared/units.ts';
import { messageOf, post } from '../net/api.ts';
import { block, btn, empty, facts, now, tag } from './bits.ts';
import { fill, h, type Child } from './dom.ts';
import { googled } from './hearing.ts';
import { options } from './options.ts';
import { allMinds, mindsBlock } from './minds.ts';
import type { Page } from './panel.ts';
import { bytes, count, paceText, serverText, some, span, standText, t, tell, wallText, type Word } from './words.ts';

const seen = (key: string): boolean => { try { return localStorage.getItem(`centoria.seen.${key}`) === '1'; } catch { return false; } };
const remember = (key: string): void => { try { localStorage.setItem(`centoria.seen.${key}`, '1'); } catch { /* Shown again next time. */ } };

const STATE: Record<SystemView['services'][number]['state'], [Word, string]> = { running: ['stRunning', 'good'], starting: ['stStarting', 'wait'], stopped: ['stStopped', ''], unavailable: ['stUnavailable', 'bad'], degraded: ['stDegraded', 'wait'] };
const LOCAL: Record<SystemView['local']['state'], [Word, string]> = { ready: ['stReady', 'good'], starting: ['stStarting', 'wait'], missing: ['stMissing', 'bad'], off: ['stOff', ''] };

const HELD: Record<NonNullable<SystemView['cloud']['held']>['why'], Word> = { plan: 'heldPlan', plan_unknown: 'heldPlanUnknown', pace: 'heldPace', five: 'heldFive', run: 'heldRun', away: 'heldAway' };
type ClockView = SystemView['clock'];
/** A world keeps the name it was given. One that was given none is called so in the language of the page. */
const called = (name: string): string => (name === 'A new world' ? tell(['A new world', 'Новый мир']) : name);
const bare = ({ model, effort }: MindProfile): MindProfile => ({ model, effort });

type Field = { el: HTMLElement; read(): number };
const number = (label: string, value: number | null, min: number, max: number, hint?: string): Field => {
  const i = h('input', { type: 'number', min, max, step: 1, inputmode: 'numeric', value: value ?? '' });
  return { el: h('label', { class: 'field' }, h('span', null, label), i, hint && h('div', { class: 'hint' }, hint)), read: () => Math.min(max, Math.max(min, Math.round(Number(i.value) || 0))) };
};

export function system(p: Page): Child {
  // Only this window is a player's. Everything else on this page stays with the owner.
  if (p.can().guest) return block(t('thisWindow'), options(p.prefs, p.can(), false));
  const root = h('div', { oninput: (e: Event) => { if ((e.target as Element).closest('form')) root.setAttribute('data-edited', ''); } });
  // Drawn on its own, so that it does not lose what is being typed whenever the page is drawn again.
  const minds = mindsBlock(p);
  let cloudOpen = false, tuneOpen = false;
  const draw = (v: SystemView): void => { const y = root.parentElement?.parentElement?.scrollTop ?? 0; root.removeAttribute('data-edited'); fill(root, view(v)); const box = root.closest('.scroll'); if (box) box.scrollTop = y; };
  const act = (path: string, body: unknown, said?: string): void => { post<SystemView>(path, body).then((v) => { draw(v); if (said) p.toast(said); }, (e: unknown) => p.toast(messageOf(e))); };

  /** Who is thinking, and who would. While time stands still nobody is. */
  const minding = (c: ClockView): string => { const now = c.state === 'paused' ? 0 : c.thinking ?? c.decisionsWaiting, rest = Math.max(0, c.decisionsWaiting - now); return (now ? ' ' + t('thinkingCount', { people: some(now, 'person') }) : '') + (rest ? ' ' + t(c.state === 'paused' ? 'thinkingLater' : 'thinkingNext', { people: some(rest, 'person') }) : ''); };

  // Models on this computer come first: they are what the people think with every day.
  const local = (v: SystemView): HTMLElement => {
    const l = v.local, on = new Set(l.enabled), busy = number(t('localAtOnce'), v.limits.localConcurrency, 1, 16);
    return block(t('localMinds'), h('p', null, tag(t(LOCAL[l.state][0]), LOCAL[l.state][1]), ' ', serverText(l.detail)),
      l.models.length ? l.models.map((m) => h('label', { class: 'check switch' }, h('input', { type: 'checkbox', role: 'switch', checked: on.has(m.model), onchange: (e: Event) => { if ((e.currentTarget as HTMLInputElement).checked) on.add(m.model); else on.delete(m.model); act('/api/keeper/minds/local', { models: [...on] }, on.size ? t('localSaved') : t('localNone')); } }), h('span', null, m.label, !m.label.includes(m.model) && h('small', { class: 'note' }, ` ${m.model}`)))) : empty(t('noLocalModels')),
      l.models.length > 0 && !on.size && h('p', { class: 'note' }, t('localNoneNote')),
      h('form', { class: 'inline', onsubmit: (e: Event) => { e.preventDefault(); act('/api/keeper/limits', { localConcurrency: busy.read() } satisfies Partial<Limits>, t('saved')); } }, busy.el, h('button', { class: 'btn small', type: 'submit' }, t('save'))),
      h('p', { class: 'note' }, t('localAtOnceHint'), ' ', t('localNote'), minding(v.clock)));
  };

  /** Everything into the cloud in one step, and afterwards whether it works and what happens while it does not. */
  const whole = (v: SystemView): Child => {
    const { roles, offer, catalog, manageUrl } = v.provider, { held, limits: would } = v.cloud;
    const name = (m: MindProfile): string => `${catalog.find((x) => x.model === m.model)?.label ?? m.model}, ${m.effort}`, who = (r: { quick: MindProfile; strong: MindProfile }, l: SystemView['cloud']['limits']): HTMLElement => facts([...(v.wits ? [[tell(['Who thinks', 'Кто думает']), tell(['everybody with the mind they were born with', 'каждый умом, данным от рождения'])] as const, [tell(['Small work around it', 'Мелкая работа вокруг']), name(r.quick)] as const] : [[t('roleQuick'), name(r.quick)] as const, [t('roleStrong'), name(r.strong)] as const]), [t('cloudLimit'), t('cloudLimitLine', { n: count(l.decisionsPer5h) })], [t('cloudWhole'), t('cloudWholeLine', { n: count(l.decisionsPerRun), k: count(l.tokensPerRun) })]]);
    if (!v.cloud.on || !roles) return v.provider.state !== 'not_connected' && offer && h('div', { class: 'private plain' }, h('h3', null, t('cloudAll')), h('p', { class: 'note' }, t('cloudAllNote')), who(offer, would),
      h('div', { class: 'acts' }, btn(t('cloudMove'), () => act('/api/keeper/minds/cloud', { on: true, quick: bare(offer.quick), strong: bare(offer.strong) }, t('cloudMoved')), 'primary')), h('p', { class: 'note' }, t('cloudConsent')));
    const why = held && h('p', null, h('b', null, t(HELD[held.why])), held.untilWall !== undefined && ` ${t(held.why === 'five' || held.why === 'plan' ? 'heldUntil' : 'heldTry', { time: wallText(held.untilWall) })}`, ` ${t(v.limits.standIn ? 'heldLocal' : 'heldHabit')}`);
    return [why, who(roles, v.limits), h('label', { class: 'check switch' }, h('input', { type: 'checkbox', role: 'switch', checked: !!v.limits.standIn, onchange: (e: Event) => act('/api/keeper/limits', { standIn: (e.currentTarget as HTMLInputElement).checked } satisfies Partial<Limits>, t('saved')) }), h('span', null, t('standIn'))),
      h('div', { class: 'acts' }, (held?.why === 'plan' || held?.why === 'plan_unknown') && manageUrl && /^https:\/\//.test(manageUrl) && h('a', { class: 'btn small primary', href: manageUrl, target: '_blank', rel: 'noopener noreferrer' }, t('manageUsage')), btn(t('cloudBack'), () => act('/api/keeper/minds/cloud', { on: false }, t('cloudIsBack'))))];
  };

  const cloud = (v: SystemView): HTMLElement => {
    const s = v.provider, l = v.limits, u = v.usage, on = s.state === 'connected' || s.state === 'limited' || s.state === 'needs_attention', chosen = new Map(s.approved.map((m) => [m.model, m.effort]));
    let tune: HTMLDetailsElement; const manage = s.manageUrl && /^https:\/\//.test(s.manageUrl) ? s.manageUrl : null;
    const usage = (cls: string): HTMLElement | null => (manage ? h('a', { class: cls, href: manage, target: '_blank', rel: 'noopener noreferrer' }, t('manageUsage')) : null);
    const connect = h('button', {
      class: 'btn small', type: 'button', onclick: () => {
        // The tab opens inside the click, or the browser would block it once the address arrives.
        const tab = window.open('about:blank', '_blank');
        connect.disabled = true;
        connect.blur();
        post<{ openUrl: string }>('/api/keeper/provider/connect').then((r) => {
          if (!/^https:\/\//.test(r.openUrl)) throw new Error(t('badAddress'));
          if (tab) { tab.opener = null; tab.location.replace(r.openUrl); } else window.open(r.openUrl, '_blank', 'noopener,noreferrer');
          p.toast(t('finishInTab'));
        }).catch((e: unknown) => { tab?.close(); p.toast(messageOf(e)); }).finally(() => { connect.disabled = false; });
      },
    }, t('continueWith'));
    const picks = s.catalog.map((m) => {
      const use = h('input', { type: 'checkbox', checked: chosen.has(m.model) }), effort = h('select', { 'aria-label': t('effortFor', { model: m.label }) }, m.efforts.map((e) => h('option', { value: e }, e)));
      effort.value = chosen.get(m.model) ?? (m.efforts.includes('low') ? 'low' : m.efforts[0] ?? '');
      return { model: m.model, use, effort, row: h('div', { class: 'check' }, h('label', { class: 'check grow' }, use, h('span', null, m.label)), !v.wits && effort) };
    });
    const notice = s.state === 'connected' && !seen('plan') && h('div', { class: 'private plain' }, h('h3', null, t('planTitle')), h('p', { class: 'note' }, t('planNote')), h('div', { class: 'acts' }, btn(t('gotIt'), () => { remember('plan'); notice && notice.remove(); }, 'primary')));
    const a = number(t('perRun'), l.decisionsPerRun, 0, 1e9), b = number(t('per5h'), l.decisionsPer5h, 0, 1e9), c = number(t('tokensRun'), l.tokensPerRun, 0, 1e12), d = number(t('atOnce'), l.concurrentDecisions, 1, 12);
    const box = h('details', { class: 'block', open: on || cloudOpen, ontoggle: () => { cloudOpen = box.open; } }, h('summary', null, h('h3', null, t('cloudMinds')), tag(t(v.cloud.on ? 'cloudIsOn' : on ? 'connected' : 'stOff'), v.cloud.held ? 'wait' : on ? 'good' : '')),
      whole(v), notice, !v.cloud.on && h('p', { class: 'note' }, t('cloudNote')),
      v.cloud.on && s.state !== 'needs_attention' ? null : s.state === 'limited' ? h('p', null, h('b', null, t('limitReached')), ' ', serverText(s.detail), s.retryAtWall !== undefined && ` ${t('triesAgain', { time: wallText(s.retryAtWall) })}`) : h('p', null, serverText(s.detail)),
      on ? [
        h('p', { class: 'note gap' }, t('usingPlan'), s.account && `, ${s.account}`),
        h('div', { class: 'acts' }, s.state === 'needs_attention' && connect, usage('btn small'), btn(t('disconnect'), () => act('/api/keeper/provider/disconnect', {}, t('disconnected')))),
        tune = h('details', { class: 'block', open: tuneOpen, ontoggle: () => { tuneOpen = tune.open; } }, h('summary', null, h('h4', null, t('cloudTune'))), h('h4', null, t('cloudModels')),
        picks.length ? [picks.map((x) => x.row), h('div', { class: 'acts' }, btn(t('approve'), () => { const approved: MindProfile[] = v.wits ? allMinds(s.catalog, new Set(picks.filter((x) => x.use.checked).map((x) => x.model))) : picks.filter((x) => x.use.checked).map((x) => ({ model: x.model, effort: x.effort.value as MindProfile['effort'] })); act('/api/keeper/provider/profiles', { approved }, t(approved.length ? 'approvedNow' : 'approvedNone')); }, 'primary'))] : empty(t('noCatalog')),
        h('form', { onsubmit: (e: Event) => { e.preventDefault(); act('/api/keeper/limits', { decisionsPerRun: a.read(), decisionsPer5h: b.read(), tokensPerRun: c.read(), concurrentDecisions: d.read() } satisfies Partial<Limits>, t('allowanceStarted')); } },
          h('h4', null, t('allowance')), (l.decisionsPerRun === 0 || l.decisionsPer5h === 0 || l.tokensPerRun === 0) && h('p', { class: 'note' }, t('allowanceZero')), a.el, b.el, c.el, d.el, h('div', { class: 'acts' }, h('button', { class: 'btn primary', type: 'submit' }, t('saveAllowance'))), h('p', { class: 'note' }, t('allowanceNote')))),
      ] : [h('p', { class: 'note gap' }, t('cloudOffer')), h('div', { class: 'acts' }, connect, usage('btn small'))],
      h('div', { class: 'gap' }, facts([[t('decisionsSoFar'), count(u.decisions)], [t('last5h'), count(u.last5hDecisions)], [t('tokensSoFar'), t('inOut', { in: count(u.tokensIn), out: count(u.tokensOut) })], u.perSimDay && [t('worldDay'), t('worldDayUse', { decisions: some(Math.round(u.perSimDay.decisions), 'decision'), tokens: count(Math.round(u.perSimDay.tokens)) })]])));
    return box;
  };

  const bounds = (v: SystemView): HTMLElement => {
    const l = v.limits, e = number(t('mostPeople'), l.maxPopulation, 1, 400);
    const days = h('input', { type: 'number', min: 0, step: 1, inputmode: 'numeric', placeholder: t('noStopDate'), value: l.stopAtT === null ? '' : Math.max(0, Math.ceil((l.stopAtT - v.clock.t) / DAY)) });
    const hours = h('input', { type: 'number', min: 0, step: 0.5, inputmode: 'decimal', placeholder: t('noTimeLimit'), value: l.stopAtWall === null ? '' : Math.max(0, Math.round((l.stopAtWall - Date.now()) / 360_000) / 10) });
    return block(t('bounds'), h('form', { onsubmit: (ev: Event) => {
      ev.preventDefault();
      act('/api/keeper/limits', { maxPopulation: e.read(), stopAtT: days.value === '' ? null : Math.max(0, Math.round(now(p) + Number(days.value) * DAY)), stopAtWall: hours.value === '' ? null : Math.round(Date.now() + Number(hours.value) * 3_600_000) } satisfies Partial<Limits>, t('saved'));
    } }, e.el, h('label', { class: 'field' }, h('span', null, t('pauseAfterDays')), days), h('label', { class: 'field' }, h('span', null, t('pauseAfterHours')), hours), h('div', { class: 'acts' }, h('button', { class: 'btn small', type: 'submit' }, t('save')))));
  };

  const view = (v: SystemView): Child => {
    const moving = v.services.some((s) => s.state === 'starting'), up = v.services.some((s) => s.state === 'running' || s.state === 'degraded');
    return [
      block(t('time'), h('p', null, v.clock.state === 'paused' ? `${t('paused')}. ${standText(v.clock.limiter, v.clock.detail)}` : paceText(v.clock.rate)), h('p', { class: 'note' }, t('aliveCount', { people: some(v.clock.living, 'person') }))),
      v.provider.state !== 'not_connected' && cloud(v), local(v), v.wits && minds, bounds(v),
      block(t('awayTitle'), h('label', { class: 'check switch' }, h('input', { type: 'checkbox', role: 'switch', checked: v.away.enabled, onchange: (e: Event) => act('/api/keeper/away', { enabled: (e.currentTarget as HTMLInputElement).checked }) }), h('span', null, t('awayOn'))), h('p', { class: 'note' }, t(v.away.enabled ? 'awayYes' : 'awayNo'), v.away.active && ` ${t('awayActive')}`)),
      block(t('voicesTitle'), facts([[t('voiceSpeaking'), tag(t(v.voice.synthesis ? 'stReady' : 'stUnavailable'), v.voice.synthesis ? 'good' : '')], [t('voiceHearing'), tag(t(v.voice.transcription ? 'stReady' : 'stUnavailable'), v.voice.transcription ? 'good' : '')]]), v.voice.detail && h('p', { class: 'note gap' }, serverText(v.voice.detail)), h('p', { class: 'note' }, t(googled(p.prefs.value) ? 'voicePrivacyGoogle' : v.voice.live?.ready ? 'voicePrivacyPaid' : 'voicePrivacy'))),
      block(t('computers'), v.services.length ? v.services.map((s) => h('div', { class: 'item' }, h('span', null, s.label, ' '), tag(t(STATE[s.state][0]), STATE[s.state][1]), s.detail && h('p', { class: 'note' }, serverText(s.detail)))) : empty(t('noServices')), h('div', { class: 'acts' }, btn(t('startThem'), () => act('/api/keeper/services', { running: true }, t('startingThem')), up || moving ? '' : 'primary'), btn(t('letSleep'), () => act('/api/keeper/services', { running: false }, t('goingToSleep'))))),
      block(t('food'), v.food.length ? facts(v.food.map((f) => [f.island, t('foodLine', { time: span(f.daysLeft * DAY), people: some(f.people, 'person') })] as const)) : empty(t('noFood'))),
      block(t('worldTitle'), facts([[t('worldName'), called(v.world.name)], v.board.name !== v.world.name && [t('boardName'), called(v.board.name)], [t('seed'), v.board.source === 'private' ? t('privateSeed') : v.board.seed], [t('foundedOn'), wallText(v.board.foundedWall)], [t('onDisk'), bytes(v.storage.dataBytes)], [t('freeDisk'), bytes(v.storage.freeBytes)], [t('lastCheckpoint'), v.checkpoints.length ? wallText(Math.max(...v.checkpoints.map((c) => c.atWall))) : t('noneYet')], [t('outside'), t('disabled')]]), h('div', { class: 'acts' }, btn(t('saveCheckpoint'), () => act('/api/keeper/checkpoint', {}, t('saved'))))),
      v.provider.state === 'not_connected' && cloud(v),
      block(t('thisWindow'), options(p.prefs, { listening: v.voice.transcription, speaking: v.voice.synthesis }, false), h('div', { class: 'acts' }, btn(t('signOut'), () => p.signOut()))),
    ];
  };
  return p.live<SystemView>('/api/keeper/system', (v) => { draw(v); return root; }, 5000);
}
