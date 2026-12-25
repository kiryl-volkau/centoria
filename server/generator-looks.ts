// The small looks that abilities out of parts have: a glow in the eyes, or something in the air around somebody. In the words of shared/semblance.ts.
export const EYES = [{ tone: '#dfe9f5', glow: 0.3, pupil: 'none' }, { tone: '#e2b23a', glow: 0.35, pupil: 'slit' }, { tone: '#1c1c22', glow: 0, pupil: 'none' }, { tone: '#8fb7d9', glow: 0.2 }] as const;
export const AURA_ = [{ make: 'motes', tone: '#ffd9a0', much: 0.2, way: 'up' }, { make: 'smoke', tone: '#2a2a33', much: 0.25, when: 'night' }, { make: 'motes', tone: '#e8e2c8', much: 0.35, way: 'still' }, { make: 'motes', tone: '#9a958a', much: 0.15, way: 'down' }, { make: 'embers', tone: '#ff8a3a', much: 0.25 }, { make: 'light', tone: '#ffe9c0', wide: 1.6, much: 0.25 }, { make: 'mist', tone: '#cfe2f2', much: 0.25 }, { make: 'motes', tone: '#bfe6d2', much: 0.2, way: 'up' }] as const;
/** The first leaves the colour as it is. */
export const TONES = [undefined, undefined, '#a9c7e8', '#c9a2d8', '#9fd6b0'] as const;
