/** Things, their fields, states and store facts (design 2.5). */
import type { FieldRecord, ThingRecord } from '../../contracts/index.ts';
import type { Book } from '../book-schema.ts';
import { byKey, fieldType, screensOf, type Scope } from './scope.ts';

type BookThing = Book['things'][number];

export function things(scope: Scope): Record<string, ThingRecord> {
  return byKey(scope.book.things, (t) => t.name, (t) => ({
    id: t.id, label: t.label, means: t.means, whose: t.whose, how_many: t.how_many,
    fields: byKey(t.fields, (f) => f.name, (f): FieldRecord => ({
      name: f.name, type: fieldType(f.type, f.limits), book_type: f.type, required: f.required, many: f.many || f.type === 'list',
      choices: f.choices, refers_to: f.refers_to, unit: f.unit, limits: f.limits, means: f.means, written_by: f.written_by,
      seen_by: f.seen_by, formula: f.formula, example: f.example, by: 'book',
    })),
    field_order: t.fields.map((f) => f.name),
    states: t.states.map((x) => ({ name: x.name, label: x.label, means: x.means, start: x.start, final: x.final })),
    moves: t.moves.map((m) => ({
      id: m.id, from: m.frm, to: m.to, who: m.who, by: m.by, others_see: m.others_see, message: m.message,
    })),
    unique: unique(scope, t), on_delete: onDelete(scope, t), screens: screensOf(scope, t.screens), by: 'book',
  }));
}

function unique(scope: Scope, t: BookThing): ThingRecord['unique'] {
  const found: ThingRecord['unique'] = [];
  for (const f of t.fields) {
    if (!/each only once/.test(f.limits) || f.many) continue;
    const inside = /only once in the same (\w+)/.exec(f.limits)?.[1];
    const owner = inside && t.fields.some((x) => x.name === inside) ? [inside] : [];
    found.push({ fields: [...owner, f.name] });
    scope.guessed.push(`${t.name}.${f.name}: unique${owner.length ? ` inside ${owner[0]}` : ''}, from “${f.limits}”`);
  }
  return found;
}

function onDelete(scope: Scope, t: BookThing): ThingRecord['on_delete'] {
  const gone = t.states.find((x) => x.final && /delet|remov|taken_out|ended/.test(x.name));
  const answer = gone ? 'state' : 'unknown';
  scope.guessed.push(`${t.name}: on delete ${gone ? `it goes into the state ${gone.name}` : 'unknown, the rules worker decides'}`);
  return answer;
}
