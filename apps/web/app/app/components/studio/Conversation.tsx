import { ChevronDown, CircleAlert, Info, TriangleAlert, X } from "lucide-react";
import { motion } from "motion/react";
import {
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  ViewTransition,
} from "react";
import {
  AnswerLines,
  ChangedAnswer,
  SizeLine,
  ToldLine,
  toldText,
  Understood,
} from "~/components/questions/entries";
import { asking, lift, useAsking } from "~/components/questions/store";
import { inWords, useFolded, useSettle } from "~/components/questions/talk";
import { Button, IconButton } from "~/components/ui/Button";
import { Fold, Stamp, whenText } from "~/components/ui/bits";
import { cn } from "~/lib/cn";
import { RISE } from "~/lib/motion";
import { cardsOf } from "~/session/answers";
import { useProjects } from "~/session/projects";
import { openBatch, stepIndex } from "~/session/reducer";
import { useSend, useSession, useStudio } from "~/session/session";
import { awayText, sinceLine } from "~/session/since";
import type { ChatEntry, ProjectState, Step } from "~/session/types";
import { STEPS } from "~/session/types";
import { count, GATE_NAME, SIZES, STEP_LABEL } from "~/session/wording";
import { usePage } from "./desk";
import { HandoverCard } from "./parts";
import { Bubble, Written } from "./said";

/**
 * The left column's running text. Earlier steps are one line each and open where they stand; this step is
 * there in full, with what it needs from the person (`children`) right after its opening words.
 *
 * While a question is open under it, the conversation shows only what stands there whole: the newest
 * words, and one line for everything older, which gives the conversation the whole column.
 */
export function Conversation({ step, children }: { step: Step; children?: ReactNode }) {
  const { narrow, readOnly } = usePage();
  const chat = useStudio((s) => s.chat);
  const mine = useMemo(() => chat.filter((e) => e.step === step), [chat, step]);
  const earlier = STEPS.slice(0, stepIndex(step)).filter((s) => chat.some((e) => e.step === s));
  // the opening words: the hand-over that began the step
  const split = mine.findIndex((e) => e.kind === "handover") + 1;
  // what arrives from now on is new: it comes in, and our words are written out
  const [opened] = useState(() => Date.now());

  const box = useRef<HTMLDivElement>(null);
  const interview = step === "questions" && !narrow;
  const asked = useStudio((s) => s.idea !== "" && (!s.size || openBatch(s) !== null));
  const reading = useAsking((s) => s.reading);
  const docked = interview && !readOnly && asked;
  const under = docked && !reading;
  // while the first questions are open, what we understood is what the person has to check
  const told = useStudio(toldText);
  const { folded, lines } = useFolded(box, under, mine, told !== null);
  const older = mine.slice(0, folded);
  useSettle(box, interview, docked);

  const item = (e: ChatEntry, i: number) => (
    <motion.div
      key={e.id}
      data-said=""
      initial={e.at >= opened ? RISE.initial : false}
      animate={RISE.animate}
      transition={RISE.transition}
      className={cn("flex flex-col", i < folded && "invisible absolute inset-x-5 bottom-0")}
    >
      <Entry entry={e} fresh={e.at >= opened} />
    </motion.div>
  );
  return (
    // the outer box stays where it is while the words in it glide, so their end stays the end of the scroll
    <div
      className={cn(
        interview && "flex flex-col overflow-clip",
        interview && (under ? "h-full" : "min-h-full"),
      )}
    >
      <motion.div
        ref={box}
        style={interview ? { y: lift } : undefined}
        className={cn(
          "relative flex flex-col gap-3.5 px-5",
          !interview && "pt-5 pb-6",
          interview && "flex-1 justify-end",
          interview && (under ? "min-h-0 pt-2 pb-3" : "pt-5 pb-4"),
        )}
      >
        {!under && <Since />}
        {earlier.length > 0 && (
          <div className="-mx-2 border-b border-line pb-2">
            {earlier.map((s) => (
              <EarlierStep key={s} step={s} entries={chat.filter((e) => e.step === s)} />
            ))}
          </div>
        )}
        {told && older.some((e) => e.kind === "understood") ? (
          <ToldLine text={told} lines={lines} onOpen={() => asking.set({ reading: true })} />
        ) : (
          folded > 0 && <EarlierLine entries={older} />
        )}
        {mine.slice(0, split).map(item)}
        {children}
        {mine.slice(split).map((e, i) => item(e, i + split))}
        {under && <Since />}
        {docked && reading && <BackOnEscape />}
      </motion.div>
    </div>
  );
}

