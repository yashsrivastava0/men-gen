/** The web stand-ins of calendar and biometrics, and what intake is told the runtime can do. */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { clearForced, forcePermission } from '../../../template/runtime/app/phone/types';

afterEach(() => { vi.unstubAllGlobals(); clearForced(); });
const event = { title: 'Bread; fresh, warm', start: '2027-04-20T17:00:00Z', end: '2027-04-20T19:30:00Z', notes: 'line one\nline two' };

describe('in the web preview', () => {
  it('an event becomes a calendar file the browser saves', async () => {
    const { calendar, icsOf } = await import('../../../template/runtime/app/phone/calendar.web');
    const ics = icsOf(event);
    expect(ics).toContain('BEGIN:VEVENT\r\n');
    expect(ics).toContain('DTSTART:20270420T170000Z\r\nDTEND:20270420T193000Z\r\n');
    expect(ics).toContain('SUMMARY:Bread\\; fresh\\, warm\r\n');
    expect(ics).toContain('DESCRIPTION:line one\\nline two\r\n');
    const clicked: { href: string; download: string }[] = [];
    vi.stubGlobal('document', { createElement: () => { const a = { href: '', download: '', click: () => clicked.push({ href: a.href, download: a.download }) }; return a; } });
    expect(await calendar.add(event)).toEqual({ ok: true, value: null });
    expect(clicked[0]!.download).toBe('Bread fresh warm.ics');
    expect(decodeURIComponent(clicked[0]!.href)).toContain('BEGIN:VCALENDAR');
    forcePermission('calendar', 'denied');
    expect(await calendar.add(event)).toMatchObject({ ok: false, code: 'not_allowed' });
    expect(await calendar.add({ ...event, end: 'later' })).toMatchObject({ ok: false });
  });
  it('a face check is taken as passed, unless a test says it is refused', async () => {
    const { biometrics } = await import('../../../template/runtime/app/phone/biometrics.web');
    expect(await biometrics.check('Open your vouchers')).toEqual({ ok: true, value: null });
    forcePermission('biometrics', 'denied');
    expect(await biometrics.check('Open your vouchers')).toMatchObject({ ok: false, code: 'not_allowed' });
  });
  it('intake is no longer told that calendar, biometrics and keep-awake are missing', () => {
    const { phone } = JSON.parse(readFileSync(new URL('../../../template/runtime/capabilities.json', import.meta.url), 'utf8')) as { phone: Record<string, string> };
    expect(phone).toMatchObject({ calendar: 'web stand-in', biometrics: 'web stand-in', keep_awake: 'works' });
    const sheet = readFileSync(new URL('../../../template/runtime/api-sheet.txt', import.meta.url), 'utf8');
    expect(sheet).not.toContain('not in the template');
    expect(sheet).toContain('add({ title, start, end, notes? })');
  });
});
