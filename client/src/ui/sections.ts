import type { ArtsView, DeskView, GroupView, PersonDetail, PersonRow, PlaceView, ProjectDetail, ProjectRow, SocietyView, ThingDetail } from '../../../shared/api.ts';
import type { DeskFrame } from '../../../shared/scene.ts';
import { DAY, type Id, type Vec3 } from '../../../shared/units.ts';
import { afterBlock, beyond } from './beyond.ts';
import { boonBlock, rite } from './rite.ts';
import { strange } from './strange.ts';
import { oldage } from './oldage.ts';
import { block, btn, cal, chips, empty, enlarge, facts, history, image, link, listed, names, now, tag } from './bits.ts';
import { books, work } from './books.ts';
import { carriesBlock } from './carries.ts';
import { animals, creaturePage } from './creature.ts';
import { chronicle } from './chronicle.ts';
import { fill, h, icon, miens, portrait, type Child } from './dom.ts';
import { family } from './family.ts';
import { innerBlock } from './inner.ts';
import { kinRows, legacyBlock } from './legacy.ts';
import type { Page, SectionName } from './panel.ts';
import { lifeYears, nm } from './said.ts';
import { players } from './players.ts';
import { system } from './system.ts';
import { witBlock } from './minds.ts';
import { arts, artsBlock, renownBlock } from './arts.ts';
import { music } from './music.ts';
import { ranks, standingBlock } from './rank.ts';
import { monies } from './money.ts';
import type { MoneyView } from '../../../shared/money.ts';
import { villages } from './villages.ts';
import { sound } from './ru/sound.ts';
import { accusative, ageText, agoText, capital, count, dateText, percent, serverText, some, span, t, tell, whenText, type Word } from './words.ts';
import { peopleText } from './peoples.ts';
import { fitsOf, fullyOf, parseWant } from '../../../shared/looks.ts';
import { bodyOf } from './bodies.ts';
import { described } from './ru/looks.ts';
import { openMap } from './map.ts';
import { wide } from '../../../shared/wide.ts';

const meter = (label: string, v: number): HTMLElement => {
  const u = h('u');
  u.style.width = `${Math.min(100, Math.max(0, v))}%`;
  return h('div', { class: 'meter' }, h('span', null, label), h('i', { role: 'img', 'aria-label': t('meterOf', { label, value: Math.round(v) }) }, u), h('span', null, Math.round(v)));
};

// People

type Who = 'here' | 'all' | 'gone';
let lastWho: Who = 'all';

