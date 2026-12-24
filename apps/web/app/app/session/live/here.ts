/**
 * Whether our agents may be behind this page. The server that passes requests on to them says so with every
 * page (`Server-Timing: agents`, scripts/agents-proxy.ts). The finished site is only files: nothing says it
 * there, so nothing is asked, waited for or written into the console.
 */
export function agentsHere(): boolean {
  if (typeof performance === "undefined") return false;
  const [page] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  return page?.serverTiming?.some((t) => t.name === "agents") ?? false;
}
