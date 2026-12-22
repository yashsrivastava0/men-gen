import { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { SignInPanel } from "~/components/auth/SignInPanel";
import { safeNext } from "~/components/auth/signin";
import { TopNav } from "~/components/nav/TopNav";
import { useUi, useUiReady } from "~/state/ui";
import type { Route } from "./+types/sign-in";

export const meta: Route.MetaFunction = () => [
  { title: "Sign in · Mobigen" },
  { name: "description", content: "Sign in to Mobigen to build your app. Example sign-in for the demo." },
];

/**
 * /sign-in?next=<in-app path>. The glass card over the meadow. Someone already signed in goes
 * straight to `next` (checked once the saved state has loaded).
 */
export default function SignIn() {
  const setSceneMode = useUi((s) => s.setSceneMode);
  const ready = useUiReady();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get("next"));
  const checked = useRef(false);

  useEffect(() => setSceneMode("page"), [setSceneMode]);

  useEffect(() => {
    if (!ready || checked.current) return;
    checked.current = true;
    if (useUi.getState().signedIn) navigate(next, { replace: true });
  }, [ready, next, navigate]);

  return (
    <>
      <TopNav />
      <main className="flex min-h-dvh items-start justify-center px-4 pt-[84px] pb-10 sm:items-center sm:pt-[96px] [@media(max-height:760px)]:pt-[76px] [@media(max-height:760px)]:pb-4">
        <SignInPanel next={next} className="max-w-[440px]" />
      </main>
    </>
  );
}
