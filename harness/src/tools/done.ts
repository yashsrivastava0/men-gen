/** Ends a task: fields, `check`, then the gate. Only the gate's pass ends the conversation (design 5.3). */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { DoneNotes, RoleDefinition, ToolResult } from '../contracts/index.ts';
import { listFiles } from '../core/index.ts';
import { runCheck } from './check.ts';
import { list, str } from './lib/args.ts';
import { fail } from './lib/errors.ts';
import { currentTask } from './lib/guard.ts';
import { changeTask, refreshRecorded } from './lib/record.ts';
import { questionKey, questionsOf } from './lib/review-questions.ts';
import { cap } from './lib/text.ts';
import type { Args, Session, ToolSpec } from './lib/types.ts';

const STATES = ['loading', 'empty', 'error', 'offline'] as const;
const MUST_WRITE = ['example', 'screen', 'test-writer', 'kit', 'rules', 'calls'];
const NO_STUBS = ['rules', 'calls', 'data', 'kit'];
const strings = (description: string) => ({ type: 'array', items: { type: 'string' }, description });

function notesOf(input: Args, s: Session): DoneNotes {
  const wrong: string[] = [];
  const summary = str(input.summary);
  if (!summary) wrong.push('summary is missing: one or two sentences on what you made');
  const given = (input.states ?? {}) as Args;
  const states: DoneNotes['states'] = {};
  for (const name of STATES) if (str(given[name])) states[name] = str(given[name]);
  if (s.role.name === 'screen' || s.role.name === 'example') {
    const missing = STATES.filter((n) => !states[n]);
    if (missing.length) wrong.push(`states.${missing.join(', states.')} missing: say what the screen shows then, or "not needed: why"`);
  }
  const exceptions = (Array.isArray(input.exceptions) ? input.exceptions as Args[] : []).map((e) => ({ rule: str(e.rule), request_id: str(e.request_id) }));
  for (const e of exceptions) {
    const request = s.deps.state.requests().find((r) => r.id === e.request_id && r.status === 'answered' && r.items.some((i) => i.kind === 'exception'));
    if (!e.rule || !request) wrong.push(`exception ${e.rule || '(no rule)'} names no approved request; ask with request, kind exception`);
  }
  if (wrong.length) fail('bad_args', `done: ${wrong.join('; ')}`, 'Add it and call done again. No try was counted.');
  return { summary, decisions: list(input.decisions), assumptions: list(input.assumptions), exceptions, states, questions: list(input.questions) };
}

/** A reviewer answers every question; what it could not see is said, never counted as fine. */
function reviewNotes(input: Args, s: Session, notes: DoneNotes): DoneNotes {
  const wanted = questionsOf(s.deps.state.task(s.taskId));
  const verdicts = (Array.isArray(input.verdicts) ? input.verdicts as Args[] : []).map((v) => ({ question: questionKey(v.question), answer: str(v.answer), note: [str(v.screen), str(v.note)].filter(Boolean).join(' ') }));
  const wrong: string[] = [];
  const missing = wanted.filter((q) => !verdicts.some((v) => v.question === q && ['ok', 'finding', 'not_seen'].includes(v.answer)));
  if (missing.length) wrong.push(`no verdict (ok, finding or not_seen) for question ${missing.join(', ')}`);
  for (const v of verdicts) {
    if (v.answer === 'finding' && !s.reported.some((r) => r.question === v.question)) wrong.push(`question ${v.question} says finding, but nothing was reported for it; call report first`);
    if (v.answer === 'not_seen' && !v.note) wrong.push(`question ${v.question} is not_seen without a note why`);
  }
  if (wrong.length) fail('bad_args', `done: ${wrong.join('; ')}`, 'Give one verdict for each question.');
  return {
    ...notes,
    decisions: [...notes.decisions, ...verdicts.filter((v) => v.answer !== 'not_seen').map((v) => `question ${v.question}: ${v.answer}${v.note ? `, ${v.note}` : ''}`)],
    questions: [...notes.questions, ...verdicts.filter((v) => v.answer === 'not_seen').map((v) => `question ${v.question}: did-not-run, ${v.note}`)],
  };
}

async function stubsLeft(s: Session): Promise<string[]> {
  const task = s.deps.state.task(s.taskId);
  const own = NO_STUBS.includes(s.role.name)
    ? (await listFiles(s.copy)).filter((f) => s.deps.state.leases.covers(task.lease, f))
    : task.files.filter((f) => f.action === 'write').map((f) => f.path);
  const left: string[] = [];
  for (const path of own.filter((f) => /\.tsx?$/.test(f))) {
    if (s.deps.generators.isStub(await readFile(join(s.copy, path), 'utf8').catch(() => ''))) left.push(path);
  }
  return left;
}

/** The state goes back to running only if nobody else moved it on. */
async function goOn(s: Session): Promise<void> {
  if (['publishing', 'running'].includes(s.deps.state.task(s.taskId).status)) await changeTask(s, () => ({ status: 'running', step: 'building', outcome: null }));
}

