/** A screen recording the owner gives as a reference becomes a few still pictures (frames.swift, part of macOS). */
import { execFile } from 'node:child_process';
import { join } from 'node:path';

/** Writes `<to><n>.jpg` for n from 1; answers how many. Throws with the reason in plain words. */
export type CutFrames = (recording: string, to: string, count: number, side: number) => Promise<number>;

const SWIFT = '/usr/bin/swift';
const SCRIPT = join(import.meta.dirname, 'frames.swift');

export const cutFrames: CutFrames = (recording, to, count, side) => new Promise((done, fail) => {
  // nothing of the environment but what swift needs: this process may hold keys
  const env = Object.fromEntries(['PATH', 'HOME', 'TMPDIR'].flatMap((name) => (process.env[name] ? [[name, process.env[name]]] : [])));
  execFile(SWIFT, [SCRIPT, recording, to, String(count), String(side)], { timeout: 180_000, env }, (error, out, said) => {
    const made = Number(out.trim());
    if (!error && made > 0) return done(made);
    const why = said.split('\n').filter((line) => line.trim() && !line.includes('warning:') && !line.startsWith(' ')).at(-1);
    return fail(new Error(why?.slice(0, 200) ?? (error ? 'this Mac could not run swift (the Command Line Tools)' : 'no picture came out of it')));
  });
});
