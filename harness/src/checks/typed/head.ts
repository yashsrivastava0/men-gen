// the first of these worlds that shows the button; else the first there is (a step on the screen may bring it)
const START_AT = `async function startAt(world: World, button: string, names: string[]): Promise<Phone> {
  for (const name of names) {
    if (!stateOf([name])) continue;
    const phone = await start(world, [name]);
    if ((await phone.id(button).count()) > 0) return phone;
  }
  return start(world, names);
}
`;

// Brings a button to where it can be pressed: what it sends is typed, and what has to be pressed first is pressed.
// A button that is there but grey, while a field it sends is not there yet, waits for an earlier step too.
const READY = `type Fill = [id: string, text: string];
async function fill(phone: Phone, fills: Fill[]): Promise<void> {
  for (const [id, text] of fills) if ((await phone.id(id).count()) > 0) await phone.type(id, text === '@email' ? address : text);
}
async function pressable(phone: Phone, at: string, fills: Fill[]): Promise<boolean> {
  if ((await phone.id(at).count()) === 0) return false;
  let whole = true;
  for (const [id] of fills) if ((await phone.id(id).count()) === 0) whole = false;
  if (whole) return true;
  await fill(phone, fills);
  return phone.id(at).first().isEnabled();
}
async function ready(phone: Phone, at: string, fills: Fill[], steps: [string, Fill[]][]): Promise<void> {
  for (const [step, first] of steps) {
    if (await pressable(phone, at, fills)) break;
    if ((await phone.id(step).count()) === 0) continue;
    await fill(phone, first);
    if (!(await phone.id(step).first().isEnabled())) continue;
    await phone.id(step).first().click();
    await phone.idle();
  }
  await fill(phone, fills);
}
`;

/** The top of a typed check file: imports, and the helper that finds the first starting state that is there. */
const HELPERS = ['atSmallAndLargeText', 'buttonsReachable', 'enoughContrast', 'everyPartDrawn', 'everyPartNamed', 'inDarkMode', 'inReachWithKeyboard', 'lostAnswerIsSafe', 'noBrokenText', 'noInternetSendsNothing', 'noSidewaysScroll', 'nothingCutOff', 'openingWritesNothing', 'refusalIsAnswered', 'standsRefused', 'targetsLargeEnough', 'twoTapsSendOnce'];

export function typedHead(body: string, screen: string, route: string, needs: string[], user: string | null, address: string): string {
  const used = HELPERS.filter((n) => body.includes(`${n}(`));
  const readies = body.includes('await ready(');
  return `// GENERATED from shared/model/. Do not edit.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test, expect, type Phone, type StartingState, type World } from '../../runtime/testing';
import { ${used.join(', ')} } from '../../runtime/testing/typed';

const NEEDS: string[] = ${JSON.stringify(needs)};
// who a plain data set is opened as: a demo person of the book for a screen that needs a sign-in, else nobody
const USER: string | null = ${JSON.stringify(user)};
${readies ? `// what "@email" is typed as: an address of the loaded state, else one of the book's people
let address = ${JSON.stringify(address)};
` : ''}// the test writer's states, wherever this file itself lies: the harness runs it from a folder of its own and says where the tests are
const fileOf = (name: string) => join(process.env.MDE_TESTS_DIR ?? join(dirname(test.info().file), '..'), ${JSON.stringify(screen)}, 'states', \`\${name}.json\`);
const read = (name: string): StartingState => JSON.parse(readFileSync(fileOf(name), 'utf8')) as StartingState;
// "=full" is a plain data set and needs no file of its own. A screen opened with values is opened with those of its
// everyday world, which the test writer wrote
function stateOf(names: string[]): StartingState | null {
  for (const name of names) {
    if (existsSync(fileOf(name))) return read(name);
    if (!name.startsWith('=') && !(name === 'typical' && NEEDS.length === 0)) continue;
    const base = name.replace(/^=/, '') as StartingState['base'];
    const everyday = NEEDS.length > 0 && existsSync(fileOf('typical')) ? read('typical') : null;
    if (everyday && base === 'typical') return everyday;
    // the empty set has no rows, so it has nobody to sign in
    if (NEEDS.length === 0 || everyday) return { base, user: base === 'empty' ? null : USER, ...(everyday?.route ? { route: everyday.route } : {}) };
  }
  return null;
}
const routeValues = (names: string[]): Record<string, unknown> => stateOf(names)?.route?.values ?? {};
async function start(world: World, names: string[], permissions?: Record<string, 'denied' | 'granted'>): Promise<Phone> {
  const state = stateOf(names);
  // the test writer may not finish without the worlds of these checks (checks/tests-lint). One that has no file is a
  // mode that only a touch reaches, which a written test covers: listed as not run, and it does not hold the screen back
  const written = NEEDS.length === 0 || existsSync(fileOf('typical'));
  test.skip(!state, \`\${written ? 'skipped, ' : ''}did-not-run: no starting state \${names.filter((n) => !n.startsWith('=')).join(' or ')} for ${screen}. Write tests/${screen}/states/\${names[0]}.json.\`);
${readies ? `  const own = Object.values(state!.rows ?? {}).flat().map((row) => row['email']).find((v) => typeof v === 'string');
  if (typeof own === 'string') address = own;
` : ''}  await world.load(permissions ? { ...state!, device: { ...state!.device, permissions } } : state!);
  const phone = await world.phone();
  await phone.open(${JSON.stringify(route)}, state!.route?.values ?? {});
  await phone.idle();
  return phone;
}
${body.includes('await startAt(') ? START_AT : ''}${readies ? READY : ''}`;
}
