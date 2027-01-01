/** Book -> app model, version 1 (design 2.5). The same book gives the same model. */
import type { AppModel, AssetRecord } from '../../contracts/index.ts';
import type { Book } from '../book-schema.ts';
import { appFacts, roles } from './app-facts.ts';
import { addSentences, components, demo, everywhere, journeys, messages, phone, rules, words } from './app-wide.ts';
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
  taste?: { always: string[]; never: string[] };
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
  addSentences(model);
  addTopArt(model);
  // the owner's taste rules hold for the look, beside what the person of the book asked for (design 2.1, who wins)
  model.look.character.must_hold = [...model.look.character.must_hold, ...(o.taste?.always ?? [])];
  model.look.character.must_not = [...model.look.character.must_not, ...(o.taste?.never ?? [])];
  return { model, guessed: scope.guessed, notBuilt: scope.notBuilt };
}

/** Every app with main places draws a large sign for the top of each, so that no two apps and no two places look alike. */
function addTopArt(model: AppModel): void {
  const main = [...new Set(Object.values(model.look.navigation.places).flat())].filter((id) => model.screens[id]).sort();
  if (!main.length || model.components['TopArt']) return;
  model.components['TopArt'] = {
    id: 'TopArt', used_on: main, states: main.map((id) => model.screens[id]!.name), reader: '', by: 'harness',
    job: 'The large drawing in the coloured top of a main place: a thing of this app, in the style of the look. Decoration, never pressed.',
    holds: `place: the name of the main place, one of ${main.map((id) => `${model.screens[id]!.name} (${model.screens[id]!.title})`).join(', ')}. A drawing of its own for each, 150 points wide, its lower edge cut by the top.`,
  };
}
