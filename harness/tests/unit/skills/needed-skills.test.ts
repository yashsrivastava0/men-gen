/**
 * The roles that need a skill read its text (design 5.7). A screen worker reads two finished screens, whole, in place of ten
 * texts about screens; what only some screens need comes with the task (screen-task.test).
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { roleBlock } from '../../../src/context/role-block.ts';
import { clean } from '../../../src/context/text.ts';
import type { ContextDeps } from '../../../src/context/index.ts';
import type { RoleName } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT } from '../../../src/core/index.ts';
import { roleOf } from '../../../src/roles/index.ts';
import { createSkills } from '../../../src/skills/index.ts';

const skills = createSkills(join(HARNESS_ROOT, 'skills'));

const NEEDED: [skill: string, roles: RoleName[]][] = [
  ['build-a-screen', ['example', 'screen', 'editor']],
  ['layout', ['kit', 'reviewer', 'editor']],
  // not the test writer: both told it to follow every button to every state, and it wrote 27 to 42 checks a screen (C1)
  ['depth', ['kit', 'shared-fixer', 'editor']],
  ['pictures', ['art-director', 'data', 'kit', 'editor']],
  ['journeys', ['editor', 'reviewer']],
  ['joining', ['backend']],
];

describe('the finished files the skills show', () => {
  it('are kit parts of the reference app', async () => {
    const { text } = await skills.load('build-the-kit');
    for (const name of ['MainButton', 'ToolRow']) expect(text, name).toContain((await readFile(join(HARNESS_ROOT, `tests/fixtures/reference-app/app/frontend/kit/${name}.tsx.txt`), 'utf8')).trim());
  });
});

describe('the two finished screens', () => {
  it('are the ones of the reference app, whose browser tests pass', async () => {
    const { text } = await skills.load('build-a-screen');
    for (const id of ['SCR-002', 'SCR-003']) {
      const file = await readFile(join(HARNESS_ROOT, `tests/fixtures/reference-app/app/frontend/screens/${id}/Screen.tsx.txt`), 'utf8');
      expect(text, id).toContain(file.trim());
    }
  });
});

describe.each(NEEDED)('the skill %s', (name, roles) => {
  it.each(roles)('%s is offered it and reads it in its role text', async (role) => {
    expect((await skills.index(role)).map((s) => s.name)).toContain(name);
    const { text } = await skills.load(name);
    const block = await roleBlock({ skills } as unknown as ContextDeps, roleOf(role), false);
    expect(block).toContain(`# Skill: ${name}\n${clean(text).trimEnd()}`);
  });
});
