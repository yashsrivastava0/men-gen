import { Link, replace, useLoaderData, useParams } from "react-router";
import { SavingNote } from "~/components/situations/SavingNote";
import { SignInAgain } from "~/components/situations/SignInAgain";
import { ProjectDeleted, ProjectGone } from "~/components/studio/NotFound";
import { Studio } from "~/components/studio/Studio";
import { loadRecording } from "~/demo/recordings";
import type { Recording } from "~/demo/recordings/types";
import { useKeeping } from "~/lib/keep";
import { blankProject, projectsLoaded, type SavedProject, useProjects } from "~/session/projects";
import { Session, SessionProvider } from "~/session/session";
import type { BriefDoc, Step, StudioEventBody, WorkKind } from "~/session/types";
import { USUAL } from "~/session/wording";
import { breakStorage, type Staged, stagedTransport } from "./trouble";

/**
 * /dev/situations: everything that can go wrong, or just happen, each at its own address. Development
 * only (routes.ts leaves it out of the real site); the failures come from ./trouble.ts.
 */

type Stage = Omit<Staged, "recording"> & { step: Step };

const approved = (gate: "brief" | "plan"): StudioEventBody => ({
  type: "approved",
  approval: { gate, version: 1, hash: "dev", at: Date.now() - 5000, by: "You" },
});
const started = (work: WorkKind): StudioEventBody => ({
  type: "work.started",
  work,
  usual: USUAL[work],
  stoppable: true,
});
const OWN_WORDS = "The agent's own words, for a code this site does not know.";
const failed = (work: WorkKind, code: string, retry: boolean, text = OWN_WORDS): StudioEventBody => ({
  type: "work.failed",
  work,
  code,
  retry,
  text,
});

const planFails = (code: string, retry: boolean, text?: string): Stage => ({
  step: "research",
  at: "research",
  told: [started("planning"), failed("planning", code, retry, text)],
  retry: [started("planning")],
});

const STAGES: Record<string, Stage> = {
  "agent-failed": planFails("agent_down", true),
  "cannot-go-on": planFails("run_failed", false),
  "spending-limit": planFails("budget_exceeded", false),
  "unknown-code": planFails("something_new", true),
  "not-decided": planFails(
    "missing_need",
    false,
    "The plan lacks something the build cannot do without: what it is, who uses it, apps, roles.",
  ),
  "other-research": planFails("research_mismatch", false),
  offline: { step: "questions", at: "questions", link: "offline" },
  reconnecting: { step: "brief", at: "brief", link: "reconnecting" },
  "not-taken": {
    step: "research",
    at: "research",
    refuses: { code: "offline", text: "The connection was lost. Your work is saved; please try again." },
  },
  "research-skipped": {
    step: "brief",
    at: "brief",
    told: [
      approved("brief"),
      {
        type: "notice",
        tone: "info",
        text: "Research is not connected here, so your plan is written from your Brief alone. What we assumed is marked in it.",
      },
      started("planning"),
    ],
  },
};

const briefOf = (recording: Recording): BriefDoc => ({ ...recording.brief, version: 1, hash: "dev" });

/** Stages that need something of the example to be told. */
const FROM_EXAMPLE: Record<string, (recording: Recording) => Stage> = {
  "brief-failed": ({ interview }) => ({
    step: "questions",
    at: "questions",
    told: [
      ...interview.batches.map(
        ({ id }): StudioEventBody => ({ type: "answers.sent", batchId: id, answers: [], decidedRest: true }),
      ),
      started("writing_brief"),
      failed("writing_brief", "too_slow", true),
    ],
    retry: [started("writing_brief")],
  }),
  "old-version": (recording) => ({
    step: "brief",
    at: "brief",
    approve: [
      [{ type: "approval.refused", gate: "brief", reason: "old_version", text: "An older version." }],
      [
        {
          type: "brief.changed",
          brief: { ...briefOf(recording), version: 2, hash: "dev-2" },
          summary: "Changed elsewhere",
        },
      ],
    ],
  }),
  // data no page can draw: what a mistake of ours looks like
  "broken-step": (recording) => ({
    step: "brief",
    at: "brief",
    told: [
      {
        type: "brief.changed",
        brief: { ...briefOf(recording), version: 2, screens: null } as never,
        summary: "",
      },
    ],
  }),
};

