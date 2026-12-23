import { ArrowUp, Link2, Paperclip, Plus, Quote, X } from "lucide-react";
import { type FormEvent, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Button, IconButton } from "~/components/ui/Button";
import { MENU_ITEM, Pop } from "~/components/ui/Tip";
import { cn } from "~/lib/cn";
import { useProjects } from "~/session/projects";
import { useSend, useSession } from "~/session/session";
import type { Step } from "~/session/types";
import { useDesk } from "./desk";

const HINT: Record<Step, string> = {
  questions: "Ask me anything, or add something",
  brief: "Ask for a change, or say what is missing",
  research: "Ask about a finding",
  plan: "Ask for a change to the plan",
  build: "Ask for a change",
};

/** The text box under the conversation: always there, always the same place, on every step. */
export function ChatBox({ step, className }: { step: Step; className?: string }) {
  const session = useSession();
  const send = useSend();
  const say = useProjects((s) => s.projects[session.id]?.say ?? "");
  const setSay = (text: string) => useProjects.getState().update(session.id, { say: text });
  const about = useDesk((s) => s.about);
  const asked = useDesk((s) => s.asked);
  const setAbout = useDesk((s) => s.setAbout);
  const [problem, setProblem] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const id = useId();

  useEffect(() => {
    if (asked > 0) box.current?.focus();
  }, [asked]);

  // as tall as the text, six lines at most
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || el.value !== say) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(148, el.scrollHeight)}px`;
  }, [say]);

  const submit = async () => {
    const text = say.trim();
    if (!text) return;
    setProblem(null);
    const result = await send({ type: "say", text, ...(about ? { about } : {}) });
    if (!result.ok) return setProblem(result.text);
    setSay("");
    setAbout(null);
  };

  return (
    <div className={cn("px-4 pt-3 pb-[max(14px,env(safe-area-inset-bottom))]", className)}>
      {about && (
        <p className="t-small mb-2 flex items-center gap-2 rounded-[10px] bg-tone-tint px-3 py-1.5 text-tone-ink">
          <Quote className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate">About “{about}”</span>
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
          className="w-[300px] p-3"
          trigger={
            <IconButton label="Add a file or a link" tip={false}>
              <Plus className="h-5 w-5" />
            </IconButton>
          }
        >
          {session.attach && (
            <>
              <button
                type="button"
                className={cn(MENU_ITEM, "mt-1 w-full hover:bg-hover")}
                onClick={() => file.current?.click()}
              >
                <Paperclip className="h-4 w-4" /> Add a file
              </button>
              <input
                ref={file}
                type="file"
                hidden
                onChange={async (e) => {
                  const picked = e.target.files?.[0];
                  e.target.value = "";
                  if (!picked) return;
                  setAdding(false);
                  const result = await session.attach?.(picked);
                  if (result && !result.ok) setProblem(result.text);
                }}
              />
            </>
          )}
          <LinkForm
            onAdd={async (url) => {
              setAdding(false);
              const result = await send({ type: "add_link", url });
              if (!result.ok) setProblem(result.text);
            }}
          />
        </Pop>
        <label htmlFor={id} className="sr-only">
          {HINT[step]}
        </label>
        <textarea
          id={id}
          ref={box}
          rows={1}
          value={say}
          placeholder={HINT[step]}
          onChange={(e) => setSay(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            void submit();
          }}
          className="t-body scrollbar-soft min-h-9 min-w-0 flex-1 resize-none bg-transparent px-1 py-[7px] outline-none placeholder:text-ink-faint"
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
      {problem && (
        <p role="alert" className="t-small mt-2 px-1 text-bad-ink">
          {problem}
        </p>
      )}
    </div>
  );
}

/** A web address for our agents to read. "studio.com" is fine; we add the https. */
function LinkForm({ onAdd }: { onAdd: (url: string) => void }) {
  const [text, setText] = useState("");
  const [wrong, setWrong] = useState(false);
  const id = useId();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const url = asUrl(text);
    if (!url) return setWrong(true);
    onAdd(url);
  };
  return (
    <form onSubmit={submit} className="mt-1">
      <label htmlFor={id} className="t-small text-ink-soft">
        A web page to read, such as your current site
      </label>
      <div className="mt-1.5 flex gap-2">
        <input
          id={id}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setWrong(false);
          }}
          inputMode="url"
          autoComplete="url"
          placeholder="yoursite.com"
          aria-invalid={wrong || undefined}
          className="field-box t-body h-9 min-w-0 flex-1 rounded-[10px] px-2.5 outline-none placeholder:text-ink-faint"
        />
        <Button type="submit" size="sm" look="tone" disabled={!text.trim()}>
          <Link2 className="h-4 w-4" /> Add
        </Button>
      </div>
      {wrong && <p className="t-small mt-1.5 text-bad-ink">That does not look like a web address.</p>}
    </form>
  );
}

function asUrl(text: string): string | null {
  const raw = text.trim();
  if (!raw || /\s/.test(raw)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return url.hostname.includes(".") ? url.href : null;
  } catch {
    return null;
  }
}
