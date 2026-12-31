/** The test writer: one test for the main action of a screen and one for each named failure (design 7.7, 7.8). */
import { neededTests } from '../../checks/checklist.ts';
import type { ActionRecord, AppModel, ScreenModel, TaskRecord } from '../../contracts/index.ts';
import { fullId } from '../../generators/app/ids.ts';
import { kindOf } from './screen-inputs.ts';
import { ScreenScope, Words } from './screen-values.ts';
import { senseOf, targetState } from './sense.ts';
import { areaTests } from './test-areas.ts';
import { stage, type Pick } from './test-stage.ts';
import { file, q, safe, sorted, tail } from './text.ts';
import { answer, type PracticeAnswer, type PracticeFile } from './types.ts';

const MOST_FAILURES = 4;

export function testWriter(model: AppModel, task: TaskRecord): PracticeAnswer {
  if (task.area) return areaTests(model, task.area);
  const ids = [...new Set(task.screen ? [task.screen] : task.screens)].filter((id) => model.screens[id]).sort();
  const files = ids.flatMap((id) => screenTests(model, model.screens[id]!));
  const count = files.reduce((n, f) => n + (f.content.match(/^test\(/gm)?.length ?? 0), 0);
  return answer(files, `${count} necessary tests for ${ids.join(', ')}.`, {
    assumptions: ['A practice test proves that a call is made and that a named failure is told; it does not check the sentences of the book.'],
  });
}

/**
 * What shows that a screen does its work, so that it fails where the parts are only drawn: its main action, else what it
 * reads, else its way on. Null when the sheet has none of these.
 */
export function proofOfWork(model: AppModel, s: ScreenModel): { state: Record<string, unknown>; phone: string; body: string[] } | null {
  const on = stage(model, s);
  const scope = new ScreenScope(model, s);
  const name = ordered(s).find((a) => model.calls[s.actions[a]!.call]?.writes);
  const action = name ? s.actions[name]! : null;
  const typing = action ? typeAll(model, s, scope, action) : null;
  const read = scope.reads[0];
  const jump = ordered(s).find((a) => !s.actions[a]!.call && model.screens[s.actions[a]!.leads_to]);
  let body: string[];
  if (action && typing) {
    const target = touched(model, scope, action, on.pick);
    const id = fullId(s.id, name!);
    body = [...typing, `  await phone.id(${q(target === null ? id : `${id}:${target}`)}).click();`, '  await world.idle();',
      `  const sent = await world.calls(${q(action.call)});`, '  expect(sent.length).toBe(1);', "  expect(sent[0]!.result).toBe('ok');"];
  } else if (read) body = [`  expect((await world.calls(${q(read)})).length).toBeGreaterThan(0);`];
  else if (jump) body = [`  await phone.id(${q(fullId(s.id, jump))}).click();`, '  await phone.idle();', `  expect((await phone.screen()).screen).toBe(${q(s.actions[jump]!.leads_to)});`];
  else return null;
  const state = { base: 'typical', now: `${model.app.story_day}T09:00:00Z`, user: on.user, ...(on.rows ? { rows: on.rows } : {}) };
  return { state, phone: `  const phone = await world.phone(${on.user === null ? 'null' : q(on.user)});\n  await phone.open(${q(s.name)}, ${JSON.stringify(on.values)});`, body };
}

const ordered = (s: ScreenModel): string[] => [...s.order.actions.filter((a) => s.actions[a]), ...Object.keys(s.actions).filter((a) => !s.order.actions.includes(a)).sort()];

function screenTests(model: AppModel, s: ScreenModel): PracticeFile[] {
  const on = stage(model, s);
  const scope = new ScreenScope(model, s);
  const words = new Words(model);
  const name = ordered(s).find((a) => model.calls[s.actions[a]!.call]?.writes);
  const line = Object.keys(s.tests).sort()[0];
  const open = [
    `  await world.load('${s.id}/ready');`,
    `  const phone = await world.phone(${on.user === null ? 'null' : q(on.user)});`,
    `  await phone.open(${q(s.name)}, ${JSON.stringify(on.values)});`,
  ];
  // a stand-in cannot test each line, so its first test names every line that may not be left out
  const needed = neededTests(model, s).map((n) => n.id);
  const tests: string[] = [];
  const add = (id: string, says: string, body: string[]): void => {
    tests.push([`// ${[id, line, ...(tests.length ? [] : needed)].filter(Boolean).join(', ')}`, `test(${q(`${id} ${says}`)}, async ({ world }) => {`, ...open, ...body, '});'].join('\n'));
  };
  if (name) {
    const action = s.actions[name]!;
    const id = fullId(s.id, name);
    const target = touched(model, scope, action, on.pick);
    const typing = typeAll(model, s, scope, action);
    const press = [...(typing ?? []), `  await phone.id(${q(target === null ? id : `${id}:${target}`)}).click();`, '  await world.idle();'];
    if (typing) add(id, `sends ${action.call} once`, [...press, `  const sent = await world.calls(${q(action.call)});`, '  expect(sent.length).toBe(1);', "  expect(sent[0]!.result).toBe('ok');"]);
    let made = 0;
    for (const [f, failure] of sorted(action.failures)) {
      if (!failure.code || failure.code === 'not_valid' || made >= MOST_FAILURES) continue;
      const full = fullId(id, f);
      if (!failure.leads_to && !words.key('', full, failure.says)) continue;
      made += 1;
      add(full, failure.leads_to ? `opens ${failure.leads_to}` : 'is told on the page', [
        `  await world.fail(${q(action.call)}, ${q(failure.code)});`, ...press,
        failure.leads_to ? `  expect((await phone.screen()).screen).toBe(${q(failure.leads_to)});` : `  await expect(phone.id(${q(`${id}.${failure.code}`)})).toBeVisible();`,
      ]);
    }
  }
  const read = scope.reads[0];
  if (!tests.length && read) add(s.id, `asks ${read}`, [`  expect((await world.calls(${q(read)})).length).toBeGreaterThan(0);`]);
  const jump = ordered(s).find((a) => !s.actions[a]!.call && model.screens[s.actions[a]!.leads_to]);
  if (!tests.length && jump) add(fullId(s.id, jump), `opens ${s.actions[jump]!.leads_to}`, [`  await phone.id(${q(fullId(s.id, jump))}).click();`, '  await phone.idle();', `  expect((await phone.screen()).screen).toBe(${q(s.actions[jump]!.leads_to)});`]);
  const part = Object.keys(s.parts).sort()[0];
  if (!tests.length) add(s.id, 'is on the screen', [`  await expect(phone.id(${q(part ? fullId(s.id, part) : s.id)}).first()).toBeAttached();`]);
  const state = { about: `The typical demo rows; ${s.title || s.id} is open.`, base: 'typical', now: `${model.app.story_day}T09:00:00Z`, user: on.user, ...(on.rows ? { rows: on.rows } : {}), route: { name: s.name, values: on.values } };
  // for the check that other data changes what is shown: another demo person, else more rows
  const other = stage(model, s, on.user ?? '');
  const another = on.user !== null && other.user !== null && other.user !== on.user;
  const second = { about: another ? 'Another demo person, with other rows.' : 'The same screen with many more rows.', base: another ? 'typical' : 'full', now: state.now, user: another ? other.user : on.user, route: { name: s.name, values: another ? other.values : on.values } };
  return [
    { path: `tests/${s.id}/states/second.json`, content: `${JSON.stringify(second, null, 2)}\n` },
    { path: `tests/${s.id}/screen.spec.ts`, content: file([`/** ${s.id} ${safe(s.title)}: the necessary tests. */`, "import { expect, test } from '../../runtime/testing';", '', tests.join('\n\n')]) },
    { path: `tests/${s.id}/states/ready.json`, content: `${JSON.stringify(state, null, 2)}\n` },
  ];
}

/** The row whose button is touched, or null for a button of the page itself. */
function touched(model: AppModel, scope: ScreenScope, action: ActionRecord, pick: Pick): string | null {
  const list = [...Object.values(action.sends), ...Object.values(action.hands_over)].map((x) => scope.listOf(x)).find(Boolean);
  if (!list) return null;
  const call = model.calls[action.call]!;
  const thing = senseOf(model, call).thing;
  const not = thing && model.things[thing] ? targetState(model.things[thing]!, action.call, call) : null;
  return String(pick(list.thing, not)?.values['id'] ?? '');
}

/** Types every needed field; null when one of them cannot be typed by a plain test (a date, a choice of rows). */
function typeAll(model: AppModel, s: ScreenModel, scope: ScreenScope, action: ActionRecord): string[] | null {
  const lines: string[] = [];
  const call = model.calls[action.call]!;
  for (const [name, input] of sorted(s.inputs)) {
    const id = fullId(s.id, name);
    const short = tail(id);
    const kind = kindOf(model, s, scope, short, input);
    const sends = Object.values(action.sends).includes(`typed.${short}`) || call.in[short];
    if (!sends || kind.start || kind.field === 'yes_no' || (!input.required && !call.in[short]?.required)) continue;
    if (kind.field === 'choice' && kind.choices[0]) lines.push(`  await phone.id(${q(`${id}:${kind.choices[0]}`)}).click();`);
    else if (['whole_number', 'number', 'money'].includes(kind.field)) lines.push(`  await phone.type(${q(id)}, '1');`);
    else if (['text', 'long_text'].includes(kind.field)) lines.push(`  await phone.type(${q(id)}, ${q(/mail/.test(short) ? 'new@example.com' : 'Something new')});`);
    else return null;
  }
  return lines;
}
