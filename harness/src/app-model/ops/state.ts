/** state.set: the states and moves of a thing, and its store facts (unique keys, what deleting does). */
import { z } from 'zod';
import { onDelete, thingMove, thingState, uniqueRule } from '../schema-records.ts';
import { find, operation, refuse, text, type Operation } from './draft.ts';

export const stateOps: Operation[] = [
  operation({
    op: 'state.set', about: 'Sets states and moves of a thing, or its store facts `unique` and `on_delete`.', who: ['editor', 'rules', 'shared-fixer', 'code'],
    args: { thing: text, states: z.array(thingState).optional(), moves: z.array(thingMove).optional(), unique: z.array(uniqueRule).optional(), on_delete: onDelete.optional() },
    example: { thing: 'Task', unique: [{ fields: ['id'] }], on_delete: 'refuse' },
    run(d, { thing, ...set }) {
      const t = find(d.model.things, thing, 'thing');
      if (d.ctx.actor !== 'editor' && d.ctx.actor !== 'code' && (set.states || set.moves)) refuse('not_allowed', 'You may set only the store facts `unique` and `on_delete`.');
      if (set.states && set.states.filter((x) => x.start).length !== 1) refuse('bad_args', `Exactly one state of ${thing} has \`start\`: true.`);
      if (d.change(thing, t, set, { free: ['unique', 'on_delete'], fixed: ['states', 'moves'] }) && set.states && t.fields.state) t.fields.state.choices = set.states.map((x) => x.name);
    },
  }),
];
