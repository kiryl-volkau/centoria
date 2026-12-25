// Shared units and conventions. Every package follows these without converting.
//
// Time      integer milliseconds. "t" is simulation time since the board's first morning.
//           Wall time fields always end in "Wall" and hold Date.now() values.
// Length    metres. Right-handed axes, Y up, east is +X, north is -Z.
// Rotation  radians. yaw is the rotation about +Y. yaw 0 faces north (-Z), positive yaw turns
//           towards west, so forward = (-sin(yaw), 0, -cos(yaw)). Quaternions are [x, y, z, w].
// Bearing   radians clockwise from north as a person would say it. yaw = -bearing.
// Mass kg, energy J, temperature in degrees Celsius, power W.
// Sea level is y = 0 at mid tide.

export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export type Id = string;
export type Vec3 = [x: number, y: number, z: number];
export type Quat = [x: number, y: number, z: number, w: number];

export const PROTOCOL = 1;

/** Terrain is served in square chunks. Vertices sit on a regular grid, edges are shared. */
export const CHUNK_SIZE = 64;
export const CHUNK_STEP = 2;
/** Vertices per side: CHUNK_SIZE / CHUNK_STEP + 1. */
export const CHUNK_VERTS = 33;

export interface Calendar {
  daysPerYear: number;
  /** Local year number at t = 0. */
  firstYear: number;
  /** Time of day at t = 0, in ms after midnight. */
  dawnOffset: number;
}

export function dateOf(t: number, c: Calendar): { year: number; day: number; hour: number; minute: number; dayFraction: number } {
  const abs = t + c.dawnOffset;
  const dayIndex = Math.floor(abs / DAY);
  const inDay = abs - dayIndex * DAY;
  return {
    year: c.firstYear + Math.floor(dayIndex / c.daysPerYear),
    day: (((dayIndex % c.daysPerYear) + c.daysPerYear) % c.daysPerYear) + 1,
    hour: Math.floor(inDay / HOUR),
    minute: Math.floor((inDay % HOUR) / MINUTE),
    dayFraction: inDay / DAY,
  };
}

/** Error shape used by every boundary: HTTP bodies, socket replies and worker results. */
export interface Fault {
  code: 'unauthorized' | 'forbidden' | 'not_found' | 'invalid' | 'stale' | 'conflict' | 'unavailable' | 'exhausted' | 'timeout' | 'internal';
  /** Safe to show to the audience of that boundary. Never a host path or stack. */
  message: string;
  retryable?: boolean;
}
