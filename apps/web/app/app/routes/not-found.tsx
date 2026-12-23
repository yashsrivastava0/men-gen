import { useEffect } from "react";
import { Link, useLocation } from "react-router";
import { closestPage } from "~/components/situations/closestPage";
import { SituationPage, Ways } from "~/components/situations/Sheet";
import { buttonClass } from "~/components/ui/Button";
import { useUi } from "~/state/ui";
import type { Route } from "./+types/not-found";

export const meta: Route.MetaFunction = () => [{ title: "Not found · Mobigen" }];

/** Any address the site does not know: what it was, what may have been meant, and two ways back. */
export default function NotFound() {
  const setSceneMode = useUi((s) => s.setSceneMode);
  const { pathname } = useLocation();
  useEffect(() => setSceneMode("page"), [setSceneMode]);
  const guess = closestPage(pathname);

  return (
    <SituationPage
      site
      name="Not found"
      title="This path leads off the meadow."
      actions={
        <>
          <Link to="/" className={buttonClass("go")}>
            Back to the homepage
          </Link>
          {guess?.to !== "/app" && (
            <Link to="/app" className={buttonClass("paper")}>
              Go to your projects
            </Link>
          )}
        </>
      }
      more={guess && <Ways title="Did you mean" items={[guess]} />}
    >
      <p>
        There is no page at <span className="font-[600] break-all text-ink">{pathname}</span>. It may have
        moved, or the address may have a typo.
      </p>
    </SituationPage>
  );
}
