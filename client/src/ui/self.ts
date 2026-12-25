import type { Look } from '../../../shared/scene.ts';
import type { Power, PowerDraft, PowerEffect, VisitorSelf } from '../../../shared/visitor.ts';
import { get, messageOf, post, put } from '../net/api.ts';
import { cutOf, hairTone, skinTone } from '../people/body.ts';
import { figure } from '../people/figure.ts';
import { btn, chips, tag } from './bits.ts';
import { fill, h, icon, type Child } from './dom.ts';
import { openLayer } from './layer.ts';
import { asksWhat, byKey, called, describe, EFFECTS, effectName, freeKey, fresh, lasts, newId, number, ready, READY, setAsks, settings, type Dial, type Kind } from './powers.ts';
import { peopleName } from './peoples.ts';
import { afterwards, programPanel, watchWriting } from './program.ts';
import { inRussian, t, tell } from './words.ts';
import { raceIn, RACES, shapeOf, yearsAt } from '../../../shared/races.ts';

export interface SelfHost {
  /** True once there is a body in the world. */
  inside(): boolean;
  /** Ids of the powers that are switched on now. */
  on(): readonly string[];
  kept(self: VisitorSelf): void;
  /** Step into the world with this body. */
  enter(): void;
  /** The screen covers the world from here on, until closed is told. */
  opened(): void;
  closed(): void;
}
/** The name the server gives to whoever has not chosen one. */
const NAMELESS = 'A visitor';
const MOST = 40;
const SKINS = [0.12, 0.45, 0.66, 0.84, 1], HAIRS: readonly (readonly [hue: number, dark: number])[] = [[1, 0.16], [0.3, 0.36], [0.5, 0.72], [0.4, 0.97], [2, 0.3]];
const CLOTHES = ['#2f6f6a', '#8c3f33', '#39506f', '#6d6a3a', '#2b2b2f'], TRIMS = ['#d5ae65', '#f4ebd8', '#7da7b4', '#ab5338', '#20302f'];
/** From trousers to a long skirt. */
const CUTS = [0, 3, 2, 1];
const quoted = (s: string): string => (inRussian() ? `«${s}»` : `“${s}”`);
const css = (c: readonly number[]): string => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;
const nearest = (all: readonly number[], v: number): number => all.reduce((b, x, i) => (Math.abs(x - v) < Math.abs(all[b] - v) ? i : b), 0);
/** The part of a slider up to its knob is coloured. */
const filled = (q: HTMLInputElement): void => q.style.setProperty('--at', `${((Number(q.value) - Number(q.min)) / (Number(q.max) - Number(q.min))) * 100}%`);
const any = <T>(l: readonly T[]): T => l[Math.floor(Math.random() * l.length)];

function chance(s: VisitorSelf): Look {
  const [hairHue, hairDark] = any(HAIRS.slice(0, 4)), r = Math.random, bearded = s.seen === 'woman' ? 0 : r() < (s.seen === 'man' ? 0.6 : 0.3) ? 0.3 + r() * 0.7 : 0, over = any(['mantle', 'hood', 'sash', undefined, undefined] as const);
  return { seed: Math.floor(r() * 4294967295), skin: any(SKINS), hairHue, hairDark, hairStyle: Math.floor(r() * 8), eyeHue: r(), height: Math.round((1.55 + r() * 0.4) * 100) / 100, build: Math.round(r() * 100) / 100, garment: [any(CLOTHES), any(TRIMS)], beard: bearded, ...(over ? { over } : {}) };
}

