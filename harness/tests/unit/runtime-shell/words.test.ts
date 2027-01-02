/** Words and formats (design 3.2 "Words, money, dates") and the list of abilities. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { chooseLanguage, fill, findWord, keyOfId, pluralKey, tidOf } from '../../../template/runtime/app/words/fill.ts';
import { createFormat } from '../../../template/runtime/app/words/format-core.ts';

const at = (language: string, zone = 'Europe/Berlin', currency: string | null = 'EUR') =>
  createFormat({ language: () => language, country: null, currency, zone: () => zone, today: () => '2027-06-13' });
const plain = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');

describe('sentences', () => {
  it('a missing value gives nothing and is named, never "{day}"', () => {
    expect(fill('Until {day} at eight', {})).toEqual({ text: 'Until at eight', missing: ['day'] });
  });
  it('puts values in once: braces a person typed stay', () => {
    expect(fill('{a} {b}', { a: '{b}', b: 'x' }).text).toBe('{b} x');
  });
  it('falls back to the main language, and to null', () => {
    const all = { en: { k: 'yes' }, de: {} };
    expect(findWord(all, 'k', 'de', 'en')).toBe('yes');
    expect(findWord(all, 'z', 'de', 'en')).toBeNull();
  });
  it('takes the plural form when it is written, else the plain key', () => {
    const all = { en: { 'n.one': '1 task', 'n.other': '{count} tasks' } };
    expect([pluralKey(all, 'n', 1, 'en', 'en'), pluralKey(all, 'n', 3, 'en', 'en'), pluralKey(all, 'm', 1, 'en', 'en')]).toEqual(['n.one', 'n.other', 'm']);
  });
  it('chooses the person\'s choice, then the phone, then the main language', () => {
    expect(chooseLanguage(['en', 'de'], ['de-AT'], null)).toBe('de');
    expect(chooseLanguage(['en', 'de'], ['de-AT'], 'en')).toBe('en');
    expect(chooseLanguage(['en', 'de'], ['fr-FR'], null)).toBe('en');
  });
  it('names a repeated element by its entity', () => {
    expect([tidOf('SCR-006.done', 'task-1'), tidOf('SCR-006.done')]).toEqual(['SCR-006.done:task-1', 'SCR-006.done']);
  });
});

describe('formats', () => {
  it('money knows the decimals of its currency', () => {
    expect(plain(at('en').money({ amount: 1250, currency: 'EUR' }))).toBe('€12.50');
    expect(plain(at('en').money({ amount: 1250, currency: 'JPY' }))).toBe('¥1,250');
    expect(plain(at('de').money(1250))).toBe('12,50 €');
    // price leaves out the zeros of a whole amount, and only those
    expect([16000, 1250, 0].map((amount) => plain(at('en').price({ amount, currency: 'INR' })))).toEqual(['₹160', '₹12.50', '₹0']);
    expect(plain(at('en').price({ amount: 1250, currency: 'JPY' }))).toBe('¥1,250');
  });
  it('a plain date never slips a day, in any zone', () => {
    for (const zone of ['Pacific/Pago_Pago', 'Pacific/Kiritimati']) expect(at('en', zone).day('2027-06-14')).toBe('Monday, June 14');
    expect(at('en').day('2028-06-14', 'short')).toContain('2028');
  });
  it('says today, tomorrow and yesterday, else the date', () => {
    const f = at('en');
    expect([f.relativeDay('2027-06-13'), f.relativeDay('2027-06-14'), f.relativeDay('2027-06-12')]).toEqual(['today', 'tomorrow', 'yesterday']);
    expect(f.relativeDay('2027-06-20')).toBe('Sunday, June 20');
  });
  it('a moment is shown in the phone\'s zone; nothing gives nothing', () => {
    expect(plain(at('en', 'Pacific/Kiritimati').moment('2027-06-13T12:00:00Z'))).toBe('tomorrow, 2:00 AM');
    expect([at('en').day(null), at('en').money(undefined), at('en').moment(null)]).toEqual(['', '', '']);
  });
});

it('capabilities.json uses only the three words, and the sheet stays short', () => {
  const root = new URL('../../../template/runtime/', import.meta.url);
  const known = JSON.parse(readFileSync(new URL('capabilities.json', root), 'utf8')) as { phone: Record<string, string>; places_max: number };
  expect(new Set(Object.values(known.phone))).toEqual(new Set(['works', 'web stand-in', 'missing']));
  expect(known.places_max).toBe(5);
  expect(readFileSync(new URL('api-sheet.txt', root), 'utf8').split('\n').length).toBeLessThan(220);
});

it('a sentence asked by a button\'s ID is the one the book wrote under the screen\'s name', () => {
  const all = { en: { 'welcome.come_in.wrong_code': 'That code is not right.', 'SCR-002.title': 'Own key' } };
  const names = { 'SCR-001': 'welcome', 'SCR-002': 'week' };
  expect(keyOfId(all, 'SCR-001.come_in.wrong_code', names, 'en', 'en')).toBe('welcome.come_in.wrong_code');
  expect(keyOfId(all, 'SCR-002.title', names, 'en', 'en')).toBe('SCR-002.title');
  expect(keyOfId(all, 'SCR-001.come_in.done', names, 'en', 'en')).toBe('SCR-001.come_in.done');
});