/** Rows stay in place while their words change, so that a finger or a reader never loses one. */
function people(p: Page): Child {
  let all: PersonRow[] = [], who = lastWho, order = '';
  const list = h('div', { class: 'rows' }), rows = new Map<Id, { el: HTMLElement; doing: HTMLElement; look: string; text: string }>();
  const find = h('input', { type: 'search', placeholder: t('findByName'), 'aria-label': t('findByName'), oninput: () => show() });
  const far = (x: PersonRow): number => { const v = p.world.people.get(x.id)?.view.pos ?? x.pos, c = p.here(); return Math.hypot(v[0] - c[0], v[2] - c[2]); };
  const say = (x: PersonRow): string => { const v = p.world.people.get(x.id)?.view, doing = v?.doing ?? x.doing; return x.alive ? [ageText(x.age), x.trade && serverText(x.trade), serverText(doing)].filter(Boolean).join(', ') : t('diedAt', { age: x.age }); };
  const row = (x: PersonRow): HTMLElement => {
    const look = JSON.stringify([x.look, x.name, x.alive, x.stage]), had = rows.get(x.id), text = say(x);
    if (had?.look === look) { if (had.text !== text) { had.text = text; had.doing.textContent = text; } return had.el; }
    const doing = h('small', null, text);
    const el = h('div', { class: 'row pair' }, h('button', { class: 'row', type: 'button', onclick: () => p.go('person', x.id) }, portrait(x.look, x.age, 40, !x.alive, x.guise), h('span', { class: 'grow' }, h('b', null, x.name), doing)),
      x.alive && h('button', { class: 'btn quiet icon', type: 'button', 'aria-label': t('followName', { name: x.name }), title: t('followName', { name: x.name }), onclick: () => p.follow(x.id) }, icon('eye')));
    rows.set(x.id, { el, doing, look, text });
    return el;
  };
  const show = (): void => {
    const q = find.value.trim().toLowerCase();
    const want = q ? parseWant(q) : undefined;
    const hit = all.filter((x) => (!q || want && fitsOf(want, bodyOf(x), { near: 3 }).all || x.name.toLowerCase().includes(q) || x.name.toLowerCase().includes(sound(q)) || (x.trade ?? '').toLowerCase().includes(q)) && (who === 'gone' ? !x.alive : x.alive) && (who !== 'here' || far(x) < 90));
    if (who === 'here') hit.sort((a, b) => far(a) - far(b));
    const groups = new Map<string, PersonRow[]>();
    for (const x of hit) { const k = who === 'here' ? '' : x.island; groups.set(k, [...(groups.get(k) ?? []), x]); }
    const key = [...groups].map(([k, l]) => k + l.map((x) => x.id).join()).join('|') || (all.length ? 'none' : 'nobody'), els = hit.map(row);
    if (key === order && els.every((e) => e.isConnected)) return;
    order = key;
    let i = 0;
    fill(list, hit.length ? [...groups].map(([k, l]) => [k && h('p', { class: 'note isle' }, `${serverText(k)}, ${l.length}`), l.map(() => els[i++])]) : empty(t(all.length ? (who === 'gone' && !q ? 'nobodyGone' : 'nobodyFound') : 'nobodyLives')));
  };
  p.every(1000, () => { if (all.length) show(); });
  return [h('label', { class: 'field tight' }, find), chips<Who>(t('filter'), [['here', t('whoHere')], ['all', t('living')], ['gone', t('remembered')]], who, (v) => { who = lastWho = v; order = ''; show(); }), p.live<PersonRow[]>('/api/keeper/people', (v) => {
    all = v;
    const ids = new Set(v.map((x) => x.id));
    for (const id of rows.keys()) if (!ids.has(id)) rows.delete(id);
    show();
    return list;
  }, 5000)];
}

/** The same words residents have for a body. */
const bodyWords = (x: PersonRow): Child => { const e = h('span', null, build(x)); if (x.guise?.length) void miens.words?.(x.guise).then((s) => { if (s) fill(e, capital(s)); }).catch(() => { /* The words of the body stay. */ }); return e; };
const build = (x: PersonRow): string => { const s = fullyOf(bodyOf(x)); return capital(tell([s, described(s)?.n ?? s])); };

