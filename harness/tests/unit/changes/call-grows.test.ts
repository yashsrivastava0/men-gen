/** The real night run's request, word for word, on the gym book's own model: the failure and its sentence are added. */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createAppModelStore } from '../../../src/app-model/index.ts';
import { asksForMore, callAdditions } from '../../../src/changes/requests/answer-by-code.ts';
import type { AppModel, RequestItem } from '../../../src/contracts/index.ts';
import { buildPaths } from '../../../src/core/index.ts';
import { runIntake } from '../../../src/intake/index.ts';
import { config, machine } from '../intake/fakes.ts';

const GYM = resolve(import.meta.dirname, '../../../../docs/spec-agent/outputs/stand-in-2026-12-31/gym-classes/book');
let temp = '';
let model: AppModel;
beforeAll(async () => {
  temp = await mkdtemp(join(tmpdir(), 'call-grows-'));
  model = (await runIntake({ bookDir: GYM, paths: buildPaths(temp, 'app'), config, answers: { country: 'DE', currency: 'EUR' }, allowUnverifiedHash: true }, machine)).model!;
});
afterAll(() => rm(temp, { recursive: true, force: true }));

const asked: RequestItem = {
  kind: 'call', why: 'RUL-004 says a member can cancel up to the start of the class, so the handler cannot refuse with a reason.', detail: { name: 'cancelBooking' },
  what: 'Add the failure code class_started (409, "the class has started") to cancelBooking, with its words for SCR-006.confirm_cancel: "This class has started. You cannot cancel it now."',
};

it('adds the failure to the call and its sentence under every button that makes the call', () => {
  const call = model.calls['cancelBooking']!;
  expect(asksForMore(call, asked)).toBe(true);
  expect(asksForMore(call, { kind: 'call', what: 'a call that cancels a booking', why: 'the button needs it', detail: { name: 'cancelBooking' } })).toBe(false);
  const result = createAppModelStore().apply(model, callAdditions(model, [asked]), { actor: 'request', by: 'harness', add_only: true, user_change: false });
  expect(result.ok ? '' : result.why).toBe('');
  if (!result.ok) return;
  expect(result.model.calls['cancelBooking']!.errors['class_started']).toEqual({ status: 409, when: 'class started' });
  // under every button that cancels; the sentence the book already has for booking stays
  const buttons = Object.values(result.model.screens).flatMap((screen) => Object.entries(screen.actions).filter(([, a]) => a.call === 'cancelBooking').map(([key]) => `${screen.name}.${key.replace(`${screen.id}.`, '')}.class_started`));
  expect(buttons.length).toBeGreaterThan(0);
  expect(buttons.map((key) => result.model.words['en']![key]!.text)).toEqual(buttons.map(() => 'This class has started. You cannot cancel it now.'));
});
