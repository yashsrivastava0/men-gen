import type { Config } from "@react-router/dev/config";

// ADR 0019: static output, no JavaScript server. Public pages are pre-rendered to HTML;
// every other path (the workspace) is served the single-page fallback.
export default {
  ssr: false,
  prerender: ["/", "/sign-in"],
} satisfies Config;
