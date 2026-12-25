// The switch of buildings by somebody's own plan, and what the rest of the engine asks of them. In a file of its own, so that nobody has to load the whole of it to ask.
import type { Vec3 } from '../shared/units.ts';
import type { House } from '../shared/house.ts';
import type { Habit } from './habit.ts';
import type { Person, Structure, Thing } from './state.ts';
import type { World } from './world.ts';
import { part } from './parts.ts';
/** Buildings that somebody thinks up and raises room by room. A world has it by "own_plans" among its parts. It founds nothing, so a running world can be given it at any time. */
export const OWN_PLANS = part('own_plans', 'CENTORIA_OWN_PLANS');
/** Filled in by rooms.ts. */
export const ROOMS: {
  /** What somebody without a roof of their own sets out to raise around a place, instead of the usual hut. */ home?: (w: World, p: Person, from: Vec3) => Habit[] | undefined;
  /** What an eye can tell of a building just now. */ signs?: (w: World, p: Person, st: Structure) => string[];
  /** The building drawn on a sheet. */ sheet?: (w: World, t: Thing | undefined) => House | undefined;
  /** Flames have eaten much of a building. */ burned?: (w: World, st: Structure, much: number) => void; /** How much warmth the walls round a place keep, 6 for an ordinary house. */ warmth?: (w: World, at: Vec3) => number | undefined;
  /** Whether a step finds its own way to the right room of a building, so that nobody has to be led to its doorstep first. */ leads?: (w: World, verb: string, st: string | undefined) => boolean;
  /** A finished room that somebody means for prayer, as a house of its own with one door: the first of a place, or that of one building. */ chapel?: (w: World, site: string, of?: string) => Structure | undefined;
} = {};
