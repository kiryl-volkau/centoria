import { z } from 'zod';
import type { CondenseResult, MemoryItem } from '../shared/mind.ts';

export const CONDENSE_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['summaries'],
  properties: {
    summaries: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['text', 'certainty', 'salience', 'cues', 'from'],
        properties: {
          text: { type: 'string' },
          certainty: { type: 'number' },
          salience: { type: 'number' },
          cues: { type: 'array', items: { type: 'string' } },
          from: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
};

const Raw = z.object({
  summaries: z.array(z.object({
    text: z.string(), certainty: z.number(), salience: z.number(), cues: z.array(z.string()), from: z.array(z.string()),
  })),
});

type Summaries = Extract<CondenseResult, { outcome: 'completed' }>['summaries'];
const unit = (n: number): number => Math.min(1, Math.max(0, n));

export function parseSummaries(output: string, marks: ReadonlyMap<string, MemoryItem>, keep: number): Summaries | undefined {
  let json: unknown;
  try { json = JSON.parse(output); } catch { return undefined; }
  const raw = Raw.safeParse(json);
  if (!raw.success) return undefined;
  const out: Summaries = [];
  for (const s of raw.data.summaries) {
    const sources = [...new Set(s.from.map((f) => f.trim()))].map((f) => marks.get(f)).filter((m) => m !== undefined);
    const text = s.text.replace(/\s+/g, ' ').trim().slice(0, 600);
    if (!text || !sources.length) continue;
    out.push({
      text,
      // Sleep never makes anyone surer than the memories were.
      certainty: Math.min(unit(s.certainty), Math.max(...sources.map((m) => unit(m.certainty)))),
      salience: unit(s.salience),
      cues: [...new Set(s.cues.map((c) => c.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 60)).filter(Boolean))].slice(0, 12),
      from: sources.map((m) => m.id),
    });
  }
  if (!out.length) return undefined;
  return out.sort((a, b) => b.salience - a.salience).slice(0, Math.max(1, keep));
}
