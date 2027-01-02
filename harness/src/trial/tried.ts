/**
 * What `try` proved of a screen's checks made by code, so that the gate does not run the same checks on the same content a
 * minute later (they were most of its time: 30 to 55 s for each screen, 2027-01-01). Only when every one of them passed, at
 * once, and only for the very same files: everything the app is made of but the folders of the other screens, and this
 * screen's tests. Kept in memory: after a restart they simply run again.
 */
import { join } from 'node:path';
import { listFiles, sha256, sha256File } from '../core/index.ts';
import { sourceKey } from './build-web.ts';
import { testsRoot } from './common.ts';
import type { BuiltApp, TestRun } from './types.ts';

type Results = TestRun['results'];
const KEEP = 200;
const madeByCode = (r: Results[number], screen: string): boolean => r.screen === screen && /^TC-\d/.test(r.id);

async function keyOf(appDir: string, testsDir: string, screen: string): Promise<string> {
  const others = new RegExp(`^(?:(?:tests|spec|backend)/|frontend/screens/(?!${screen.replace(/[^\w-]/g, '\\$&')}/))`);
  const root = join(await testsRoot(testsDir), screen);
  const tests = await Promise.all((await listFiles(root).catch(() => [])).sort().map(async (f) => `${f} ${await sha256File(join(root, f))}`));
  return sha256([screen, await sourceKey(appDir, 'test', others), ...tests].join('\n'));
}

export class Tried {
  private readonly passed = new Map<string, Results>();

  /** Called before the tests run; what it returns is called with their results and keeps them if nothing was written meanwhile. */
  async watch(app: BuiltApp, testsDir: string, screens: string[]): Promise<(run: TestRun) => Promise<void>> {
    const before = await Promise.all(screens.map((s) => keyOf(app.dir, testsDir, s)));
    return async (run) => {
      if ((await sourceKey(app.dir, 'test')) !== app.key) return; // the bundle that was tested is not what lies there now
      for (const [i, screen] of screens.entries()) {
        const mine = run.results.filter((r) => madeByCode(r, screen));
        if (!mine.length || mine.some((r) => r.verdict !== 'pass' || r.unsteady)) continue;
        if ((await keyOf(app.dir, testsDir, screen)) !== before[i]) continue;
        this.passed.set(before[i]!, mine);
        if (this.passed.size > KEEP) this.passed.delete(this.passed.keys().next().value!);
      }
    };
  }

  async find(appDir: string, testsDir: string, screen: string): Promise<Results | null> {
    return this.passed.size ? this.passed.get(await keyOf(appDir, testsDir, screen)) ?? null : null;
  }
}
