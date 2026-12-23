import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { AppTopBar } from "~/components/nav/AppTopBar";
import { sortByUpdated } from "~/components/projects/format";
import { EmptyProjects, NewAppCard } from "~/components/projects/NewAppCard";
import { NewAppDialog } from "~/components/projects/NewAppDialog";
import { ProjectCard } from "~/components/projects/ProjectCard";
import { useProjects } from "~/session/projects";
import { addExamples } from "~/session/seeds";
import { useUi, useUiReady } from "~/state/ui";
import type { Route } from "./+types/projects";

export const meta: Route.MetaFunction = () => [{ title: "Your projects · Mobigen" }];

/** The clock for "2 minutes ago", refreshed every half minute. */
function useNow(everyMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(id);
  }, [everyMs]);
  return now;
}

/** /app: every project of this browser, newest first, and a way to start a new one. */
export default function Projects() {
  const navigate = useNavigate();
  const ready = useUiReady();
  const signedIn = useUi((s) => s.signedIn);
  const userName = useUi((s) => s.userName);
  const projectsById = useProjects((s) => s.projects);
  const remove = useProjects((s) => s.remove);
  const [newOpen, setNewOpen] = useState(false);
  // the examples of a first visit are here, or could not be loaded
  const [looked, setLooked] = useState(false);
  const checked = useRef(false);
  const now = useNow();

  // Signed out: to the sign-in page, then back here. Checked once, when the saved state is in
  // (signing out from the account menu navigates on its own).
  useEffect(() => {
    if (!ready || checked.current) return;
    checked.current = true;
    if (!useUi.getState().signedIn) navigate("/sign-in?next=/app", { replace: true });
  }, [ready, navigate]);

  // the examples of a new list, and where projects that went on by themselves stand now
  useEffect(() => {
    if (!ready || !signedIn) return;
    const stops: (() => void)[] = [];
    void addExamples().then(async () => {
      setLooked(true);
      const { projects, update } = useProjects.getState();
      const working = Object.values(projects).filter((p) => p.summary.turn === "mobigen");
      if (working.length === 0) return;
      const { follow } = await import("~/session/examples");
      stops.push(...working.map((p) => follow(p, (summary) => update(p.id, { summary }))));
    });
    return () => {
      for (const stop of stops) stop();
    };
  }, [ready, signedIn]);

  const projects = useMemo(() => sortByUpdated(Object.values(projectsById)), [projectsById]);
  const firstName = userName && userName !== "You" ? userName.split(/\s+/)[0] : "";

  return (
    <>
      <AppTopBar title="Projects" />
      {ready && signedIn && (
        <main className="mx-auto w-full max-w-[1280px] px-4 pt-8 pb-16 sm:px-6 sm:pt-12 lg:px-8">
          <header>
            <h1 className="on-sky text-[28px] sm:text-[40px] leading-[1.08] font-[700] tracking-[-0.038em] text-balance">
              {firstName ? `Good to see you, ${firstName}` : "Good to see you"}
            </h1>
            <p className="on-sky mt-2 text-[17px] font-[520] text-pretty">
              Pick up where you left off, or describe a new app.
            </p>
          </header>

          {projects.length === 0 && looked ? (
            <EmptyProjects onNew={() => setNewOpen(true)} />
          ) : (
            <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
              <li className="flex">
                <NewAppCard onOpen={() => setNewOpen(true)} />
              </li>
              <AnimatePresence initial={false}>
                {projects.map((p) => (
                  <motion.li
                    key={p.id}
                    layout
                    className="flex"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.25 } }}
                    transition={{ type: "spring", stiffness: 260, damping: 30 }}
                  >
                    <ProjectCard project={p} now={now} onDelete={remove} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </main>
      )}
      <NewAppDialog open={newOpen} onOpenChange={setNewOpen} />
    </>
  );
}
