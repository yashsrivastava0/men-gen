/** What the numbers mean when a command ends. Printed by `help`. */
export const EXIT = { ok: 0, broke: 1, blocked: 2, waits: 3, paused: 4, usage: 5, refused: 6, stopped: 130 } as const;

export const EXIT_TEXT: [number, string][] = [
  [EXIT.ok, 'done; for check: the book and this computer are ready'],
  [EXIT.broke, 'something broke in the harness; published work is safe'],
  [EXIT.blocked, 'blocked: the book or this computer is not ready'],
  [EXIT.waits, 'the build waits for you: a question, an approval or a stuck task'],
  [EXIT.paused, 'paused or stopped; go on with: resume <app>'],
  [EXIT.usage, 'the command was not understood'],
  [EXIT.refused, 'the harness said no; the reason is printed'],
  [EXIT.stopped, 'stopped at once with Ctrl+C twice'],
];

/** A mistake in the command line: message, then the usage of that command. */
export class UsageError extends Error {}
