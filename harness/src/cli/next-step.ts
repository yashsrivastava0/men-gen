/** The last lines of a command that runs a build: what to type next, ready to copy. A reason alone leaves a person standing. */
import type { BuildSnapshot, HarnessConfig } from '../contracts/index.ts';
import { messageOf } from '../core/index.ts';
import { money } from './context.ts';
import { plain } from './live-lines.ts';

const shell = (text: string): string => `"${plain(text).replace(/(["\\$`])/g, '\\$1')}"`;

export function nextSteps(s: BuildSnapshot, config: Pick<HarnessConfig, 'live' | 'settings'>): string[] {
  const { app, status } = s.build;
  const why = s.build.paused_because ?? '';
  const type = (command: string): string => `${config.live ? 'LLM_MODE=live ' : ''}node src/cli/main.ts ${command}`;
  // a stand-in book is read again on the way: without the flag it would be refused
  const resume = `resume ${app}${config.settings.intake.allow_unverified_hash || s.honest.stand_in ? ' --allow-unverified-hash' : ''}`;
  if (status === 'finished') return [`See your app again: ${type(`open ${app}`)}`];
  if (status === 'paused' && why.startsWith('The budget is used up')) {
    // one reason for three limits: the build's, the phase's and that of this run
    return [
      `The next request did not fit any more. This build has used ${money(s.spent_micro_usd)}; its limit is ${money(s.budget_micro_usd)}, and ${money(config.settings.budget.phase)} for one phase. Everything is saved.`,
      `If you started it with --max-usd, go on with a new amount: ${type(`${resume} --max-usd <US dollars>`)}`,
      'If a limit of the build is reached: raise budget.build and budget.phase (millionths of a US dollar) in a file and add --settings <file>.',
    ];
  }
  if (status === 'paused' && why.includes('--move-over')) return [`To go on: ${type(`${resume} --move-over`)}`];
  if (['paused', 'stopped', 'stopping', 'running'].includes(status)) return [`Everything is saved. To go on: ${type(resume)}`];
  if (status === 'failed') return [`What is published is safe. To see what happened: ${type(`trace ${app}`)}`, `To try again: ${type(resume)}`];
  const open = s.questions.find((q) => q.answer === null);
  if (open) {
    const answer = open.options[0] ? shell(open.options[0]) : '"<your answer>"';
    return [`It waits for your answer: ${plain(open.text)}`, `To answer: ${type(`answer ${app} ${answer}`)}${open.options.length > 1 ? `  (or ${open.options.slice(1).map(shell).join(', ')})` : ''}`];
  }
  return [`To change something: ${type(`wish ${app} "<what should be different>"`)}`, `To look at it: ${type(`open ${app}`)}`];
}

const OF_THE_COMPUTER: Record<string, string> = {
  ENOSPC: 'The disk is full. Free some space, then run the same command again. Nothing that was saved is lost.',
  EMFILE: 'Too many files are open on this computer. Close other programs, then run the same command again.',
  ENOMEM: 'The computer has no memory left. Close other programs, then run the same command again.',
};

/** Faults of the computer in words; every other one as it is. */
export function plainFault(error: unknown): string {
  const { code, path } = (error ?? {}) as { code?: unknown; path?: unknown };
  if (code === 'EACCES' || code === 'EPERM') return `This computer does not allow it${typeof path === 'string' ? `: ${plain(path)}` : ''}. Check who owns that file or folder, then run the same command again.`;
  return (typeof code === 'string' && OF_THE_COMPUTER[code]) || plain(messageOf(error));
}
