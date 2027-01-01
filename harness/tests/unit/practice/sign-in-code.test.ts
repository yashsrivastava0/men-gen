/** The gym book signs in by code and has no thing that keeps one: the practice handlers use the server's. */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { practiceAnswers } from '../../../src/compose/practice/index.ts';
import type { AppModel } from '../../../src/contracts/index.ts';
import { buildPaths } from '../../../src/core/index.ts';
import { runIntake } from '../../../src/intake/index.ts';
import { config, machine } from '../intake/fakes.ts';
import { task } from './models.ts';

const GYM = resolve(import.meta.dirname, '../../../../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book');
let temp = '';
let model: AppModel;
beforeAll(async () => {
  temp = await mkdtemp(join(tmpdir(), 'sign-in-code-'));
  model = (await runIntake({ bookDir: GYM, paths: buildPaths(temp, 'app'), config, answers: { country: 'DE', currency: 'EUR' }, allowUnverifiedHash: true }, machine)).model!;
});
afterAll(() => rm(temp, { recursive: true, force: true }));

it('sends a code that is kept, and signs in only with that one', () => {
  const files = practiceAnswers(model, task({ role: 'calls', kind: 'calls', area: 'sign_in' })).files;
  const handler = (name: string) => files.find((f) => f.path.endsWith(`/${name}.ts`))!.content;
  expect(handler('requestCode')).toContain("send.codesSent({ to: input.email, minutes: 10 })) >= 5) return fail('too_many_codes')");
  expect(handler('requestCode')).toContain("send.code({ to: input.email, by: 'mail' })");
  expect(handler('signIn')).toContain('await send.checkCode({ to: input.email, code: input.code })');
  expect(handler('signIn')).toContain("if (checked === 'expired') return fail('code_expired');");
  expect(handler('signIn')).toContain("if (checked !== 'ok') return fail('wrong_code');");
  expect(handler('signIn')).not.toContain('impossible: wrong_code');
});
