/** Everything the harness keeps on disk for one build (design 4.2, 00 section 12). */
import { readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type {
  BuildPaths, BuildRecord, ChangeRecord, ChatMessage, Clock, FaultRecord, Finding, PublicationRecord, QuestionRecord,
  RequestRecord, SharedNote, StateStore, TaskRecord, VerificationRecord,
} from '../contracts/index.ts';
import { HarnessError, SerialQueue, newId, redactDeep, systemClock, writeAtomic } from '../core/index.ts';
import { createEvents } from './events.ts';
import { createLeases } from './leases.ts';
import { createLedger } from './ledger.ts';
import { LineFile } from './lines.ts';
import { takeLock } from './lock.ts';
import { createLog } from './log.ts';
import { createRecords, readRecord, textOf } from './records.ts';
import { createTranscripts } from './transcripts.ts';

/** What `writeAtomic` leaves behind when the process dies in the middle. */
export const TEMP_FILE = /\.\d+\.[0-9a-f]{8}\.tmp$/;

export async function createState(paths: BuildPaths, clock: Clock = systemClock): Promise<StateStore> {
  const at = (name: string): string => join(paths.state, name);
  let build: BuildRecord | null = null;
  let problem: unknown = null; // the first failure of a write nobody waits for; `flush` reports it
  const onProblem = (error: unknown): void => void (problem ??= error);
  const buildQueue = new SerialQueue();

  const tasks = createRecords<TaskRecord>(at('tasks'), 'one-file-each');
  const requests = createRecords<RequestRecord>(at('requests'), 'one-file-each');
  const faults = createRecords<FaultRecord>(at('faults'), 'one-file-each');
  const changes = createRecords<ChangeRecord>(at('changes'), 'one-file-each');
  const questions = createRecords<QuestionRecord>(at('questions.json'), 'one-file');
  const findings = createRecords<Finding>(at('findings.json'), 'one-file');
  const events = createEvents(at('events.jsonl'), clock, onProblem);
  const log = createLog(join(paths.logs, 'build.jsonl'), clock, () => build, onProblem);
  const ledger = createLedger(at('ledger.jsonl'));
  const transcripts = createTranscripts(at('transcripts'));
  const leases = createLeases(at('leases.json'), (say) => log.write({ kind: 'error', result: 'fail', say }));
  const chat = rows<ChatMessage>(at('chat.jsonl'));
  const publications = rows<PublicationRecord>(at('publications.jsonl'));
  const revisions = rows<SharedNote>(at('revisions.jsonl'));
  const verifications = rows<VerificationRecord>(at('verification.jsonl'));
  const parts = [tasks, requests, faults, changes, questions, findings, events, log, ledger, chat, publications, revisions, verifications];

  async function load(): Promise<void> {
    build = await readRecord<BuildRecord>(at('build.json'));
    for (const part of parts) await part.load();
    await leases.load(tasks.all());
  }
  async function idle(): Promise<void> {
    for (const part of [...parts, transcripts, leases]) await part.idle();
    await buildQueue.idle();
  }
  async function flush(): Promise<void> {
    await idle();
    if (problem === null) return;
    const first = problem;
    problem = null;
    throw first;
  }
  await load();

  return {
    paths,
    async lock() {
      const held = await takeLock(paths.state, clock);
      try {
        await idle();
        await removeTempFiles(paths.state);
        await load(); // another process may have worked here since this one started reading
      } catch (error) {
        await held.release();
        throw error;
      }
      return {
        async release() {
          await idle();
          await held.release();
        },
      };
    },
    hasBuild: () => build !== null,
    build() {
      if (!build) throw new HarnessError('no_build', 'There is no build here yet.');
      return structuredClone(build);
    },
    async saveBuild(change) {
      const before = build;
      const now = clock.now().toISOString();
      const next = redactDeep(structuredClone({ ...before, ...change, created: before?.created ?? change.created ?? now, updated: now })) as BuildRecord;
      if (!next.id) throw new HarnessError('no_build', 'The first save of a build needs the whole record.');
      build = next;
      try {
        await buildQueue.run(() => writeAtomic(at('build.json'), textOf(next)));
      } catch (error) {
        if (build === next) build = before;
        throw error;
      }
      const news = before?.status === next.status ? {} : { status: next.status, paused_because: next.paused_because };
      events.emit('build.changed', { build: next, ...news });
      return structuredClone(next);
    },
    tasks: tasks.all,
    task(id) {
      const found = tasks.get(id);
      if (!found) throw new HarnessError('not_found', `There is no task ${id}.`);
      return found;
    },
    async saveTask(task) {
      const from = tasks.get(task.id)?.status ?? null;
      const next = { ...task, updated: clock.now().toISOString() };
      await tasks.save(next);
      const { id, kind, role, title, screen, group, status, step, attempt, used, waiting_on } = next;
      events.emit('task.changed', { id, kind, role, title, screen, group, from, status, step, attempt, used, waiting_on }, screen ? { task: id, screen } : { task: id });
    },
    requests: requests.all, saveRequest: requests.save,
    questions: questions.all, saveQuestion: questions.save,
    faults: faults.all, saveFault: faults.save,
    findings: findings.all,
    async saveFinding(f) {
      const isNew = findings.get(f.id) === null;
      await findings.save(f);
      if (isNew) events.emit('finding.added', { ...f }, { screen: f.screen });
    },
    changes: changes.all,
    async saveChange(c) {
      const next = { ...c, updated: clock.now().toISOString() };
      await changes.save(next);
      events.emit('change.changed', { ...next });
    },
    chat: chat.all,
    async say(message) {
      const said = redactDeep({ ...message, id: newId('chg').replace('chg_', 'msg_'), at: clock.now().toISOString() });
      await chat.add(said);
      events.emit('chat.message', { ...said });
      return said;
    },
    /** one record for each publication, in the state it reached last */
    publications() {
      const last = new Map<string, PublicationRecord>();
      for (const p of publications.all()) last.set(p.id, p);
      return [...last.values()];
    },
    addPublication: publications.add,
    revisions: revisions.all, addRevision: revisions.add,
    verifications: verifications.all,
    async addVerifications(list) {
      await Promise.all(list.map((v) => verifications.add(v)));
    },
    ledger: { add: ledger.add, spent: ledger.spent },
    log: (line) => log.write(line),
    transcript: transcripts.of,
    emit: events.emit,
    events: events.from,
    subscribe: events.subscribe,
    leases,
    flush,
  };
}

/** A .jsonl file whose rows are also kept in memory. */
function rows<T>(path: string) {
  const file = new LineFile<T>(path);
  let kept: T[] = [];
  return {
    async load() { kept = await file.read(); },
    all: (): T[] => structuredClone(kept),
    async add(row: T): Promise<void> {
      kept.push(redactDeep(structuredClone(row)));
      await file.append(row);
    },
    idle: () => file.idle(),
  };
}

async function removeTempFiles(dir: string): Promise<void> {
  for (const name of await readdir(dir, { recursive: true }).catch(() => [] as string[])) {
    if (TEMP_FILE.test(name)) await rm(join(dir, name), { force: true });
  }
}
