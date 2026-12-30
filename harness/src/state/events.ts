/** state/events.jsonl: what the web page is fed from. `seq` never goes back, also not after a restart (design 4.16). */
import type { Clock, HarnessEvent, HarnessEventType } from '../contracts/index.ts';
import { redactDeep } from '../core/index.ts';
import { LineFile } from './lines.ts';

const KEPT = 20_000; // events held in memory; older ones are read from the file

export function createEvents(path: string, clock: Clock, onProblem: (error: unknown) => void) {
  const file = new LineFile<HarnessEvent>(path, false);
  const listeners = new Set<(e: HarnessEvent) => void>();
  let recent: HarnessEvent[] = [];
  let seq = 0;

  return {
    async load(): Promise<void> {
      const rows = await file.read();
      seq = Math.max(seq, rows.at(-1)?.seq ?? 0);
      recent = rows.slice(-KEPT);
    },
    emit(type: HarnessEventType, data: Record<string, unknown>, at: { task?: string; screen?: string } = {}): void {
      seq += 1;
      const event = redactDeep(structuredClone({ seq, ts: clock.now().toISOString(), type, ...at, data })) as HarnessEvent;
      recent.push(event);
      if (recent.length > KEPT * 1.2) recent = recent.slice(-KEPT);
      file.append(event).catch(onProblem);
      for (const listener of [...listeners]) {
        try {
          listener(structuredClone(event)); // a page that breaks must not stop the build
        } catch (error) {
          onProblem(error);
        }
      }
    },
    /** events with this number or a higher one */
    from(fromSeq = 0): HarnessEvent[] {
      const first = recent[0]?.seq ?? 0;
      const older = first > 1 && fromSeq < first ? file.readNow().filter((e) => e.seq < first) : [];
      return structuredClone([...older, ...recent].filter((e) => e.seq >= fromSeq));
    },
    subscribe(fn: (e: HarnessEvent) => void): () => void {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    idle: () => file.idle(),
  };
}
