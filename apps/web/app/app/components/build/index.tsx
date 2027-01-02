import { motion } from "motion/react";
import { type CSSProperties, useEffect, useState } from "react";
import { Link } from "react-router";
import { usePage } from "~/components/studio/desk";
import { ApprovalBar } from "~/components/studio/parts";
import { PhoneSlot } from "~/components/studio/phone";
import { Button, buttonClass } from "~/components/ui/Button";
import { Segmented } from "~/components/ui/bits";
import { useTight } from "~/lib/media";
import { EASE, TIME } from "~/lib/motion";
import { useStudio } from "~/session/session";
import { AboutScreen, AboutScreenShort } from "./AboutScreen";
import { BesideBar, TryBar } from "./Bars";
import { BuildPhone } from "./BuildPhone";
import { useBench } from "./bench";
import { CodePanel } from "./CodePanel";
import { useBuiltScreens, useScreenNow, useStage } from "./state";

export { Side } from "./Side";

/** Once approved, the stamp stands in the conversation; here it would be there twice. */
export function Dock() {
  if (useStage() !== "look") return null;
  return (
    <ApprovalBar
      gate="look"
      label="Approve how it looks"
      next="Next: the data behind the screens is built."
    />
  );
}

/**
 * The phone's size on the stage. The stage is the window without the bar on top (56 px) and its own edge
 * (16 px above and below); reckoned from the window (in a very low one from the taller page, Studio.tsx), so that new lines of code never move it.
 */
const STAGE = "(var(--window, 100dvh) - 88px)";
const size = (height: string) =>
  ({ "--h": height, height: "var(--h)", width: "calc(var(--h) * 0.4639)" }) as CSSProperties;
const BESIDE = `min(640px, ${STAGE} - 52px)`;
const CENTRE = `min(720px, ${STAGE} - 56px)`;
/**
 * On a tablet there is a bar on top (64 px with its gap), under the phone a card with a few words where
 * there is room for one, and the conversation takes 360 px of the width.
 */
const TABLET = `min(852px, ${STAGE} - 64px - var(--under, 0px), (100vw - 400px) * 2.1556)`;

/** Step 5 on the stage: the code and the phone side by side, or the app alone to try it. */
export function Main() {
  const tight = useTight();
  const stage = useStage();
  const clear = useBench((s) => s.clear);
  // what the person picked belongs to one part of the build
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new part starts fresh
  useEffect(() => {
    clear();
    return clear;
  }, [stage, clear]);
  if (!stage) return <NoBuilder />;
  return tight ? <OneAtATime /> : <Beside />;
}

function useView(): "app" | "code" {
  const stage = useStage();
  const view = useBench((s) => s.view);
  return view ?? (stage === "look" || stage === "done" ? "app" : "code");
}

function Beside() {
  const { readOnly } = usePage();
  const code = useView() === "code";
  const now = useScreenNow();
  const screen = useBuiltScreens().find((s) => s.id === now.id);
  return (
    <div className="absolute inset-4">
      <motion.div
        className="absolute inset-y-0 left-0"
        style={{ right: `calc(${BESIDE} * 0.4639 + 22px)` }}
        inert={!code}
        initial={false}
        animate={
          code
            ? { opacity: 1, x: 0, visibility: "visible" }
            : { opacity: 0, x: -36, transitionEnd: { visibility: "hidden" } }
        }
        transition={{ duration: code ? TIME.page : TIME.base, ease: code ? EASE.glide : EASE.soft }}
      >
        <CodePanel className="h-full" />
      </motion.div>
      {code ? (
        <div className="absolute inset-y-0 right-0 flex flex-col items-center justify-center gap-3">
          <BuildPhone style={size(BESIDE)} />
          <BesideBar />
        </div>
      ) : (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
          <div className="flex items-center gap-8">
            <BuildPhone className="shrink-0" style={size(CENTRE)} />
            {screen && (
              <motion.div
                className="w-[304px]"
                style={{ height: `calc(${CENTRE} - 28px)` }}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: TIME.page, ease: EASE.glide, delay: 0.16 }}
              >
                <AboutScreen screen={screen} readOnly={readOnly} className="h-full" />
              </motion.div>
            )}
          </div>
          <TryBar />
        </div>
      )}
    </div>
  );
}

