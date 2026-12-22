import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { PromptBox } from "~/components/composer/PromptBox";
import { TopNav } from "~/components/nav/TopNav";
import { Phone } from "~/components/phone/Phone";
import { HOME_SCENARIO } from "~/demo";
import { useUi } from "~/state/ui";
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
  const draft = useUi((s) => s.draftIdea);
  const setDraft = useUi((s) => s.setDraftIdea);
  const signedIn = useUi((s) => s.signedIn);
  const setSceneMode = useUi((s) => s.setSceneMode);
  const [value, setValue] = useState(draft);

  useEffect(() => setSceneMode("hero"), [setSceneMode]);

  const submit = (idea: string) => {
    setDraft(idea);
    navigate(signedIn ? "/app/p/new" : "/sign-in?next=/app/p/new");
  };

  return (
    <>
      <TopNav />
      <main>
        <section className="relative flex h-svh min-h-[620px] flex-col items-center px-4 pt-[92px] sm:pt-[104px]">
          <p className="on-sky glass glass-thin rounded-full px-3.5 py-1.5 text-[13px] font-[600] tracking-[0.01em] !text-[var(--glass-text)] [text-shadow:none]">
            AI mobile app builder
          </p>
          <h1 className="display on-sky mt-4 text-center whitespace-nowrap">Type it. Tap it.</h1>
          <div className="relative w-full min-h-0 flex-1">
            <div className="absolute bottom-[-16%] left-1/2 h-[min(118%,760px)] -translate-x-1/2">
              <Phone model={HOME_SCENARIO.preview} screenId={HOME_SCENARIO.heroScreen} className="h-full" />
            </div>
          </div>
          <div className="relative z-10 w-[min(760px,100%)]">
            <PromptBox value={value} onChange={setValue} onSubmit={submit} placeholder={HOME_SCENARIO.idea} />
          </div>
          <p className="on-sky mt-3 mb-5 text-center text-[14px] font-[520] sm:mb-7">
            You approve the plan before anything is built.
          </p>
        </section>
      </main>
    </>
  );
}
