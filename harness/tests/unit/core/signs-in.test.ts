/** One rule for who gets the phone in, for the call table and the practice handlers: a guest order never, a sign-up always. */
import { expect, it } from 'vitest';
import { handlerOf } from '../../../src/compose/practice/calls.ts';
import type { AppModel } from '../../../src/contracts/index.ts';
import { personIn, signsIn } from '../../../src/core/index.ts';

const value = (type: string, ref = '') => ({ type, book_type: type, required: true, many: false, ref, of: '', means: '', with_error: '', choices: [] });
const thing = (...names: string[]) => ({
  fields: Object.fromEntries(names.map((name) => [name, { name, type: name === 'id' ? 'id' : 'text', many: false, required: true, choices: [], refers_to: '' }])),
  field_order: names, states: [], moves: [], unique: [],
});
const call = (path: string, out: object) => ({
  method: 'POST', path, area: 'a', does: '', sign_in: false, writes: true, in: { email: value('text', '') }, out, out_order: Object.keys(out), errors: {},
});
/** No `me`; one button, which makes the call and goes on to another screen. */
const app = (things: object, role: string, name: string, made: object, next: 'needed' | 'not_needed') => ({
  things, roles: { 'ROL-001': { name: role } }, shared: {}, calls: { [name]: made },
  screens: { 'SCR-001': { sign_in: 'not_needed', actions: { a: { call: name, leads_to: 'SCR-002' } } }, 'SCR-002': { sign_in: next, actions: {} } },
}) as unknown as AppModel;
const flagged = (model: AppModel, name: string) => signsIn(model, name);

it.each(['Customer', 'Member'])('a guest order that answers with the %s it saved does not sign the phone in', (person) => {
  const made = call('/orders', { order_id: value('id', 'Order.id'), [`${person.toLowerCase()}_id`]: value('id', `${person}.id`) });
  const model = app({ Order: thing('id', 'email'), [person]: thing('id', 'email') }, 'Guest', 'createOrder', made, 'not_needed');

  expect(flagged(model, 'createOrder')).toBe(false);
  expect(handlerOf(model, 'createOrder', model.calls['createOrder']!).content).toContain("tx.add('Order'");
});

it('a second guest order is not swallowed when the order is the only thing with an address', () => {
  const model = app({ Order: thing('id', 'email') }, 'Guest', 'createOrder', call('/orders', { order_id: value('id', 'Order.id') }), 'not_needed');
  const { content } = handlerOf(model, 'createOrder', model.calls['createOrder']!);

  expect(flagged(model, 'createOrder')).toBe(false);
  expect(content).toContain("tx.add('Order'");
  expect(content).not.toContain('tx.find(');
});

it('a sign-up signs in when only the address and the next screen say who the person is', () => {
  const made = call('/clients', { client_id: value('id', 'Client.id') });
  // `Booking` has an address too and comes first by name
  const model = app({ Booking: thing('id', 'email'), Client: thing('id', 'email') }, 'Guest', 'createClient', made, 'needed');

  expect(flagged(model, 'createClient')).toBe(true);
  expect(handlerOf(model, 'createClient', model.calls['createClient']!).content).toContain("tx.find('Client'");
});

it.each([['signInWithCode', true], ['userSignUp', true], ['log_in', true], ['register', true], ['assignInstructor', false], ['catalogInfo', false]] as const)(
  'by its name alone, %s gets the phone in: %s',
  (name, expected) => {
    const made = call('/x', { member_id: value('id', 'Member.id') });
    expect(flagged(app({ Member: thing('id', 'email') }, 'Guest', name, made, 'not_needed'), name)).toBe(expected);
  },
);

it('says under which name a sign-in answers with the person, and keeps silent when two could be it', () => {
  const two = { phone_id: value('id', 'Phone.id'), flat_id: value('id', 'Flat.id') };
  const model = app({ Phone: thing('id'), Flat: thing('id') }, 'Flat', 'signInWithCode', call('/auth/code', two), 'needed');
  model.shared['me'] = { fields: { id: { refers_to: 'Phone' } } } as never;

  expect(personIn(model, 'signInWithCode')).toBe('phone_id');
  model.calls['signInWithCode']!.out['old_phone_id'] = value('id', 'Phone.id') as never;
  expect(personIn(model, 'signInWithCode')).toBeNull();
});
