import { Plus } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { AppTopBar } from "~/components/nav/AppTopBar";
import { ExampleShelf } from "~/components/projects/ExampleShelf";
import { Gone } from "~/components/projects/Gone";
import { Groups } from "~/components/projects/Groups";
import { listing, MANY, waitingText } from "~/components/projects/list";
import { NextUp } from "~/components/projects/NextUp";
import { StartSheet } from "~/components/projects/StartSheet";
import { Button } from "~/components/ui/Button";
import { type SavedProject, useProjects } from "~/session/projects";
import { addExamples, putExamplesAway } from "~/session/seeds";
import { useUi, useUiReady } from "~/state/ui";
import type { Route } from "./+types/projects";

export const meta: Route.MetaFunction = () => [{ title: "Your projects · Mobigen" }];

/** The clock for "2 minutes ago" and for what has gone on by itself. */
function useNow(everyMs = 5_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(id);
  }, [everyMs]);
  return now;
}

/** /app: what does each project need from me? The next one first, then the others by whose turn it is. */
export default function Projects() {
  const navigate = useNavigate();
  const ready = useUiReady();
  const signedIn = useUi((s) => s.signedIn);
  const projects = useProjects((s) => s.projects);
  const now = useNow();
  const checked = useRef(false);
  const find = useRef<HTMLInputElement>(null);
  // the examples of a first visit are here, or could not be loaded
  const [looked, setLooked] = useState(false);
  const [starting, setStarting] = useState(false);
  const [gone, setGone] = useState<SavedProject[]>([]);
  const [away, setAway] = useState<SavedProject[]>([]);

  // Signed out: to the sign-in page, then back here. Checked once, when the saved state is in
  // (signing out from the account menu navigates on its own).
  useEffect(() => {
    if (!ready || checked.current) return;
    checked.current = true;
    if (!useUi.getState().signedIn) navigate("/sign-in?next=/app", { replace: true });
  }, [ready, navigate]);

  useEffect(() => {
    if (ready && signedIn) void addExamples().then(() => setLooked(true));
  }, [ready, signedIn]);
  useFollowWork(looked);

  const { next, groups, examples, count } = useMemo(
    () => listing(projects, gone, now),
    [projects, gone, now],
  );
  const waiting = groups.you.filter((e) => !e.gone).length + (next?.summary.turn === "you" ? 1 : 0);

  const remove = useCallback((id: string) => {
    const { projects, remove } = useProjects.getState();
    const project = projects[id];
    if (!project) return;
    setGone((list) => [...list.filter((p) => p.id !== id), project]);
    remove(id);
  }, []);
  const undo = useCallback((project: SavedProject) => {
    useProjects.getState().add(project);
    setGone((list) => list.filter((p) => p.id !== project.id));
  }, []);
  const undoAway = () => {
    for (const p of away) useProjects.getState().add(p);
    setAway([]);
  };

  const empty = looked && count === 0;
  return (
    <>
      {looked && waiting > 0 && <title>{`● ${waitingText(waiting)} · Mobigen`}</title>}
      <AppTopBar title="Projects">
        {looked && !empty && next && (
          <Button size="sm" onClick={() => setStarting(true)} aria-expanded={starting}>
            <Plus className="h-4 w-4" aria-hidden="true" /> New app
          </Button>
        )}
      </AppTopBar>
      {looked && signedIn && (
        <main className="mx-auto flex w-full max-w-[1120px] flex-col gap-4 px-3 pt-4 pb-14 sm:px-6 md:pt-6">
          {(empty || starting) && <StartSheet onClose={empty ? undefined : () => setStarting(false)} />}
          {next && <NextUp entry={next} now={now} onDelete={remove} key={next.project.id} />}
          <Groups
            groups={groups}
            after={next?.summary.turn === "you"}
            many={count >= MANY}
            now={now}
            find={find}
            onDelete={remove}
            onUndo={undo}
          >
            {!next && !empty && (
              <div className="flex flex-wrap items-center gap-x-6 gap-y-4 px-1 pt-1 pb-7 sm:px-2">
                <div className="min-w-0 flex-1 basis-72">
                  <h1 className="t-page">{waitingText(0)}</h1>
                  <p className="t-body mt-1.5 text-ink-soft">
                    Everything you approved is kept here. You can start the next app whenever you like.
                  </p>
                </div>
                {!starting && (
                  <Button look="go" onClick={() => setStarting(true)}>
                    <Plus className="h-[18px] w-[18px]" aria-hidden="true" /> New app
                  </Button>
                )}
              </div>
            )}
          </Groups>
          {examples.length > 0 && (
            <ExampleShelf
              key={count > 0 ? "folded" : "open"}
              entries={examples}
              folded={count > 0}
              onPutAway={() => setAway(putExamplesAway())}
            />
          )}
          {away.length > 0 && (
            <div className="paper sheet p-3">
              <Gone text="The examples are put away." undo="Bring them back" onUndo={undoAway} />
            </div>
          )}
        </main>
      )}
    </>
  );
}

/**
 * A recording that is being worked on goes on while its page is closed; the list shows it live. Only then the
 * director and that recording are fetched.
 */
function useFollowWork(ready: boolean) {
  const working = useProjects((s) =>
    Object.values(s.projects)
      .filter((p) => p.source === "example" && p.summary.turn === "mobigen")
      .map((p) => p.id)
      .sort()
      .join(" "),
  );
  useEffect(() => {
    if (!ready || !working) return;
    const stops: (() => void)[] = [];
    let over = false;
    void import("~/session/examples")
      .then(({ follow }) => {
        if (over) return;
        const { projects, update } = useProjects.getState();
        for (const id of working.split(" ")) {
          const project = projects[id];
          if (project) stops.push(follow(project, (summary) => update(id, { summary })));
        }
      })
      .catch(() => {});
    return () => {
      over = true;
      for (const stop of stops) stop();
    };
  }, [ready, working]);
}
