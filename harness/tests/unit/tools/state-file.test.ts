/** A starting state whose meaning is clear is put in order as it is written; the check shows the form of what is not (live build 1). */
import { expect, it } from 'vitest';
import { stateProblems } from '../../../src/checks/state-shape.ts';
import { isStateFile, stateFile } from '../../../src/tools/lib/state-file.ts';
import { referenceModel } from '../checks/model.ts';

const model = referenceModel();
const right = (o: object) => JSON.parse(stateFile(JSON.stringify({ base: 'typical', ...o }))!.text) as Record<string, unknown>;

it('takes delay, fail, rows and route in the forms the live writers gave them', () => {
  expect(right({ delay: { listTools: 10_000 } })['delay']).toEqual([{ call: 'listTools', ms: 10_000 }]);
  expect(right({ delay: ['listTools'] })['delay']).toEqual([{ call: 'listTools', ms: 8000 }]);
  expect(right({ fail: { getTool: 'not_found' } })['fail']).toEqual([{ call: 'getTool', code: 'not_found' }]);
  expect(right({ fail: { call: 'getTool', code: '' } })['fail']).toEqual([{ call: 'getTool', code: '' }]);
  expect(right({ rows: { Tool: { 'tool-x': { name: 'X' } } } })['rows']).toEqual({ Tool: [{ id: 'tool-x', name: 'X' }] });
  expect(right({ rows: { Tool: { id: 'tool-x', name: 'X' } } })['rows']).toEqual({ Tool: [{ id: 'tool-x', name: 'X' }] });
  expect(right({ route: 'tool' })['route']).toEqual({ name: 'tool' });
  const { text, said } = stateFile(JSON.stringify({ base: 'typical', delay: { listTools: 1 } }))!;
  expect(stateProblems(text, model)).toEqual([]);
  expect(said).toContain('"delay": [{"call":"listTools","ms":1}]');
});
it('leaves a right file and a broken one as they are', () => {
  expect(stateFile(JSON.stringify({ base: 'typical', delay: [{ call: 'listTools', ms: 1 }], rows: { Tool: [{ id: 'a' }] } }))).toBeNull();
  expect(stateFile('{ not json')).toBeNull();
  expect(isStateFile('tests/SCR-003/states/loading.json')).toBe(true);
  expect(isStateFile('tests/SCR-003/other.json')).toBe(false);
});
it('the check shows how a wrong part is written', () => {
  expect(stateProblems('{"base":"typical","delay":7}', model)).toEqual(['"delay" is not in its form. Write "delay": [{ "call": "<call>", "ms": 8000 }].']);
  expect(stateProblems('{"base":"typical","slow":[]}', model)[0]).toContain('There is no "slow" in a starting state. It may hold: about, base,');
});
