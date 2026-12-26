/** A real build folder in the temp folder, with a small live app and stand-in libraries. */
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import type { BuildPaths, TaskRecord } from '../../../src/contracts/index.ts';
import { buildPaths, systemClock } from '../../../src/core/index.ts';
import { createState } from '../../../src/state/index.ts';
import { createProcesses, createWorkspace } from '../../../src/workspace/index.ts';

export async function put(dir: string, files: Record<string, string>): Promise<void> {
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), text);
  }
}

export function task(id: string, change: Partial<TaskRecord> = {}): TaskRecord {
  const now = new Date().toISOString();
  return {
    id, build: 'bld_1', kind: 'screen', role: 'screen', phase: '4', title: 'A screen', screen: 'SCR-001', screens: [], group: null, area: null,
    status: 'running', step: 'building', attempt: 1, priority: 3, place: 0, depends_on: [], lease: ['frontend/screens/SCR-001/'], holds_lease: true,
    copy: null, files: [], model_ops: [], base_commit: null, seen_revision: 0, waiting_on: null, conversations: [], tries: {}, done_failures: 0,
    restarts: 0, requests: 0, disputes: 0, used: { turns: 0, active_ms: 0, cost_micro_usd: 0 }, degraded: [], retry_of: null, change: null, brief: {},
    outcome: null, created: now, updated: now, ...change,
  };
}

export async function newBuild(): Promise<{ paths: BuildPaths; base: string; remove(): Promise<void> }> {
  const base = await realpath(await mkdtemp(join(tmpdir(), 'mobigen-test-')));
  const paths = buildPaths(join(base, 'builds'), 'app', join(base, 'harness'));
  await put(paths.libraries, { 'left-pad/index.js': 'module.exports = 1' });
  await mkdir(paths.root, { recursive: true });
  return { paths, base, remove: () => rm(base, { recursive: true, force: true }) };
}

export async function newWorkspace() {
  const build = await newBuild();
  const state = await createState(build.paths, systemClock);
  const processes = createProcesses(build.paths);
  const workspace = createWorkspace(build.paths, state, processes);
  await workspace.initLive();
  await put(build.paths.live, {
    'app/[id].tsx': 'route', 'shared/rules/index.ts': 'v1', 'shared/old.ts': 'old',
    'frontend/screens/SCR-001/Screen.tsx': 'placeholder', 'tests/SCR-001/a.spec.ts': 'secret test',
  });
  const first = await workspace.commitAll(build.paths.live, 'First', { 'Task-ID': 'tsk_0' });
  return { ...build, state, processes, workspace, first };
}
