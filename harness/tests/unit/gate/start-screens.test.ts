/** Which screens the start test opens for a batch. */
import { expect, test } from 'vitest';
import type { AppModel } from '../../../src/contracts/index.ts';
import { startScreens } from '../../../src/gate/steps/build-batch.ts';
import { model, screen } from '../generators-app/model.ts';

const app = (main: boolean, first: string | null): AppModel => {
  const made = model([screen('SCR-001', 'welcome', '/welcome', { main }), screen('SCR-002', 'profile', '/profile')]);
  for (const role of Object.values(made.roles)) role.first_screen = first;
  return made;
};

test('the main places; without any, where each person begins; and never none, for a batch that changes no screen', () => {
  expect(startScreens(app(true, 'SCR-002'), [])).toEqual(['SCR-001']);
  expect(startScreens(app(false, 'SCR-002'), [])).toEqual(['SCR-002']);
  expect(startScreens(app(false, null), [])).toEqual(['SCR-001']);
});
