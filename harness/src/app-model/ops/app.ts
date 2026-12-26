/** app.set: name, currency, country, story day, and where each role starts. */
import { appFacts } from '../schema-records.ts';
import { find, list, operation, refuse, text, type Operation } from './draft.ts';

export const appOps: Operation[] = [
  operation({
    op: 'app.set', about: 'Sets facts of the app, or with `role` the first screen and main places of a role.', who: ['editor', 'intake', 'code'],
    args: { ...appFacts.omit({ languages: true, slug: true, scheme: true }).partial().shape, role: text.optional(), first_screen: text.optional(), main_places: list.optional() },
    example: { currency: 'EUR', country: 'DE' },
    run(d, { role, first_screen, main_places, ...facts }) {
      if (facts.currency && !/^[A-Z]{3}$/.test(facts.currency)) refuse('bad_args', 'A currency has three capital letters, like EUR.');
      if (!role && (first_screen || main_places)) refuse('bad_args', 'Give `role` with first_screen and main_places.');
      if (Object.keys(facts).length || !role) d.change('app', d.model.app, facts);
      if (!role) return;
      if (d.ctx.add_only) refuse('add_only', 'Main places stay while screens are built side by side.');
      const record = find(d.model.roles, role, 'role');
      d.bookFact('book', `Where ${record.name} starts`);
      d.change(role, record, { ...(first_screen ? { first_screen } : {}), ...(main_places ? { main_places } : {}) });
    },
  }),
];
