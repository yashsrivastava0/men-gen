/** The `plugins:` and `skills:` blocks: what loads, what is refused and in which words. */
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadConfig } from '../../../src/config/index.ts';
import { HARNESS_ROOT } from '../../../src/core/index.ts';

let dir = '';
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'mobigen-plugins-')); });
afterEach(() => rm(dir, { recursive: true, force: true }));

/** The shipped settings with `text` laid over them. */
async function loaded(text: string) {
  await writeFile(join(dir, 'over.yaml'), text);
  return loadConfig({ envFile: '/nonexistent/.env', env: {}, overlayFile: join(dir, 'over.yaml') });
}
const plugin = (more: string) => `plugins:\n  fake: {command: [node, x.mjs], jobs: [screen], tools: [echo]${more}}\n`;

describe('the settings of plug-ins and extra skills', () => {
  it('are optional: the shipped file has neither', () => {
    const { settings } = loadConfig({ envFile: '/nonexistent/.env', env: {} });
    expect([settings.plugins, settings.skills]).toEqual([undefined, undefined]);
  });

  it('the example in settings.yaml loads once it is uncommented', async () => {
    const lines = (await readFile(join(HARNESS_ROOT, 'config/settings.yaml'), 'utf8')).split('\n');
    const from = lines.indexOf('# plugins:');
    expect(from).toBeGreaterThan(0);
    const example = lines.slice(from).filter((l) => l.startsWith('# ')).map((l) => l.slice(2)).join('\n');
    const { settings } = await loaded(example);
    expect(settings.plugins?.['tickets']).toEqual({ command: ['node', 'tools/tickets.mjs'], env: ['TICKETS_TOKEN'], jobs: ['fixer', 'editor'], tools: ['search_issues', 'read_issue'], timeout_s: 30 });
    expect(settings.skills).toEqual({ screen: ['write-rules'] });
  });

  it.each<[string, string, RegExp]>([
    ['an unknown job of a plug-in', plugin('').replace('[screen]', '[painter]'), /plugins\.fake\.jobs\.0: there is no job "painter"\. There are: art-director, /],
    ['a try is not a role', plugin('').replace('[screen]', '[fixer-try3]'), /there is no job "fixer-try3"/],
    ['an unknown job of a skill list', 'skills: {painter: [motion]}', /skills\.painter: there is no such setting\./],
    ['an unknown skill', 'skills: {screen: [moton]}', /skills\.screen: there is no skill "moton"\. Did you mean "motion"\?/],
    ['a mistyped name', plugin(', timout_s: 3'), /plugins\.fake\.timout_s: there is no such setting\. Did you mean "timeout_s"\?/],
    ['a name a tool cannot carry', plugin('').replace('fake:', 'My_Server:'), /plugins\.My_Server: a plug-in is named with small letters, digits and -/],
    ['a value where a name belongs', plugin(', env: ["TOKEN=abc"]'), /plugins\.fake\.env\.0: the name of a variable, never its value/],
    ['no command', 'plugins: {fake: {jobs: [screen], tools: [echo]}}', /plugins\.fake\.command: /],
  ])('refuses %s', async (_name, text, message) => {
    await expect(loaded(text)).rejects.toThrow(message);
  });
});
