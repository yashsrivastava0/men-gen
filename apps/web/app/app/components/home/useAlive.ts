import { useSyncExternalStore } from "react";

const never = () => () => {};

/** False in the page's HTML and while React takes it over, true from then on. */
export const useAlive = (): boolean =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
