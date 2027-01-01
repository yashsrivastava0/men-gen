/** What a worker is told about what is wrong: the text of faults and findings, not their IDs (design 6.3, 7.17), and the third try (design 4.13). */
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import type { FaultRecord, Finding, HarnessConfig, TaskRecord } from '../../../src/contracts/index.ts';
import { HARNESS_ROOT, buildPaths, newId, writeAtomic } from '../../../src/core/index.ts';
import { createContext } from '../../../src/context/index.ts';
import { roleOf } from '../../../src/roles/index.ts';
import { createSkills } from '../../../src/skills/index.ts';
import { sampleModel } from '../intake/samples.ts';

async function setUp() {
  const model = await sampleModel('box-by-box');
  const paths = buildPaths(await mkdtemp(join(tmpdir(), 'fault-text-')), 'app');
  const config = { settings: { pictures: { max: 12, max_side_px: 1568 } } } as HarnessConfig;
  const context = createContext({ paths, config, roleOf, skills: createSkills(join(HARNESS_ROOT, 'skills')) });
  const screen = Object.keys(model.screens).sort()[0]!;
  const task = (o: Partial<TaskRecord>): TaskRecord => ({
    id: newId('tsk'), build: newId('bld'), kind: 'fix', role: 'fixer', phase: '5', title: 'Repairing', screen, screens: [screen], group: model.screens[screen]!.group, area: null,
    status: 'running', step: '', attempt: 1, priority: 0, place: 0, depends_on: [], lease: [`frontend/screens/${screen}/`], holds_lease: true, copy: null, files: [], model_ops: [], base_commit: null,
    seen_revision: 0, waiting_on: null, conversations: [], tries: {}, done_failures: 0, restarts: 0, requests: 0, disputes: 0, used: { turns: 0, active_ms: 0, cost_micro_usd: 0 },
    degraded: [], retry_of: null, change: null, brief: {}, outcome: null, created: '', updated: '', ...o,
  });
  const fault = (id: string, o: Partial<FaultRecord> = {}): FaultRecord => ({
    id, key: id, group: id, screen, check: 'T-113', file: `frontend/screens/${screen}/Screen.tsx`, symbol: 'onBook', code: 'assert.values',
    message: `pressing Book saves nothing (${id})`, expected: `booked true (${id})`, got: `booked false (${id})`, book_lines: [`${screen}.t6`],
    sorted_as: 'app', status: 'open', attempts: 1, first_seen: '', last_seen: '', ...o,
  });
  return { model, paths, context, screen, task, fault, o: { appDir: paths.live, model, notes: [] } };
}

describe('a repair worker reads what is wrong, not only its ID', () => {
  it('a fix task holds the text of its faults and findings', async () => {
    const { context, screen, task, fault, o } = await setUp();
    const finding: Finding = { id: 'fnd_1', screen, where: 'the top of the list', question: 'Is the main action clear?', weight: 'hurts', note: 'Two strong buttons fight for the eye.', shot: null, status: 'open' };
    const c = await context.build(task({ brief: { faults: ['flt_1'], findings: ['fnd_1'] } }), { ...o, faults: [fault('flt_1'), fault('flt_other')], findings: [finding] });
    for (const words of ['pressing Book saves nothing (flt_1)', 'booked true (flt_1)', 'booked false (flt_1)', `${screen}.t6`, 'T-113', 'onBook',
      'Two strong buttons fight for the eye.', 'Is the main action clear?', 'the top of the list', 'hurts']) expect(c.task).toContain(words);
    expect(c.task).not.toContain('flt_other');
  });

  it('a new try of any role holds the open faults it has spent tries on', async () => {
    const { context, task, fault, o } = await setUp();
    const c = await context.build(task({ kind: 'screen', role: 'screen', tries: { flt_2: 1, flt_3: 1 } }), { ...o, faults: [fault('flt_2'), fault('flt_3', { status: 'fixed' })] });
    expect(c.task).toContain('pressing Book saves nothing (flt_2)');
    expect(c.task).not.toContain('pressing Book saves nothing (flt_3)');
  });

  it('holds what the fault report adds: log lines, the earlier tries and the picture of the failing screen', async () => {
    const { context, paths, screen, task, fault, o } = await setUp();
    await writeAtomic(join(paths.logs, 'faults', 'flt_1.md'), `flt_1  group: x\nwhere:    Screen.tsx\nlog:      (last 1 lines)   picture: shots/${screen}/flt_1.png\n  TypeError: tools is undefined\nlast change: write Screen.tsx\ntry 1: reloaded on focus\nsorted as: not yet\n`);
    await writeAtomic(join(paths.shots, screen, 'flt_1.png'), await sharp({ create: { width: 20, height: 20, channels: 3, background: '#ff0000' } }).png().toBuffer());
    const c = await context.build(task({ brief: { faults: ['flt_1'] } }), { ...o, faults: [fault('flt_1')] });
    for (const words of ['TypeError: tools is undefined', 'try 1: reloaded on focus', 'last change: write Screen.tsx']) expect(c.task).toContain(words);
    expect(c.taskPictures).toHaveLength(1);
    expect((await context.build(task({ brief: {} }), o)).taskPictures).toBeUndefined();
  });

  it('holds the handover once', async () => {
    const { context, task, o } = await setUp();
    const handover = 'HANDOVER  a text the conductor wrote';
    const c = await context.build(task({ brief: { handover } }), { ...o, handover });
    expect(c.task.split(handover)).toHaveLength(2);
  });

  it('says a fault that joined a running repair in the same words as the task message', async () => {
    const { context, paths, task, fault, o } = await setUp();
    await writeAtomic(join(paths.logs, 'faults', 'flt_9.md'), 'flt_9  group: x\nlog:      (last 1 lines)\n  TypeError: tools is undefined\nsorted as: not yet\n');
    const note = await context.faultNote(task({ brief: { faults: ['flt_1'] } }), [fault('flt_9')], o);
    for (const words of ['Message from the build system.', 'pressing Book saves nothing (flt_9)', 'booked false (flt_9)', 'TypeError: tools is undefined']) expect(note).toContain(words);
  });

  it('the third try carries its own page, whatever the role', async () => {
    const { context, task, o } = await setUp();
    const t = task({ kind: 'screen', role: 'screen' });
    expect((await context.build(t, o)).system[1]).not.toContain('This is the third and last try');
    const third = await context.build({ ...t, brief: { try3: true } }, o);
    expect(third.system[1]).toContain('This is the third and last try');
    expect(third.task).not.toContain('try3');
  });
});
