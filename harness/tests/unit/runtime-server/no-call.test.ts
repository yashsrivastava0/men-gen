/** A call test that fails before it acts says so (template/runtime/testing/vitest-setup.ts), and no other failure does. */
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { noCallIn } from '../../../src/core/index.ts';

const TEMPLATE = join(import.meta.dirname, '../../../template');
let app = '';
afterEach(() => rm(app, { recursive: true, force: true }));

it('only a test whose world was never acted on is said to lack its data', async () => {
  app = await mkdtemp(join(tmpdir(), 'no-call-'));
  for (const dir of ['runtime/testing', 'runtime/server', 'tests/calls/a']) await mkdir(join(app, dir), { recursive: true });
  for (const file of ['vitest.config.ts', 'runtime/contract.ts', 'runtime/testing/calls.ts', 'runtime/testing/server-link.ts', 'runtime/testing/vitest-setup.ts']) await cp(join(TEMPLATE, file), join(app, file));
  await symlink(join(TEMPLATE, 'node_modules'), join(app, 'node_modules'));
  await writeFile(join(app, 'package.json'), '{"type":"module"}');
  // a stand-in for the app server: no rows, every call fails; the thing "Nope" is refused
  await writeFile(join(app, 'runtime/server/main.ts'), `
    import { createServer } from 'node:http';
    const server = createServer((req, res) => {
      let body = '';
      req.on('data', (c) => (body += c)).on('end', () => {
        res.statusCode = body.includes('Nope') ? 422 : 200;
        res.end(JSON.stringify({ ok: !req.url!.includes('/as') && res.statusCode === 200, code: 'failed', requestId: 'r', rows: [], now: '2027-01-01T00:00:00Z' }));
      });
    });
    server.listen(0, '127.0.0.1', () => console.log('READY ' + (server.address() as { port: number }).port));`);
  await writeFile(join(app, 'tests/calls/a/own.test.ts'), `
    import { expect, test } from 'vitest';
    import { startCalls } from '../../../runtime/testing/calls';
    const own = (name: string, run: (w: Awaited<ReturnType<typeof startCalls>>) => Promise<void>, state = {}) =>
      test(name, async () => { const w = await startCalls({ base: 'typical', ...state }); try { await run(w); } finally { await w.end(); } });
    own('called', async (w) => { expect((await w.as('a').call('x')).ok).toBe(true); });
    own('searched', async (w) => { expect((await w.data('Booking'))[0]).toBeDefined(); });
    own('waited', async (w) => { await w.advance(1000); expect(await w.data('Booking')).toHaveLength(1); });
    own('refused', async () => {}, { rows: { Nope: [{ id: 'x' }] } });
    own('passes', async (w) => { expect(await w.data('Booking')).toEqual([]); });
    test('no world', () => { expect(1).toBe(2); });`);
  await writeFile(join(app, 'tests/calls/a/shared.test.ts'), `
    import { afterAll, beforeAll, expect, test } from 'vitest';
    import { startCalls } from '../../../runtime/testing/calls';
    let w: Awaited<ReturnType<typeof startCalls>>;
    beforeAll(async () => { w = await startCalls(); }); afterAll(() => w.end());
    test('shared first', async () => { await w.as('a').call('x'); });
    test('shared then', async () => { expect(await w.data('Booking')).toHaveLength(1); });`);
  await writeFile(join(app, 'tests/calls/a/loaded.test.ts'), `
    import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest';
    import { startCalls } from '../../../runtime/testing/calls';
    let w: Awaited<ReturnType<typeof startCalls>>;
    beforeAll(async () => { w = await startCalls(); }); afterAll(() => w.end());
    beforeEach(async () => { await w.load({ base: 'typical' }); });
    test('loaded first', async () => { await w.as('a').call('x'); });
    test('loaded then searched', async () => { expect(await w.data('Booking')).toHaveLength(1); });
    test('loaded then called', async () => { expect((await w.as('a').call('x')).ok).toBe(true); });`);
  const report = join(app, 'report.json');
  await new Promise<void>((done) => { execFile(join(app, 'node_modules/.bin/vitest'), ['run', '--reporter=json', `--outputFile=${report}`], { cwd: app }, () => done()); });
  const answer = JSON.parse(await readFile(report, 'utf8')) as { testResults: { assertionResults: { title: string; status: string; failureMessages: string[] }[] }[] };
  const seen = Object.fromEntries(answer.testResults.flatMap((f) => f.assertionResults).map((a) => [a.title, `${a.status}${noCallIn(a.failureMessages) ? ', no call' : ''}`]));
  expect(seen).toEqual({
    called: 'failed', searched: 'failed, no call', waited: 'failed', refused: 'failed, no call', passes: 'passed', 'no world': 'failed',
    'shared first': 'passed', 'shared then': 'failed',
    'loaded first': 'passed', 'loaded then searched': 'failed, no call', 'loaded then called': 'failed',
  });
}, 90_000);
