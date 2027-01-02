/** Problems become faults (design 7.17): a stable key, a group, who should look first, and the report a fixer starts from. */
import type { CheckService, FaultRecord, Problem, TaskRecord } from '../contracts/index.ts';
import { redact } from '../core/index.ts';
import { sortProblems } from './deps.ts';

const SHARED = /^(frontend\/(kit|base|theme)|shared|runtime|app)\//;
const short = (text: string | undefined, max = 300): string | null => (text === undefined ? null : text.length > max ? `${text.slice(0, max - 3)}...` : text);

/** the kind of failure, without line numbers or values, so an edit above does not make it new */
export function codeOf(p: Problem): string {
  if (/^(HR-|TS|BK-)/.test(p.check)) return p.check;
  const text = p.message.toLowerCase();
  if (/starting state|state .*(load|build)/.test(text)) return 'state.load';
  if (/tohavetext|tocontaintext/.test(text)) return 'assert.text';
  if (/tobevisible|tohavecount/.test(text)) return 'assert.shown';
  if (/calls?\b.*(sent|values)|tomatchobject|toequal/.test(text)) return 'assert.values';
  if (/timeout|timed out/.test(text)) return 'timeout';
  const named = /\b([A-Z]\w*Error)\b/.exec(p.message)?.[1];
  return named ? `crash.${named}` : p.check;
}

export function sortFault(p: Problem, screens: number): FaultRecord['sorted_as'] {
  const text = p.message.toLowerCase();
  if (/starting state .*(could not|cannot|did not|is not valid)|state will not build/.test(text)) return 'state';
  if (p.check === 'TL' || p.file?.startsWith('tests/') || /is not on the sheet|not an id of/.test(text) && /^(t|T)C?-?\d/.test(p.check)) return 'test';
  if (/^book gap/.test(text)) return 'book';
  if (p.file && SHARED.test(p.file) && screens > 1) return 'shared';
  return 'unsorted';
}

/** A check of code names a file, and a file of a screen is that screen's fault: without the screen nobody would be asked to repair it. */
const screenOf = (p: Problem): string | null => p.screen ?? /^frontend\/screens\/([^/]+)\//.exec(p.file ?? '')?.[1] ?? null;

export const faultsOf: CheckService['faultsOf'] = (problems, screen) => {
  const spread = new Map<string, Set<string>>();
  const groupOf = (p: Problem) => [p.file ?? '-', p.symbol ?? '-', codeOf(p)].join('|');
  for (const p of problems) spread.set(groupOf(p), (spread.get(groupOf(p)) ?? new Set()).add(screenOf(p) ?? screen ?? '-'));
  const out = new Map<string, ReturnType<CheckService['faultsOf']>[number]>();
  for (const p of sortProblems(problems)) {
    const where = screenOf(p) ?? screen;
    const group = groupOf(p);
    const key = [where ?? '-', p.check, group].join('|');
    if (out.has(key)) continue;
    out.set(key, {
      key, group, screen: where, check: p.check, file: p.file, symbol: p.symbol, code: codeOf(p), message: redact(short(p.message, 600)!),
      expected: short(p.expected), got: short(p.got), book_lines: p.book_lines ?? [], sorted_as: sortFault(p, spread.get(group)!.size),
    });
  }
  return [...out.values()];
};

export function report(f: FaultRecord, o: { task: TaskRecord | null; tries: number; triesMax: number; log: string[]; diff: string; earlier: string[]; shot?: string }, perGroup: number, revision: number): string {
  const lines = [
    `${f.id}  group: ${f.code} / ${f.file?.split('/').pop() ?? 'app'} / ${f.symbol ?? '-'}`,
    `screen ${f.screen ?? '-'}   ${/^(HR-|TS|BK-)/.test(f.check) ? 'check' : 'test'} ${f.check}${f.book_lines.length ? `   book line ${f.book_lines.join(', ')}` : ''}`,
    `tries used ${o.tries} of ${o.triesMax}     group attempts ${f.attempts} of ${perGroup}     shared revision ${revision}`,
    ...(f.expected !== null ? [`expected: ${f.expected}`] : []),
    ...(f.got !== null ? [`got:      ${f.got}`] : []),
    ...(f.expected === null && f.got === null ? [`problem:  ${f.message}`] : []),
    `where:    ${f.file ?? 'the running app'}${f.symbol ? `, ${f.symbol}` : ''}`,
    `log:      ${o.log.length ? `(last ${Math.min(20, o.log.length)} lines)` : 'none'}${o.shot ? `   picture: ${o.shot}` : ''}`,
    ...o.log.slice(-20).map((l) => `  ${l.slice(0, 300)}`),
    `last change: ${o.diff.trim() || 'none'}`,
    o.earlier.length ? o.earlier.map((e, i) => `try ${i + 1}: ${e}`).join(' ') : 'no earlier try',
    `sorted as: ${f.sorted_as === 'unsorted' ? 'not yet' : f.sorted_as}`,
  ];
  return `${redact(lines.join('\n'))}\n`;
}
