/** The checks (design 7): createChecks(deps) gives the CheckService. Steps run cheapest first; a step that could not run says why. */
import { realpathSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppModel, CheckReport, CheckService, CheckStep, Problem, TaskRecord } from '../contracts/index.ts';
import { appPath, contains, exists, forItsTests, HarnessError, listFiles, messageOf, readJson } from '../core/index.ts';
import { checkCall, checkKit, checkScreen, checkStandIn } from './book/index.ts';
import { checklist } from './checklist.ts';
import { isCode, kindOf, problem, screenOfPath, sortProblems, type ChecksDeps } from './deps.ts';
import { faultsOf, report } from './faults.ts';
import { fingerprint } from './fingerprint.ts';
import { runHouseRules, themeNames } from './house/index.ts';
import { spokenValues } from './house/words.ts';
import { momentProblems } from './moments.ts';
import { Resolver } from './resolve.ts';
import { openSource, type SourceView } from './source.ts';
import { lintFiles } from './steps/lint.ts';
import { parseFile } from './steps/parse.ts';
import { TypeThreads } from './steps/types-threads.ts';
import { demoRows } from './steps/demo.ts';
import { unitTests } from './steps/unit.ts';
import { lintTests } from './tests-lint.ts';
import { reportText, verdictOf } from './text.ts';
import { typedSpec } from './typed/index.ts';
import { LastPass } from './unchanged.ts';

export type { ChecksDeps } from './deps.ts';
export { coverageOf } from './checklist.ts';
export { contrastProblems, overlapProblems, targetProblems, type Box } from './look-measures.ts';

/** written by code as a starter; `done` refuses it, so skipping its rules helps nobody */
const isStarter = (text: string): boolean => /^export const isStub = true\b/m.test(text);
const WRITTEN = /^(frontend\/(screens|kit)|shared\/(calls|rules|demo)|tests)\//;

type Found = { problems: Problem[]; note?: string } | { why: string };
interface Scope { appDir: string; model: AppModel; files: string[]; task: TaskRecord | null; whole: boolean; signal?: AbortSignal }

