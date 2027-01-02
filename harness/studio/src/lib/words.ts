/** Plain words for phases, states, money and time (design 8.2). The same words as the old page. */
import type { BuildSnapshot, Envelope } from './api.ts';

/** short name, sentence */
export const PHASES: Record<string, [string, string]> = {
  '0': ['Check', 'Checking your plan and this computer.'],
  '1': ['Set up', 'Setting up. You can already click through the empty screens.'],
  '2a': ['Look and rules', 'Choosing the look and writing your rules.'],
  '2b': ['Parts', 'Building the pieces every screen uses.'],
  '3': ['Examples', 'Making the example screens.'],
  '4': ['Screens', 'Building your screens.'],
  '5': ['Whole app', 'Checking the whole app and fixing what is found.'],
  preview1: ['First try', 'Try your app.'],
  '6': ['Changes', 'Making your change.'],
  '7': ['Database', 'Adding the server and database.'],
  preview2: ['Second try', 'Try it with the real database.'],
};

export const money = (micro: number): string => `USD ${(micro / 1e6).toFixed(micro > 0 && micro < 1e5 ? 4 : 2)}`;
export const clock = (iso: string | undefined): string =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }) : '';

export function sentence(s: BuildSnapshot): string {
  const b = s.build;
  const why = b.paused_because ? ` ${b.paused_because}` : '';
  if (b.status === 'paused') return `Paused.${why}`;
  if (b.status === 'stopping') return 'Stopping.';
  if (b.status === 'stopped') return `Stopped. What is published stays.${why}`;
  if (b.status === 'failed') return `The builder broke. Your app is safe.${why}`;
  if (b.status === 'needs_user' && b.phase !== 'preview1' && b.phase !== 'preview2') return b.paused_because || 'Waiting for you.';
  const open = s.honest.unproven ?? [];
  const failing = (s.honest.failing ?? []).map((text) => ` ${text}.`).join('');
  if (b.status === 'finished') return `Finished.${open.length ? ` Not proven by tests: ${open.join(', ')}.` : ''}${failing} You can still ask for changes.`;
  if (b.phase === '4') return `Building your screens: ${s.tiles.filter((t) => t.state === 'done').length} of ${s.tiles.length} done.`;
  return PHASES[b.phase]?.[1] ?? '';
}

/** Approvals are questions with a fixed ID; their first option is the yes. */
export const APPROVALS: Record<string, (s: BuildSnapshot) => string> = {
  examples: () => 'Every other screen will follow these examples. Later, colours are cheap to change, shapes are not.',
  preview1: (s) => `This is ${s.build.app_version}. Try it, say what to change, or go on. The honest report lists what was not checked.`,
  preview2: (s) => `This is ${s.build.app_version} with the real database.`,
};

/** Everything the build waits for from the person. */
export function waiting(e: Envelope) {
  const s = e.snapshot;
  const questions = s.questions.filter((q) => q.answer === null);
  const asked = new Set(questions.map((q) => q.task));
  const stuck = s.tasks.filter((t) => t.status === 'blocked' && !asked.has(t.id));
  const blockers = s.build.phase === '0' && e.intake?.result === 'blocked' ? e.intake.blockers : [];
  return { questions, stuck, blockers, any: questions.length + stuck.length + blockers.length > 0 };
}

/** The build is moving on its own: look again often. */
export const working = (s: BuildSnapshot): boolean => s.build.status === 'running' || s.build.status === 'stopping';
