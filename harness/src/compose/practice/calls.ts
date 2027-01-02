/** The calls worker: one handler for each call of its area, made from the call's method, fields and errors (design 3.5). */
import type { AppModel, CallRecord, TaskRecord, ThingRecord } from '../../contracts/index.ts';
import { renewsSignIn, signsIn } from '../../core/index.ts';
import { answerOf, groupOf, whereOf, type Around } from './call-outputs.ts';
import { byName, movesOf, personThing, plainValue, refOf, scopeFor, scopeOf, senseOf, stateField, targetState, type CallSense } from './sense.ts';
import { camel, dot, file, key, mostOf, q, safe, sorted, wordsOf } from './text.ts';
import { answer, type PracticeAnswer } from './types.ts';

export function calls(model: AppModel, task: TaskRecord): PracticeAnswer {
  const mine = sorted(model.calls).filter(([, call]) => call.area === task.area);
  const made = mine.map(([name, call]) => ({ name, ...handlerOf(model, name, call) }));
  return answer(
    made.map((one) => ({ path: `shared/calls/${one.area}/${one.name}.ts`, content: one.content })),
    `The ${made.length} call${made.length === 1 ? '' : 's'} of ${task.area ?? 'this area'} read and write the demo data.`,
    { assumptions: made.filter((one) => one.unsent.length).map((one) => `${one.name} never answers ${one.unsent.join(', ')}: the model does not say how to see it.`) },
  );
}

interface Steps { lines: string[]; sent: Set<string> }

export function handlerOf(model: AppModel, name: string, call: CallRecord): { area: string; content: string; unsent: string[] } {
  const person = personThing(model);
  const group = groupOf(model);
  const read = senseOf(model, call);
  // what a signed-in person does to the own row, whatever else the fields point at: leaving, or "adding" who is there already
  const own = !!person && call.sign_in && call.writes && (leaves(name) || (read.kind === 'add' && read.thing === person));
  const sense: CallSense = own ? { kind: 'change', thing: person, idInput: null } : read;
  const scope = sense.thing ? scopeFor(model, sense.thing, call.who) : null;
  const a: Around = { model, call, thing: sense.thing, row: null, rows: null, person, scope, group: group?.thing ?? null, groupField: group?.field ?? '' };
  const steps: Steps = { lines: [], sent: new Set() };

  if (person && (signsIn(model, name) || renewsSignIn(model, name))) signInSteps(a, steps);
  else if (sendsSignInCode(model, name)) sendSteps(a, steps);
  else {
    groupSteps(a, steps, group);
    if (sense.kind === 'list') listSteps(a, steps);
    else if (sense.kind === 'get') getSteps(a, sense, steps);
    else if (sense.kind === 'add') addSteps(a, name, steps);
    else if (sense.kind === 'change') changeSteps(a, name, sense, steps);
    else if (sense.kind === 'remove') removeSteps(a, sense, steps);
    else otherSteps(a, name, steps);
  }
  const body = `${steps.lines.join('\n')}\n  return ${answerOf(a)} as never;`;
  const before: string[] = [];
  const uses = (word: string): boolean => new RegExp(`\\b${word}\\b`).test(body + before.join('\n'));
  if (uses('group') && group) before.unshift(`  const group = ${dot('mine?', group.field)} ? await tx.get(${q(group.thing)}, ${dot('mine', group.field)}) : null;`);
  if (uses('mine') && person) before.unshift(`  const mine = await tx.get(${q(person)}, me.userId);`);
  else if (uses('mine')) before.unshift('  const mine = null;');
  const all = `${before.join('\n')}\n${body}`;
  const given = ['input', 'me', 'tx', 'now', 'fail', 'send'].filter((word) => new RegExp(`\\b${word}\\b`).test(all));
  // the wrapper itself answers these two (design 3.5, steps 1 and 2)
  const unsent = Object.keys(call.errors).filter((code) => !steps.sent.has(code) && !['signed_out', 'not_valid', 'not_allowed'].includes(code)).sort();
  return {
    area: call.area, unsent,
    content: file([
      `/** ${call.id} ${name}: ${safe(call.does)} */`,
      `import { ${/\baddDays\(/.test(all) ? 'addDays, ' : ''}${/\bdaysBetween\(/.test(all) ? 'daysBetween, ' : ''}handle } from '@server';`,
      '',
      `export default handle(${q(name)}, async (${given.length ? `{ ${given.join(', ')} }` : ''}) => {`,
      // the book check asks for every named failure: what a practice handler cannot tell is written down, never made up
      ...unsent.map((code) => `  // impossible: ${code}, only in this practice handler: the model does not say how to see it`),
      ...all.split('\n').filter((line) => line.trim()),
      '});',
    ]),
  };
}

