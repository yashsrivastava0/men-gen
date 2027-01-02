/** Reads the command line and calls one command. Everything it needs comes in, so tests need no real harness. */
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { HarnessError, messageOf } from '../core/index.ts';
import { add } from './commands/add.ts';
import { build } from './commands/build.ts';
import { check } from './commands/check.ts';
import { clean } from './commands/clean.ts';
import { evalApp } from './commands/eval.ts';
import { helpText, USAGE } from './commands/help.ts';
import { models } from './commands/models.ts';
import { open } from './commands/open.ts';
import { phone, platformOf } from './commands/phone.ts';
import { answer, approve, backend, CARDS } from './commands/press.ts';
import { report } from './commands/report.ts';
import { resume } from './commands/resume.ts';
import { status } from './commands/status.ts';
import { studio } from './commands/studio.ts';
import { trace } from './commands/trace.ts';
import { restore, wish } from './commands/wish.ts';
import type { CliContext } from './context.ts';
import { EXIT, UsageError } from './exit.ts';
import { plain } from './live-lines.ts';
import { plainFault } from './next-step.ts';

const OPTIONS = {
  name: { type: 'string' }, country: { type: 'string' }, currency: { type: 'string' }, builds: { type: 'string' },
  'allow-unverified-hash': { type: 'boolean' }, 'no-web': { type: 'boolean' }, port: { type: 'string' }, answers: { type: 'string' },
  json: { type: 'boolean' }, data: { type: 'string' }, yes: { type: 'boolean' }, help: { type: 'boolean', short: 'h' }, platform: { type: 'string' },
  inputs: { type: 'string' }, 'move-over': { type: 'boolean' }, question: { type: 'string' }, settings: { type: 'string' }, model: { type: 'string' }, 'max-usd': { type: 'string' },
} as const;
const SPENDS = ['settings', 'model', 'max-usd']; // every command that may call a model
const ALLOWED: Record<string, string[]> = {
  check: ['country', 'currency', 'allow-unverified-hash', ...SPENDS],
  build: ['name', 'country', 'currency', 'allow-unverified-hash', 'no-web', 'port', 'answers', 'inputs', ...SPENDS],
  resume: ['no-web', 'port', 'answers', 'allow-unverified-hash', 'move-over', ...SPENDS], status: ['json'], wish: SPENDS, add: SPENDS, restore: ['data', ...SPENDS], report: [], open: ['port', ...SPENDS], clean: ['yes'], models: ['settings', 'model'], help: [], phone: ['platform'],
  studio: ['country', 'currency', 'allow-unverified-hash', 'port', ...SPENDS], trace: [], eval: [],
  approve: SPENDS, answer: ['question', ...SPENDS], backend: SPENDS,
};

