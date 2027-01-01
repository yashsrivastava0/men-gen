/** Our single retry layer: what to do after a failed reply (design 5.1 and 6.12). The library retries nothing. */
import type { HarnessConfig, ModelPort, ResolvedModel, VendorProblem, WorkerResult } from '../contracts/index.ts';

export type AfterFailure =
  | { do: 'wait'; ms: number }
  | { do: 'backup'; model: ResolvedModel } // nothing was answered yet, so the same blocks go to the other model
  | { do: 'end'; kind: WorkerResult['kind']; why: string; moved?: boolean };

export function afterFailure(o: {
  port: ModelPort; config: HarnessConfig; model: ResolvedModel; problem: VendorProblem; attempt: number; message: string; answered: boolean;
}): AfterFailure {
  const { port, model, problem, message } = o;
  const wait = port.waitBeforeRetry(problem, o.attempt, message);
  if (wait !== null) return { do: 'wait', ms: wait };
  if (problem === 'too_long' || /different conversation/i.test(message)) return { do: 'end', kind: 'handover', why: `The conversation is too long for the model: ${message}` };
  if (problem === 'bad_request' || problem === 'aborted') return { do: 'end', kind: 'harness_fault', why: message };
  // A refusal of a harmless request often passes the second time, and the same model is cheaper than its backup (C6).
  if (problem === 'refused' && o.attempt === 1 && !model.isBackup) return { do: 'wait', ms: o.config.settings.retry.first_wait_s * 1000 };
  // Our own money is used up: another vendor would cost the same money, so the build pauses.
  const backup = model.isBackup || problem === 'budget' ? null : port.resolve(model.job, { backup: true });
  const keys = o.config.keys as Record<string, boolean>;
  const usable = backup && backup.record.id !== model.record.id
    && (problem === 'refused' || backup.record.vendor !== model.record.vendor || (problem === 'billing' && port.oneModelOnly?.(message) === true))
    && (!o.config.live || keys[backup.record.vendor] !== false);
  if (usable) {
    if (!o.answered) return { do: 'backup', model: backup };
    return { do: 'end', kind: 'handover', why: `The model ${model.record.id} stopped answering (${message}). The task goes on with ${backup.record.id}.`, moved: true };
  }
  return { do: 'end', kind: problem === 'refused' ? 'refused' : 'provider', why: message };
}
