import { useSyncExternalStore } from "react";

const subscribe = (tell: () => void) => {
  window.addEventListener("online", tell);
  window.addEventListener("offline", tell);
  return () => {
    window.removeEventListener("online", tell);
    window.removeEventListener("offline", tell);
  };
};

/** False when the computer knows that it has no network. True says little: something may still be down. */
export const useOnline = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );

const backOnline = () =>
  new Promise<void>((resolve) => window.addEventListener("online", () => resolve(), { once: true }));

/** A part of the site that could not be fetched, in the words of the different browsers and of Vite. */
export const notFetched = (error: unknown): boolean =>
  error instanceof Error &&
  (error instanceof TypeError ? /fetch|import|load|network/i : /^Unable to preload/).test(error.message);

/**
 * Loads a part of the site. Without a network it waits for one instead of failing; a failure that may
 * pass is tried twice more.
 */
export async function patiently<T>(load: () => Promise<T>): Promise<T> {
  for (let tries = 1; ; tries++) {
    try {
      return await load();
    } catch (error) {
      if (!navigator.onLine) await backOnline();
      else if (tries === 3) throw error;
      else await new Promise((resolve) => window.setTimeout(resolve, 700 * tries));
    }
  }
}
