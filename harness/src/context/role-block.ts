/** Block 3: how to work, the role's own text, its skills, and for screens the approved examples (design 5.8). */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppModel, RoleDefinition } from '../contracts/index.ts';
import { listFiles } from '../core/index.ts';
import type { ContextDeps } from './index.ts';
import { clean, cut } from './text.ts';

const PROMPTS = join(import.meta.dirname, 'prompts');
export const prompt = (name: string) => readFile(join(PROMPTS, `${name}.txt`), 'utf8');

const SEES_EXAMPLES = new Set(['screen']);
const EXAMPLE_ROOM = 7000;

async function examples(model: AppModel, appDir: string): Promise<string> {
  const out: string[] = [];
  for (const id of model.examples.slice(0, 2)) {
    const folder = `frontend/screens/${id}`;
    for (const file of (await listFiles(join(appDir, folder))).filter((f) => f.endsWith('.tsx'))) {
      out.push(`--- ${folder}/${file}\n${await readFile(join(appDir, folder, file), 'utf8')}`);
    }
  }
  if (!out.length) return '';
  return `# Approved example screens\nThey show how code is written here and how good a screen must be. Do not copy their layout.\n${cut(out.join('\n'), EXAMPLE_ROOM, 'frontend/screens/, the example folders')}`;
}

export async function roleBlock(deps: ContextDeps, role: RoleDefinition, model: AppModel, appDir: string, thirdTry: boolean): Promise<string> {
  // always in full: a skill nobody opens does not help (design 5.7), and the role text is cached
  const skills = await Promise.all(role.skills.map((name) => deps.skills.load(name)));
  const listed = await Promise.all((role.listed ?? []).map((name) => deps.skills.load(name)));
  const ops = role.tools.includes('model_op') ? deps.opHelp?.(role.name) ?? '' : '';
  return clean([
    await prompt('how-to-work'), await prompt(role.name), role.name === 'test-writer' ? await prompt('testing-api') : '', thirdTry ? await prompt('fixer-try3') : '',
    ops && `# Operations of model_op\n${ops}`,
    SEES_EXAMPLES.has(role.name) ? await examples(model, appDir) : '',
    ...skills.map((s) => `# Skill: ${s.name}\n${s.text}`),
    listed.length ? `# More skills\nOpen one with read, path skill:<name>, when your task needs it.\n${listed.map((s) => `- ${s.name}: ${s.description ?? ''}`).join('\n')}` : '',
  ].filter(Boolean).join('\n\n'));
}
