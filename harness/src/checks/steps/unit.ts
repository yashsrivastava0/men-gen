/** Step 7, unit tests in reach: rules, calls and kit parts. A test whose subject is not built yet is waiting: neither pass nor fail. */
import { copyFile, mkdir, readFile, rm } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import type { Problem, Processes } from '../../contracts/index.ts';
import { exists, inBoxFolder, listFiles, messageOf, noCallIn, readBoxFile, sha256, sha256File } from '../../core/index.ts';
import { kindOf, problem } from '../deps.ts';

/** Tests that passed, by what they ran against (design 7.15 does the same for screens). Component tests take 20 s a run, the first one 60. */
const passed = new Map<string, { problems: Problem[]; waiting: number; ran: number }>();

/** For one tool. 150 s was too short on a busy Mac (measured 2026-12-27, load 28). */
const LIMIT_MS = 300_000;

interface JestAnswer { testResults: { name: string; message?: string; status?: string; assertionResults: { status: string; fullName: string; failureMessages?: string[] }[] }[] }

const KIT_TEST = 'tests/generated/kit/kit.unit.test.tsx';
const partOf = (file: string): string => file.split('/')[2]!.replace(/\.[jt]sx?$/, '');

export function testFoldersFor(files: string[]): string[] {
  const out = new Set<string>();
  for (const f of files) {
    const kind = kindOf(f);
    if (kind === 'rule') ['tests/rules/', 'tests/generated/rules/'].forEach((d) => out.add(d));
    if (kind === 'call') { out.add(`tests/calls/${f.split('/')[2]}/`); out.add(`tests/generated/calls/${f.split('/')[2]}/`); }
    if (kind === 'kit') { out.add(KIT_TEST); out.add(`tests/generated/kit/${partOf(f)}.`); } // the second: an app made before one file tested all parts
  }
  return [...out].sort();
}

/** Calls whose handler is still the empty start, by area: what their tests ask for is not built yet (design 7.3). */
async function unwrittenCalls(appDir: string, isStub: (source: string) => boolean): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const f of await listFiles(join(appDir, 'shared/calls'))) {
    if (f.endsWith('.ts') && isStub(await readFile(join(appDir, 'shared/calls', f), 'utf8'))) out.set(f.split('/').at(-1)!.replace(/\.ts$/, ''), f.split('/')[0]!);
  }
  return out;
}
/**
 * Is a failed test of a call waiting? When its own area has an unwritten handler, and when its file also uses a call of
 * another area that has one: it signs in or books through that call, and who writes this area may not write that one.
 */
async function waitsFor(appDir: string, path: string, unwritten: ReadonlyMap<string, string>): Promise<boolean> {
  const area = callArea(path);
  if (!area || !unwritten.size) return false;
  if ([...unwritten.values()].includes(area)) return true;
  const source = await readFile(join(appDir, path), 'utf8').catch(() => '');
  return [...unwritten.keys()].some((name) => new RegExp(`['"]${name}['"]`).test(source));
}
const callArea = (test: string): string => /^tests\/(?:generated\/)?calls\/([^/]+)\//.exec(test)?.[1] ?? '';

/**
 * Who builds or judges a screen gets no tests in its copy (rule B8), so a fix of a kit part, a rule or a call could
 * never pass. The tests in reach are borrowed from live for the run and removed again; no screen test is ever in reach.
 */
async function borrowTests(appDir: string, live: string, reach: string[]): Promise<boolean> {
  if (live === appDir || await exists(join(appDir, 'tests'))) return false;
  // the files straight under tests/generated/ are what the test tools are set up with (jest.config.js names them)
  const support = (f: string): boolean => /^tests\/generated\/[^/]+$/.test(f);
  const all = (await listFiles(join(live, 'tests'))).map((f) => `tests/${f}`);
  const wanted = all.filter((f) => reach.some((d) => f.startsWith(d)));
  if (!wanted.length) return false;
  wanted.push(...all.filter(support));
  for (const f of wanted) {
    await mkdir(dirname(join(appDir, f)), { recursive: true });
    await copyFile(join(live, f), join(appDir, f));
  }
  return true;
}

