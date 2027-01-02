/** The writer of an area of calls starts with its types, its tables and who is signed in, and need not search for them. */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { expect, it } from 'vitest';
import { forCalls, whoIsSignedIn } from '../../../src/context/call-task.ts';
import { signature } from '../../../src/context/records.ts';
import type { TaskRecord } from '../../../src/contracts/index.ts';
import { referenceModel } from '../checks/model.ts';

const task = (o: object) => ({ role: 'calls', area: 'tools', screens: [], brief: {}, ...o }) as unknown as TaskRecord;

it('shows the types of its calls and tables, without what only the runtime reads', async () => {
  const app = await mkdtemp(join(tmpdir(), 'mde-call-task-'));
  const put = async (file: string, text: string) => { await mkdir(dirname(join(app, file)), { recursive: true }); await writeFile(join(app, file), text); };
  await put('shared/generated/calls/tools.ts', "// GENERATED from shared/model/. Do not edit.\nimport type { CallSpec } from '../../../runtime/contract';\n\nexport interface Types { borrowTool: { in: { tool_id: string } } }\n\nexport const calls: Record<'borrowTool', CallSpec> = { borrowTool: { timeLimitMs: 1 } };\n");
  await put('shared/generated/types/Tool.ts', "import type { IdOf } from './ids';\n\nexport interface Tool { id: IdOf<'Tool'> }\n\nexport type ToolId = import('./ids').IdOf<'Tool'>;\n");
  const text = (await forCalls(task({}), referenceModel(), app)).join('\n');

  expect(text).toContain('borrowTool: { in: { tool_id: string } }');
  expect(text).toContain('export interface Tool {');
  expect(text).not.toMatch(/timeLimitMs|import type|ToolId/);
  expect(await forCalls(task({ role: 'rules', area: null }), referenceModel(), app)).toEqual([]);
  await rm(app, { recursive: true, force: true });
});

it('says of which thing the signed-in person is a row, and what gives the role when the thing does not', () => {
  const model = structuredClone(referenceModel());
  const text = (name: string) => ({ name, type: 'text', refers_to: '' });
  model.things['Phone'] = { fields: { id: { name: 'id', type: 'id' }, is_caretaker: { name: 'is_caretaker', type: 'yes_no' }, name: text('name') }, field_order: ['id', 'is_caretaker', 'name'] } as never;
  model.shared['me'] = { fields: { id: { refers_to: 'Phone' } } } as never;
  model.roles = { 'ROL-001': { name: 'Flat' }, 'ROL-002': { name: 'Caretaker' } } as never;
  for (const call of Object.values(model.calls)) call.sign_in = true;

  expect(whoIsSignedIn(model)).toContain("tx.get('Phone', me.userId)");
  expect(whoIsSignedIn(model)).toContain('`me.role` is one of Flat, Caretaker, read from is_caretaker of the row.');
  for (const call of Object.values(model.calls)) call.sign_in = false;
  expect(whoIsSignedIn(model)).toBe('');
});

it('says "row" where an answer is the whole row, and the ID where it is one: the words of the types the handler gets', () => {
  const field = (ref: string, of = '') => ({ type: 'reference', book_type: 'reference', required: true, many: false, ref, of, choices: [], means: '', with_error: '' });
  const model = structuredClone(referenceModel());
  const call = model.calls['borrowTool']!;
  call.out = { tool: field('Tool.id'), lent: field('Tool.id'), slot: { ...field('', ''), type: 'record', book_type: 'list' }, 'slot.tool': field('Tool.id', 'slot') } as never;
  call.out_order = ['tool', 'lent', 'slot', 'slot.tool'];

  expect(signature(model, 'borrowTool')).toContain('-> { tool: Tool row, lent: Tool.id, slot: record {tool: Tool.id} }');
});
