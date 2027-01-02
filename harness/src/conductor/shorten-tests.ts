/**
 * The last resort of a test writer whose tries are used up: one test it cannot get right must not cost the screen the tests
 * that are right. The refused ones are taken out and the rest goes to the gate, which judges it like any other. When no test
 * would be left, or nothing tells which one is wrong, the starting states go in alone: without them the checks made by code
 * cannot open the screen, and a finished screen waited for a person. What was left out is recorded as not run.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import ts from 'typescript';
import type { FaultRecord, RecordedFile, TaskRecord } from '../contracts/index.ts';
import { sha256, writeAtomic } from '../core/index.ts';
import { lastRecorded, type Parts } from './parts.ts';

const SPEC = /\.(spec|test)\.tsx?$/;
const LINE = /^(?:(?:SCR|FLW)-[A-Z]?\d+(?:\.[\w-]+)*|(?:RUL|T|MSG)-\w+)$/;

/** The book lines a refused test names; a fault without one is about its whole file. */
const linesOf = (f: FaultRecord): string[] => [...new Set([f.check, f.symbol ?? '', ...f.book_lines].filter((x) => LINE.test(x)))];

/** The file without the tests that name one of these lines; null when no test is left in it. */
export function withoutTests(path: string, text: string, lines: string[]): { text: string | null; left: string[] } {
  const tree = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const names = lines.map((l) => ({ line: l, at: new RegExp(`(?<![\\w.-])${l.replace(/[.-]/g, '\\$&')}(?![\\w-]|\\.\\w)`) }));
  const cuts: [number, number][] = [];
  const left = new Set<string>();
  let kept = 0;
  const visit = (node: ts.Node): void => {
    if (ts.isExpressionStatement(node) && ts.isCallExpression(node.expression) && /^(test|it)$/.test(node.expression.expression.getText(tree)) && node.expression.arguments.length > 1) {
      const title = `${text.slice(node.getFullStart(), node.getStart(tree))} ${node.expression.arguments[0]!.getText(tree)}`;
      const hit = names.filter((n) => n.at.test(title));
      hit.forEach((n) => left.add(n.line));
      if (hit.length) cuts.push([node.getFullStart(), node.end]);
      else kept += 1;
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  if (!cuts.length) return { text, left: [] };
  return { text: kept ? cuts.reduceRight((t, [from, to]) => t.slice(0, from) + t.slice(to), text) : null, left: [...left] };
}

/** The book lines the titles of a file name; the file itself when they name none. */
const allNamed = (text: string, path: string): string[] => {
  const ids = [...text.matchAll(/^\s*(?:test|it)\(\s*[`'"]([^\n]*)/gm)].flatMap((m) => m[1]!.split(/[\s,:()`'"]+/).filter((w) => LINE.test(w)));
  return ids.length ? [...new Set(ids)] : [path];
};

/** True when a shorter version went to the gate. */
export async function shortenTests(p: Parts, id: string): Promise<boolean> {
  const { d, tasks } = p;
  const task = d.state.task(id);
  // one that judges a dispute may simply leave the tests as they are
  if (task.kind !== 'tests' || !task.screen || task.change || !task.copy || task.brief.dispute || task.brief.answers) return false;
  const open = d.state.faults().filter((f) => f.status === 'open' && task.tries[f.id] !== undefined);
  const newest = open.reduce((max, f) => (f.last_seen > max ? f.last_seen : max), '');
  const last = open.filter((f) => f.last_seen === newest); // what the last try was refused for
  const lines = [...new Set(last.flatMap(linesOf))];
  const whole = new Set(last.filter((f) => f.file && !linesOf(f).length).map((f) => f.file!));
  const left = new Set<string>();
  const files: RecordedFile[] = [];
  let changed = false;
  for (const file of task.files) {
    const spec = SPEC.test(file.path);
    if (file.action !== 'write' || (!spec && !whole.has(file.path))) { files.push(file); continue; }
    const full = join(task.copy, file.path);
    const old = await readFile(full, 'utf8');
    const now = whole.has(file.path) ? { text: null, left: spec ? allNamed(old, file.path) : [file.path] } : withoutTests(file.path, old, lines);
    now.left.forEach((x) => left.add(x));
    if (now.text === old) { files.push(file); continue; }
    changed = true;
    if (now.text !== null) {
      await writeAtomic(full, now.text);
      files.push({ ...file, sha256: sha256(now.text) });
    } else if (task.base_commit && await d.workspace.showFile(d.paths.live, task.base_commit, file.path).catch(() => null) !== null) files.push({ path: file.path, action: 'delete', sha256: null });
  }
  if (!changed) { // nothing tells which test is wrong: all of them stay out, once
    const specs = files.filter((f) => f.action === 'write' && SPEC.test(f.path));
    if (!specs.length) return false;
    for (const f of specs) allNamed(await readFile(join(task.copy, f.path), 'utf8'), f.path).forEach((x) => left.add(x));
    files.splice(0, files.length, ...files.filter((f) => !specs.includes(f)));
  }
  if (!files.some((f) => f.action === 'write')) return false; // nothing at all would go in
  for (const f of open) await d.state.saveFault({ ...f, status: 'dropped' });
  const names = [...new Set([...(task.brief.left_out as string[] | undefined ?? []), ...left])];
  const say = `The test writer could not get these right, so they are not there: ${names.join(', ')}.`;
  await d.state.addVerifications([...left].map((item) => ({
    // no screen: with one, all it has passed before would count as old
    item, check: 'left-out', screen: null, verdict: 'did-not-run' as const, unsteady: false, fingerprint: '', commit: lastRecorded(d) ?? '', at: tasks.now(), message: 'no test: its writer could not get one right',
  })));
  d.state.log({ kind: 'decision', result: 'ok', what: 'tests left out', task: id, role: task.role, screen: task.screen, left: names });
  await tasks.patch(id, {
    status: 'publishing', step: 'publishing', holds_lease: true, files,
    outcome: { kind: 'done', say, notes: { summary: say, decisions: [], assumptions: [], exceptions: [], states: {}, questions: [] }, commit: null },
  }, { left_out: names });
  return true;
}
