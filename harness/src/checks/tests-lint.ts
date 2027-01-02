/** The rules for a test file (design 7.7): it names its line, takes no short cut, and its IDs, words and starting states exist. Check name: TL. */
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import ts from 'typescript';
import type { AppModel, Problem } from '../contracts/index.ts';
import { listFiles } from '../core/index.ts';
import { neededTests, rowButtons, seldomButtons } from './checklist.ts';
import { fullId, problem, sortProblems } from './deps.ts';
import { knownIds } from './house/acting.ts';
import { pluralWords } from './house/words.ts';
import { dotted, isStringy, openSource, walk } from './source.ts';
import { stateProblems } from './state-shape.ts';
import { onlyByTouch, showsSaved } from './typed/index.ts';

const LINE = /\b((?:SCR|FLW)-[A-Z]?\d+(?:\.\w+)*|(?:RUL|T|MSG)-\w+|EVW\.\w+|OP-[A-Z]?\d+)/g;

function bookLines(model: AppModel): { lines: Set<string>; ids: Set<string> } {
  const lines = new Set<string>([...Object.keys(model.rules), ...Object.keys(model.everywhere), ...Object.keys(model.messages), ...Object.values(model.calls).map((c) => c.id)]);
  const ids = new Set<string>();
  for (const s of Object.values(model.screens)) {
    knownIds(s).forEach((i) => { ids.add(i); lines.add(i); });
    Object.keys(s.tests).forEach((t) => lines.add(fullId(s.id, t)));
    Object.keys(s.modes).forEach((m) => lines.add(`${s.id}.mode.${m}`));
  }
  for (const [id, j] of Object.entries(model.journeys)) [id, ...j.done_when.map((d) => fullId(id, d.id)), ...j.branches.map((b) => fullId(id, b.id))].forEach((l) => lines.add(l));
  return { lines, ids };
}

/** The screen's required needs that a starting state gives no value for. A file that is no JSON is another rule's. */
function unopened(text: string, sheet: AppModel['screens'][string] | undefined): string[] {
  const needs = sheet?.needs.filter((n) => n.required).map((n) => n.name) ?? [];
  if (!needs.length) return [];
  try {
    const values = (JSON.parse(text) as { route?: { values?: Record<string, unknown> } }).route?.values ?? {};
    return needs.filter((n) => values[n] === undefined);
  } catch {
    return [];
  }
}

/** What makes a screen that reads nothing open differently all the same. */
const bringsMore = (text: string): boolean => {
  try {
    const state = JSON.parse(text) as Record<string, unknown>;
    return ['shared', 'internet', 'device', 'user'].some((key) => state[key] !== undefined && state[key] !== null);
  } catch {
    return true; // another rule's
  }
};

/** Calls a state delays so long that the app gives up before the answer comes. A test moves the clock in steps of a second. */
function tooSlow(text: string, model: AppModel): { call: string; limit: number }[] {
  try {
    const { delay } = JSON.parse(text) as { delay?: { call: string; ms: number }[] };
    return (Array.isArray(delay) ? delay : []).flatMap(({ call, ms }) => {
      const limit = model.calls[call]?.time_limit_ms ?? 0;
      return limit > 0 && ms > limit - 1000 ? [{ call, limit }] : [];
    });
  } catch {
    return [];
  }
}

/** The line a title without one most likely means: the call it names, or else the one its body makes. */
function fitting(model: AppModel, made: ts.CallExpression, title: string, screen: string | null): string {
  const calls = Object.keys(model.calls);
  const name = calls.find((c) => title.includes(c)) ?? calls.find((c) => made.getText().includes(`'${c}'`));
  return name && !screen ? `"${model.calls[name]!.id} "` : `the line, such as ${screen ?? 'SCR-…'}.t1`;
}

// what a world, its calls, a phone and a part on it answer later
const LATER = /^(data|call|screen|now|innerText|textContent|inputValue|count|isVisible|isHidden|isEnabled|isDisabled|isChecked|getAttribute|allInnerTexts|allTextContents|evaluate)$/;
/** `helpers`: the async functions this file declares itself, such as `const blocked = async (user) => world.as(user).call(..)`. */
const answersLater = (e: ts.Expression, helpers: ReadonlySet<string>): boolean => ts.isCallExpression(e)
  && (ts.isPropertyAccessExpression(e.expression) ? LATER.test(e.expression.name.text) : ts.isIdentifier(e.expression) && helpers.has(e.expression.text));
