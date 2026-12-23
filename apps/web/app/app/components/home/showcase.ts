import type { PreviewModel } from "~/components/phone/types";
import data from "./showcase.json";

/** One example app on the homepage (data in showcase.json; made up and labelled as an example). */
export interface ShowcaseEntry {
  id: string;
  /** The kind of app, as a short eyebrow ("Bookings"). */
  kind: string;
  title: string;
  /** Short label for the example chips in the prompt box. */
  chip: string;
  /** The idea as a person would type it. */
  idea: string;
  /** Words that make the live sketch pick this example. */
  keywords: string[];
  preview: PreviewModel;
}

export const SHOWCASE: readonly ShowcaseEntry[] = (data as { examples: unknown[] })
  .examples as ShowcaseEntry[];
