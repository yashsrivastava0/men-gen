import type { Approval, DemoNote, DemoProject } from "./projects";
import type { Scenario } from "./types";
import { ackAfterGroup, answeredGroups, groupQuestions, introText, stageIndex } from "./workspace";

/**
 * The conversation on the left of the workspace, derived from the project (never stored as a
 * log, so a stage jump or a reload always tells the same story). Entries marked `from: "you"`
 * are the person's; the rest are Mobigen's.
 */
export type ThreadEntry = { key: string } & (
  | { kind: "idea"; from: "you"; text: string }
  | { kind: "answers"; from: "you"; group: number }
  | { kind: "decide-rest"; from: "you"; group: number }
  | { kind: "note"; from: "you"; note: DemoNote }
  | { kind: "approved"; from: "you"; what: "brief" | "plan"; approval: Approval }
  | { kind: "write-plan"; from: "you" }
  | { kind: "intro"; from: "mobigen"; text: string }
  | { kind: "bot"; from: "mobigen"; text: string; open?: "preview" | "brief" | "research" | "plan" }
  | { kind: "ask"; from: "mobigen"; group: number }
  | { kind: "brief-gate"; from: "mobigen" }
  | { kind: "research-live"; from: "mobigen" }
  | { kind: "research-done"; from: "mobigen"; active: boolean }
  | { kind: "plan-gate"; from: "mobigen" }
  | { kind: "handoff"; from: "mobigen" }
  | { kind: "typing"; from: "mobigen"; label?: string }
);

/** Mobigen's answer to something typed in the chat box, by the stage it was typed in. */
export function noteReply(note: DemoNote): string {
  switch (note.stage) {
    case "interview":
      return "Noted. I'll add that to the Brief.";
    case "brief":
      return note.version
        ? `Noted. I updated the Brief: it is now version ${note.version}. Have a look before you approve it.`
        : "Noted. I'll add that to the Brief.";
    case "research":
      return "Noted. The plan will take it into account.";
    case "plan":
      return note.version
        ? `Noted. I updated the plan: it is now version ${note.version}. Have a look before you approve it.`
        : "Noted. I'll add that to the plan.";
    case "handoff":
      return "The plan is with the builder now. A change would start a new version of the plan, which you would approve again.";
  }
}

export interface ThreadOptions {
  /** Mobigen is working on a reply: entries after the person's last one wait, dots show. */
  pending?: { label?: string } | null;
}

export function buildThread(
  scenario: Scenario,
  project: DemoProject,
  opts: ThreadOptions = {},
): ThreadEntry[] {
  const groups = groupQuestions(scenario);
  const at = stageIndex(project.stage);
  const notes = project.notes ?? [];
  const out: ThreadEntry[] = [];

  const notesAfter = (checkpoint: string) => {
    for (const note of notes.filter((n) => n.after === checkpoint)) {
      out.push({ key: `note-${note.id}`, kind: "note", from: "you", note });
      out.push({ key: `reply-${note.id}`, kind: "bot", from: "mobigen", text: noteReply(note) });
    }
  };

  out.push({ key: "idea", kind: "idea", from: "you", text: project.idea });
  out.push({ key: "intro", kind: "intro", from: "mobigen", text: introText(scenario) });
  notesAfter("start");

  const done = at > 0 ? groups.length : answeredGroups(groups, project.answers);
  const decided = project.decidedRestFrom;
  for (let i = 0; i < done; i++) {
    if (decided !== undefined && i > decided) continue;
    out.push({ key: `answers-${i}`, kind: "answers", from: "you", group: i });
    if (decided === i && i < groups.length - 1) {
      const left = groups.slice(i + 1).reduce((n, g) => n + g.questions.length, 0);
      out.push({ key: "decide-rest", kind: "decide-rest", from: "you", group: i });
      out.push({
        key: "decided",
        kind: "bot",
        from: "mobigen",
        text: `Done. I chose the recommended answers for the ${left} ${left === 1 ? "question" : "questions"} left. The Brief lists them under "We assumed", so you can check them.`,
      });
    } else {
      out.push({ key: `ack-${i}`, kind: "bot", from: "mobigen", text: ackAfterGroup(scenario, i) });
    }
    notesAfter(`g${i}`);
  }
  if (at === 0 && done < groups.length)
    out.push({ key: `ask-${done}`, kind: "ask", from: "mobigen", group: done });

  if (at >= stageIndex("brief")) {
    out.push({
      key: "brief-ready",
      kind: "bot",
      from: "mobigen",
      text: "I wrote your Brief: what the app is for, who uses it and what it does, in plain words.",
      open: "brief",
    });
    notesAfter("brief");
    if (project.briefApproval) {
      out.push({
        key: "brief-approved",
        kind: "approved",
        from: "you",
        what: "brief",
        approval: project.briefApproval,
      });
    } else {
      out.push({ key: "brief-gate", kind: "brief-gate", from: "mobigen" });
    }
  }

  if (at >= stageIndex("research")) {
    out.push({
      key: "research-start",
      kind: "bot",
      from: "mobigen",
      text: "Thank you. Now I'm checking how apps like yours usually work, so the plan follows good practice.",
      open: "research",
    });
    if (project.stage === "research" && !project.researchDone) {
      out.push({ key: "research-live", kind: "research-live", from: "mobigen" });
    }
    notesAfter("research");
    if (project.researchDone) {
      out.push({
        key: "research-done",
        kind: "research-done",
        from: "mobigen",
        active: project.stage === "research",
      });
    }
  }

  if (at >= stageIndex("plan")) {
    out.push({ key: "write-plan", kind: "write-plan", from: "you" });
    out.push({
      key: "plan-ready",
      kind: "bot",
      from: "mobigen",
      text: "I wrote the plan: the areas of the app, every screen, the journeys and the order to build them in.",
      open: "plan",
    });
    notesAfter("plan");
    if (project.planApproval) {
      out.push({
        key: "plan-approved",
        kind: "approved",
        from: "you",
        what: "plan",
        approval: project.planApproval,
      });
    } else {
      out.push({ key: "plan-gate", kind: "plan-gate", from: "mobigen" });
    }
  }

  if (project.stage === "handoff") {
    out.push({ key: "handoff", kind: "handoff", from: "mobigen" });
    notesAfter("handoff");
  }

  if (opts.pending) {
    let last = -1;
    out.forEach((e, i) => {
      if (e.from === "you") last = i;
    });
    out.splice(last + 1);
    out.push({ key: "typing", kind: "typing", from: "mobigen", label: opts.pending.label });
  }
  return out;
}
