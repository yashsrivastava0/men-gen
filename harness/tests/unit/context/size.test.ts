/** How much each job is given before its first word, held to a limit (design 6.2). `CONTEXT_SIZES=1` prints the table. */
import { existsSync } from 'node:fs';
import { cp, mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { AppModel, HarnessConfig, RoleName, TaskRecord } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT, buildPaths, newId } from '../../../src/core/index.ts';
import { createContext } from '../../../src/context/index.ts';
import { tokensOf } from '../../../src/context/text.ts';
import { roleOf } from '../../../src/roles/index.ts';
import { createSkills } from '../../../src/skills/index.ts';
import { sampleModel, sampleNames } from '../intake/samples.ts';

function task(o: Partial<TaskRecord>): TaskRecord {
  return {
    id: newId('tsk'), build: newId('bld'), kind: 'screen', role: 'screen', phase: '4', title: 'Build a screen', screen: null, screens: [], group: null, area: null,
    status: 'running', step: '', attempt: 1, priority: 0, place: 0, depends_on: [], lease: [], holds_lease: true, copy: null, files: [], model_ops: [], base_commit: null,
    seen_revision: 0, waiting_on: null, conversations: [], tries: {}, done_failures: 0, restarts: 0, requests: 0, disputes: 0, used: { turns: 0, active_ms: 0, cost_micro_usd: 0 },
    degraded: [], retry_of: null, change: null, brief: {}, outcome: null, created: '', updated: '', ...o,
  };
}

/** A written kit the size of a real one (about 170 tokens a part, as measured on a kit a model wrote). */
async function writeKit(appDir: string, model: AppModel): Promise<void> {
  await mkdir(join(appDir, 'frontend/kit'), { recursive: true });
  for (const [name, c] of Object.entries(model.components)) {
    await writeFile(join(appDir, 'frontend/kit', `${name}.tsx`), [
      `export type ${name}State = 'normal' | 'busy' | 'off';`,
      `/** ${c.job} */`, `export interface ${name}Props {`, '  state?: ' + `${name}State;`, '  testID: string;',
      `  /** already formatted, never a raw value */`, '  title: string;', '  detail?: string;', '  onPress?: () => unknown;', '  blocked?: string | null;', '}',
      `export function ${name}({ state, testID, title, detail, onPress, blocked }: ${name}Props) {`, '  return null;', '}', '',
    ].join('\n'));
  }
}

/** Tokens before a job's first word: app, role, group and task, on the biggest sample book. Tool texts (about 7,000) and pictures come on top. */
const LIMIT: Partial<Record<RoleName, number>> = {
  screen: 70_000, 'test-writer': 65_000, reviewer: 65_000, kit: 45_000, calls: 42_000, rules: 42_000, 'art-director': 41_000, data: 36_000,
};

describe('how much each job is given', () => {
  it('stays inside its limit on every sample book', async () => {
    const worst = new Map<RoleName, number>();
    for (const name of sampleNames) {
      const model = await sampleModel(name);
      const paths = buildPaths(await mkdtemp(join(tmpdir(), 'size-')), name);
      for (const file of ['runtime/api-sheet.txt', 'frontend/base/api.txt']) {
        if (existsSync(join(paths.template, file))) await cp(join(paths.template, file), join(paths.live, file));
      }
      const config = { settings: { pictures: { max: 12, max_side_px: 1568 } } } as HarnessConfig;
      const context = createContext({ paths, config, roleOf, skills: createSkills(join(HARNESS_ROOT, 'skills')) });
      const [group, { screens }] = Object.entries(model.groups).sort((a, b) => b[1].screens.length - a[1].screens.length)[0]!;
      const screen = [...screens].sort()[0]!;
      const area = String(Object.values(model.calls)[0]!.area);
      const jobs: [RoleName, Partial<TaskRecord>][] = [
        ['art-director', {}], ['rules', {}], ['calls', { area }], ['data', {}], ['kit', {}],
        // the kit stands written from here on, as it does in a build
        ['screen', { screen, group }], ['test-writer', { group, screens }], ['reviewer', { group, screens }],
      ];
      for (const [role, o] of jobs) {
        if (role === 'screen') await writeKit(paths.live, model);
        const built = await context.build(task({ role, phase: role === 'screen' ? '4' : '2b', ...o }), { appDir: paths.live, model, notes: [] });
        const parts = { app: built.system[0]!, role: built.system[1]!, group: built.group, task: built.task };
        const sizes = Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, tokensOf(v ?? '')]));
        const all = Object.values(sizes).reduce((a, b) => a + b, 0);
        worst.set(role, Math.max(worst.get(role) ?? 0, all));
        if (process.env['CONTEXT_SIZES']) console.log(name.padEnd(14), role.padEnd(13), JSON.stringify(sizes), all);
      }
    }
    const over = [...worst].filter(([role, size]) => size > LIMIT[role]!).map(([role, size]) => `${role}: ${size}, limit ${LIMIT[role]}`);
    expect(over).toEqual([]);
  });
});
