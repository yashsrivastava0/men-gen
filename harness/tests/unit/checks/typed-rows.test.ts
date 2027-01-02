/** A button that stands in each row of a list is pressed by its row ID, also when the book names no field of the row. */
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
  temp = await mkdtemp(join(tmpdir(), 'typed-rows-'));
  model = (await runIntake({ bookDir: GYM, paths: buildPaths(temp, 'app'), config, answers: { country: 'DE', currency: 'EUR' }, allowUnverifiedHash: true }, machine)).model!;
});
afterAll(() => rm(temp, { recursive: true, force: true }));

it('presses the button of a row by the row form of its ID, and a button of the page by its ID alone', () => {
  const text = typedSpec(model, 'SCR-002');
  expect(text).toContain('phone.id("SCR-002.open_class:?").first().click()');
  expect(text).toContain('phone.id("SCR-002.apply_filter").first().click()');
});

it('knows who is signed in when the book calls the person by their role', () => {
  expect(typedSpec(model, 'SCR-007')).toMatch(/const USER: string \| null = "[A-Z]+-\d+";/);
});

// drawn in each row, such a button would pass, and with an empty list nothing could be added
it('a button of the page on a list screen is pressed by its ID alone, whatever it hands on', () => {
  const other = structuredClone(model);
  const page = other.screens['SCR-002']!;
  const button = page.actions['SCR-002.open_class']!;
  page.actions['SCR-002.add_one'] = { ...button, label: 'Add a class', hands_over: { 'arrival_note.text': 'fixed' } };
  page.actions['SCR-002.add_mine'] = { ...button, label: 'Add one of mine', hands_over: { class_id: 'me.member_id' } };
  const text = typedSpec(other, 'SCR-002');

  expect(text).toContain('phone.id("SCR-002.add_one").first().click()');
  expect(text).toContain('phone.id("SCR-002.add_mine").first().click()');
  expect(text).toContain('phone.id("SCR-002.open_class:?").first().click()');
});

it('the buttons inside a field of the sheet are no foreign buttons, and a foreign one is named', () => {
  const field = Object.keys(model.screens['SCR-002']!.inputs)[0]!;
  const text = typedSpec(model, 'SCR-002');
  expect(text).toMatch(new RegExp(`const inside = \\[[^\\]]*"${field.replace('.', '\\.')}\\."`));
  expect(text).toContain('can be pressed, but no button of the sheet');
});
