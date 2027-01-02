/** Playwright's and Vitest's JSON reports, read into results with the book's line ID, what was expected and what came. */
import { clean, short } from './common.ts';
import type { TestRun } from './types.ts';

export type TestResult = TestRun['results'][number];
type Guard = TestResult['guards'][number];
const GUARDS: readonly Guard[] = ['money', 'permission', 'saved-data', 'duplicate'];
export const GUARDED = new RegExp(`@(?:${GUARDS.join('|')})(?![\\w-])`);
const LINE_ID = /\b(?:T-\d+|TC-\d+|SCR-[A-Z]?\d+(?:\.[\w-]+)+|FLW-[A-Z]?\d+(?:\.[\w-]+)*|RUL-[A-Z]?\d+|OP-[A-Z]?\d+)\b/g;
/** A missing world, a browser that was closed on us or a test server that cannot save is not a failure of the app (design 7.5). */
const NOT_RUN = /did-not-run|error (?:no_state|bad_state|bad_state_name|no_server|no_address)\b|(?:no|missing|unknown) (?:starting )?state|starting state .*(?:does not exist|not found|refused)|Executable doesn't exist|[Bb]rowser (?:has been )?closed|ECONNREFUSED|\b(?:ENOENT|ENOSPC|EDQUOT|EIO|EROFS|EMFILE|EACCES)\b[^\n]*\bstore\.(?:tmp|json|prev)/i;

export function broken(id: string, screen: string | null, message: string): TestResult {
  return { id, title: id, screen, verdict: 'did-not-run', unsteady: false, ms: 0, message, book_lines: [], guards: [] };
}

/** An unsteady test blocks only when it guards money, permissions, saved data or duplicates; it never counts as passed (design 7.16). */
export function summarise(results: TestResult[], console: string[]): TestRun {
  const blocks = (r: TestResult) => r.verdict === 'fail' && (!r.unsteady || r.guards.length > 0);
  const verdict = results.some(blocks) ? 'fail' : !results.length || results.some((r) => r.verdict === 'did-not-run') ? 'did-not-run' : 'pass';
  return { verdict, results, console: [...new Set(console)].slice(0, 50) };
}

interface PwAttempt { status?: string; duration?: number; error?: { message?: string }; errors?: { message?: string }[]; attachments?: { name: string; body?: string }[] }
interface PwTest { status?: string; annotations?: { type: string; description?: string }[]; results?: PwAttempt[] }
interface PwSpec { id?: string; title: string; tags?: string[]; tests?: PwTest[] }
interface PwSuite { title: string; file?: string; specs?: PwSpec[]; suites?: PwSuite[] }
export interface PwReport { suites?: PwSuite[]; errors?: { message?: string; location?: { file: string; line: number } }[] }

const specsOf = (suite: PwSuite): PwSpec[] => [...(suite.specs ?? []), ...(suite.suites ?? []).flatMap(specsOf)];
const allSpecs = (raw: PwReport): PwSpec[] => (raw.suites ?? []).flatMap(specsOf);

/** `guarded`: of those that failed, how many guard money, a permission, saved data or a double. */
export function failures(raw: PwReport): { failed: number; guarded: number; all: number } {
  const tests = allSpecs(raw).flatMap((s) => (s.tests ?? []).map((t) => ({ failed: t.status === 'unexpected', guarded: GUARDED.test([s.title, ...(s.tags ?? []).map((tag) => `@${tag.replace(/^@/, '')}`)].join(' ')) })));
  const failed = tests.filter((t) => t.failed);
  return { failed: failed.length, guarded: failed.filter((t) => t.guarded).length, all: tests.length };
}

/** A test that failed and passes in the second run is unsteady, as the runner says of its own retries. Every other answer stays the first one. */
export function joinReruns(first: PwReport, again: PwReport): PwReport {
  const later = new Map(allSpecs(again).flatMap((s) => (s.id && s.tests?.[0] ? [[s.id, s.tests[0]] as const] : [])));
  for (const spec of allSpecs(first)) {
    const test = spec.tests?.[0];
    const next = spec.id ? later.get(spec.id) : undefined;
    if (!test || !next || test.status !== 'unexpected') continue;
    test.results = [...(test.results ?? []), ...(next.results ?? [])];
    if (next.status === 'expected' || next.status === 'flaky') test.status = 'flaky';
  }
  return first;
}