export async function run(argv: string[], ctx: CliContext): Promise<number> {
  const command = argv[0] ?? 'help';
  try {
    if (command === 'help' || command === '--help' || command === '-h') {
      ctx.out(helpText());
      return EXIT.ok;
    }
    if (!Object.hasOwn(USAGE, command)) throw new UsageError(`There is no command "${plain(command)}". See: help`);
    let parsed;
    try {
      parsed = parseArgs({ args: argv.slice(1), options: OPTIONS, allowPositionals: true, strict: true });
    } catch (error) {
      throw new UsageError(messageOf(error));
    }
    const { values: v, positionals } = parsed;
    if (v.help) {
      ctx.out(`usage: ${USAGE[command]}`);
      return EXIT.ok;
    }
    for (const name of Object.keys(v)) {
      if (name !== 'builds' && !ALLOWED[command]!.includes(name)) throw new UsageError(`"${command}" has no option --${name}.`);
    }
    if (v.builds) ctx = { ...ctx, buildsDir: v.builds };
    ctx = overridden(ctx, v.settings, v.model, maxUsdOf(v['max-usd']));
    const wanted = command === 'models' ? 0 : ['wish', 'restore', 'add', 'answer'].includes(command) ? 2 : 1;
    const most = command === 'approve' || command === 'trace' ? 2 : wanted; // which card or task may be left out
    if (positionals.length < wanted) throw new UsageError(`Something is missing: ${USAGE[command]!.match(/<[^>]+>/g)?.[positionals.length] ?? 'see the usage'}.`);
    if (positionals.length > most) throw new UsageError(`Too much: "${plain(positionals[most]!)}". Put a text in quotes.`);
    const [first = '', second = ''] = positionals;
    const common = { country: code(v.country, 2, 'country'), currency: code(v.currency, 3, 'currency'), allowUnverifiedHash: v['allow-unverified-hash'] ?? false };
    const go = { web: !v['no-web'], port: portOf(v.port), yes: yesOf(v.answers) };
    switch (command) {
      case 'check': return await check(ctx, { book: first, ...common });
      case 'build': return await build(ctx, { book: first, ...(v.name ? { name: v.name } : {}), ...(v.inputs ? { inputs: v.inputs } : {}), ...common, ...go });
      case 'resume': return await resume(ctx, { app: first, allowUnverifiedHash: common.allowUnverifiedHash, moveOver: v['move-over'] ?? false, ...go });
      case 'status': return await status(ctx, { app: first, json: v.json ?? false });
      case 'wish':
        if (!second.trim()) throw new UsageError('The wish is empty.');
        return await wish(ctx, { app: first, text: second.trim() });
      case 'add': return await add(ctx, { app: first, folder: second });
      case 'approve': {
        const what = CARDS.find((c) => c === second) ?? null;
        if (second && !what) throw new UsageError(`"${plain(second)}" cannot be approved. Say ${CARDS.join(', ')}, or nothing for the one that is asked.`);
        return await approve(ctx, { app: first, what });
      }
      case 'answer':
        if (!second.trim()) throw new UsageError('The answer is empty.');
        return await answer(ctx, { app: first, text: second.trim(), question: v.question ?? null });
      case 'backend': return await backend(ctx, { app: first });
      case 'restore': {
        if (!/^v\d+$/.test(second)) throw new UsageError(`"${plain(second)}" is not a version. Versions look like v3.`);
        const data = v.data ?? 'keep';
        if (data !== 'keep' && data !== 'that-day') throw new UsageError('--data is "keep" or "that-day".');
        return await restore(ctx, { app: first, version: second, data });
      }
      case 'report': return await report(ctx, { app: first });
      case 'trace': return await trace(ctx, { app: first, task: second || null });
      case 'eval': return await evalApp(ctx, { app: first });
      case 'phone': return await phone(ctx, { app: first, platform: platformOf(v.platform) });
      case 'open': return await open(ctx, { app: first, port: go.port });
      case 'studio': return await studio(ctx, { target: first, ...common, port: go.port });
      case 'clean': return await clean(ctx, { app: first, yes: v.yes ?? false });
      default: return await models(ctx);
    }
  } catch (error) {
    if (error instanceof UsageError) {
      ctx.err(error.message);
      if (USAGE[command]) ctx.err(`usage: ${USAGE[command]}`);
      return EXIT.usage;
    }
    ctx.err(plainFault(error));
    if (error instanceof HarnessError && ['not_found', 'bad_args', 'name_taken'].includes(error.code)) return EXIT.usage;
    if (error instanceof HarnessError && error.code === 'bad_book') return EXIT.blocked;
    return EXIT.broke;
  }
}

/** `--settings`, `--model` and `--max-usd` go with every harness this command puts together. */
function overridden(ctx: CliContext, settings: string | undefined, model: string | undefined, maxRunMicroUsd: number | null): CliContext {
  if (model === '') throw new UsageError('--model is the name of a model in config/models.yaml.');
  if (!settings && !model && maxRunMicroUsd === null) return ctx;
  const extra = { ...(settings ? { settingsFile: resolve(settings) } : {}), ...(model ? { model } : {}), ...(maxRunMicroUsd === null ? {} : { maxRunMicroUsd }) };
  return { ...ctx, compose: (o) => ctx.compose({ ...o, ...extra }), loadConfig: (env) => ctx.loadConfig(env, extra.settingsFile, extra.model) };
}
function maxUsdOf(value: string | undefined): number | null {
  if (value === undefined) return null;
  const usd = /^\d+(\.\d{1,2})?$/.test(value) ? Number(value) : Number.NaN;
  if (!(usd > 0)) throw new UsageError('--max-usd is an amount in US dollars above zero, such as 2 or 0.50.');
  return Math.round(usd * 1_000_000);
}
function code(value: string | undefined, length: number, name: string): string | null {
  if (value === undefined) return null;
  if (!new RegExp(`^[A-Za-z]{${length}}$`).test(value)) throw new UsageError(`--${name} is a code of ${length} letters.`);
  const upper = value.toUpperCase();
  // a mistyped code would go into every price and phone number of the app; "UK" is not the code of a country, "GB" is
  const known = name === 'country'
    ? new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' }).of(upper) !== undefined && new Intl.Locale(`en-${upper}`).region === upper
    : Intl.supportedValuesOf('currency').includes(upper);
  if (!known) throw new UsageError(`There is no ${name} with the code ${upper}. For India it is ${name === 'country' ? 'IN' : 'INR'}, for Germany ${name === 'country' ? 'DE' : 'EUR'}.`);
  return upper;
}
function portOf(value: string | undefined): number | null {
  if (value === undefined) return null;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) throw new UsageError('--port is a number from 1 to 65535.');
  return port;
}
function yesOf(value: string | undefined): boolean {
  if (value === undefined) return false;
  if (value !== 'yes') throw new UsageError('--answers can only be "yes".');
  return true;
}
