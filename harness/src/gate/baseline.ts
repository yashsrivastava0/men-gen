/** Plain live's own results: a failure it has too is never charged to a task (design 4.12, decision A1). Kept for one commit. */
import { join } from 'node:path';
import type { TaskRecord, TestRun } from '../contracts/index.ts';
import { exists } from '../core/index.ts';
import { copyApp } from './app-copy.ts';
import { screenResult } from './results.ts';
import { buildAndStart, type BatchBuild } from './steps/build-batch.ts';
import type { GateDeps, Judgement } from './types.ts';
import { problemKey } from './types.ts';

export class Baseline {
  private readonly d: GateDeps;
  private commit = '';
  private copied: Promise<void> | null = null;
  private built: Promise<BatchBuild> | null = null;
  private unitRun: Promise<TestRun> | null = null;
  constructor(d: GateDeps) { this.d = d; }

  private get dir(): string { return join(this.d.paths.trial, 'gate-live', 'app'); }

  /** A copy of live as it is recorded: rule, call and file checks need no more than this. */
  private async copy(): Promise<void> {
    const head = await this.d.workspace.head(this.d.paths.live);
    if (head !== this.commit || !this.copied) {
      const dropped = this.drop(); // lets go of the old one at once, so a second caller finds the new copy
      this.commit = head;
      this.copied = dropped.then(() => copyApp(this.d, this.d.paths.live, this.dir));
    }
    return this.copied;
  }
  /** The copy built and started, for what needs the app running: a whole check, a web build and every screen opened. */
  async app(): Promise<BatchBuild> {
    await this.copy();
    this.built ??= (async () => {
      const model = await this.d.models.load(this.dir);
      return buildAndStart(this.d, this.dir, model, 'gate-live', Object.keys(model.screens));
    })();
    return this.built;
  }
  async problemKeys(): Promise<Set<string>> {
    const live = await this.app();
    return new Set(live.kind === 'did-not-run' ? [] : live.problems.map(problemKey));
  }
  async screen(screen: string): Promise<Judgement> {
    await this.copy();
    const model = await this.d.models.load(this.dir);
    // built only if the screen's result on this copy is not known yet
    const app = async () => { const live = await this.app(); return live.kind === 'ok' ? live.built : null; };
    return screenResult(this.d, { screen, appDir: this.dir, model, commit: this.commit, app });
  }
  /** rule and call tests of plain live, once for each commit */
  async units(): Promise<TestRun> {
    await this.copy();
    this.unitRun ??= this.d.trials.runUnits({ appDir: this.dir, testsDir: this.dir });
    return this.unitRun;
  }
  /** the same check of the same task on plain live */
  async check(task: TaskRecord): Promise<Set<string>> {
    await this.copy();
    const model = await this.d.models.load(this.dir);
    const paths: string[] = [];
    for (const f of task.files) if (await exists(join(this.dir, f.path))) paths.push(f.path);
    if (!paths.length) return new Set(); // all new: plain live has nothing of it, so nothing of it can be wrong there
    const report = await this.d.checks.check({ appDir: this.dir, task, model, paths });
    return new Set(report.steps.flatMap((s) => s.problems).map(problemKey));
  }
  async drop(): Promise<void> {
    const built = this.built;
    this.built = null;
    this.copied = null;
    this.unitRun = null;
    const old = await built?.catch(() => null);
    if (old?.kind === 'ok') await old.built.running.stop();
  }
}
