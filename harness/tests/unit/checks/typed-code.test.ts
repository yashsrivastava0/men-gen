/** A sign-in code is typed as the code the server makes in a test, also when the book says nothing about digits. */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { typedSpec } from '../../../src/checks/typed/index.ts';
import type { AppModel } from '../../../src/contracts/index.ts';
import { buildPaths } from '../../../src/core/index.ts';
import { runIntake } from '../../../src/intake/index.ts';
import { config, machine } from '../intake/fakes.ts';

const GYM = resolve(import.meta.dirname, '../../../../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book');
let temp = '';
let model: AppModel;
beforeAll(async () => {
  temp = await mkdtemp(join(tmpdir(), 'typed-code-'));
  model = (await runIntake({ bookDir: GYM, paths: buildPaths(temp, 'app'), config, answers: { country: 'DE', currency: 'EUR' }, allowUnverifiedHash: true }, machine)).model!;
});
afterAll(() => rm(temp, { recursive: true, force: true }));

it('fills the code with 123456 before "Come in", whatever the book says of its length', () => {
  expect(typedSpec(model, 'SCR-001')).toContain('["SCR-001.code","123456"]');
  const unsaid = structuredClone(model);
  const key = Object.keys(unsaid.screens['SCR-001']!.inputs).find((k) => k.endsWith('code'))!;
  Object.assign(unsaid.screens['SCR-001']!.inputs[key]!, { limits: '', label: 'Sign-in code' });
  expect(typedSpec(unsaid, 'SCR-001')).toContain('["SCR-001.code","123456"]');
});
