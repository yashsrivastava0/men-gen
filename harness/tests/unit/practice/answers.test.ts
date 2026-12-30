/** The practice answers: they parse, stay in the lease, carry the book's IDs, leave no stub and are the same twice. */
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { practiceAnswers } from '../../../src/compose/practice/index.ts';
import { createAppModelStore } from '../../../src/app-model/index.ts';
import { idsOf } from '../../../src/generators/app/ids.ts';
import { isStub } from '../../../src/generators/app/stub.ts';
import { lookProblems } from '../../../src/generators/app/contrast.ts';
import { NEVER_WRITE, roleOf } from '../../../src/roles/index.ts';
import { models, task, tasksOf } from './models.ts';

const all = await models();

it('has a model to prove the answers on', () => { expect(all.length).toBeGreaterThan(0); });

function faultsOf(path: string, text: string): string[] {
  if (path.endsWith('.json')) { JSON.parse(text); return []; }
  const made = ts.transpileModule(text, { fileName: path, reportDiagnostics: true, compilerOptions: { target: ts.ScriptTarget.ESNext, jsx: ts.JsxEmit.Preserve } });
  return (made.diagnostics ?? []).map((d) => `${path}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')} at ${text.slice(Math.max(0, (d.start ?? 0) - 60), (d.start ?? 0) + 40)}`);
}

describe.each(all)('practice answers for %s', (_name, model) => {
  const tasks = tasksOf(model);
  const made = tasks.map((t) => ({ t, a: practiceAnswers(model, t) }));

  it('every file parses as TypeScript (code rule 1)', () => {
    expect(made.flatMap(({ a }) => a.files.flatMap((f) => faultsOf(f.path, f.content)))).toEqual([]);
  });

  it('every file stays inside the lease of its role (design 5.2)', () => {
    const outside = made.flatMap(({ t, a }) => {
      const lease = roleOf(t.role).lease(t);
      return a.files.filter((f) => !lease.some((p) => (p.endsWith('/') ? f.path.startsWith(p) : f.path === p)) || NEVER_WRITE.some((p) => f.path.startsWith(p))).map((f) => `${t.role}: ${f.path}`);
    });
    expect(outside).toEqual([]);
  });

  it('gives the same bytes twice', () => {
    const other = structuredClone(model);
    expect(tasks.map((t) => practiceAnswers(other, t))).toEqual(made.map(({ a }) => a));
  });

  it('leaves no stub behind (PLAN section 5)', () => {
    expect(made.flatMap(({ a }) => a.files.filter((f) => isStub(f.content)).map((f) => f.path))).toEqual([]);
  });

  it('every screen carries each part, input and button by its book ID (design 7.12)', () => {
    const missing = Object.values(model.screens).flatMap((s) => {
      const text = practiceAnswers(model, task({ role: 'screen', kind: 'screen', screen: s.id })).files[0]!.content;
      const ids = idsOf(s);
      return [ids.root, ...ids.parts, ...ids.inputs, ...ids.actions].filter((id) => !text.includes(`"${id}"`) && !text.includes(`'${id}'`));
    });
    expect(missing).toEqual([]);
  });

  it('every call area gets a test file with its own imports: done refuses a test writer with nothing, and Vitest has no globals here (design 7.7)', () => {
    for (const area of new Set(Object.values(model.calls).map((c) => c.area))) {
      const { files } = practiceAnswers(model, task({ role: 'test-writer', kind: 'tests', area: `calls/${area}` }));
      expect(files.map((f) => f.path)).toEqual([`tests/calls/${area}/calls.test.ts`]);
      expect(files[0]!.content).toContain("from 'vitest';");
      // the wrapper answers these before the handler: a test that expects one passes on an empty handler (B9)
      expect(files[0]!.content).not.toContain('not signed in');
    }
  });

  it('a part the shell takes as the bar of the main places draws the places it is given (MainPlaces.tsx)', () => {
    const files = practiceAnswers(model, task({ role: 'kit', kind: 'kit' })).files;
    for (const bar of files.filter((f) => /frontend\/kit\/(PlaceBar|Bar)\.tsx$/.test(f.path))) {
      expect(bar.content).toContain('<base.Bar places={places} onGo={onGo}');
    }
  });

  it('every call of the model has a handler that answers with each required output', () => {
    const areas = [...new Set(Object.values(model.calls).map((c) => c.area))].sort();
    const files = areas.flatMap((area) => practiceAnswers(model, task({ role: 'calls', kind: 'calls', area })).files);
    expect(files.map((f) => f.path).sort()).toEqual(Object.entries(model.calls).map(([n, c]) => `shared/calls/${c.area}/${n}.ts`).sort());
    const missing = files.flatMap((f) => {
      const name = f.path.split('/').at(-1)!.replace('.ts', '');
      return Object.entries(model.calls[name]!.out).filter(([, o]) => o.required && !o.with_error && !o.of).map(([key]) => key).filter((key) => !new RegExp(`\\b${key}:`).test(f.content)).map((key) => `${name}.${key}`);
    });
    expect(missing).toEqual([]);
  });

  it('the look can be read after the art director, and its operation changes the model (design 7.13)', () => {
    const { modelOps } = practiceAnswers(model, task({ role: 'art-director', kind: 'art-direction' }));
    expect(modelOps).toHaveLength(1); // `done` refuses an art director whose look is unchanged, so one operation is always made
    const result = createAppModelStore().apply(model, modelOps, { actor: 'art-director', by: 'art-director', add_only: false, user_change: false });
    expect(result.ok && result.applied.length).toBe(1);
    expect(result.ok ? lookProblems(result.model.look).filter((p) => p.code === 'contrast') : result.why).toEqual([]);
    // once it is applied, no second operation is asked for, or the script would go on for ever
    expect(practiceAnswers(model, task({ role: 'art-director', kind: 'art-direction', model_ops: modelOps })).modelOps).toEqual([]);
  });

  it('a wish that gives both texts becomes one operation; any other wish changes nothing and says so', () => {
    const language = model.app.languages[0]!;
    const [, word] = Object.entries(model.words[language]!).find(([, w]) => !w.placeholders.length && /^[\w ]+$/.test(w.text))!;
    const yes = practiceAnswers(model, task({ role: 'editor', kind: 'change', brief: { wish: `change "${word.text}" to "Other words"` } }));
    expect(yes.modelOps).toHaveLength(1);
    const no = practiceAnswers(model, task({ role: 'editor', kind: 'change', brief: { wish: 'make it nicer' } }));
    expect([no.files, no.modelOps]).toEqual([[], []]);
    expect(no.done.questions).not.toEqual([]);
  });

  it('a reviewer without eyes never says that a screen is good', () => {
    const { done } = practiceAnswers(model, task({ role: 'reviewer', kind: 'review', screens: Object.keys(model.screens), brief: { questions: ['first look'] } }));
    expect(done.decisions).toEqual(['first look: not judged, a practice model cannot see.']);
  });
});
