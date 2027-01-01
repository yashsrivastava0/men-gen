/** One special moment on each main journey (M5), checked on the files a worker writes. */
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { mainJourneys, momentProblems, momentScreen } from '../../../src/checks/moments.ts';
import { screenFile } from '../../../src/compose/practice/screen.ts';
import type { AppModel, JourneyRecord } from '../../../src/contracts/index.ts';
import { referenceModel } from './model.ts';

const journey = (name: string, screens: string[]): JourneyRecord => ({
  name, who: ['ROL-001'], starts: '', left_half_way: '', others_see: '', done_when: [], branches: [],
  steps: screens.map((screen) => ({ screen, action: '', does: '', hands_over: '', worries: '' })),
});

function app(files: Record<string, string>): { model: AppModel; dir: string } {
  const model = referenceModel();
  model.journeys = { 'FLW-001': journey('First booking', ['SCR-002', 'SCR-003']), 'FLW-002': journey('Cancel', ['SCR-004']) };
  model.look.motion = ['enter', 'press', 'confirm', 'special'].map((name) => ({ name, what: '', why: '', how_fast: '', duration_ms: 200, easing: 'ease-out', without_motion: '' }));
  const dir = mkdtempSync(join(tmpdir(), 'moments-'));
  for (const [path, text] of Object.entries(files)) { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), text); }
  return { model, dir };
}
const check = (a: { model: AppModel; dir: string }, screens = ['SCR-002', 'SCR-003', 'SCR-004']) => momentProblems(a.model, a.dir, new Set(screens),
  async (path) => { try { return readFileSync(join(a.dir, path), 'utf8'); } catch { return null; } }, (text) => /^export const isStub = true\b/m.test(text));

const PLAIN = 'export default function Screen() { return <Appear motion="enter"><Txt>done</Txt></Appear>; }\n';
const main = 'frontend/screens/SCR-003/Screen.tsx';

describe('the special moment', () => {
  it('belongs to where the first journey of a role comes true', () => {
    const { model } = app({});
    expect(mainJourneys(model).map(([id]) => id)).toEqual(['FLW-001']);
    expect(momentScreen(model, model.journeys['FLW-001']!)).toBe('SCR-003');
  });

  it('is asked for on that screen when nothing on the journey has it', async () => {
    const problems = await check(app({ [main]: PLAIN, 'frontend/screens/SCR-002/Screen.tsx': PLAIN }));
    expect(problems.map((p) => [p.check, p.file, p.screen])).toEqual([['BK-moment', main, 'SCR-003']]);
    expect(problems[0]!.message).toContain('motion="special"');
  });

  it('is written by the practice worker on that screen only', () => {
    const { model } = app({});
    expect(screenFile(model, model.screens['SCR-003']!).content).toContain('<Appear motion="special">');
    expect(screenFile(model, model.screens['SCR-002']!).content).not.toContain('special');
  });

  it.each([
    ['on the screen', { [main]: PLAIN.replace('motion="enter"', "motion={arrived ? 'special' : 'enter'}") }],
    ['on an earlier screen of the journey', { [main]: PLAIN, 'frontend/screens/SCR-002/Screen.tsx': PLAIN.replace('motion="enter"', 'motion="special"') }],
    ['in a part of the app the screen takes', { [main]: "import { Done, Txt } from '@kit';\nexport default function Screen() { return <Done />; }\n", 'frontend/kit/Done.tsx': 'export function Done() { useMotion(\'special\'); return null; }\n' }],
  ])('counts %s', async (_where, files) => {
    expect(await check(app(files))).toEqual([]);
  });

  it('waits for the screen to be built, and is silent on a check of other screens', async () => {
    expect(await check(app({ [main]: 'export const isStub = true;\n' }))).toEqual([]);
    expect(await check(app({ [main]: PLAIN }), ['SCR-002'])).toEqual([]);
  });
});
