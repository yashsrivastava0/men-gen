import { ChevronDown, CircleAlert, Info, TriangleAlert, X } from "lucide-react";
import {
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  ViewTransition,
} from "react";
import { AnswerLines, ChangedAnswer, SizeLine, Understood } from "~/components/questions/entries";
import { Button, IconButton } from "~/components/ui/Button";
import { Fold, Stamp, whenText } from "~/components/ui/bits";
import { cn } from "~/lib/cn";
import { useProjects } from "~/session/projects";
import { stepIndex } from "~/session/reducer";
import { useSend, useSession, useStudio } from "~/session/session";
import { awayText, sinceLine } from "~/session/since";
import type { ChatEntry, ProjectState, Step } from "~/session/types";
import { STEPS } from "~/session/types";
import { count, GATE_NAME, SIZES, STEP_LABEL } from "~/session/wording";
import { usePage } from "./desk";
import { HandoverCard } from "./parts";

/**
 * The left column's running text. Earlier steps are one line each and open where they stand; this step is
 * there in full, with what it needs from the person (`children`) right after its opening words.
 */
export function Conversation({ step, children }: { step: Step; children?: ReactNode }) {
  const chat = useStudio((s) => s.chat);
  const mine = useMemo(() => chat.filter((e) => e.step === step), [chat, step]);
  const earlier = STEPS.slice(0, stepIndex(step)).filter((s) => chat.some((e) => e.step === s));
  // the opening words: the hand-over that began the step
  const split = mine.findIndex((e) => e.kind === "handover") + 1;
  // the plan is there: what was said about waiting for it is over, and its place is needed
  const waited = useStudio((s) => step === "plan" && Boolean(s.plan?.doc));
  return (
    <div className="flex flex-col gap-4 px-5 pt-5 pb-6">
      <Since />
      {earlier.length > 0 && (
        <div className="-mx-2 border-b border-line pb-2">
          {earlier.map((s) => (
            <EarlierStep key={s} step={s} entries={chat.filter((e) => e.step === s)} />
          ))}
        </div>
      )}
      {!waited && mine.slice(0, split).map((e) => <Entry key={e.id} entry={e} />)}
      {children}
      {mine.slice(split).map((e) => (
        <Entry key={e.id} entry={e} />
      ))}
    </div>
  );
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
  const [open, setOpen] = useState(false);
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

function Entry({ entry: e, old }: { entry: ChatEntry; old?: boolean }) {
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
        <p className="t-body max-w-[96%] text-ink">{e.text}</p>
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

/** The person's own words. */
function Bubble({ about, children }: { about?: string; children: ReactNode }) {
  return (
    <div className="flex max-w-[90%] flex-col items-end self-end">
      {about && <p className="t-small mb-1 line-clamp-2 px-1 text-right text-ink-faint">“{about}”</p>}
      <p className="t-body rounded-[18px] rounded-br-[6px] bg-tone-wash px-3.5 py-2.5 break-words whitespace-pre-wrap text-ink">
        {children}
      </p>
    </div>
  );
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
    <section aria-label="Since you left" className="rounded-[16px] bg-tone-tint px-4 pt-3 pb-3.5">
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
  const atEnd = useRef(step === "questions");
  const shown = useRef(step);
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
    const read = () => {
      atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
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
