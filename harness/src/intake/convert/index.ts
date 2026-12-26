/** Book -> app model, version 1 (design 2.5). The same book gives the same model. */
import type { AppModel, AssetRecord } from '../../contracts/index.ts';
import type { Book } from '../book-schema.ts';
import { appFacts, roles } from './app-facts.ts';
import { components, demo, everywhere, journeys, messages, phone, rules, words } from './app-wide.ts';
import { calls } from './calls.ts';
import { examples, groups, hardScreen } from './groups.ts';
import { look } from './look.ts';
import { makeScope } from './scope.ts';
import { screens } from './screens.ts';
import { sharedValues } from './shared-values.ts';
import { things } from './things.ts';

export interface Converted { model: AppModel; guessed: string[]; notBuilt: string[] }

export function convertBook(book: Book, o: {
  bookHash: string; answers: { country: string | null; currency: string | null }; assets: Record<string, AssetRecord>;
}): Converted {
  const scope = makeScope(book);
  for (const r of book.routes) if (!scope.built.has(r.id)) scope.notBuilt.push(`${r.id} ${r.name}: the book has no text for this screen`);
  const people = roles(scope);
  const pages = screens(scope);
  const grouped = groups(pages, people);
  for (const [id, group] of Object.entries(grouped)) for (const s of group.screens) pages[s]!.group = id;
  const picked = examples(pages, people);
  const model: AppModel = {
    model_schema: 'agent5.app.v1', model_version: 1,
    source: { book_schema: book.schema, book_hash: o.bookHash, label: book.meta.label },
    app: appFacts(scope, o.answers), roles: people, groups: grouped, journeys: journeys(scope), things: things(scope),
    calls: calls(scope), shared: sharedValues(scope), rules: rules(scope), messages: messages(scope), phone: phone(scope),
    everywhere: everywhere(scope), words: words(scope), look: look(scope), components: components(scope), demo: demo(scope),
    assets: o.assets, screens: pages, examples: picked, hard_screen: hardScreen(pages, picked), removed: [],
  };
  return { model, guessed: scope.guessed, notBuilt: scope.notBuilt };
}
