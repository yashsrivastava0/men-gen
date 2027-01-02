/** `help`: every command and what the exit numbers mean. */
import { EXIT_TEXT } from '../exit.ts';

export const USAGE: Record<string, string> = {
  check: 'check <book folder> [--country DE] [--currency EUR] [--allow-unverified-hash] [--settings <file>] [--model <id>] [--max-usd <n>]',
  build: 'build <book folder> [--name <app>] [--country DE] [--currency EUR] [--allow-unverified-hash] [--inputs <folder>] [--no-web] [--port <n>] [--answers yes] [--settings <file>] [--model <id>] [--max-usd <n>]',
  resume: 'resume <app> [--allow-unverified-hash] [--move-over] [--no-web] [--port <n>] [--answers yes] [--settings <file>] [--model <id>] [--max-usd <n>]',
  status: 'status <app> [--json]',
  approve: 'approve <app> [examples|preview1|preview2]',
  answer: 'answer <app> "<answer>" [--question <id>]',
  backend: 'backend <app>',
  wish: 'wish <app> "<text>"',
  add: 'add <app> <folder>',
  restore: 'restore <app> <version> [--data keep|that-day]',
  report: 'report <app>',
  trace: 'trace <app> [task ID, screen ID or role]',
  eval: 'eval <app>',
  phone: 'phone <app> [--platform ios|android]',
  open: 'open <app> [--port <n>]',
  studio: 'studio <book folder|app> [--country DE] [--currency EUR] [--allow-unverified-hash] [--port <n>]',
  clean: 'clean <app> [--yes]',
  models: 'models [--settings <file>] [--model <id>]',
  help: 'help',
};
const SAYS: Record<string, string> = {
  check: 'reads the book and this computer, builds nothing',
  build: 'builds the app and gives the address of its page',
  resume: 'goes on with a paused or stopped build',
  status: 'where a build is',
  approve: 'says yes to what is asked: the example screens or a preview (the first one builds the backend)',
  answer: 'answers an open question, with an option’s words or number; status shows the questions and their IDs',
  backend: '"Build backend": the server and database, after the first preview',
  wish: 'asks for a change of the app',
  add: 'adds a new piece of the book (records.json and add.json) to the built app, as one change',
  restore: 'goes back to an older version, as a new version',
  report: 'what works, what is a placeholder, what was not run',
  trace: 'what happened and why: spend by vendor and job, timeline; with a task, its whole conversation',
  eval: 'the score card as JSON: screens, checks, tries, review findings, cost, time',
  phone: 'the link for a phone on the same Wi-Fi; with --platform also the phone build and tests',
  open: 'opens the page of a build',
  studio: 'builds from a book, or opens a build, in Studio: files, code, preview and faults in one window',
  clean: 'lists, then removes work folders, trials, old pictures and old builds',
  models: 'which model each job uses and its backup, prices, which keys are set',
  help: 'this text',
};

export function helpText(): string {
  return [
    'harness: turns a build book into a mobile app', '',
    ...Object.entries(USAGE).flatMap(([name, usage]) => [`  ${usage}`, `      ${SAYS[name]}`]),
    '', 'All commands take --builds <dir> (default: harness/builds).',
    'Practice mode is the default: no real AI, no cost. LLM_MODE=live is the one switch for real models.',
    '--settings <file> holds what differs from config/settings.yaml (see config/vendors/); the build remembers it.',
    '--model <id> uses that one model of config/models.yaml for every job; the build remembers it too. `models --model <id>` shows it.',
    '--max-usd <n> stops this run when it has spent that much. budget.vendor_total caps each vendor over all builds.',
    'While a build runs: Ctrl+C once pauses and saves, twice stops now.',
    '', 'Exit numbers', ...EXIT_TEXT.map(([code, text]) => `  ${String(code).padStart(3)}  ${text}`),
  ].join('\n');
}
