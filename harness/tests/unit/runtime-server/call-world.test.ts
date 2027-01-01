/** tests/calls start an app server of their own. It must start inside the safety box, where the gate runs them. */
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { buildPaths } from '../../../src/core/index.ts';
import { createProcesses } from '../../../src/workspace/index.ts';

const TEMPLATE = join(import.meta.dirname, '../../../template');
let root = '';
afterEach(() => rm(root, { recursive: true, force: true }));

it('the server of the call tests starts in the box, with the temp folder the test runner gives', async () => {
  root = await mkdtemp(join(tmpdir(), 'call-world-'));
  const paths = buildPaths(root, 'app');
  const app = paths.live;
  await mkdir(join(app, 'runtime/testing'), { recursive: true });
  await mkdir(join(app, 'runtime/server'), { recursive: true });
  for (const file of ['runtime/contract.ts', 'runtime/testing/calls.ts', 'runtime/testing/server-link.ts']) await cp(join(TEMPLATE, file), join(app, file));
  await symlink(join(TEMPLATE, 'node_modules'), join(app, 'node_modules'));
  await writeFile(join(app, 'package.json'), '{}');
  // a stand-in for the app server: it says it is ready and answers the two switches a start uses
  await writeFile(join(app, 'runtime/server/main.ts'), [
    "import { createServer } from 'node:http';",
    "const server = createServer((_req, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ ok: true, data: 'x', now: '2027-01-01T00:00:00Z' })); });",
    "server.listen(0, '127.0.0.1', () => console.log(`READY ${(server.address() as { port: number }).port}`));",
  ].join('\n'));
  await writeFile(join(app, 'world.ts'), [
    "import { startCalls } from './runtime/testing/calls';",
    "void startCalls().then(async (world) => { console.log('WORLD UP'); await world.end(); });",
  ].join('\n'));

  // as src/trial/units.ts runs them: a temp folder deep inside the app (longer than a socket's name may be)
  const temp = join(app, '.out', 'units', 'a-run-with-a-long-name-of-its-own', 'and-one-more-folder');
  await mkdir(temp, { recursive: true });
  const processes = createProcesses(paths, { openWhereNoBox: true });
  const done = await processes.run([process.execPath, '--import', 'tsx', 'world.ts'], { cwd: app, sandbox: 'model-code', writable: [temp], env: { TMPDIR: temp }, timeoutMs: 40_000 });
  await processes.killAll();
  expect(`${done.code}\n${done.stdout}\n${done.stderr}`).toContain('WORLD UP');
}, 60_000);
