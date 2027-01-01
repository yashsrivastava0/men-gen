/** Layout, depth, pictures, journeys and joining: the roles that need them are offered them and read their text (design 5.7). */
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { roleBlock } from '../../../src/context/role-block.ts';
import { clean } from '../../../src/context/text.ts';
import type { ContextDeps } from '../../../src/context/index.ts';
import type { AppModel, RoleName } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT } from '../../../src/core/index.ts';
import { roleOf } from '../../../src/roles/index.ts';
import { createSkills } from '../../../src/skills/index.ts';

const skills = createSkills(join(HARNESS_ROOT, 'skills'));
const noExamples = { examples: [] } as unknown as AppModel;

const NEEDED: [skill: string, roles: RoleName[]][] = [
  ['layout', ['kit', 'example', 'screen', 'reviewer', 'editor']],
  // not the test writer: both told it to follow every button to every state, and it wrote 27 to 42 checks a screen (C1)
  ['depth', ['kit', 'example', 'screen', 'shared-fixer', 'editor']],
  ['pictures', ['art-director', 'data', 'kit', 'example', 'screen', 'editor']],
  ['journeys', ['example', 'screen', 'fixer', 'editor', 'reviewer']],
  ['joining', ['backend']],
];

describe.each(NEEDED)('the skill %s', (name, roles) => {
  it.each(roles)('%s is offered it and reads it in its role text', async (role) => {
    expect((await skills.index(role)).map((s) => s.name)).toContain(name);
    const { text } = await skills.load(name);
    const block = await roleBlock({ skills } as unknown as ContextDeps, roleOf(role), noExamples, '', false);
    expect(block).toContain(`# Skill: ${name}\n${clean(text).trimEnd()}`);
  });
});
