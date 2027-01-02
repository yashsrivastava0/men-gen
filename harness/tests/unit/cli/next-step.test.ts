/** The last lines of a command: what to type next. */
import { describe, expect, it } from 'vitest';
import type { BuildSnapshot } from '../../../src/contracts/index.ts';
import { nextSteps, plainFault } from '../../../src/cli/next-step.ts';
import { settings } from '../conductor/pretend.ts';

const at = (status: BuildSnapshot['build']['status'], because: string | null = null, questions: object[] = []): BuildSnapshot =>
  ({ build: { app: 'cafe', status, paused_because: because }, questions, spent_micro_usd: 2_400_000, budget_micro_usd: 60_000_000, honest: { stand_in: false } }) as unknown as BuildSnapshot;
const config = (live: boolean, standIn = false) => {
  const s = settings();
  return { live, settings: { ...s, intake: { ...s.intake, allow_unverified_hash: standIn } } };
};

describe('what to do next', () => {
  it('a paused or stopped build gives the command that goes on, live when it was live', () => {
    for (const status of ['paused', 'stopped'] as const) {
      expect(nextSteps(at(status, 'Paused.'), config(true))).toEqual(['Everything is saved. To go on: LLM_MODE=live node src/cli/main.ts resume cafe']);
    }
    expect(nextSteps(at('paused'), config(false))[0]).not.toContain('LLM_MODE');
  });

  it('a stand-in book keeps the flag without which resume would refuse it', () => {
    expect(nextSteps(at('stopped'), config(false, true))[0]).toContain('resume cafe --allow-unverified-hash');
    // `restore` and `wish` know no such flag: the app itself says that its book is a stand-in
    const s = at('stopped');
    expect(nextSteps({ ...s, honest: { ...s.honest, stand_in: true } }, config(false))[0]).toContain('resume cafe --allow-unverified-hash');
  });

  it('a spent budget names what was spent and how to go on', () => {
    const said = nextSteps(at('paused', 'The budget is used up.'), config(true)).join('\n');
    expect(said).toContain('USD 2.40');
    expect(said).toContain('resume cafe --max-usd');
    expect(said).toContain('budget.build');
  });

  it('a question is said with an answer that can be copied', () => {
    const said = nextSteps(at('needs_user', null, [{ id: 'q', text: 'Which "look"?', options: ['The $5 one', 'Other'], answer: null }]), config(false)).join('\n');
    expect(said).toContain('answer cafe "The \\$5 one"  (or "Other")');
  });
});

it('a fault of the computer is said in words, any other as it is', () => {
  expect(plainFault(Object.assign(new Error('ENOSPC: no space left on device, write'), { code: 'ENOSPC' }))).toContain('The disk is full');
  expect(plainFault(Object.assign(new Error('EACCES'), { code: 'EACCES', path: '/a/b' }))).toContain('/a/b');
  expect(plainFault(new Error('something else'))).toBe('something else');
});