const OTHERS = [
  "storage-full",
  "storage-blocked",
  "storage-full-list",
  "damaged-list",
  "since-you-left",
  "sign-in-over",
  "deleted",
  "gone",
  "broken-page",
] as const;

const REAL: [string, string][] = [
  ["unknown project", "/app/p/nothing-here"],
  ["unknown example", "/examples/bicycle-shop"],
  ["unknown page", "/projcts"],
];

interface Loaded {
  session: Session | null;
  project: SavedProject | null;
}

const open = new Map<string, Session>();
/** Puts the browser's storage right again. */
let mend: (() => void) | null = null;

export async function clientLoader({ params }: { params: { name?: string; step?: string } }) {
  const { name = "", step } = params;
  await projectsLoaded();
  mend?.();
  mend = null;
  useKeeping.setState({ state: "ok", aside: name === "damaged-list" ? "mobigen-studio-aside" : null });
  const other = (OTHERS as readonly string[]).includes(name);
  if (!other && !STAGES[name] && !FROM_EXAMPLE[name]) return { session: null, project: null };
  const recording = await loadRecording("yoga-studio");
  const plain: Stage =
    name === "since-you-left" ? { step: "research", at: "research" } : { step: "questions", at: "questions" };
  const stage = FROM_EXAMPLE[name]?.(recording) ?? STAGES[name] ?? plain;
  if (!step) throw replace(`/dev/situations/${name}/${stage.step}`);
  const id = `dev-situation-${name}`;
  const project: SavedProject = {
    ...blankProject({ idea: recording.idea, title: recording.title, recording: "yoga-studio", own: true }),
    id,
    source: "live",
    ...(name === "since-you-left" ? { seen: { seq: 30, at: Date.now() - 12 * 60_000 } } : {}),
  };
  let session = open.get(name);
  if (!session) {
    useProjects.getState().add(project);
    session = new Session(id, stagedTransport({ ...stage, recording }), recording);
    session.open();
    open.set(name, session);
  }
  if (name.startsWith("storage-")) {
    mend = breakStorage(name === "storage-blocked" ? "blocked" : "full");
    // the next change is the one that cannot be saved
    useProjects.getState().update(id, { updatedAt: Date.now() });
  }
  return { session, project };
}

export default function Situations() {
  const { session, project } = useLoaderData() as Loaded;
  const { name = "", step } = useParams();
  if (!session || !project) return <Index />;
  if (name === "broken-page") throw new Error("This page is broken on purpose.");
  if (name === "deleted") return <ProjectDeleted project={project} />;
  if (name === "gone") return <ProjectGone project={project} />;
  if (name === "storage-full-list" || name === "damaged-list")
    return (
      <>
        <Index />
        <SavingNote />
      </>
    );
  return (
    <SessionProvider session={session}>
      <Studio key={session.id} step={step as Step} base={`/dev/situations/${name}`} />
      {name === "sign-in-over" && <SignInAgain />}
    </SessionProvider>
  );
}

function Index() {
  const own = [...Object.keys(STAGES), ...Object.keys(FROM_EXAMPLE), ...OTHERS];
  return (
    <main className="paper min-h-dvh p-8">
      <h1 className="t-page">Every situation</h1>
      <ul className="t-body mt-5 columns-2 gap-10 sm:columns-3">
        {[...own.map((n) => [n, `/dev/situations/${n}`] as const), ...REAL].map(([label, to]) => (
          <li key={to} className="py-1">
            <Link to={to} className="underline">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
