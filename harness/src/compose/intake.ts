/** Phase 0 for one book, with the parts of a composed harness: nothing is written but the answer (design 2.4). */
import type { IntakeInput, IntakeResult, JobName } from '../contracts/index.ts';
import { JOBS } from '../contracts/index.ts';
import { runIntake } from '../intake/index.ts';
import { bookFolder } from './build-options.ts';

export interface IntakeOptions {
  answers?: { country: string | null; currency: string | null };
  inputsDir?: string;
  allowUnverifiedHash?: boolean;
}
/** The one-argument form the commands use. */
export interface IntakeRequest extends IntakeOptions { bookDir: string }

export async function checkBook(
  parts: { probe: (jobs: JobName[]) => ReturnType<NonNullable<IntakeInput['probe']>> } & Pick<IntakeInput, 'paths' | 'config'>,
  bookDir: string,
  o: IntakeOptions,
): Promise<IntakeResult> {
  return runIntake({
    bookDir: await bookFolder(bookDir),
    paths: parts.paths,
    config: parts.config,
    answers: o.answers ?? { country: null, currency: null },
    probe: () => parts.probe([...JOBS]),
    ...(o.inputsDir ? { inputsDir: o.inputsDir } : {}),
    ...(o.allowUnverifiedHash ? { allowUnverifiedHash: true } : {}),
  });
}
