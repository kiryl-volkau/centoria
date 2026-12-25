// What the hand does with the things of the deeps, in place of a plain "use".
import type { Id } from '../../../shared/units.ts';

type Pair = readonly [string, string];
const GATES: readonly (readonly [string, Pair | null])[] = [
  ['a heavy door', ['Open', 'Открыть']], ['an open door', ['Close', 'Закрыть']], ['a swollen door', ['Force it', 'Толкнуть плечом']], ['a way filled', ['Clear away the stones', 'Разобрать камни']], ['iron bars', ['Lift', 'Поднять']],
  ['a stretch of wall', ['Break through', 'Пробить стену']], ['a door with an iron lock', ['Unlock', 'Отпереть']], ['a door with a carved mouth', ['Look at it', 'Рассмотреть']],
  ['a door forced', null], ['a cleared way', null], ['bars raised', null], ['a gap where', null], ['a stone door that stands open', null],
];
const HANDS: Record<string, Pair> = { new: ['Dig a way down', 'Копать спуск'], well: ['Sink a shaft for a well', 'Рыть колодец'], sink: ['Dig on', 'Копать дальше'], on: ['Dig here', 'Копать здесь'], deeper: ['Dig steps further down', 'Рыть ступени вниз'], out: ['Dig up into the open', 'Пробиться наверх'], prop: ['Set a prop', 'Поставить подпорку'], door: ['Hang a door', 'Навесить дверь'], bail: ['Bail out the water', 'Вычерпать воду'], snare: ['Stretch a cord across', 'Натянуть верёвку'] };
/** How well a pseudo target fits where the eyes go, null when it does not: a wall wants a level look, a roof one upward, a floor one down. */
export function dugAim(ref: Id, pitch: number): number | null { const k = ref.slice(3); if (!ref.startsWith('dv:')) return null; if (k === 'on' || k === 'door' || k === 'snare') return Math.abs(pitch) < 0.6 ? { on: 0.55, door: 0.6, snare: 0.65 }[k] : null; if (k === 'prop' || k === 'out') return pitch > 0.3 ? (k === 'prop' ? 0.4 : 0.45) : null; return pitch < -0.5 ? ({ bail: 0.5, sink: 0.55, new: 0.6, deeper: 0.62 }[k] ?? 0.66) : null; }
function dugUse(id: Id, what: string): Pair | null | undefined {
  if (id.startsWith('dv:')) return HANDS[id.slice(3)]; const k = /_(m[a-z]+\d*|u|d|o\d+|b\d+|back\d+|g\d+|t\d+|n\d+)$/.exec(id)?.[1] ?? ''; if (!k) return undefined;
  if (k[0] === 'm') return /digging|not deep|shaft/.test(what) ? ['Dig on', 'Копать дальше'] : /ladder/.test(what) ? ['Climb down', 'Спуститься'] : ['Go in', 'Войти']; if (k === 'u') return ['Go up', 'Подняться']; if (k === 'd') return ['Go down', 'Спуститься']; if (k[0] === 'o') return ['Climb out', 'Выбраться наружу']; if (k[0] === 'b') return ['Climb through', 'Пролезть']; if (k[0] === 'n') return ['Look at it', 'Рассмотреть'];
  if (k[0] === 't') return /gone off|harmless/.test(what) ? null : ['Make it harmless', 'Обезвредить']; return /^a (?:broken|door with a broken)/.test(what) ? null : /^an open/.test(what) ? ['Close', 'Закрыть'] : ['Open', 'Открыть'];
}
/** The word for it, null when there is nothing left to do, undefined for everything that does not belong to a deep. */
export function deepUse(id: Id, what: string): Pair | null | undefined {
  if (id.startsWith('dv')) return dugUse(id, what);
  if (!id.startsWith('dp_')) return undefined; if (id.startsWith('dp_hid_')) return ['Look closer', 'Рассмотреть'];
  const m = /_(m[a-z]+|u|d|s|g\d+(?:r|p|l\d+|b\d+)?|c\d+|t\d+|x.*)$/.exec(id), k = m?.[1] ?? ''; if (!k) return undefined;
  if (k[0] === 'm') return ['Go in', 'Войти']; if (k === 'u') return ['Go up', 'Подняться']; if (k === 'd') return ['Go down', 'Спуститься']; if (k === 's') return ['Let yourself down', 'Спуститься в шахту'];
  if (k[0] === 'c') return ['Look at it', 'Рассмотреть']; if (k[0] === 't') return /gone off|harmless/.test(what) ? null : ['Make it harmless', 'Обезвредить']; if (k[0] === 'x') return ['Search', 'Обыскать'];
  if (/l\d+$/.test(k)) return ['Pull', 'Потянуть']; if (/p$/.test(k)) return ['Press', 'Нажать']; if (/b\d+$/.test(k)) return /, lit$/.test(what) ? ['Put out', 'Потушить'] : ['Light', 'Зажечь'];
  const g = GATES.find(([en]) => what.startsWith(en)); return g ? g[1] : ['Try it', 'Попробовать'];
}
