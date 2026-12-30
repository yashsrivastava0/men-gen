/** What the app shows where the book leaves something out: fonts with no file, roles with no page, a value that is missing. */
import { describe, expect, it } from 'vitest';
import type { AppModel } from '../../../src/contracts/index.ts';
import { appOutputs, fontProblems } from '../../../src/generators/app/index.ts';
import { model, screen, small } from './model.ts';
import { typeProblems } from './type-check.ts';

const file = (app: AppModel, path: string) => String(appOutputs(app).get(path) ?? '');

describe('fonts', () => {
  it('says which font has no file, and draws with the phone letters instead of a name nobody loaded', () => {
    const app = small();
    expect(fontProblems(app)).toMatchObject([{ code: 'font_missing', family: 'Inter', roles: ['body'] }]);
    expect(file(app, 'frontend/theme/values.ts')).toContain('family: "System"');
    expect(file(app, 'frontend/theme/values.ts')).toContain('// No file for "Inter"');
    expect(file(app, 'shared/generated/look.ts')).toContain('missingFonts: Record<string, string[]> = { Inter: ["body"] }');
    expect(file(app, 'global.css')).toContain('--font-body: system-ui;');
  });

  it('uses the font when the assets hold it, under the title the shell loads it by', () => {
    const app = small();
    app.assets.ast_1 = { file: 'a.ttf', kind: 'font', title: 'INTER', source: '', licence: '', may_ship: 'yes', sha256: '' };
    expect(fontProblems(app)).toEqual([]);
    expect(file(app, 'frontend/theme/values.ts')).toContain('family: "INTER"');
    expect(file(app, 'global.css')).toContain("--font-body: 'INTER';");
  });
});

describe('a role with no page in the model', () => {
  const partial = () => {
    const app = model([screen('SCR-001', 'shop', '/shop', { sign_in: 'either' })]);
    app.roles['ROL-002'] = { name: 'owner', who: [], first_screen: null, main_places: [] };
    return app;
  };

  it('lands on "not built yet", not on the page of another role', () => {
    const routes = file(partial(), 'shared/generated/routes.ts');
    expect(routes).toContain('first: { member: "shop", owner: "not_built_yet" }');
    expect(file(partial(), 'app/__not-built.tsx')).toContain('go.shop({})');
    expect(typeProblems(partial())).toEqual([]);
  });

  it('makes no such page when every role has one', () => {
    expect([...appOutputs(small()).keys()]).not.toContain('app/__not-built.tsx');
  });
});

describe('whenMissingKey', () => {
  it('is the word of the sentence the book quotes, only on a page that needs a value', () => {
    const app = small();
    const says = 'When it was deleted, the page says “This note is gone.” and leads on.';
    app.screens['SCR-001']!.when_missing = says;
    app.screens['SCR-002']!.when_missing = says;
    app.words.en!['home.gone'] = { text: 'This note is gone.', at: '', placeholders: [], by: 'book' };
    app.words.en!['note_show.go.not_found'] = { text: 'This note is gone.', at: '', placeholders: [], by: 'book' };
    const routes = file(app, 'shared/generated/routes.ts');
    expect(routes.match(/whenMissingKey: .*/g)).toEqual(['whenMissingKey: "note_show.go.not_found",']);
  });
});
