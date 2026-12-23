import { HardDrive, X } from "lucide-react";
import { useEffect } from "react";
import { useLocation } from "react-router";
import { Button, IconButton } from "~/components/ui/Button";
import { saveText } from "~/lib/download";
import { dropAside, keptText, useKeeping } from "~/lib/keep";
import { PROJECTS_KEY } from "~/session/projects";
import { CheckAgain, SAVING } from "./Strip";

/**
 * The browser does not save, or something saved could not be read: said once, at the foot of the list and
 * the settings. A project's own page says the first in its own place (Strip).
 */
export function SavingNote() {
  const { state, aside } = useKeeping();
  const inProject = useLocation().pathname.startsWith("/app/p/");
  useAskBeforeLeaving(state !== "ok");
  if (state !== "ok" && !inProject)
    return (
      <Note
        title={SAVING[state].title}
        text={
          state === "full"
            ? "There is no room left in this browser. Delete a project you no longer need, and everything is saved again."
            : "What you do here is gone when you close or reload the page. Allow this site to store data, then check again."
        }
        action={state === "blocked" && <CheckAgain />}
      />
    );
  if (aside === `${PROJECTS_KEY}-aside` && !inProject)
    return (
      <Note
        title="Some saved projects could not be read"
        text="They were damaged in this browser. We put a copy of them aside; you can keep it as a file."
        action={
          <Button
            size="sm"
            onClick={() => {
              saveText("mobigen-projects.json", keptText(aside) ?? "", "application/json");
              dropAside();
            }}
          >
            Save the copy
          </Button>
        }
        onClose={() => useKeeping.setState({ aside: null })}
      />
    );
  return null;
}

function Note({
  title,
  text,
  action,
  onClose,
}: {
  title: string;
  text: string;
  action?: React.ReactNode;
  onClose?: () => void;
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center p-3 sm:p-5">
      <section
        role="status"
        className="paper sheet pointer-events-auto flex w-full max-w-[560px] items-start gap-3 px-5 py-4"
      >
        <HardDrive className="mt-px h-5 w-5 shrink-0 text-warn-ink" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="t-label">{title}</p>
          <p className="t-small mt-0.5 text-pretty text-ink-soft">{text}</p>
          {action && <div className="mt-2.5 flex gap-2">{action}</div>}
        </div>
        {onClose && (
          <IconButton label="Close" size={28} tip={false} onClick={onClose}>
            <X className="h-4 w-4" />
          </IconButton>
        )}
      </section>
    </div>
  );
}

/** The browser asks before a page is closed whose changes are nowhere else. */
function useAskBeforeLeaving(unsaved: boolean) {
  useEffect(() => {
    if (!unsaved) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [unsaved]);
}