// ------------------------------------------------------------------ whose rows

function code(call: CallRecord, test: RegExp, status?: number): string | null {
  const codes = Object.keys(call.errors).sort();
  return codes.find((c) => test.test(c)) ?? (status ? codes.find((c) => call.errors[c]!.status === status) ?? null : null);
}
function refuse(s: Steps, name: string | null, what: string): string {
  if (!name) return `return fail('not_found'); // ${what}`;
  s.sent.add(name);
  return `return fail(${q(name)});`;
}

/** A person outside the group, or a page of an older group, gets the book's own answer. */
function groupSteps(a: Around, s: Steps, group: { thing: string; field: string } | null): void {
  const outside = code(a.call, /^not_in_|^no_/);
  if (!group || !outside) return;
  const given = Object.keys(a.call.in).find((n) => !a.call.in[n]!.of && refOf(a.model, a.call.in[n]!.ref)?.thing === group.thing && refOf(a.model, a.call.in[n]!.ref)?.field === 'id');
  const wrong = given && a.call.in[given]!.required ? ` || ${dot('mine', group.field)} !== ${dot('input', given)}` : '';
  s.lines.push(`  if (!${dot('mine?', group.field)}${wrong}) ${refuse(s, outside, 'not in the group')}`);
}

function gone(record: ThingRecord): string | null {
  return record.states.find((state) => /^(deleted|removed|gone)$/.test(state.name))?.name ?? null;
}

/** `row` or the book's "not found": missing, taken away, or of other people. */
function rowSteps(a: Around, sense: CallSense, s: Steps, lost: 'fail' | 'leave'): void {
  const thing = a.thing!;
  const record = a.model.things[thing]!;
  // a key that is not the ID: whoever holds it may reach the row, also one of somebody else
  const by = sense.idInput ? refOf(a.model, a.call.in[sense.idInput]!.ref)?.field ?? 'id' : 'id';
  if (by !== 'id') s.lines.push(`  const row = await tx.find(${q(thing)}, { ${key(by)}: ${dot('input', sense.idInput!)} });`);
  else if (sense.idInput) s.lines.push(`  const row = await tx.get(${q(thing)}, ${dot('input', sense.idInput)}${a.call.in[sense.idInput]!.required ? '' : " ?? ''"});`);
  else if (thing === a.person) s.lines.push('  const row = mine;');
  else if (thing === a.group) s.lines.push('  const row = group;');
  else s.lines.push(`  const row = (await tx.list(${q(thing)}, ${whereOf(a, thing, null, null)})).rows.at(-1) ?? null;`);
  const tests = ['!row'];
  const state = stateField(record);
  const deleted = gone(record);
  if (state && deleted) tests.push(`${dot('row', state)} === ${q(deleted)}`);
  if (a.scope && sense.idInput && by === 'id') tests.push(a.scope.mine ? `${dot('row', a.scope.field)} !== ${dot('mine?', a.scope.mine)}` : `${dot('row', a.scope.field)} !== mine?.id`);
  // for the staff, who may reach the rows of everybody: still only for somebody the app knows
  if (!a.scope && a.person && a.call.sign_in && thing !== a.person && scopeOf(a.model, thing)) tests.push('!mine');
  a.row = 'row';
  if (lost === 'leave') s.lines.push(`  const there = !(${tests.join(' || ')});`);
  else if (!sense.idInput && !code(a.call, /^not_found$/, 404)) a.row = 'row?'.slice(0, 3);
  else s.lines.push(`  if (${tests.join(' || ')}) ${refuse(s, code(a.call, /^not_found$|_not_found$|_gone$|_over$/, 404), 'the row is not there')}`);
  // a link is for somebody else: who sent it may not answer it, and nobody who is not signed in
  if (by !== 'id' && a.call.sign_in) {
    const sender = Object.values(record.fields).find((f) => f.type === 'reference' && !f.many && f.refers_to === a.person && /_by$/.test(f.name));
    s.lines.push(`  if (${sender ? `${dot('row', sender.name)} === me.userId` : '!me.userId'}) ${refuse(s, code(a.call, /^not_allowed$/, 403), 'it is not for this caller')}`);
  }
}

