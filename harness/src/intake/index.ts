/** Phase 0: reads the book, checks it and the machine, and makes app model version 1 (design 2.1 to 2.6). */
import { join } from 'node:path';
import type { AppModel, AppModelStore, IntakeInput, IntakeItem, IntakeResult } from '../contracts/index.ts';
import { canonicalJson, writeAtomic } from '../core/index.ts';
import { checkLayouts, checkLookAndHoles, checkOrphans, checkWords } from './checks/content.ts';
import { checkDemo, checkFormulas } from './checks/demo.ts';
import { checkFonts } from './checks/fonts.ts';
import { item, notRun } from './checks/item.ts';
import { checkLinks, checkNames } from './checks/links.ts';
import { checkCapabilities, checkFoundation, checkMachine, thisMachine, type Machine } from './checks/machine.ts';
import { checkShape, checkWhole } from './checks/source.ts';
import { checkVerify } from './checks/verify.ts';
import { convertBook } from './convert/index.ts';
import { readInputs } from './inputs.ts';
import { readBook } from './read-book.ts';
import { estimate, makeReport, questionsFor, reportText } from './report.ts';
import { selfCheck } from './self-check.ts';

export { reportText } from './report.ts';
export { readBook, hashOf } from './read-book.ts';
export { selfCheck } from './self-check.ts';
export type { Book } from './book-schema.ts';
export { shippedFonts, thisMachine } from './checks/machine.ts';
export type { Machine } from './checks/machine.ts';

/**
 * The model is given whenever the book could be read and every name in it resolves, also when a blocker stops the build.
 * `modelCheck` is the app model's own check, the one phase 1 stops on: intake may not import it, so compose hands it in.
 */
export async function runIntake(input: IntakeInput, machine: Machine = thisMachine, modelCheck?: AppModelStore['check']): Promise<IntakeResult> {
  const { settings } = input.config;
  const read = await readBook(input.bookDir, settings.intake.file_max);
  const items: IntakeItem[] = checkShape(read);
  const { book } = read;
  let model: AppModel | null = null;
  let guessed: string[] = [];
  let not_built: string[] = [];
  let asked: IntakeResult['report']['questions'] = [];
  if (book) {
    const allowUnverified = input.allowUnverifiedHash ?? settings.intake.allow_unverified_hash;
    items.push(...checkWhole(book, read, { allowUnverified, screensMax: settings.intake.screens_max }), ...checkLinks(book), ...checkNames(book),
      ...checkWords(book), ...checkLayouts(book), ...checkOrphans(book), ...checkLookAndHoles(book), await checkCapabilities(book, input.paths),
      await checkFoundation(read.dir, input.paths), checkDemo(book), checkFormulas(book));
    const verified = await checkVerify(read.dir);
    const owner = await readInputs(input.inputsDir, input.paths.inputs, settings.intake.file_max);
    items.push(...verified.items, ...owner.items, checkFonts(book, owner.assets, (await machine.fontLibrary?.()) ?? []));
    asked = verified.questions;
    if (book.works.length && book.looks.length) {
      const made = convertBook(book, { bookHash: read.bookHash, answers: input.answers, assets: owner.assets, taste: owner.taste });
      guessed = made.guessed;
      not_built = [...made.notBuilt, ...book.offers.filter((o) => o.taken !== true).map((o) => `the offer ${o.id} “${o.title}”: not taken`)];
      const lost = selfCheck(made.model).map((x) => `${x.at}: ${x.names}`);
      const faults = (modelCheck?.(made.model) ?? []).map((x, i): IntakeItem => ({ id: `model.${i + 1}`, level: 'block', verdict: 'fail', say: x.why }));
      if (lost.length || !faults.length) {
        items.push(item('model', 'block', lost, 'Some names in the app model lead nowhere.', 'Let agent 3 mend these places.', 'Every name in the app model leads somewhere.'));
      }
      items.push(...faults); // each its own line: a report cuts the places of one item to five
      if (!lost.length && !faults.length) model = made.model;
    }
  }
  items.push(...await checkMachine(machine, input.paths, { freeMinGb: settings.disk.free_min_gb, port: settings.preview.port, readyTtlS: settings.intake.ready_ttl, live: input.config.live }));
  items.push(...(await models(input)));
  const questions = book ? [...questionsFor(book, input.answers), ...asked] : [];
  const report = makeReport(items, { questions, not_built, guessed, estimate: estimate(model, settings, input.config.models) });
  await writeAtomic(join(input.paths.state, 'intake-report.json'), canonicalJson(report));
  await writeAtomic(join(input.paths.state, 'intake-report.txt'), reportText(report));
  return { report, model, bookHash: read.bookHash };
}

/** R1 to R6 cost money, so they run only in live mode. */
async function models(input: IntakeInput): Promise<IntakeItem[]> {
  if (!input.config.live) return [notRun('R', 'info', 'Practice mode: no model was called, so the models were not tried.')];
  if (!input.probe) return [notRun('R1', 'block', 'The models were not tried: no probe was given.', 'Start the build through the harness command.')];
  return input.probe();
}
