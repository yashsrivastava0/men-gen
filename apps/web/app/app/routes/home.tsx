import { useMotionValueEvent, useScroll } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Companies } from "~/components/home/Companies";
import { Examples } from "~/components/home/Examples";
import { FinalCta } from "~/components/home/FinalCta";
import { Hero } from "~/components/home/Hero";
import { HowItWorks } from "~/components/home/HowItWorks";
import { scrollToTop, useSmoothHashLinks } from "~/components/home/motion";
import { SiteFooter } from "~/components/home/SiteFooter";
import { TopNav } from "~/components/nav/TopNav";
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

export default function Home() {
  const navigate = useNavigate();
  const setDraft = useUi((s) => s.setDraftIdea);
  const setSceneMode = useUi((s) => s.setSceneMode);
  const setJourney = useUi((s) => s.setJourney);
  const [value, setValue] = useState("");
  const [composing, setComposing] = useState(false);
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

  const submit = async (idea: string) => {
    // sign-in state is saved in this browser: make sure it is loaded before choosing the route
    if (!useUi.persist.hasHydrated()) await useUi.persist.rehydrate();
    setDraft(idea);
    navigate(useUi.getState().signedIn ? "/app/p/new" : "/sign-in?next=/app/p/new", {
      viewTransition: true,
    });
  };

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
    </>
  );
}
