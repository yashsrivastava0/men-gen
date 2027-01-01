import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { envFiles, readEnv } from '../../../src/config/env-file.ts';
import { loadConfig, loadKeys, parseEnv } from '../../../src/config/index.ts';
import { HARNESS_ROOT, redact } from '../../../src/core/index.ts';

let dir: string;
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'mobigen-config-')); });
afterEach(() => rm(dir, { recursive: true, force: true }));
const none = '/nonexistent/.env';
async function changed(from: string, to: string) {
  const text = await readFile(join(HARNESS_ROOT, 'config/settings.yaml'), 'utf8');
  expect(text).toContain(from);
  await writeFile(join(dir, 's.yaml'), text.replace(from, to));
  return () => loadConfig({ settingsFile: join(dir, 's.yaml'), envFile: none, env: {} });
}

it('the shipped files load: tiers become models, merge keys are followed', () => {
  const c = loadConfig({ envFile: none, env: {} });
  for (const job of Object.values(c.settings.jobs)) expect(c.models[job.model] && c.models[job.backup]).toBeTruthy();
  expect(new Set(Object.values(c.models).map((m) => m.window > 0 && m.cache.lives.length > 0))).toEqual(new Set([true]));
});

it('only LLM_MODE=live is live, and a key alone changes nothing', () => {
  const live = (env: Record<string, string>) => loadConfig({ envFile: none, env }).live;
  expect([live({ LLM_MODE: 'live' }), live({ LLM_MODE: 'mock' }), live({ LLM_MODE: 'LIVE' }), live({ OPENAI_API_KEY: 'k'.repeat(20) })]).toEqual([true, false, false, false]);
});

it('a wrong name is refused with the nearest known one, a wrong number and an unknown model too', async () => {
  expect(await changed('batch_max:', 'batch_mx:')).toThrow(/gate\.batch_mx: there is no such setting\. Did you mean "batch_max"/);
  expect(await changed('stall_s: 360', 'stall_s: 300')).toThrow(/task\.stall_s: 300 must be above/);
  expect(await changed('warn_at: 0.8', 'warn_at: 8')).toThrow(/budget\.warn_at/);
  expect(await changed('screen:       {model: cheap', 'screen:       {model: midle')).toThrow(/jobs\.screen\.model: "midle" has no record.*"middle"/);
});

it('keys from .env are only said to be set, and are hidden everywhere after that', async () => {
  const key = 'planted-value-0123456789';
  await writeFile(join(dir, '.env'), `# note\nexport ANTHROPIC_API_KEY="${key}" # mine\nOPENAI_API_KEY=\nLLM_MODE=mock\n`);
  const c = loadConfig({ envFile: join(dir, '.env'), env: {} });
  expect(c.keys).toEqual({ anthropic: true, openai: false, google: false, pexels: false, openrouter: false, groq: false, meta: false });
  expect(JSON.stringify(c)).not.toContain(key);
  expect(redact(`x ${key} y`)).toBe('x [hidden] y');
  expect(loadKeys({ envFile: join(dir, '.env'), env: {} }).anthropic === key).toBe(true);
  expect(parseEnv("A='b # c'\nD=e # f\n")).toEqual({ A: 'b # c', D: 'e' });
});

describe('which .env files are read', () => {
  it('the harness\'s own, then the repository\'s, then in a worktree the main checkout\'s; the first one wins', async () => {
    const root = await mkdtemp(join(tmpdir(), 'mobigen-env-'));
    const [main, tree] = [join(root, 'main'), join(root, 'main/.claude/worktrees/x')];
    await mkdir(join(tree, 'harness'), { recursive: true });
    await writeFile(join(tree, '.git'), `gitdir: ${join(main, '.git/worktrees/x')}\n`);
    await writeFile(join(main, '.env'), 'ANTHROPIC_API_KEY=from-main-1234\nPEXELS_API_KEY=from-main-pex\n');
    await writeFile(join(tree, 'harness/.env'), 'PEXELS_API_KEY=from-harness-pex\nANTHROPIC_API_KEY=\n');
    const files = envFiles(join(tree, 'harness'));
    expect(files).toEqual([join(tree, 'harness/.env'), join(tree, '.env'), join(main, '.env')]);
    expect(readEnv(files, {})).toMatchObject({ ANTHROPIC_API_KEY: 'from-main-1234', PEXELS_API_KEY: 'from-harness-pex' });
    expect(readEnv(files, { ANTHROPIC_API_KEY: 'from-shell-1234' })['ANTHROPIC_API_KEY']).toBe('from-shell-1234');
    expect(envFiles(join(main, 'harness'))).toEqual([join(main, 'harness/.env'), join(main, '.env')]);
  });
});
