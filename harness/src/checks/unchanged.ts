/** One pass stands until something the checks read has changed: a worker calls `check` and then `done`, and both asked for all of it. */
import { join } from 'node:path';
import type { AppModel, CheckReport, RequestRecord, TaskRecord } from '../contracts/index.ts';
import { canonicalJson, listFiles, sha256, sha256File } from '../core/index.ts';

interface Read { appDir: string; live: string; model: AppModel; files: string[]; task: TaskRecord; requests: RequestRecord[] }

async function hashes(dir: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const f of await listFiles(dir)) out[f] = await sha256File(join(dir, f));
  return out;
}

/** Everything a worker's check reads: its copy, the published tests, the model, its task and the exceptions it was given. */
async function keyOf(r: Read): Promise<string> {
  const { id, role, screen, screens, lease, files, brief, change } = r.task;
  return sha256(canonicalJson({
    copy: await hashes(r.appDir), tests: await hashes(join(r.live, 'tests')), model: r.model, files: r.files,
    task: JSON.parse(JSON.stringify({ id, role, screen, screens, lease, brief, change, files: files.map((f) => [f.path, f.action]) })), answered: r.requests.filter((q) => q.status === 'answered').map((q) => q.id).sort(),
  }));
}

export class LastPass {
  private readonly passed = new Map<string, { key: string; report: CheckReport }>();

  async or(read: Read, run: () => Promise<CheckReport>): Promise<CheckReport> {
    const key = await keyOf(read);
    const known = this.passed.get(read.appDir);
    if (known?.key === key) return known.report;
    const report = await run();
    if (report.verdict === 'pass') this.passed.set(read.appDir, { key, report });
    else this.passed.delete(read.appDir); // a failure is always looked at again
    return report;
  }
}
