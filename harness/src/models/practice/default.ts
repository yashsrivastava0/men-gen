/** A small script engine: the caller says what a role should write; the engine reads, writes, checks and ends. */
import type { PracticeReply, PracticeRequest, PracticeScript } from './model.ts';

export interface PracticeAnswer {
  files?: { path: string; content: string }[]; // written one after another with the `write` tool
  calls?: { name: string; arguments: Record<string, unknown> }[]; // any other calls, after the files, before `check`
  done?: Record<string, unknown>; // extra or replaced arguments of `done`
  cannot?: Record<string, unknown>; // end with `cannot` instead
  text?: string; // for a question without tools (test-compare)
}
export type PracticeAnswers = (request: PracticeRequest) => PracticeAnswer | null | Promise<PracticeAnswer | null>;

const NOTES = { summary: 'Built from the practice answers.', decisions: [], assumptions: [], exceptions: [], states: {}, questions: [] };

export function defaultPractice(answers: PracticeAnswers): PracticeScript {
  return async (request): Promise<PracticeReply> => {
    const answer = await answers(request);
    const has = (name: string): boolean => request.tools.some((t) => t.name === name);
    if (!request.tools.length) return { text: answer?.text ?? 'yes' };
    const made = request.messages.flatMap((m) => (m.role === 'assistant' ? m.content.filter((c) => c.type === 'toolCall') : []));
    const did = (name: string): boolean => made.some((c) => c.name === name);
    const one = (name: string, args: Record<string, unknown>, text?: string): PracticeReply => ({ ...(text ? { text } : {}), toolCalls: [{ name, arguments: args }] });
    if (!answer) return one('cannot', { reason: 'blocked_by_fault', explanation: 'The practice script has no answer for this task.', tried: 'Asked the answers provider.' });
    if (!made.length && has('glob')) return one('glob', { pattern: '**/*' }, 'I look at my folder first.');
    if (answer.cannot) return one('cannot', answer.cannot);
    const writes = [
      ...(has('write') ? (answer.files ?? []).map((f) => ({ name: 'write', arguments: { path: f.path, content: f.content } })) : []),
      ...(answer.calls ?? []),
    ];
    const key = (c: { name: string; arguments: unknown }): string => JSON.stringify([c.name, c.arguments]);
    // `write` replaces only a file that was read (design 5.3): a write it refused for that is not done, so read and write again
    const unread = new Set(request.messages.flatMap((m) => (m.role === 'toolResult' && m.isError && m.content.some((c) => c.type === 'text' && c.text.includes('stale_file')) ? [m.toolCallId] : [])));
    const before = new Set(made.filter((c) => !unread.has(c.id)).map((c) => key({ name: c.name, arguments: c.arguments })));
    const open = writes.filter((w) => !before.has(key(w)));
    const last = (name: string, path: unknown): number => made.findLastIndex((c) => c.name === name && c.arguments['path'] === path && (name !== 'write' || unread.has(c.id)));
    const first = has('read') ? open.filter((w) => w.name === 'write' && last('write', w.arguments['path']) > last('read', w.arguments['path'])) : [];
    if (first.length) return { text: 'I read what is there before I replace it.', toolCalls: first.map((w) => ({ name: 'read', arguments: { path: w.arguments['path'] } })) };
    if (open.length) return { text: 'I write the files.', toolCalls: open };
    if (has('check') && !did('check')) return one('check', {});
    return one('done', { ...NOTES, ...(answer.done ?? {}) });
  };
}
