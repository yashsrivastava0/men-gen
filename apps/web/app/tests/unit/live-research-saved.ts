import { readFileSync } from "node:fs";
import { type Json, object, rows } from "~/session/live/json";
import { type ResearchEvent, researchEvent } from "~/session/live/research-story";

/** A run of Research's offline test app, with three findings for each topic (tests/stand-in/saved). */
const RUN = new URL("../stand-in/saved/research-run.json", import.meta.url);
/** What real runs found, in the documents of Research. */
const RESULTS = new URL("../../../../../docs/research-agent/outputs/", import.meta.url);

const parsed = (url: URL): Json => object(JSON.parse(readFileSync(url, "utf8")));

export const sentEvents = (): Json[] => rows(parsed(RUN).events);
export const savedEvents = (): ResearchEvent[] => sentEvents().map((e) => researchEvent(e, Number(e.seq)));
export const savedResult = (): Json => object(parsed(RUN).result);
export const realResult = (name: string): Json => parsed(new URL(`${name}/research.json`, RESULTS));