function person(p: Page): Child {
  const id = p.route.id as Id;
  return p.live<PersonDetail>(`/api/keeper/person/${encodeURIComponent(id)}`, (v) => {
    if (v.animal) return creaturePage(p, v, v.animal);
    p.title(nm(v.name));
    const c = cal(p), at = now(p), on = p.following() === id, home = (v as PersonDetail & { homeAt?: Vec3 }).homeAt;
    const kin: (readonly [string, Child] | false)[] = [...kinRows(p, v), v.caregivers.some((x) => !v.parents.some((q) => q.id === x.id)) && [t('caredBy'), names(p, v.caregivers)]];
    const harm = v.body.impairments, m = v.mind;
    const feeling = (warmth: number): string => t(warmth > 0.55 ? 'tieDear' : warmth > 0.15 ? 'tieWarm' : warmth > -0.15 ? 'tieEven' : warmth > -0.5 ? 'tieCool' : 'tieBitter');
    return [
      block(null, h('div', { class: 'row head' }, portrait(v.look, v.age, 78, !v.alive, v.guise), h('div', { class: 'grow' }, h('b', null, v.alive ? capital(serverText(v.doing)) : t('dead')), h('small', null, [ageText(v.age), v.look.blood && (v.stage === 'adult' || v.stage === 'elder') ? (v.stage === 'elder' ? tell(['old', 'в преклонных годах']) : '') : t(v.stage).toLowerCase(), peopleText(v.look.blood), v.trade && serverText(v.trade)].filter(Boolean).join(', ')), h('br'), h('small', null, [v.home && serverText(v.home), v.island].filter(Boolean).join(', ')), h('br'), h('small', null, bodyWords(v)))),
        h('div', { class: 'acts' }, v.alive && btn([icon('eye'), t(on ? 'letGo' : 'follow')], () => { p.follow(on ? null : id); p.go('person', id, on ? 'free' : 'followed'); }), btn([icon('pin'), t(v.alive ? 'goThere' : 'lastPlace')], () => p.travel(v.pos, 9)), home && btn([icon('home'), t('home')], () => p.travel(home, 16)), btn(t('familyTree'), () => p.go('family', undefined, id)))),
      afterBlock(p, v.after),
      boonBlock(p, v.boon),
      v.alive && block(t('daily'), facts([v.occupation !== undefined && [t('occupation'), capital(serverText(v.occupation))], [t('aim'), v.aim ?? t('noAim')], v.plan.length > 0 && [t('plan'), v.plan.map(serverText).join(', ')]])),
      block(t('life'), facts([[t('born'), v.bornT < 0 ? t('beforeFirst', { time: span(at - v.bornT, c.daysPerYear) }) : whenText(v.bornT, c)], v.diedT !== undefined && [t('died'), whenText(v.diedT, c)], v.causeOfDeath !== undefined && [t('cause'), serverText(v.causeOfDeath)], ...kin, v.languages.length > 0 && [t('speaks'), v.languages.map((l) => `${l.label} (${percent(l.fluency)})`).join(', ')], v.groups.length > 0 && [t('belongsTo'), v.groups.map((g) => (g.office ? `${g.name}, ${g.office}` : g.name)).join('; ')]])),
      standingBlock(p, v.standing),
      innerBlock(p, v),
      legacyBlock(p, v),
      artsBlock(p, v),
      v.ties.length > 0 && block(t('ties'), [...v.ties].sort((a, b) => b.closeness - a.closeness).slice(0, 14).map((q) => h('div', { class: 'tierow' }, names(p, [q]), h('i', { class: 'closeness', role: 'img', 'aria-label': t('closeness', { value: percent(q.closeness) }) }, bar(q.closeness, q.warmth)), h('span', { class: 'note' }, feeling(q.warmth)), q.note && h('p', { class: 'note' }, q.note)))),
      h('section', { class: 'private', 'aria-label': t('keeperOnly') }, h('h3', null, t('healthTitle')), h('p', { class: 'note' }, t('healthNote')),
        v.alive ? [meter(t('mVitality'), v.body.vitality), meter(t('mEnergy'), v.body.energy), meter(t('mFood'), v.body.food), meter(t('mWater'), v.body.water), meter(t('mWarmth'), v.body.warmth), meter(t('mStrain'), v.body.stress)] : null,
        h('p', { class: 'gap' }, harm.length ? harm.map((i) => `${capital(serverText(i.region))}: ${t(i.severity > 0.66 ? 'severe' : i.severity > 0.33 ? 'moderate' : 'slightHarm')}${i.lasting ? `, ${t('lasting')}` : ''}${i.cause ? ` (${serverText(i.cause)})` : ''}`).join('. ') + '.' : t('noHarm')),
        v.gifts.length > 0 && h('p', { class: 'gap' }, t('gift'), ' ', v.gifts.map((g) => `${serverText(g.tier)} ${serverText(g.family)}`).join(', '), '.'),
        m && h('p', { class: 'note gap' }, t('mindLine', { decisions: some(m.decisions, 'decision'), tokens: count(m.tokens), model: m.profile.model, where: t(m.profile.route === 'local' ? 'onThisComputer' : 'inTheCloud') }), m.waiting && ` ${t('thinkingNow')}`),
        witBlock(p, v, () => p.go('person', id))),
      block(t('holding'), v.holding.length ? listed(v.holding.map((x) => link(serverText(x.what), () => p.go('thing', x.id)))) : empty(t('emptyHands'))),
      v.skills.length > 0 && block(t('practised'), h('p', null, v.skills.slice(0, 14).map((s) => serverText(s.name)).join(', '))),
      carriesBlock(p, v),
      block(t(v.carries ? 'lately' : 'memories'), v.memories.length ? v.memories.slice(0, v.carries ? 10 : 24).map((x) => h('div', { class: 'item' }, h('p', null, x.text), h('div', { class: 'meta' }, agoText(x.t, at, c), tag(serverText(x.source)), x.certainty < 0.6 && tag(t('unsure'), 'wait')))) : empty(t('nothingRemembered'))),
      history(p, t('recorded'), v.recent, t('nothingRecorded')),
    ];
  }, 5000);
}
function bar(closeness: number, warmth: number): HTMLElement {
  const u = h('u', { class: warmth < -0.15 ? 'cold' : warmth > 0.15 ? 'warm' : '' });
  u.style.width = `${Math.round(Math.min(1, Math.max(0.03, closeness)) * 100)}%`;
  return u;
}

