/** The reckoning behind the ready parts: no screen, no phone. What needs a browser is tried in the gallery. */
import { describe, expect, it } from 'vitest';
import { itemId, subId } from '../../../template/frontend/base/ids.ts';
import { longDay, monthOf, moveMonth, weekdayNames, weeksOf } from '../../../template/frontend/base/input/calendar.ts';
import { asNumber, cutTo, heardFromAbove, typedNumber } from '../../../template/frontend/base/input/typed.ts';
import { stillLeaving, withLeaving } from '../../../template/frontend/base/list/held.ts';
import { likeIt, pascal } from '../../../template/frontend/base/media/icon-names.ts';
import { cx } from '../../../template/frontend/theme/cx.ts';
import { fontRole, lettersOf } from '../../../template/frontend/theme/letters.ts';
import { coloursOf, isDark, tonesOf } from '../../../template/frontend/theme/tones.ts';

describe('test IDs (design 7.12)', () => {
  it('keeps the entity at the end when a part is added', () => {
    expect(subId('SCR-006.done:task-1', 'not_1')).toBe('SCR-006.done.not_1:task-1');
    expect(subId('SCR-007.book', 'changed_meanwhile')).toBe('SCR-007.book.changed_meanwhile');
    expect(itemId('SCR-006.done', 'task-1')).toBe('SCR-006.done:task-1');
  });
});

describe('typed text', () => {
  it('counts whole characters, so an emoji is never cut in half', () => {
    expect(cutTo('🍞🍞🍞', 2)).toBe('🍞🍞');
    expect(cutTo('abc', undefined)).toBe('abc');
  });
  it('never loses a letter when the form answers late, and still takes a real new value', () => {
    const late = heardFromAbove('a', ['a', 'ab', 'abc']);
    expect(late).toEqual({ take: false, ours: ['ab', 'abc'] });
    expect(heardFromAbove('abc', late.ours)).toEqual({ take: false, ours: [] });
    expect(heardFromAbove('', [])).toEqual({ take: true, ours: [] }); // the form was emptied
  });
  it('keeps a number as it is typed and says what it means', () => {
    expect(typedNumber('1.', 2, false)).toBe('1.');
    expect(typedNumber('12,345x', 2, false)).toBe('12,34');
    expect(typedNumber('-7.5', 0, true)).toBe('-7');
    expect(typedNumber('-7', 0, false)).toBe('7');
    expect(asNumber('12,5')).toBe(12.5);
    expect(asNumber('-')).toBeNull();
    expect(asNumber('')).toBeNull();
    expect(asNumber('0')).toBe(0);
  });
});