function asyncHelpers(source: ts.SourceFile): Set<string> {
  const out = new Set<string>();
  const late = (n: ts.Node): boolean => (ts.canHaveModifiers(n) ? ts.getModifiers(n) ?? [] : []).some((m) => m.kind === ts.SyntaxKind.AsyncKeyword);
  const see = (n: ts.Node): void => {
    if (ts.isFunctionDeclaration(n) && n.name && late(n)) out.add(n.name.text);
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && ts.isArrowFunction(n.initializer) && (late(n.initializer) || (!ts.isBlock(n.initializer.body) && answersLater(n.initializer.body, out)))) out.add(n.name.text);
    ts.forEachChild(n, see);
  };
  see(source);
  return out;
}

/** `{ ok: true, value: true }`: the one value written where the answer stands. */
function bareAnswer(e: ts.Expression): string | null {
  if (!ts.isObjectLiteralExpression(e)) return null;
  const at = (name: string) => e.properties.find((p): p is ts.PropertyAssignment => ts.isPropertyAssignment(p) && p.name.getText() === name)?.initializer;
  const value = at('value');
  return at('ok')?.kind === ts.SyntaxKind.TrueKeyword && value && (ts.isLiteralExpression(value) || /^(true|false)$/.test(value.getText())) ? value.getText() : null;
}

