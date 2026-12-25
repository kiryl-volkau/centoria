// Looking other than before, and looking for somebody by how they look. Both are open to everybody and asked of nobody.
import { MINUTE } from '../shared/units.ts';
import type { Step } from '../shared/mind.ts';
import { HAIRS, hairWord, parseWant, styleOf } from '../shared/looks.ts';
import type { Person } from './state.ts';
import type { World } from './world.ts';
import { LOOKS, fitting, viewOf, watchLooks, wellKnown } from './looks.ts';
import { visiblePeople } from './perception.ts';
import { VERBS, nearTool } from './verbs.ts';
import { chance, dist2 } from './util.ts';

/** Dyes that grow and lie about: walnut and oak bark, madder root, woad leaf, ash and lime, soot. */
const DYES: Record<string, [hue: number, dark: number]> = { black: [0.4, 0.97], brown: [0.5, 0.6], red: [0.02, 0.32], fair: [0.62, 0.1], grey: [2, 0.4], blue: [3 + 215 / 360, 0.5], green: [3 + 120 / 360, 0.55] };
const STYLES: Record<string, number> = { short: 0, chin: 1, knot: 2, loose: 3, ponytail: 4, braids: 5, shaved: 6, curls: 7 };
/** How much hair a style needs. Cut hair does not grow back while one stands there. */
const LONG = new Set([2, 3, 4, 5]), cloth = (w: World, p: Person): boolean => w.held(p).some((t) => t.model === 'cloth') || !!w.worn(p, 'body') || p.look.over === 'hood' || p.look.over === 'mantle';
const plants = (w: World, p: Person): boolean => w.held(p).some((t) => t.model === 'herb') || w.around(w.at(p), 2.5).some((t) => t.model === 'herb' && !t.held) || [...w.store.t.plant.values()].some((x) => Math.hypot(x.x - w.at(p)[0], x.z - w.at(p)[2]) < 6);

