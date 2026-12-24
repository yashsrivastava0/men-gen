import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { patiently } from "~/lib/online";
import { useUi, useUiReady } from "~/state/ui";

const SignInDialog = lazy(async () => ({
  default: (await patiently(() => import("~/components/auth/SignInDialog"))).SignInDialog,
}));

/** Someone who signs out here leaves for the homepage in the same moment; that is not worth a dialog. */
const LEAVING = 400;

const here = ({ pathname, search }: { pathname: string; search: string }) => pathname + search;

/**
 * Who may be in the signed-in area. "in": go ahead. "leaving": nobody was signed in on arrival, so they
 * go to the sign-in page and come back here. "over": the sign-in ended while the page was open.
 */
export function useSignedInArea(): "in" | "leaving" | "over" {
  const ready = useUiReady();
  const signedIn = useUi((s) => s.signedIn);
  const location = useLocation();
  const navigate = useNavigate();
  const was = useRef(false);
  const [over, setOver] = useState(false);

  useEffect(() => {
    if (!ready) return;
    if (signedIn) {
      was.current = true;
      setOver(false);
      return;
    }
    if (was.current) {
      const id = window.setTimeout(() => setOver(true), LEAVING);
      return () => window.clearTimeout(id);
    }
    void navigate(`/sign-in?next=${encodeURIComponent(here(location))}`, { replace: true });
  }, [ready, signedIn, location, navigate]);

  if (ready && !signedIn && !was.current) return "leaving";
  return over ? "over" : "in";
}

/**
 * The sign-in over the page they were working on. The page stays as it is behind it, with everything
 * typed; after signing in they are back in the same place. Closing it leads to the homepage.
 */
export function SignInAgain() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <Suspense fallback={null}>
      <SignInDialog
        open
        onOpenChange={(open) => {
          if (!open && !useUi.getState().signedIn) void navigate("/");
        }}
        next={here(location)}
      />
    </Suspense>
  );
}