/** The shortest and the tallest of their people, with a little to spare. */
const spanOf = (l: Look): [number, number] => { if (!l.blood) return [1.2, 2.3]; const s = shapeOf(l.blood); return [Math.max(1.1, Math.round((s.she[0] - 0.08) * 100) / 100), Math.round((s.he[1] + 0.12) * 100) / 100]; };
/** The same person as one of another people: as tall among them as before, with their hair and their clothes. */
function become(l: Look, people: string, she: boolean): void {
  const from = shapeOf(l.blood), to = RACES[people]!, k = she ? 'she' : 'he', part = Math.min(1, Math.max(0, (l.height - from[k][0]) / (from[k][1] - from[k][0])));
  if (people === 'human') delete l.blood; else l.blood = { [people]: 1 };
  l.height = Math.round((to.shape[k][0] + (to.shape[k][1] - to.shape[k][0]) * part) * 100) / 100; l.hairStyle = any(to.tint.styles[k]); l.garment = [...any(to.tint.garments)]; if (!to.shape.beard || she) l.beard = 0; else if (to.tint.beard > 0.9) l.beard = Math.max(l.beard, 0.7);
}
let open = false;
/** Who the visitor is and what they are able to do. Nothing changes until it is kept. */
export async function whoAmI(host: SelfHost): Promise<void> {
  if (open) return;
  open = true;
  let self: VisitorSelf;
  try { self = await get<VisitorSelf>('/api/visitor'); } catch (e) { open = false; throw e; }
  const inside = host.inside();
  let figureEnd = (): void => {}, gone = false, tick = 0;
  host.opened();
  openLayer('selfpage', t('whoAmI'), (close) => {
    const body = figure(t('whoAmI')), show = (): void => body.show(self.look, self.years);
    figureEnd = body.end;
    show();

    // Looks
    const slide = (label: () => string, min: number, max: number, step: number, value: number, set: (v: number) => void): HTMLElement => {
      const name = h('span', null, label()), q = h('input', { type: 'range', min, max, step, value, oninput: () => { set(Number(q.value)); name.textContent = label(); q.setAttribute('aria-valuetext', label()); filled(q); show(); } });
      filled(q);
      return h('label', { class: 'rg' }, name, q);
    };
    const swatches = (label: string, colours: string[], on: number, set: (i: number) => void): HTMLElement => {
      const all = colours.map((c, i) => h('button', { type: 'button', role: 'radio', 'aria-checked': i === on ? 'true' : 'false', 'aria-label': `${label} ${i + 1}`, style: `background:${c}`, onclick: () => { all.forEach((b, k) => b.setAttribute('aria-checked', k === i ? 'true' : 'false')); set(i); show(); } }));
      return h('div', { class: 'rg' }, h('span', null, label), h('div', { class: 'swatches', role: 'radiogroup', 'aria-label': label }, all));
    };
    const looks = h('section', { class: 'looks' });
    const drawLooks = (): void => {
      const l = self.look, name = h('input', { type: 'text', maxlength: 40, autocomplete: 'off', placeholder: t('nameless'), value: self.name === NAMELESS ? '' : self.name, oninput: () => { self.name = name.value.trim() || NAMELESS; } });
      const hair = HAIRS.findIndex(([a, b]) => Math.abs(a - l.hairHue) < 0.06 && Math.abs(b - l.hairDark) < 0.06), skin = nearest(SKINS, l.skin);
      fill(looks, h('h3', null, t('appearance')),
        h('label', { class: 'rg' }, h('span', null, t('selfName')), name),
        self.peoples?.length && h('div', { class: 'rg seen' }, h('span', null, tell(['People', 'Народ'])), chips(tell(['People', 'Народ']), ['human', ...self.peoples].map((k) => [k, peopleName(k)] as const), raceIn(l.blood), (v) => { become(l, v, self.seen !== 'man'); drawLooks(); show(); })),
        slide(() => t('selfAge', { n: Math.round(yearsAt(l.blood, self.years)) }), 18, 90, 1, self.years, (v) => { self.years = v; }),
        h('div', { class: 'rg seen' }, h('span', null, t('selfSeen')), chips(t('selfSeen'), [['', t('seenPerson')], ['woman', t('seenWoman')], ['man', t('seenMan')]] as const, self.seen ?? '', (v) => { if (v) self.seen = v; else delete self.seen; })),
        slide(() => t('selfHeight', { n: number(l.height) }), ...spanOf(l), 0.01, l.height, (v) => { l.height = v; }),
        slide(() => t('selfBuild'), 0, 1, 0.01, l.build, (v) => { l.build = v; }),
        swatches(t('selfSkin'), SKINS.map((s) => css(skinTone({ ...l, skin: s }))), Math.abs(SKINS[skin] - l.skin) < 0.09 ? skin : -1, (i) => { l.skin = SKINS[i]; }),
        swatches(t('selfHair'), HAIRS.map(([hairHue, hairDark]) => css(hairTone({ ...l, hairHue, hairDark }, 'adult'))), hair, (i) => { [l.hairHue, l.hairDark] = HAIRS[i]; }),
        slide(() => t('selfHairdo'), 0, 7, 1, l.hairStyle, (v) => { l.hairStyle = v; }),
        slide(() => t('selfBeard'), 0, 1, 0.01, l.beard, (v) => { l.beard = v; }),
        slide(() => t('selfCut'), 0, 3, 1, CUTS.indexOf(cutOf(l.seed)), (v) => { for (let i = 0; i < 400 && cutOf(l.seed) !== CUTS[v]; i++) l.seed = (l.seed + 1) % 4294967295; }),
        swatches(t('selfClothes'), CLOTHES, CLOTHES.indexOf(l.garment[0].toLowerCase()), (i) => { l.garment[0] = CLOTHES[i]; }),
        swatches(t('selfTrim'), TRIMS, TRIMS.indexOf(l.garment[1].toLowerCase()), (i) => { l.garment[1] = TRIMS[i]; }),
        h('div', { class: 'foot' }, btn(t('randomLook'), () => { const was = self.look.blood; self.look = chance(self); if (was) become(self.look, raceIn(was), self.seen !== 'man'); drawLooks(); show(); })));
    };

    // Powers
    const able = h('section', { class: 'able' }), fault = h('p', { class: 'fault', role: 'alert' });
    let wish = '', offering = !self.powers.length, answer: Child = null, busy = false;
    const say = h('p', { class: 'came', role: 'status', 'aria-live': 'polite' });
    const think = (): void => {
      const text = wish.trim();
      if (busy || text.length < 2) return;
      busy = true;
      answer = null;
      let stage = ''; const watched = watchWriting((s) => { stage = s; });
      const since = performance.now(), count = (): void => { if (busy) fill(say, h('i', { class: 'busy', 'aria-hidden': 'true' }), stage ? `${stage}, ${Math.round((performance.now() - since) / 1000)}` : t(performance.now() - since > 12_000 ? 'wishWaits' : 'wishBusy', { n: Math.round((performance.now() - since) / 1000) })); };
      drawAble();
      count();
      tick = window.setInterval(count, 500);
      post<PowerDraft>('/api/visitor/power', { text }).then((d) => {
        const missing = d.missing.map(quoted).join(', ');
        // An empty power would do nothing. It is told, not kept.
        if (!d.power.does.length && !d.power.program) { answer = t('wishNothing', { what: missing || quoted(text) }); return; }
        wish = '';
        const show = (): void => { answer = null; edit({ ...d.power, key: d.power.key && !self.powers.some((p) => p.key === d.power.key) ? d.power.key : freeKey(self.powers) }, true, missing && !d.power.program ? t('wishMissing', { what: missing }) : ''); };
        // Whoever is putting another one together by hand is not interrupted.
        if (editing) answer = h('span', null, t('wishReady', { name: d.power.name }), ' ', btn(t('wishLook'), show)); else if (!gone) show();
      }, (e: unknown) => { answer = messageOf(e); }).finally(() => { busy = false; watched.end(); window.clearInterval(tick); if (!gone && !editing) drawAble(); });
    };
    let editing = false;
    const drawAble = (): void => {
      editing = false;
      const on = host.on(), text = h('input', { type: 'text', maxlength: 600, autocomplete: 'off', placeholder: t('wishPlace'), 'aria-label': t('wishTitle'), value: wish, disabled: busy, oninput: () => { wish = text.value; }, onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); think(); } } });
      const full = self.powers.length >= MOST, go = btn(t('wishGo'), think, 'primary');
      go.disabled = busy || full;
      if (!busy) fill(say, answer);
      fill(able, h('h3', null, t('abilities')),
        h('div', { class: 'wish' }, h('b', null, t('wishTitle')), text, h('div', { class: 'acts' }, go, h('span', { class: 'note' }, t('wishNote'))), say),
        h('div', { class: 'list' },
          !self.powers.length && !offering && h('p', { class: 'note' }, t('noPowers')),
          byKey(self.powers).map((p) => h('div', { class: 'pw' }, h('kbd', { class: p.key ? '' : 'none' }, p.key ?? '·'), h('div', null, h('b', null, called(p)), h('small', null, describe(p))), on.includes(p.id) ? tag(t('isOn'), 'wait') : tag(t(lasts(p) ? 'isSwitch' : 'isOnce')), h('button', { class: 'btn icon quiet', type: 'button', 'aria-label': `${t('change')}: ${p.name}`, title: t('change'), onclick: () => edit(structuredClone(p), false, '') }, '✎'))),
          offering && h('div', { class: 'offered' }, h('p', { class: 'note' }, t('readyNote')), h('div', { class: 'chips' }, READY.map((r) => { const name = tell(r.name), had = self.powers.some((p) => called(p) === name); return h('button', { class: 'btn small', type: 'button', disabled: full, 'aria-pressed': had ? 'true' : 'false', title: describe({ ...ready(r) }), onclick: () => { if (had) self.powers = self.powers.filter((p) => p.name !== name); else { const p = ready(r), key = freeKey(self.powers); self.powers.push(key ? { ...p, key } : p); } drawAble(); } }, had ? '✓ ' : '+ ', name); })))),
        h('div', { class: 'acts more' }, h('button', { class: 'btn small', type: 'button', 'aria-pressed': offering ? 'true' : 'false', onclick: () => { offering = !offering; drawAble(); } }, t('readyOnes')), btn(`+ ${t('byHand')}`, () => edit({ id: newId(), name: '', key: freeKey(self.powers), does: [] }, true, ''))),
        full && h('p', { class: 'note' }, t('powersFull')),
        fault, foot);
      (able.querySelector('.offered') as HTMLElement | null)?.previousElementSibling?.scrollIntoView({ block: 'nearest' });
    };
    const keep = h('button', { class: 'btn primary', type: 'button', 'data-first': true, onclick: () => {
      keep.disabled = true;
      fault.textContent = '';
      put<VisitorSelf>('/api/visitor', self).then((s) => { host.kept(s); close(); if (!inside) host.enter(); }, (e: unknown) => { fault.textContent = messageOf(e); keep.disabled = false; });
    } }, t(inside ? 'keepSelf' : 'enterWorld'));
    const foot = h('div', { class: 'foot' }, h('button', { class: 'btn', type: 'button', onclick: close }, t('cancel')), keep);

    /** One power in full: its name, its key and everything it does. Used for a draft, by hand and for a later change. */
    const edit = (p: Power, isNew: boolean, note: string): void => {
      editing = true;
      const done = h('button', { class: 'btn primary', type: 'button' }, t(isNew ? 'addPower' : 'keepPower')), what = h('div', { class: 'does' }), sum = h('p', { class: 'note sum' });
      const name = h('input', { type: 'text', maxlength: 60, autocomplete: 'off', value: called(p), placeholder: t('powerNamePlace'), oninput: () => { p.name = name.value; } });
      const told = (): void => { sum.textContent = p.program ? '' : p.does.length ? describe(p) : t('powerEmpty'); done.disabled = !p.does.length && !p.program; };
      const drawDoes = (): void => {
        const add = h('select', { 'aria-label': t('addEffect'), onchange: () => { if (add.value) { p.does.push(fresh(add.value as Kind)); drawDoes(); } } }, h('option', { value: '' }, t(p.does.length || p.program ? 'addEffect' : 'firstEffect')), EFFECTS.filter(([k]) => k === 'make' || k === 'bestow' || k === 'gift' || !p.does.some((e) => e.kind === k)).map(([k]) => h('option', { value: k }, effectName(k))));
        fill(what, p.does.map((e, i) => effect(p, e, told, () => { p.does.splice(i, 1); drawDoes(); }, drawDoes)), p.does.length < 6 && add);
        told();
      };
      done.onclick = () => {
        p.name = p.name.trim() || (inRussian() ? 'Способность' : 'Power');
        const old = self.powers.find((x) => x.id === p.id || p.id.replace('any-', '') === x.id.replace('any-', '')), other = self.powers.find((x) => x !== old && p.key !== undefined && x.key === p.key);
        // Two powers never share a key: whoever had it takes the one that becomes free.
        if (other) { if (old?.key) other.key = old.key; else delete other.key; }
        if (p.key === undefined) delete p.key;
        if (old) self.powers[self.powers.indexOf(old)] = p; else self.powers.push(p);
        offering = false;
        drawAble();
      };
      const keys = [['', t('keyNone')] as const, ...Array.from({ length: 9 }, (_, i) => [String(i + 1), String(i + 1)] as const)];
      fill(able, h('h3', null, t(isNew ? 'newPower' : 'editPower')), isNew && p.does.length > 0 && h('p', { class: 'note' }, t('draftNote')), note && h('p', { class: 'came' }, note),
        h('div', { class: 'list' },
          h('label', { class: 'rg' }, h('span', null, t('selfName')), name),
          h('div', { class: 'rg' }, h('span', null, t('powerKey')), chips(t('powerKey'), keys, String(p.key ?? ''), (v) => { if (v) p.key = Number(v); else delete p.key; })),
          p.program && programPanel(p.program, (d) => { p.program = d.power.program; p.name = d.power.name; p.does = d.power.does.length ? d.power.does : p.does; if (!gone && editing) edit(p, isNew, ''); }), what, sum, !isNew && p.program && h('p', { class: 'note' }, afterwards(p.program))),
        h('div', { class: 'foot' }, !isNew && h('button', { class: 'btn warn', type: 'button', onclick: () => { self.powers = self.powers.filter((x) => x.id !== p.id); drawAble(); } }, t('removePower')), h('span', { class: 'grow' }), h('button', { class: 'btn', type: 'button', onclick: drawAble }, t('back')), done));
      drawDoes();
      (p.name || !isNew ? done : name).focus({ preventScroll: true });
    };

    drawLooks();
    drawAble();
    return h('article', { class: 'self glass', onkeydown: (e: KeyboardEvent) => { if (e.key === 'Escape' && editing) { e.preventDefault(); e.stopPropagation(); drawAble(); keep.focus({ preventScroll: true }); } else if (e.code === 'KeyP' && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLSelectElement) && !editing && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); e.stopPropagation(); close(); } } },
      h('section', { class: 'who' }, h('h2', null, t('whoAmI')), body.root, h('p', { class: 'note' }, t('nameNote'))), looks, able);
  }, () => { gone = true; open = false; window.clearInterval(tick); figureEnd(); host.closed(); }, true);
}

