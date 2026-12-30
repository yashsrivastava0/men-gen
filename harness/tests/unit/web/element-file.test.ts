/** "Tap an element, get its file": the element the user pointed at is found in the app's source (requirement, section 15). */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { demoBuild } from '../../../scripts/demo-build.ts';
import { createWeb, type WebServer } from '../../../src/web/index.ts';

let dir = '';
let web: WebServer;
const at = (screen: string, element: string) => fetch(`${web.url}/api/element?screen=${encodeURIComponent(screen)}&element=${encodeURIComponent(element)}`).then((r) => r.json());

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'element-'));
  const demo = await demoBuild(dir, { config: { live: false, settings: { tests: { min_pass_share: null } } } as never });
  const put = async (path: string, text: string) => {
    await mkdir(dirname(join(demo.paths.live, path)), { recursive: true });
    await writeFile(join(demo.paths.live, path), text);
  };
  await put('frontend/screens/SCR-006/Screen.tsx', `import { Row } from './Row';
export default () => (
  <Screen testID="SCR-006">
    <List testID="SCR-006.tasks" rowID="SCR-006.task_row" />
    <ButtonBase testID={itemId('SCR-006.done', task.id)} />
  </Screen>
);
`);
  await put('frontend/screens/SCR-006/Row.tsx', `export const Row = () => <Press testID={'SCR-006.open'} />;\n`);
  await put('frontend/kit/Bar.tsx', `export const Bar = () => (\n  <Press testID="app.back" />\n);\n`);
  await put('frontend/screens/SCR-007/Screen.tsx', `<Press testID="SCR-007.only_here" />\n`);
  web = await createWeb({ ...demo, port: 0 });
});
afterEach(async () => { await web.stop(); await rm(dir, { recursive: true, force: true }); });

describe('the file of a tapped element', () => {
  it('is the file and line that gives it its test ID, for a row and for a part of an element too', async () => {
    const screen = 'frontend/screens/SCR-006/Screen.tsx';
    expect(await at('SCR-006', 'SCR-006.done:task-1')).toEqual({ file: screen, line: 5 });
    expect(await at('SCR-006', 'SCR-006.done.not_1:task-1')).toEqual({ file: screen, line: 5 });
    expect(await at('SCR-006', 'SCR-006.task_row:task-1')).toEqual({ file: screen, line: 4 });
    expect(await at('SCR-006', 'SCR-006.open')).toEqual({ file: 'frontend/screens/SCR-006/Row.tsx', line: 1 });
    expect(await at('SCR-006', 'app.back')).toEqual({ file: 'frontend/kit/Bar.tsx', line: 2 });
    expect(await at('SCR-006', 'SCR-006')).toEqual({ file: screen, line: 3 });
  });
  it('says nothing when it does not know, and never leaves the app', async () => {
    expect(await at('SCR-006', 'something.else')).toEqual({ file: null });
    expect(await at('SCR-006', 'SCR-007.only_here')).toEqual({ file: null }); // another screen's files are not searched
    expect(await at('../../..', 'SCR-006.done')).toEqual({ file: null });
    expect((await fetch(`${web.url}/ui/preview.js`).then((r) => r.text()))).toContain('/api/element?');
  });
});
