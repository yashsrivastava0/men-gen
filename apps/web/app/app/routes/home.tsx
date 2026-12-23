import { useMotionValueEvent, useScroll } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { SignInDialog } from "~/components/auth/SignInDialog";
import { Companies } from "~/components/home/Companies";
import { Examples } from "~/components/home/Examples";
import { FinalCta } from "~/components/home/FinalCta";
import { Hero } from "~/components/home/Hero";
import { HowItWorks } from "~/components/home/HowItWorks";
import { scrollToTop, useSmoothHashLinks } from "~/components/home/motion";
import { SiteFooter } from "~/components/home/SiteFooter";
import { TopNav } from "~/components/nav/TopNav";
import { useProjects } from "~/demo/projects";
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

/**
 * "Build my app" makes the project from the typed idea and goes straight to its workspace (what
 * /app/p/new does, without its in-between "Starting your project" page), so the page the view
 * transition captures already holds the workspace phone and the hero phone glides into it.
 */
function startProject(idea: string): string {
  const id = useProjects.getState().create(idea);
  useUi.getState().setDraftIdea("");
  return `/app/p/${id}`;
}

/** Fallback for the dialog if no project can be made at sign-in (never expected). */
const NEW_PROJECT = "/app/p/new";

export default function Home() {
  const navigate = useNavigate();
  const setDraft = useUi((s) => s.setDraftIdea);
  const setSceneMode = useUi((s) => s.setSceneMode);
  const setJourney = useUi((s) => s.setJourney);
  const [value, setValue] = useState("");
  const [composing, setComposing] = useState(false);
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

  useEffect(() => setSceneMode(composing ? "composing" : "hero"), [composing, setSceneMode]);

  // scroll progress through the journey moves the meadow's camera
  const { scrollYProgress } = useScroll();
  useMotionValueEvent(scrollYProgress, "change", (v) => setJourney(Math.round(v * 1000) / 1000));
  useEffect(() => () => setJourney(0), [setJourney]);

  const onValueChange = useCallback(
    (v: string) => {
      setValue(v);
      setDraft(v);
    },
    [setDraft],
  );

  // Signed in: straight to the new workspace, the phone gliding across (view transition).
  // Signed out: the sign-in opens over the meadow, with the idea in it (kept in the browser);
  // after signing in, the same glide.
  const submit = async (idea: string) => {
    // sign-in state is saved in this browser: make sure it is loaded before choosing
    if (!useUi.persist.hasHydrated()) await useUi.persist.rehydrate();
    setDraft(idea);
    if (useUi.getState().signedIn) navigate(startProject(idea), { viewTransition: true });
    else setSigningIn(true);
  };
  const projectFromDraft = useCallback(
    () => startProject(useUi.getState().draftIdea.trim() || value),
    [value],
  );

  // back up to the prompt box (examples and the last call to action)
  const focusPrompt = useCallback(() => {
    textareaRef.current?.focus({ preventScroll: true });
    scrollToTop();
  }, []);
  const startFrom = useCallback(
    (idea: string) => {
      onValueChange(idea);
      setComposing(true);
      focusPrompt();
      requestAnimationFrame(() => textareaRef.current?.setSelectionRange(idea.length, idea.length));
    },
    [onValueChange, focusPrompt],
  );

  useSmoothHashLinks();

  return (
    <>
      <TopNav />
      <main>
        <Hero
          value={value}
          onValueChange={onValueChange}
          composing={composing}
          onComposingChange={setComposing}
          onSubmit={submit}
          textareaRef={textareaRef}
        />
        <HowItWorks />
        <Examples onTry={startFrom} />
        <Companies />
        <FinalCta onStart={focusPrompt} />
      </main>
      <SiteFooter />
      <SignInDialog
        open={signingIn}
        onOpenChange={setSigningIn}
        next={NEW_PROJECT}
        resolveNext={projectFromDraft}
      />
    </>
  );
}
