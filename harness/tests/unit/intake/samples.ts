/** The two sample books of this repository as app models, made the way intake makes them, so no test waits for a file of one machine. */
import { join, resolve } from 'node:path';
import type { AppModel } from '../../../src/contracts/index.ts';
import { convertBook } from '../../../src/intake/convert/index.ts';
import { readBook } from '../../../src/intake/index.ts';

const SAMPLES = resolve(import.meta.dirname, '../../../../docs/spec-agent/outputs/stand-in-2026-12-25');
const BOOKS = { 'box-by-box': 'run_01MAPJBN8DD3ME1P9J6J4DM8ZH', 'morning-bread': 'run_01MAPJ73DC7FVQ8MSTWVDV9C6Y' };

export type SampleName = keyof typeof BOOKS;
export const sampleNames = Object.keys(BOOKS) as SampleName[];

export async function sampleModel(name: SampleName): Promise<AppModel> {
  const read = await readBook(join(SAMPLES, BOOKS[name], 'book'), 20_000_000);
  if (!read.book) throw new Error(`The sample book ${name} could not be read: ${read.problem}`);
  return convertBook(read.book, { bookHash: read.bookHash, answers: { country: null, currency: null }, assets: {} }).model;
}
