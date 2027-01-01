/** B1 to B6: the book as a whole. */
import type { IntakeItem } from '../../contracts/index.ts';
import type { Book } from '../book-schema.ts';
import type { ReadBook } from '../read-book.ts';
import { item, twice } from './item.ts';

const AGAIN = 'Print the book again in agent 3.';

export function checkShape(read: ReadBook): IntakeItem[] {
  const shape = item('B1', 'block', read.problem ? [read.problem, ...read.places] : [], 'The book cannot be read.', AGAIN, 'The book was read.');
  const extra = item('B1', 'info', read.unknown, 'The book has parts this harness does not know. They are kept and not used.', 'Nothing.', 'No unknown parts.');
  return read.unknown.length ? [shape, extra] : [shape];
}

export function checkWhole(book: Book, read: ReadBook, o: { allowUnverified: boolean; screensMax: number }): IntakeItem[] {
  const written = book.works.map((w) => w.id);
  const incomplete = written.filter((id) => !book.routes.some((r) => r.id === id) || !book.briefs.some((x) => x.id === id)
    || !book.screen_looks.some((l) => l.id === id && l.layouts.length > 0));
  const missing = book.routes.map((r) => r.id).filter((id) => !written.includes(id) && !book.meta.only.includes(id));
  // A book that says in meta.only which screens it holds is an honest part: the rest is left out and listed.
  const silent = book.meta.only.length ? book.meta.only.filter((id) => !written.includes(id)) : missing;
  const holes = [...incomplete, ...silent, ...(written.length ? [] : ['no screen is written'])];
  const standIn = /MOCK|STAND-IN/.test(book.meta.label);
  const same = read.expectedHash !== '' && read.expectedHash === read.bookHash;
  const level = o.allowUnverified ? 'warn' : 'block';
  const ids: [string, string[]][] = [
    ['screens', book.routes.map((r) => r.id)], ['screen texts', written], ['calls', book.operations.map((x) => x.id)],
    ['call names', book.operations.map((x) => x.name)], ['things', book.things.map((x) => x.name)], ['rules', book.rules.map((x) => x.id)],
    ['shared values', book.shared.map((x) => x.name)], ['messages', book.messages.map((x) => x.id)],
    ['journeys', book.paths.map((x) => x.id)], ['components', book.components.map((x) => x.name)], ['roles', book.people.map((x) => x.id)],
    ['elements', book.works.flatMap((w) => [...w.parts, ...w.inputs, ...w.actions, ...w.moments, ...w.tests,
      ...w.actions.flatMap((a) => a.failures)].map((x) => x.id))],
  ];
  const doubled = ids.flatMap(([kind, all]) => [...twice(all), ...(all.includes('') ? ['an empty ID'] : [])].map((id) => `${kind}: ${id}`));
  return [
    item('B2', 'warn', standIn ? [book.meta.label] : [], 'The texts of this book are stand-ins, not written by the product.', 'Use it for trying only.', 'The book is a real one.'),
    item('B3', level, same ? [] : [`expected ${read.expectedHash || 'nothing: run.json is missing'}`, `found ${read.bookHash}`],
      'The book on disk is not the one that was approved.', `${AGAIN} For a stand-in book: add --allow-unverified-hash to the command.`, 'The book is the approved one.'),
    item('B4', 'block', holes, 'Parts of the book are missing.', 'Let agent 3 finish these screens.', 'Every screen the book promises is complete.'),
    item('B4', 'warn', book.meta.only.length ? missing : [], 'This is a part of a book. These screens are not built. A part may be built for now; the owner decides later whether it should stop the build.', 'Let agent 3 write the rest for the whole app.', 'The book holds every screen.'),
    item('B5', 'block', written.length > o.screensMax ? [`${written.length} screens`] : [], `The app has more than ${o.screensMax} screens.`,
      'Raise intake.screens_max or make the app smaller.', 'The number of screens is within the limit.'),
    item('B6', 'block', doubled, 'Some IDs or names stand twice or are empty.', AGAIN, 'Every ID is there once.'),
  ];
}
