/** Block 3: how to work, the role's own text and its skills (design 5.8). */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { RoleDefinition } from '../contracts/index.ts';
import type { ContextDeps } from './index.ts';
import { clean } from './text.ts';

const PROMPTS = join(import.meta.dirname, 'prompts');
export const prompt = (name: string) => readFile(join(PROMPTS, `${name}.txt`), 'utf8');

export async function roleBlock(deps: ContextDeps, role: RoleDefinition, thirdTry: boolean): Promise<string> {
  // always in full: a skill nobody opens does not help (design 5.7), and the role text is cached
  const skills = await Promise.all(role.skills.map((name) => deps.skills.load(name)));
  const listed = await Promise.all((role.listed ?? []).map((name) => deps.skills.load(name)));
  const ops = role.tools.includes('model_op') ? deps.opHelp?.(role.name) ?? '' : '';
  return clean([
    await prompt('how-to-work'), role.name === 'example' ? await prompt('screen') : '', await prompt(role.name), role.name === 'test-writer' ? await prompt('testing-api') : '', thirdTry ? await prompt('fixer-try3') : '',
    ops && `# Operations of model_op\n${ops}`,
    ...skills.map((s) => `# Skill: ${s.name}\n${s.text}`),
    listed.length ? `# More skills\nOpen one with read, path skill:<name>, when your task needs it.\n${listed.map((s) => `- ${s.name}: ${s.description ?? ''}`).join('\n')}` : '',
  ].filter(Boolean).join('\n\n'));
}

/** Tests of calls have no browser and no starting states: a text of their own says less, and shows one whole file. */
export const callTester = async (): Promise<string> => clean([await prompt('how-to-work'), await prompt('test-writer-calls')].join('\n\n'));
