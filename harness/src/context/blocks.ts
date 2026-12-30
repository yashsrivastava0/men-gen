/** Keeps each shared block once per phase in state/blocks/<sha256>.txt, so later workers send the same bytes (design 6.4). */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { SharedNote } from '../contracts/index.ts';
import { SerialQueue, canonicalJson, readJson, sha256, writeAtomic } from '../core/index.ts';
import { noteText } from './notes.ts';
import { tokensOf } from './text.ts';

interface Pin { hash: string; revision: number }
/** Past this, notes cost more than writing the block again (design 6.7). */
const NOTES_ROOM = 5000;

export class BlockStore {
  private readonly dir: string;
  private readonly queue = new SerialQueue();
  constructor(stateDir: string) {
    this.dir = join(stateDir, 'blocks');
  }

  /** The kept text when notes explain every difference; else the new text, which is then kept. */
  keep(key: string, fresh: string, notes: SharedNote[], pinned: boolean): Promise<{ text: string; revision: number }> {
    return this.queue.run(async () => {
      const index = await readJson<Record<string, Pin>>(join(this.dir, 'index.json')).catch(() => ({}) as Record<string, Pin>);
      const hash = sha256(fresh);
      const old = index[key];
      const newest = Math.max(0, ...notes.map((n) => n.revision));
      if (pinned && old && old.hash !== hash) {
        const since = notes.filter((n) => n.revision > old.revision);
        const kept = await readFile(join(this.dir, `${old.hash}.txt`), 'utf8').catch(() => null);
        if (kept !== null && since.length > 0 && tokensOf(since.map(noteText).join('')) <= NOTES_ROOM) return { text: kept, revision: old.revision };
      }
      await writeAtomic(join(this.dir, `${hash}.txt`), fresh);
      if (pinned) await writeAtomic(join(this.dir, 'index.json'), canonicalJson({ ...index, [key]: { hash, revision: newest } }));
      return { text: fresh, revision: newest };
    });
  }
}
