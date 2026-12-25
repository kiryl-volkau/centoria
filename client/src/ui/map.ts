// The Keeper's map of an endless land. Bright is what somebody has walked and told of at home, and it grows with every way.
import type { LandMap, MapHome } from '../../../shared/landmap.ts';
import { PATCH } from '../../../shared/landmap.ts';
import type { Id } from '../../../shared/units.ts';
import { wide, type Wide } from '../../../shared/wide.ts';
import type { Answer, Ask } from '../gfx/land.worker.ts';
import { get, messageOf } from '../net/api.ts';
import { btn } from './bits.ts';
import { fill, h, icon } from './dom.ts';
import { openLayer } from './layer.ts';
import type { PanelHost } from './panel.ts';
import { agoText, serverText as name, serverText, some, tell, type Pair } from './words.ts';
import './map.css';

/** One picture of the land is this many points wide. */
const TILE = 192, NEAR = 1.2, FAR = 110;
const TINT: Record<string, string[]> = { human: ['#d5ae65', '#86a9c9', '#d59a86'], elf: ['#7fb58c', '#9fc9a6'], dwarf: ['#c0aa90', '#a3a7ae'], orc: ['#cf8258', '#b56a5e'] };
const FINDS: Record<string, Pair> = { cave: ['A cave', 'Пещера'], ruin: ['Old walls', 'Старые стены'], tower: ['A broken tower', 'Разбитая башня'], ring: ['A ring of stones', 'Круг камней'], shaft: ['A shaft', 'Шахта'], sunken: ['Walls under water', 'Стены под водой'] };
const LANDS: Record<string, Pair> = { sea: ['Sea', 'Море'], shore: ['Shore', 'Берег'], meadow: ['Meadow', 'Луга'], heath: ['Heath', 'Вересковая пустошь'], wood: ['Old forest', 'Старый лес'], pines: ['Pine forest', 'Сосновый лес'], snow: ['Snow', 'Снега'], marsh: ['Marsh', 'Болото'], desert: ['Desert', 'Пустыня'], broken: ['Broken land', 'Изрезанная земля'], ash: ['Burnt land', 'Выжженная земля'], glow: ['Glowing wood', 'Светящийся лес'], rock: ['Mountains', 'Горы'] };
const FOLK: Record<string, Pair> = { human: ['Humans', 'Люди'], elf: ['Elves', 'Эльфы'], dwarf: ['Dwarves', 'Гномы'], orc: ['Orcs', 'Орки'] };
type Mark = 'home' | 'place' | 'walk' | 'find';
interface Tile { pic: HTMLCanvasElement | null; used: number }
/** What the last look at the map was like. */
let last: { seed: string; x: number; z: number; s: number; of: Id | null; bare: boolean } | null = null;

