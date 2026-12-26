/** Finds and serves `skills/<name>/skill.md.txt`: our own know-how, one folder each (design 5.7). */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { ROLES } from '../contracts/index.ts';
import type { RoleName } from '../contracts/index.ts';
import { HarnessError } from '../core/index.ts';

const front = z.strictObject({
  name: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  description: z.string().min(10).max(1024),
  roles: z.array(z.enum(ROLES)).min(1), // who may read it
  full_for: z.array(z.enum(ROLES)).default([]), // who gets it in the role text; the others read it on demand
  version: z.number().int(),
  source: z.string(),
});
export type Skill = z.infer<typeof front> & { text: string };

export function parseSkill(folder: string, source: string): Skill {
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source.replaceAll('\r\n', '\n'));
  const head = front.safeParse(match ? parse(match[1]!) : null);
  if (!match || !head.success) throw new HarnessError('bad_skill', `The skill ${folder} has no correct front matter. ${head.error?.message ?? ''}`);
  if (head.data.name !== folder) throw new HarnessError('bad_skill', `The skill in folder ${folder} calls itself ${head.data.name}.`);
  return { ...head.data, text: match[2]!.trim() };
}

export function createSkills(dir: string) {
  let loaded: Promise<Map<string, Skill>> | null = null;
  const all = () => (loaded ??= (async () => {
    const folders = (await readdir(dir, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
    return new Map(await Promise.all(folders.map(async (f) => [f, parseSkill(f, await readFile(join(dir, f, 'skill.md.txt'), 'utf8'))] as const)));
  })());
  async function load(name: string): Promise<Skill> {
    const skills = await all();
    const skill = skills.get(name.replace(/^skill:/, ''));
    if (!skill) throw new HarnessError('not_found', `There is no skill ${name}. There are: ${[...skills.keys()].join(', ')}.`);
    return skill;
  }
  return {
    load,
    async index(role?: RoleName): Promise<{ name: string; description: string }[]> {
      return [...(await all()).values()].filter((s) => !role || s.roles.includes(role)).map(({ name, description }) => ({ name, description }));
    },
    async forRole(role: RoleName, names: string[]): Promise<{ full: Skill[]; listed: Skill[] }> {
      const skills = await Promise.all(names.map(load));
      return { full: skills.filter((s) => s.full_for.includes(role)), listed: skills.filter((s) => !s.full_for.includes(role)) };
    },
  };
}
export type Skills = ReturnType<typeof createSkills>;
