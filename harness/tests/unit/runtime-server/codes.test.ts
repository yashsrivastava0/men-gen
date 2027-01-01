/** Signing in by code: a book has no table for codes, so the server keeps each one with its time. */
import { z } from 'zod';
import { expect, it } from 'vitest';
import { generated, tinyServer } from './tiny-app.ts';

type Send = {
  code(o: object): Promise<{ ok: boolean; digits?: string }>;
  codesSent(o: object): Promise<number>;
  checkCode(o: object): Promise<string>;
};
type Args = { input: { email: string; code: string }; send: Send; fail: (code: string, value?: unknown, options?: object) => never; tx: { find(thing: string, where: object): Promise<{ id: string } | null> } };
const handler = (run: (a: Args) => Promise<unknown>) => async () => ({ default: { callName: '', isStub: false, run } });
const call = (name: string, path: string, errors: Record<string, number>) => ({ name, id: name, method: 'POST', path, pathFields: [], area: 'a', signIn: false, roles: [], writes: true, repeat: 'none', keyField: '', timeLimitMs: 10_000, live: false, refreshMs: 0, reloads: [], errors });

// exactly what a calls worker would write for a book with "sign in by code" and no table of codes
const withSignIn = {
  ...generated,
  calls: {
    ...generated.calls,
    requestCode: call('requestCode', '/sign-in/codes', { too_many_codes: 429 }),
    signIn: call('signIn', '/sign-in', { wrong_code: 401, code_expired: 410, too_many_tries: 429 }),
  },
  inputs: { ...generated.inputs, requestCode: z.object({ email: z.string() }), signIn: z.object({ email: z.string(), code: z.string() }) },
  handlers: {
    ...generated.handlers,
    requestCode: handler(async ({ input, send, fail }) => {
      if ((await send.codesSent({ to: input.email, minutes: 10 })) >= 5) return fail('too_many_codes');
      const sent = await send.code({ to: input.email, by: 'mail' });
      return sent.ok ? { sent_to: input.email } : fail('failed');
    }),
    signIn: handler(async ({ input, send, fail }) => {
      const state = await send.checkCode({ to: input.email, code: input.code, minutes: 10, tries: 3 });
      if (state === 'expired') return fail('code_expired');
      if (state === 'too_many') return fail('too_many_tries');
      if (state === 'wrong') return fail('wrong_code', null, { keep: true });
      return { member_id: 'anna' };
    }),
  },
};

async function server(mode = 'test') {
  const made = await tinyServer(mode, { generated: withSignIn });
  const ask = (code: string | null, email = 'Anna@Example.com') => (code === null
    ? made.ask('POST', '/api/sign-in/codes', { email }, '')
    : made.ask('POST', '/api/sign-in', { email, code }, ''));
  if (mode === 'test') await made.ask('POST', '/__test/load', { base: 'typical', now: '2027-01-01T08:00:00Z' });
  if (mode === 'test') await made.ask('POST', '/__test/clock', { hold: true });
  return { ...made, code: ask, later: (minutes: number) => made.ask('POST', '/__test/clock', { advance: minutes * 60_000 }) };
}

it('the code that was sent signs in, once; the address counts without its capitals', async () => {
  const s = await server();
  expect((await s.code('123456')).json.code).toBe('wrong_code'); // none was sent yet
  expect((await s.code(null)).json.ok).toBe(true);
  const message = (await s.ask('GET', '/__test/messages')).json.at(-1);
  expect(message).toMatchObject({ channel: 'mail', code: '123456' }); // a test can type it
  expect((await s.code('000000')).json.code).toBe('wrong_code');
  expect((await s.code('123456', 'anna@example.com')).json).toMatchObject({ ok: true, value: { member_id: 'anna' } });
  expect((await s.code('123456')).json.code).toBe('wrong_code'); // used up
});

it('a code older than the book allows has run out, and only so many are sent', async () => {
  const s = await server();
  await s.code(null);
  await s.later(11);
  expect((await s.code('123456')).json.code).toBe('code_expired');
  for (let i = 0; i < 5; i++) expect((await s.code(null)).json.ok).toBe(true); // the old one is outside the 10 minutes
  expect((await s.code(null)).json.code).toBe('too_many_codes');
  await s.later(11);
  expect((await s.code(null)).json.ok).toBe(true);
});

it('wrong tries are counted when the handler keeps them', async () => {
  const s = await server();
  await s.code(null);
  for (let i = 0; i < 3; i++) expect((await s.code('999999')).json.code).toBe('wrong_code');
  expect((await s.code('123456')).json.code).toBe('too_many_tries');
  await s.code(null); // a new code starts again
  expect((await s.code('123456')).json.ok).toBe(true);
});

it('outside a test the code is chance', async () => {
  const s = await server('preview');
  const seen = new Set<string>();
  for (let i = 0; i < 3; i++) {
    await s.code(null, `p${i}@example.com`);
    seen.add(String((await s.ask('GET', '/__demo/messages')).json.at(-1).code));
  }
  expect([...seen].every((x) => /^\d{6}$/.test(x))).toBe(true);
  expect(seen.size > 1 || !seen.has('123456')).toBe(true);
});
