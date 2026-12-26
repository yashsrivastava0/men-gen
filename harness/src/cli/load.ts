/** Loads a part of the harness when a command needs it; a missing or broken part becomes one plain sentence. */
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HARNESS_ROOT, HarnessError, messageOf } from '../core/index.ts';

export async function loadPart<T>(name: string, load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (error) {
    const { code, url } = error as { code?: string; url?: string };
    const file = url?.startsWith('file:') ? relative(HARNESS_ROOT, fileURLToPath(url)) : /'([^']+)'/.exec(messageOf(error))?.[1]?.replace(`${HARNESS_ROOT}/`, '');
    if (code === 'ERR_MODULE_NOT_FOUND') throw new HarnessError('harness', `The harness is not complete: ${file ?? 'a file'} is missing, and "${name}" needs it. Nothing was changed.`);
    if (error instanceof SyntaxError) throw new HarnessError('harness', `The harness has a broken file, and "${name}" needs it: ${messageOf(error)}. Nothing was changed.`);
    throw error;
  }
}