/** On a phone and a tablet the app comes first, and the code is one tap away. */
function OneAtATime() {
  const { narrow, readOnly } = usePage();
  const stage = useStage();
  const view = useBench((s) => s.view) ?? "app";
  const pick = useBench((s) => s.pick);
  const now = useScreenNow();
  const screen = useBuiltScreens().find((s) => s.id === now.id);
  const turned = stage === "server";
  // on its back the phone shows the data, and what a screen is for says nothing about that
  const front = useBench((s) => s.front) || !turned;
  const what = (
    <Segmented
      label="What to look at"
      value={view}
      onChange={(next) => pick({ view: next })}
      items={[
        { id: "app", label: turned ? "App and data" : "App" },
        { id: "code", label: "Code" },
      ]}
    />
  );
  if (narrow)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2.5 p-3">
        <div className="paper rounded-full shadow-[var(--paper-lift)]">{what}</div>
        {view === "app" ? (
          <BuildPhone className="max-h-[760px] min-h-0 flex-1" />
        ) : (
          <CodePanel className="w-full flex-1" />
        )}
        {!turned ? <TryBar tight /> : view === "app" && <BesideBar alone />}
      </div>
    );
  // a tablet: one bar on top that never moves, and under it the phone as large as it is in the hand
  return (
    <div className="absolute inset-4 flex flex-col gap-4">
      <div className="paper flex h-12 shrink-0 items-center justify-between gap-2 rounded-full px-1 shadow-[var(--paper-lift)]">
        {what}
        {!turned ? <TryBar tight bare /> : view === "app" && <BesideBar alone bare />}
      </div>
      {view === "app" ? (
        <div className="flex min-h-0 flex-1 items-start justify-center gap-8 max-[999px]:flex-col max-[999px]:items-center max-[999px]:justify-start max-[999px]:gap-4 max-[999px]:[@media(min-height:960px)]:[--under:150px]">
          <BuildPhone className="shrink-0" style={size(TABLET)} />
          {screen && front && (
            <>
              <div className="hidden w-full max-w-[420px] max-[999px]:[@media(min-height:960px)]:block">
                <AboutScreenShort screen={screen} readOnly={readOnly} />
              </div>
              <div className="h-full w-[300px] py-2 max-[999px]:hidden">
                <AboutScreen screen={screen} readOnly={readOnly} className="h-full" />
              </div>
            </>
          )}
        </div>
      ) : (
        <CodePanel className="min-h-0 w-full flex-1" />
      )}
    </div>
  );
}

/** The plan is approved and the builder is started in a terminal: the folder it needs and the command. */
export function ByHand({ folder, command, saved }: { folder: string; command: string; saved: boolean }) {
  return (
    <section aria-label="What happens now" className="paper sheet w-full max-w-[460px] px-6 py-6">
      <h2 className="t-head">Build your app</h2>
      <p className="t-body mt-2 text-ink-soft">
        {saved && "Your plan is approved and saved. "}
        Open a terminal in the folder of Mobigen and run this command. It says what the build will cost,
        builds your app and gives the address where you see it.
      </p>
      <Copyable label="The command" text={command} />
      <Copyable label="The folder of your plan" text={folder} />
    </section>
  );
}

function Copyable({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // the browser said no; the text can still be selected
    }
  };
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between gap-2">
        <p className="t-label">{label}</p>
        <Button size="sm" onClick={() => void copy()} aria-label={`Copy: ${label}`}>
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <code className="t-small mt-1 block select-all break-all text-ink-soft">{text}</code>
    </div>
  );
}

/** The plan is approved and nobody builds it yet: say so, and show where it would happen. */
function NoBuilder() {
  const { to, readOnly, narrow } = usePage();
  const approved = useStudio((s) => Boolean(s.approvals.plan));
  const screens = useStudio((s) => s.plan?.doc?.screens.filter((x) => x.release === "first").length ?? 0);
  const byHand = useStudio((s) => {
    const last = s.chat.findLast((e) => e.kind === "handover" && e.handover.to === "build");
    return approved && last?.kind === "handover" ? last.handover.byHand : undefined;
  });
  const words = byHand ? (
    <ByHand {...byHand} saved={narrow} />
  ) : (
    <section aria-label="What happens now" className="paper sheet w-full max-w-[340px] px-6 py-6">
      <h2 className="t-head">Here your app gets built</h2>
      <p className="t-body mt-2 text-ink-soft">
        {/* wider windows say this in the conversation, next to it */}
        {narrow && approved && "Your plan is approved and saved. "}
        The builder is not connected yet. Once it is, {screens > 1 ? `the ${screens} screens` : "the screens"}{" "}
        of your plan are written here, file by file, and come to life on the phone.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/examples/table-ordering/build" className={buttonClass("tone", "sm")}>
          See an example being built
        </Link>
        <Link to={to("plan")} className={buttonClass("paper", "sm")}>
          {readOnly ? "Back to the plan" : "Open your plan"}
        </Link>
      </div>
    </section>
  );
  if (narrow)
    return (
      <div className="flex h-full flex-col items-center gap-3 p-3">
        <PhoneSlot className="min-h-0 flex-1" />
        {words}
      </div>
    );
  return (
    <div className="absolute inset-4 flex items-center justify-center gap-10 max-[999px]:flex-col max-[999px]:gap-6 max-[999px]:[--under:280px]">
      <PhoneSlot className="shrink-0" style={size(`min(620px, ${STAGE} * 0.92 - var(--under, 0px))`)} />
      {words}
    </div>
  );
}
