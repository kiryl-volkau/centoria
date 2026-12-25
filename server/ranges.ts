// The least and the most of everything a power can be given, for fixed effects and for programs alike.
import type { ThingModel } from '../shared/scene.ts';
import { PRESETS } from './catalog.ts';

export const MODELS = Object.keys(PRESETS) as [ThingModel, ...ThingModel[]];
export const FAMILIES = ['air', 'heat', 'cold', 'bond', 'echo'] as const, TIERS = ['bronze', 'silver', 'gold', 'legendary'] as const, SKIES = ['clear', 'rain', 'snow', 'storm', 'fog', 'still'] as const;
export const RANGE = { speed: [0.2, 20], strength: [0.2, 50], size: [0.2, 6], far: [1, 500], count: [1, 20], force: [-20_000, 20_000], heal: [0.5, 200], grow: [0.5, 200], light: [0.5, 200], hours: [0.1, 72], voice: [1, 3000] } as const;