// ------------------------------------------------------------------ reading

function orderOf(record: ThingRecord): string | null {
  const fields = byName(record).filter((f) => !f.many);
  const found = fields.find((f) => f.type === 'date') ?? fields.find((f) => /^(position|number|order|rank)$/.test(f.name))
    ?? fields.find((f) => f.type === 'moment') ?? fields.find((f) => /^(name|title|label)$/.test(f.name));
  return found ? (found.type === 'moment' ? `-${found.name}` : found.name) : null;
}

function listSteps(a: Around, s: Steps): void {
  const thing = a.thing!;
  const record = a.model.things[thing]!;
  const order = orderOf(record);
  const where = whereOf(a, thing, null, null).slice(1, -1).trim();
  const options = [where, order && `order: [${q(order)}]`].filter(Boolean).join(', ');
  s.lines.push(`  const all = (await tx.list(${q(thing)}, {${options ? ` ${options} ` : ''}})).rows;`);
  const filters: string[] = [];
  for (const [name, f] of Object.entries(a.call.in)) {
    if (f.of) continue;
    const ref = refOf(a.model, f.ref);
    const given = dot('input', name);
    // "week_start", "from_day": where a span begins or ends, not the one day a row must have
    const bound = f.type === 'date' || f.type === 'moment' ? (/(^from_|_from$|_start$|^since$)/.test(name) ? '>=' : /(^until_|_until$|_end$|_to$)/.test(name) ? '<=' : '===') : '===';
    if (ref?.thing === thing && ref.field !== 'id') filters.push(`(${given} === undefined || ${given} === null || ${bound === '===' ? `${dot('row', ref.field)} === ${given}` : `String(${dot('row', ref.field)}) ${bound} ${given}`})`);
    else if (/^(q|query|search|search_text|text)$/.test(name) && f.type === 'text') filters.push(`(!${given} || JSON.stringify(row).toLowerCase().includes(${given}.toLowerCase()))`);
  }
  s.lines.push(filters.length ? `  const rows = all.filter((row) => ${filters.join(' && ')});` : '  const rows = all;');
  a.rows = 'rows';
}

function getSteps(a: Around, sense: CallSense, s: Steps): void {
  rowSteps(a, sense, s, 'fail');
  if (a.row === 'row' && !s.lines.some((line) => line.includes('!row'))) {
    s.lines.push(`  if (!row) ${refuse(s, code(a.call, /^not_found$|signed_out/, 404), 'there is none yet')}`);
  }
}

// ------------------------------------------------------------------ writing

/** `at most 300 tasks` in the error or in a limit of the thing. */
function fullSteps(a: Around, thing: string, s: Steps): void {
  const full = code(a.call, /_full$|^full$|too_many/);
  if (!full || full === 'too_many_tries') return;
  const record = a.model.things[thing]!;
  const stem = full.replace(/_full$/, '').replace(/s$/, '');
  if (!wordsOf(thing).join('_').includes(stem) && stem !== 'full') return;
  const texts = [a.call.errors[full]!.when, record.how_many, ...byName(record).map((f) => f.limits)];
  const most = texts.map(mostOf).find((n) => n !== null && n > 0);
  if (!most) return;
  s.lines.push(`  if ((await tx.count(${q(thing)}, ${whereOf(a, thing, null, null).replace(/^\{ where: (.*) \}$/, '$1')})) >= ${most}) ${refuse(s, full, 'full')}`);
}

