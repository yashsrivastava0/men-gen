/** Asks for shared work, all needs in one call, and waits for the answer (design 4.11, 5.3, 7.18). */
import type { RequestItem } from '../contracts/index.ts';
import { str } from './lib/args.ts';
import { fail } from './lib/errors.ts';
import { currentTask } from './lib/guard.ts';
import { within } from './lib/limit.ts';
import { changeTask } from './lib/record.ts';
import type { Args, ToolSpec } from './lib/types.ts';

const KINDS = ['component', 'field', 'call', 'text', 'rule_wrong', 'test_wrong', 'exception', 'library'];
const DETAIL: Record<string, string[]> = { component: ['name'], field: ['thing', 'field', 'type'], call: ['name'], text: ['key', 'words'], exception: ['rule'], library: ['name'] };

function itemsOf(raw: Args[], onlyLibrary: boolean): RequestItem[] {
  return raw.map((item, i) => {
    const [kind, what, why, book_ref] = [str(item.kind), str(item.what), str(item.why), str(item.book_ref)];
    const { kind: _k, what: _w, why: _y, book_ref: _b, detail: given, ...beside } = item;
    const detail: Args = { ...beside, ...(typeof given === 'object' && given ? given as Args : {}) }; // the fields of detail are often written beside it
    if ((kind === 'component' || kind === 'library') && !detail.name) detail.name = /\b[A-Z][a-z]+(?:[A-Z][a-z0-9]*)*\b/.exec(kind === 'component' ? what : '')?.[0];
    for (const key of Object.keys(detail)) if (detail[key] === undefined) delete detail[key];
    const wrong: string[] = [];
    if (!KINDS.includes(kind)) wrong.push(`kind must be one of ${KINDS.join(', ')}`);
    if (!what) wrong.push('what is missing');
    if (!why) wrong.push('why is missing');
    const missing = (DETAIL[kind] ?? []).filter((d) => detail[d] === undefined || detail[d] === '');
    if (missing.length) wrong.push(`detail.${missing.join(', detail.')} missing`);
    if (['rule_wrong', 'test_wrong'].includes(kind) && !book_ref) wrong.push('book_ref is missing: the line of the book it breaks');
    if (wrong.length) fail('bad_args', `request item ${i + 1}: ${wrong.join('; ')}`, 'Example: {"kind":"field","what":"minutes on Task","why":"the sheet shows it","detail":{"thing":"Task","field":"minutes","type":"whole_number"}}');
    if (onlyLibrary && kind !== 'library') fail('refused', 'you can make this change yourself', 'Use model_op or edit; request is only for libraries.');
    return { kind: kind as RequestItem['kind'], what, why, ...(book_ref ? { book_ref } : {}), ...(Object.keys(detail).length ? { detail } : {}) };
  });
}

export const request: ToolSpec = {
  name: 'request',
  description: 'Ask for something shared you may not write yourself: a kit component, a field, a call, a text; or say a rule or test is wrong; or ask for an exception to a house rule. Put all needs in one call: you wait once. Example item: {"kind":"component","what":"a stepper","why":"no kit part counts","detail":{"name":"Stepper"}}',
  parameters: {
    type: 'object',
    properties: {
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            kind: { type: 'string', enum: KINDS },
            what: { type: 'string', description: 'What you need' },
            why: { type: 'string', description: 'Why what exists does not do' },
            book_ref: { type: 'string', description: 'Book line; needed for rule_wrong and test_wrong' },
            detail: { type: 'object', description: 'component, call, library: name. field: thing, field, type. text: key, words. exception: rule' },
          },
          required: ['kind', 'what', 'why'],
        },
      },
    },
    required: ['items'],
  },
  mode: 'sequential',
  timeoutMs: null,
  async run(input, call, s) {
    const task = currentTask(s);
    const { request: limits, task: caps } = s.deps.config.settings;
    const items = itemsOf(input.items as Args[], s.role.name === 'editor');
    if (!items.length) fail('bad_args', 'items is empty', 'Say what you need.');
    if (items.length > limits.max) fail('bad_args', `at most ${limits.max} needs in one call`, 'Ask for the most important ones.');
    if (task.requests >= limits.max) fail('refused', `this task has used its ${limits.max} requests`, 'Go on with what exists and say so in done.');
    const disputes = items.some((i) => i.kind === 'test_wrong');
    if (disputes && task.disputes >= caps.disputes_max) fail('refused', `this task has disputed ${caps.disputes_max} tests already`, 'Make the test pass, or call cannot with the book line.');
    await changeTask(s, () => ({ status: 'waiting', step: 'waiting for an answer' }));
    try {
      const answer = await within(limits.timeout_min * 60_000 + 60_000, call.signal, (signal) => s.deps.requests.make(s.deps.state.task(s.taskId), items, signal));
      const head = `request: ${answer.status}${answer.revision === null ? '' : `, revision ${answer.revision}`}.`;
      const tail = answer.revision === null ? '' : '\nYour copy updates after this reply.';
      return { text: answer.text.startsWith('request:') ? answer.text : `${head} ${answer.text}${tail}`, details: { status: answer.status, revision: answer.revision } };
    } finally {
      // counted here only if the request service did not count it already
      await changeTask(s, (now) => ({
        requests: Math.max(now.requests, task.requests + 1),
        disputes: Math.max(now.disputes, task.disputes + (disputes ? 1 : 0)),
        ...(now.status === 'waiting' && !call.signal.aborted ? { status: 'running' as const, step: 'building', waiting_on: null } : {}),
      }));
    }
  },
};
