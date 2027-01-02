/** The reviewer looks at and reports on the gallery of parts, screen "__kit"; a screen worker may not. */
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import type { LookInput } from '../../../src/contracts/index.ts';
import { look } from '../../../src/tools/look.ts';
import { bench } from './bench.ts';

const png = async (red: number): Promise<string> => (await sharp({ create: { width: 30, height: 30, channels: 3, background: { r: red, g: 0, b: 0 } } }).png().toBuffer()).toString('base64');

const LIST = `kit.Button "Button normal Save"; kit.Button:normal "normal Save"; primary button "Save"; kit.ButtonRow "ButtonRow normal"; kit.Card "${'a long text; with a stop '.repeat(30)}"`;

async function reviewer() {
  const asked: LookInput[] = [];
  const whole = await png(10);
  const part = await png(250);
  const trials = {
    look: async (o: LookInput) => {
      asked.push(o);
      return { ok: true, picture: { mime: 'image/png', base64: whole }, text: `look: the gallery of parts, web-small\nelements: ${LIST}\nconsole: none`, shot: 'shots/__kit/a.png', problems: [], ...(o.element ? { element: { x: 0, y: 0, width: 30, height: 30, picture: part } } : {}) };
    },
  };
  const b = await bench({
    role: { name: 'reviewer', tools: ['look', 'report'] },
    task: { kind: 'review', role: 'reviewer', screen: null, screens: [], brief: { gallery: 'the page of parts', questions: [{ id: '1', text: 'One look?' }] } },
    deps: { trials },
  });
  return { b, asked };
}
const red = async (base64: string): Promise<number> => (await sharp(Buffer.from(base64, 'base64')).raw().toBuffer())[0]!;

describe('the gallery, screen "__kit"', () => {
  it('look takes it, with or without its name, and no starting state', async () => {
    const { b, asked } = await reviewer();
    expect((await b.run('look', { screen: '__kit', full_page: true })).text).toContain('the gallery of parts');
    await b.run('look', { state: 'typical' });
    expect(asked.map((a) => [a.screen, a.state, a.element])).toEqual([['__kit', undefined, undefined], ['__kit', undefined, undefined]]);
  });

  it('part gives a close picture of one part instead of the whole page', async () => {
    const { b, asked } = await reviewer();
    const result = await b.run('look', { screen: '__kit', part: 'Button' });
    expect(asked[0]!.element).toBe('kit.Button');
    expect(await red(result.pictures![0]!.base64)).toBeGreaterThan(200);
  });

  it('a part lists its own elements only, and a list that did not change is not sent again', async () => {
    const { b } = await reviewer();
    const said = async (args: Record<string, unknown>) => (await b.run('look', { screen: '__kit', ...args })).text;
    expect(await said({})).toContain(LIST);
    expect(await said({ part: 'Button' })).toContain('\nelements: kit.Button "Button normal Save"; kit.Button:normal "normal Save"; primary button "Save"\nconsole');
    expect(await said({ dark: true })).toContain('elements: the same as in your last look');
    expect(await said({ words_only: true })).toContain(LIST);
  });

  it('a phone is not offered; asked for all the same, it is the small browser', async () => {
    const { b, asked } = await reviewer();
    await b.run('look', { screen: '__kit', device: 'phone' });
    expect(asked[0]!.device).toBe('web-small');
    expect(JSON.stringify(look.parameters)).not.toContain('"phone"');
  });

  it('report saves a finding about it', async () => {
    const { b } = await reviewer();
    const result = await b.run('report', { question: '1', screen: '__kit', where: 'Button', weight: 'hurts', note: 'Two kinds of main button.' });
    expect(result.text).toContain('finding 1 saved (hurts, __kit)');
    expect(b.findings.map((f) => [f.screen, f.where])).toEqual([['__kit', 'Button']]);
  });

  it('is not a screen worker\'s screen', async () => {
    const b = await bench({ role: { name: 'screen', tools: ['look'] } });
    expect((await b.run('look', { screen: '__kit' })).text).toMatch(/error refused: __kit is not your screen/);
  });
});
