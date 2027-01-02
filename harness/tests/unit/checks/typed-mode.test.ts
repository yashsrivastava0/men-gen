/** What the checks made by code do on the coffee app: a question on a page is opened by a touch first, and a number is set to one its field takes. */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { typedSpec } from '../../../src/checks/typed/index.ts';
import type { AppModel } from '../../../src/contracts/index.ts';
import { buildPaths } from '../../../src/core/index.ts';
import { runIntake } from '../../../src/intake/index.ts';
import { config, machine } from '../intake/fakes.ts';

const COFFEE = resolve(import.meta.dirname, '../../../../docs/spec-agent/outputs/stand-in-2027-01-02/coffee-preorder/book');
let temp = '';
let model: AppModel;
beforeAll(async () => {
  temp = await mkdtemp(join(tmpdir(), 'typed-mode-'));
  model = (await runIntake({ bookDir: COFFEE, paths: buildPaths(temp, 'app'), config, answers: { country: 'IN', currency: 'INR' }, allowUnverifiedHash: true }, machine)).model!;
});
afterAll(() => rm(temp, { recursive: true, force: true }));

const shown = (mode: string): string => typedSpec(model, 'SCR-004').split(`test("TC-02 SCR-004.mode.${mode} `)[1]!.split('\n});')[0]!;

it('presses what opens the question, never a button that sends something', () => {
  expect(shown('confirm')).toContain('await ready(phone, "SCR-004.confirm_title", [], [["SCR-004.ask_cancel",[]],["SCR-004.keep_order",[]]]);');
  expect(shown('confirm')).not.toMatch(/SCR-004\.(collect|confirm_cancel)"/);
});

it('a page that loads or failed is looked at as it is', () => {
  expect(shown('loading')).not.toContain('await ready(');
  expect(shown('error')).not.toContain('await ready(');
});

it('sets a number to one the field takes', () => {
  expect(typedSpec(model, 'SCR-003')).toContain('["SCR-003.pickup_in","15"]'); // 10 to 60, in steps of 5
  expect(typedSpec(model, 'SCR-003')).not.toContain('["SCR-003.pickup_in","2"]');
});
