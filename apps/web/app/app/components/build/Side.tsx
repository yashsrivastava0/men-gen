import { Check, ChevronDown } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { usePage } from "~/components/studio/desk";
import { buttonClass } from "~/components/ui/Button";
import { Fold, Tag } from "~/components/ui/bits";
import { cn } from "~/lib/cn";
import { useStudio } from "~/session/session";
import type { BuildCheck, BuildTask, Engine } from "~/session/types";
import { count } from "~/session/wording";
import { useBench } from "./bench";
import { type BuiltScreen, linesIn, type Stage } from "./screens";
import { useBuiltScreens, useScreenNow, useStage } from "./state";

type State = "done" | "now" | "later";
const LOOK_NOTE: Record<State, string> = { later: "You approve it", now: "Your turn", done: "Approved" };
const ORDER: Stage[] = ["app", "look", "server", "tests", "done"];
const stateOf = (part: Stage, stage: Stage): State => {
  const [a, b] = [ORDER.indexOf(part), ORDER.indexOf(stage)];
  return a < b ? "done" : a === b ? "now" : "later";
};

/** Step 5, on the left: the four parts of the build, each with what it is made of. */
export function Side() {
  const stage = useStage();
  const tasks = useStudio((s) => s.build?.tasks);
  if (!stage || !tasks) return null;
  const of = (engine: Engine) => tasks.filter((t) => t.engine === engine);
  const done = (engine: Engine) => of(engine).filter((t) => t.state === "done").length;
  const part = (engine: Engine) => `${done(engine)} of ${count(of(engine).length, "part")}`;
  return (
    <div className="flex flex-col gap-4">
      <ol>
        <Part title="Screens" note={part("app")} state={stateOf("app", stage)}>
          {stage === "app" && <Pieces tasks={of("app")} />}
          <Checks engine="app" />
        </Part>
        <Part title="How it looks" note={LOOK_NOTE[stateOf("look", stage)]} state={stateOf("look", stage)}>
          {(stage === "look" || stage === "done") && <ScreenList intro={stage === "look"} />}
        </Part>
        <Part title="Data" note={part("server")} state={stateOf("server", stage)}>
          {stage === "server" && <Pieces tasks={of("server")} />}
          <Checks engine="server" />
        </Part>
        <Part title="Tests" note={part("tests")} state={stateOf("tests", stage)} last>
          {stage === "tests" && <Pieces tasks={of("tests")} />}
          <Checks engine="tests" />
        </Part>
      </ol>
      {stage === "done" ? <Finished /> : <p className="t-small text-ink-faint">{EXAMPLE}</p>}
    </div>
  );
}

const EXAMPLE =
  "This is an example build: the code is real and was written before. Our builder is not connected yet.";

function Part({
  title,
  note,
  state,
  last,
  children,
}: {
  title: string;
  note: string;
  state: State;
  last?: boolean;
  children: ReactNode;
}) {
  const row = useRef<HTMLLIElement>(null);
  const now = state === "now";
  // the part that starts comes into view; what was said before stays above it
  useEffect(() => {
    const list = row.current?.closest("[data-scroll]");
    if (!now || !row.current || !list) return;
    const top = row.current.getBoundingClientRect().top - list.getBoundingClientRect().top;
    if (top > list.clientHeight * 0.3) list.scrollBy({ top: top - 20, behavior: "smooth" });
  }, [now]);
  return (
    <li ref={row} className="relative pb-4 pl-8 last:pb-0" aria-current={now ? "step" : undefined}>
      {!last && (
        <span
          aria-hidden="true"
          className={cn(
            "absolute top-6 bottom-0 left-[9px] w-0.5 rounded-full",
            state === "done" ? "bg-tone" : "bg-line-strong",
          )}
        />
      )}
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-0 left-0 grid h-5 w-5 place-items-center rounded-full",
          state === "done" && "bg-tone text-on-tone",
          state === "now" && "shadow-[inset_0_0_0_2px_var(--tone-fill)]",
          state === "later" && "shadow-[inset_0_0_0_1.5px_var(--paper-line-strong)]",
        )}
      >
        {state === "done" && <Check className="h-3 w-3" strokeWidth={3.2} />}
        {state === "now" && <span className="h-2 w-2 rounded-full bg-tone" />}
      </span>
      <div className="flex items-baseline gap-2">
        <h3 className={cn("t-label", state === "later" && "text-ink-faint")}>{title}</h3>
        <span className="t-small tabular ml-auto text-ink-faint">{note}</span>
      </div>
      {children}
    </li>
  );
}

