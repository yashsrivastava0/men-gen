/** An append-only .jsonl file: rows in order, a torn last line dropped, anything else damaged stops the build (design 4.14). */
import { closeSync, openSync, readFileSync } from 'node:fs';
import { mkdir, open, readFile, truncate } from 'node:fs/promises';
import { dirname } from 'node:path';
import { HarnessError, SerialQueue, redact, redactDeep } from '../core/index.ts';

interface Parsed<T> { rows: T[]; goodBytes: number; needsNewline: boolean }

/** Only a last line without its newline may be broken: that is what a crash leaves. */
export function parseLines<T>(path: string, data: Buffer): Parsed<T> {
  const rows: T[] = [];
  let start = 0;
  for (let end = data.indexOf(10); end !== -1; end = data.indexOf(10, start)) {
    const line = data.toString('utf8', start, end);
    if (line.trim()) {
      try {
        rows.push(JSON.parse(line) as T);
      } catch {
        throw new HarnessError('damaged_state', `The file ${path} is damaged at byte ${start}. Nothing was changed. Put back a good copy of this file, then start again.`, { path });
      }
    }
    start = end + 1;
  }
  const rest = data.toString('utf8', start);
  if (!rest.trim()) return { rows, goodBytes: start, needsNewline: false };
  try {
    rows.push(JSON.parse(rest) as T);
    return { rows, goodBytes: data.length, needsNewline: true };
  } catch {
    return { rows, goodBytes: start, needsNewline: false };
  }
}

/** One row as it reaches the disk: secrets hidden in values and in keys. */
export function lineOf(row: unknown): string {
  return `${redact(JSON.stringify(redactDeep(row)))}\n`;
}

export class LineFile<T> {
  readonly path: string;
  private readonly flushEach: boolean;
  private readonly queue = new SerialQueue();
  private pending: string[] = [];
  private batch: Promise<void> | null = null;
  private repaired = false;

  /** flushEach: the promise of `append` resolves only when the row is on the disk itself, not just handed to the system */
  constructor(path: string, flushEach = true) {
    this.path = path;
    this.flushEach = flushEach;
  }

  async read(): Promise<T[]> {
    await this.queue.idle();
    const data = await readFile(this.path).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return Buffer.alloc(0);
      throw error;
    });
    return parseLines<T>(this.path, data).rows;
  }

  readNow(): T[] {
    let fd: number;
    try {
      fd = openSync(this.path, 'r');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw error;
    }
    try {
      return parseLines<T>(this.path, readFileSync(fd)).rows;
    } finally {
      closeSync(fd);
    }
  }

  /** Rows handed in while a write is running go out together, so many rows cost one flush. */
  append(row: unknown): Promise<void> {
    this.pending.push(lineOf(row));
    this.batch ??= this.queue.run(async () => {
      const text = this.pending.join('');
      this.pending = [];
      this.batch = null;
      await this.write(text);
    });
    return this.batch;
  }

  idle(): Promise<unknown> {
    return this.queue.idle();
  }

  private async write(text: string): Promise<void> {
    if (!this.repaired) await this.repair();
    const file = await open(this.path, 'a');
    try {
      await file.writeFile(text);
      if (this.flushEach) await file.sync();
    } catch (error) {
      this.repaired = false; // a half row may be on the disk: look again before the next write
      throw error;
    } finally {
      await file.close();
    }
  }

  /** Before the first write only, so that a second process which just reads never touches the file. */
  private async repair(): Promise<void> {
    await mkdir(dirname(this.path), { recursive: true });
    const data = await readFile(this.path).catch(() => null);
    if (data) {
      const { goodBytes, needsNewline } = parseLines(this.path, data);
      if (goodBytes < data.length) await truncate(this.path, goodBytes);
      if (needsNewline) {
        const file = await open(this.path, 'a');
        await file.writeFile('\n').finally(() => file.close());
      }
    }
    this.repaired = true;
  }
}
