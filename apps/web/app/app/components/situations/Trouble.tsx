import { isRouteErrorResponse, Link, useLocation, useRevalidator } from "react-router";
import { Button, buttonClass } from "~/components/ui/Button";
import { CARDS } from "~/demo/recordings";
import { notFetched, useOnline } from "~/lib/online";
import { SituationPage, Ways, YourProjects } from "./Sheet";

/**
 * A page that could not be shown. The meadow and the menus are still there; what is saved is safe, and
 * the way on is one button. routes/frame.tsx loads it when a page breaks, opens again what only waited for
 * the connection, and has a plain page for when this one cannot be loaded.
 */
export function PageTrouble({ error }: { error: unknown }) {
  const { pathname } = useLocation();
  const online = useOnline();
  const { state } = useRevalidator();
  const inApp = pathname.startsWith("/app");
  const fetching = notFetched(error);

  if (isRouteErrorResponse(error) && error.status === 404) return <NoExample />;

  const offline = fetching && !online;
  return (
    <SituationPage
      site={!inApp}
      name={offline ? "Offline" : "Something went wrong"}
      title={offline ? "You are offline" : fetching ? "This page did not load" : "This page cannot be shown"}
      actions={
        <>
          {!offline && (
            <Button look="go" busy={state !== "idle"} onClick={() => window.location.reload()}>
              Load the page again
            </Button>
          )}
          <Link to={inApp ? "/app" : "/"} className={buttonClass(offline ? "go" : "paper")}>
            {inApp ? "Go to your projects" : "Back to the homepage"}
          </Link>
        </>
      }
      more={offline && inApp ? <YourProjects /> : null}
    >
      <p>
        {offline
          ? "This page was not loaded yet. It opens by itself when you are back online."
          : fetching
            ? "The connection may have been lost for a moment."
            : "Something went wrong on our side, not on yours."}{" "}
        Your projects are saved in this browser.
      </p>
      {import.meta.env.DEV && error instanceof Error && (
        <p className="t-small text-ink-faint">{error.message}</p>
      )}
    </SituationPage>
  );
}

function NoExample() {
  return (
    <SituationPage
      site
      name="Example not found"
      title="There is no example by that name"
      actions={
        <Link to="/" className={buttonClass("go")}>
          Back to the homepage
        </Link>
      }
      more={
        <Ways
          title="The examples there are"
          items={CARDS.map((c) => ({ to: `/examples/${c.slug}`, name: c.title, text: c.idea }))}
        />
      }
    >
      <p>The address may have a typo. Each of these can be read from the idea to the finished plan.</p>
    </SituationPage>
  );
}
