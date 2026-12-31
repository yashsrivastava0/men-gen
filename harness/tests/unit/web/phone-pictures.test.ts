/** Requirement 10: the page of one screen shows the browser pictures and the phone pictures, each said for what it is. */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import type { HarnessConfig } from '../../../src/contracts/index.ts';
import { createWeb, type WebServer } from '../../../src/web/index.ts';
import { demoBuild } from '../../../scripts/demo-build.ts';

let dir = '';
let web: WebServer;
afterEach(async () => { await web.stop(); await rm(dir, { recursive: true, force: true }); });

it('keeps the two kinds apart, and without a device says did not run', async () => {
  dir = await mkdtemp(join(tmpdir(), 'pictures-'));
  const demo = await demoBuild(dir, { config: { live: false, settings: { tests: { min_pass_share: null } } } as unknown as HarnessConfig });
  web = await createWeb({ ...demo, port: 0 });
  type Detail = { shots: { file: string }[]; phone: { pictures: { url: string; label: string }[]; say: string } };
  const detail = async () => (await (await fetch(`${web.url}/api/screen/SCR-001`)).json()) as Detail;
  await mkdir(join(demo.paths.shots, 'SCR-001'), { recursive: true });
  await writeFile(join(demo.paths.shots, 'SCR-001', 'screen-typical-phone.png'), 'png');
  let seen = await detail();
  expect(seen.phone).toEqual({ pictures: [], say: expect.stringMatching(/^Did not run/) });

  await writeFile(join(demo.paths.shots, 'SCR-001', 'real-phone-android.png'), 'png');
  seen = await detail();
  expect(seen.phone.pictures).toMatchObject([{ url: '/api/shot/SCR-001/real-phone-android.png', label: 'Android' }]);
  expect(seen.shots.map((s) => s.file)).toContain('screen-typical-phone.png');
  expect(seen.shots.map((s) => s.file)).not.toContain('real-phone-android.png');
  expect((await fetch(web.url + seen.phone.pictures[0]!.url)).status).toBe(200);
});
