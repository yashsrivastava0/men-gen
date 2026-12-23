import { describe, expect, it } from "vitest";
import { object, rows, text } from "~/session/live/json";
import {
  checksInWords,
  differencesInWords,
  risksInWords,
  summaryOf,
  whyItWaits,
} from "~/session/live/spec-words";
import { savedViews } from "./live-spec-saved";

const check = (code: string, where: string, why: string) => ({ code, where, why, fix: "" });

describe("checks that are still open", () => {
  it("says each kind once, with where, and keeps the checker's words", () => {
    const open = checksInWords(
      [
        check("V-05", "book a class", "stage 2 names action save that its screens do not have"),
        check("V-05", "pay", "stage 3 names action cancel that its screens do not have"),
        check("V-08", "Sign in", "screen has no role rule (default deny)"),
      ],
      3,
    );
    expect(open.texts).toEqual([
      "A step of a journey needs a button that its screen does not have yet: Book a class and Pay.",
      "It is not settled yet who may see or do this: Sign in.",
    ]);
    expect(open.details[0]).toBe("Book a class: stage 2 names action save that its screens do not have");
  });

  it("names a few places and counts the others", () => {
    const many = ["A", "B", "C", "D", "E"].map((w) => check("V-13", w, "missing state empty"));
    expect(checksInWords(many, 5).texts[0]).toMatch(/: A, B, C and 2 more\.$/);
    expect(checksInWords(many.slice(0, 4), 4).texts[0]).toMatch(/: A, B, C and D\.$/);
  });

  it("speaks in general of a check it does not know, last, without the place", () => {
    const open = checksInWords(
      [
        check("V-34", "MANIFEST.json", "content hash does not recompute"),
        check("V-04", "Help", "not reachable"),
      ],
      40,
    );
    expect(open.texts).toEqual([
      "No way leads to this screen yet: Help.",
      "Some of our own checks of the plan's files are still open.",
    ]);
    expect(open.details).toEqual([
      "MANIFEST.json: content hash does not recompute",
      "Help: not reachable",
      "and 38 more",
    ]);
  });
});

describe("what is not as in the Brief", () => {
  it.each([
    [
      "Added: 3 screens the app stores or sign-in require: Sign in, Delete account and Help.",
      "Added, because signing in or the app stores need them: Sign in, Delete account and Help.",
    ],
    [
      "Added: the structure was missing a screen, driver form.",
      "Added: Driver form. The Brief did not have this screen.",
    ],
    [
      "Added: similar apps usually have Add photos (official).",
      "Added: Add photos. Similar apps usually have it.",
    ],
    [
      "Merged: two screens became one, Record form now covers both (create and edit of one entity are one form with a mode).",
      "Two screens became one: Record form.",
    ],
    [
      "Changed: Fleet screens looks like a role name but owns screens of its own: kept as an app (assumed)",
      "Fleet screens stays an app, because it has screens of its own.",
    ],
    ["Dropped: Roles is junk: dropped", "Left out: Roles. It is not a kind of user or an app."],
    [
      "Deferred: Reports comes in a later release because you chose to leave them for later.",
      "Later: Reports. You put it off.",
    ],
    [
      "Changed: The Brief asks for one app; the specification splits it into six apps.",
      "The Brief asks for one app; the plan splits it into six apps.",
    ],
  ])("%s", (said, words) => {
    expect(differencesInWords([said])).toEqual({ lines: [words], details: [] });
  });

  it("gathers the ways in, and counts what only a builder can read", () => {
    const odd = "Changed: feature FEA-004 names no app: its screens are drafted in APP-001";
    expect(
      differencesInWords([
        "Added link: Home -> help (no flow or navigation edge reached help)",
        "Added link: Home -> Profile (no flow or navigation edge reached Profile)",
        odd,
        "... and 13 more of the same kind",
      ]),
    ).toEqual({
      lines: [
        "Nothing led to these screens, so they got a way in: Help and Profile.",
        "14 smaller differences are not told one by one.",
      ],
      details: [odd],
    });
  });
});

describe("risks, reasons and the summary", () => {
  it("leaves out what the page says elsewhere", () => {
    const said = (line: string, severity = "warning") => ({ text: line, severity });
    expect(
      risksInWords([
        said("14 checks found a problem that must be fixed before the front end can build.", "blocker"),
        said("20 things need your confirmation.", "info"),
        said("1 parts rest on an assumption nobody confirmed.", "info"),
        said(
          "The words in hi and mr were written by a model and need a native speaker to read them.",
          "info",
        ),
      ]),
    ).toEqual([
      { text: "1 thing rests on something we assumed and nobody confirmed.", level: "note" },
      {
        text: "The words in Hindi and Marathi were written by a computer. Someone who speaks the language should read them.",
        level: "note",
      },
    ]);
  });

  it("says why something waits", () => {
    expect(whyItWaits("its app would pass the screen limit")).toBe(
      "The app would get more screens than a first version should have.",
    );
    expect(whyItWaits("Compass wants it so")).toBe("The Brief wants it so");
  });

  it("reads well in small numbers", () => {
    expect(
      summaryOf(
        "This spec describes 1 app. 1 more screens wait for later releases. It speaks en and kn. 2 checks found a problem that must be fixed. 20 things need your confirmation before the front end builds. 11 parts rest on an assumption.",
      ),
    ).toBe(
      "This plan describes 1 app. 1 more screen waits for later versions. It speaks English and Kannada.",
    );
  });
});

describe.each(["spec-run-1", "spec-run-3"] as const)("the plan of %s", (run) => {
  it("never shows a builder's words outside the details", () => {
    const g2 = object(savedViews(run).g2);
    const shown = [
      ...checksInWords(g2.blocking_checks, g2.blocking_checks_total).texts,
      ...differencesInWords(g2.differences_from_brief).lines,
      ...risksInWords(rows(g2.risks)).map((r) => r.text),
      summaryOf(text(object(g2.summary).text)),
    ];
    expect(shown.length).toBeGreaterThan(3);
    expect(shown.join("\n")).not.toMatch(
      /\bCompass\b|->|default deny|\bV-\d\d\b|front end|\brelease\b|\bspec\b/i,
    );
  });
});