/** `name_taken`, `already_exists`: another visible row with the same text. */
function takenSteps(a: Around, thing: string, s: Steps, not: string | null): void {
  const record = a.model.things[thing]!;
  for (const taken of Object.keys(a.call.errors).sort()) {
    if (!/_(taken|exists)$|^already_exists$/.test(taken) || s.sent.has(taken)) continue;
    const stem = taken.replace(/_?(already_)?(taken|exists)$/, '').replace(/^already$/, '');
    const inputs = Object.entries(a.call.in).filter(([, f]) => !f.of && refOf(a.model, f.ref)?.thing === thing && f.type === 'text');
    const by = record.unique.flatMap((u) => u.fields).map((name) => inputs.find(([, f]) => refOf(a.model, f.ref)!.field === name)).find(Boolean)
      ?? inputs.find(([, f]) => wordsOf(stem).includes(wordsOf(refOf(a.model, f.ref)!.field).at(-1) ?? ''));
    if (!by) continue;
    const field = refOf(a.model, by[1].ref)!.field;
    s.lines.push(
      `  const same = (await tx.list(${q(thing)}, ${whereOf(a, thing, null, null)})).rows`,
      `    .some((one) => ${not ? `one.id !== ${not} && ` : ''}String(${dot('one', field)} ?? '').trim().toLowerCase() === String(${dot('input', by[0])} ?? '').trim().toLowerCase());`,
      `  if (same) ${refuse(s, taken, 'taken')}`,
    );
    return;
  }
}

/** Every field of a new row: what was sent, whose it is, when, the first state; the rest stays empty. */
function newRow(a: Around, thing: string): string {
  const record = a.model.things[thing]!;
  const scope = scopeOf(a.model, thing);
  const inputs = Object.entries(a.call.in).filter(([, f]) => !f.of);
  const lines = byName(record).flatMap((f) => {
    if (f.name === 'id') return [];
    const sent = inputs.find(([, x]) => x.ref === `${thing}.${f.name}`) ?? inputs.find(([n, x]) => n === f.name && !refOf(a.model, x.ref))
      // a new row of one thing made "for" another: the sent ID of that other one
      ?? (f.type === 'reference' && !f.many ? inputs.find(([, x]) => { const to = refOf(a.model, x.ref); return to?.thing === f.refers_to && to.field === 'id' && x.required; }) : undefined);
    const plain = plainValue(f.type, f.choices, f.many, q);
    const set = (value: string): string[] => [`    ${key(f.name)}: ${value},`];
    if (sent) return set(sent[1].required ? dot('input', sent[0]) : `${dot('input', sent[0])} ?? ${f.required || f.many ? plain : 'null'}`);
    if (f.name === codeField(a, thing) && Object.keys(a.call.in).some((n) => /e_?mail|phone(_number)?$/.test(n))) return set('made.digits');
    if (f.name === stateField(record)) return set(q(record.states.find((x) => x.start)?.name ?? record.states[0]?.name ?? f.choices[0] ?? ''));
    if (scope && scope.field === f.name) return set(scope.mine ? `${dot('mine?', scope.mine)} ?? null` : 'mine?.id ?? null');
    if (f.type === 'reference' && f.refers_to === a.person) return set(f.many ? '[me.userId]' : f.required || /^(created|added|saved|made|sent|asked|starter|author)/.test(f.name) ? 'me.userId' : 'null');
    if (f.many) return set('[]');
    if (f.type === 'moment' && (f.required || /^(created|added|saved|made|sent|asked)_at$/.test(f.name))) return set('now');
    if (f.type === 'whole_number' && /^(number|position|order|rank)$/.test(f.name)) return set(`Number((await tx.max(${q(thing)}, ${q(f.name)}, ${whereOf(a, thing, null, null).replace(/^\{ where: (.*) \}$/, '$1')})) ?? 0) + 1`);
    if (f.type === 'reference' && f.required && f.refers_to) return set(`(await tx.list(${q(f.refers_to)}, { limit: 1 })).rows[0]?.id ?? null`);
    return set(f.required ? plain : 'null');
  });
  const text = lines.join('\n');
  return `{\n${text}\n  }`;
}

