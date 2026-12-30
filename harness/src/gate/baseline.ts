/** Plain live's own results: a failure it has too is never charged to a task (design 4.12, decision A1). Kept for one commit. */
import { join } from 'node:path';
import type { TaskRecord, TestRun } from '../contracts/index.ts';
import { copyApp } from './app-copy.ts';
import { screenResult } from './results.ts';
import { buildAndStart, type BatchBuild } from './steps/build-batch.ts';
import type { GateDeps, Judgement } from './types.ts';
import { problemKey } from './types.ts';

export class Baseline {
  private readonly d: GateDeps;
  private commit = '';
  private built: Promise<BatchBuild> | null = null;
  private unitRun: Promise<TestRun> | null = null;
  constructor(d: GateDeps) { this.d = d; }

  private get dir(): string { return join(this.d.paths.trial, 'gate-live', 'app'); }

  /** Builds and starts live as it is recorded, once for each commit. */
  async app(): Promise<BatchBuild> {
    const head = await this.d.workspace.head(this.d.paths.live);
    if (head !== this.commit || !this.built) {
      await this.drop();
      this.commit = head;
      this.unitRun = null;
      this.built = (async () => {
        await copyApp(this.d, this.d.paths.live, this.dir);
        const model = await this.d.models.load(this.dir);
        return buildAndStart(this.d, this.dir, model, 'gate-live', Object.keys(model.screens));
      })();
    }
    return this.built;
  }
  async problemKeys(): Promise<Set<string>> {
    const live = await this.app();
    return new Set(live.kind === 'did-not-run' ? [] : live.problems.map(problemKey));
  }
  async screen(screen: string): Promise<Judgement> {
    const live = await this.app();
    const model = await this.d.models.load(this.dir);
    return screenResult(this.d, { screen, appDir: this.dir, model, commit: this.commit, app: async () => (live.kind === 'ok' ? live.built : null) });
  }
  /** rule and call tests of plain live, once for each commit */
  async units(): Promise<TestRun> {
    await this.app();
    this.unitRun ??= this.d.trials.runUnits({ appDir: this.dir, testsDir: this.dir });
    return this.unitRun;
  }
  /** the same check of the same task on plain live */
  async check(task: TaskRecord): Promise<Set<string>> {
    await this.app();
    const model = await this.d.models.load(this.dir);
    const report = await this.d.checks.check({ appDir: this.dir, task, model, paths: task.files.map((f) => f.path) });
    return new Set(report.steps.flatMap((s) => s.problems).map(problemKey));
  }
  async drop(): Promise<void> {
    const old = await this.built?.catch(() => null);
    this.built = null;
    if (old?.kind === 'ok') await old.built.running.stop();
  }
}