/** Everything older than what stands over the question, in one line that opens the whole conversation. */
function EarlierLine({ entries }: { entries: ChatEntry[] }) {
  const text = useStudio((s) =>
    inWords(entries, (id) => {
      const batch = s.batches.find((b) => b.id === id);
      return batch ? cardsOf(batch).length : 0;
    }),
  );
  return (
    <button
      type="button"
      aria-expanded={false}
      onClick={() => asking.set({ reading: true })}
      className="-mx-2 flex h-8 shrink-0 items-center gap-2 rounded-[10px] px-2 text-left hover:bg-hover"
    >
      <span className="t-mark shrink-0 text-ink-soft">Earlier</span>
      <span className="t-small min-w-0 flex-1 truncate text-ink-faint">{text}</span>
      <ChevronDown aria-hidden="true" className="h-4 w-4 text-ink-faint" />
    </button>
  );
}
function BackOnEscape() {
  useEffect(() => {
    const back = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) asking.back();
    };
    document.addEventListener("keydown", back);
    return () => document.removeEventListener("keydown", back);
  }, []);
  return null;
}

/** What an earlier step came to, in a few words. */
function outcome(s: ProjectState, step: Step): string {
  switch (step) {
    case "questions": {
      const n = Object.keys(s.answers).length;
      const size = s.size ? `${SIZES[s.size].label} app` : "";
      return [size, n > 0 ? count(n, "answer") : ""].filter(Boolean).join(", ");
    }
    case "brief":
      return s.approvals.brief ? `Version ${s.approvals.brief.version} approved` : "Not approved yet";
    case "research":
      return s.research?.result
        ? `${count(s.research.counts.facts, "fact")} from ${count(s.research.counts.pages, "page")}`
        : "Not finished";
    case "plan":
      return s.approvals.plan ? `Version ${s.approvals.plan.version} approved` : "Not approved yet";
    case "build":
      return "";
  }
}

function EarlierStep({ step, entries }: { step: Step; entries: ChatEntry[] }) {
  // an answer that is being changed is in this step: it opens by itself
  const editing = useAsking((s) => s.editing !== null) && step === "questions";
  const [open, setOpen] = useState(editing);
  const text = useStudio((s) => outcome(s, step));
  return (
    <section>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-9 w-full items-center gap-2 rounded-[10px] px-2 text-left hover:bg-hover"
      >
        <span className="t-mark w-20 text-ink-soft">{STEP_LABEL[step]}</span>
        <span className="t-small min-w-0 flex-1 truncate text-ink-faint">{text}</span>
        <ChevronDown
          aria-hidden="true"
          className={cn("h-4 w-4 text-ink-faint transition-transform duration-200", open && "rotate-180")}
        />
      </button>
      <Fold open={open}>
        <div className="flex flex-col gap-3 px-2 pt-2 pb-4">
          {open && entries.map((e) => <Entry key={e.id} entry={e} old />)}
        </div>
      </Fold>
    </section>
  );
}

const NOTICE = {
  info: { icon: Info, look: "bg-sunk text-ink-soft" },
  warn: { icon: TriangleAlert, look: "bg-warn-tint text-warn-ink" },
  error: { icon: CircleAlert, look: "bg-bad-tint text-bad-ink" },
} as const;

