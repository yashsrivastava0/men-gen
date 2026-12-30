/** `studio <book folder|app>`: like `build` for a book folder and like `open` for an app, with Studio as the page. */
import { resolve } from 'node:path';
import { bookFolder } from '../../compose/build-options.ts';
import { HarnessError } from '../../core/index.ts';
import type { CliContext } from '../context.ts';
import { UsageError } from '../exit.ts';
import { plain } from '../live-lines.ts';
import { build } from './build.ts';
import { open } from './open.ts';

export interface StudioCommand {
  target: string;
  country: string | null;
  currency: string | null;
  allowUnverifiedHash: boolean;
  port: number | null;
}

export async function studio(ctx: CliContext, o: StudioCommand): Promise<number> {
  const { target, port, ...book } = o;
  const folder = await bookFolder(resolve(target)).catch(() => null);
  if (folder) return build(ctx, { book: folder, ...book, web: true, port, yes: false, studio: true });
  if (/[/\\.]/.test(target)) throw new HarnessError('not_found', `There is no records.json in ${plain(target)}. Give the folder of a build book, or the name of a build.`);
  if (o.country || o.currency) throw new UsageError('--country and --currency are for a new build. Give the folder of a build book.');
  return open(ctx, { app: target, port, studio: true, allowUnverifiedHash: o.allowUnverifiedHash });
}
