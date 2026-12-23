import { X } from "lucide-react";
import { type FormEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Button, IconButton } from "~/components/ui/Button";
import { cn } from "~/lib/cn";
import { startProject, warmProject } from "~/session/projects";

/**
 * Where a new app begins, on the page itself. It is the page when there is nothing yet; later "New app" opens it
 * above the list, and `onClose` puts it away.
 */
export function StartSheet({ onClose, className }: { onClose?: () => void; className?: string }) {
  const navigate = useNavigate();
  const field = useRef<HTMLTextAreaElement>(null);
  const [idea, setIdea] = useState("");
  const id = useId();
  const Title = onClose ? "h2" : "h1";

  const opened = Boolean(onClose);
  useEffect(() => {
    if (opened) field.current?.focus();
  }, [opened]);
  // what the project needs is fetched while the idea is typed
  useEffect(() => {
    if (!idea.trim()) return;
    const timer = window.setTimeout(() => warmProject(idea), 500);
    return () => window.clearTimeout(timer);
  }, [idea]);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (idea.trim()) navigate(`/app/p/${startProject(idea)}/questions`);
    else field.current?.focus();
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    } else if (e.key === "Escape") onClose?.();
  };
  return (
    <section aria-labelledby={id} className={cn("paper sheet px-4 py-6 sm:px-8 sm:py-8", className)}>
      <div className="flex items-start gap-3">
        <Title id={id} className="t-page flex-1">
          What should your app do?
        </Title>
        {onClose && (
          <IconButton label="Close" tip={false} onClick={onClose} className="-mt-1 -mr-3">
            <X className="h-5 w-5" />
          </IconButton>
        )}
      </div>
      <p className="t-body mt-2 max-w-[62ch] text-pretty text-ink-soft">
        Describe it as you would to a friend. We ask a few questions, write a Brief and a plan, and build only
        after you approve them.
      </p>
      <form
        onSubmit={submit}
        className="mt-5 rounded-[18px] bg-sunk p-2.5 focus-within:shadow-[inset_0_0_0_2px_var(--paper-focus)]"
      >
        <textarea
          ref={field}
          value={idea}
          onChange={(e) => setIdea(e.target.value)}
          onKeyDown={onKeyDown}
          rows={2}
          aria-label="Describe your new app"
          placeholder="Let patients book appointments at our clinic and get reminders"
          className="t-lead block field-sizing-content max-h-56 min-h-[60px] w-full resize-none bg-transparent px-2.5 pt-1.5 font-[480] text-ink outline-none placeholder:text-ink-faint"
        />
        <div className="flex justify-end">
          <Button type="submit" look="go">
            Build my app
          </Button>
        </div>
      </form>
    </section>
  );
}
