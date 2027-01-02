import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HARNESS_ROOT, listFiles } from '../../../src/core/index.ts';
import { allRoles } from '../../../src/roles/index.ts';
import { createSkills, parseSkill } from '../../../src/skills/index.ts';

const skills = createSkills(join(HARNESS_ROOT, 'skills'));

describe('skills', () => {
  it('every skill a role names exists, and the skill names the role too', async () => {
    for (const role of allRoles) {
      for (const name of [...role.skills, ...(role.listed ?? [])]) expect((await skills.load(name)).roles, `${name} for ${role.name}`).toContain(role.name);
    }
  });
  it('no skill is left that no role reads', async () => {
    const read = new Set(allRoles.flatMap((r) => [...r.skills, ...(r.listed ?? [])]));
    for (const { name } of await skills.index()) expect(read, name).toContain(name);
  });
  it('loads by skill:<name> and names the choices when it is unknown', async () => {
    expect((await skills.load('skill:motion')).name).toBe('motion');
    await expect(skills.load('nothing')).rejects.toThrow(/There are: .*motion/);
  });
  it('refuses a folder whose text calls itself something else', () => {
    expect(() => parseSkill('a', '---\nname: b\ndescription: long enough text\nroles: [kit]\nversion: 1\nsource: ours\n---\ntext')).toThrow(/calls itself b/);
  });
});

describe('names in the samples', () => {
  const template = join(HARNESS_ROOT, 'template');
  const sheet = join(template, 'runtime/api-sheet.txt');
  it.skipIf(!existsSync(sheet))('every name imported from the runtime or the server stands in the api sheet', async () => {
    const list = await readFile(sheet, 'utf8');
    for (const { name } of await skills.index()) {
      const { text } = await skills.load(name);
      for (const [, names] of text.matchAll(/import \{([^}]+)\} from '@(?:runtime|server)'/g)) {
        for (const n of names!.split(',').map((x) => x.trim())) expect(list, `${name}: ${n}`).toMatch(new RegExp(`\\b${n}\\b`));
      }
      for (const [, n] of text.matchAll(/\bphone\.(\w+)\.\w+\(/g)) expect(list, `${name}: phone.${n}`).toMatch(new RegExp(`\\b${n}\\s{2,}`));
    }
  });
  it('every component of a sample is exported by the base or belongs to the sample', async () => {
    const files = (await listFiles(join(template, 'frontend/base'))).filter((f) => f.endsWith('.tsx'));
    const source = (await Promise.all(files.map((f) => readFile(join(template, 'frontend/base', f), 'utf8')))).join('\n');
    if (!source.includes('export function Screen')) return console.warn('The base components are not there yet: sample components were not compared.');
    for (const { name } of await skills.index()) {
      const { text } = await skills.load(name);
      for (const [, tag] of text.matchAll(/<([A-Z]\w+)[ >]/g)) {
        if (!text.includes(`function ${tag}`) && !new Set(['TaskRow', 'LeafDrawing', 'FeeLine', 'ToolRow']).has(tag!)) // parts of the samples' own kits
          expect(source, `${name}: <${tag}>`).toMatch(new RegExp(`export (function|const) ${tag}\\b`));
      }
    }
  });
});