/** `after.find((o) => o.total === 68000)` over all saved rows: the thing searched, when nothing in it names one row. */
function searchedByFields(n: ts.CallExpression): string | null {
  if (!ts.isPropertyAccessExpression(n.expression) || n.expression.name.text !== 'find' || !n.arguments[0] || /\bid\b/.test(n.arguments[0].getText())) return null;
  const from = n.expression.expression.getText();
  // the list itself, or the name it was given in this file's text before the search
  const given = /^\w+$/.test(from) ? n.getSourceFile().text.slice(0, n.pos).split(new RegExp(`\\b(?:const|let)\\s+${from}\\b`)).at(-1)!.split(/[;\n]/)[0]! : from;
  return /world\.data\(\s*['"](\w+)['"]\s*\)/.exec(given)?.[1] ?? null;
}

/** A row has no ID of its own: it is named by the button in it. */
/** The ID a test asks for, also when the end is put in: `SCR-005.row:${order.id}` and 'SCR-005.row:' + order.id. Only what stands before the colon is the book's. */
function idText(arg: ts.Expression): string {
  if (isStringy(arg)) return arg.text;
  const start = ts.isTemplateExpression(arg) ? arg.head.text : ts.isBinaryExpression(arg) && isStringy(arg.left) ? arg.left.text : '';
  return start.includes(':') ? start : '';
}

function rowHint(model: AppModel, id: string): string {
  const screen = model.screens[id.split(':')[0]!.split('.')[0]!];
  const buttons = screen && id.includes(':') ? rowButtons(screen) : [];
  return buttons.length ? ` A row is named by what is pressed in it: ${buttons.map((b) => `${b}:<id of the item>`).join(' or ')}.` : '';
}

export async function lintTests(appDir: string, model: AppModel, screen: string | null, max: number | null): Promise<Problem[]> {
  const out: Problem[] = [];
  const files = (await listFiles(join(appDir, 'tests'))).map((f) => `tests/${f}`)
    .filter((f) => !f.startsWith('tests/generated/') && !f.endsWith('/typed.spec.ts') && (!screen || f.startsWith(`tests/${screen}/`)));
  const { lines, ids } = bookLines(model);
  const words = new Set([...Object.values(model.words), pluralWords(model.words)].flatMap((w) => Object.keys(w)));
  const say = (file: string, line: number | null, message: string, symbol: string | null = null) => out.push(problem('TL', file, line, message, { symbol, ...(screen ? { screen } : {}) }));

  for (const path of files.filter((f) => /\/states\/[^/]+\.json$/.test(f))) {
    const text = await readFile(join(appDir, path), 'utf8');
    for (const why of stateProblems(text, model)) say(path, null, why);
    // a screen opened with values: a state without them opens it empty, and every check made by code fails for that
    const missing = unopened(text, model.screens[path.split('/')[1]!]);
    if (missing.length) say(path, null, `This starting state does not say what the screen opens with. Add "route": {"name": …, "values": {${missing.map((n) => `"${n}": <an ID of your rows>`).join(', ')}}}. For a "not found" world give an ID that no row has.`);
  }

  // screens that still hold the placeholder made by code: only their title is there
  const unbuilt = new Set<string>();
  for (const id of Object.keys(model.screens)) {
    if (/^export const isStub = true;/m.test(await readFile(join(appDir, 'frontend/screens', id, 'Screen.tsx'), 'utf8').catch(() => ''))) unbuilt.add(id);
  }

  let count = 0;
  const tested = new Set<string>(); // the lines and records some test names
  for (const path of files.filter((f) => /\.(spec|test)\.[jt]sx?$/.test(f))) {
    const file = openSource(path, await readFile(join(appDir, path), 'utf8'));
    const ownScreen = /^tests\/(SCR-[^/]+)\//.exec(path)?.[1];
    file.parseErrors.slice(0, 3).forEach((e) => say(path, e.line, `${e.message} Correct the syntax.`));
    const loads: { line: number; at: string; name: string; pos: number }[] = [];
    const moves: number[] = [];
    const tests: { from: number; to: number }[] = [];
    const helpers = asyncHelpers(file.sf);
    walk(file.sf, (n) => {
      if (ts.isStringLiteral(n) && ts.isImportDeclaration(n.parent) && /(^|\/)(frontend|app|shared\/(calls|rules))\//.test(n.text) && /^tests\/(SCR|journeys)/.test(path)) say(path, file.line(n), "A screen test may not reach into the app's code. Use world and phone.");
      if (!ts.isCallExpression(n)) return;
      const name = dotted(n.expression);
      const last = ts.isPropertyAccessExpression(n.expression) ? n.expression.name.text : name;
      const arg = n.arguments[0];
      if (name === 'expect' && arg && answersLater(arg, helpers) && !(ts.isPropertyAccessExpression(n.parent) && /^(resolves|rejects)$/.test(n.parent.name.text))) say(path, file.line(n), `expect looks at a promise here, so it can never pass: write expect(await ${arg.getText().slice(0, 60)}).`);
      if (/^(toMatchObject|toEqual|toStrictEqual)$/.test(last) && arg && bareAnswer(arg)) say(path, file.line(n), `The value of an answer is an object with the names the call gives back: value: { <name>: ${bareAnswer(arg)} }.`);
      const searched = searchedByFields(n);
      if (searched) say(path, file.line(n), `This may find a row that was there before. Take the new one from world.added('${searched}'), and a known one by its ID: world.data('${searched}', '<id>').`);
      if (/^(test|it|describe|test\.describe)\.(only|skip|fixme|todo|fail)$/.test(name)) say(path, file.line(n), `${name} is not allowed. Every test runs.`);
      if (/^(waitForTimeout|setTimeout|sleep)$/.test(last)) say(path, file.line(n), `${last} waits a fixed time. Wait for a thing with expect, or use world.idle() or world.clock.advance().`);
      if (/^(toHaveClass|toHaveCSS|toHaveScreenshot|toMatchSnapshot|toMatchInlineSnapshot)$/.test(last)) say(path, file.line(n), `${last} judges the look, not what the book says. Check a text, an ID or a value.`);
      const id = last === 'id' && arg ? idText(arg) : '';
      if (/^SCR-/.test(id) && !ids.has(id.split(':')[0]!)) say(path, file.line(n), `"${id}" is not an ID of a sheet.${rowHint(model, id)}`, id);
      if (arg && isStringy(arg)) {
        // a screen's tests run while it is built: a part of a screen built later is never there
        const at = arg.text.split(':')[0]!;
        const other = at.split('.')[0]!;
        if (ownScreen && (last === 'id' || last === 'type') && other !== ownScreen && unbuilt.has(other) && at !== `${other}.title`) {
          say(path, file.line(n), `${other} is not built yet, so "${at}" is not there when ${ownScreen} is tested. After a jump expect (await phone.screen()).screen to be "${other}", and check what was saved with world.data or world.as(user).call.`, arg.text);
        }
        if (/^(say|words)$/.test(name) && !words.has(arg.text)) say(path, file.line(n), `There is no word "${arg.text}".`, arg.text);
        if (name === 'world.load') {
          const cut = arg.text.lastIndexOf('/');
          const at = `tests/${cut < 0 ? path.split('/').slice(1, -1).join('/') : arg.text.slice(0, cut)}/states/${arg.text.slice(cut + 1)}.json`;
          if (!existsSync(join(appDir, at))) say(path, file.line(n), `The starting state "${arg.text}" is not there. Write ${at}.`, arg.text);
          else loads.push({ line: file.line(n), at, name: arg.text, pos: n.pos });
        }
      }
      if (/^world\.clock\.(advance|set)$/.test(name)) moves.push(n.pos);
      if (!/^(test|it)$/.test(name) || !arg || n.arguments.length < 2) return;
      tests.push({ from: n.pos, to: n.end });
      count += 1;
      const title = isStringy(arg) ? arg.text : '';
      const before = (ts.getLeadingCommentRanges(file.text, n.parent.pos) ?? []).map((r) => file.text.slice(r.pos, r.end)).join(' ');
      const named = [...`${title} ${before}`.matchAll(LINE)].map((m) => m[1]!);
      named.forEach((l) => tested.add(l));
      if (!named.length) say(path, file.line(n), `The test "${title.slice(0, 60)}" names no line of the book. Start its title with ${fitting(model, n, title, screen)}.`, title);
      else if (!named.some((l) => lines.has(l))) say(path, file.line(n), `The book has no line ${named.join(', ')}.`, title);
    });
    // a test that lets a slow call come to its end: after the time limit there is no answer any more, whatever the screen does
    for (const load of loads.filter((l) => tests.some((t) => t.from <= l.pos && l.pos < t.to && moves.some((m) => m > l.pos && m < t.to)))) {
      for (const { call, limit } of tooSlow(await readFile(join(appDir, load.at), 'utf8'), model)) {
        say(path, load.line, `"${load.name}" delays ${call} too long: the app gives up after ${limit} ms, so the answer comes too late for it. Write "ms": ${Math.min(8000, Math.floor(limit / 2))} in ${load.at}. For an answer that is lost use world.fail('${call}', '').`, call);
      }
    }
  }
  const sheet = screen ? model.screens[screen] : undefined;
  if (sheet?.needs.some((n) => n.required) && files.length && !files.includes(`tests/${screen}/states/typical.json`)) {
    say(`tests/${screen}/`, null, `This screen is opened with ${sheet.needs.map((n) => n.name).join(', ')}, so the checks made by code need its everyday world. Write tests/${screen}/states/typical.json, with those under route.values.`);
  }
  // The checks made by code load their worlds by name. One that nobody wrote is not run, so the writer may not leave it.
  if (sheet && files.length) {
    const has = (name: string): boolean => files.includes(`tests/${screen}/states/${name}.json`);
    for (const [mode, { when }] of Object.entries(sheet.modes).sort()) {
      const line = `${screen}.mode.${mode}`;
      if (onlyByTouch(model, screen!, mode)) {
        const at = `tests/${screen}/states/${mode}.json`;
        const alike = has(mode) && !bringsMore(await readFile(join(appDir, at), 'utf8'));
        if (alike) say(at, null, `No starting state can show the mode "${mode}": this screen asks the server nothing when it opens, so it opens as in its everyday world. Delete this file${tested.has(line) ? '' : `, and write a test that gets there by touching and starts its title with ${line}`}. A state that such a test loads gets another name.`, line);
        else if (!has(mode) && !tested.has(line)) out.push(problem('TL', `tests/${screen}/`, null, `Nothing shows the mode "${mode}"${when ? ` (${when})` : ''}, and only a touch brings it. Write a test that gets there by touching and starts its title with ${line}.`, { symbol: line, book_lines: [line], screen: screen! }));
        continue;
      }
      if (!has(mode) && !tested.has(line)) out.push(problem('TL', `tests/${screen}/`, null, `Nothing shows the mode "${mode}"${when ? ` (${when})` : ''}, so no check can look at it. Write tests/${screen}/states/${mode}.json (a slow call: "delay"; a call that fails: "fail"). If only a touch on the screen reaches this mode, write no file for it: write a test that gets there by touching and starts its title with ${line}.`, { symbol: line, book_lines: [line], screen: screen! }));
    }
    for (const { key, label, when } of seldomButtons(sheet)) {
      if (!has(key)) say(`tests/${screen}/`, null, `"${label}" stands on the screen only when: ${when}. The checks of it need that world. Write tests/${screen}/states/${key}.json with rows that make it so. If only a touch on the screen brings the button, write the world before that touch.`, `${screen}.${key}`);
    }
    if (showsSaved(model, screen!) && !has('second')) say(`tests/${screen}/`, null, `This screen shows saved data, and one check opens it with other data to see that what it shows is not written into the code. Write tests/${screen}/states/second.json: another person, or other or changed rows, so that the screen shows something else than in its everyday world.`, 'second');
  }
  for (const need of sheet ? neededTests(model, sheet) : []) {
    if (!tested.has(need.id)) out.push(problem('TL', `tests/${screen}/`, null, `No test names ${need.id}, which needs one (${need.why}). Start a test's title with ${need.id}; it may not be left out.`, { symbol: need.id, book_lines: [need.id], screen: screen! }));
  }
  if (max !== null && screen && count > max) say(`tests/${screen}/`, null, `${count} tests are more than the ${max} allowed. Keep the money, permission and saved-data lines.`);
  return sortProblems(out);
}
