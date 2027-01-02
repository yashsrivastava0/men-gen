/** What the page says when something is wrong: what happened, and what to do next. */
import { expect, it } from 'vitest';
// @ts-expect-error plain JavaScript of the page
import { offline, sentence } from '../../../src/web/ui/words.js';

const at = (status: string, because: string | null = null) => ({ build: { app: 'cafe', phase: '4', status, paused_because: because }, tiles: [] });

it('a build that stands still says why once, and which button goes on', () => {
  expect(sentence(at('paused', 'Paused.'))).toBe('Paused. Press Resume to go on.');
  expect(sentence(at('stopped', 'Stopped.'))).toBe('Stopped. What is published stays. Press Resume to go on.');
  expect(sentence(at('paused', 'The budget is used up.'))).toContain('Raise the limit at the top, then press Resume.');
  expect(sentence(at('paused', 'Add credit there, then resume.'))).toBe('Paused. Add credit there, then resume.');
  expect(sentence(at('failed'))).toContain('Press Resume to try again');
});

it('a builder that has ended is not waited for for ever: the page gives the command', () => {
  const state = (practice: boolean, status = 'running') => ({ practice, snapshot: at(status) });
  expect(offline(1, state(false))).toBe('The connection is gone. Trying again.');
  expect(offline(3, state(false))).toContain('LLM_MODE=live node src/cli/main.ts resume cafe');
  expect(offline(3, state(true, 'finished'))).toMatch(/: node src\/cli\/main\.ts open cafe$/);
  expect(offline(9, null)).toBe('The connection is gone. Trying again.');
});
