import type { ReactNode } from "react";
import { Link } from "react-router";
import { useProjects } from "~/session/projects";
import { nameOf, nextWaiting, standing } from "~/session/standing";
import { useUi } from "~/state/ui";

/**
 * The line above the headline. For someone who is signed in and whose project waits for them it is the way back
 * to it; for everybody else it is what stands there (`children`), unchanged. One line in the same type either
 * way, so nothing else on the first screen moves. It reads only what is saved.
 */
export function Continue({ children }: { children: ReactNode }) {
  const signedIn = useUi((s) => s.signedIn);
  const projects = useProjects((s) => s.projects);
  const now = Date.now();
  const project = signedIn ? nextWaiting(projects, now) : null;
  if (!project) return children;
  const { step, line } = standing(project, now);
  return (
    <Link
      to={`/app/p/${project.id}/${step}`}
      className="group relative inline-flex max-w-full rounded-md after:absolute after:-inset-x-2 after:-inset-y-3 after:content-['']"
    >
      <span className="-mb-[0.3em] truncate pb-[0.3em] underline decoration-white/45 decoration-1 underline-offset-[0.3em] transition-[text-decoration-color] duration-200 group-hover:decoration-white">
        Continue: {nameOf(project)}
      </span>
      {/* a phone has room for the name only; read aloud it is always whole */}
      <span className="whitespace-pre max-md:sr-only">. {line}.</span>
    </Link>
  );
}
