/** Every app has the four motion styles, also when the book gives fewer (M5). */
import { describe, expect, it } from 'vitest';
import { appOutputs } from '../../../src/generators/app/index.ts';
import { small } from './model.ts';

const style = (name: string, duration_ms: number) => ({ name, what: '', why: '', how_fast: '', duration_ms, easing: 'linear' as const, without_motion: '' });
const motion = (names: [string, number][]) => {
  const app = small();
  app.look.motion = names.map(([name, ms]) => style(name, ms));
  const text = appOutputs(app).get('shared/generated/look.ts') as string;
  return /motion: \{[\s\S]*?\n?\s*\},?\n\};/.exec(text)![0].replace(/\s+/g, ' ');
};

describe('motion styles', () => {
  it('fills in what the look does not give and keeps what it does', () => {
    const line = motion([['confirm', 150], ['press', 100]]);
    expect(line).toContain('confirm: { ms: 150, easing: "linear" }');
    for (const name of ['enter', 'press', 'special']) expect(line).toContain(`${name}: {`);
  });

  it('adds no second special style to a look that names its own', () => {
    const line = motion([['enter', 200], ['press', 90], ['confirm', 300], ['celebrate', 500]]);
    expect(line).toContain('celebrate');
    expect(line).not.toContain('special');
  });
});