/** A sign-in code is made and sent by the pretend mail service; it shows in the demo panel. */
function codeSteps(a: Around, thing: string, s: Steps): void {
  const to = Object.entries(a.call.in).find(([n, f]) => !f.of && /e_?mail|phone(_number)?$/.test(n))?.[0];
  if (!codeField(a, thing) || !to) return;
  s.lines.push(`  const made = await send.code({ to: ${dot('input', to)}, by: ${/mail/.test(to) ? "'mail'" : "'sms'"} });`, "  if (!made.ok) return fail('failed');");
}
const codeField = (a: Around, thing: string): string | null => (a.call.sign_in || Object.keys(a.call.in).some((n) => /digits|code|otp/.test(n)) ? null
  : Object.keys(a.model.things[thing]!.fields).find((n) => /^(digits|code|otp|pin)$/.test(n)) ?? null);

function addSteps(a: Around, name: string, s: Steps): void {
  const thing = a.thing!;
  const already = code(a.call, /^already_in_|^already_(?!exists)/);
  if (already && thing === a.group) s.lines.push(`  if (${dot('mine?', a.groupField)}) ${refuse(s, already, 'already')}`);
  fullSteps(a, thing, s);
  takenSteps(a, thing, s, null);
  codeSteps(a, thing, s);
  s.lines.push(`  const row = await tx.add(${q(thing)}, ${newRow(a, thing)} as never);`);
  if (thing === a.group && a.person) s.lines.push(`  if (mine) await tx.change(${q(a.person)}, mine.id, { ${key(a.groupField)}: row.id } as never);`);
  a.row = 'row';
  void name;
}

