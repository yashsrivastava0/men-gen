/** The unit test step reads each tool's answer where the tool puts it: Vitest 5 in a file, Jest on its output. */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { unitTests } from '../../../src/checks/steps/unit.ts';
import type { Processes } from '../../../src/contracts/index.ts';

let app = '';
const RULE_TEST = 'tests/rules/RUL-001.test.ts';

beforeEach(async () => {
  app = await mkdtemp(join(tmpdir(), 'mde-unit-step-'));
  await mkdir(join(app, 'tests/rules'), { recursive: true });
  await mkdir(join(app, 'node_modules/.bin'), { recursive: true });
  await writeFile(join(app, RULE_TEST), '// a test\n');
  await writeFile(join(app, 'node_modules/.bin/vitest'), '');
});
afterEach(() => rm(app, { recursive: true, force: true }));

const answer = (status: string) => JSON.stringify({ testResults: [{ name: join(app, RULE_TEST), assertionResults: [{ status, fullName: 'the rule holds', failureMessages: status === 'failed' ? ['expected 1 to be 2'] : [] }] }] });

/** A runner that answers as Vitest 5 does: the report goes to the file named in the call, and words go to the output. */
function vitest(report: string | null): Processes {
  return {
    run: async (cmd: string[]) => {
      const file = cmd.find((a) => a.startsWith('--outputFile='))?.slice('--outputFile='.length);
      if (file && report !== null) await writeFile(file, report);
      return { code: 0, stdout: file ? `JSON report written to ${file}\n` : '', stderr: '', timedOut: false, ms: 1 };
    },
  } as unknown as Processes;
}

const run = (processes: Processes) => unitTests({ appDir: app, live: app, files: ['shared/rules/one.ts'], writesTests: false, processes });

describe('the unit test step with Vitest', () => {
  it('reads the report file, not the output', async () => {
    expect(await run(vitest(answer('passed')))).toEqual({ problems: [], waiting: 0, ran: 1 });
  });

  it('gives a failed test as a problem', async () => {
    const result = await run(vitest(answer('failed')));
    expect(result).toMatchObject({ ran: 1, problems: [{ file: RULE_TEST }] });
  });

  it('never reads the report of an earlier run: no new report is no answer', async () => {
    await mkdir(join(app, '.out'), { recursive: true });
    await writeFile(join(app, '.out/unit-vitest.json'), answer('passed'));
    expect(await run(vitest(null))).toEqual({ why: 'vitest ended without an answer (code 0)' });
  });
});
