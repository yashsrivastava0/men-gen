import { Component, lazy, type ReactNode, Suspense, useEffect } from "react";
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import { buttonClass } from "~/components/ui/buttonClass";
import { notFetched, useOnline } from "~/lib/online";
import type { Route } from "./+types/frame";

/**
 * Around every page: when one breaks, the site around it does not. This file is in the first load of
 * every page, so it holds only <Plain>; what a broken page needs besides comes when one breaks.
 */
export default function Frame() {
  return <Outlet />;
}

const PageTrouble = lazy(async () => ({
  default: (await import("~/components/situations/Trouble")).PageTrouble,
}));

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const navigate = useNavigate();
  // what only waited for the connection opens by itself
  const waits = notFetched(error);
  useEffect(() => {
    if (!waits) return;
    // not useRevalidator: a reload so quick that no "loading" is drawn leaves the error on the page
    const again = () => {
      const { pathname, search, hash } = window.location;
      void navigate(pathname + search + hash, { replace: true });
    };
    window.addEventListener("online", again);
    // the network can be back before this runs, and then nothing would tell; it is also one more try
    if (navigator.onLine) again();
    return () => window.removeEventListener("online", again);
  }, [waits, navigate]);
  const plain = <Plain waits={waits} />;
  return (
    <Otherwise plain={plain}>
      <Suspense fallback={plain}>
        <PageTrouble error={error} />
      </Suspense>
    </Otherwise>
  );
}

/** Pages break most often when the network is gone, and then the better page does not arrive either. */
class Otherwise extends Component<{ plain: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? this.props.plain : this.props.children;
  }
}

function Plain({ waits }: { waits: boolean }) {
  const inApp = useLocation().pathname.startsWith("/app");
  const offline = !useOnline();
  return (
    <main className="grid min-h-dvh place-items-center p-4 sm:p-6">
      <title>{`${offline ? "Offline" : "Something went wrong"} · Mobigen`}</title>
      <section className="paper sheet w-full max-w-[520px] px-6 py-7 sm:px-9 sm:py-8">
        <h1 className="t-page">{offline ? "You are offline" : "This page cannot be shown"}</h1>
        <p className="t-body mt-2.5 text-ink-soft">
          {offline && waits ? "It opens by itself when you are back online. " : ""}
          Your projects are saved in this browser.
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          {!offline && (
            <button type="button" className={buttonClass("go")} onClick={() => window.location.reload()}>
              Load the page again
            </button>
          )}
          <Link to={inApp ? "/app" : "/"} className={buttonClass(offline ? "go" : "paper")}>
            {inApp ? "Go to your projects" : "Back to the homepage"}
          </Link>
        </div>
      </section>
    </main>
  );
}
