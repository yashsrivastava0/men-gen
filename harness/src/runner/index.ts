/** src/runner: one worker, one conversation, on Pi's agent. */
import type { Clock, HarnessConfig, ModelPort, Runner, StateStore } from '../contracts/index.ts';
import { Conversation } from './worker.ts';

export interface RunnerDeps { config: HarnessConfig; state: StateStore; clock: Clock; modelPort: ModelPort }

export function createRunner(deps: RunnerDeps): Runner {
  const onBackup = new Set<string>(); // tasks moved to the backup model stay there until they end (design 6.12, rule 4)
  return {
    run(spec) {
      const conversation = new Conversation(deps, spec, onBackup);
      return {
        conversation: spec.conversation,
        result: conversation.run(),
        pause: () => conversation.pause(),
        stop: () => conversation.stop(),
      };
    },
  };
}
