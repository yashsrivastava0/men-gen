import { useCallback, useSyncExternalStore } from "react";

/** Whether a media query holds now. Before the page is alive (prerendered) it is `false`. */
export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (tell: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", tell);
      return () => media.removeEventListener("change", tell);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Under 768 px a project's page is laid out for a phone. */
export const useNarrow = () => useMedia("(max-width: 767.98px)");
/** Under 1120 px there is no room for two things beside the conversation. */
export const useTight = () => useMedia("(max-width: 1119.98px)");
/** From 1440 px there is room for the phone next to a document. */
export const useWide = () => useMedia("(min-width: 1440px)");
export const useStill = () => useMedia("(prefers-reduced-motion: reduce)");