type UnitInput = { appDir: string; live: string; files: string[]; writesTests: boolean; isStub(source: string): boolean; processes: Processes; signal?: AbortSignal };
type UnitResult = { problems: Problem[]; waiting: number; ran: number } | { why: string };

export async function unitTests(o: UnitInput): Promise<UnitResult> {
  const reach = testFoldersFor(o.files);
  if (!reach.length) return { problems: [], waiting: 0, ran: 0 };
  const borrowed = !o.writesTests && await borrowTests(o.appDir, o.live, reach);
  try {
    return await runReach(o, reach);
  } finally {
    if (borrowed) await rm(join(o.appDir, 'tests'), { recursive: true, force: true });
  }
}

async function runReach(o: UnitInput, reach: string[]): Promise<UnitResult> {
  const inReach = (f: string) => reach.some((d) => f.startsWith(d)) && /\.test\.[jt]sx?$/.test(f);
  const here = (await listFiles(join(o.appDir, 'tests'))).map((f) => `tests/${f}`).filter(inReach);
  if (!o.writesTests && o.live !== o.appDir) {
    // tests come from live, never from the worker's copy
    for (const f of (await listFiles(join(o.live, 'tests'))).map((t) => `tests/${t}`).filter(inReach)) {
      if (!here.includes(f)) return { why: `${f} is not in this copy` };
      if ((await sha256File(join(o.live, f))) !== (await sha256File(join(o.appDir, f)))) return { why: `${f} is not the published test` };
    }
  }
  if (!here.length) return { problems: [], waiting: 0, ran: 0 };
  // component tests run in Jest, rules and calls in Vitest (the template's settings); both answer in the same form
  const component: string[] = []; const plainTests: string[] = [];
  const total = { problems: [] as Problem[], waiting: 0, ran: 0 };
  // a part that is still the empty start skips itself: known without a minute of Jest
  const parts: string[] = [];
  const all = here.includes(KIT_TEST) ? await readFile(join(o.appDir, KIT_TEST), 'utf8') : null;
  for (const part of [...new Set(o.files.filter((f) => kindOf(f) === 'kit').map(partOf))].sort()) {
    if (all ? !all.includes(`describe("kit ${part}"`) : !here.includes(`tests/generated/kit/${part}.unit.test.tsx`)) continue; // a helper file of a part
    if (await partIsStub(o, part)) total.waiting += 1;
    else parts.push(part);
  }
  for (const f of here) {
    if (!f.includes('.unit.test.')) plainTests.push(f);
    else if (f === KIT_TEST ? parts.length : !all && parts.some((part) => f === `tests/generated/kit/${part}.unit.test.tsx`)) component.push(f);
  }
  const sets = [component, plainTests];
  for (const [i, files] of sets.entries()) {
    if (!files.length) continue;
    const key = `${await inputsOf(o.appDir, files, i === 0 ? NOT_OF_A_PART : NOT_OF_A_RULE)} ${i === 0 ? parts.join(' ') : ''}`;
    const known = passed.get(key);
    const answer = known ?? await runSet(o, i === 0 ? 'jest' : 'vitest', files, i === 0 && all ? parts : []);
    if ('why' in answer) return answer;
    if (!answer.problems.length) passed.set(key, answer);
    total.problems.push(...answer.problems); total.waiting += answer.waiting; total.ran += answer.ran;
  }
  return total;
}