function changeSteps(a: Around, name: string, sense: CallSense, s: Steps): void {
  const thing = a.thing!;
  const record = a.model.things[thing]!;
  rowSteps(a, sense, s, 'fail');
  if (!s.lines.some((line) => line.includes('!row'))) s.lines.push(`  if (!row) ${refuse(s, code(a.call, /^not_found$|signed_out/, 404), 'the row is not there')}`);
  const inputs = Object.entries(a.call.in).filter(([n, f]) => !f.of && n !== sense.idInput && refOf(a.model, f.ref)?.thing === thing && refOf(a.model, f.ref)!.field !== 'id');
  const moved = code(a.call, /^changed_meanwhile$/);
  for (const [n, f] of inputs.filter(([n]) => /^(shown|seen|old|last)_/.test(n))) {
    const field = refOf(a.model, f.ref)!.field;
    if (moved && (n === `shown_${field}` || n === `seen_${field}`)) s.lines.push(`  if (${dot('input', n)} !== undefined && ${dot('row', field)} !== ${dot('input', n)}) ${refuse(s, moved, 'changed')}`);
  }
  const sent = inputs.filter(([n, f]) => !/^(shown|seen)_/.test(n) && n !== a.call.key_field && refOf(a.model, f.ref)!.field !== a.scope?.field);
  const state = stateField(record);
  const moves = movesOf(a.model, record, name);
  const target = state && !sent.some(([, f]) => refOf(a.model, f.ref)!.field === state) ? moves[0]?.to ?? targetState(record, name, a.call) : null;
  if (state && target) {
    const already = code(a.call, /^already_/);
    // the same request sent twice is only the same when the same person holds the row
    const mine = moves.length && a.call.sign_in && !startsAt(record, target) ? holderOf(a, record, target, () => true)?.name : undefined;
    s.lines.push(already ? `  if (${dot('row', state)} === ${q(target)}) ${refuse(s, already, 'already')}`
      : `  if (${dot('row', state)} === ${q(target)}${mine ? ` && ${dot('row', mine)} === me.userId` : ''}) return ${answerOf({ ...a, row: 'row' })} as never; // sent twice: nothing changes`);
  }
  // in any other state than the book's own starting ones somebody else was faster
  const faster = code(a.call, /_meanwhile$|_taken$|_gone$/, 409);
  if (state && target && moves.length && faster && !s.sent.has(faster)) {
    s.lines.push(`  if (![${[...new Set(moves.map((m) => m.from))].map(q).join(', ')}].includes(${dot('row', state)})) ${refuse(s, faster, 'somebody was faster')}`);
  }
  if (sent.some(([, f]) => f.type === 'text')) takenSteps(a, thing, s, 'row.id');
  s.lines.push('  const patch: Record<string, unknown> = {};');
  for (const [n, f] of sent) s.lines.push(`  if (${dot('input', n)} !== undefined) ${dot('patch', refOf(a.model, f.ref)!.field)} = ${dot('input', n)};`);
  if (state && target) s.lines.push(`  ${dot('patch', state)} = ${q(target)};`);
  if (thing === a.person && a.groupField && leaves(name)) s.lines.push(`  ${dot('patch', a.groupField)} = null;`);
  for (const f of byName(record)) {
    if (sent.some(([, x]) => refOf(a.model, x.ref)!.field === f.name) || f.many) continue;
    const stem = f.name.replace(/_(at|by|on)$/, '');
    if (stem === f.name || !(['changed', 'updated', 'saved'].includes(stem) || stem === target)) continue;
    if (f.type === 'moment') s.lines.push(`  ${dot('patch', f.name)} = now;`);
    else if (f.type === 'date') s.lines.push(`  ${dot('patch', f.name)} = now.slice(0, 10);`);
    else if (f.type === 'reference' && f.refers_to === a.person && a.call.sign_in) s.lines.push(`  ${dot('patch', f.name)} = me.userId;`);
  }
  if (state && target && moves.length) holderSteps(a, record, target, s);
  // a call such as "take this task" sends no value: the only thing it can set is the person who presses
  if (!sent.length && !target) {
    const taker = byName(record).find((f) => f.type === 'reference' && !f.many && !f.required && f.refers_to === a.person && !/_by$/.test(f.name));
    if (taker && a.call.sign_in) s.lines.push(`  ${dot('patch', taker.name)} = me.userId;`);
  }
  s.lines.push(`  const saved = await tx.change(${q(thing)}, row.id, patch as never);`);
  a.row = 'saved';
}

const startsAt = (record: ThingRecord, state: string): boolean => record.states.find((x) => x.start)?.name === state;

/** The field that says who has the row: `lent_to` for the state `lent`. */
function holderOf(a: Around, record: ThingRecord, target: string, free: (name: string) => boolean): ThingRecord['fields'][string] | undefined {
  const back = startsAt(record, target);
  return byName(record).find((f) => !f.many && !f.required && free(f.name) && f.type === 'reference' && f.refers_to === a.person && !/_by$/.test(f.name)
    && (back || wordsOf(f.name).includes(wordsOf(target)[0] ?? '')));
}

/** `lent_to` and `back_on`: who has it and until when. Back in the first state both are empty again. */
function holderSteps(a: Around, record: ThingRecord, target: string, s: Steps): void {
  const back = startsAt(record, target);
  const set = (name: string): boolean => s.lines.some((line) => line.includes(`${dot('patch', name)} =`));
  const open = byName(record).filter((f) => !f.many && !f.required && !set(f.name));
  const holder = holderOf(a, record, target, (name) => !set(name));
  if (!holder || !a.call.sign_in) return;
  s.lines.push(`  ${dot('patch', holder.name)} = ${back ? 'null' : 'me.userId'};`);
  const day = open.find((f) => f.type === 'date' && /back|until|due|end/.test(f.name));
  const days = Object.entries(a.call.in).find(([n, f]) => !f.of && f.type === 'whole_number' && /days/.test(n))?.[0];
  if (day && back) s.lines.push(`  ${dot('patch', day.name)} = null;`);
  else if (day && days) s.lines.push(`  ${dot('patch', day.name)} = addDays(now.slice(0, 10), ${dot('input', days)});`);
}

