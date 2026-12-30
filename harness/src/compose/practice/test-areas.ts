/** Tests of calls, rules and journeys: small, and never a second copy of the tests that code already made. */
import type { AppModel } from '../../contracts/index.ts';
import { demoSets } from './once.ts';
import { personThing } from './sense.ts';
import { needsOfScreen, stage } from './test-stage.ts';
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

function callTests(model: AppModel, area: string): PracticeAnswer {
  const person = personThing(model);
  const user = String(demoSets(model).sets.typical.find((r) => r.thing === person)?.values['id'] ?? '');
  const free = sorted(model.calls).filter(([, c]) => c.area === area && !Object.values(c.in).some((f) => f.required && !f.of));
  const body = [
    ...free.filter(([, c]) => c.method === 'GET' && user).flatMap(([name, c]) => [
      `  test(${q(`${c.id} ${name} answers in its own shape`)}, async () => {`,
      `    const answer = await world.as(${q(user)}).call(${q(name)}, {});`,
      `    expect(['', ...${JSON.stringify(Object.keys(c.errors).sort())}]).toContain(answer.code);`,
      '  });',
    ]),
    ...free.filter(([, c]) => c.sign_in).flatMap(([name, c]) => [
      `  test(${q(`${c.id} ${name} is closed for a person who is not signed in`)}, async () => {`,
      `    expect((await world.as('').call(${q(name)}, {})).code).toBe('signed_out');`,
      '  });',
    ]),
  ];
  if (!body.length) return answer([], `The calls of ${area} all need values; only the tests of the screens reach them.`);
  return answer([{
    path: `tests/calls/${area}/calls.test.ts`,
    content: file([
      `/** The calls of ${area} against a running app server with the typical demo rows. */`,
      "import { startCalls, type CallWorld } from '../../../runtime/testing/calls';",
      '',
      `describe(${q(`calls of ${area}`)}, () => {`,
      '  let world: CallWorld;',
      '  beforeAll(async () => { world = await startCalls(); }, 60_000);',
      '  afterAll(async () => { await world.end(); });',
      '',
      ...body,
      '});',
    ]),
  }], `Tests for the calls of ${area} that need no values.`);
}
