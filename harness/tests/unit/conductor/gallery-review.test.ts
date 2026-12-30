/** The kit's gallery is reviewed before the screens are built on it (design 1.3, 5.2: "`done`, then gallery review"). */
import { describe, expect, it, vi } from 'vitest';
import type { Finding, TaskRecord } from '../../../src/contracts/index.ts';
import { practiceAnswers } from '../../../src/compose/practice/index.ts';
import type { ConductorDeps } from '../../../src/conductor/deps.ts';
import { bench } from '../tools/bench.ts';
import { live, newDisk, play, pretendModel } from './pretend.ts';

const hooks = vi.hoisted(() => ({ change: (_deps: unknown): void => {} }));
vi.mock('../../../src/conductor/index.ts', async (original) => {
  const real = await original<typeof import('../../../src/conductor/index.ts')>();
  return { ...real, createConductor: (deps: ConductorDeps) => { hooks.change(deps); return real.createConductor(deps); } };
});

const finding = (id: string, weight: Finding['weight']): Finding => ({ id, screen: '__kit', where: 'MainButton', question: '1', weight, note: 'Two kinds of main button.', shot: null, status: 'open' });
const base = (key: unknown): string => String(key).split('~')[0]!;

describe('the gallery review', () => {
  it('comes after the kit and before the screens; what hurts is repaired in the kit, taste is not', async () => {
    hooks.change = () => {};
    const disk = newDisk();
    const l = live(disk, { worker: (_spec, key) => { if (key === 'review:kit') disk.findings.push(finding('fnd_1', 'hurts'), finding('fnd_2', 'taste')); return null; } });
    await play(l);
    const keys = l.starts.map((s) => base(s.key));
    const at = (k: string) => keys.indexOf(k);
    expect(at('kit')).toBeLessThan(at('review:kit'));
    const fix = disk.tasks.find((t) => base(t.brief.key).startsWith('review-fix:kit'))!;
    expect([fix?.kind, fix?.role, fix?.phase, fix?.lease, fix?.brief.findings]).toEqual(['fix', 'fixer', '2b', ['frontend/kit/'], ['fnd_1']]);
    expect(at('review:kit')).toBeLessThan(keys.indexOf(base(fix.brief.key)));
    expect(keys.indexOf(base(fix.brief.key))).toBeLessThan(at('screen:SCR-001'));
    expect(disk.findings.map((f) => f.status)).toEqual(['fixed', 'open']);
    const review = disk.tasks.find((t) => t.brief.key === 'review:kit')!;
    expect(String(review.brief.gallery)).toContain('__kit');
    expect((review.brief.questions as unknown[]).length).toBeGreaterThan(3);
    expect(disk.build.status).toBe('finished');
  }, 60_000);

  it('a new look has the gallery looked at again, before the new card', async () => {
    hooks.change = () => {};
    const disk = newDisk();
    const l = live(disk, { settings: (s) => { s.preview.wait_for_examples = true; } });
    const card = () => disk.questions.find((q) => q.answer === null && q.id.startsWith('examples'));
    const until = async (ready: () => boolean): Promise<void> => {
      for (let i = 0; i < 3000 && !ready(); i += 1) {
        for (let k = 0; k < 4; k += 1) await new Promise((r) => setImmediate(r));
        if (i % 50 === 49) await new Promise((r) => setTimeout(r, 5));
        if (!ready()) await l.clock.advance(1000);
      }
    };
    void l.conductor.start();
    await until(() => card() !== undefined);
    const before = l.starts.length;
    void l.conductor.act({ do: 'answer', question: card()!.id, text: 'Change the colours' });
    await until(() => card()?.id === 'examples:2');
    expect(l.starts.slice(before).map((s) => s.key).filter((k) => ['art', 'kit', 'review:kit'].includes(base(k)))).toEqual(['art~2', 'kit~2', 'review:kit~2']);
  }, 60_000);

  it('the practice reviewer answers every question, so a practice build gets past it', async () => {
    const asked = { gallery: 'the gallery', questions: [{ id: '1', text: 'a' }, { id: '2', text: 'b' }] };
    const b = await bench({ role: { name: 'reviewer', tools: ['done'] }, task: { role: 'reviewer', kind: 'review', screen: null, brief: asked } });
    const made = practiceAnswers(pretendModel(), b.now() as TaskRecord);
    const result = await b.run('done', { ...made.done });
    expect(result).toMatchObject({ ends: 'done' });
  });
});
