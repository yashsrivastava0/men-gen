import { ArrowUp, CircleAlert, FileText, Globe, Paperclip, Plus, Quote, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Busy, IconButton } from "~/components/ui/Button";
import { MENU_ITEM, Pop } from "~/components/ui/Tip";
import { cn } from "~/lib/cn";
import { useGrow } from "~/lib/grow";
import { isPicture, PICTURES_LATER } from "~/lib/pictures";
import { useTyped } from "~/lib/typed";
import { useProjects } from "~/session/projects";
import { useCanSay, useSend, useSession, useStudio } from "~/session/session";
import type { ProjectSource, Step } from "~/session/types";
import { useDesk } from "./desk";
import { LinkForm, linkName } from "./LinkForm";

const HINT: Record<Step, string> = {
  questions: "Ask me anything, or add something",
  brief: "Ask for a change, or say what is missing",
  research: "Ask about a finding",
  plan: "Ask for a change to the plan",
  build: "Ask for a change",
};

/** The text box under the conversation: always there, always the same place, on every step. */
export function ChatBox({ step, className }: { step: Step; className?: string }) {
  if (useCanSay()) return <Box step={step} className={className} />;
  return (
    <p
      className={cn("t-small px-5 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] text-ink-faint", className)}
    >
      Your Brief is approved. The steps after it take no messages yet.
    </p>
  );
}

function Box({ step, className }: { step: Step; className?: string }) {
  const session = useSession();
  const send = useSend();
  const say = useProjects((s) => s.projects[session.id]?.say ?? "");
  const setSay = (text: string) => useProjects.getState().update(session.id, { say: text });
  const sources = useStudio((s) => s.sources);
  const about = useDesk((s) => s.about);
  const asked = useDesk((s) => s.asked);
  const setAbout = useDesk((s) => s.setAbout);
  const [problem, setProblem] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<string | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const sending = useRef(false);
  const id = useId();
  const [typed, put] = useTyped(box, say, setSay);
  useGrow(box, say, 148);

  useEffect(() => {
    if (asked > 0) box.current?.focus();
  }, [asked]);

  // "We have it" stays long enough to be read, not longer
  useEffect(() => {
    if (!added) return;
    const timer = window.setTimeout(() => setAdded(null), 6000);
    return () => window.clearTimeout(timer);
  }, [added]);

  /** What is in the box now: while a page is still opening, the last drawing may be behind the typing. */
  const typedNow = () => useProjects.getState().projects[session.id]?.say ?? "";
  const submit = async () => {
    const text = typedNow();
    if (!text.trim() || sending.current) return;
    setProblem(null);
    sending.current = true;
    const result = await send({ type: "say", text: text.trim(), ...(about ? { about } : {}) }).finally(() => {
      sending.current = false;
    });
    if (!result.ok) return setProblem(result.text);
    // what was typed while the message was on its way stays for the next one
    const now = typedNow();
    put(now.startsWith(text) ? now.slice(text.length).trimStart() : now);
    setAbout(null);
  };
  const give = async (name: string, how: () => Promise<{ ok: true } | { ok: false; text: string }>) => {
    setAdding(false);
    setProblem(null);
    const result = await how();
    if (result.ok) setAdded(name);
    else setProblem(result.text);
  };

  return (
    <div className={cn("px-4 pt-3 pb-[max(14px,env(safe-area-inset-bottom))]", className)}>
      {about && (
        <p className="t-small mb-2 flex items-center gap-2 rounded-[12px] bg-tone-tint py-1 pr-1 pl-3 text-tone-ink">
          <Quote className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate" title={about}>
            About “{about}”
          </span>
          <IconButton label="Not about this" size={28} tip={false} onClick={() => setAbout(null)}>
            <X className="h-4 w-4" />
          </IconButton>
        </p>
      )}
      <form
        className="field-box flex items-end gap-1 rounded-[22px] p-1"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Pop
          title="Add to this project"
          side="top"
          open={adding}
          onOpenChange={setAdding}
          className="w-[320px] p-3.5"
          trigger={
            <IconButton label="Add a file or a link" tip={false}>
              <Plus
                className={cn("h-5 w-5 transition-transform duration-200 ease-glide", adding && "rotate-45")}
              />
            </IconButton>
          }
        >
          {session.attach && (
            <>
              <button
                type="button"
                className={cn(MENU_ITEM, "-mx-1 mb-1 w-[calc(100%+8px)] hover:bg-hover")}
                onClick={() => file.current?.click()}
              >
                <Paperclip className="h-4 w-4 text-ink-soft" aria-hidden="true" /> Add a file
              </button>
              <input
                ref={file}
                type="file"
                hidden
                onChange={(e) => {
                  const picked = e.target.files?.[0];
                  e.target.value = "";
                  if (picked && isPicture(picked)) {
                    setAdding(false);
                    setProblem(PICTURES_LATER);
                  } else if (picked)
                    void give(picked.name, () => session.attach?.(picked) ?? Promise.resolve({ ok: true }));
                }}
              />
            </>
          )}
          <LinkForm onAdd={(url) => void give(linkName(url), () => send({ type: "add_link", url }))} />
          {sources.length > 0 && (
            <ul aria-label="Added so far" className="mt-3 border-t border-line pt-2">
              {sources.map((s) => (
                <Added key={s.id} source={s} />
              ))}
            </ul>
          )}
        </Pop>
        <label htmlFor={id} className="sr-only">
          {HINT[step]}
        </label>
        <textarea
          id={id}
          ref={box}
          rows={1}
          {...typed}
          placeholder={HINT[step]}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            void submit();
          }}
          className="t-body scrollbar-soft min-h-9 min-w-0 flex-1 resize-none bg-transparent px-1 py-[7px] outline-none placeholder:text-ink-faint placeholder-shown:overflow-hidden placeholder-shown:whitespace-nowrap placeholder-shown:[mask-image:linear-gradient(90deg,#000_calc(100%-28px),transparent)]"
        />
        <IconButton
          label="Send"
          type="submit"
          tip={false}
          disabled={!say.trim()}
          className="bg-tone text-on-tone hover:bg-tone hover:text-on-tone hover:brightness-110 disabled:bg-sunk disabled:text-ink-faint"
        >
          <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.4} />
        </IconButton>
      </form>
      {problem ? (
        <p role="alert" className="t-small mt-2 px-1 text-bad-ink">
          {problem}
        </p>
      ) : (
        added && (
          <p role="status" className="t-small mt-2 truncate px-1 text-ink-soft">
            We have <span className="font-[620] text-ink">{added}</span> now. It is under the plus.
          </p>
        )
      )}
    </div>
  );
}

const STATE: Record<ProjectSource["state"], string> = {
  reading: "Reading it",
  read: "Added",
  failed: "Could not be read",
};

/** A file or a link the person gave us, and how far we are with it. */
function Added({ source: s }: { source: ProjectSource }) {
  const Icon = s.kind === "file" ? FileText : Globe;
  return (
    <li className="t-small flex min-h-7 items-center gap-2 text-ink-soft">
      {s.state === "reading" ? (
        <Busy className="text-[14px]" />
      ) : s.state === "failed" ? (
        <CircleAlert className="h-3.5 w-3.5 shrink-0 text-bad-ink" aria-hidden="true" />
      ) : (
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span className="min-w-0 flex-1 truncate text-ink">
        {s.kind === "link" ? linkName(s.name) : s.name}
      </span>
      <span className={s.state === "failed" ? "text-bad-ink" : "text-ink-faint"}>{STATE[s.state]}</span>
    </li>
  );
}