if (LOOKS.on) {
  VERBS.groom = { means: 'Change your looks: dye with plants (colour in label), cut or shave with a knife, hood of cloth.', fields: ['manner', 'label'], manners: [...Object.keys(STYLES), 'dye', 'shave', 'trim', 'hood', 'unhood'], offered: (w, p) => p.posture !== 'collapsed' && !p.carriedBy && w.age(p) >= 10 && (!!nearTool(w, p, 'knife') || p.look.over === 'hood' || cloth(w, p) || w.held(p).some((t) => t.model === 'herb')),
    begin(w, p, s) {
      const m = s.manner ?? ''; if (m === 'dye') { const c = Object.keys(DYES).find((k) => (s.label ?? '').toLowerCase().includes(k)); if (!c) return 'You have to choose a colour: ' + Object.keys(DYES).join(', ') + '.'; if (!plants(w, p)) return 'There is no plant here to make a dye from.'; return { ms: 12 * MINUTE, anim: 'reach', data: { dye: c } }; }
      if (m === 'shave' || m === 'trim') { if (p.look.beard < 0.12) return 'You have no beard.'; return nearTool(w, p, 'knife') ? { ms: 5 * MINUTE, anim: 'reach' } : 'You need a knife for that.'; }
      if (m === 'hood') return p.look.over === 'hood' ? 'Your hood is up already.' : cloth(w, p) ? { ms: 3000, anim: 'reach' } : 'You have no cloth to draw over your head.'; if (m === 'unhood') return p.look.over === 'hood' ? { ms: 2000, anim: 'reach' } : 'You wear no hood.';
      if (!(m in STYLES)) return 'You have to choose what to do: ' + VERBS.groom.manners!.join(', ') + '.'; const from = styleOf(p.look), to = STYLES[m]!; if (from === to) return 'Your hair is like that already.'; if (LONG.has(to) && !LONG.has(from)) return 'Your hair is too short for that.'; if (!LONG.has(to) && !nearTool(w, p, 'knife')) return 'You need a knife to cut it.';
      return { ms: 6 * MINUTE, anim: 'reach' };
    },
    finish(w, p, s, a) {
      const m = s.manner!, l = p.look; if (m === 'dye') { const [hue, dark] = DYES[a.data!.dye as string]!; l.own = { hairHue: l.own?.hairHue ?? l.hairHue, hairDark: l.own?.hairDark ?? l.hairDark, t: w.now }; l.hairHue = hue; l.hairDark = dark; } else if (m === 'shave') l.beard = 0; else if (m === 'trim') l.beard = Math.min(l.beard, 0.25); else if (m === 'hood') { p.under = l.over; l.over = 'hood'; } else if (m === 'unhood') { l.over = p.under; p.under = undefined; } else l.hairStyle = STYLES[m]!;
      w.touch(p); if (m !== 'hood' && m !== 'unhood') watchLooks(w); return m === 'hood' ? 'The cloth hides your hair, and from the side or from behind your face as well.' : m === 'unhood' ? 'Your hair and your face are open to see again.' : m === 'shave' ? 'Your chin is bare.' : m === 'trim' ? 'Your beard is short now.' : 'You have ' + HAIRS[styleOf(l)]!(hairWord(l, w.stage(p))) + ' now.';
    } };
  VERBS.seek = { means: 'Find somebody by their looks, given in text.', fields: ['text'], offered: (w, p) => p.posture !== 'collapsed' && !p.carriedBy && !w.swimming(p) && w.age(p) >= 6,
    begin(w, p, s) {
      const want = parseWant(s.text ?? ''), x = s as Step & { legs?: number; past?: string[] }; if (!want) return 'You have to say in text how they look.'; const past = new Set(x.past ?? []), seen = visiblePeople(w, p).filter((q) => !q.being && q.alive && !past.has(q.id)), hit = fitting(w, p, want, seen, (q) => viewOf(w, p, q))[0];
      if (hit) { s.target = '#' + hit.q.id; const g = VERBS.go.begin(w, p, s); if (typeof g === 'string') { x.past = [...past, hit.q.id]; s.target = undefined; return g; } return { ...g, data: { ...g.data, sought: hit.q.id } }; }
      // Nobody in sight fits. People are met where people live, so the search goes from one house to the next.
      const at = w.at(p), legs = x.legs ?? 0, spots = [...w.store.t.structure.values()].filter((h) => /^(?:house|hut|hall|well|workshop|smithy|school|library|chapel|shrine|kitchen|keep)$/.test(h.kind) && h.island === p.island && dist2(h.pos, at) > 8 && dist2(h.pos, at) < 260).sort((a, b) => dist2(a.pos, at) - dist2(b.pos, at)).slice(0, 6); if (legs >= 6 || !spots.length) return 'You have looked about and seen nobody like that.';
      s.target = '#' + spots[Math.floor(chance(w.seed, p.id, legs, Math.floor(w.now / MINUTE), 'seek') * spots.length)]!.id; const g = VERBS.go.begin(w, p, s); return typeof g === 'string' ? g : { ...g, ms: Math.min(g.ms, 25_000), data: { ...g.data, leg: true } };
    },
    finish(w, p, s, a) {
      const x = s as Step & { legs?: number; past?: string[] }; if (a.data?.leg) { w.halt(p); p.plan.unshift({ ...x, target: undefined, legs: (x.legs ?? 0) + 1 } as Step); return; }
      const q = w.person(a.data?.sought as string | undefined), want = parseWant(s.text ?? ''); if (!q || !want) return 'They are gone.'; if (dist2(w.at(q), w.at(p)) > 5) { const n = (x.legs ?? 0) + 1; if (n < 7) { w.halt(p); p.plan.unshift({ ...x, target: undefined, legs: n } as Step); return; } return 'You did not catch up with them.'; }
      const near = fitting(w, p, want, [q], () => ({ near: 3 }))[0]; w.interrupt(p, 'something_unfamiliar'); if (near?.all) return 'Before you stands ' + wellKnown(w, p, q) + (p.knows[q.id] ? ', and it is ' + w.called(p, q) : '') + '.';
      if ((x.legs ?? 0) < 6 && !near) { p.plan.unshift({ ...x, target: undefined, legs: (x.legs ?? 0) + 1, past: [...(x.past ?? []), q.id] } as Step); return; } return 'From near it is somebody else than you looked for: ' + wellKnown(w, p, q) + '.';
    } };
}