export function openMap(host: PanelHost, key: string): () => void {
  const land: Wide = wide(key), worker = new Worker(new URL('../gfx/land.worker.ts', import.meta.url), { type: 'module' }), canvas = h('canvas', { tabindex: '0', 'data-first': true, 'aria-label': tell(['Map of the land', 'Карта земли']) }), g = canvas.getContext('2d')!;
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': tell(['Whose knowledge', 'Чьё знание']) }), note = h('p', { class: 'note' }), list = h('aside', { class: 'maplist glass' }), bar = h('div', { class: 'scale' }), walk = h('span'), spot = h('div', { class: 'mapspot glass', hidden: true });
  if (last?.seed !== key) { const at = host.here(); last = { seed: key, x: at[0], z: at[2], s: 7, of: null, bare: false }; }
  const v = last!, tiles = new Map<string, Tile>(), asked = new Map<number, string>(), stop = new AbortController(), tint = new Map<Id, string>(); let data: LandMap | null = null, due = 0, n = 0, clock = 0, mask: { pic: HTMLCanvasElement; x: number; z: number; size: number } | null = null, picked: [number, number] | null = null, text = '', shut = false;
  let W = 1, H = 1, R = 1; const X = (x: number): number => (x - v.x) / v.s + W / 2, Y = (z: number): number => (z - v.z) / v.s + H / 2;
  const seen = new Set<string>();

  /** The known squares as one soft shape, twelve points for each. */
  const known = (): void => {
    seen.clear(); mask = null; if (!data) return; const all = data.homes.filter((q) => v.of === null || q.id === v.of).flatMap((q) => q.seen); let ax = Infinity, az = Infinity, bx = -Infinity, bz = -Infinity;
    for (let i = 0; i < all.length; i += 2) { seen.add(all[i] + ',' + all[i + 1]); ax = Math.min(ax, all[i]!); bx = Math.max(bx, all[i]!); az = Math.min(az, all[i + 1]!); bz = Math.max(bz, all[i + 1]!); }
    if (seen.size) { ax -= 2; az -= 2; bx += 3; bz += 3; const side = Math.max(bx - ax, bz - az), q = Math.min(12, 4096 / side), pic = document.createElement('canvas'); pic.width = Math.ceil((bx - ax) * q); pic.height = Math.ceil((bz - az) * q); const c = pic.getContext('2d')!; for (const k of seen) { const [i, j] = k.split(',').map(Number) as [number, number], x = (i - ax + 0.5) * q, y = (j - az + 0.5) * q, r = q * 1.3, f = c.createRadialGradient(x, y, r * 0.42, x, y, r); f.addColorStop(0, '#fff'); f.addColorStop(1, '#fff0'); c.fillStyle = f; c.fillRect(x - r, y - r, r * 2, r * 2); } mask = { pic, x: ax * PATCH, z: az * PATCH, size: PATCH / q }; }
    const km = seen.size * 0.0655, area = km < 10 ? km.toFixed(1) : String(Math.round(km)); note.textContent = tell(['It grows with every way somebody has walked and told of at home. ', 'Она растёт с каждой дорогой, которую кто-то прошёл и о которой рассказал дома. ']) + tell([area + ' km² so far.', 'Пока ' + area.replace('.', ',') + ' км².']);
  };
  const level = (): number => 2 ** Math.max(1, Math.min(7, Math.round(Math.log2(v.s))));
  const wanted = (i: number, j: number, size: number): boolean => { if (v.bare) return true; const a = Math.floor((i * size) / PATCH) - 1, b = Math.floor((j * size) / PATCH) - 1, m = Math.ceil(size / PATCH) + 2; if (m * m > seen.size) { for (const k of seen) { const [x, z] = k.split(',').map(Number) as [number, number]; if (x >= a && z >= b && x < a + m && z < b + m) return true; } return false; } for (let x = a; x < a + m; x++) for (let z = b; z < b + m; z++) if (seen.has(x + ',' + z)) return true; return false; };
  /** Draws all tiles of one level that are there, and asks for those that are not. */
  const lay = (c: CanvasRenderingContext2D, m: number, ask: boolean): void => {
    const size = TILE * m, a = Math.floor((v.x - (W / 2) * v.s) / size), b = Math.floor((v.z - (H / 2) * v.s) / size), e = Math.floor((v.x + (W / 2) * v.s) / size), f = Math.floor((v.z + (H / 2) * v.s) / size), miss: [number, number, number][] = [];
    for (let i = a; i <= e; i++) for (let j = b; j <= f; j++) { const k = m + ',' + i + ',' + j, t = tiles.get(k); if (t?.pic) { t.used = ++clock; const x = X(i * size), y = Y(j * size); c.drawImage(t.pic, x, y, size / v.s + 0.6, size / v.s + 0.6); } else if (ask && !t && wanted(i, j, size)) miss.push([i, j, Math.hypot(i - (a + e) / 2, j - (b + f) / 2)]); }
    for (const [i, j] of miss.sort((x, y) => x[2] - y[2])) { if (asked.size >= 3) break; const k = m + ',' + i + ',' + j; tiles.set(k, { pic: null, used: ++clock }); asked.set(++n, k); worker.postMessage({ n, seed: key, chart: [i * size, j * size, size, TILE] } satisfies Ask); }
  };
  worker.onmessage = (e: MessageEvent<Answer>): void => {
    const k = asked.get(e.data.n), m = e.data; asked.delete(m.n); if (!k || !('chart' in m)) return; const t = tiles.get(k); if (!t) { draw(); return; } const [s, i, j] = k.split(',').map(Number) as [number, number, number], pic = document.createElement('canvas'); pic.width = pic.height = TILE; const c = pic.getContext('2d')!; c.putImageData(new ImageData(m.chart, TILE, TILE), 0, 0);
    // From far away a river is narrower than a point, so it is drawn as a line.
    if (s >= 4) { c.strokeStyle = '#5b98a0'; c.lineCap = 'round'; for (const r of m.rivers) { if (r.w < s * 0.12) continue; c.lineWidth = Math.max(1.1, r.w / s); c.globalAlpha = Math.min(0.85, 0.35 + r.w / s); c.beginPath(); c.moveTo((r.ax - i * s * TILE) / s, (r.az - j * s * TILE) / s); c.lineTo((r.bx - i * s * TILE) / s, (r.bz - j * s * TILE) / s); c.stroke(); } }
    t.pic = pic; if (tiles.size > 420) for (const [q] of [...tiles].filter(([, x]) => x.pic).sort((x, y) => x[1].used - y[1].used).slice(0, 120)) tiles.delete(q); draw();
  };
  const sheet = document.createElement('canvas');
  const paint = (): void => {
    due = 0; if (shut) return; R = Math.min(2, window.devicePixelRatio || 1); W = canvas.clientWidth; H = canvas.clientHeight; for (const c of [canvas, sheet]) if (c.width !== Math.round(W * R) || c.height !== Math.round(H * R)) { c.width = Math.round(W * R); c.height = Math.round(H * R); }
    const c = sheet.getContext('2d')!, m = level(); c.setTransform(R, 0, 0, R, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H); c.imageSmoothingQuality = 'high'; for (const o of [m * 4, m * 2, m / 2]) lay(c, o, false); lay(c, m, true);
    g.setTransform(R, 0, 0, R, 0, 0); g.fillStyle = '#121e21'; g.fillRect(0, 0, W, H); if (v.bare) { g.globalAlpha = 0.3; g.drawImage(sheet, 0, 0, W, H); g.globalAlpha = 1; }
    c.globalCompositeOperation = 'destination-in'; if (mask) c.drawImage(mask.pic, X(mask.x), Y(mask.z), (mask.pic.width * mask.size) / v.s, (mask.pic.height * mask.size) / v.s); else c.clearRect(0, 0, W, H);
    g.shadowColor = '#0009'; g.shadowBlur = 18 * R; g.drawImage(sheet, 0, 0, W, H); g.shadowBlur = 0; if (data) marks(data);
    const step = [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000].find((x) => x / v.s > 70) ?? 20000; bar.style.width = step / v.s + 'px'; const min = Math.round(step / 67); walk.textContent = tell([step < 1000 ? step + ' m' : step / 1000 + ' km', step < 1000 ? step + ' м' : step / 1000 + ' км']) + ', ' + (min < 60 ? tell([min + ' min on foot', min + ' мин пешком']) : tell([Math.round(min / 6) / 10 + ' h on foot', String(Math.round(min / 6) / 10).replace('.', ',') + ' ч пешком']));
    if (picked) { spot.style.left = X(picked[0]) + 'px'; spot.style.top = Y(picked[1]) + 'px'; }
  };
  const draw = (): void => { if (!due) due = requestAnimationFrame(paint); };
  /** What is taken already, as boxes on the screen: the marks first, then every name as it finds its place. */
  const used: [number, number, number, number][] = [], names: { px: number; py: number; s: string; kind: Mark; r: number }[] = [];
  const word = (x: number, z: number, s: string, col: string, kind: Mark): void => {
    const px = X(x), py = Y(z), r = kind === 'home' ? 7 : kind === 'place' ? 7 : 5.5; if (px < -80 || py < -40 || px > W + 80 || py > H + 40) return; g.beginPath(); if (kind === 'find') { g.moveTo(px, py - 5); g.lineTo(px + 5, py + 4); g.lineTo(px - 5, py + 4); g.closePath(); } else g.arc(px, py, kind === 'home' ? 6 : kind === 'place' ? 4.5 : 3.5, 0, 7);
    if (kind === 'place') { g.lineWidth = 4.5; g.strokeStyle = '#172629'; g.stroke(); g.lineWidth = 2.5; g.strokeStyle = col; g.stroke(); } else { g.fillStyle = col; g.fill(); g.lineWidth = 1.8; g.strokeStyle = '#172629'; g.stroke(); }
    used.push([px - r, py - r, px + r, py + r]); if (s) names.push({ px, py, s, kind, r });
  };
  /** Every name goes above its mark, else below or beside it, wherever it covers neither another name nor another mark. One without room is left out until the map comes closer. A village is never without its name: where many stand close, it moves further off and a line leads to it. */
  const label = (): void => {
    for (const q of canvas.parentElement?.querySelectorAll('.maphead, .maplist, .mapfoot') ?? []) { const b = q.getBoundingClientRect(), o = canvas.getBoundingClientRect(); used.push([b.left - o.left, b.top - o.top, b.right - o.left, b.bottom - o.top]); }
    for (const { px, py, s, kind, r } of names) {
      const home = kind === 'home'; g.font = (home ? '600 17px' : kind === 'place' ? 'italic 14px' : '12.5px') + ' ' + (kind === 'walk' ? 'system-ui, sans-serif' : 'Georgia, serif'); const w = g.measureText(s).width / 2, up = home ? 13 : 11, down = home ? 5 : 4, side = r + 5 + w, top = py - r - down - 1, low = py + r + up + 1, mid = py + up / 2 - 1;
      const spots: [number, number][] = [[px, top], [px, low], [px + side, mid], [px - side, mid], [px + side * 0.75, top], [px - side * 0.75, top], [px + side * 0.75, low], [px - side * 0.75, low]], close = spots.length;
      if (home) for (const k of [20, 40, 60, 80]) spots.push([px, top - k], [px, low + k], [px + side, top - k], [px - side, top - k], [px + side, low + k], [px - side, low + k], [px + side + k, mid], [px - side - k, mid]);
      const over = ([x, y]: [number, number]): number => used.reduce((n, u) => n + Math.max(0, Math.min(x + w + 2, u[2]) - Math.max(x - w - 2, u[0])) * Math.max(0, Math.min(y + down, u[3]) - Math.max(y - up, u[1])), 0);
      let best = -1, least = Infinity; for (let i = 0; i < spots.length && least > 0; i++) { const n = over(spots[i]!); if (n < least) { least = n; best = i; } } if (best < 0 || least > 0 && !home) continue; const [x, y] = spots[best]!; used.push([x - w - 2, y - up, x + w + 2, y + down]);
      if (best >= close) { const a = Math.max(x - w, Math.min(x + w, px)), b = y < py ? y + down : y - up; g.beginPath(); g.moveTo(px, py); g.lineTo(a, b); g.lineWidth = 1.2; g.strokeStyle = '#f4ebd8b0'; g.stroke(); }
      g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 3.5; g.strokeStyle = '#172629d9'; g.strokeText(s, x, y); g.fillStyle = '#f4ebd8'; g.fillText(s, x, y);
    }
  };
  const marks = (d: LandMap): void => {
    used.length = names.length = 0; const own = d.homes.find((q) => q.id === v.of), knows = (id: Id): boolean => !own || own.id === id || own.met.includes(id);
    for (const q of d.homes) if (v.bare || knows(q.id)) word(q.x, q.z, name(q.label), tint.get(q.id)!, 'home');
    for (const q of d.places) if (knows(q.id) || q.from === v.of) word(q.x, q.z, name(q.label), tint.get(q.from ?? '') ?? '#f4ebd8', 'place');
    for (const q of d.finds) if (!own || q.known.includes(own.id)) word(q.x, q.z, v.s < 9 ? tell(FINDS[q.kind] ?? FINDS.ruin!) : '', '#d9c9a4', 'find');
    for (const q of d.away) if (!own || homeOf(q) === own.id) word(q.x, q.z, v.s < 14 ? serverText(q.name) : '', tint.get(homeOf(q)) ?? '#f4ebd8', 'walk');
    label();
  };
  const homeOf = (q: LandMap['away'][number]): Id => (q.back ? q.to : q.from);
  const go = (x: number, z: number, dist: number): void => { close(); host.travel([x, Math.max(land.height(x, z), land.water(x, z)), z], dist); };
  const row = (c: string, open: boolean, title: string, line: string, act: string, f: () => void): HTMLElement => h('div', { class: 'maprow', style: '--c:' + c }, h('i', { class: open ? 'open' : '' }), h('div', null, h('b', null, title), h('p', null, line)), btn(act, f));
  const there = (): string => tell(['Go there', 'Перейти']);
  const say = (): void => {
    if (!data) return; const d = data, all = (ids: readonly Id[]): string => ids.map((id) => d.homes.find((q) => q.id === id) ?? d.places.find((q) => q.id === id)).filter((q) => q !== undefined).map((q) => name(q.label)).join(', ');
    fill(chips, [h('button', { class: 'btn small', type: 'button', 'aria-pressed': String(v.of === null), onclick: () => choose(null) }, tell(['Everybody', 'Все'])), ...d.homes.map((q) => h('button', { class: 'btn small', type: 'button', style: '--c:' + tint.get(q.id), 'aria-pressed': String(v.of === q.id), onclick: () => choose(q.id) }, h('i'), name(q.label)))]);
    const folk = (q: MapHome): string => { const s = FOLK[q.people ?? 'human']; return (s ? tell(s) : tell(['A people', 'Народ'])) + ', ' + some(q.living, 'person') + '. ' + (q.met.length ? tell(['Knows of ', 'Знают о местах: ']) + all(q.met) + '.' : tell(['Knows nobody else yet.', 'Пока не знают никого, кроме себя.'])); };
    fill(list, [h('h3', null, tell(['Villages', 'Селения'])), ...d.homes.map((q) => row(tint.get(q.id)!, false, name(q.label), folk(q), there(), () => go(q.x, q.z, 60))),
      ...(d.places.length ? [h('h3', null, tell(['New places', 'Новые места'])), ...d.places.map((q) => row(tint.get(q.from ?? '') ?? '#f4ebd8', true, name(q.label), q.houses ? some(q.living, 'person') + (q.from ? tell([', from ', ', родом: ']) + all([q.from]) : '') + (q.sinceT !== undefined ? ', ' + agoText(q.sinceT, host.world.clock.now, host.world.calendar) : '') : tell(['Visited, nobody stayed', 'Там были, никто не остался']), there(), () => go(q.x, q.z, 45)))] : []),
      ...(d.finds.length ? [h('h3', null, tell(['Found', 'Найдено'])), ...d.finds.map((q) => row('#d9c9a4', true, tell(FINDS[q.kind] ?? FINDS.ruin!), tell(['Known in ', 'Об этом знают: ']) + all(q.known), there(), () => go(q.x, q.z, 30)))] : []),
      h('h3', null, tell(['On the way', 'В пути'])), ...(d.away.length ? d.away.map((q) => row(tint.get(homeOf(q)) ?? '#f4ebd8', true, serverText(q.name) + (q.with ? tell([' and ' + q.with + ' more', ' и ещё ' + q.with]) : ''), (q.back ? tell(['Home to ', 'Домой: ']) : q.guest ? tell(['A guest in ', 'В гостях: ']) : tell(['To ', 'Идёт: '])) + (all([q.to]) || name(q.toLabel)) + ', ' + agoText(q.sinceT, host.world.clock.now, host.world.calendar), tell(['Follow', 'Следить']), () => { close(); host.follow(q.id); })) : [h('p', { class: 'empty' }, tell(['Everybody is at home.', 'Все дома.']))])]);
  };
  const choose = (id: Id | null): void => { v.of = id; hide(); known(); say(); const q = data?.homes.find((x) => x.id === id); if (q) { v.x = q.x; v.z = q.z; } draw(); };
  const hide = (): void => { picked = null; spot.hidden = true; };
  const read = async (): Promise<void> => {
    try { const d = await get<LandMap>('/api/keeper/land', stop.signal), s = JSON.stringify(d); if (s === text || shut) return; const fresh = !data; text = s; data = d; const many: Record<string, number> = {}; for (const q of d.homes) { const p = q.people ?? 'human', l = TINT[p] ?? TINT.human!, i = many[p] ?? 0; many[p] = i + 1; tint.set(q.id, l[i % l.length]!); } known(); if (fresh) frame(); say(); draw(); }
    catch (e) { if (!shut && !data) fill(list, h('p', { class: 'fault' }, messageOf(e))); }
  };
  /** The first look shows everything that is known. */
  const frame = (): void => { if (framed === key || !mask) return; framed = key; W = canvas.clientWidth; H = canvas.clientHeight; const side = W > 900 ? 345 : 0, left = W > 1200 ? 390 : 0, out = data?.away ?? [], ax = Math.min(mask.x, ...out.map((p) => p.x - 150)), az = Math.min(mask.z, ...out.map((p) => p.z - 150)), w = Math.max(mask.x + mask.pic.width * mask.size, ...out.map((p) => p.x + 150)) - ax, q = Math.max(mask.z + mask.pic.height * mask.size, ...out.map((p) => p.z + 150)) - az; v.s = Math.min(FAR, Math.max(3, w / Math.max(200, W - side - left - 60), q / Math.max(200, H - 60))); v.x = ax + w / 2 + ((side - left) / 2) * v.s; v.z = az + q / 2; };
  const zoom = (f: number, px = W / 2, py = H / 2): void => { const s = Math.min(FAR, Math.max(NEAR, v.s * f)); v.x += (px - W / 2) * (v.s - s); v.z += (py - H / 2) * (v.s - s); v.s = s; draw(); };
  const fingers = new Map<number, [number, number]>(); let moved = 0;
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.offsetX, e.offsetY]); if (fingers.size === 1) moved = 0; });
  canvas.addEventListener('pointermove', (e) => { const o = fingers.get(e.pointerId); if (!o) return; const other = [...fingers].find(([k]) => k !== e.pointerId)?.[1], dx = e.offsetX - o[0], dy = e.offsetY - o[1]; moved += Math.abs(dx) + Math.abs(dy); if (other) { const was = Math.hypot(o[0] - other[0], o[1] - other[1]), is = Math.hypot(e.offsetX - other[0], e.offsetY - other[1]); if (is > 10) zoom(was / is, (e.offsetX + other[0]) / 2, (e.offsetY + other[1]) / 2); v.x -= (dx / 2) * v.s; v.z -= (dy / 2) * v.s; } else { v.x -= dx * v.s; v.z -= dy * v.s; } fingers.set(e.pointerId, [e.offsetX, e.offsetY]); draw(); });
  const up = (e: PointerEvent): void => { const had = fingers.delete(e.pointerId); if (had && e.type === 'pointerup' && moved < 6 && !fingers.size) pick(v.x + (e.offsetX - W / 2) * v.s, v.z + (e.offsetY - H / 2) * v.s); };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.012 : 0.0035)), e.offsetX, e.offsetY); }, { passive: false });
  canvas.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { v.x += d[0]! * 90 * v.s; v.z += d[1]! * 90 * v.s; draw(); } else if (e.key === '+' || e.key === '=') zoom(0.7); else if (e.key === '-') zoom(1.43); else return; e.preventDefault(); });
  const pick = (x: number, z: number): void => {
    picked = [x, z]; const y = land.height(x, z), open = v.bare || seen.has(Math.floor(x / PATCH) + ',' + Math.floor(z / PATCH)), wet = y < land.water(x, z), kind = land.water(x, z) > 0.02 && wet ? tell(['Fresh water', 'Пресная вода']) : tell(LANDS[!wet && land.rock(x, z) > 0.3 ? 'rock' : land.biome(x, z)] ?? LANDS.meadow!);
    fill(spot, h('span', null, open ? kind + (wet ? '' : tell([', ' + Math.round(y) + ' m above the sea', ', ' + Math.round(y) + ' м над морем'])) : tell(['Nobody has told of this land.', 'Об этой земле никто не рассказывал.'])), btn([icon('pin'), there()], () => go(x, z, 40), 'primary')); spot.hidden = false; draw();
  };
  const bare = h('button', { class: 'btn small', type: 'button', 'aria-pressed': String(v.bare), onclick: () => { v.bare = !v.bare; bare.setAttribute('aria-pressed', String(v.bare)); draw(); } }, tell(['Also what nobody has seen', 'И то, чего никто не видел']));
  const size = new ResizeObserver(draw), every = window.setInterval(() => { if (!document.hidden) void read(); }, 6000);
  const close = openLayer('mapall', tell(['Map of the land', 'Карта земли']), (end) => [canvas, spot,
    h('div', { class: 'maphead glass' }, h('header', null, h('h2', null, tell(['The known land', 'Известная земля'])), h('button', { class: 'btn quiet icon', type: 'button', 'aria-label': tell(['Close the map', 'Закрыть карту']), onclick: end }, icon('close'))), note, chips, h('div', { class: 'chips' }, bare)), list,
    h('div', { class: 'mapfoot glass' }, btn('−', () => zoom(1.43)), btn('+', () => zoom(0.7)), bar, walk, h('span', { class: 'seed' }, tell(['Land from the seed ', 'Земля из зерна ']), h('b', null, land.seed)))], () => { shut = true; stop.abort(); worker.terminate(); size.disconnect(); window.clearInterval(every); }, true);
  size.observe(canvas); void read(); draw(); return close;
}
let framed = '';
