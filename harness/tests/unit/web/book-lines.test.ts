import { cp, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createAppModelStore } from '../../../src/app-model/index.ts';
import { createChecks, type ChecksDeps } from '../../../src/checks/index.ts';
import type { HarnessConfig, VerificationRecord } from '../../../src/contracts/index.ts';
import { buildPaths, HARNESS_ROOT } from '../../../src/core/index.ts';
import { checklistRows, createWeb, honestReport, reportText } from '../../../src/web/index.ts';
import { demoBuild } from '../../../scripts/demo-build.ts';

const config = { live: false, settings: { tests: { min_pass_share: 0.5 } } } as unknown as HarnessConfig;
const dirs: string[] = [];
afterEach(async () => { for (const d of dirs.splice(0)) await rm(d, { recursive: true, force: true }); });

/** A pretend build whose live folder holds the reference model, checked by the real `checks.checklist()`. */
async function build(records: VerificationRecord[]) {
  const dir = await mkdtemp(join(tmpdir(), 'lines-'));
  dirs.push(dir);
  const demo = await demoBuild(dir, { config });
  await mkdir(join(demo.paths.live, 'shared'), { recursive: true });
  await cp(join(import.meta.dirname, '../../fixtures/reference-app/model'), join(demo.paths.live, 'shared/model'), { recursive: true });
  const checks = createChecks({ paths: buildPaths(dir, 'demo'), config } as unknown as ChecksDeps);
  const state = { ...demo.state, verifications: () => records };
  return { ...demo, state, checks, models: createAppModelStore() };
}
const record = (item: string, verdict: VerificationRecord['verdict'], more: Partial<VerificationRecord> = {}): VerificationRecord =>
  ({ item, check: `check-${item}`, screen: 'SCR-001', verdict, unsteady: false, fingerprint: 'now', commit: 'c', at: '2', ...more });

describe('the lines of the book in the report (design 7.11, 7.22)', () => {
  it('counts proven, failed and not run, names the lines, and never counts a line with no result as passed', async () => {
    const b = await build([
      record('T-001', 'pass'),
      record('T-002', 'fail'),
      record('T-003', 'did-not-run'),
      record('T-004', 'pass', { fingerprint: 'before', at: '1', screen: 'SCR-002' }), record('other', 'pass', { screen: 'SCR-002' }), // the screen changed since
      record('T-005', 'pass'), record('T-005', 'fail', { check: 'second-check' }), // one of two checks fails
    ]);
    const found = await checklistRows(b);
    const report = honestReport({ ...b, ...found });
    const lines = found.rows!.filter((r) => r.kind === 'test line' || r.kind === 'journey line');
    expect(report.book).toMatchObject({ listed: true, total: lines.length, proven: 1, failed: 2, old: 1, unsteady: 0, not_run: lines.length - 4 });
    const state = (item: string) => report.book.lines.find((l) => l.item === item)!.state;
    expect([state('T-001'), state('T-002'), state('T-003'), state('T-004'), state('T-005'), state('T-006'), state('FLW-001.d1')]).toEqual(['proven', 'failed', 'not_run', 'old', 'failed', 'not_run', 'not_run']);
    expect(report.book.other.total).toBeGreaterThan(0);
    expect(report.book.other.proven).toBe(0);
    expect(report.minimum.reached).toBe(false); // 1 of many lines, although the records alone would be 3 of 6
    const text = reportText(report);
    expect(text).toContain(`Book lines   proven 1   failed 2   not run ${lines.length - 4}   old 1   (of ${lines.length} lines the book writes)`);
    expect(text).toMatch(/^Proven +T-001$/m);
    expect(text).toMatch(/^Failed +T-002: /m);
    expect(text).toMatch(/^Not run +FLW-001\.d1, T-003, T-006/m);
  });

  it('leaves out a line a later wish replaced, and says "not counted" when the list cannot be made', async () => {
    const b = await build([record('T-001', 'pass')]);
    const load = async (dir: string) => {
      const model = await b.models.load(dir);
      model.screens['SCR-001']!.tests['T-002']!.replaced_by = 'chg_1';
      return model;
    };
    const found = await checklistRows({ ...b, models: { load } });
    expect(found.rows!.some((r) => r.item === 'T-002')).toBe(false);
    expect(found.rows!.some((r) => r.item === 'T-001')).toBe(true);

    for (const missing of [await checklistRows({ paths: b.paths }), await checklistRows({ ...b, paths: buildPaths(dirs[0]!, 'none') })]) {
      expect(missing.rows).toBeNull();
      const report = honestReport({ ...b, ...missing });
      expect(report.book).toMatchObject({ listed: false, proven: 0, total: 0 });
      expect(reportText(report)).toContain('Book lines   not counted: ');
    }
  });

  it('the page gets the same numbers', async () => {
    const b = await build([record('T-001', 'pass')]);
    const web = await createWeb({ ...b, port: 0 });
    try {
      const report = await (await fetch(`${web.url}/api/report`)).json() as { book: { listed: boolean; proven: number; total: number; not_run: number } };
      expect(report.book).toMatchObject({ listed: true, proven: 1 });
      expect(report.book.not_run).toBe(report.book.total - 1);
    } finally {
      await web.stop();
    }
  });
});
