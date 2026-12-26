/** The server is app code (no file endings, other compiler settings), so the tests load it by path and stay out of its types. */
import { join } from 'node:path';

const SERVER = join(import.meta.dirname, '../../../template/runtime/server');
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const load = (name: string): Promise<any> => import(/* @vite-ignore */ join(SERVER, `${name}.ts`));
