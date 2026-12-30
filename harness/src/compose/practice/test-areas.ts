/** Tests of calls, rules and journeys: small, and never a second copy of the tests that code already made. */
import type { AppModel, CallField, CallRecord } from '../../contracts/index.ts';
import { demoSets } from './once.ts';
import { refOf } from './sense.ts';
import { demoPerson, needsOfScreen, stage, type Pick } from './test-stage.ts';
import { file, q, sorted } from './text.ts';
import { answer, type PracticeAnswer } from './types.ts';

export function areaTests(model: AppModel, area: string): PracticeAnswer {
  const [first = '', second = ''] = area.split('/');
  if (first === 'rules') return ruleTests(model);
  if (first === 'journeys') return journeyTests(model, area, second);
  return callTests(model, first === 'calls' ? second : area);
}

function ruleTests(model: AppModel): PracticeAnswer {
  const name = Object.values(model.screens).sort((a, b) => (a.id < b.id ? -1 : 1))[0]?.name ?? '';
  return answer([{
    path: 'tests/rules/gate.test.ts',
    content: file([
      '/** The gate of the app. The examples of the rules have tests made by code. */',
      "import { expect, test } from 'vitest';",
      "import { gate } from '../../shared/rules/gate';",
      '',
      "test('the gate lets a person through where the book says nothing else', () => {",
      `  expect(gate(${q(name)}, null, {})).toBeNull();`,
      '});',
    ]),
  }], 'One test for the gate.');
}

function journeyTests(model: AppModel, area: string, group: string): PracticeAnswer {
  const all = sorted(model.journeys).filter(([, j]) => !model.groups[group] || j.steps.some((x) => model.groups[group]!.screens.includes(x.screen)));
  const walks = all.flatMap(([id, j]) => {
    const start = j.steps.map((x) => model.screens[x.screen]).find((s) => s && !needsOfScreen(model, s.id).some((n) => n.required));
    if (!start) return [];
    const { user } = stage(model, start);
    return [[
      `// ${id}`, `test(${q(`${id} starts on ${start.id}`)}, async ({ world }) => {`, "  await world.load({ base: 'typical' });",
      `  const phone = await world.phone(${user === null ? 'null' : q(user)});`, `  await phone.open(${q(start.name)});`,
      `  expect((await phone.screen()).screen).toBe(${q(start.id)});`, '});',
    ].join('\n')];
  });
  if (!walks.length) return answer([], 'No journey of the book starts on a screen that opens by itself.');
  const up = '../'.repeat(area.split('/').length + 1);
  return answer([{
    path: `tests/${area}/start.spec.ts`,
    content: file(['/** Every journey of the book can begin. The later steps are not walked. */', `import { expect, test } from '${up}runtime/testing';`, '', walks.join('\n\n')]),
  }], `${walks.length} journeys can begin.`, { assumptions: ['A practice journey test opens the first screen only.'] });
}

/** The answers that a call gives before its handler is asked, and the one of a placeholder that is not written yet. */
const NOT_FROM_THE_HANDLER = ['failed', 'not_allowed', 'not_valid', 'signed_out'];

/** A value for one input, from the demo rows the person may see. */
function valueFor(model: AppModel, field: CallField, pick: Pick): unknown {
  const ref = refOf(model, field.ref);
  const found = ref ? (pick(ref.thing) ?? demoSets(model).sets.typical.find((r) => r.thing === ref.thing))?.values[ref.field] : undefined;
  if (found !== undefined && found !== null) return found;
  const today = model.app.story_day;
  const plain: Partial<Record<CallField['type'], unknown>> = {
    date: today, moment: `${today}T09:00:00Z`, time: '09:00', choice: field.choices[0], yes_no: false, whole_number: 1, number: 1, money: 1,
  };
  return plain[field.type] ?? 'Something new';
}

/** The calls of the area a test can prove something with: those that read, else those that need no value and remove nothing. */
function targets(model: AppModel, area: string): [string, CallRecord][] {
  const all = sorted(model.calls).filter(([, c]) => c.area === area);
  const reads = all.filter(([, c]) => c.method === 'GET');
  return reads.length ? reads : all.filter(([, c]) => c.method !== 'DELETE' && !Object.values(c.in).some((f) => f.required && !f.of));
}

function callTests(model: AppModel, area: string): PracticeAnswer {
  const body = targets(model, area).flatMap(([name, c]) => {
    const person = demoPerson(model, c.who);
    const values = Object.fromEntries(c.in_order.filter((k) => c.in[k]?.required && !c.in[k]!.of).map((k) => [k, valueFor(model, c.in[k]!, person.pick)]));
    return [
      `  test(${q(`${c.id} ${name} is answered by the server`)}, async () => {`,
      `    const answer = await world.as(${q(c.sign_in ? person.id : '')}).call(${q(name)}, ${JSON.stringify(values)});`,
      `    expect(${JSON.stringify(NOT_FROM_THE_HANDLER)}).not.toContain(answer.code);`,
      '  });',
    ];
  });
  // an area that only takes things in: its calls are tried by the tests of the screens, and this test says so by waiting
  const waits = [`  test.skip(${q(`calls of ${area}: every one needs what only a screen gives`)}, () => {});`];
  return answer([{
    path: `tests/calls/${area}/calls.test.ts`,
    content: file([
      `/** The calls of ${area} against a running app server with the typical demo rows. */`,
      `import { ${body.length ? 'afterAll, beforeAll, describe, expect, test' : 'describe, test'} } from 'vitest';`,
      ...(body.length ? ["import { startCalls, type CallWorld } from '../../../runtime/testing/calls';"] : []),
      '',
      `describe(${q(`calls of ${area}`)}, () => {`,
      ...(body.length ? ['  let world: CallWorld;', '  beforeAll(async () => { world = await startCalls(); }, 60_000);', '  afterAll(async () => { await world.end(); });', '', ...body] : waits),
      '});',
    ]),
  }], body.length ? `Tests that the calls of ${area} are answered.` : `The calls of ${area} all need values; only the tests of the screens reach them.`);
}
