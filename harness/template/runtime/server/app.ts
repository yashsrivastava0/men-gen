/** Puts the server together. Everything comes in as an argument, so a test builds it with a tiny hand-made app. */
import { Hono } from 'hono';
import type { DemoSetName, StartingState } from '../contract';
import { type Clock, createClock } from './clock';
import { demoMark, loadState } from './demo';
import { mergeDemo } from './demo-merge';
import { createFaults } from './faults';
import { createJobs, type Jobs } from './jobs';
import { describeError, type Log } from './log';
import { createPeople } from './people';
import { apiRoutes } from './routes/api';
import { debugRoutes } from './routes/debug';
import { demoRoutes, testRoutes } from './routes/test';
import { baseRoutes, webRoutes } from './routes/web';
import { createServices } from './services';
import { createFiles, type Files } from './services/files';
import type { Store } from './store/contract';
import type { Generated, Mode } from './types';
import type { CallContext } from './wrapper';

export interface ServerOptions {
  generated: Generated; store: Store; mode: Mode; log: Log; version?: string;
  web?: string; // folder of the web export
  files?: string; // folder for uploads, '' keeps them in memory
  pictures?: string; // folder of the demo pictures
}
export interface Server extends CallContext { options: ServerOptions; jobs: Jobs; files: Files; hono: Hono; load(state: StartingState): Promise<string>; start(set: DemoSetName): Promise<void> }

export function createApp(options: ServerOptions): Server {
  const { generated, store, mode, log } = options;
  const clock: Clock = createClock(), faults = createFaults(), people = createPeople(generated);
  const services = createServices({ generated, store, people, faults, clock, mode });
  const context: CallContext = { generated, store, clock, log, people, services, faults, mode, version: options.version ?? '', calls: [], ended: new Set(), busy: { count: 0 } };
  const server: Server = {
    ...context, options, hono: new Hono(), jobs: createJobs(context), files: createFiles(options.files ?? '', options.pictures ?? ''),
    async load(state) {
      const offset = state.now ? Date.parse(state.now) - Date.now() : 0;
      if (Number.isNaN(offset)) throw new Error(`now: "${state.now}" is not a moment`);
      const data = await loadState(generated, store, state, new Date(Date.now() + offset).toISOString(), offset); // throws before anything changes
      clock.reset(offset);
      faults.clear();
      context.calls.length = 0;
      context.ended.clear();
      for (const f of state.fail ?? []) faults.set(f.call, f.code, f.times);
      for (const d of state.delay ?? []) faults.delay(d.call, d.ms);
      return data;
    },
    /** first start: demo data; later starts: the clock as it was, and what was not handed over yet */
    async start(set) {
      const meta = await store.read((tx) => tx.get('_meta', 'meta'));
      if (!meta) await server.load({ base: set });
      else {
        clock.reset(Number(meta.clock_offset_ms ?? 0));
        // the preview keeps its data from version to version: demo rows a change added join it, typed rows stay
        const loaded = (String(meta.content ?? '').split(':')[0] || set) as DemoSetName;
        const mark = demoMark(generated, loaded);
        if (mode === 'preview' && meta.content !== mark) {
          try {
            await mergeDemo(generated, store, loaded, clock.now());
            await store.write((tx) => tx.change('_meta', 'meta', { content: mark }));
          } catch (error) { // new demo rows that clash with typed ones: the app starts with the data it has
            log.line('warn', { text: 'the new demo data could not be added', error: describeError(error) });
          }
        }
      }
      await services.deliver();
    },
  };
  baseRoutes(server);
  apiRoutes(server);
  if (mode !== 'production') { testRoutes(server); demoRoutes(server); debugRoutes(server); }
  webRoutes(server);
  return server;
}
