/** While a build runs on a Mac, sleep is held off (design 4.14, `caffeinate -i -w <pid>`). On another system nothing happens. */
import { spawn } from 'node:child_process';

/** Returns what gives sleep back. `-w` ends the hold by itself when the harness dies. */
export function holdSleep(o: { platform?: NodeJS.Platform; pid?: number; run?: typeof spawn } = {}): () => void {
  if ((o.platform ?? process.platform) !== 'darwin') return () => {};
  const child = (o.run ?? spawn)('caffeinate', ['-i', '-w', String(o.pid ?? process.pid)], { stdio: 'ignore' });
  child.on('error', () => {}); // a Mac without caffeinate builds all the same
  child.unref();
  return () => void child.kill();
}
