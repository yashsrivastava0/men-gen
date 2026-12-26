/** `log(event, data)`, `log.info`, `log.error`: lines that reach the server's app.jsonl. */
import { runtime } from '../the-runtime';
export const log = Object.assign(
  (event: string, data: Record<string, unknown> = {}): void => runtime.log.write({ level: 'info', event, ...data }),
  { info: runtime.log.info, error: runtime.log.error, flush: runtime.log.flush },
);
