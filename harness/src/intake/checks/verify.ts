/**
 * B21: the report of agent 3's checking step (verify.json), when one lies beside the book (design 2.1, 2.4). A blocker
 * stops the build, a finding that needs a decision (class C) becomes a question, the rest is listed. Its words are data.
 */
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import type { IntakeItem, IntakeReport } from '../../contracts/index.ts';
import { messageOf, redact, sha256 } from '../../core/index.ts';
import { item, notRun } from './item.ts';

const PLACES = [['verify.json'], ['evidence', 'verify.json']]; // in the run folder, beside book/
const report = z.looseObject({
  schema: z.literal('spec.verify.v1'),
  findings: z.array(z.looseObject({
    severity: z.enum(['blocker', 'warning', 'info']), cls: z.enum(['A', 'B', 'C']), node: z.string(), field: z.string().default(''),
    reason: z.string().default(''), change: z.string().default(''),
  })),
});
type Finding = z.infer<typeof report>['findings'][number];

export interface Verified { items: IntakeItem[]; questions: IntakeReport['questions'] }

async function found(bookDir: string): Promise<string | null> {
  for (const place of PLACES) {
    try {
      return await readFile(join(dirname(bookDir), ...place), 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  return null;
}

const short = (text: string) => redact(text).slice(0, 300);
const place = (f: Finding) => short(`${f.node}${f.field ? `.${f.field}` : ''}: ${f.reason || f.change}`);

function question(f: Finding): IntakeReport['questions'][number] {
  const change = f.change ? ` It would change: ${short(f.change)}` : '';
  return {
    id: `verify:${sha256([f.node, f.field, f.reason, f.change].join('\n')).slice(0, 12)}`,
    say: `The checking step asks about ${short(f.node)}: ${short(f.reason)}${change} The app is built as the book says; to decide otherwise, change the plan in agent 3 and start a new build.`,
    options: ['Build it as the book says'],
  };
}

export async function checkVerify(bookDir: string): Promise<Verified> {
  let findings: Finding[];
  try {
    const text = await found(bookDir);
    if (text === null) {
      return { items: [notRun('B21', 'warn', 'No report of the checking step (verify.json) lies beside this book, so nobody else has verified it.')], questions: [] };
    }
    findings = report.parse(JSON.parse(text)).findings;
  } catch (error) {
    return {
      items: [notRun('B21', 'block', `The report of the checking step (verify.json) cannot be read: ${short(messageOf(error))}`,
        'Run the checking step of agent 3 again, or take the file away.')],
      questions: [],
    };
  }
  const rest = findings.filter((f) => f.severity !== 'blocker' && f.cls !== 'C');
  const listed = (level: 'warn' | 'info', severity: Finding['severity'], say: string, todo: string): IntakeItem[] => {
    const places = rest.filter((f) => f.severity === severity).map(place);
    return places.length ? [item('B21', level, places, say, todo, '')] : [];
  };
  return {
    items: [
      item('B21', 'block', findings.filter((f) => f.severity === 'blocker').map(place), 'The checking step found faults that stop the build.',
        'Mend them in agent 3 and print the book again.', 'The report of the checking step names no fault that stops the build.'),
      ...listed('warn', 'warning', 'The checking step found weak places. The app is built as the book says.', 'Nothing, or mend them in agent 3.'),
      ...listed('info', 'info', 'Notes of the checking step.', 'Nothing.'),
    ],
    questions: [...new Map(findings.filter((f) => f.severity !== 'blocker' && f.cls === 'C').map(question).map((q) => [q.id, q])).values()],
  };
}