const CHIP = "t-mark inline-flex h-8 items-center gap-1.5 rounded-full px-3 transition-colors duration-200";

/** The parts of what is being built. A finished screen can be opened on the phone. */
function Pieces({ tasks }: { tasks: BuildTask[] }) {
  const screens = useBuiltScreens();
  const ready = useStudio((s) => s.build?.readyScreens);
  const shown = useScreenNow().id;
  const picked = useBench((s) => s.screen);
  const pick = useBench((s) => s.pick);
  return (
    <>
      <ul className="mt-2.5 flex flex-wrap gap-1.5">
        {tasks.map((t) => {
          const screen = screens.find((s) => s.taskId === t.id);
          const name = screen?.name ?? t.title;
          const can = screen && ready?.includes(screen.id);
          return (
            <li key={t.id}>
              {can ? (
                <button
                  type="button"
                  aria-pressed={picked === screen.id}
                  aria-label={`Show ${name}`}
                  onClick={() =>
                    pick({ screen: picked === screen.id ? null : screen.id, situation: "usual" })
                  }
                  className={cn(
                    CHIP,
                    "bg-tone-tint text-tone-ink hover:bg-tone-wash",
                    shown === screen.id && picked && "bg-tone text-on-tone hover:bg-tone",
                  )}
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={2.8} aria-hidden="true" />
                  {name}
                </button>
              ) : (
                <span
                  className={cn(
                    CHIP,
                    t.state === "done" && "bg-sunk text-ink-soft",
                    t.state === "doing" && "text-ink shadow-[inset_0_0_0_1.5px_var(--tone-fill)]",
                    t.state === "waiting" && "text-ink-faint shadow-[inset_0_0_0_1px_var(--paper-line)]",
                    t.state === "failed" && "bg-bad-tint text-bad-ink",
                  )}
                >
                  {t.state === "done" && (
                    <Check className="h-3.5 w-3.5" strokeWidth={2.8} aria-hidden="true" />
                  )}
                  {t.state === "doing" && <span aria-hidden="true" className="code-pulse" />}
                  {name}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      <WritingNow />
    </>
  );
}

/** The file and the line being written now. */
function WritingNow() {
  const path = useStudio((s) => s.build?.files.find((f) => f.state === "writing")?.path);
  const line = useStudio((s) => linesIn(s.build?.files.find((f) => f.state === "writing")?.text ?? ""));
  const pinned = useBench((s) => s.screen !== null);
  const pick = useBench((s) => s.pick);
  return (
    <div className="mt-2.5 flex min-h-8 items-center gap-2">
      <p className="t-small tabular min-w-0 flex-1 truncate text-ink-faint">
        {path ? (
          <>
            <span className="text-ink-soft">{path.slice(path.lastIndexOf("/") + 1)}</span>, line {line}
          </>
        ) : (
          "Next file"
        )}
      </p>
      {pinned && (
        <button
          type="button"
          onClick={() => pick({ screen: null })}
          className="t-mark rounded-full px-2.5 py-1.5 text-tone-ink hover:bg-hover"
        >
          Follow the build
        </button>
      )}
    </div>
  );
}

/** Every finished screen, for the people who use it. */
function ScreenList({ intro }: { intro: boolean }) {
  const screens = useBuiltScreens();
  const roles = useStudio((s) => s.plan?.doc?.roles);
  const shown = useScreenNow().id;
  const pick = useBench((s) => s.pick);
  const groups = useMemo(() => {
    const by = new Map<string, BuiltScreen[]>();
    for (const s of screens) {
      const role = roles?.find((r) => r.id === s.plan?.roleIds[0])?.name ?? "Everyone";
      by.set(role, [...(by.get(role) ?? []), s]);
    }
    return [...by];
  }, [screens, roles]);
  return (
    <div className="mt-1.5">
      {intro && (
        <p className="t-body text-ink-soft">
          Tap through your app on the phone, or open a screen here. Say what should change below.
        </p>
      )}
      {groups.map(([role, list]) => (
        <section key={role} aria-label={role} className="mt-3">
          <h4 className="t-small text-ink-faint">{role}</h4>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {list.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  aria-pressed={shown === s.id}
                  onClick={() => pick({ screen: s.id, situation: "usual" })}
                  className={cn(
                    CHIP,
                    shown === s.id ? "bg-tone text-on-tone" : "bg-tone-tint text-tone-ink hover:bg-tone-wash",
                  )}
                >
                  {s.name}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** What was checked in this part, folded away once it passed. */
function Checks({ engine }: { engine: Engine }) {
  const tasks = useStudio((s) => s.build?.tasks);
  const checks = useStudio((s) => s.build?.checks);
  const [open, setOpen] = useState(false);
  const mine = (checks ?? []).filter(
    (c: BuildCheck) => tasks?.find((t) => t.id === c.id.split(":")[0])?.engine === engine,
  );
  if (mine.length === 0) return null;
  const wrong = mine.filter((c) => !c.ok).length;
  return (
    <div className="mt-1.5">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="t-small -ml-2 flex h-8 items-center gap-1.5 rounded-full px-2 text-ink-soft hover:bg-hover"
      >
        {wrong > 0 ? (
          <Tag tone="bad">{count(wrong, "check")} failed</Tag>
        ) : (
          <>
            <Check className="h-3.5 w-3.5 text-ok-ink" strokeWidth={2.8} aria-hidden="true" />
            {count(mine.length, "check")} passed
          </>
        )}
        <ChevronDown
          className={cn("h-4 w-4 transition-transform duration-200", open && "rotate-180")}
          aria-hidden="true"
        />
      </button>
      <Fold open={open}>
        <ul>
          {mine.map((c) => (
            <li key={c.id} className="t-small py-1.5">
              <span className="font-[620]">{c.name}</span>
              <span className="block text-ink-soft">{c.text}</span>
            </li>
          ))}
        </ul>
      </Fold>
    </div>
  );
}

function Finished() {
  const { readOnly } = usePage();
  const text = useStudio((s) => s.build?.finished);
  const screens = useBuiltScreens().length;
  const files = useStudio((s) => s.build?.files.length ?? 0);
  const checks = useStudio((s) => s.build?.checks.length ?? 0);
  const card = useRef<HTMLElement>(null);
  // what came out is what someone sees first, also when they come back later
  useEffect(() => {
    const list = card.current?.closest("[data-scroll]");
    list?.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  }, []);
  return (
    <section ref={card} aria-label="Finished" className="row-card px-4 py-4">
      <p className="t-lead">The example build is finished</p>
      <p className="t-body mt-1 text-ink-soft">{text}</p>
      <dl className="mt-3 flex gap-6">
        {[
          [screens, "screens"],
          [files, "files"],
          [checks, "checks passed"],
        ].map(([n, name]) => (
          <div key={name} className="flex flex-col-reverse">
            <dt className="t-small text-ink-faint">{name}</dt>
            <dd className="tabular text-[22px] leading-tight font-[680] tracking-[-0.02em]">{n}</dd>
          </div>
        ))}
      </dl>
      <p className="t-small mt-3 text-ink-faint">{EXAMPLE}</p>
      <Link to="/" className={buttonClass("tone", "sm", "mt-3")}>
        {readOnly ? "Start your own app" : "Start another app"}
      </Link>
    </section>
  );
}
