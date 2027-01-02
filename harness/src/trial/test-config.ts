/** The settings Playwright reads for one run of run-tests.ts. Every worker process reads the file again, and a new one starts after each failure. */
import { dirname } from 'node:path';

const LIMIT_MS = 1_500_000;
const PER_TEST_MS = 5_000; // about 1.5 s on a machine with 4 cores
/** A run of a big app has many tests: a fixed limit would cut it off, and it would be started again for nothing. */
export const limitFor = (tests: number): number => Math.max(LIMIT_MS, tests * PER_TEST_MS);
/** What a screen draws is there at once, so on an empty one this is long enough for anything that will ever show. */
const QUICK_WAIT_MS = 2_500;
/** So many tests that waited in vain, and the rest of the run waits briefly: a screen that is not there is not waited for thirty times. */
const IN_VAIN = 3;

export interface RunConfig { files: string[]; moving: Set<string>; report: string; out: string; only: string[]; retries: number; quick: boolean; endpoint: string; urls: string[];
  /** where the run notes the tests that waited in vain; null: every test waits in full */
  waits: string | null;
  limitMs: number }

export function configText(o: RunConfig): string {
  const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const grep = o.only.length ? `grep: new RegExp(${JSON.stringify(o.only.map((id) => `(?:^|[^\\w.-])${escape(id)}(?![\\w])`).join('|'))}),` : '';
  // one project for each folder, so the runner never walks a folder nobody asked for; journeys with motion on stand apart
  const kind = (f: string) => JSON.stringify([dirname(f), o.moving.has(f)]);
  const projects = [...new Set(o.files.map(kind))].map((key, i) => {
    const [dir, moving] = JSON.parse(key) as [string, boolean];
    const match = o.files.filter((f) => kind(f) === key).map((f) => `new RegExp(${JSON.stringify(`${escape(f)}$`)})`);
    return `{ name: 'part-${i + 1}', testDir: ${JSON.stringify(dir)}, testMatch: [${match.join(', ')}]${moving ? ', metadata: { motion: true }' : ''} }`;
  });
  return `// Written by the harness for one run.
import { readFileSync } from 'node:fs';
// each worker talks to a server of its own: a test loads its own data into it
const url = ${JSON.stringify(o.urls)}[Number(process.env.TEST_PARALLEL_INDEX ?? 0)];
process.env.MDE_URL = url;
let vain = false;
${o.waits ? `try { vain = readFileSync(${JSON.stringify(o.waits)}, 'utf8').length >= ${IN_VAIN}; } catch { /* nobody waited in vain yet */ }` : ''}
const quick = vain || ${o.quick};
export default {
  projects: [${projects.join(', ')}], ${grep}
  outputDir: ${JSON.stringify(o.out)}, reporter: [['json', { outputFile: ${JSON.stringify(o.report)} }]${o.waits ? `, ['./waits.mjs', { file: ${JSON.stringify(o.waits)} }]` : ''}],
  workers: ${o.urls.length}, fullyParallel: ${o.urls.length > 1}, retries: ${o.retries}, timeout: vain ? 20000 : 45000, globalTimeout: ${o.limitMs - 60_000}, expect: { timeout: quick ? ${QUICK_WAIT_MS} : 5000 },
  use: { actionTimeout: quick ? ${QUICK_WAIT_MS} : 10_000, baseURL: url, connectOptions: { wsEndpoint: ${JSON.stringify(o.endpoint)} }, trace: 'off', video: 'off', screenshot: 'off' },
};
`;
}

/** waits.mjs beside the settings: one letter for each test that failed because something did not come in time. */
export const WAITS = `import { appendFileSync } from 'node:fs';
export default class {
  constructor(o) { this.file = o.file; }
  printsToStdio() { return false; }
  onTestEnd(_test, result) { if (result.errors.some((e) => /time(d )?out/i.test(e.message ?? ''))) appendFileSync(this.file, 'x'); }
}
`;