// Things and works

function thing(p: Page): Child {
  return p.live<ThingDetail>(`/api/keeper/thing/${encodeURIComponent(p.route.id as Id)}`, (v) => {
    p.title(capital(serverText(v.what)));
    const c = cal(p), d = v.device, a = v.assembly, w = v.work, madeBy = v.madeBy, box = v.inside, keeper = v.custodian;
    return [
      block(null, facts([
        [t('madeOf'), serverText(v.material)], [t('size'), v.size.map((x) => (x < 1 ? t('cm', { n: Math.round(x * 100) }) : t('m', { n: x.toFixed(2) }))).join(' × ')], [t('weighs'), v.massKg < 1 ? t('g', { n: Math.round(v.massKg * 1000) }) : t('kg', { n: v.massKg.toFixed(1) })],
        [t('state'), `${t(v.wear > 0.7 ? 'badlyWorn' : v.wear > 0.35 ? 'worn' : 'sound')}${v.wet > 0.4 ? `, ${t('wet')}` : ''}`],
        keeper && [t('with'), names(p, [keeper])], v.owner !== undefined && [t('ownedBy'), v.owner], box && [t('insideOf'), link(serverText(box.what), () => p.go('thing', box.id))], madeBy && [t('madeBy'), [names(p, [madeBy]), v.madeT !== undefined && `, ${agoText(v.madeT, now(p), c)}`]],
      ]), h('div', { class: 'acts' }, btn([icon('pin'), t('goThere')], () => p.travel(v.pos, 6)), w && btn(t('allCopies'), () => p.go('work', w)))),
      renownBlock(p, v.renown),
      v.text && block(t('whatItSays'), h('p', { class: 'note' }, t('writtenIn', { language: v.text.language })), h('div', { class: 'surface', lang: /[а-яё]/i.test(v.text.surface) ? 'ru' : 'zxx' }, v.text.surface), v.text.reading !== undefined && v.text.reading !== v.text.surface && [h('p', { class: 'note' }, t('keeperReadingNot')), h('div', { class: 'reading' }, v.text.reading)]),
      a && block(t('assembly'), facts([[t('parts'), a.parts], [t('weighs'), t('kg', { n: a.massKg.toFixed(1) })], [t('afloat'), t(a.floating ? 'yes' : 'no')], [t('joints'), a.joints.length ? `${a.joints.length}${a.joints.some((j) => j.strain > 0.7) ? t('nearFailing') : ''}` : t('none')]])),
      v.made?.length && block(tell(['Worked at the bench', 'Обработка на станке']), [...v.made].reverse().map((m) => { const q = m.program, own = q?.id; return h('div', { class: 'item' }, h('p', null, names(p, [m.by]), ', ', q ? [tell(['with the program ', 'программа ']), own ? link(q.name, () => p.go('project', own)) : q.name, q.author !== undefined && q.author !== m.by.name && tell([` by ${q.author}`, `, автор ${q.author}`])] : tell(['with a program that was not kept as a file', 'программа без файла'])), h('div', { class: 'meta' }, `${tell([`Operations: ${m.operations}`, `Операций: ${m.operations}`])}, ${agoText(m.t, now(p), c)}`)); })),
      d && block(t('device'), facts([[t('kind'), serverText(d.kind)], d.charge !== undefined && [t('charge'), percent(d.charge)], ...(d.ports ?? []).map((q) => [q.name, `${q.value === null ? t('noValue') : String(Math.round(q.value * 100) / 100)}, ${q.connectedTo ? t('wiredTo', { what: serverText(q.connectedTo) }) : t('notWired')}`] as const)]),
        d.firmware && [h('p', { class: 'note gap' }, t('program', { author: d.firmware.author, time: agoText(d.firmware.installedT, now(p), c), print: d.firmware.fingerprint.slice(0, 12) })), d.firmware.fault && h('p', { class: 'fault' }, d.firmware.fault), h('details', null, h('summary', null, t('source')), h('pre', { class: 'term' }, d.firmware.source)), d.firmware.log.length > 0 && h('details', null, h('summary', null, t('logTitle')), h('pre', { class: 'term' }, d.firmware.log.join('\n')))]),
      history(p, t('custody'), v.history, t('nothingRecorded')),
    ];
  });
}

