/** Ctrl+C once: pause and save. Twice: stop now (design 4.14). */
export function createInterrupt(o: { pause(): Promise<unknown>; stopNow(): void; say(line: string): void }): () => void {
  let presses = 0;
  return () => {
    presses += 1;
    if (presses === 1) {
      o.say('Pausing: running steps finish, then everything is saved. Press Ctrl+C again to stop now.');
      o.pause().catch((error: unknown) => o.say(`Could not pause: ${error instanceof Error ? error.message : String(error)}`));
    } else if (presses === 2) {
      o.say('Stopping now. Published work is safe.');
      o.stopNow();
    }
  };
}
