import { sounding, type Heard, type Piece } from '../../../shared/music.ts';
import { take } from './timbre.ts';

/** One phrase of one body, reckoned beside the picture so that a choir never costs a frame. */
export interface Asked { n: number; piece: Piece; phrase: number; round: number; as: Heard; key: string }
export interface Given { n: number; t: number; data: Float32Array<ArrayBuffer> | null }
self.onmessage = (e: MessageEvent<Asked>): void => {
  const { n, piece, phrase, round, as: h, key } = e.data; let out: Given = { n, t: 0, data: null };
  try {
    const l = sounding(piece, h.part, { verse: round, folk: h.folk, hum: h.hum }).filter((x) => x.phrase === phrase);
    if (l.length) { const x = take(l, { home: h.home, skill: h.skill, key: key + round, ...(h.via ? { via: h.via } : {}), ...(h.pitch ? { pitch: h.pitch } : {}), ...(h.soft ? { soft: true } : {}), ...(h.of ? { of: h.of } : {}) }); out = { n, t: x.t, data: x.data }; }
  } catch { /* a phrase that cannot be reckoned stays silent */ }
  (self as unknown as Worker).postMessage(out, out.data ? [out.data.buffer] : []);
};
