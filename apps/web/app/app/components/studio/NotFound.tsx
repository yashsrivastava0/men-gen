import { Link } from "react-router";
import { AppTopBar } from "~/components/nav/AppTopBar";
import { buttonClass } from "~/components/ui/Button";

/** A project id this browser does not know. */
export function ProjectNotFound() {
  return (
    <div className="flex h-dvh flex-col">
      <title>Project not found · Mobigen</title>
      <AppTopBar title="Project not found" />
      <main className="grid flex-1 place-items-center p-6">
        <div className="paper sheet w-full max-w-md px-8 py-9 text-center">
          <h1 className="t-page text-balance">We couldn't find that project</h1>
          <p className="t-body mt-2 text-pretty text-ink-soft">
            Projects are saved in the browser they were made in. This one may be in another browser, or it was
            deleted.
          </p>
          <Link to="/app" className={buttonClass("go", "md", "mt-6")}>
            Go to your projects
          </Link>
        </div>
      </main>
    </div>
  );
}
