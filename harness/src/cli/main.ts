#!/usr/bin/env node
/** The command line of the harness: `node src/cli/main.ts <command>`. See `help`. */
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { HARNESS_ROOT, messageOf } from '../core/index.ts';
import type { CliContext } from './context.ts';
import { EXIT } from './exit.ts';
import { loadPart } from './load.ts';

// `trace <app> | head` closes the pipe early: that is not a fault
process.stdout.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EPIPE') process.exit(0);
  if (error.code !== 'EIO') throw error; // the window was closed: what runs is still stopped and saved
});
process.stderr.on('error', () => {}); // nobody is left to read it

// A command that has nothing to save ends at once, by `exit`: a signal alone would leave the test browser running.
let handled = 0;
const end = (): void => { if (!handled) process.exit(EXIT.stopped); };
process.on('SIGINT', end);
process.on('SIGTERM', end);
if (process.stdout.isTTY) process.on('SIGHUP', end);

const ctx: CliContext = {
  out: (line) => console.log(line),
  err: (line) => console.error(line),
  env: process.env,
  buildsDir: process.env.HARNESS_BUILDS_DIR ?? join(HARNESS_ROOT, 'builds'),
  // loaded only when needed, so `help` works in any state of the checkout
  compose: async (o) => (await loadPart('compose', () => import('../compose/index.ts'))).composeHarness(o),
  loadConfig: async (env, settingsFile, model) => (await loadPart('config', () => import('../config/index.ts'))).loadConfig({ env, ...(settingsFile ? { overlayFile: settingsFile } : {}), ...(model ? { model } : {}) }),
  ask: async (question) => {
    if (!process.stdin.isTTY) return null;
    const lines = createInterface({ input: process.stdin, output: process.stdout });
    try {
      return await lines.question(question);
    } finally {
      lines.close();
    }
  },
  openUrl: async (url) => {
    const child = spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { stdio: 'ignore', detached: true });
    child.on('error', () => console.error(`Open it yourself: ${url}`));
    child.unref();
  },
  onInterrupt: (fn) => {
    handled += 1;
    process.on('SIGINT', fn);
    process.on('SIGTERM', fn);
    // A closed terminal window is Ctrl+C twice: what the build started has its own process groups and would run on. Without
    // a terminal (nohup, a log file) the signal is left alone: such a build is meant to go on.
    const gone = () => { fn(); fn(); };
    if (process.stdout.isTTY) process.on('SIGHUP', gone);
    return () => {
      handled -= 1;
      process.off('SIGINT', fn);
      process.off('SIGTERM', fn);
      process.off('SIGHUP', gone);
    };
  },
  exitNow: (code) => process.exit(code),
};

try {
  const { run } = await loadPart('commands', () => import('./run.ts'));
  process.exitCode = await run(process.argv.slice(2), ctx);
} catch (error) {
  console.error(messageOf(error));
  process.exitCode = 1;
}
