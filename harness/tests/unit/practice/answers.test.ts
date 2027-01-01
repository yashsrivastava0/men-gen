/** The practice answers: they parse, stay in the lease, carry the book's IDs, leave no stub and are the same twice. */
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { practiceAnswers } from '../../../src/compose/practice/index.ts';
import { senseOf } from '../../../src/compose/practice/sense.ts';
import { dated } from '../../../src/compose/practice/test-areas.ts';
import type { AppModel, CallRecord } from '../../../src/contracts/index.ts';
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

  // A thin book says what happens to a lost answer and writes no sentence for it, and the screen tests still look for one.
  it('a button still says something when the app has no sentence for a lost answer or for no internet', () => {
    const silent = structuredClone(model);
    const words = silent.words[silent.app.languages[0]!]!;
    for (const key of Object.keys(words)) if (/\.(answer_lost|no_internet)(_\d+)?$/.test(key)) delete words[key];
    const found = Object.values(silent.screens).flatMap((s) => Object.values(s.actions).filter((a) => a.call && a.answer_lost && a.no_internet).map(() => s))
      .map((s) => practiceAnswers(silent, task({ role: 'screen', kind: 'screen', screen: s.id })))
      .find((a) => !a.cannot);
    if (!found) return;
    expect(found.files[0]!.content).toMatch(/answer_lost: ['"]/);
    expect(found.files[0]!.content).toMatch(/no_internet: ['"]/);
  });

  it('every screen carries each part, input and button by its book ID (design 7.12)', () => {
    const missing = Object.values(model.screens).flatMap((s) => {
      const text = practiceAnswers(model, task({ role: 'screen', kind: 'screen', screen: s.id })).files[0]!.content;
      const ids = idsOf(s);
      return [ids.root, ...ids.parts, ...ids.inputs, ...ids.actions].filter((id) => !text.includes(`"${id}"`) && !text.includes(`'${id}'`));
    });
    expect(missing).toEqual([]);
  });

  // The gate refuses a test that passes on a screen where nothing works: "after the press one is still here" does.
  it('no written test expects that a press leaves one on the screen it began on', () => {
    const idle = Object.values(model.screens).flatMap((s) => practiceAnswers(model, task({ role: 'test-writer', kind: 'tests', screen: s.id })).files
      .flatMap((f) => (f.content.includes(` opens ${s.id}'`) ? [f.path] : [])));
    expect(idle).toEqual([]);
  });

  // A screen with modes is written too (it draws all of them): a practice build of placeholders proves nothing after the screens.
  it('only a screen with a label nobody wrote is left to a real model, and a screen with modes says what it does about them', () => {
    const wrong = Object.values(model.screens).filter((s) => {
      const answered = practiceAnswers(model, task({ role: 'screen', kind: 'screen', screen: s.id }));
      const unnamed = !answered.cannot && /label=\{'/.test(answered.files[0]!.content);
      const unsaid = Object.keys(s.modes).length > 0 && !answered.done.assumptions?.some((a) => a.includes('all its modes'));
      return unnamed || unsaid;
    });
    expect(wrong.map((s) => s.id)).toEqual([]);
  });

  it('a screen with modes is written, not given up', () => {
    const screen = Object.values(model.screens)[0]!;
    const withModes = structuredClone(model);
    withModes.screens[screen.id]!.inputs = {}; // a field nobody wrote a label for is another matter
    withModes.screens[screen.id]!.modes = { early: { when: 'the day has not come' }, late: { when: 'the day is past' } };
    expect(practiceAnswers(withModes, task({ role: 'screen', kind: 'screen', screen: screen.id })).cannot).toBeUndefined();
  });

  it('a field with no label of its own takes the words of the part the book names as its prompt', () => {
    const screen = Object.values(model.screens)[0]!;
    const asked = structuredClone(model);
    const lang = asked.app.languages[0] ?? 'en';
    asked.words[lang]!['practice.paste_prompt'] = { text: 'Paste the link here.', at: `${screen.id}.paste_prompt`, placeholders: [] } as never;
    asked.screens[screen.id]!.parts = { ...screen.parts, paste_prompt: { what: 'Belongs to pasted.', says: 'Paste the link here.', word: 'practice.paste_prompt', sources: [], format: '', missing: '', longest: '', modes: [], in_place_of: '', rules: [], by: 'book' } };
    asked.screens[screen.id]!.inputs = { pasted: { label: '', word: '', what: 'The link; with paste_prompt.', type: 'text', required: false, limits: '', starts_as: '', when_wrong: '', kept: '', writes: '', by: 'book' } };
    const answered = practiceAnswers(asked, task({ role: 'screen', kind: 'screen', screen: screen.id }));
    expect(answered.cannot).toBeUndefined();
    expect(answered.files[0]!.content).toContain("label={say('practice.paste_prompt')}");
  });

  it('a demo row that is copied keeps every unique rule, so the full set can be loaded', () => {
    const [file] = practiceAnswers(model, task({ role: 'data', kind: 'data' })).files;
    const rows = [...file!.content.matchAll(/\{ thing: "?'?(\w+)'?"?, values: (\{.*\}) \},/g)].map((m) => ({ thing: m[1]!, values: JSON.parse(m[2]!) as Record<string, unknown> }));
    const twice = rows.flatMap((row, i) => model.things[row.thing]!.unique.filter((rule) => !rule.when && rows.some((other, j) => j < i && other.thing === row.thing
      && rule.fields.every((f) => row.values[f] !== null && other.values[f] === row.values[f]))).map((rule) => `${row.thing} ${rule.fields.join('+')} ${String(row.values['id'])}`));
    expect(twice).toEqual([]);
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

  it('an area where every call needs a value, as signing in does, still has a test that runs: the lint refuses a skipped one', () => {
    const area = Object.values(model.calls)[0]!.area;
    const signingIn = structuredClone(model);
    for (const call of Object.values(signingIn.calls).filter((c) => c.area === area)) {
      call.method = 'POST';
      call.in = { email: { type: 'text', book_type: 'email', required: true, many: false, ref: '', of: '', means: '', with_error: '', choices: [] } };
      call.in_order = ['email'];
    }
    const [file] = practiceAnswers(signingIn, task({ role: 'test-writer', kind: 'tests', area: `calls/${area}` })).files;
    expect(file!.content).not.toMatch(/\.(skip|todo|only)\b/);
    expect(file!.content.match(/^\s*test\(/gm)?.length).toBeGreaterThan(0);
  });

  // the shell takes a part as the bar only with the mark `drawsPlaces` (runtime/shell/bar-parts.ts), not by its name
  it('no practice part claims to draw the main places, so the ready bar stands and every place can be touched', () => {
    const files = practiceAnswers(model, task({ role: 'kit', kind: 'kit' })).files;
    expect(files.filter((f) => f.content.includes('drawsPlaces')).map((f) => f.path)).toEqual([]);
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
    // a task's own questions are {id, text}, as the gallery review gives them: `done` matches a verdict by its id
    const review = task({ role: 'reviewer', kind: 'review', screens: Object.keys(model.screens), brief: { questions: [{ id: '1', text: 'first look' }] } });
    const verdictsOf = (done: object) => (done as { verdicts?: unknown[] }).verdicts;
    const { done } = practiceAnswers(model, review);
    expect(done.decisions).toEqual(['1: not judged, a practice model cannot see.']);
    expect(verdictsOf(done)).toEqual([{ question: '1', answer: 'not_seen', note: 'A practice model cannot see.' }]);
    // the usual nine when the task brings none: `done` refuses a review that leaves one out
    expect(verdictsOf(practiceAnswers(model, task({ role: 'reviewer', kind: 'review', screens: [] })).done)).toHaveLength(9);
  });
});

describe('what a call does, read from its shape (design 7.7)', () => {
  const field = (ref: string) => ({ ref, of: '', type: 'id', many: false, with_error: '' });
  const thing = { fields: {}, field_order: [] };
  const small = { things: { Booking: thing, GymClass: thing }, calls: {}, roles: {} } as unknown as AppModel;
  const call = (path: string, out: Record<string, unknown>) => ({ method: 'POST', path, writes: true, in: { class_id: field('GymClass.id') }, out }) as unknown as CallRecord;

  it('a POST under one thing that answers the ID of another makes one of those, else it changes the one in the path', () => {
    expect(senseOf(small, call('/classes/{class_id}/bookings', { booking_id: field('Booking.id') }))).toEqual({ kind: 'add', thing: 'Booking', idInput: null });
    expect(senseOf(small, call('/classes/{class_id}/cancel', { booking_id: field('Booking.id') }))).toMatchObject({ kind: 'change', thing: 'GymClass' });
    expect(senseOf(small, call('/classes/{class_id}', {}))).toMatchObject({ kind: 'change', thing: 'GymClass' });
  });
  it('a demo value written as a distance from the story day is sent as that day or moment, never as it is written', () => {
    expect([dated('@day+5', '2026-12-31'), dated('@moment-1T18:30', '2026-12-31'), dated('@moment+0', '2026-12-31'), dated('box-1', '2026-12-31')]).toEqual(['2027-01-05', '2026-12-30T18:30:00Z', '2026-12-31T00:00:00Z', 'box-1']);
  });
});

describe('a practice journey test (design 7.7: it must fail where nothing works)', () => {
  it('walks only its own journey and asserts that something happens, not only that a screen opened', async () => {
    for (const [, model] of await models()) {
      // every journey gets one: a test writer that writes nothing is refused, and the build would stand
      for (const id of Object.keys(model.journeys)) {
        const [file] = practiceAnswers(model, task({ role: 'test-writer', kind: 'journey-tests', area: `journeys/${id}` })).files;
        expect([id, file?.path]).toEqual([id, `tests/journeys/${id}/start.spec.ts`]);
        if (!file) continue;
        expect(file.content.match(/^test\(/gm)).toHaveLength(1);
        expect(file.content).toMatch(/world\.(calls|allCalls)\(|\.click\(\)|toContainText\(/); // a screen's own read is not a press
      }
    }
  });
});

describe('a button that sends what only the phone keeps (design 7.7)', () => {
  it('gets a starting state named after it, in which the phone keeps a demo value', async () => {
    const model = structuredClone((await models())[0]![1]);
    const sends = (call: string) => Object.entries(model.calls[call]?.in ?? {}).find(([, f]) => f.required && !f.of)?.[0];
    const [id, screen] = Object.entries(model.screens).find(([, x]) => !x.needs.length && Object.values(x.actions).some((a) => sends(a.call)))!;
    const [name, action] = Object.entries(screen.actions).find(([, a]) => sends(a.call))!;
    const key = sends(action.call)!;
    const row = model.demo.rows.find((r) => r.set === 'typical' && Object.entries(r.values).some(([n, v]) => n !== 'id' && typeof v === 'string' && v !== ''))!;
    const field = Object.entries(row.values).find(([n, v]) => n !== 'id' && typeof v === 'string' && v !== '')![0];
    model.calls[action.call]!.in[key]!.ref = `${row.thing}.${field}`;
    model.shared = { kept: { id: 'SHD-099', fields: { [key]: { type: 'text', many: false, means: '', refers_to: '', choices: [] } } } } as never;
    const made = practiceAnswers(model, task({ role: 'test-writer', kind: 'tests', screen: id }));
    const state = made.files.find((f) => f.path === `tests/${id}/states/${name.replace(`${id}.`, '')}.json`);
    expect(typeof (JSON.parse(state!.content) as { shared: Record<string, Record<string, unknown>> }).shared['kept']![key]).toBe('string');
  });
});
