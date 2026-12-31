/** The top of a typed check file: imports, and the helper that finds the first starting state that is there. */
const HELPERS = ['atSmallAndLargeText', 'buttonsReachable', 'enoughContrast', 'everyPartDrawn', 'everyPartNamed', 'inDarkMode', 'lostAnswerIsSafe', 'noBrokenText', 'noInternetSendsNothing', 'noSidewaysScroll', 'nothingCutOff', 'openingWritesNothing', 'refusalIsAnswered', 'standsRefused', 'targetsLargeEnough', 'twoTapsSendOnce'];

export function typedHead(body: string, screen: string, route: string, needs: string[], user: string | null): string {
  const used = HELPERS.filter((n) => body.includes(`${n}(`));
  return `// GENERATED from shared/model/. Do not edit.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test, expect, type Phone, type StartingState, type World } from '../../runtime/testing';
import { ${used.join(', ')} } from '../../runtime/testing/typed';

const NEEDS: string[] = ${JSON.stringify(needs)};
// who a plain data set is opened as: a demo person of the book for a screen that needs a sign-in, else nobody
const USER: string | null = ${JSON.stringify(user)};
// the test writer's states, wherever this file itself lies: the harness runs it from a folder of its own and says where the tests are
const fileOf = (name: string) => join(process.env.MDE_TESTS_DIR ?? join(dirname(test.info().file), '..'), ${JSON.stringify(screen)}, 'states', \`\${name}.json\`);
// "=full" is a plain data set: it needs no file when the screen needs no values
function stateOf(names: string[]): StartingState | null {
  for (const name of names) {
    if (existsSync(fileOf(name))) return JSON.parse(readFileSync(fileOf(name), 'utf8')) as StartingState;
    // the empty set has no rows, so it has nobody to sign in
    if ((name.startsWith('=') || name === 'typical') && NEEDS.length === 0) return { base: name.replace(/^=/, '') as StartingState['base'], user: name === '=empty' ? null : USER };
  }
  return null;
}
const routeValues = (names: string[]): Record<string, unknown> => stateOf(names)?.route?.values ?? {};
async function start(world: World, names: string[], permissions?: Record<string, 'denied' | 'granted'>): Promise<Phone> {
  const state = stateOf(names);
  test.skip(!state, \`did-not-run: no starting state \${names.filter((n) => !n.startsWith('=')).join(' or ')} for ${screen}. Write tests/${screen}/states/\${names[0]}.json.\`);
  await world.load(permissions ? { ...state!, device: { ...state!.device, permissions } } : state!);
  const phone = await world.phone();
  await phone.open(${JSON.stringify(route)}, state!.route?.values ?? {});
  await phone.idle();
  return phone;
}
`;
}