// Projects, groups, places

const STATUS: Record<ProjectRow['status'], [Word, string]> = { running: ['stRunning', 'good'], stopped: ['stStopped', ''], failed: ['stFailed', 'bad'], private: ['stPrivate', ''], unknown: ['stUnknown', 'wait'] };
const status = (s: ProjectRow['status']): HTMLElement => tag(t(STATUS[s][0]), STATUS[s][1]);
let shelf: 'all' | 'used' | 'orphan' = 'all';
const kindOf = (k: ProjectRow['kind']): string => (k === 'bench' ? tell(['Bench program', 'Программа для станка']) : capital(serverText(k)));

function projects(p: Page): Child {
  let all: ProjectRow[] = [];
  const list = h('div', { class: 'rows' });
  const show = (): void => {
    const hit = all.filter((x) => shelf === 'all' || (shelf === 'used' ? x.otherUsers > 0 : !x.author.alive));
    fill(list, hit.length ? hit.map((x) => h('button', { class: 'row', type: 'button', onclick: () => p.go('project', x.id) },
      h('span', { class: 'grow' }, h('b', null, x.name), h('small', null, `${kindOf(x.kind)}, ${x.author.name}${x.author.alive ? '' : ` (${t('deadNote')})`}, ${x.island}. ${x.otherUsers ? t('usedBy', { people: some(x.otherUsers, 'person') }) : t('usedByNobody')}${x.usesAfterAuthorDeath ? `, ${t('usedAfter', { n: x.usesAfterAuthorDeath })}` : ''}. ${t('changed', { time: agoText(x.lastChangeT, now(p), cal(p)) })}`)), status(x.status))) : empty(t(all.length ? 'nothingOfKind' : 'noProjects')));
  };
  return [chips(t('filter'), [['all', t('all')], ['used', t('shelfUsed')], ['orphan', t('shelfOrphan')]] as const, shelf, (v) => { shelf = v; show(); }), p.live<ProjectRow[]>('/api/keeper/projects', (v) => { all = v; show(); return list; })];
}
function project(p: Page): Child {
  return p.live<ProjectDetail>(`/api/keeper/project/${encodeURIComponent(p.route.id as Id)}`, (v) => {
    p.title(v.name);
    const c = cal(p), shot = image(v.preview);
    return [
      block(null, status(v.status), v.description && h('p', { class: 'gap' }, v.description), shot && h('img', { class: 'shot gap', src: shot, alt: t('pictureOf', { name: v.name }), onclick: () => enlarge(shot, v.name) }), shot && h('p', { class: 'note' }, t('stillPicture')),
        facts([[t('author'), [names(p, [v.author]), !v.author.alive && ` (${t('deadNote')})`]], [t('island'), v.island], [t('first'), whenText(v.firstT, c)], [t('lastChange'), agoText(v.lastChangeT, now(p), c)], v.release !== undefined && [t('release'), v.release], [t('otherUsers'), v.otherUsers], !v.author.alive && [t('usesSinceDeath'), v.usesAfterAuthorDeath], v.dependencies.length > 0 && [t('dependsOn'), v.dependencies.join(', ')], v.origin && [tell(['Taken from', 'Откуда взята']), [v.origin.project ? link(v.origin.ref, () => p.go('project', v.origin!.project!)) : v.origin.ref, v.origin.by && [', ', names(p, [v.origin.by])]]], v.maintainers.length > 0 && [t('keptUpBy'), names(p, v.maintainers)]])),
      v.source !== undefined && h('details', null, h('summary', null, t('source')), h('pre', { class: 'term' }, v.source)),
      block(t('revisions'), v.revisions.length ? [...v.revisions].reverse().map((r) => h('div', { class: 'item' }, h('p', null, r.message || t('noMessage')), h('div', { class: 'meta' }, `${r.author}, ${agoText(r.t, now(p), c)}`, h('code', null, r.ref.slice(0, 10))))) : empty(t('noRevision'))),
      block(t('actualUse'), v.uses.length ? [...v.uses].reverse().slice(0, 40).map((u) => h('div', null, u.who, h('span', { class: 'note' }, ` ${serverText(u.kind)}, ${agoText(u.t, now(p), c)}`))) : empty(t('noUse'))),
      history(p, t('history'), v.history, t('nothingRecorded')),
    ];
  }, 15_000);
}
/** Masters, techniques and orders have a page only where skills go on growing. */
function groups(p: Page): Child {
  const page = h('div'), now_ = (): 'groups' | 'arts' | 'music' => (p.route.arg === 'arts' || p.route.arg === 'music' ? p.route.arg : 'groups'), put = (k: 'groups' | 'arts' | 'music'): void => { p.route.arg = k; fill(page, k === 'arts' ? arts(p) : k === 'music' ? music(p) : groupList(p)); }; put(now_());
  return [p.live<ArtsView>('/api/keeper/arts', (v) => (v.on || v.music ? chips(t('filter'), [['groups', t('tabGroups')] as const, ...(v.on ? [['arts', tell(['Masters and knights', 'Мастера и рыцари'])] as const] : []), ...(v.music ? [['music', tell(['Music', 'Музыка'])] as const] : [])], now_(), put) : h('span')), 600_000), page];
}
function groupList(p: Page): Child {
  return p.live<GroupView[]>('/api/keeper/groups', (v) => (v.length ? v.map((g) => {
    const c = cal(p), here = g.members.filter((m) => m.untilT === undefined), past = g.members.filter((m) => m.untilT !== undefined);
    return block(g.name, h('p', { class: 'note' }, `${t(g.public ? 'publicGroup' : 'privateGroup')}, ${g.island}, ${t('founded', { time: agoText(g.foundedT, now(p), c) })}`), g.note && h('p', null, serverText(g.note)), here.length ? h('ul', { class: 'plain' }, here.map((m) => h('li', null, names(p, [m]), m.office && `, ${serverText(m.office)}`, h('span', { class: 'note' }, ` ${m.sinceT < 0 ? tell([`for ${span(now(p) - m.sinceT, c.daysPerYear)}`, `уже ${accusative(span(now(p) - m.sinceT, c.daysPerYear))}`]) : t('since', { date: dateText(m.sinceT, c) })}`)))) : empty(t('noMembers')), past.length > 0 && h('details', { class: 'note' }, h('summary', null, some(past.length, 'former')), names(p, past)), g.possessions.length > 0 && h('p', { class: 'note' }, t('holds'), ' ', listed(g.possessions.map((x) => link(serverText(x.what), () => p.go('thing', x.id))))));
  }) : empty(t('noGroups'))));
}
/** A place nobody lived in when the board was made is one that people settled by themselves. */
type Settled = PlaceView & { settledT?: number };
function places(p: Page): Child {
  const page = h('div'), tab = (): 'places' | 'compare' | 'rank' | 'money' => (p.route.arg === 'compare' || p.route.arg === 'rank' || p.route.arg === 'money' ? p.route.arg : 'places'), put = (k: 'places' | 'compare' | 'rank' | 'money'): void => { p.route.arg = k; fill(page, k === 'compare' ? villages(p) : k === 'rank' ? ranks(p) : k === 'money' ? monies(p) : placeList(p)); }, on = tab();
  put(on);
  // Who holds and rules has a page only where anything belongs to anybody.
  return [p.live<SocietyView>('/api/keeper/society', (v) => chips(t('filter'), [['places', t('tabPlaces')], ['compare', tell(['Villages side by side', 'Два села рядом'])], ...(v.on ? [['rank', tell(['Land and crown', 'Земля и власть'])] as const] : []), ...(v.money ? [['money', tell(['Exchange and money', 'Обмен и деньги'])] as const] : [])] as const, tab(), put), 600_000), page];
}
function placeList(p: Page): HTMLElement {
  const { land } = p.can();
  return p.live<Settled[]>('/api/keeper/places', (v) => (v.length ? [land && h('div', { class: 'acts' }, btn([icon('pin'), tell(['Map of the land (M)', 'Карта земли (M)'])], () => openMap(p, land), 'primary')), ...[...v].sort((a, b) => b.living - a.living || (b.settledT ?? -1) - (a.settledT ?? -1)).map((x) => block(null,
    h('h3', { class: 'withtag' }, x.label, x.settledT !== undefined && x.settledT > 0 && tag(t('settled', { time: agoText(x.settledT, now(p), cal(p)) }), 'good')),
    h('p', null, x.living ? t('livingHere', { people: some(x.living, 'person') }) : x.lastSeenT !== undefined ? t('lastLived', { time: agoText(x.lastSeenT, now(p), cal(p)) }) : t('neverLived'), x.foodDaysLeft !== undefined && `, ${t('foodFor', { time: span(x.foodDaysLeft * DAY) })}`),
    x.names.length > 0 && h('p', { class: 'note' }, t('called'), ' ', x.names.map((n) => t('calledBy', n)).join(', ')),
    h('div', { class: 'acts' }, btn([icon('pin'), t('goThere')], () => p.travel([x.x, land ? wide(land).height(x.x, x.z) : 0, x.z], Math.min(80, Math.max(30, x.radius * 0.8)))))))] : empty(t('noPlaces'))), 9000);
}

