// A body as the page knows it, for the words that residents have for each other's looks (shared/looks.ts).
import type { PersonRow } from '../../../shared/api.ts';
import type { PersonView } from '../../../shared/scene.ts';
import type { Bodily } from '../../../shared/looks.ts';

export const bodyOf = (x: PersonRow | PersonView): Bodily => {
  const grown = x.stage !== 'infant' && x.stage !== 'child', seen = 'seen' in x && x.seen ? x.seen : 'signs' in x && grown ? (x.lowVoice ? 'man' : 'woman') : 'person';
  return { look: x.look, stage: x.stage, height: x.height ?? 1.7, seen, ...(x.look.over === 'hood' ? { cover: 'hood' as const } : {}) };
};
