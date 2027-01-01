/** A fresh conversation is told how the one before it left the work (design 6.9). */
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import type { TaskRecord } from '../../../src/contracts/index.ts';
import { handover } from '../../../src/conductor/handover.ts';
import type { Parts } from '../../../src/conductor/parts.ts';
import { handoverText } from '../../../src/context/notes.ts';

it('names the files that stand, the last answer of each check, and what is still to write', async () => {
  const copy = await mkdtemp(join(tmpdir(), 'handover-'));
  await mkdir(join(copy, 'frontend/kit'), { recursive: true });
  await writeFile(join(copy, 'frontend/kit/Card.tsx'), 'one\ntwo');
  await writeFile(join(copy, 'frontend/kit/Chip.tsx'), 'STUB');
  const answer = (toolName: string, text: string) => ({ message: { role: 'toolResult', toolName, content: [{ type: 'text', text }] } });
  const rows = [answer('read', 'a long file'), answer('check', 'check: fail'), answer('look', 'look: 3 pictures'), { message: { role: 'assistant', content: [] } }, answer('check', 'check: pass')];
  const p = { d: {
    state: { transcript: (c: string) => ({ read: async () => (c === 'cnv_1' ? rows : []) }), leases: { covers: (lease: string[], f: string) => lease.some((l) => f.startsWith(l)) } },
    generators: { isStub: (text: string) => text === 'STUB' }, context: { handover: handoverText },
  } } as unknown as Parts;
  const task = {
    role: 'kit', title: 'Building the parts', copy, lease: ['frontend/kit/'], files: [{ path: 'frontend/kit/Card.tsx', action: 'write', sha256: null }],
    conversations: ['cnv_1', 'cnv_2'], tries: {}, seen_revision: 3, outcome: null, brief: {},
  } as unknown as TaskRecord;
  const text = await handover(p, task, 'cnv_1');
  expect(text).toContain('do not read or write again what stands');
  expect(text).toContain('frontend/kit/Card.tsx (2 lines)');
  expect(text).toContain('look: look: 3 pictures\ncheck: check: pass\nStill to write: frontend/kit/Chip.tsx.');
  expect(text).not.toMatch(/check: fail|a long file/);
});
