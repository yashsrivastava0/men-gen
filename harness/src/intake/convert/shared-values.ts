/** Shared values: the book tells in prose when they are kept and emptied; code reads the clear cases (design 2.12). */
import type { EmptyOn, KeptIn, ReloadOn, SharedRecord } from '../../contracts/index.ts';
import type { Book } from '../book-schema.ts';
import { byKey, fieldType, screensOf, type Scope } from './scope.ts';

type BookShared = Book['shared'][number];

export function sharedValues(scope: Scope): Record<string, SharedRecord> {
  return byKey(scope.book.shared, (x) => x.name, (x) => {
    const kept_in = keptIn(x);
    const empties = x.emptied_when.filter((t) => !/do(es)? not empty/.test(t));
    const owner = empties.some((t) => /sign(ing|ed|s)? out|sign out|account|signs in/i.test(t)) ? 'user' as const : 'phone' as const;
    const empty_on = emptyOn(empties, owner, kept_in);
    const reload_on = reloadOn(x.reload_after);
    scope.guessed.push(`shared ${x.name}: kept in ${kept_in}, belongs to the ${owner}, emptied on ${empty_on.join(', ') || 'nothing'}, `
      + `loaded again on ${reload_on.join(', ') || 'nothing'}`);
    return {
      id: x.id, means: x.means,
      fields: byKey(x.fields, (f) => f.name, (f) => ({
        type: fieldType(f.type), many: f.many || f.type === 'list', means: f.means, refers_to: f.refers_to, choices: f.choices,
      })),
      field_order: x.fields.map((f) => f.name), kept: x.kept, kept_in, owner, empty_on, reload_on,
      emptied_when: x.emptied_when, reload_after: x.reload_after, written_by: screensOf(scope, x.written_by),
      read_by: screensOf(scope, x.read_by), by: 'book',
    };
  });
}

function keptIn(x: BookShared): KeptIn {
  if (/fixed in the app/i.test(x.kept)) return 'fixed';
  if (x.fields.some((f) => /token|password|secret/.test(f.name))) return 'secure';
  return /on this phone|app is closed, |also when the app is closed|installed/i.test(x.kept) ? 'phone' : 'memory';
}

function emptyOn(texts: string[], owner: 'user' | 'phone', kept: KeptIn): EmptyOn[] {
  const says = (pattern: RegExp) => texts.some((t) => pattern.test(t));
  const found: EmptyOn[] = [];
  if (says(/sign(ing|ed)? out|“Sign out”/i)) found.push('sign_out');
  if (owner === 'user' && kept !== 'fixed') found.push('other_user');
  if (says(/account/i)) found.push('account_deleted');
  if (says(/(it|screen|page).* is left/i)) found.push('screen_left');
  if (says(/^the app is closed/i)) found.push('app_closed');
  if (says(/” worked/)) found.push('call_ok');
  return found;
}

function reloadOn(texts: string[]): ReloadOn[] {
  const says = (pattern: RegExp) => texts.some((t) => pattern.test(t));
  const found: ReloadOn[] = [];
  if (says(/app is opened|every opening|when the app opens/i)) found.push('app_open');
  if (says(/internet is back|connection is back/i)) found.push('online');
  if (says(/to the front/i)) found.push('foreground');
  if (says(/every \d+ (minute|second)/i)) found.push('every');
  if (says(/^after “/)) found.push('call_ok');
  return found;
}
