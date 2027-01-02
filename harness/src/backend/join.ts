/** The join: are both stores the same, and what still stands in the way of the switch to the database (design 3.9). */
import type { CallLogRow } from './wire.ts';
import type { Envelope } from './wire.ts';
import type { AppModel, GateVerdict, Verdict } from '../contracts/index.ts';

export interface ReplayCall { call: string; user: string | null; values: Record<string, unknown> }
export interface SameAnswers {
  verdict: Verdict;
  compared: number;
  first: { index: number; call: string; at: string; memory: unknown; pg: unknown } | null;
  say: string;
}

/** Sends the same calls to two running servers that started from the same data, and stops at the first difference. */
export async function sameAnswers(o: { memoryUrl: string; pgUrl: string; calls: ReplayCall[]; timeoutMs?: number; signal?: AbortSignal }): Promise<SameAnswers> {
  if (o.calls.length === 0) return { verdict: 'did-not-run', compared: 0, first: null, say: 'There was no call to compare.' };
  const made = new Map<string, string>(); // an ID the memory server made -> the one the database server made
  for (const [index, call] of o.calls.entries()) {
    let answers: [Envelope, Envelope];
    try {
      answers = await Promise.all([ask(o.memoryUrl, call, o), ask(o.pgUrl, { ...call, values: swap(call.values, made) as Record<string, unknown> }, o)]);
    } catch (error) {
      return { verdict: 'did-not-run', compared: index, first: null, say: `Call ${index + 1} (${call.call}) got no answer from a server: ${error instanceof Error ? error.message : String(error)}` };
    }
    const [a, b] = answers.map((e) => ({ ok: e.ok, code: e.code, value: e.value }));
    const first = difference(a, b, '', made);
    if (first) return { verdict: 'fail', compared: index + 1, first: { index, call: call.call, ...first }, say: `${call.call} answers differently on the database, at ${first.at || 'the whole answer'}.` };
  }
  return { verdict: 'pass', compared: o.calls.length, first: null, say: `${o.calls.length} calls gave the same answers on both stores.` };
}

/** The calls of a test run, ready to be sent again. */
export const callsFromLog = (rows: CallLogRow[]): ReplayCall[] =>
  [...rows].sort((a, b) => a.n - b.n).map((r) => ({ call: r.call, user: r.user || null, values: r.values }));

async function ask(url: string, call: ReplayCall, o: { timeoutMs?: number; signal?: AbortSignal }): Promise<Envelope> {
  const limit = AbortSignal.timeout(o.timeoutMs ?? 10_000);
  const answer = await fetch(new URL('/__test/as', url), {
    method: 'POST', redirect: 'error', headers: { 'content-type': 'application/json' }, body: JSON.stringify(call), signal: o.signal ? AbortSignal.any([o.signal, limit]) : limit,
  });
  return (await answer.json()) as Envelope;
}

/** An ID the app server made: a prefix, the time and chance (template/runtime/server/ids.ts). Two servers never make the same one. */
const MADE_ID = /^[a-z][a-z0-9_]*_[0-9a-hjkmnp-tv-z]{22}$/;
function difference(a: unknown, b: unknown, at: string, made: Map<string, string>): { at: string; memory: unknown; pg: unknown } | null {
  if (Object.is(a, b)) return null;
  if (typeof a === 'string' && typeof b === 'string' && MADE_ID.test(a) && MADE_ID.test(b)) {
    if (!made.has(a) && ![...made.values()].includes(b)) made.set(a, b);
    return made.get(a) === b ? null : { at, memory: a, pg: b };
  }
  if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
    const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
    for (const key of [...new Set([...Object.keys(x), ...Object.keys(y)])].sort()) {
      const path = at ? `${at}.${key}` : key;
      if (Object.hasOwn(x, key) !== Object.hasOwn(y, key)) return { at: path, memory: x[key], pg: y[key] };
      const found = difference(x[key], y[key], path, made);
      if (found) return found;
    }
    return null;
  }
  return { at, memory: a, pg: b };
}
function swap(value: unknown, made: Map<string, string>): unknown {
  if (typeof value === 'string') return made.get(value) ?? value;
  if (Array.isArray(value)) return value.map((v) => swap(v, made));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, swap(v, made)]));
  return value;
}

/** What was proven, one verdict each. A missing one counts as did-not-run. */
export const PROOFS = {
  migrations: 'the tables could be made in an empty database',
  contract_memory: 'the store rules on the memory store',
  contract_pg: 'the store rules on the database',
  calls_memory: 'the call tests on the memory store',
  calls_pg: 'the same call tests on the database',
  same_answers: 'the same answers from both stores',
  journeys_pg: 'the journeys on the database',
  data_moved: 'moving what the user entered, compared row by row',
  restart_clean: 'reading everything again after a normal restart',
  restart_killed: 'reading everything again after a hard stop',
} as const;
export type Proof = keyof typeof PROOFS;
export type JoinEvidence = Partial<Record<Proof, Verdict>>;

/** `excused`: proofs with nothing to try (no journey that can be walked). They do not block, and they never count as passed. */
export function ready(o: { evidence: JoinEvidence; excused?: Proof[]; openTasks?: string[]; gate?: GateVerdict | null; model?: AppModel }): { ready: boolean; blocked: string[] } {
  const blocked = (o.openTasks ?? []).map((title) => `Not finished yet: ${title}.`);
  for (const [name, what] of Object.entries(PROOFS) as [Proof, string][]) {
    const verdict = o.evidence[name] ?? 'did-not-run';
    if (verdict === 'fail') blocked.push(`Failed: ${what}.`);
    if (verdict === 'did-not-run' && !o.excused?.includes(name)) blocked.push(`Not tried yet: ${what}.`);
  }
  if (o.gate === null || (o.gate && o.gate.verdict !== 'pass')) blocked.push('The last check before publishing has not passed.');
  return { ready: blocked.length === 0, blocked };
}
