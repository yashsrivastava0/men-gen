/** One rule for "this value is a whole row, not its ID", for the types, the practice handlers and what a worker reads. */
import type { CallField } from '../contracts/index.ts';

/**
 * The thing whose whole row an answer's value is, or ''. The book types it `reference` at Task.id and names it `task`;
 * with named parts under it the model holds it as a `record`. `doer` and `sent_order` are IDs.
 */
export function wholeRow(field: CallField, name: string): string {
  const reference = field.type === 'reference' || (field.type === 'record' && field.book_type === 'reference');
  if (!reference || !field.ref.endsWith('.id')) return '';
  const thing = field.ref.split('.')[0]!;
  return thing.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toLowerCase() === name ? thing : '';
}