export function readReport(raw: PwReport, files: { path: string; screen: string | null }[], folders: string[]): { results: TestResult[]; console: string[] } {
  const results: TestResult[] = [];
  const console: string[] = [];
  const screenOf = (file: string) => files.find((f) => f.path === file || f.path.endsWith(`/${file.replace(/^(\.\.\/)+/, '')}`))?.screen ?? null;
  const walk = (suite: PwSuite, above: string[], file: string) => {
    const here = suite.file ?? file;
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) results.push(readTest(spec, test, above, screenOf(here), folders, console));
    }
    for (const inner of suite.suites ?? []) walk(inner, [...above, inner.title], here);
  };
  for (const suite of raw.suites ?? []) walk(suite, [], suite.file ?? suite.title);
  for (const error of raw.errors ?? []) {
    const place = error.location ? `${clean(error.location.file, ...folders)}:${error.location.line} ` : '';
    const screen = error.location ? screenOf(error.location.file) : null;
    results.push(broken(screen ?? 'tests', screen, `the spec files cannot be loaded: ${place}${short(clean(error.message ?? '', ...folders), 400)}`));
  }
  return { results, console };
}

function readTest(spec: PwSpec, test: PwTest, above: string[], screen: string | null, folders: string[], console: string[]): TestResult {
  const attempts = test.results ?? [];
  const notes = test.annotations ?? [];
  const last = attempts.at(-1);
  const failed = attempts.find((a) => a.status !== 'passed');
  const text = clean((failed?.errors?.[0] ?? failed?.error)?.message ?? '', ...folders);
  const result = named([...above, spec.title].join(' '), spec.title, [...(spec.tags ?? []), ...notes.flatMap((n) => [n.type, n.description ?? ''])].join(' '), screen);
  result.ms = Math.round(attempts.reduce((sum, a) => sum + (a.duration ?? 0), 0));
  for (const a of attempts.flatMap((x) => x.attachments ?? [])) {
    if (a.name === 'console' && a.body) console.push(...clean(Buffer.from(a.body, 'base64').toString('utf8'), ...folders).split('\n').filter(Boolean));
  }
  if (!last || last.status === 'skipped') return { ...result, verdict: 'did-not-run', message: notes.find((n) => n.type === 'skip')?.description ?? 'the test was skipped' };
  if (test.status === 'expected') return { ...result, verdict: 'pass' };
  if (test.status === 'flaky') return NOT_RUN.test(text) ? { ...result, verdict: 'pass' } : { ...result, verdict: 'fail', unsteady: true, ...facts(text) };
  if (last.status === 'interrupted' || NOT_RUN.test(text)) return { ...result, verdict: 'did-not-run', ...facts(text) };
  return { ...result, verdict: 'fail', ...facts(text) };
}

/** The first ID in the test's own title is its ID; every other one is a book line it stands for. */
export function named(whole: string, title: string, tags: string, screen: string | null): TestResult {
  const ids = [...new Set([...(title.match(LINE_ID) ?? []), ...(whole.match(LINE_ID) ?? []), ...(tags.match(LINE_ID) ?? [])])];
  return {
    id: ids[0] ?? title, title: title.replace(/\s*@[\w-]+/g, '').trim(), screen: screen ?? ids.map((i) => /^SCR-[A-Z]?\d+/.exec(i)?.[0]).find(Boolean) ?? null,
    verdict: 'pass', unsteady: false, ms: 0, book_lines: ids.filter((i) => !i.startsWith('TC-')),
    guards: GUARDS.filter((g) => new RegExp(`(?:^|[\\s@,])${g}(?![\\w-])`).test(`${tags} ${(title.match(/@[\w-]+/g) ?? []).join(' ')}`)),
  };
}

/** Lists and objects are compared line by line: without these lines only "expect(received).toEqual(expected)" is left. */
function differing(text: string, sign: '-' | '+'): string | undefined {
  const lines = text.split('\n');
  const head = lines.findIndex((l) => /^\s*- Expected\s+- \d+$/.test(l));
  if (head < 0) return undefined;
  const own = lines.slice(head + 2).map((l) => l.trim()).filter((l) => l.startsWith(`${sign} `));
  return own.map((l) => l.slice(2).trim()).join(' ') || undefined;
}

export function facts(text: string): { message: string; expected?: string; got?: string } {
  const pick = (label: RegExp) => label.exec(text)?.[1]?.trim();
  const expected = pick(/^\s*Expected(?: \w+)*:\s*(.+)$/m) ?? differing(text, '-');
  const got = pick(/^\s*Received(?: \w+)*:\s*(.+)$/m) ?? differing(text, '+') ?? (/element\(s\) not found/.test(text) ? 'the element is not there' : undefined);
  const where = /getByTestId\('([^']+)'\)|data-testid=\\?"([^"\\]+)/.exec(text);
  const first = text.split('\n').map((l) => l.trim()).filter(Boolean)[0] ?? 'the test failed without a message';
  return {
    message: short(`${first}${where ? ` (${where[1] ?? where[2]})` : ''}`, 400),
    ...(expected ? { expected: short(expected) } : {}), ...(got ? { got: short(got) } : {}),
  };
}
