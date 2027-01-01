/** The practice engine with the real `write` and `read` tools: a file that is there is read before it is replaced. */
import { describe, expect, it } from 'vitest';
import type { ToolName } from '../../../src/contracts/index.ts';
import { defaultPractice } from '../../../src/models/practice/default.ts';
import type { PracticeRequest } from '../../../src/models/practice/model.ts';
import { bench, SCREEN } from '../tools/bench.ts';

/** Plays the worker: asks the script, runs its calls on the tools, hands the results back, until `done`. */
async function play(files: { path: string; content: string }[]) {
  const t = await bench();
  const script = defaultPractice(async () => ({ files }));
  const messages: PracticeRequest['messages'] = [];
  const ran: string[] = [];
  for (let turn = 1; turn <= 8; turn += 1) {
    const reply = await script({ job: 'screen', role: 'screen', task: 'tsk_1', conversation: 'cnv_1', turn, messages, tools: ['glob', 'read', 'write', 'check', 'done'].map((name) => ({ name, description: '', parameters: {} })) });
    const calls = (reply.toolCalls ?? []).map((c, i) => ({ type: 'toolCall' as const, id: `call_${turn}_${i}`, ...c }));
    messages.push({ role: 'assistant', content: calls } as never);
    for (const call of calls) {
      ran.push(call.name);
      if (call.name === 'done') return { t, ran };
      const out = call.name === 'glob' || call.name === 'check' ? { text: 'ok' } : await t.run(call.name as ToolName, call.arguments).catch((e: Error & { code?: string }) => ({ text: `error ${e.code}: ${e.message}`, error: e.code }));
      messages.push({ role: 'toolResult', toolCallId: call.id, toolName: call.name, content: [{ type: 'text', text: out.text }], isError: 'error' in out && Boolean(out.error) } as never);
    }
  }
  return { t, ran };
}

describe('the practice engine', () => {
  it('replaces a file that is already there: it reads it when `write` refuses, and writes again', async () => {
    const { t, ran } = await play([{ path: SCREEN, content: 'four\n' }, { path: 'frontend/screens/SCR-006/Row.tsx', content: 'new\n' }]);
    expect(await t.text(SCREEN)).toBe('four\n');
    expect(ran).toEqual(['glob', 'write', 'write', 'read', 'write', 'check', 'done']);
  });

  it('reads nothing when every file is new', async () => {
    const { ran } = await play([{ path: 'frontend/screens/SCR-006/Row.tsx', content: 'new\n' }]);
    expect(ran).toEqual(['glob', 'write', 'check', 'done']);
  });
});
