/**
 * Looks a test ID up in the front screen only. On the web the screens behind stay in the page (design 7.12), so a plain
 * lookup would find the wrong one. What lies outside every screen (bar, sheets, messages) is found too.
 */
import { selectors, type Locator, type Page } from '@playwright/test';

let registered: Promise<void> | null = null;

/** Once for each test process, before the first page opens. The function runs inside the page: no outside names in it. */
export function useFrontLookup(): Promise<void> {
  registered ??= selectors.register('front', () => {
    const shown = (el: Element) => el.getClientRects().length > 0 && !el.closest('[aria-hidden="true"], [inert]');
    const all = (id: string) => {
      const marked = [...document.querySelectorAll('[data-testid]')];
      const roots = marked.filter((el) => /^[A-Z]+-[A-Z]?\d+$/.test(el.getAttribute('data-testid') ?? ''));
      const name = (window as unknown as { __mde?: { screen(): { screen: string } } }).__mde?.screen().screen;
      const last = roots.filter((el) => el.getAttribute('data-testid') === name && shown(el)).pop() ?? null;
      // The route and the screen's own frame may both carry the screen's ID: the outer one is the screen.
      const front = roots.find((el) => el.getAttribute('data-testid') === name && el.contains(last)) ?? null;
      if (id === name) return front ? [front] : [];
      const found = marked.filter((el) => {
        const own = el.getAttribute('data-testid') ?? '';
        // `SCR-002.open:*` finds every repeated item of that part; `SCR-002.open:?` the part itself too.
        const bare = id.slice(0, -2);
        if (id.endsWith(':*') ? !own.startsWith(id.slice(0, -1)) : id.endsWith(':?') ? own !== bare && !own.startsWith(`${bare}:`) : own !== id) return false;
        const home = roots.find((root) => root.contains(el));
        return home ? !!front?.contains(el) : !el.closest('[aria-hidden="true"], [inert]');
      });
      // a row names its parts after itself (`SCR-002.open:tea.name`): they are in the row, and no rows of their own
      return /:[*?]$/.test(id) ? found.filter((el) => !found.some((row) => row !== el && row.contains(el) && el.getAttribute('data-testid')!.startsWith(`${row.getAttribute('data-testid')}.`))) : found;
    };
    return { query: (_root: Element, id: string) => all(id)[0] ?? null, queryAll: (_root: Element, id: string) => all(id) };
  });
  return registered;
}

const ACTS = ['click', 'dblclick', 'fill', 'press', 'pressSequentially', 'check', 'uncheck', 'tap', 'clear', 'selectOption', 'hover', 'focus', 'blur', 'setInputFiles'] as const;

/** A real Playwright locator (so `expect` knows it) whose actions wait for the idle signal before and after. */
export function frontLocator(page: Page, id: string, idle: () => Promise<void>): Locator {
  return waiting(page.locator(`front=${id}`), idle);
}

function waiting(found: Locator, idle: () => Promise<void>): Locator {
  const put = (name: string, value: unknown) => Object.defineProperty(found, name, { configurable: true, value });
  for (const name of ACTS) {
    const act = (found[name] as (...a: unknown[]) => Promise<unknown>).bind(found);
    put(name, async (...args: unknown[]) => { await idle(); const answer = await act(...args); await idle(); return answer; });
  }
  // One of several is a new locator: it has to wait in the same way.
  const [first, last, nth] = [found.first.bind(found), found.last.bind(found), found.nth.bind(found)];
  put('first', () => waiting(first(), idle));
  put('last', () => waiting(last(), idle));
  put('nth', (index: number) => waiting(nth(index), idle));
  return found;
}
