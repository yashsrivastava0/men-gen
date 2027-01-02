import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { PrefetchPageLinks, useNavigate } from "react-router";
import { Below } from "~/components/home/Below";
import { Hero } from "~/components/home/Hero";
import { scrollToTop, TO_IDEA, useBelow, useSmoothHashLinks } from "~/components/home/motion";
import { SiteFooter } from "~/components/home/SiteFooter";
import { TopNav } from "~/components/nav/TopNav";
import { projectsLoaded, startProject, warmProject } from "~/session/projects";
import { useUi, useUiReady } from "~/state/ui";
import type { Route } from "./+types/home";

export const meta: Route.MetaFunction = () => [
  { title: "Mobigen · AI mobile app builder" },
  {
    name: "description",
    content:
      "Describe your app in plain words. Mobigen asks a few questions, writes a plan, and builds only after you approve it.",
  },
];

/** Fetched when the first word is typed: most visitors only look, and it brings the dialogs with it. */
const SignInDialog = lazy(async () => ({
  default: (await import("~/components/auth/SignInDialog")).SignInDialog,
}));

/**
 * "Build my app" makes the project from the typed idea and goes straight to its page, so the phone and
 * the words are already there for the homepage's phone and words to glide into. Returns its address.
 */
function newProject(idea: string): string {
  const id = startProject(idea);
  useUi.getState().setDraftIdea("");
  return `/app/p/${id}/questions`;
}

/** Fallback for the dialog if no project can be made at sign-in (never expected). */
const NEW_PROJECT = "/app/p/new";

export default function Home() {
  const navigate = useNavigate();
  const setDraft = useUi((s) => s.setDraftIdea);
  const setSceneMode = useUi((s) => s.setSceneMode);
  const [value, setValue] = useState("");
  const [composing, setComposing] = useState(false);
  const [typed, setTyped] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // The saved idea comes back once the saved state is loaded (after hydration; the pre-rendered
  // page has an empty box). Words typed before that are never overwritten.
  const ready = useUiReady();
  const restored = useRef(false);
  useEffect(() => {
    if (!ready || restored.current) return;
    restored.current = true;
    const saved = useUi.getState().draftIdea;
    if (saved) setValue((current) => current || saved);
  }, [ready]);

  // under the first screen everything lies on paper, and the meadow goes out of focus behind it as it does
  // behind a project ("workspace"); its moving layer rests there
  const below = useBelow();
  useEffect(() => {
    setSceneMode(composing ? "composing" : below ? "workspace" : "hero");
    if (composing) setTyped(true);
  }, [composing, below, setSceneMode]);

  // while the idea is typed, the project's page is fetched: "Build my app" then moves at once
  useEffect(() => {
    if (!composing || !value.trim()) return;
    const id = window.setTimeout(() => warmProject(value), 500);
    return () => window.clearTimeout(id);
  }, [composing, value]);

  const onValueChange = useCallback(
    (v: string) => {
      setValue(v);
      setDraft(v);
    },
    [setDraft],
  );

  // Signed in: straight to the new project, the phone gliding across.
  // Signed out: the sign-in opens over the meadow, with the idea in it (kept in the browser);
  // after signing in, the same glide.
  const submit = async (idea: string) => {
    // sign-in state is saved in this browser: make sure it is loaded before choosing
    if (!useUi.persist.hasHydrated()) await useUi.persist.rehydrate();
    await projectsLoaded();
    setDraft(idea);
    if (useUi.getState().signedIn) navigate(newProject(idea));
    else setSigningIn(true);
  };
  const projectFromDraft = useCallback(() => newProject(useUi.getState().draftIdea.trim() || value), [value]);

  // back up to the prompt box (the end of the page leads there)
  const focusPrompt = useCallback(() => {
    textareaRef.current?.focus({ preventScroll: true });
    scrollToTop();
  }, []);
  // "/#idea", from the end of the page or from anywhere else; the address is cleared for the next time
  useEffect(() => {
    const toIdea = () => {
      if (window.location.hash !== TO_IDEA) return;
      focusPrompt();
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname + window.location.search,
      );
    };
    toIdea();
    window.addEventListener("hashchange", toIdea);
    return () => window.removeEventListener("hashchange", toIdea);
  }, [focusPrompt]);

  useSmoothHashLinks();

  return (
    <>
      {composing && <PrefetchPageLinks page="/app/p/new/questions" />}
      <TopNav />
      <main id="idea">
        <Hero
          value={value}
          onValueChange={onValueChange}
          composing={composing}
          onComposingChange={setComposing}
          onSubmit={submit}
          textareaRef={textareaRef}
        />
        <Below onStart={focusPrompt} />
      </main>
      <SiteFooter />
      {/* also without a typed word: an idea saved by an earlier visit is sent as it stands */}
      {(typed || signingIn) && (
        <Suspense fallback={null}>
          <SignInDialog
            open={signingIn}
            onOpenChange={setSigningIn}
            next={NEW_PROJECT}
            resolveNext={projectFromDraft}
          />
        </Suspense>
      )}
    </>
  );
}