/** One thing a power does, with what can be set about it. */
function effect(p: Power, e: PowerEffect, told: () => void, drop: () => void, again: () => void): HTMLElement {
  const at = e as unknown as Record<string, unknown>, { dials, picks } = settings(e);
  const dial = (d: Dial): HTMLElement => {
    const read = (): number => (d.key === 'force' ? Math.abs(Number(at.force)) : Number(at[d.key])), label = (): string => `${tell(d.label)}: ${number(read())}${d.unit ? ` ${tell(d.unit)}` : ''}`;
    const to = (v: number): number => (d.steep ? Math.log(v / d.least) / Math.log(d.most / d.least) * 1000 : v), from = (s: number): number => {
      if (!d.steep) return s;
      const v = d.least * (d.most / d.least) ** (s / 1000), step = Math.max(d.step, v >= 1000 ? 100 : v >= 100 ? 10 : v >= 10 ? 1 : d.step);
      return Math.min(d.most, Math.max(d.least, Math.round(Math.round(v / step) * step * 100) / 100));
    };
    const name = h('span', null, label()), q = h('input', { type: 'range', min: d.steep ? 0 : d.least, max: d.steep ? 1000 : d.most, step: d.steep ? 1 : d.step, value: to(read()), oninput: () => { const v = from(Number(q.value)); at[d.key] = d.key === 'force' ? v * (Number(at.force) < 0 ? -1 : 1) : v; name.textContent = label(); q.setAttribute('aria-valuetext', label()); filled(q); told(); } });
    filled(q);
    return h('label', { class: 'rg' }, name, q);
  };
  const asks = e.kind === 'make' && asksWhat(p);
  return h('div', { class: 'effect' }, h('div', { class: 'head' }, h('b', null, effectName(e.kind)), h('button', { class: 'btn icon quiet', type: 'button', 'aria-label': `${t('removePower')}: ${effectName(e.kind)}`, onclick: drop }, icon('close'))),
    picks.map((k) => {
      const q = h('select', { onchange: () => {
        if (k.key === 'way') { at.force = Math.abs(Number(at.force)) * (q.value === '-' ? -1 : 1); told(); return; }
        if (k.key === 'model') { setAsks(p, q.value === ''); if (q.value) at.model = q.value; delete at.name; again(); return; }
        at[k.key] = q.value;
        told();
      } }, k.among.map(([v, text]) => h('option', { value: v }, text)));
      q.value = k.key === 'way' ? (Number(at.force) < 0 ? '-' : '+') : k.key === 'model' && asks ? '' : String(at[k.key]);
      return h('label', { class: 'rg' }, h('span', null, tell(k.label)), q);
    }),
    e.kind === 'make' && !asks && h('label', { class: 'rg' }, h('span', null, t('thingName')), h('input', { type: 'text', maxlength: 60, autocomplete: 'off', value: e.name ?? '', oninput: (x: Event) => { const v = (x.currentTarget as HTMLInputElement).value.trim(); if (v) e.name = v; else delete e.name; told(); } })),
    dials.map(dial));
}