/** One thing said. `old`: of a step that is over. `fresh`: it was said while the page was open. */
function Entry({ entry: e, old, fresh = false }: { entry: ChatEntry; old?: boolean; fresh?: boolean }) {
  const { readOnly } = usePage();
  const send = useSend();
  switch (e.kind) {
    case "idea": {
      const idea = <Bubble>{e.text}</Bubble>;
      // the words typed on the homepage rise into this place (app.css, idea-rise)
      return old ? (
        idea
      ) : (
        <ViewTransition name="idea" share="idea-rise" default="none">
          {idea}
        </ViewTransition>
      );
    }
    case "text":
      return e.from === "you" ? (
        <Bubble about={e.about}>{e.text}</Bubble>
      ) : (
        <Written text={e.text} fresh={fresh} />
      );
    case "size":
      return <SizeLine size={e.size} />;
    case "answers":
      return <AnswerLines batchId={e.batchId} />;
    case "changed_answer":
      return <ChangedAnswer cardId={e.cardId} text={e.text} />;
    case "understood":
      return <Understood />;
    case "handover":
      return <HandoverCard handover={e.handover} />;
    case "approved":
      return old ? (
        <p className="t-small text-ink-soft">
          You approved {GATE_NAME[e.approval.gate]}, version {e.approval.version}, {whenText(e.approval.at)}
        </p>
      ) : (
        <Stamp approval={e.approval} className="ml-2 self-start" />
      );
    case "notice": {
      const { icon: Icon, look } = NOTICE[e.tone];
      return (
        <div className={cn("t-small flex items-start gap-2.5 rounded-[14px] px-3.5 py-3", look)}>
          <Icon className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p>{e.text}</p>
            {e.command && e.label && !readOnly && (
              <Button size="sm" className="mt-2" onClick={() => e.command && void send(e.command)}>
                {e.label}
              </Button>
            )}
          </div>
        </div>
      );
    }
  }
}

/** For someone who comes back: what happened meanwhile, until they close it. */
function Since() {
  const session = useSession();
  // as it was when the page was opened; the person's place is saved again when they leave
  const [seen] = useState(() => useProjects.getState().projects[session.id]?.seen);
  const [open, setOpen] = useState(true);
  const [now] = useState(() => Date.now());
  const lines = useMemo(() => {
    if (!seen || seen.seq === 0 || now - seen.at < 60_000) return [];
    return session.notable
      .filter((e) => e.seq > seen.seq && e.at <= now)
      .map((e) => ({ seq: e.seq, at: e.at, text: sinceLine(e) ?? "" }));
  }, [seen, session, now]);
  if (!seen || !open || lines.length === 0) return null;
  return (
    <section
      aria-label="Since you left"
      data-note=""
      className="rounded-[16px] bg-tone-tint px-4 pt-3 pb-3.5"
    >
      <div className="flex items-center gap-2">
        <h2 className="t-label flex-1 text-tone-ink">Since you left, {awayText(now - seen.at)} ago</h2>
        <IconButton label="Close" size={28} tip={false} onClick={() => setOpen(false)}>
          <X className="h-4 w-4" />
        </IconButton>
      </div>
      <ul className="t-body mt-1 space-y-1">
        {lines.map((l) => (
          <li key={l.seq} className="flex gap-3">
            <span className="tabular shrink-0 text-ink-faint">{whenText(l.at, now)}</span>
            {l.text}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Keeps the newest words in view while the person is at the end, and leaves them alone when they have
 * scrolled up to read. A new step starts at its top.
 */
export function useFollowEnd(scroller: RefObject<HTMLElement | null>, step: Step) {
  const length = useStudio((s) => s.chat.length);
  const editing = useAsking((s) => s.editing !== null);
  const atEnd = useRef(step === "questions");
  const shown = useRef(step);
  // an answer that is being changed stays in view; after that the newest words are at the end again
  useLayoutEffect(() => {
    if (!editing) return;
    atEnd.current = false;
    return () => {
      atEnd.current = true;
    };
  }, [editing]);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (shown.current !== step) {
      shown.current = step;
      el.scrollTop = 0;
      atEnd.current = false;
      return;
    }
    if (length > 0 && atEnd.current) el.scrollTop = el.scrollHeight;
  }, [length, step, scroller]);
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let top = el.scrollTop;
    const read = () => {
      // only going up is leaving the end: while things grow we may be far from it for a moment
      if (el.scrollHeight - el.scrollTop - el.clientHeight < 80) atEnd.current = true;
      else if (el.scrollTop < top) atEnd.current = false;
      top = el.scrollTop;
    };
    // when the question below grows, the end stays in view
    const watch = new ResizeObserver(() => {
      if (atEnd.current) el.scrollTop = el.scrollHeight;
    });
    el.addEventListener("scroll", read, { passive: true });
    watch.observe(el);
    return () => {
      el.removeEventListener("scroll", read);
      watch.disconnect();
    };
  }, [scroller]);
}