export function createChecks(deps: ChecksDeps): CheckService {
  const types = new TypeThreads(deps.paths.template);
  const last = new LastPass();
  const { state, clock, processes, generators } = deps;
  const real = (dir: string) => { try { return realpathSync(dir); } catch { throw new HarnessError('not_found', `The folder ${dir} is not there.`); } };

  async function sources(s: Scope): Promise<SourceView[]> {
    const out: SourceView[] = [];
    for (const f of s.files.filter(isCode)) out.push(openSource(f, await readFile(join(s.appDir, f), 'utf8')));
    return out;
  }

  /** an exception counts only through an answered request of this screen or task (design 7.4) */
  function excepted(p: Problem, s: Scope): string | null {
    const screen = p.file ? screenOfPath(p.file) : null;
    const hit = state.requests().find((r) => r.status === 'answered' && (s.whole || r.task === s.task?.id || (screen !== null && r.screen === screen))
      && (!r.screen || r.screen === screen || r.task === s.task?.id)
      && r.items.some((i) => i.kind === 'exception' && [i.what, i.book_ref ?? '', String(i.detail?.rule ?? '')].some((t) => new RegExp(`\\b${p.check}\\b`).test(t))));
    return hit?.id ?? null;
  }

  function lease(s: Scope): Problem[] {
    const task = s.task!;
    const touched = new Set([...task.files.map((f) => f.path), ...s.files]);
    return [...touched].flatMap((path) => {
      if (generators.isGenerated(path) || /^(spec|runtime|frontend\/base|shared\/(model|changes))\//.test(path)) return [problem('HR-01', path, null, 'This file is made by code or fixed. Undo your change; ask with request if it is wrong.')];
      return task.lease.some((l) => contains(l, path)) ? [] : [problem('HR-01', path, null, `This file is outside your paths (${task.lease.join(', ') || 'none'}). Undo your change, or ask with request.`)];
    });
  }

  async function house(s: Scope): Promise<{ problems: Problem[]; note?: string }> {
    const css = await readFile(join(s.appDir, 'global.css'), 'utf8').catch(() => '');
    const theme = themeNames(css);
    const libraries = Object.keys(JSON.parse(await readFile(join(s.appDir, 'shared/libraries.json'), 'utf8').catch(() => '{}')) as object);
    const out: Problem[] = []; const allowed = new Set<string>();
    const states = new Map<string, { thing: string; values: Record<string, unknown> }[]>();
    for (const file of await sources(s)) {
      if (isStarter(file.text)) continue;
      const id = screenOfPath(file.path);
      if (id && !states.has(id)) states.set(id, await testRows(join(deps.paths.live, 'tests', id, 'states')));
      const found = runHouseRules(file, { model: s.model, screen: id ? s.model.screens[id] ?? null : null, classes: theme, libraries, spoken: spokenValues({ model: s.model }, id ? states.get(id) : []) });
      for (const p of found) { const by = excepted(p, s); if (by) allowed.add(`${p.check} (${by})`); else out.push(p); }
    }
    return { problems: out, ...(allowed.size ? { note: `allowed exceptions: ${[...allowed].sort().join(', ')}` } : {}) };
  }

  async function book(s: Scope): Promise<Problem[]> {
    const views = await sources(s);
    const out: Problem[] = [];
    const standIn = (file: SourceView) => (deps.config.live ? checkStandIn(file) : []);
    const starter = (path: string) => { if (!s.whole) out.push(problem('BK-stub', path, null, 'This is still a stub. Write it.')); };
    const screens = new Set(views.filter((v) => kindOf(v.path) === 'screen').map((v) => screenOfPath(v.path)!));
    if (s.task && ['screen', 'example'].includes(s.task.role)) [s.task.screen, ...s.task.screens].forEach((id) => id && screens.add(id));
    for (const id of [...screens].sort()) {
      const screen = s.model.screens[id];
      if (!screen) { out.push(problem('BK-part', `frontend/screens/${id}/`, null, `The app has no screen ${id}.`)); continue; }
      const dir = `frontend/screens/${id}`;
      const all = (await listFiles(join(s.appDir, dir))).filter(isCode).map((f) => `${dir}/${f}`);
      const files = await sources({ ...s, files: all });
      const main = files.find((f) => f.path === `${dir}/Screen.tsx`);
      if (!main) out.push(problem('BK-part', `${dir}/Screen.tsx`, null, 'The screen is not there. Write it with a default export.'));
      else if (isStarter(main.text)) starter(main.path);
      else out.push(...checkScreen(s.model, screen, files), ...files.flatMap(standIn));
    }
    // of the worker who writes the screen only: an app built before this rule still publishes and restores
    if (!s.whole) out.push(...await momentProblems(s.model, s.appDir, screens, (path) => readFile(join(s.appDir, path), 'utf8').catch(() => null), isStarter));
    for (const v of views) {
      const kind = kindOf(v.path);
      if (kind === 'screen' || kind === 'test') continue;
      if (isStarter(v.text)) starter(v.path);
      else if (kind === 'call') out.push(...checkCall(s.model, v));
      else if (kind === 'kit') out.push(...checkKit(s.model, v), ...standIn(v));
    }
    return out;
  }

  async function runSteps(s: Scope): Promise<CheckReport> {
    const steps: CheckStep[] = []; const notes: string[] = [];
    const resolver = new Resolver(deps.paths.template, s.appDir);
    const step = async (name: CheckStep['name'], skip: string | null, run: () => Promise<Found> | Found) => {
      const start = clock.ms();
      let found: Found;
      s.signal?.throwIfAborted();
      try { found = skip ? { why: skip } : await run(); } catch (e) { if (s.signal?.aborted) throw e; found = { why: `our own fault: ${messageOf(e)}` }; }
      const ms = Math.round(clock.ms() - start);
      if ('why' in found) steps.push({ name, verdict: 'did-not-run', problems: [], ms, why: found.why });
      else { steps.push({ name, verdict: found.problems.length ? 'fail' : 'pass', problems: sortProblems(found.problems), ms }); if (found.note) notes.push(found.note); }
      return steps.at(-1)!.verdict === 'pass';
    };
    if (!s.whole) await step('lease', null, () => ({ problems: lease(s) }));
    const parsed = await step('parse', null, async () => ({ problems: (await Promise.all(s.files.map((f) => parseFile(s.appDir, f, resolver)))).flat() }));
    // a file that does not parse makes every later answer a guess; a missing import does not
    const broken = !parsed && steps.at(-1)!.problems.some((p) => p.check === 'parse') ? 'a file does not parse; correct that first' : null;
    await step('house', broken, () => house(s));
    const typed = await step('types', broken, async () => {
      const r = await types.run(s.appDir, s.whole ? null : s.files);
      if ('why' in r) return r;
      // the shared parts of a change are made before its screens are rewritten: until then they may not fit, and this task may not edit them
      const later = (path: string | null): boolean => s.task?.brief?.['stage'] === 'shape' && !s.files.includes(path ?? '') && s.task.screens.includes(screenOfPath(path ?? '') ?? '');
      const problems = r.problems.filter((p) => !later(p.file));
      const elsewhere = r.elsewhere + r.problems.length - problems.length;
      return { problems, ...(elsewhere ? { note: `${elsewhere} type problems elsewhere are not from this task` } : {}) };
    });
    await step('lint', broken, () => lintFiles({ appDir: s.appDir, template: deps.paths.template, files: s.files, processes, ...(s.signal ? { signal: s.signal } : {}) }));
    await step('book', broken, async () => ({ problems: [...(await book(s)), ...(s.task?.role === 'test-writer' ? forItsTests(s.task, await lintTests(s.appDir, s.model, s.task.screen, deps.config.settings.tests.per_screen_max)) : [])] }));
    await step('unit', broken ?? (typed ? null : 'the types are not right yet'), async () => {
      const r = await unitTests({ appDir: s.appDir, live: s.whole ? s.appDir : deps.paths.live, files: s.files, writesTests: s.task?.role === 'test-writer' || Boolean(s.task?.change), isStub: (text) => deps.generators.isStub(text), processes, ...(s.signal ? { signal: s.signal } : {}) });
      if ('why' in r) return r;
      const rows = await demoRows({ appDir: s.appDir, files: s.files, processes, ...(s.signal ? { signal: s.signal } : {}) });
      if ('why' in rows) return rows;
      return { problems: [...r.problems, ...rows.problems], ...(r.waiting ? { note: `unit: ${r.waiting} tests are waiting for something not built yet` } : {}) };
    });
    return { verdict: verdictOf(steps), steps, text: reportText(steps, notes) };
  }

  /** A check that did not run gets 2 retries, here and nowhere else: retried by each caller it ran up to 9 times (S10). */
  async function tried(s: Scope): Promise<CheckReport> {
    let report = await runSteps(s);
    for (let again = 0; again < 2 && report.verdict === 'did-not-run'; again += 1) report = await runSteps(s);
    return report;
  }

  return {
    async check(o) {
      const appDir = real(o.appDir);
      const asked = o.paths?.length ? o.paths.map(appPath) : null;
      const files = new Set<string>();
      const wanted = asked ?? [...o.task.files.filter((f) => f.action === 'write').map((f) => f.path), ...o.task.lease.filter((l) => WRITTEN.test(l))];
      for (const p of wanted) {
        if (!(await exists(join(appDir, p)))) continue;
        const inside = await listFiles(join(appDir, p));
        if (inside.length) inside.forEach((f) => files.add(`${p.replace(/\/$/, '')}/${f}`)); else if (/\.\w+$/.test(p)) files.add(p);
      }
      if (asked && files.size === 0) throw new HarnessError('not_found', `None of these files is there: ${asked.join(', ')}. Correct the path.`);
      const scope = { appDir, model: o.model, files: [...files].sort(), task: o.task, whole: false, ...(o.signal ? { signal: o.signal } : {}) };
      return last.or({ ...scope, live: deps.paths.live, requests: state.requests() }, () => tried(scope));
    },
    async quick(dir, path) {
      const appDir = real(dir);
      return sortProblems(await parseFile(appDir, appPath(path), new Resolver(deps.paths.template, appDir)));
    },
    async whole(dir, model, signal) {
      const appDir = real(dir);
      const files = (await listFiles(appDir)).filter((f) => WRITTEN.test(f) && !f.startsWith('tests/generated/'));
      return tried({ appDir, model, files, task: null, whole: true, ...(signal ? { signal } : {}) });
    },
    faultsOf,
    report: (fault, o) => report(fault, o, deps.config.settings.repairs.per_group, state.hasBuild() ? state.build().shared_revision : 0),
    fingerprint: (dir, model, screen) => { const appDir = real(dir); return fingerprint(appDir, model, screen, new Resolver(deps.paths.template, appDir)); },
    checklist,
    typedSpec,
    lintTests: (dir, model, screen) => lintTests(real(dir), model, screen, deps.config.settings.tests.per_screen_max),
  };
}

/** rows of the published starting states of a screen: values a worker must not type in (HR-18) */
async function testRows(dir: string): Promise<{ thing: string; values: Record<string, unknown> }[]> {
  const out: { thing: string; values: Record<string, unknown> }[] = [];
  for (const f of (await listFiles(dir)).filter((n) => n.endsWith('.json'))) {
    const read = await readJson<{ rows?: Record<string, Record<string, unknown>[]> }>(join(dir, f)).catch(() => null); // a broken state is reported by the tests' own check
    for (const [thing, rows] of Object.entries(read?.rows ?? {})) for (const values of rows) out.push({ thing, values });
  }
  return out;
}