describe('the calendar works on plain days', () => {
  it('has every day of a month once, in the right column', () => {
    const weeks = weeksOf({ year: 2028, month: 2 }, 1); // a leap year; 1 February 2028 is a Tuesday
    expect(weeks.flat().filter(Boolean)).toHaveLength(29);
    expect(weeks[0]?.slice(0, 2)).toEqual([null, '2028-02-01']);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
    expect(weeksOf({ year: 2028, month: 2 }, 0)[0]?.indexOf('2028-02-01')).toBe(2);
  });
  it('goes over the turn of the year in both ways', () => {
    expect(moveMonth({ year: 2027, month: 1 }, -1)).toEqual({ year: 2026, month: 12 });
    expect(moveMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(monthOf('2027-06-14')).toEqual({ year: 2027, month: 6 });
  });
  it('never moves a day, whatever the time zone (design 3.2, the clock, rule 5)', () => {
    const before = process.env.TZ;
    try {
      for (const zone of ['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'UTC']) {
        process.env.TZ = zone;
        expect(longDay('2027-06-14', 'en-GB')).toContain('14 June 2027');
      }
    } finally {
      if (before === undefined) delete process.env.TZ; else process.env.TZ = before;
    }
  });
  it('starts the week where it is told', () => {
    expect(weekdayNames(1, 'en')[0]).toBe('Mon');
    expect(weekdayNames(0, 'en')).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
  });
});

describe('a removed row keeps its place (design 3.2, refresh rule 6)', () => {
  const key = (item: string) => item;
  it('holds a touched row where it was, and only that one', () => {
    const leaving = stillLeaving(['a', 'b', 'c', 'd'], ['a', 'd'], [], new Set(['b']), key);
    expect(withLeaving(['a', 'd'], leaving, key).map((row) => [row.key, row.leaving])).toEqual([['a', false], ['b', true], ['d', false]]);
  });
  it('lets a row that came back be an ordinary row, once', () => {
    const leaving = stillLeaving(['a', 'b'], ['a'], [], new Set(['b']), key);
    const back = stillLeaving(['a'], ['a', 'b'], leaving, new Set(['b']), key);
    expect(back).toEqual([]);
    expect(withLeaving(['a', 'b'], back, key).filter((row) => row.key === 'b')).toHaveLength(1);
  });
  it('keeps two rows in their order, also at the end of the list', () => {
    const first = stillLeaving(['a', 'b', 'c'], ['a', 'b'], [], new Set(['b', 'c']), key);
    const second = stillLeaving(['a', 'b'], ['a'], first, new Set(['b', 'c']), key);
    expect(withLeaving(['a'], second, key).map((row) => row.key)).toEqual(['a', 'b', 'c']);
  });
  it('gives the same list when nothing changed, so nothing is drawn again', () => {
    const leaving = stillLeaving(['a', 'b'], ['a'], [], new Set(['b']), key);
    expect(stillLeaving(['a'], ['a'], leaving, new Set(['b']), key)).toBe(leaving);
  });
});

describe('the theme takes every look as it is', () => {
  const look = (names: string[]) => tonesOf(Object.fromEntries(names.map((name) => [name, `#${name}`])));
  it('finds a tone under either way of naming it', () => {
    expect(look(['ground', 'text', 'main', 'text_on_main']).onMain).toBe('#text_on_main');
    expect(look(['ground', 'letters', 'main', 'on_main']).onMain).toBe('#on_main');
    expect(look(['ground', 'letters', 'main', 'on_main']).onGround).toBe('#letters');
  });
  it('falls back on a colour of the same look, never on one of its own', () => {
    const colours = ['ground', 'text'];
    expect(Object.values(look(colours)).every((colour) => colours.includes(colour.slice(1)))).toBe(true);
  });
  it('gives the set that is asked for', () => {
    const spec = { name: '', colours: { ground: { light: '#fff', dark: '#000' } }, fonts: {}, corner: 0, spacing: 0, motion: {} };
    expect([coloursOf(spec, 'light').ground, coloursOf(spec, 'dark').ground]).toEqual(['#fff', '#000']);
  });
  const fonts = { display: { family: 'A', size: 30, weight: 400, lineHeight: 1.2 }, body: { family: 'B', size: 16, weight: 400, lineHeight: 24 } };
  it('takes the nearest font role, and the body text at the end', () => {
    expect(fontRole(fonts, 'title')).toBe('display');
    expect(fontRole(fonts, 'button')).toBe('body');
    expect(fontRole(fonts, 'something else')).toBe('body');
  });
  it('grows the line with the letters, whether it is a share or points', () => {
    expect(lettersOf(fonts, 'display', 2)).toMatchObject({ fontSize: 60, lineHeight: 72 });
    expect(lettersOf(fonts, 'body', 2)).toMatchObject({ fontSize: 32, lineHeight: 48 });
  });
  it('joins class names without what is not set', () => {
    expect(cx('a', false, null, ['b', { c: true, d: 0 }])).toBe('a b c');
  });
});

describe('what stands for a mistake can be read', () => {
  const look = (error: string, letters: string) => tonesOf({ ground: '#FBF2DC', text: '#26190F', card: '#FFFEF7', error, text_on_error: letters });
  it('takes the red surface for the words where its letters are white, and the letters where the surface is pale', () => {
    expect(look('#B3261E', '#FFFFFF').wrong).toBe('#B3261E');
    expect(look('#FBE3E0', '#8C1D16').wrong).toBe('#8C1D16');
  });
  it('takes the main letters when neither can be read on the ground', () => {
    expect(look('#FFD9D4', '#FFFFFF').wrong).toBe('#26190F');
  });
});

describe('an icon nobody knows is named, not left out in silence', () => {
  it('with names near it', () => {
    expect(likeIt('circle-warning', ['CircleAlert', 'CircleAlertIcon', 'LucideCircleAlert', 'House', 'Circle', 'createLucideIcon'])).toEqual(['circle', 'circle-alert']);
    expect(pascal('trash-2')).toBe('Trash2');
  });
});

describe('the coloured top of a page', () => {
  const look = { text: { light: '#2A211B', dark: '#F7EFDD' }, ground: { light: '#FAF0DA', dark: '#14261E' }, main: { light: '#1F5A3D', dark: '#7BD6A0' }, on_main: { light: '#FFFFFF', dark: '#0B2A1B' } };
  const tones = (side: 'light' | 'dark') => tonesOf(coloursOf({ colours: look } as unknown as Parameters<typeof coloursOf>[0], side));
  it('is the strong colour by day and a deep form of it in the dark, where the strong colour would glare', () => {
    expect([tones('light').band, tones('light').onBand]).toEqual(['#1F5A3D', '#FFFFFF']);
    const dark = tones('dark');
    expect(dark.onBand).toBe('#F7EFDD');
    expect(dark.band).not.toBe(dark.main);
    expect(isDark(dark.band)).toBe(true);
  });
  it('a colour written in another way stays the ground', () => {
    expect(tonesOf({ ...coloursOf({ colours: look } as unknown as Parameters<typeof coloursOf>[0], 'dark'), main: 'rgb(1,2,3)' }).band).toBe('#14261E');
  });
});
