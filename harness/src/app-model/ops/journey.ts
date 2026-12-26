/** journey.set, journey.remove: a path through the screens. A journey has no `by`: a number without H is the book's. */
import { journeyRecord } from '../schema-records.ts';
import { EDITORS, operation, refuse, same, text, type Operation } from './draft.ts';

const maker = (id: string) => (/-\d+$/.test(id) ? 'book' : '');

export const journeyOps: Operation[] = [
  operation({
    op: 'journey.set', about: 'Adds a journey, or changes the one `journey` names. Steps name real screens and buttons.', who: EDITORS,
    args: { journey: text.optional(), id: text.optional(), set: journeyRecord.partial().strict() },
    example: { set: { name: 'Writing a note', steps: [{ screen: 'SCR-006', action: '', does: 'Opens the list', hands_over: '', worries: '' }] } },
    run(d, { journey, id, set }) {
      const name = journey ?? id ?? '';
      const now = d.model.journeys[name];
      if (now) {
        if (Object.entries(set).some(([k, v]) => !same(now[k as keyof typeof now], v))) d.bookFact(maker(name), `The journey ${name}`);
        d.change(name, now, set);
        return;
      }
      if (journey) refuse('not_found', `There is no journey ${journey}. Leave \`journey\` out to add one.`);
      const twin = Object.entries(d.model.journeys).find(([, j]) => j.name === set.name);
      if (twin) return d.already(`${twin[0]} is "${twin[1].name}"`);
      if (!set.name || !set.steps?.length) refuse('bad_args', 'A new journey needs `name` and at least one step in `steps`.');
      const chosen = d.givenId(id, 'FLW-H');
      d.model.journeys[chosen] = { who: [], starts: '', branches: [], left_half_way: '', others_see: '', done_when: [], ...set, name: set.name, steps: set.steps };
      d.touch(chosen);
    },
  }),
  operation({
    op: 'journey.remove', about: 'Removes a journey and its tests.', who: EDITORS, removes: true, args: { journey: text }, example: { journey: 'FLW-H01' },
    run(d, { journey }) {
      if (!d.model.journeys[journey]) return d.already(`there is no journey ${journey}`);
      d.bookFact(maker(journey), `The journey ${journey}`);
      delete d.model.journeys[journey];
      d.retire(journey);
    },
  }),
];
