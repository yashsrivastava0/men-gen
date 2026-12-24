/**
 * The lower parts of the homepage can be seen before their scripts are there (later.tsx), and React drops a
 * press on a part it has not taken over yet. So a few lines written into the page itself keep such a press,
 * and it is carried out the moment the part is ready. Links are left alone: the browser follows them
 * without any script.
 */
interface Presses {
  /** The part `id` answers for itself from now on: what was pressed on it until now is done, in order. */
  ready(id: string): void;
  /** Calls back when something on the part is pressed, so its script does not wait to be scrolled to. */
  onPress(id: string, then: () => void): void;
}

declare global {
  interface Window {
    mobigenPresses?: Presses;
  }
}

/** Runs in the browser as it stands here, before any other script: plain, and nothing from outside it. */
function listen() {
  const held = new Map<string, HTMLElement[]>();
  const waiting = new Map<string, () => void>();
  const ready = new Set<string>();
  window.addEventListener(
    "click",
    (e) => {
      const at = e.target instanceof Element ? e.target : null;
      if (!at || at.closest("a[href]")) return;
      const control = at.closest("button");
      const part = control?.closest("[data-later]");
      if (!control || !part || ready.has(part.id)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      held.set(part.id, [...(held.get(part.id) ?? []), control]);
      waiting.get(part.id)?.();
    },
    true,
  );
  window.mobigenPresses = {
    ready(id) {
      ready.add(id);
      const pressed = held.get(id) ?? [];
      held.delete(id);
      waiting.delete(id);
      for (const control of pressed) if (control.isConnected) control.click();
    },
    onPress(id, then) {
      if (held.has(id)) then();
      else waiting.set(id, then);
    },
  };
}

/** For the page's HTML (app/entry.server.tsx). */
export const LISTEN = `(${listen.toString()})()`;
