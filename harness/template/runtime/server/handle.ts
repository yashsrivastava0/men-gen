/** `export default handle('markTaskDone', async ({ input, me, tx, now, fail }) => …)`: ties a handler to its call's types. */
import type { CallName, CallTypes } from '@generated/calls';
import type { Tables } from '@generated/types';
import type { Handler, HandlerArgs } from './types';

export type CommonCode = 'signed_out' | 'wrong_sign_in' | 'not_allowed' | 'not_found' | 'changed_meanwhile' | 'already_exists' | 'not_valid' | 'too_many_tries' | 'failed';

export function handle<N extends CallName>(
  name: N,
  run: (args: HandlerArgs<CallTypes[N]['in'], CallTypes[N]['err'] | CommonCode, Tables>) => Promise<CallTypes[N]['out']>,
  options: { isStub?: boolean } = {},
): Handler {
  return { callName: name, isStub: options.isStub ?? false, run: run as unknown as Handler['run'] };
}
