/** `add <app> <folder>`: takes a new piece of the book into a built app (design 2.13), as one change. */
import { join, resolve } from 'node:path';
import { ADDITION_WISH, appliedAdditions, dropStaged, stageAddition } from '../../changes/addition/index.ts';
import { messageOf } from '../../core/index.ts';
import { additionModels } from '../../intake/addition.ts';
import type { CliContext } from '../context.ts';
import { modeLine } from '../context.ts';
import { drive } from '../drive.ts';
import { EXIT } from '../exit.ts';
import { plain } from '../live-lines.ts';
import { findRunning } from '../running.ts';
import { mustExist, withApp } from '../with-app.ts';

export async function add(ctx: CliContext, o: { app: string; folder: string }): Promise<number> {
  await mustExist(ctx, o.app);
  if (await findRunning(ctx.buildsDir, o.app)) {
    ctx.out(`"${o.app}" is running. Stop it in its terminal (Ctrl+C), then add again.`);
    return EXIT.refused;
  }
  return withApp(ctx, o.app, async (harness) => {
    const { paths, config, state, conductor } = harness;
    ctx.out(modeLine(config));
    const folder = resolve(o.folder);
    try {
      // what is wrong with the folder is said now, before anything of the app is touched
      const { book_hash: bookHash, answers } = state.build();
      await additionModels({ book: join(paths.live, 'spec'), additions: [...(await appliedAdditions(paths, state)), folder], bookHash, answers, paths, config });
    } catch (error) {
      ctx.err(plain(messageOf(error)));
      return EXIT.refused;
    }
    await stageAddition(paths, folder);
    const code = await drive(ctx, harness, { web: false, port: null, yes: false, first: { do: 'wish', text: ADDITION_WISH } });
    await dropStaged(paths); // still there only when no change took it
    if (code === EXIT.refused || code === EXIT.broke) return code;
    const change = conductor.snapshot().changes.at(-1);
    if (!change) return code;
    ctx.out(plain(change.say));
    if (change.status === 'asking') ctx.out(`Answer it on the page: open ${o.app}`);
    if (change.status === 'held' || change.status === 'cancelled') return EXIT.refused;
    if (change.status === 'done') return EXIT.ok;
    return code === EXIT.ok ? EXIT.waits : code; // it has not reached the app yet
  });
}
