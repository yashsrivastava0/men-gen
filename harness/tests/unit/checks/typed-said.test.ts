/** A mode that only says what a button says after saving has no starting state: the gym app's "Saved.". */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { testsFor } from '../../../src/checks/checklist.ts';
import { onlyByTouch, typedSpec } from '../../../src/checks/typed/index.ts';
import type { AppModel } from '../../../src/contracts/index.ts';
import { buildPaths } from '../../../src/core/index.ts';
import { runIntake } from '../../../src/intake/index.ts';
import { config, machine } from '../intake/fakes.ts';

const GYM = resolve(import.meta.dirname, '../../../../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book');
let temp = '';
let model: AppModel;
beforeAll(async () => {
  temp = await mkdtemp(join(tmpdir(), 'typed-said-'));
  model = (await runIntake({ bookDir: GYM, paths: buildPaths(temp, 'app'), config, answers: { country: 'DE', currency: 'EUR' }, allowUnverifiedHash: true }, machine)).model!;
});
afterAll(() => rm(temp, { recursive: true, force: true }));

it('is reached only by pressing', () => {
  expect(onlyByTouch(model, 'SCR-008', 'saved')).toBe(true);
  expect(testsFor(model, 'SCR-008').worlds.map((w) => w.name)).not.toContain('saved');
  expect(typedSpec(model, 'SCR-008')).not.toMatch(/TC-02 SCR-008\.mode\.saved[^\n]*\n[^\n]*start\(world, \["saved"\]\)/);
});

it('leaves the other modes their starting states', () => {
  expect(onlyByTouch(model, 'SCR-008', 'loading')).toBe(false);
  expect(onlyByTouch(model, 'SCR-008', 'error')).toBe(false);
});
