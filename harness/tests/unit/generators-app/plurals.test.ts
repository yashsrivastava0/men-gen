/** Plural rules on a phone (M14): the template's polyfill is used, for the app's languages. */
import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dataOutputs } from '../../../src/generators/data/index.ts';
import { small } from './model.ts';

const TEMPLATE = join(import.meta.dirname, '../../../template');

describe('plural rules', () => {
  it('a phone gets them for the languages of the app; a browser has its own', () => {
    const app = small();
    app.app.languages = ['fr-CA', 'hi', 'fr'];
    const out = dataOutputs(app);
    expect(String(out.get('shared/generated/plurals.ts'))).not.toContain('formatjs');
    const native = String(out.get('shared/generated/plurals.native.ts'));
    expect([...native.matchAll(/locale-data\/(\w+)\.js/g)].map((m) => m[1])).toEqual(['fr', 'hi']);
  });

  it('with those imports an engine without Intl.PluralRules counts as the language does', async () => {
    const app = small();
    app.app.languages = ['fr'];
    const imports = [...String(dataOutputs(app).get('shared/generated/plurals.native.ts')).matchAll(/^import '(.+)';$/gm)].map((m) => m[1]!);
    const code = `delete Intl.PluralRules; for (const one of ${JSON.stringify(imports)}) await import(one);
      console.log(typeof Intl.PluralRules, new Intl.PluralRules('fr').select(0), new Intl.PluralRules('fr').select(2));`;
    const said = await new Promise<string>((done) => execFile(process.execPath, ['--input-type=module', '-e', code], { cwd: TEMPLATE, timeout: 60_000 }, (_error, out, err) => done(`${out}${err}`)));
    expect(said.trim()).toBe('function one other');
  });
});
