// Steps the engine lays out for ordinary days. They run through the same verbs as chosen ones.
import type { Id, Vec3 } from '../shared/units.ts';
import type { Anim } from '../shared/scene.ts';
import type { Step } from '../shared/mind.ts';

/** Engine steps may name things by raw id with a leading "#" and spots on the ground as "@x,z". A mind can use neither. */
export interface Habit extends Step {
  /** Tries to get near the target so far. Set by the loop. */
  near?: number;
  /** For wait: what the body shows meanwhile. */
  anim?: Anim;
  /** For wait: what an onlooker would say they are doing, for example "sweeping". */
  as?: string;
  /** For gift: which one, where somebody has two of a kind, by when in life it came. */
  stage?: string;
  /** For wait: whom they are turned to. */
  with?: Id;
  /** For wait: what they face. */
  face?: Vec3;
  /** For wait: keep the present seat or bed. */
  settled?: boolean;
  /** For wait: what the time spent brings, for the whole step. stress and energy are changes. */
  gain?: { stress?: number; energy?: number; warmth?: number; skill?: string; amount?: number; tie?: number; /** A craft picked up meanwhile from the person beside them, by key from arts.ts. */ art?: string };
}
export const id = (x: Id): string => '#' + x;
export const spot = (x: number, z: number): string => `@${x.toFixed(2)},${z.toFixed(2)}`;
