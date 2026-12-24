import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
export const PROJECTS_FILE = at("../../test-results/.projects.json");

/**
 * Before the browser tests: works out the example projects with the site's own code (states.ts) and keeps
 * them for `openAt` in help.ts. So a test can begin at the plan without clicking through the interview,
 * and the site itself needs no back door.
 */
export default async function setup() {
  const { module } = await runnerImport<typeof import("./states")>(at("states.ts"), {
    root: at("../.."),
    configFile: false,
    logLevel: "error",
    resolve: { alias: { "~": at("../../app") } },
  });
  await mkdir(at("../../test-results"), { recursive: true });
  await writeFile(PROJECTS_FILE, JSON.stringify(module.default));
}
