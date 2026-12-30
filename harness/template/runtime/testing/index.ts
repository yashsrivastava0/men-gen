/** What every browser test imports: Playwright's `test` and `expect`, plus one `world` for each test (design 3.3, 7.9). */
import { expect, test as base } from '@playwright/test';
import { useFrontLookup } from './front';
import { createWorld, type World } from './world';

export { expect };
export type { World } from './world';
export type { Phone } from './phone';
export type { StartingState } from '../contract';

export const test = base.extend<{ world: World }>({
  world: async ({ browser }, use, info) => {
    const url = process.env.MDE_URL;
    if (!url) throw new Error('error no_address: MDE_URL is not set. Start the app server in test mode and give its address.');
    await useFrontLookup();
    // the harness marks the journeys that run with motion on (design 7.10); those are also recorded
    const world = createWorld(browser, url, info.file, { motion: info.project.metadata.motion === true, title: info.title });
    try { await use(world); } finally { await world.end(); }
    const faults = world.faults();
    if (faults.length > 0 && info.status === info.expectedStatus) {
      throw new Error(`error not_clean: the page wrote ${faults.length} error(s) while the test ran:\n${faults.slice(0, 10).join('\n')}`);
    }
  },
});
