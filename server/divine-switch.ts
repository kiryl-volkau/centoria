// The switch of the role of God, and the few questions other files ask about it. Besides types only the switch itself is taken in here, so nobody closes a circle by asking.
import type { GodShape, SignKind } from '../shared/god.ts';
import type { Id, Vec3 } from '../shared/units.ts';
import type { Power } from '../shared/visitor.ts';
import type { World } from './world.ts';
import { part } from './parts.ts';

/** On in a world founded with this part. While it is off nobody has the role, no prayer is kept and no world is changed. */
export const DIVINE = part('divine', 'CENTORIA_DIVINE');
export interface Sign { id: Id; sign: SignKind; pos: Vec3; fromT: number; untilT: number; place: string; saw: Id[] }
export interface Dream { t: number; text: string; lang: string; meant?: string }
/** Kept with the world. Everything goes by the id of the person somebody from outside enters as. */
export interface GodMeta { worn: Record<Id, GodShape>; signs: Sign[]; dreams: Record<Id, Dream[]>; blessed: Record<Id, number>; /** Up to when the prayers were looked through. */ seenT?: number; /** Stones with a commandment on them. */ stones?: Id[]; /** What people said to the light or to a voice out of nowhere, the last of it. */ said?: { who: Id; t: number; text: string }[] }

const VISITOR = 'pp_visitor', LIGHT = 'gd_';
/** The figure of light is a person of its own. Nobody who knows the one who walks unrecognised knows the other by that. */
export const isLight = (id: Id | undefined): boolean => !!id?.startsWith(LIGHT);
export const ownerOf = (id: Id): Id => (isLight(id) ? id.slice(LIGHT.length) : id);
export const lightOf = (id: Id): Id => LIGHT + ownerOf(id);
/** Whether somebody may have the role: the owner of the world, and whoever they made their equal. */
export const godly = (w: World, id: Id): boolean => DIVINE.on && (ownerOf(id) === VISITOR || !!w.may?.(ownerOf(id), 'all'));
export const wornBy = (w: World, id: Id): GodShape | undefined => (godly(w, id) ? w.store.meta.god?.worn[ownerOf(id)] : undefined);
/** Whatever somebody says to the light or to the voice is heard, wherever the one is they say it to. */
export function saidBack(w: World, p: Id, to: Id, text: string): void { const g = w.store.meta.god; if (DIVINE.on && g && isLight(to) && wornBy(w, to)) g.said = [...(g.said ?? []), { who: p, t: w.now, text: text.slice(0, 400) }].slice(-80); }
export const blessed = (w: World, id: Id): boolean => DIVINE.on && (w.store.meta.god?.blessed[id] ?? 0) > w.now;

const lasting = (id: string, name: string, ...does: Power['does']): Power => ({ id: 'god-' + id, name, does });
/** Open to God besides everything they put together themselves. The first is always on. */
export const godPowers = (g: GodShape): Power[] => [
  lasting('whole', 'Nothing hurts, nothing tires', { kind: 'unhurt' }, { kind: 'untiring' }), lasting('light', 'Light', { kind: 'glow' }), lasting('shape', 'Stature', { kind: 'size', by: g.size }),
  lasting('fly', 'Rise into the air', { kind: 'fly' }), lasting('unseen', 'Go unseen', { kind: 'unseen' }), lasting('through', 'Through walls', { kind: 'through_walls' }), lasting('water', 'Walk on water', { kind: 'on_water' }), lasting('lift', 'Lift without touching', { kind: 'lift' }),
];
