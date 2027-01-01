/** Phases 0 and 1 (design 2.4, 2.9). No model. Everything may run again from the start until the first record is written. */
import { cp, mkdir, rm } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import type { AppModel, Problem } from '../../contracts/index.ts';
import { canonicalJson, exists, newId, writeAtomic } from '../../core/index.ts';
import type { JobResult } from '../decide/view.ts';
import type { Parts } from '../parts.ts';
import { lastRecorded } from '../parts.ts';
import { ask } from '../questions.ts';

const NOT_COPIED = new Set(['node_modules', '.out', '.git', '.expo']);
const fail = (say: string, ran = true): JobResult => ({ ok: false, ran, say });

export async function runIntakeJob(p: Parts): Promise<JobResult> {
  const { d, tasks } = p;
  const build = d.state.build();
  const inputs = d.paths.inputs;
  const result = await d.intake({
    bookDir: build.book_dir, paths: d.paths, config: d.config, answers: build.answers, allowUnverifiedHash: d.config.settings.intake.allow_unverified_hash,
    ...((await exists(inputs)) ? { inputsDir: inputs } : {}), probe: () => d.modelPort.probe([...new Set(Object.keys(d.config.settings.jobs))] as never),
  });
  await writeAtomic(join(d.paths.state, 'intake-report.json'), canonicalJson(result.report));
  if (result.report.result === 'blocked' || !result.model) {
    return fail(`Your plan is not ready: ${result.report.blockers.map((b) => b.do ? `${b.say} ${b.do}` : b.say).join(' ') || 'no reason was given.'}`);
  }
  const open = result.report.questions.filter((q) => build.answers[q.id as 'country' | 'currency'] === null || build.answers[q.id as 'country' | 'currency'] === undefined);
  const fresh = open.filter((q) => !d.state.questions().some((x) => x.id === q.id));
  for (const q of fresh) await ask(d.state, { id: q.id, text: q.say, options: q.options }, tasks.now());
  if (fresh.length) return { ok: true, ran: true, say: 'waiting for answers' };
  p.memory.model = result.model;
  await d.state.saveBuild({ phase: '1', book_hash: result.bookHash });
  d.state.emit('phase.changed', { phase: '1' });
  return { ok: true, ran: true, say: 'ready' };
}

async function firstModel(p: Parts): Promise<AppModel | null> {
  const { d } = p;
  let model = p.memory.model;
  if (!model) { // after a crash: intake is code, so it gives the same model again
    const b = d.state.build();
    model = (await d.intake({ bookDir: b.book_dir, paths: d.paths, config: d.config, answers: b.answers, allowUnverifiedHash: d.config.settings.intake.allow_unverified_hash })).model;
  }
  if (!model) return null;
  const groups = Object.keys(model.groups).length ? model.groups : d.planGroups(model);
  const examples = model.examples.length ? model.examples : d.pickExamples(model);
  const next = { ...model, groups, examples };
  return { ...next, hard_screen: next.hard_screen ?? d.pickHardScreen(next) };
}

/** The report of the checking step lies beside the book, where intake reads it, not in it; the app keeps it with its plan (design 2.1, B21). */
export async function keepReport(bookDir: string, specDir: string): Promise<void> {
  for (const place of ['verify.json', 'evidence/verify.json']) {
    const report = join(dirname(bookDir), place);
    if (!(await exists(report))) continue;
    await cp(report, join(specDir, 'verify.json'));
    return;
  }
}

const texts = (problems: Problem[]): string => problems.slice(0, 5).map((x) => x.message).join(' ');

export async function runSkeleton(p: Parts): Promise<JobResult> {
  const { d } = p;
  if (lastRecorded(d)) return { ok: true, ran: true, say: 'already there' };
  const model = await firstModel(p);
  if (!model) return fail('Your plan can no longer be read.');
  const { live, template } = d.paths;
  await rm(live, { recursive: true, force: true }); // nothing recorded yet, so nothing of value is here
  await mkdir(live, { recursive: true });
  await d.workspace.initLive();
  if (await exists(template)) await cp(template, live, { recursive: true, filter: (from) => !NOT_COPIED.has(basename(from)) });
  const book = d.state.build().book_dir;
  if (await exists(book)) {
    await cp(book, join(live, 'spec'), { recursive: true });
    await keepReport(book, join(live, 'spec'));
  }
  await d.workspace.linkLibraries(live);
  const lacking = await d.generators.addLibraries?.(live, d.config.settings.libraries);
  if (lacking) return fail(lacking, false);

  const lost = d.models.check(model);
  if (lost.length) return fail(`The plan points to things it does not have: ${lost.slice(0, 5).map((x) => `${x.id} at ${x.at}`).join(', ')}.`);
  await d.models.save(live, model);
  await d.generators.generate(model, live);
  await d.generators.seed(model, live);
  const twice = await d.generators.verify(model, live);
  if (!twice.same) return fail(`Our builder broke: the same plan gave other files (${twice.different.slice(0, 5).join(', ')}).`);
  // side by side: each took a minute and more, and neither reads what the other writes
  const stop = new AbortController();
  const building = d.trials.buildWeb(live, { signal: stop.signal });
  building.catch(() => undefined);
  const whole = await d.checks.whole(live, model);
  if (whole.verdict !== 'pass') {
    stop.abort();
    await building.catch(() => undefined);
  }
  if (whole.verdict !== 'pass') return fail(`The empty app did not pass its checks. ${whole.text.slice(0, 600)}`, whole.verdict === 'fail');
  const built = await building;
  if (!built.ok) return fail(`The empty app does not build. ${texts(built.problems)}`);
  const running = await d.trials.serve(built.app, { mode: 'test', dataDir: join(d.paths.trial, 'skeleton') });
  try {
    const problems = await d.trials.startTest(running, model);
    if (problems.length) return fail(`Not every empty screen opens. ${texts(problems)}`);
  } finally {
    await running.stop();
  }
  const previous = await d.workspace.head(live);
  const commit = await d.workspace.commitAll(live, 'The empty app', { Phase: '1' });
  await d.workspace.tag(live, 'skeleton', commit);
  p.memory.model = model;
  p.memory.modelAt = commit;
  await d.state.addPublication({ id: newId('pub'), state: 'recorded', tasks: [], commit, previous_commit: previous, revision: null, app_version: null, at: d.clock.now().toISOString() });
  await startPreview(p);
  return { ok: true, ran: true, say: 'The empty app opens on every route.' };
}

export async function startPreview(p: Parts): Promise<string | null> {
  try {
    p.memory.previewUrl = (await p.d.gate.startPreview()).url;
  } catch (error) {
    p.memory.previewUrl = null; // the address of an earlier start is dead now
    p.d.state.log({ kind: 'error', result: 'fail', what: 'preview did not start', why: String(error) });
  }
  return p.memory.previewUrl;
}
