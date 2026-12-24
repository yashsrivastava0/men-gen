import { Link, useNavigate } from "react-router";
import { SituationPage, YourProjects } from "~/components/situations/Sheet";
import { Button, buttonClass } from "~/components/ui/Button";
import { type SavedProject, startProject, useProjects } from "~/session/projects";
import { nameOf } from "~/session/standing";

const toProjects = (look: "go" | "paper") => (
  <Link to="/app" className={buttonClass(look)}>
    Go to your projects
  </Link>
);

/** A project id this browser does not know. */
export function ProjectNotFound() {
  return (
    <SituationPage
      name="Project not found"
      title="We couldn't find that project"
      actions={toProjects("go")}
      more={<YourProjects />}
    >
      <p>
        Projects are saved in the browser they were made in. This one may be in another browser, or it was
        deleted.
      </p>
    </SituationPage>
  );
}

/** It was deleted in another tab while it was open here. This tab still has it, with everything typed. */
export function ProjectDeleted({ project }: { project: SavedProject }) {
  const add = useProjects((s) => s.add);
  return (
    <SituationPage
      name="Deleted"
      title={`${nameOf(project)} was deleted`}
      actions={
        <>
          <Button look="go" onClick={() => add(project)}>
            Bring it back
          </Button>
          {toProjects("paper")}
        </>
      }
    >
      <p>
        That happened in another tab of this browser. This page still has all of it, also what you typed last.
        Close this page and it is gone.
      </p>
    </SituationPage>
  );
}

/** A live project that our agents do not know any more. The browser still has the idea (trouble.ts, isGone). */
export function ProjectGone({ project }: { project: SavedProject }) {
  const navigate = useNavigate();
  return (
    <SituationPage
      name="Project gone"
      title={`${nameOf(project)} is gone at Mobigen`}
      actions={
        <>
          <Button look="go" onClick={() => void navigate(`/app/p/${startProject(project.idea)}`)}>
            Start again with this idea
          </Button>
          {toProjects("paper")}
        </>
      }
    >
      <p>It was deleted there, or it was kept on another computer. Your idea is still here:</p>
      <p className="rounded-[14px] bg-sunk px-4 py-3 text-ink">{project.idea}</p>
    </SituationPage>
  );
}
