import type { MindProfile, ProviderStatus, Usage } from '../../shared/mind.ts';
import type { Fault } from '../../shared/units.ts';

export type WaitReason = 'not_connected' | 'not_approved' | 'plan_limit' | 'offline';

export interface StructuredCall {
  profile: MindProfile;
  /** Stable text first, so that a provider can reuse a cached prefix. */
  standing: string;
  input: string;
  /** So many characters at the beginning of the input will come again soon, as in a talk with the same person. */
  steady?: number;
  /** Without a schema the answer is plain text. */
  schemaName?: string;
  schema?: Record<string, unknown>;
  /** false for a schema with optional parts. */
  strict?: boolean;
  maxOutputTokens: number;
  timeoutMs: number;
  signal: AbortSignal;
  /** There are other models to go on with. A limit then closes this one alone. */
  alone?: boolean;
  /** Called with everything written so far whenever more of the answer has come. */
  onText?: (text: string) => void;
}

export type CallResult =
  | { outcome: 'completed'; text: string; usage: Usage }
  | { outcome: 'failed'; fault: Fault; usage?: Usage }
  | { outcome: 'waiting'; reason: WaitReason; detail: string; retryAtWall?: number };

/** What a route to a mind must offer. A local open-weight service can implement the same shape. */
export interface Provider {
  /** Reads local state only. */
  load(): Promise<void>;
  status(): Omit<ProviderStatus, 'approved' | 'roles' | 'offer'>;
  beginConnect(): Promise<{ openUrl: string }>;
  disconnect(): Promise<void>;
  refreshCatalog(): Promise<void>;
  call(request: StructuredCall): Promise<CallResult>;
  /** The operator changed something, so a refused profile may be tried again. */
  retryRefused(): void;
  onChange(listener: () => void): void;
  close(): Promise<void>;
}
