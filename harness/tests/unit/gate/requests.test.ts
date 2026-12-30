/** A shared fixer's requests: one commit for each, and only the failing one is left out (design 4.11 step 4, decision A13). */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { answersFrom } from '../../../src/changes/requests/settle.ts';
import type { TaskRecord } from '../../../src/contracts/index.ts';
import { exists } from '../../../src/core/index.ts';
import { git, world, type World } from './world.ts';

vi.setConfig({ testTimeout: 90_000 }); // real git

let w: World;
beforeEach(async () => { w = await world(); });
afterEach(async () => { await w.clean(); });

const wanted = (kind: string, name: string, request: string) => ({ key: `${kind}:${name.toLowerCase()}`, kind, name, area: 'look', what: name, why: 'x', book_ref: null, detail: { name }, requests: [request], screens: [] });
const two = [wanted('component', 'Stepper', 'req_a'), wanted('component', 'Dial', 'req_b')];
const fixer = (files: Record<string, string>, asked = two, more: Partial<TaskRecord> = {}): Promise<TaskRecord> => w.task(null, files, {
  role: 'shared-fixer', area: 'look', title: 'Shared look', lease: ['frontend/kit/', 'frontend/theme/', 'shared/calls/'], brief: { wanted: asked, requests: asked.flatMap((a) => a.requests) },
  outcome: { kind: 'done', say: 'Both made.', commit: null, notes: { summary: 'Both made.', decisions: asked.map((a) => `${a.key}: use ${a.name}`), assumptions: [], exceptions: [], states: {}, questions: [] } },
  ...more,
});
const answers = (t: TaskRecord) => answersFrom(t.brief.wanted as never, t.outcome!.notes).map((a) => [a.key, a.ok]);
const trailers = async () => (await git(w.paths.live, 'log', '--reverse', '--format=%(trailers:key=Request,valueonly,separator=%x2C)')).split('\n').filter(Boolean);
const there = (path: string) => exists(`${w.paths.live}/${path}`);

describe('a shared fixer with two requests', () => {
  test('publishes them once, each in a commit of its own', async () => {
    const t = await fixer({ 'frontend/kit/Stepper.tsx': 'good', 'frontend/kit/Dial.tsx': 'good' });
    expect((await w.gate.submit(t.id)).verdict).toBe('pass');
    expect(await trailers()).toEqual(['req_a', 'req_b']);
    expect(w.calls.moves).toBe(1);
  });
  test('leaves out the one whose file fails and publishes the other', async () => {
    const t = await fixer({ 'frontend/kit/Stepper.tsx': 'good', 'frontend/kit/Dial.tsx': 'TYPEBAD' });
    const verdict = await w.gate.submit(t.id);
    expect([verdict.verdict, t.status, t.done_failures]).toEqual(['pass', 'done', 0]);
    expect([await there('frontend/kit/Stepper.tsx'), await there('frontend/kit/Dial.tsx')]).toEqual([true, false]);
    expect(answers(t)).toEqual([['component:stepper', true], ['component:dial', false]]); // what the two askers are told
    expect(verdict.text).toContain('component:dial: not done');
    expect(await trailers()).not.toContain('req_b');
  });
  test('finds the one that stops the build by its name', async () => {
    const t = await fixer({ 'frontend/kit/Stepper.tsx': 'good', 'frontend/kit/Dial.tsx': 'NOBUILD' });
    expect((await w.gate.submit(t.id)).verdict).toBe('pass');
    expect([await there('frontend/kit/Stepper.tsx'), await there('frontend/kit/Dial.tsx')]).toEqual([true, false]);
    expect(answers(t)).toEqual([['component:stepper', true], ['component:dial', false]]);
  });
  test('takes the failing call’s signature out with its file', async () => {
    const asked = [wanted('component', 'Stepper', 'req_a'), wanted('call', 'borrowTool', 'req_b')];
    const t = await fixer({ 'frontend/kit/Stepper.tsx': 'good', 'shared/calls/tools/borrowTool.tsx': 'TYPEBAD' }, asked, { model_ops: [{ op: 'call.add', name: 'borrowTool', why: 'x' }] });
    expect((await w.gate.submit(t.id)).verdict).toBe('pass');
    expect([t.model_ops, t.files.map((f) => f.path)]).toEqual([[], ['frontend/kit/Stepper.tsx']]);
  });
  test('hands the fixer its whole work back when the rest fails too', async () => {
    const asked = [wanted('component', 'Stepper', 'req_a'), wanted('call', 'borrowTool', 'req_b')];
    const t = await fixer({ 'frontend/kit/Stepper.tsx': 'NOBUILD', 'shared/calls/tools/borrowTool.tsx': 'TYPEBAD' }, asked, { model_ops: [{ op: 'call.add', name: 'borrowTool', why: 'x' }] });
    expect([(await w.gate.submit(t.id)).verdict, t.done_failures, w.calls.moves]).toEqual(['fail', 1, 0]);
    expect([t.files.length, t.model_ops.length, t.brief.dropped]).toEqual([2, 1, undefined]);
    expect(answers(t).map(([, ok]) => ok)).toEqual([true, true]); // nothing is refused yet: it has another try
  });
  test('is charged as a whole when the failure is in a file both share', async () => {
    const t = await fixer({ 'frontend/kit/Stepper.tsx': 'good', 'frontend/kit/Dial.tsx': 'good', 'frontend/theme/tokens.tsx': 'TYPEBAD' });
    const verdict = await w.gate.submit(t.id);
    expect([verdict.verdict, t.done_failures, w.calls.moves]).toEqual(['fail', 1, 0]);
  });
  test('is charged as a whole when both fail', async () => {
    const t = await fixer({ 'frontend/kit/Stepper.tsx': 'TYPEBAD', 'frontend/kit/Dial.tsx': 'TYPEBAD' });
    expect([(await w.gate.submit(t.id)).verdict, t.done_failures, w.calls.moves]).toEqual(['fail', 1, 0]);
  });
});
