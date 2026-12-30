/** "Point at something" (design 8.4): the next tap is named to the preview page and is not given to the app. */
import { describe, expect, it } from 'vitest';
import { listenForPick } from '../../../template/runtime/shell/pick.ts';

const PREVIEW = 'http://127.0.0.1:4100';

function phone(framed = true) {
  const sent: [unknown, string][] = [];
  const parent = { postMessage: (data: unknown, origin: string) => void sent.push([data, origin]) };
  const events = new EventTarget();
  const page = Object.assign(events, { parent: framed ? parent : events }) as unknown as Window;
  const stop = listenForPick(page, () => 'SCR-006');
  const reached: string[] = []; // what the app behind us got
  for (const type of ['pointerdown', 'mousedown', 'click']) events.addEventListener(type, () => reached.push(type), true);
  const ask = (data: unknown, o: { origin?: string; source?: unknown } = {}) =>
    void events.dispatchEvent(Object.assign(new Event('message'), { data, origin: o.origin ?? PREVIEW, source: o.source ?? parent }));
  const press = (type: string, testID: string | null) => {
    const event = new Event(type, { cancelable: true });
    Object.defineProperty(event, 'target', { value: { closest: () => (testID === null ? null : { getAttribute: () => testID }) } });
    events.dispatchEvent(event);
    return event;
  };
  return { sent, reached, ask, press, stop };
}

describe('point at something', () => {
  it('names the tapped element to the page that asked, once, and the app never sees that tap', () => {
    const app = phone();
    app.ask({ type: 'mde:pick', on: true });
    app.press('pointerdown', 'SCR-006.done:task-1');
    expect(app.press('mousedown', 'SCR-006.done:task-1').defaultPrevented).toBe(true);
    expect(app.press('click', 'SCR-006.done:task-1').defaultPrevented).toBe(true);
    expect(app.sent).toEqual([[{ type: 'mde:picked', screen: 'SCR-006', element: 'SCR-006.done:task-1' }, PREVIEW]]);
    expect(app.reached).toEqual([]);
    app.press('click', 'SCR-006.other');
    expect(app.sent).toHaveLength(1);
    expect(app.reached).toEqual(['click']);
  });

  it('names the screen itself where nothing under the finger has a test ID', () => {
    const app = phone();
    app.ask({ type: 'mde:pick', on: true });
    app.press('click', null);
    expect(app.sent[0]![0]).toMatchObject({ element: 'SCR-006' });
  });

  it('is left alone by any other page, and by a turning off', () => {
    const app = phone();
    app.ask({ type: 'mde:pick', on: true }, { origin: 'https://example.com' });
    app.ask({ type: 'mde:pick', on: true }, { source: {} });
    app.press('click', 'SCR-006.done');
    app.ask({ type: 'mde:pick', on: true });
    app.ask({ type: 'mde:pick', on: false });
    app.press('click', 'SCR-006.done');
    expect(app.sent).toEqual([]);
    expect(app.reached).toEqual(['click', 'click']);
    const alone = phone(false); // not framed: nobody to tell
    alone.ask({ type: 'mde:pick', on: true });
    alone.press('click', 'SCR-006.done');
    expect(alone.reached).toEqual(['click']);
  });
});
