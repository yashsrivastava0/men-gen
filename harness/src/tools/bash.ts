/** One shell command in the copy, inside the sandbox for model-written code (design 5.6). No git, no installs, no background work. */
import { str } from './lib/args.ts';
import { fail } from './lib/errors.ts';
import { currentTask } from './lib/guard.ts';
import { within, withSeat } from './lib/limit.ts';
import { settleChanges, snapshot } from './lib/snapshot.ts';
import { cap } from './lib/text.ts';
import type { ToolSpec } from './lib/types.ts';

const GIT = /(^|[\s;&|(`'"/])git(\s|$)|\.git(\/|\b(?!ignore))/;
const INSTALL = /\b(npm|pnpm|yarn|bun)\s+(i|install|ci|add|remove|update|upgrade|dlx)\b|\bnpx\s|\bbrew\s/;
const SECRET = /(^|[\s/'"=])\.env\b/;

export const bash: ToolSpec = {
  name: 'bash',
  description: 'Run one shell command in your copy of the app. No git, no installs, no internet. Files of yours that it changes count as your work; other changes are put back. To change files prefer edit and write.',
  parameters: {
    type: 'object',
    properties: { command: { type: 'string' }, timeout: { type: 'integer', description: 'Seconds, 120 if left out, at most 600' } },
    required: ['command'],
  },
  mode: 'sequential',
  timeoutMs: null,
  async run(input, call, s) {
    const command = str(input.command);
    if (!command) fail('bad_args', 'command is empty', 'Give one command.');
    if (GIT.test(command)) fail('refused', 'git is not available here', 'Read files with read and grep; your changes are kept without git.');
    if (INSTALL.test(command)) fail('refused', 'nothing is installed during a build', s.role.tools.includes('request') ? 'Ask with request, kind library.' : 'Use what is there.');
    if (SECRET.test(command)) fail('secret_path', '.env files are not read', 'Go on without them.');
    currentTask(s);
    const seconds = Math.min(600, Math.max(1, Number(input.timeout ?? 120)));
    return withSeat(s, call.signal, async () => {
      const before = await snapshot(s);
      const ran = await within(seconds * 1000 + 15_000, call.signal, (signal) => s.deps.processes.run(['/bin/bash', '--noprofile', '--norc', '-c', command], {
        cwd: s.copy, timeoutMs: seconds * 1000, signal, sandbox: 'model-code', lowPriority: true,
      })).catch((error: unknown) => ({ error }));
      const { kept, back } = await settleChanges(s, before); // also after a stop or a time limit
      if ('error' in ran) throw ran.error;
      const output = [ran.stdout, ran.stderr].map((t) => t.trimEnd()).filter(Boolean).join('\n');
      const head = ran.timedOut ? `error timeout: stopped after ${seconds} s. Do less at once, or give a longer timeout.` : `exit ${ran.code ?? 'by signal'}`;
      const changes = [
        kept.length ? `changed: ${kept.join(', ')}` : '',
        back.length ? `put back, not yours to change: ${back.map((b) => `${b.path} (${b.why})`).join(', ')}` : '',
      ].filter(Boolean).join('\n');
      return { text: [head, await cap(s, output), changes].filter(Boolean).join('\n'), details: { ms: ran.ms, code: ran.code }, ...(ran.timedOut ? { error: 'timeout' as const } : {}) };
    });
  },
};
