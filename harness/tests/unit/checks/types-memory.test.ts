/** A build makes hundreds of work copies: the type checker may keep the files of the few it is warm on, no more. */
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { TypeChecks } from '../../../src/checks/steps/types.ts';

it('drops the parsed files of a copy it is no longer warm on', () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'types-')));
  const template = join(dir, 'template');
  mkdirSync(template);
  writeFileSync(join(template, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, types: [], lib: ['es2024'] }, include: ['**/*.ts'] }));
  const types = new TypeChecks(template);
  const kept = (): number => (types as unknown as { own: Map<string, unknown> }).own.size;
  for (let i = 1; i <= 6; i += 1) {
    const copy = join(dir, `copy-${i}`);
    mkdirSync(copy);
    writeFileSync(join(copy, 'a.ts'), `export const a = ${i};\n`);
    expect(types.run(copy, null)).toEqual({ problems: [], elsewhere: 0 });
  }
  expect(kept()).toBe(3); // one file each, of the three copies it is warm on
  expect(types.run(join(dir, 'copy-1'), null)).toEqual({ problems: [], elsewhere: 0 }); // a dropped copy is read again
  expect(kept()).toBe(3);
  rmSync(dir, { recursive: true, force: true });
});
