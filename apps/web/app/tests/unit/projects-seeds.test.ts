import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { exampleSeeds } from "~/session/examples";

const FILE = fileURLToPath(new URL("../../app/demo/recordings/seeds.json", import.meta.url));

/**
 * The examples of a new list are saved ready-made, so the page needs no recording and no director for them.
 * After a change to a recording or to the director, write them again and look at the difference:
 *
 *   WRITE_SEEDS=1 pnpm exec vitest run tests/unit/projects-seeds.test.ts
 *   pnpm exec biome format --write app/demo/recordings/seeds.json
 */
it("the ready-made examples are what the director makes of their recordings", async () => {
  const seeds = JSON.stringify(await exampleSeeds(), null, 2);
  if (process.env.WRITE_SEEDS) writeFileSync(FILE, seeds);
  expect(JSON.parse(readFileSync(FILE, "utf8"))).toEqual(JSON.parse(seeds));
});