function removeSteps(a: Around, sense: CallSense, s: Steps): void {
  const thing = a.thing;
  if (!thing) return;
  const record = a.model.things[thing]!;
  rowSteps(a, sense, s, 'leave');
  const lost = code(a.call, /^not_found$|_gone$/, 404);
  if (lost && a.call.repeat !== 'delete') s.lines.push(`  if (!there) ${refuse(s, lost, 'gone')}`);
  const state = stateField(record);
  const deleted = gone(record);
  s.lines.push(state && deleted
    ? `  if (there && row) await tx.change(${q(thing)}, row.id, { ${key(state)}: ${q(deleted)} } as never); // already gone: also a yes`
    : `  if (there && row) await tx.remove(${q(thing)}, row.id); // already gone: also a yes`);
  // a person who leaves takes along what is theirs: where the book does not say so the store refuses to leave such rows
  if (thing === a.person && !(state && deleted) && record.on_delete === 'unknown') {
    const before = pointing(a.model, thing, 'row', [thing]);
    if (before.length) s.lines.splice(-1, 0, '  if (there && row) {', ...before.map((line) => `    ${line}`), '  }');
  }
  a.row = null;
}

/** Takes away what cannot be without this row, and what cannot be without that; a pointer that may be empty is emptied. */
function pointing(model: AppModel, thing: string, row: string, path: string[]): string[] {
  return sorted(model.things).flatMap(([other, record]) => byName(record).flatMap((f) => {
    if (f.type !== 'reference' || f.refers_to !== thing || f.many || path.includes(other)) return [];
    const one = `${camel(other)}${path.length}`;
    const rows = `for (const ${one} of (await tx.list(${q(other)}, { where: { ${key(f.name)}: ${row}.id } })).rows)`;
    if (!f.required) return [`${rows} await tx.change(${q(other)}, ${one}.id, { ${key(f.name)}: null } as never);`];
    return [`${rows} {`, ...pointing(model, other, one, [...path, other]).map((line) => `  ${line}`), `  await tx.remove(${q(other)}, ${one}.id);`, '}'];
  }));
}

const leaves = (name: string): boolean => /^(leave|quit)/.test(wordsOf(name)[0] ?? '');

/** Calls that change the person's own place, or nothing the model names. */
function otherSteps(a: Around, name: string, s: Steps): void {
  if (a.call.writes && a.groupField && a.person && leaves(name)) {
    s.lines.push(`  if (mine) await tx.change(${q(a.person)}, mine.id, { ${key(a.groupField)}: null } as never);`);
  }
}

// ------------------------------------------------------------------ demo sign-in (design 3.5)

const CONTACT = /e_?mail|phone(_number)?$/;
const CODE_INPUT = /code|digits|otp|pin/;

/**
 * The call that asks for a sign-in code the server keeps: open to everybody, given only an address, and another call signs
 * in with a code that points at nothing in the book. A book with its own record of codes writes and checks that record.
 */
function sendsSignInCode(model: AppModel, name: string): boolean {
  const call = model.calls[name]!;
  const sent = Object.keys(call.in).filter((n) => !call.in[n]!.of);
  if (call.sign_in || !call.writes || signsIn(model, name) || sent.length !== 1 || !CONTACT.test(sent[0]!)) return false;
  return Object.entries(model.calls).some(([other, c]) => signsIn(model, other) && Object.entries(c.in).some(([n, f]) => CODE_INPUT.test(n) && !f.ref));
}

