import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TOOLS } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT, contains } from '../../../src/core/index.ts';
import { NEVER_WRITE, allRoles, roleOf } from '../../../src/roles/index.ts';

const on = (o: object) => ({ screen: null, screens: [], area: null, brief: {}, ...o });
const overlap = (a: string[], b: string[]) => a.some((x) => b.some((y) => contains(x, y) || contains(y, x)));

describe('roles', () => {
  it('leases of different screens never overlap, and none reaches a shared part', () => {
    const [a, b] = ['SCR-001', 'SCR-0010'].map((screen) => roleOf('screen').lease(on({ screen })));
    expect(overlap(a!, b!)).toBe(false);
    for (const area of ['look', 'behaviour']) expect(overlap(a!, roleOf('shared-fixer').lease(on({ area })))).toBe(false);
    expect(overlap(roleOf('shared-fixer').lease(on({ area: 'look' })), roleOf('shared-fixer').lease(on({ area: 'behaviour' })))).toBe(false);
  });
  it('a screen worker gets no tests, a test writer no screens, a reviewer no code', () => {
    const task = on({}) as never;
    for (const name of ['screen', 'example'] as const) {
      expect(roleOf(name).copyHasTests).toBe(false);
      expect(roleOf(name).noRead(task)).toContain('tests/');
    }
    expect(roleOf('test-writer').noRead(task)).toContain('frontend/screens/');
    expect(roleOf('reviewer').noRead(task)).toEqual(expect.arrayContaining(['frontend/', 'shared/', 'app/', 'tests/']));
  });
  it('no lease lies inside a path nobody writes', () => {
    for (const role of allRoles) for (const path of role.lease(on({ screen: 'SCR-001', area: 'tasks' }))) {
      expect(NEVER_WRITE.some((n) => n.endsWith('/') && contains(n, path)), `${role.name} ${path}`).toBe(false);
    }
  });
  it('a role text orders only tools the role has', async () => {
    for (const role of allRoles) {
      const text = await readFile(join(HARNESS_ROOT, 'src/context/prompts', `${role.name}.txt`), 'utf8');
      const special = TOOLS.filter((t) => t.includes('_') || t === 'bash');
      for (const tool of special) if (new RegExp(`\\b${tool}\\b`).test(text)) expect(role.tools, `${role.name}: ${tool}`).toContain(tool);
    }
  });
});
