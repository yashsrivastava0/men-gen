import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LastPass } from '../../../src/checks/unchanged.ts';
import type { CheckReport, RequestRecord, TaskRecord } from '../../../src/contracts/index.ts';
import { referenceModel } from './model.ts';

describe('a pass stands until something changed', () => {
  it('runs once for check and done, again after any change, and always after a failure', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'pass-')); const live = join(dir, 'live'); const appDir = join(dir, 'copy');
    mkdirSync(join(live, 'tests'), { recursive: true }); mkdirSync(appDir);
    writeFileSync(join(appDir, 'a.ts'), 'one');
    let ran = 0; let verdict: CheckReport['verdict'] = 'pass'; let requests: RequestRecord[] = [];
    const last = new LastPass();
    const ask = async (sha: string | null = null, role = 'calls') => {
      const task = { id: 'tsk_1', role, screen: null, screens: [], lease: ['a.ts'], brief: {}, change: null, files: [{ path: 'a.ts', action: 'write', sha256: sha }] } as unknown as TaskRecord;
      const before = ran;
      await last.or({ appDir, live, model: referenceModel(), files: ['a.ts'], task, requests }, async () => { ran += 1; return { verdict, steps: [], text: '' }; });
      return ran > before;
    };
    expect([await ask(), await ask('the hash done writes down')]).toEqual([true, false]);
    writeFileSync(join(appDir, 'a.ts'), 'two'); expect([await ask(), await ask()]).toEqual([true, false]);
    writeFileSync(join(live, 'tests', 't.ts'), 'a new published test'); expect([await ask(), await ask()]).toEqual([true, false]);
    requests = [{ id: 'req_1', status: 'answered' }] as unknown as RequestRecord[]; expect(await ask()).toBe(true);
    verdict = 'fail'; writeFileSync(join(appDir, 'a.ts'), 'three');
    expect([await ask(), await ask()]).toEqual([true, true]);
  });
});
