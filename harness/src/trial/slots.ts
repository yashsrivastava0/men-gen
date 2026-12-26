/**
 * At most `trials.max` trials at a time (design 7.14). Every trial has its own folder trial/<slot>/, emptied before and
 * after use. A tap session keeps its slot between calls only while nobody else waits: it is parked and may be closed.
 */
import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { Seats } from '../core/index.ts';

export interface Slot { name: string; dir: string; dataDir: string; logFile: string; release(): Promise<void> }
interface Parked { slot: Slot; close: () => Promise<void> }

export class Slots {
  private readonly seats: Seats;
  private readonly used = new Set<number>();
  private readonly parked: Parked[] = [];
  private readonly root: string;
  constructor(root: string, max: number) {
    this.root = root;
    this.seats = new Seats(Math.max(1, max));
  }

  get waiting(): number {
    return this.seats.queued;
  }

  async take(signal?: AbortSignal): Promise<Slot> {
    if (this.used.size >= this.seats.limit) await this.parked.shift()?.close();
    const giveBack = await this.seats.take(signal);
    let number = 1;
    while (this.used.has(number)) number += 1;
    this.used.add(number);
    const dir = join(this.root, `slot-${number}`);
    const release = async () => {
      this.unpark(slot);
      await rm(dir, { recursive: true, force: true }).finally(() => {
        this.used.delete(number);
        giveBack();
      });
    };
    const slot: Slot = { name: `slot-${number}`, dir, dataDir: join(dir, 'data'), logFile: join(dir, 'server.log'), release };
    try {
      await rm(dir, { recursive: true, force: true });
      await mkdir(slot.dataDir, { recursive: true });
    } catch (error) {
      await release();
      throw error;
    }
    return slot;
  }

  /** The slot is idle: somebody who waits may close it. */
  async park(slot: Slot, close: () => Promise<void>): Promise<void> {
    if (this.waiting > 0) return close();
    this.parked.push({ slot, close });
  }

  unpark(slot: Slot): void {
    const at = this.parked.findIndex((p) => p.slot === slot);
    if (at >= 0) this.parked.splice(at, 1);
  }
}