function sendSteps(a: Around, s: Steps): void {
  const to = Object.keys(a.call.in).find((n) => !a.call.in[n]!.of)!;
  const many = code(a.call, /too_many|_limit$/, 429);
  if (many) {
    s.sent.add(many);
    s.lines.push(`  if ((await send.codesSent({ to: ${dot('input', to)}, minutes: 10 })) >= 5) return fail(${q(many)});`);
  }
  const server = code(a.call, /^server/, 500);
  if (server) s.sent.add(server);
  s.lines.push(`  const made = await send.code({ to: ${dot('input', to)}, by: ${/mail/.test(to) ? "'mail'" : "'sms'"} });`, `  if (!made.ok) return fail(${q(server ?? 'failed')});`);
}

/** Signing in is finding or making a demo person. A code that was asked for must be the one that was sent. */
function signInSteps(a: Around, s: Steps): void {
  const person = a.person!;
  const inputs = Object.entries(a.call.in).filter(([, f]) => !f.of);
  const wrong = code(a.call, /^wrong_/, 401);
  const byId = inputs.find(([, f]) => refOf(a.model, f.ref)?.thing === person && refOf(a.model, f.ref)?.field === 'id');
  const known = inputs.find(([n, f]) => /e_?mail|phone(_number)?$|user_?name/.test(n) && f.type === 'text') ?? inputs.find(([, f]) => refOf(a.model, f.ref)?.thing === person && f.type === 'text');
  const digits = inputs.find(([n]) => /code|digits|otp|pin/.test(n));
  const field = known && (a.model.things[person]!.fields[known[0]]?.name ?? (refOf(a.model, known[1].ref)?.thing === person ? refOf(a.model, known[1].ref)!.field : null));
  const at = digits && refOf(a.model, digits[1].ref);
  // no thing of the book keeps a sent code: the server does
  const kept = !!digits && !!known && CONTACT.test(known[0]) && !(at && at.thing !== person) && Object.keys(a.model.calls).some((name) => sendsSignInCode(a.model, name));
  if (kept) {
    s.lines.push(`  const checked = await send.checkCode({ to: ${dot('input', known[0])}, code: ${dot('input', digits[0])} });`);
    const old = code(a.call, /expired|too_old/);
    if (old) s.lines.push(`  if (checked === 'expired') ${refuse(s, old, 'too old')}`);
    s.lines.push(`  if (checked !== 'ok') ${refuse(s, wrong ?? 'wrong_sign_in', 'wrong code')}`);
  }
  if (at && known && at.thing !== person) {
    const codeField = Object.keys(a.model.things[at.thing]!.fields).find((n) => n === known[0]);
    if (codeField) {
      s.lines.push(`  const sent = (await tx.list(${q(at.thing)}, { where: { ${key(codeField)}: ${dot('input', known[0])} } })).rows.at(-1);`);
      s.lines.push(`  if (!sent || ${dot('sent', at.field)} !== ${dot('input', digits[0])}) ${refuse(s, wrong, 'wrong code')}`);
    }
  }
  if (byId) {
    s.lines.push(`  const row = await tx.get(${q(person)}, ${dot('input', byId[0])});`, `  if (!row) ${refuse(s, wrong ?? code(a.call, /not_found/, 404), 'nobody here')}`);
  } else if (field && known) {
    const joins = Object.keys(a.call.errors).every((c) => c === 'not_valid' || c.startsWith('already')) || digits || /sign.?up|register|join|create/i.test(a.call.path + a.call.does);
    s.lines.push(`  const found = await tx.find(${q(person)}, { ${key(field)}: ${dot('input', known[0])} });`);
    if (joins || !wrong) s.lines.push(`  const row = found ?? (await tx.add(${q(person)}, ${newRow(a, person)} as never));`);
    else s.lines.push(`  if (!found) ${refuse(s, wrong, 'nobody here')}`, '  const row = found;');
  } else {
    s.lines.push(`  const row = (await tx.list(${q(person)}, { limit: 1 })).rows[0];`, `  if (!row) ${refuse(s, wrong, 'no demo person')}`);
  }
  a.thing = person;
  a.row = 'row';
}
