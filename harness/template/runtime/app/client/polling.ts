/** When a live call is asked again: only with its screen in front, the app open and internet there (design 3.2, refresh rule 2). */
export const shouldAskAgain = (o: { live: boolean; refreshMs: number; focused: boolean; appOpen: boolean; online: boolean }): boolean =>
  o.live && o.refreshMs > 0 && o.focused && o.appOpen && o.online;
