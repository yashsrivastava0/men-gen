/**
 * The two apps that new tests must fail on: in one the pages are honest stand-ins, in the other every part is drawn and nothing
 * works. Every page nobody has built yet is replaced, not only the tested ones, so all writers of a batch ask for the same two
 * bundles and each is made once (trial/build-web keeps them by their content); before, three writers made six. That is no
 * easier to pass on than the stand-ins these pages already were. A page that is built stays real unless its own tests are tried.
 */
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { AppModel } from '../../contracts/index.ts';
import { messageOf, writeAtomic } from '../../core/index.ts';
import { copyApp } from '../app-copy.ts';
import type { GateDeps } from '../types.ts';

export const EMPTY_KINDS = ['placeholder', 'shell'] as const;
export type EmptyKind = (typeof EMPTY_KINDS)[number];

export async function layEmptyApp(d: GateDeps, o: { from: string; to: string; model: AppModel; kind: EmptyKind; tested: string[] }): Promise<void> {
  await copyApp(d, o.from, o.to);
  for (const s of Object.keys(o.model.screens)) {
    const file = join(o.to, 'frontend/screens', s, 'Screen.tsx');
    if (!o.tested.includes(s) && !d.generators.isStub(await readFile(file, 'utf8').catch(() => ''))) continue;
    await writeAtomic(file, o.kind === 'shell' ? d.generators.shell(o.model, s) : d.generators.placeholder(o.model, s, 'This screen is not built yet.'));
  }
}

/** Makes both bundles while the writers still write, once for each version of the app. Only a head start: what fails here is made again when it is asked for. */
export class EmptyAppsAhead {
  private readonly d: GateDeps;
  private commit = '';
  private abort: AbortController | null = null;
  private work: Promise<void> = Promise.resolve();
  constructor(d: GateDeps) { this.d = d; }

  start(): void {
    const { d } = this;
    if (this.abort || d.state.build().status !== 'running' || !d.state.tasks().some((t) => t.role === 'test-writer' && t.screen && !t.change && (t.status === 'running' || t.status === 'pending'))) return;
    const abort = (this.abort = new AbortController());
    this.work = this.make(abort.signal).finally(() => { this.abort = null; });
  }

  /** Or a build that is paused keeps the terminal until both bundles are made. */
  async stop(): Promise<void> {
    this.abort?.abort();
    await this.work;
  }

  private async make(signal: AbortSignal): Promise<void> {
    const { d } = this;
    try {
      const head = await d.workspace.head(d.paths.live);
      if (head === this.commit) return;
      this.commit = head;
      const model = await d.models.load(d.paths.live);
      for (const kind of EMPTY_KINDS) {
        if (signal.aborted) break;
        const to = join(d.paths.trial, 'gate-ahead', kind, 'app');
        await layEmptyApp(d, { from: d.paths.live, to, model, kind, tested: [] });
        await d.trials.buildWeb(to, { lowPriority: true, signal });
      }
      await rm(join(d.paths.trial, 'gate-ahead'), { recursive: true, force: true });
    } catch (error) {
      if (signal.aborted) return void (this.commit = ''); // asked for again after the pause
      d.state.log({ kind: 'error', result: 'did-not-run', what: 'the empty apps were not made ahead', why: messageOf(error) });
    }
  }
}
