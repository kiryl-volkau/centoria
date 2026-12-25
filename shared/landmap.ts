// The map of an endless land: what each home knows of it, and who is out there. Nothing on it that nobody has found.
import type { Id } from './units.ts';

/** Side of a square of the land as people remember it, in metres. */
export const PATCH = 256;
/** GET /api/keeper/land, for the owner and for whoever has every right. */
export interface LandMap {
  /** The words this land was made from. */ seed: string;
  homes: MapHome[]; places: MapPlace[]; away: MapWalker[]; finds: MapFind[];
}
export interface MapHome {
  id: Id; label: string; x: number; z: number; living: number;
  /** Its people by the key in shared/races.ts. Missing for humans. */ people?: string;
  /** Squares somebody walked and told of, as x and z one after the other. */ seen: number[];
  /** Other homes it has heard of. */ met: Id[];
}
/** Open country somebody went to: with houses, or only visited. */
export interface MapPlace { id: Id; label: string; x: number; z: number; living: number; houses: number; from?: Id; sinceT?: number }
export interface MapWalker { id: Id; name: string; x: number; z: number; from: Id; to: Id; toLabel: string; back: boolean; with: number; sinceT: number; guest: boolean }
/** A way down or an old place that several people know of. */
export interface MapFind { id: Id; kind: string; x: number; z: number; /** The homes whose people know of it. */ known: Id[] }
