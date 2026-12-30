/** After a restart the fixer and the editor go on in their saved conversation; other roles start a new one (design 4.14). */
import { describe, expect, it, vi } from 'vitest';
import type { RoleName, TaskKind, TaskRecord, ToolDefinition, ToolResult } from '../../../src/contracts/index.ts';
import type { ConductorDeps } from '../../../src/conductor/deps.ts';
import { createModelPort, createPracticeModel, type PracticeRequest } from '../../../src/models/index.ts';
import { createRunner } from '../../../src/runner/index.ts';
import { fakeState, testConfig } from '../models/helpers.ts';
import { live, newDisk, type Life } from './pretend.ts';

const hooks = vi.hoisted(() => ({ change: (_deps: unknown): void => {} }));
vi.mock('../../../src/conductor/index.ts', async (original) => {
  const real = await original<typeof import('../../../src/conductor/index.ts')>();
  return { ...real, createConductor: (deps: ConductorDeps) => { hooks.change(deps); return real.createConductor(deps); } };
});

/** Turns the pretend clock until `ready`; the "process" is left as it is then. */
async function until(l: Life, ready: () => boolean): Promise<void> {
  for (let i = 0; i < 1500 && !ready(); i += 1) {
    for (let k = 0; k < 8; k += 1) await new Promise((r) => setImmediate(r));
    if (!ready()) await l.clock.advance(1000);
  }
}

describe.each([
  { role: 'fixer' as RoleName, kind: 'fix' as TaskKind, resumes: true },
  { role: 'editor' as RoleName, kind: 'change' as TaskKind, resumes: true },
  { role: 'screen' as RoleName, kind: 'screen' as TaskKind, resumes: false },
])('a $role interrupted by a restart', ({ role, kind, resumes }) => {
  it(resumes ? 'goes on in the same conversation, with the system prompt it had' : 'starts a new conversation', async () => {
    const fake = fakeState();
    const asked: PracticeRequest[] = [];
    let life = 1;
    let hung = false;
    hooks.change = (deps) => {
      const d = deps as ConductorDeps;
      const practice = createPracticeModel((r) => {
        if (r.task === 'tsk_it') asked.push(structuredClone(r));
        return { toolCalls: [{ name: r.messages.some((m) => m.role === 'toolResult') ? 'done' : 'read', arguments: {} }] };
      });
      const config = testConfig();
      const state = { ...fake.state, tasks: d.state.tasks };
      const runner = createRunner({ config, state, clock: d.clock, modelPort: createModelPort({ config, state, clock: d.clock, env: {}, practice, random: () => 0.5 }) });
      d.state.transcript = fake.state.transcript;
      d.runner = { run: (spec) => runner.run(spec) };
      const system = life === 1 ? ['APP', 'ROLE'] : ['APP changed', 'ROLE'];
      d.context = { ...d.context, build: async () => ({ system, group: 'GROUP', task: 'TASK', hash: 'h', tokens: 1, pictures: [] }) };
      const tool = (name: string, run: () => Promise<ToolResult>): ToolDefinition => ({ name: name as never, description: name, parameters: { type: 'object', properties: {} }, mode: 'sequential', timeoutMs: 600_000, run });
      d.toolbox = { toolsFor: () => [
        tool('read', () => (life === 1 ? (hung = true, new Promise<ToolResult>(() => {})) : Promise.resolve({ text: 'file' }))),
        tool('done', async () => ({ text: 'pass', ends: 'done' })),
      ] };
    };

    const disk = newDisk();
    Object.assign(disk.build, { phase: '5' });
    disk.tasks.push({
      id: 'tsk_it', build: disk.build.id, kind, role, phase: '5', title: 'Repairing', screen: 'SCR-002', screens: ['SCR-002'], group: 'G1', area: null, status: 'pending', step: 'waiting', attempt: 0,
      priority: 3, place: 0, depends_on: [], lease: ['frontend/screens/SCR-002/'], holds_lease: false, copy: null, files: [], model_ops: [], base_commit: null, seen_revision: 0, waiting_on: null,
      conversations: [], tries: {}, done_failures: 0, restarts: 0, requests: 0, disputes: 0, used: { turns: 0, active_ms: 0, cost_micro_usd: 0 }, degraded: [], retry_of: null, change: null,
      brief: { key: 'it', paths: ['frontend/screens/SCR-002/'] }, outcome: null, created: '2026-12-27T10:00:00.000Z', updated: '',
    } satisfies TaskRecord);
    const task = (d: typeof disk): TaskRecord => d.tasks.find((t) => t.id === 'tsk_it')!;

    const first = live(disk);
    void first.conductor.start().then(() => first.conductor.act({ do: 'resume' }));
    await until(first, () => hung);
    expect([hung, task(disk).status, task(disk).conversations.length]).toEqual([true, 'running', 1]);
    const saved = task(disk).conversations[0]!;

    life = 2; // the process died in the middle of `read`; the new one has a newer app text
    asked.length = 0;
    const after = structuredClone(disk);
    const second = live(after);
    void second.conductor.start().then(() => second.conductor.act({ do: 'resume' }));
    await until(second, () => ['done', 'blocked', 'failed'].includes(task(after).status));

    expect([task(after).status, task(after).restarts, task(after).done_failures]).toEqual(['done', 1, 0]);
    const request = asked[0]!;
    const words = JSON.stringify(request.messages);
    if (resumes) {
      expect(task(after).conversations).toEqual([saved]);
      expect(request.conversation).toBe(saved);
      expect(words).toContain('interrupted by a restart');
      expect(words).not.toContain('APP changed');
    } else {
      expect(task(after).conversations).toHaveLength(2);
      expect(request.conversation).not.toBe(saved);
      expect(words).toContain('APP changed');
    }
  }, 60_000);
});
