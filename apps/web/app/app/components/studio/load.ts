/**
 * The page of a project, fetched on its own: its route stays small enough to be fetched ahead everywhere. The
 * route's loader waits for it, so offline it fails there and the site says so (a route that cannot be fetched
 * makes the router reload the window, and that is the browser's own error page).
 */
export const loadStudio = async () => (await import("./Studio")).Studio;

/** Fetches it before it is needed: a project is pointed at, touched or focused, or an idea is being typed. */
export const warmStudio = () => void loadStudio().catch(() => {});
