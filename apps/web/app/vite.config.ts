import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter()],
  resolve: { tsconfigPaths: true },
  server: {
    // ADR 0019 rule 1: the browser talks to one address. When the site is connected to the
    // Python services, a proxy entry goes here (for example "/v1": "http://127.0.0.1:8100").
    proxy: {},
  },
  build: { target: "es2023", assetsInlineLimit: 0 },
});
