import { useEffect } from "react";
import { TopNav } from "~/components/nav/TopNav";
import { useUi } from "~/state/ui";
import type { Route } from "./+types/sign-in";

export const meta: Route.MetaFunction = () => [{ title: "Sign in · Mobigen" }];

export default function SignIn() {
  const setSceneMode = useUi((s) => s.setSceneMode);
  useEffect(() => setSceneMode("page"), [setSceneMode]);
  return (
    <>
      <TopNav />
      <main className="grid min-h-dvh place-items-center px-4">
        <div className="glass glass-strong w-full max-w-sm rounded-[var(--radius-glass)] p-8">
          <h1 className="text-2xl font-[680] tracking-[-0.02em]">Sign in</h1>
        </div>
      </main>
    </>
  );
}
