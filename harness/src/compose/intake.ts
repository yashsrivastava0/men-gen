/** Phase 0 for one book, with the parts of a composed harness: nothing is written but the answer (design 2.4). */
import type { AppModelStore, IntakeInput, IntakeResult, JobName } from '../contracts/index.ts';
import { JOBS } from '../contracts/index.ts';
import { runIntake, thisMachine } from '../intake/index.ts';
import { bookFolder } from './build-options.ts';

export interface IntakeOptions {
  answers?: { country: string | null; currency: string | null };
  inputsDir?: string;
  allowUnverifiedHash?: boolean;
}
/** The one-argument form the commands use. */
export interface IntakeRequest extends IntakeOptions { bookDir: string }

/** Intake joined with the app model's check, so `check` and `build` refuse what phase 1 would stop on. */
export const intakeWith = (check: AppModelStore['check']) => (input: IntakeInput): Promise<IntakeResult> => runIntake(input, thisMachine, check);

export async function checkBook(
  parts: { probe: (jobs: JobName[]) => ReturnType<NonNullable<IntakeInput['probe']>>; models: Pick<AppModelStore, 'check'> } & Pick<IntakeInput, 'paths' | 'config'>,
  bookDir: string,
  o: IntakeOptions,
): Promise<IntakeResult> {
  return intakeWith(parts.models.check)({
    bookDir: await bookFolder(bookDir),
    paths: parts.paths,
    config: parts.config,
    answers: o.answers ?? { country: null, currency: null },
    probe: () => parts.probe([...JOBS]),
    ...(o.inputsDir ? { inputsDir: o.inputsDir } : {}),
    ...(o.allowUnverifiedHash ? { allowUnverifiedHash: true } : {}),
  });
}
