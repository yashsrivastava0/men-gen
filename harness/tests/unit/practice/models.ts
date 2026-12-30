/** The app models the practice answers are proven on: the reference app, and the two sample books when they were converted. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { AppModel, ScreenModel, TaskRecord } from '../../../src/contracts/index.ts';
import { loadModel } from '../../../src/compose/practice/load-model.ts';

const REFERENCE = join(import.meta.dirname, '../../fixtures/reference-app');

export async function models(): Promise<[string, AppModel][]> {
  const found: [string, AppModel][] = [];
  if (existsSync(join(REFERENCE, 'model/app.json'))) found.push(['reference app', reference()]);
  const more = process.env['PRACTICE_MODELS'];
  if (more && existsSync(more)) for (const name of readdirSync(more).filter((n) => n.endsWith('.json')).sort()) found.push([name, JSON.parse(readFileSync(join(more, name), 'utf8')) as AppModel]);
  return found;
}

function reference(): AppModel {
  const dir = join(REFERENCE, 'model');
  const app = JSON.parse(readFileSync(join(dir, 'app.json'), 'utf8')) as AppModel;
  const screens = readdirSync(join(dir, 'screens')).sort().map((n) => JSON.parse(readFileSync(join(dir, 'screens', n), 'utf8')) as ScreenModel);
  return { ...app, screens: Object.fromEntries(screens.map((s) => [s.id, s])) };
}

export function task(part: Partial<TaskRecord> & Pick<TaskRecord, 'role' | 'kind'>): TaskRecord {
  return {
    id: 'tsk_1', build: 'bld_1', phase: '4', title: 'a practice task', screen: null, screens: [], group: null, area: null, status: 'running', step: '', attempt: 1,
    priority: 0, place: 0, depends_on: [], lease: [], holds_lease: true, copy: null, files: [], model_ops: [], base_commit: null, seen_revision: 0, waiting_on: null,
    conversations: [], tries: {}, done_failures: 0, restarts: 0, requests: 0, disputes: 0, used: { turns: 0, active_ms: 0, cost_micro_usd: 0 }, degraded: [], retry_of: null,
    change: null, brief: {}, outcome: null, created: '', updated: '', ...part,
  };
}

/** One task of every kind a build makes for this model. */
export function tasksOf(model: AppModel): TaskRecord[] {
  const screens = Object.keys(model.screens).sort();
  const areas = [...new Set(Object.values(model.calls).map((c) => c.area))].sort();
  return [
    task({ role: 'art-director', kind: 'art-direction' }), task({ role: 'rules', kind: 'rules' }), task({ role: 'data', kind: 'data' }), task({ role: 'kit', kind: 'kit' }),
    task({ role: 'example', kind: 'example', screens: screens.slice(0, 2) }), task({ role: 'reviewer', kind: 'review', screens }),
    ...areas.flatMap((area) => [task({ role: 'calls', kind: 'calls', area }), task({ role: 'backend', kind: 'backend', area }), task({ role: 'test-writer', kind: 'tests', area: `calls/${area}` })]),
    task({ role: 'test-writer', kind: 'tests', area: 'rules' }), task({ role: 'test-writer', kind: 'journey-tests', area: 'journeys' }),
    ...screens.flatMap((screen) => [task({ role: 'screen', kind: 'screen', screen }), task({ role: 'test-writer', kind: 'tests', screen }), task({ role: 'fixer', kind: 'fix', screen })]),
    task({ role: 'shared-fixer', kind: 'shared-fix', area: 'look', brief: { wants: Object.keys(model.components)[0] } }),
    task({ role: 'shared-fixer', kind: 'shared-fix', area: 'behaviour', brief: { wants: Object.keys(model.calls)[0] } }),
    task({ role: 'editor', kind: 'change', brief: { wish: 'make it nicer' } }),
  ];
}
export { loadModel };
