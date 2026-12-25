import type { FirmwareJob, FirmwareResult } from '../../shared/devices.ts';

/** source is sent once per fingerprint and then left out. */
export interface WireJob extends Omit<FirmwareJob, 'source'> { n: number; source?: string; check?: boolean }
export interface ToWorker { forget?: boolean; jobs: WireJob[] }
export interface FromWorker { ready?: boolean; done: { n: number; result: FirmwareResult }[] }
