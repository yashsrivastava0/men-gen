import { create } from "zustand";
import type { PersistStorage } from "zustand/middleware";

/**
 * What this site keeps in the browser (localStorage). The browser can refuse it: the visitor blocks site
 * data, or there is no room left. Then nothing breaks and nothing is lost while the page is open: the
 * state lives on in memory, every change tries to save again, and the page can say so (`useKeeping`).
 */
export type Keeping = "ok" | "full" | "blocked";

interface Kept {
  state: Keeping;
  /** The name under which something saved earlier was put aside, because we could not read all of it. */
  aside: string | null;
}

export const useKeeping = create<Kept>(() => ({ state: "ok", aside: null }));

const report = (state: Keeping) => {
  if (useKeeping.getState().state !== state) useKeeping.setState({ state });
};

/** Only asking for it can throw already, when site data is blocked. */
function area(): Storage | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** The saved text, or null. */
export function keptText(name: string): string | null {
  const store = area();
  if (!store) report("blocked");
  try {
    return store?.getItem(name) ?? null;
  } catch {
    report("blocked");
    return null;
  }
}

/** Saves a text; false when the browser did not take it. */
function keep(name: string, text: string): boolean {
  const store = area();
  if (!store) {
    report("blocked");
    return false;
  }
  try {
    store.setItem(name, text);
    report("ok");
    return true;
  } catch {
    // a browser that keeps nothing at all has no room either; there is nothing to clear away then
    report(store.length > 0 ? "full" : "blocked");
    return false;
  }
}

/** Copies what is saved under this name, before anything newer is written over it. */
export function putAside(name: string): void {
  const text = keptText(name);
  const aside = `${name}-aside`;
  if (text !== null && (keptText(aside) === text || keep(aside, text))) useKeeping.setState({ aside });
}

export function dropAside(): void {
  const { aside } = useKeeping.getState();
  if (aside) area()?.removeItem(aside);
  useKeeping.setState({ aside: null });
}

/** Asks the browser again, after the visitor changed something. */
export function tryKeeping(): boolean {
  const name = "mobigen-check";
  if (!keep(name, "1")) return false;
  area()?.removeItem(name);
  return true;
}

export interface KeptStorage<S> extends PersistStorage<S> {
  /** Another tab has saved something that this one has not read yet. */
  behind: (name: string) => boolean;
}

/**
 * Where a store of the site is saved. `ready` is false until what was saved is loaded: effects run before
 * that, and would write the defaults over it. Nothing is written when nothing changed, so a tab in the
 * background never puts its older state over what was done in this one. A store that loads again gets
 * null when there is nothing newer to have: it keeps what it has.
 */
export function keptStorage<S>(ready: () => boolean): KeptStorage<S> {
  let known: string | null = null;
  // the last change is only in this tab: loading what is saved would lose it
  let unsaved = false;
  return {
    getItem(name) {
      if (unsaved) return null;
      known = keptText(name);
      if (known === null) return null;
      try {
        return JSON.parse(known);
      } catch {
        putAside(name);
        return null;
      }
    },
    setItem(name, value) {
      if (!ready()) return;
      const text = JSON.stringify(value);
      if (text === known) return;
      unsaved = !keep(name, text);
      if (!unsaved) known = text;
    },
    removeItem(name) {
      known = null;
      area()?.removeItem(name);
    },
    behind: (name) => ready() && !unsaved && area() !== null && keptText(name) !== known,
  };
}

/**
 * Another tab saved something, or the browser brings back a page it had put to sleep: load it again.
 * Returns a function that stops listening.
 */
export function followTabs(stores: Readonly<Record<string, () => unknown>>): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== null) void stores[e.key]?.();
  };
  const onShow = (e: PageTransitionEvent) => {
    if (e.persisted) for (const load of Object.values(stores)) void load();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener("pageshow", onShow);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("pageshow", onShow);
  };
}
