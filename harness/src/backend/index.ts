/** Phase 7, the harness side: tables from the model, migrations, the data move, the proofs and the switch (design 3.9). */
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { AppModel, GateVerdict, Processes, StateStore, TaskRecord } from '../contracts/index.ts';
import { exists, HarnessError, redact } from '../core/index.ts';
import type { DiffOptions } from './diff.ts';
import { ready, sameAnswers, type JoinEvidence, type Proof } from './join.ts';
import { migrate, MIGRATIONS, type MigrateResult } from './migrate.ts';
import { planBackend } from './plan.ts';
import { runTestProof, type ProofResult, type TestProof } from './proofs.ts';
import { restartProof, type RestartOptions } from './restart.ts';

export { callsFromLog, PROOFS, ready, sameAnswers, type JoinEvidence, type Proof, type ReplayCall, type SameAnswers } from './join.ts';
export { diffShapes, type Diff, type DiffOptions } from './diff.ts';
export { shapeOf, EMPTY_SHAPE, type DbShape, type ExtraIndex } from './shape.ts';
export { schemaFile } from './schema-file.ts';
export type { MigrateResult } from './migrate.ts';
export type { ProofResult, TestProof } from './proofs.ts';
export type { RestartOptions } from './restart.ts';

export interface MoveReport {
  ok: boolean;
  counts: Record<string, { before: number; after: number }>;
  different: { thing: string; id: string; field: string; before: unknown; after: unknown }[];
  say: string;
}
export interface BackendDeps { processes: Processes; state: Pick<StateStore, 'build' | 'saveBuild' | 'log'> }
export interface Backend {
  plan(model: AppModel): Partial<TaskRecord>[];
  generateSchema(model: AppModel, appDir: string): Promise<MigrateResult>;
  migrate(model: AppModel, appDir: string, o?: DiffOptions): Promise<MigrateResult>;
  /** the preview must be stopped: one process opens the data folder */
  moveData(o: { appDir: string; storeFile: string; dataDir: string; signal?: AbortSignal }): Promise<MoveReport>;
  sameAnswers: typeof sameAnswers;
  ready: typeof ready;
  /** contract_memory, contract_pg or calls_pg: a vitest run inside the app */
  prove(o: { appDir: string; proof: TestProof; signal?: AbortSignal }): Promise<ProofResult>;
  /** restart_clean or restart_killed, on a data folder of its own */
  restarts(o: RestartOptions): Promise<ProofResult>;
  /** the one switch. To the database: only with every proof and the gate's pass. Back: only after the user's yes */
  switchStore(o: { to: 'pg'; evidence: JoinEvidence; excused?: Proof[]; gate: GateVerdict } | { to: 'memory'; yes: boolean }): Promise<{ ok: boolean; say: string }>;
}
const MOVE_LIMIT_MS = 300_000;

export function createBackend(deps: BackendDeps): Backend {
  return {
    plan: planBackend,
    generateSchema: (model, appDir) => migrate(model, appDir),
    migrate,
    sameAnswers,
    ready,
    prove: (o) => runTestProof(deps.processes, o),
    restarts: (o) => restartProof(deps.processes, o),
    async moveData(o) {
      const nothing = { ok: false, counts: {}, different: [] };
      if (!(await exists(o.storeFile))) return { ...nothing, say: `There is no saved data at ${o.storeFile}.` };
      const cmd = [join(o.appDir, 'node_modules/.bin/tsx'), 'runtime/server/store/pg/move-main.ts', o.storeFile, o.dataDir, join(o.appDir, MIGRATIONS)];
      await mkdir(o.dataDir, { recursive: true }); // inside the box only the folder itself may be written
      const run = await deps.processes.run(cmd, { cwd: o.appDir, timeoutMs: MOVE_LIMIT_MS, sandbox: 'model-code', reads: [dirname(o.storeFile)], writable: [o.dataDir], ...(o.signal ? { signal: o.signal } : {}) });
      const last = run.stdout.trim().split('\n').at(-1) ?? '';
      let report: MoveReport;
      try { report = JSON.parse(last) as MoveReport; } catch {
        report = { ...nothing, say: run.timedOut ? 'Moving the data took too long and was stopped. The old data is untouched.' : `Moving the data broke: ${redact(run.stderr.trim().split('\n').at(-1) ?? 'no reason given')}` };
      }
      if (run.code !== 0) report.ok = false;
      deps.state.log({ kind: 'process', result: report.ok ? 'ok' : 'fail', what: 'move data to the database', say: redact(report.say), ms: run.ms });
      return report;
    },
    async switchStore(o) {
      if (o.to === 'memory') {
        if (!o.yes) return { ok: false, say: 'Going back leaves everything entered since the switch in the database. Is that all right?' };
        await deps.state.saveBuild({ store: 'memory' });
        return { ok: true, say: 'The app runs on the saved file again.' };
      }
      if (!o.gate) throw new HarnessError('harness', 'The switch needs the verdict of the gate.');
      const check = ready({ evidence: o.evidence, gate: o.gate, ...(o.excused ? { excused: o.excused } : {}) });
      if (!check.ready) return { ok: false, say: `The app stays on the saved file. ${check.blocked.join(' ')}` };
      await deps.state.saveBuild({ store: 'pg' });
      return { ok: true, say: 'The app now runs on the database.' };
    },
  };
}
