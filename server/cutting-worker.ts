// Reckons one list beside the world, so that nobody has to wait for it.
import { parentPort, workerData } from 'node:worker_threads';
import { planOf, type Operation, type Piece, type Zero } from './cutting.ts';
import type { Material } from '../shared/scene.ts';

const { piece, zero, asked, material } = workerData as { piece: Piece; zero: Zero; asked: Operation[]; material: Material };
parentPort!.postMessage(planOf(piece, zero, asked, material));