async function runSet(o: { appDir: string; isStub(source: string): boolean; processes: Processes; signal?: AbortSignal }, tool: 'jest' | 'vitest', here: string[], parts: string[]): Promise<{ problems: Problem[]; waiting: number; ran: number } | { why: string }> {
  const program = join(o.appDir, 'node_modules/.bin', tool);
  if (!(await exists(program))) return { why: `${tool} is not in the libraries of the copy` };
  // The answer goes to a file: Vitest 5 writes its JSON report to a file, not to the output.
  const answers = `.out/unit-${tool}.json`;
  const report = join(o.appDir, answers);
  await inBoxFolder(o.appDir, '.out', (at) => rm(join(at, `unit-${tool}.json`), { recursive: true, force: true }), { make: true }); // the answer of an earlier run is never read as this one's
  const cmd = tool === 'jest' ? [program, '--config', join(o.appDir, 'jest.config.js'), '--json', `--outputFile=${report}`, '--silent', '--forceExit', ...(parts.length ? ['--testNamePattern', ofParts(parts).source] : []), '--runTestsByPath', ...here]
    : [program, 'run', '--config', join(o.appDir, 'vitest.config.ts'), '--reporter=json', `--outputFile=${report}`, ...here];
  let run;
  try {
    run = await o.processes.run(cmd, { cwd: o.appDir, timeoutMs: LIMIT_MS, sandbox: 'model-code', writable: [join(o.appDir, '.out')], ...(o.signal ? { signal: o.signal } : {}) });
  } catch (e) { return { why: `${tool} did not start: ${messageOf(e)}` }; }
  if (run.timedOut) return { why: `the unit tests in ${tool} took longer than ${LIMIT_MS / 1000} seconds` };
  let answer: JestAnswer;
  try { answer = JSON.parse(await readBoxFile(o.appDir, answers)) as JestAnswer; } catch {
    return { why: `${tool} ended without an answer (code ${run.code}${run.code === null ? `: ${run.stderr.split('\n')[0]}` : ''})` };
  }
  const problems: Problem[] = [];
  let waiting = 0; let ran = 0;
  const unwritten = await unwrittenCalls(o.appDir, o.isStub);
  for (const file of answer.testResults) {
    const path = relative(o.appDir, file.name).split(sep).join('/');
    const waits = await waitsFor(o.appDir, path, unwritten);
    if (!file.assertionResults.length && file.status === 'failed') problems.push(problem('unit', path, null, `The test file did not start: ${plain(file.message ?? '')}`));
    for (const t of file.assertionResults) {
      if (parts.length && !ofParts(parts).test(t.fullName)) continue; // another part, which nobody asked about
      const noCall = noCallIn(t.failureMessages ?? []);
      const message = `${noCall ? `${noCall} It said: ` : ''}${plain(t.failureMessages?.[0] ?? '')}`;
      // a test asserts on what the call answers, not on why: an unwritten handler is known from its file
      if (/^(pending|todo|skipped|disabled)$/.test(t.status) || (t.status === 'failed' && (waits || /not[ _]built/i.test(message)))) { waiting += 1; continue; }
      ran += 1;
      if (t.status === 'failed') problems.push(problem('unit', path, null, `${t.fullName}: ${message}`, { symbol: t.fullName }));
    }
  }
  return { problems, waiting, ran };
}
const partIsStub = async (o: UnitInput, part: string): Promise<boolean> =>
  o.isStub(await readFile(join(o.appDir, 'frontend/kit', `${part}.tsx`), 'utf8').catch(() => ''));
/** The tests of these parts, by the name the generator gives them. */
const ofParts = (parts: string[]): RegExp => new RegExp(`^kit (${parts.join('|')}) `);

/** What a component test can neither import nor be set up with: screens, routes, other tests, demo rows and all of the server. */
const NOT_OF_A_PART = /^(frontend\/screens|app|backend|spec|data|dist|shared\/(calls|demo|generated\/(server|demo)))\/|^tests\/(?!generated\/)|^shared\/generated\/(uses|manifest)\.json$/;
/** The same for a test of a rule or a call: everything that is drawn. */
const NOT_OF_A_RULE = /^(frontend|app|spec|data|dist)\/|^tests\/(?!calls\/|rules\/|generated\/rules\/)|^shared\/generated\/(uses|manifest)\.json$/;

/** One value for the files a set of tests runs against, in whatever folder the app lies. */
async function inputsOf(appDir: string, tests: string[], not: RegExp): Promise<string> {
  const files = [...new Set([...(await listFiles(appDir)).filter((f) => !not.test(f)), ...tests])].sort();
  const marks = await Promise.all(files.map(async (f) => `${f} ${await sha256File(join(appDir, f)).catch(() => 'gone')}`));
  return sha256(marks.join('\n'));
}
const plain = (text: string): string => text.replace(/\u001b\[[0-9;]*m/g, '').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('at ')).slice(0, 4).join(' ').slice(0, 300);
