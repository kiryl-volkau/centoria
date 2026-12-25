// Beings and things written by hand in the language of semblance.ts: they show what it can do and serve as a measure for what a model writes.
import type { Semblance } from './semblance.ts';

const VAMPIRE: Semblance = {
  v: 1, tones: { night: '#17131c', blood: '#7d0f1e', vein: '#51365e' },
  body: { as: 'person', skin: { tone: '#e4dfe3', by: 0.86 }, pattern: { kind: 'veins', tone: 'vein', size: 9, much: 0.5 }, eyes: { tone: '#c8101c', white: '#f0dede', glow: 0.55, pupil: 'slit' }, hair: { tone: '#15121a' }, cloth: { main: 'night', trim: 'blood' }, shape: { bulk: 0.92 } },
  parts: [{ make: 'fangs' }, { make: 'claws', size: 0.55, tone: '#2a2026' }, { make: 'coat', kind: 'long', collar: 'high', tone: 'night', tip: 'blood' }],
  bearing: { lean: -2, head: [-4, 0, 0], step: 1.1, sway: 0.4 }, aura: [{ make: 'mist', tone: '#3a3040', much: 0.3, when: 'night' }],
  sounds: [{ of: 'heart', loud: 0.3, when: 'near' }, { name: 'hiss', of: 'hiss', loud: 0.45, when: 'called' }], end: { how: 'ash' }, change: { how: 'shadow', ms: 2200 },
};
export const SAMPLES: Record<string, Semblance> = {
  vampire: VAMPIRE,
  vampire_winged: { ...VAMPIRE, parts: [...VAMPIRE.parts!, { make: 'wings', kind: 'bat', size: 1.15, tone: '#1d151c', tip: '#6a1222' }], ways: { fly: 'take_wing' } },
  werewolf: {
    v: 1, tones: { coat: '#4a4038', pale: '#8a7b66' },
    body: { as: 'beast', skin: { tone: 'coat', by: 1 }, pattern: { kind: 'fur', tone: '#2a231f', size: 5, much: 0.6 }, eyes: { tone: '#e8a91c', glow: 0.6, pupil: 'round' }, hair: { style: 'none' }, shape: { tall: 1.14, arms: 1.24, legs: 0.98, shoulders: 1.32, bulk: 1.3, head: 1.08 } },
    parts: [{ make: 'muzzle', tone: 'coat', tip: 'pale' }, { make: 'ears', kind: 'wolf', tone: 'coat', tip: 'pale' }, { make: 'mane', tone: '#352c26', tip: 'pale' }, { make: 'claws', size: 1.2, feet: true, tone: '#1c1815' }, { make: 'tail', kind: 'fur', tone: 'coat', tip: '#2a231f' }],
    bearing: { lean: 17, crouch: 0.35, head: [12, 0, 0], arms: 'forward', step: 1.2, sway: 1.3 }, ways: { run: 'stalk' }, sounds: [{ of: 'growl', loud: 0.45, when: 'near', pitch: 0.8 }, { name: 'howl', of: 'howl', loud: 0.6, when: 'called' }], change: { how: 'tears', ms: 3200 },
  },
  risen_dead: {
    v: 1, tones: { flesh: '#79806a', earth: '#4a3f33' },
    body: { as: 'person', skin: { tone: 'flesh', by: 0.9 }, pattern: { kind: 'rot', tone: '#3f2c2a', size: 11, much: 0.62 }, eyes: { tone: '#cfd8c4', white: '#b9bfa8', glow: 0.35, pupil: 'none' }, hair: { tone: '#3b372f' }, cloth: { main: '#5b5246', trim: 'earth' }, shape: { bulk: 0.7 } },
    parts: [{ make: 'claws', size: 0.45, tone: '#33291f' }, { make: 'coat', kind: 'ragged', tone: '#5b5246', tip: 'earth', collar: 'none', size: 0.8 }],
    bearing: { lean: 12, head: [-12, 6, 18], step: 0.6, sway: 2.2, stiff: 0.6 }, ways: { idle: 'shamble', walk: 'shamble', run: 'shamble' }, aura: [{ make: 'flies', much: 0.25 }], sounds: [{ of: 'moan', loud: 0.35, when: 'now and then', pitch: 0.8 }], end: { how: 'crumbles' }, change: { how: 'grows', ms: 4000 },
  },
  stone_person: {
    v: 1, tones: { rock: '#8b8a84', moss: '#5f6f45', seam: '#e5842f' },
    body: { as: 'stone', skin: { tone: 'rock' }, pattern: { kind: 'cracks', tone: 'seam', size: 17, much: 0.4, glow: 0.7 }, eyes: { tone: 'seam', glow: 0.9, pupil: 'none' }, shape: { tall: 1.2, shoulders: 1.4, arms: 1.14, bulk: 1.55, head: 0.86 } },
    parts: [{ make: 'ball', on: 'chest', both: true, at: [8, 80.5, -1], size: [6.5, 2.8, 6], tone: 'moss', tip: '#8a9a5a' }, { make: 'crystals', size: 0.7, tone: 'rock', tip: 'seam', glow: 0.4 }], bearing: { lean: 6, step: 0.7, sway: 1.5, stiff: 0.8 }, sounds: [{ of: 'grind', loud: 0.4, when: 'moving', pitch: 0.7 }], end: { how: 'crumbles' }, change: { how: 'grows', ms: 4500 },
  },
  living_shadow: {
    v: 1, tones: { dark: '#0c0b12' },
    body: { as: 'shade', skin: { tone: 'dark' }, eyes: { tone: '#dfe8ff', glow: 1, pupil: 'none' }, shape: { tall: 1.1, arms: 1.3, bulk: 0.78 } },
    parts: [{ make: 'claws', size: 1.5, tone: 'dark' }, { make: 'hood', tone: 'dark', solid: 0.75 }], bearing: { lean: 6, float: 5, step: 0.8, sway: 0.2, arms: 'spread' }, aura: [{ make: 'smoke', tone: 'dark', much: 0.7, way: 'up' }, { make: 'dark', wide: 3.5, much: 0.6 }], sounds: [{ of: 'whisper', loud: 0.35, when: 'near' }], end: { how: 'mist', tone: 'dark' }, change: { how: 'shadow', ms: 2000 },
  },
  siren: {
    v: 1, tones: { sea: '#2f8f8c', deep: '#15505e', shell: '#f1d9c4' },
    body: { as: 'person', skin: { tone: '#bfe0d6', by: 0.7 }, pattern: { kind: 'scales', tone: 'sea', size: 4, much: 0.5 }, eyes: { tone: '#35e0c8', glow: 0.5, pupil: 'slit' }, hair: { tone: '#1f6f74', style: 'none' }, cloth: { main: 'deep', trim: 'shell' }, shape: { bulk: 0.88 } },
    parts: [{ make: 'hair', kind: 'floating', tone: '#1b6a70', tip: '#58c9b8' }, { make: 'ears', kind: 'fin', tone: 'sea', tip: 'shell' }, { make: 'fins', tone: 'sea', tip: '#a6ece0', solid: 0.8 }, { make: 'gown', tone: 'deep', tip: '#4fb9ad' }],
    bearing: { head: [6, 0, 5], sway: 1.8, step: 0.9 }, aura: [{ make: 'drops', tone: '#a6ece0', much: 0.3 }], sounds: [{ name: 'song', of: 'song', loud: 0.5, when: 'called' }], change: { how: 'mist', ms: 2400, tone: '#a6ece0' },
  },
  small_dragon: {
    v: 1, form: { kind: 'dragon', tall: 1.5, tone: '#8f2f22', belly: '#d8a25a', mark: '#3a1512', pattern: { kind: 'scales', tone: '#5b1c17', size: 7, much: 0.6 }, eyes: { tone: '#ffc531', glow: 0.8 } },
    aura: [{ make: 'smoke', tone: '#6d6660', much: 0.2, on: 'head' }], sounds: [{ of: 'growl', loud: 0.45, pitch: 0.6, when: 'near' }, { name: 'wings', of: 'wings', loud: 0.45, when: 'called' }], end: { how: 'falls' }, change: { how: 'fire', ms: 2600 },
  },
  insect_queen: {
    v: 1, tones: { shell: '#2b1f33', gleam: '#7d5bb0', amber: '#e0a030' },
    body: { as: 'insect', skin: { tone: 'shell' }, pattern: { kind: 'stripes', tone: 'gleam', size: 9, much: 0.35 }, eyes: { tone: 'amber', glow: 0.6, pupil: 'none' }, shape: { tall: 1.18, arms: 1.12, bulk: 0.85 } },
    parts: [{ make: 'wings', kind: 'insect', tone: '#cbb8e8', tip: 'gleam', solid: 0.45 }, { make: 'extra_arms', tone: 'shell' }, { make: 'crown', kind: 'points', tone: 'amber', size: 1.1 }, { make: 'tail', kind: 'sting', tone: 'shell', tip: 'amber' }, { make: 'extra_eyes', tone: 'amber', glow: 0.6 }],
    bearing: { lean: 4, sway: 0.4, step: 0.9, arms: 'folded' }, aura: [{ make: 'flies', tone: 'amber', much: 0.35 }], sounds: [{ of: 'buzz', loud: 0.3, when: 'near' }, { of: 'click', loud: 0.35, when: 'now and then' }], end: { how: 'swarm' }, change: { how: 'swarm', ms: 2600 },
  },
  cursed_sword: {
    v: 1, keep: true, tones: { iron: '#1c171b', glow: '#ff5a1c' },
    parts: [
      { make: 'plate', at: [0, 0, 0], outline: [[-30, 3.4], [-14, 4.2], [-11, 3.2], [6, 4.0], [9, 3.0], [27, 3.6], [30, 2.7], [42, 2.9], [51, 0], [42, -2.9], [31, -2.6], [28, -3.7], [12, -3.0], [9, -4.0], [-8, -3.2], [-11, -4.3], [-30, -3.4]], thick: 2.1, tone: 'iron', tip: '#4a2a22', pattern: { kind: 'cracks', tone: 'glow', size: 7, much: 0.8, glow: 1 } },
      { make: 'spike', at: [-29, 2, 0], to: [-20, 15, 0], r: 1.9, bend: [-5, 1, 0], tone: 'iron', tip: 'glow', glow: 0.15 }, { make: 'spike', at: [-29, -2, 0], to: [-20, -15, 0], r: 1.9, bend: [-5, -1, 0], tone: 'iron', tip: 'glow', glow: 0.15 },
      { make: 'spike', at: [-30, 1, 0], to: [-37, 9, 0], r: 1.4, bend: [2, 2, 0], tone: 'iron' }, { make: 'spike', at: [-30, -1, 0], to: [-37, -9, 0], r: 1.4, bend: [2, -2, 0], tone: 'iron' },
      { make: 'ball', at: [-29, 0, 0], size: [2.6, 3.4, 3.4], tone: 'glow', glow: 0.9 }, { make: 'spike', at: [-49, 0, 0], to: [-56, 0, 0], r: 1.9, tone: 'iron' }],
    aura: [{ make: 'smoke', tone: '#2a2226', much: 0.35 }, { make: 'embers', tone: 'glow', much: 0.4 }, { make: 'light', tone: 'glow', wide: 2.2, much: 0.35 }], sounds: [{ of: 'whisper', loud: 0.25, when: 'near', pitch: 0.7 }],
  },
  /** One who commands the others: tall, horned, winged, cold in bearing. Put on whoever carries it, the peoples keep their own faces and ears. */
  demon_head: {
    v: 1, tones: { night: '#16111b', blood: '#8c0f22', horn: '#2a2024', gold: '#c99a3f', vein: '#a3162a' },
    body: { as: 'person', skin: { tone: '#ddd3da', by: 0.82 }, pattern: { kind: 'veins', tone: 'vein', size: 10, much: 0.42, glow: 0.5 }, eyes: { tone: '#ff1f2d', white: '#2a0c12', glow: 0.95, pupil: 'slit' }, hair: { tone: '#0f0c12' }, cloth: { main: 'night', trim: '#3a1820' }, shape: { tall: 1.08 } },
    parts: [{ make: 'horns', kind: 'back', size: 1.25, tone: 'horn', tip: 'blood' }, { make: 'wings', kind: 'bat', size: 1.35, tone: '#1b131b', tip: 'blood' }, { make: 'crown', kind: 'bone', tone: 'horn', tip: 'gold', size: 0.9 }, { make: 'coat', kind: 'long', collar: 'high', tone: 'night', tip: 'blood', size: 1.1 }, { make: 'fangs' }, { make: 'claws', size: 0.9, tone: '#1c1418', tip: 'blood' }],
    bearing: { lean: -3, head: [-5, 0, 0], step: 1.05, sway: 0.3, float: 0 }, aura: [{ make: 'embers', tone: '#ff4a2a', much: 0.3 }, { make: 'dark', wide: 4, much: 0.35 }, { name: 'sign', make: 'mark', tone: 'blood', wide: 5, when: 'called' }],
    moves: {}, sounds: [{ of: 'heart', loud: 0.3, when: 'near', pitch: 0.7 }, { name: 'whisper', of: 'whisper', loud: 0.35, when: 'called' }], ways: { fly: 'take_wing' }, end: { how: 'ash', tone: 'blood' }, change: { how: 'fire', ms: 3000, tone: 'blood' },
  },
  /** Somebody of any people who became one of them. Skin, horns and eyes are new, face, build, ears and tusks stay theirs. */
  demon: {
    v: 1, tones: { hide: '#7c2c30', horn: '#241b1d', ember: '#ff7a2a' },
    body: { as: 'person', skin: { tone: 'hide', by: 0.72 }, pattern: { kind: 'cracks', tone: 'ember', size: 13, much: 0.26, glow: 0.6 }, eyes: { tone: 'ember', white: '#1b0c0c', glow: 0.85, pupil: 'slit' }, hair: { tone: '#181214' }, cloth: { main: '#2c2226', trim: '#6b1b20' }, shape: { shoulders: 1.12, bulk: 1.12, arms: 1.05 } },
    parts: [{ make: 'horns', kind: 'curved', tone: 'horn', tip: 'ember' }, { make: 'fangs', lower: true }, { make: 'claws', tone: 'horn' }, { make: 'tail', kind: 'spade', tone: 'hide', tip: 'horn' }],
    bearing: { lean: 7, crouch: 0.1, head: [4, 0, 0], step: 1.1, sway: 1.1 }, aura: [{ make: 'embers', tone: 'ember', much: 0.15, when: 'night' }], sounds: [{ of: 'growl', loud: 0.3, when: 'near', pitch: 0.75 }], end: { how: 'ash' }, change: { how: 'fire', ms: 2600 },
  },
  /** The sword from the dream while it sleeps: plain, dull, only a thread of light along the blade. */
  waking_sword: {
    v: 1, keep: true, tones: { dawn: '#bfe3ff' }, parts: [{ make: 'box', at: [6, 0, 0], size: [64, 1.0, 2.5], tone: 'dawn', glow: 0.25, pattern: { kind: 'runes', tone: '#5f7f96', size: 3, much: 0.8 } }, { make: 'ball', at: [-29, 0, 0], size: [2.2, 2.6, 2.6], tone: '#6d8fa8' }], sounds: [{ of: 'hum', loud: 0.15, when: 'near', pitch: 1.4 }],
  },
  /** The same sword awake in the hand it waited for. */
  waking_sword_awake: {
    v: 1, keep: true, tones: { dawn: '#d9f0ff', gold: '#ffd27a' },
    parts: [
      { make: 'plate', at: [0, 0, 0], outline: [[-28, 4.2], [-20, 5.6], [36, 4.6], [58, 0], [36, -4.6], [-20, -5.6], [-28, -4.2]], thick: 2.2, tone: 'dawn', tip: '#8fc8ff', glow: 1, solid: 0.5 }, { make: 'box', at: [8, 0, 0], size: [72, 1.6, 2.8], tone: '#ffffff', glow: 1 },
      { make: 'plate', at: [-29, 0, 0], outline: [[-2.5, 1], [2.5, 2], [7, 8], [16, 14], [7, 13.5], [0, 10], [-3, 6]], thick: 2.6, tone: 'gold', glow: 0.35 }, { make: 'plate', at: [-29, 0, 0], outline: [[-2.5, -1], [2.5, -2], [7, -8], [16, -14], [7, -13.5], [0, -10], [-3, -6]], thick: 2.6, tone: 'gold', glow: 0.35 }, { make: 'ball', at: [-29, 0, 0], size: [2.8, 3.4, 3.4], tone: 'dawn', glow: 1 }, { make: 'ball', at: [-50, 0, 0], size: 2.6, tone: 'gold', glow: 0.5 }],
    aura: [{ make: 'light', tone: 'dawn', wide: 5, much: 0.8 }, { make: 'motes', tone: 'gold', much: 0.5, way: 'up' }, { make: 'trail', tone: 'dawn', much: 0.6, when: 'moving' }], sounds: [{ of: 'bell', loud: 0.3, when: 'now and then', pitch: 1.3 }, { of: 'hum', loud: 0.2, when: 'near', pitch: 1.4 }], change: { how: 'light', ms: 1800, tone: 'dawn' },
  },
  /** What stands before whoever sleeps and dreams of the way. */
  dream_map: { v: 1, body: { as: 'none' }, aura: [{ make: 'map', tone: '#9fd0ff', wide: 1.3, much: 0.9 }, { make: 'motes', tone: '#ffe2a0', much: 0.2, way: 'up' }], sounds: [{ of: 'bell', loud: 0.2, when: 'called', pitch: 1.5 }] },
};
