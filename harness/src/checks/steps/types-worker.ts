/** The thread that types run on (types-threads.ts): it keeps the warm programs of the copies sent to it. */
import { parentPort, workerData } from 'node:worker_threads';
import { messageOf } from '../../core/index.ts';
import { TypeChecks, type TypeResult } from './types.ts';

const types = new TypeChecks((workerData as { template: string }).template);

parentPort!.on('message', ({ id, appDir, about }: { id: number; appDir: string; about: string[] | null }) => {
  let result: TypeResult;
  try { result = types.run(appDir, about); } catch (error) { result = { why: `our own fault: ${messageOf(error)}` }; }
  parentPort!.postMessage({ id, result });
});