// Desks

function desks(p: Page): Child {
  return p.live<DeskView[]>('/api/keeper/desks', (v) => (v.length ? h('div', { class: 'rows' }, v.map((d) => h('button', { class: 'row', type: 'button', onclick: () => p.go('desk', d.id) }, h('span', { class: 'grow' }, h('b', null, d.island), h('small', null, d.occupant ? `${d.occupant.name}${d.sinceT !== undefined ? `, ${agoText(d.sinceT, now(p), cal(p))}` : ''}` : d.available ? t('nobodySeated') : d.note ? serverText(d.note) : t('notRunning'))), tag(t(d.available ? 'stRunning' : 'notRunning'), d.available ? 'good' : '')))) : empty(t('noDesks'))));
}
function desk(p: Page): Child {
  const id = p.route.id as Id, screen = h('div', null, empty(t('waitingScreen'))), who = h('p');
  let shown = '';
  p.onDesk((f: DeskFrame) => {
    if (f.desk !== id) return;
    fill(who, f.occupant ? names(p, [{ id: f.occupant, name: f.occupantName || t('somebody') }]) : t('nobodySeated'), f.foreground !== 'none' && h('span', { class: 'note' }, `, ${t('inFront', { what: t(f.foreground) })}${f.title ? `: ${f.title}` : ''}`));
    const src = image(f.image), key = `${f.image?.length ?? 0}|${f.atWall}|${f.terminal?.length ?? 0}`;
    if (key === shown) return;
    shown = key;
    const old = screen.querySelector('img');
    // Changing the source in place avoids a flash between frames.
    if (src && old && !f.terminal) { old.src = src; return; }
    fill(screen, src ? h('img', { class: 'shot', src, alt: `${t('screenNow')}${f.title ? `: ${f.title}` : ''}`, onclick: (e: Event) => enlarge((e.currentTarget as HTMLImageElement).src, t('screenNow')) }) : empty(t('displayAsleep')), f.terminal && h('details', { open: true }, h('summary', { class: 'note' }, t('terminalText')), h('pre', { class: 'term', tabindex: '0' }, f.terminal)));
  });
  p.watchDesk(id);
  return [p.live<DeskView[]>('/api/keeper/desks', (v) => { const d = v.find((x) => x.id === id); if (d) p.title(t('deskAt', { place: d.island })); return d ? [!d.available && h('p', { class: 'fault' }, d.note ? serverText(d.note) : t('computerOff')), h('div', { class: 'acts' }, btn([icon('pin'), t('goThere')], () => p.travel(d.pos, 5)))] : empty(t('deskGone')); }), block(null, who, h('div', { class: 'gap' }, screen), h('p', { class: 'note gap' }, t('lookNotTouch')))];
}

export const sections: Record<SectionName, (p: Page) => Child> = { chronicle, people, person, thing, things: thing, work, books, family, projects, project, groups, places, desks, desk, system, players, beyond, rite, strange, oldage, animals };