async function judge(s: Session, signal: AbortSignal, notes: DoneNotes): Promise<ToolResult> {
  let report = await runCheck(s, signal, 900_000);
  for (let again = 0; again < 2 && report.verdict === 'did-not-run'; again++) report = await runCheck(s, signal, 900_000);
  if (report.verdict !== 'pass') {
    const text = await cap(s, `done: ${report.verdict} in check. Not sent to the gate, no try counted.\n${report.text}`);
    return report.verdict === 'fail' ? { text } : { text, error: 'harness' };
  }
  currentTask(s);
  await refreshRecorded(s);
  await changeTask(s, () => ({ status: 'publishing', step: 'publishing', outcome: { kind: 'done', say: notes.summary, notes, commit: null } }));
  const stopped = new Promise<never>((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
  try {
    const verdict = await Promise.race([s.deps.gate.submit(s.taskId), stopped]);
    if (verdict.verdict === 'pass') return { text: verdict.text.startsWith('done:') ? verdict.text : `done: pass. ${verdict.text}`, ends: 'done', details: { commit: verdict.commit } };
    await goOn(s);
    const text = await cap(s, verdict.text.startsWith('done:') ? verdict.text : `done: ${verdict.verdict} in the gate.\n${verdict.text}`);
    return { text, details: { faults: verdict.faults }, ...(verdict.verdict === 'did-not-run' ? { error: 'harness' as const } : {}) };
  } catch (error) {
    if (!signal.aborted) await goOn(s);
    throw error;
  }
}

function schemaFor(role: RoleDefinition): Record<string, unknown> {
  const properties: Record<string, unknown> = {
    summary: { type: 'string', description: 'What you made, in one or two sentences' },
    decisions: strings('Choices later workers should know'),
    assumptions: strings('What you assumed because the book did not say'),
    questions: strings('What the user should decide'),
  };
  const required = ['summary'];
  if (role.name === 'reviewer') {
    properties.verdicts = {
      type: 'array', description: 'One entry for each question you were given',
      items: { type: 'object', properties: { question: { type: 'string', description: 'Its number' }, screen: { type: 'string', description: 'Screen ID, when the answer differs by screen' }, answer: { type: 'string', enum: ['ok', 'finding', 'not_seen'], description: 'ok: nothing wrong. finding: you reported it. not_seen: you could not judge it; say why in note' }, note: { type: 'string' } }, required: ['question', 'answer'] },
    };
    required.push('verdicts');
    return { type: 'object', properties, required };
  }
  if (!['art-director', 'test-writer'].includes(role.name)) {
    properties.exceptions = { type: 'array', description: 'House rules you may break, each with the ID of the approved request', items: { type: 'object', properties: { rule: { type: 'string' }, request_id: { type: 'string' } }, required: ['rule', 'request_id'] } };
    properties.states = { type: 'object', description: 'What a screen shows in each case', properties: Object.fromEntries(STATES.map((n) => [n, { type: 'string' }])) };
  }
  if (role.name === 'screen' || role.name === 'example') required.push('states');
  return { type: 'object', properties, required };
}

export const done = (role: RoleDefinition): ToolSpec => ({
  name: 'done',
  description: role.name === 'reviewer' ? 'End the review: one verdict for each question. Report every finding first.'
    : 'Say your task is finished. Your files are checked, then built and tested with the newest app; this can take minutes. A pass ends the task; a failure comes back here and you go on. Put it last in a reply.',
  parameters: schemaFor(role),
  mode: 'sequential',
  timeoutMs: null,
  async run(input, call, s) {
    const task = currentTask(s);
    const notes = notesOf(input, s);
    if (s.role.name === 'reviewer') {
      const full = reviewNotes(input, s, notes);
      await changeTask(s, () => ({ outcome: { kind: 'done', say: full.summary, notes: full, commit: null } }));
      return { text: 'done: pass. The review is recorded.', ends: 'done' };
    }
    if (s.role.name === 'art-director' && !task.model_ops.length) fail('bad_args', 'done: the look is unchanged', 'Set it with model_op first.');
    await refreshRecorded(s);
    // A test writer asked to judge tests (a dispute, or a fault sorted as a wrong test) may find them right: then there
    // is nothing to write, and saying so ends the task. The test it kept was through the gate when it was written.
    const judging = s.role.name === 'test-writer' && (task.brief.dispute !== undefined || task.brief.answers === true);
    if (judging && !s.deps.state.task(s.taskId).files.length) {
      await changeTask(s, () => ({ outcome: { kind: 'done', say: notes.summary, notes, commit: null } }));
      return { text: 'done: pass. The tests stand as they are.', ends: 'done' };
    }
    if (MUST_WRITE.includes(s.role.name) && !s.deps.state.task(s.taskId).files.length) fail('bad_args', 'done: you have written nothing', 'Write your files first, or call cannot.');
    const stubs = await stubsLeft(s);
    if (stubs.length) return { text: `done: fail. Still a stub, nothing written yet:\n${stubs.slice(0, 40).map((f) => `  ${f}`).join('\n')}\nWrite them, then call done again. No try was counted.` };
    return judge(s, call.signal, notes);
  },
});
