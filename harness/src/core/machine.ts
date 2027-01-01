/**
 * How much may run side by side on this computer. Under 24 GB of memory fewer heavy jobs: measured on the gym app
 * (2027-01-01), a cold web bundle takes 2.5 GB, a whole-app check 2.6 GB and a type-checking thread 1 to 1.6 GB, so
 * three of each pass 16 GB and the computer swaps.
 */
import { createServer, type AddressInfo } from 'node:net';
import { totalmem } from 'node:os';

const SMALL_BELOW_BYTES = 24 * 2 ** 30;

export const isSmallMachine = (bytes: number = totalmem()): boolean => bytes < SMALL_BELOW_BYTES;

/** The setting, but on a small machine no more than `onSmall`. */
export const seatsFor = (configured: number, onSmall: number, bytes: number = totalmem()): number =>
  isSmallMachine(bytes) ? Math.min(configured, onSmall) : configured;

/** A loopback port nobody holds at this moment. */
export function freePort(): Promise<number> {
  return new Promise((done, fail) => {
    const server = createServer();
    server.once('error', fail);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => done(port));
    });
  });
}
