import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { agentsProxy } from "./scripts/agents-proxy.ts";

// ADR 0019 rule 1: the browser talks to one address. agentsProxy answers what it asks our agents.
export default defineConfig({
  plugins: [agentsProxy(), tailwindcss(), reactRouter()],
  resolve: { tsconfigPaths: true },
  build: { target: "es2023", assetsInlineLimit: 0 },
});
