import { Bell, BellRing } from "lucide-react";
import { useEffect } from "react";
import { useNavigate } from "react-router";
import { Button } from "~/components/ui/Button";
import { cn } from "~/lib/cn";
import { followPermission, startTelling, stopTelling, type TellState, tell, useTelling } from "~/lib/notify";
import { useProjects } from "~/session/projects";
import type { Turn } from "~/session/reducer";
import { newsOf, nextNews } from "./turns";

/** What the person reads about it, in every state. Said the same way here and in the settings. */
export const TELL_TEXT: Record<TellState, string> = {
  off: "Your browser shows a short message, without a sound.",
  asking: "Your browser is asking you now, near the address.",
  left: "The browser got no answer, so nothing is switched on. You can ask again.",
  on: "Your browser shows a short message, without a sound. Keep this tab open.",
  blocked:
    "Your browser blocks messages from Mobigen. You can allow them in its settings for this site. Until then a dot in the tab's title says that it is your turn.",
  unsupported:
    "This browser does not show messages from a page. A dot in the tab's title says that it is your turn.",
};

/**
 * "Tell me when it's done", for a long wait. One quiet button; what it did stands beside it. Where a browser
 * cannot do it, nothing is offered.
 */
export function TellMe({ className }: { className?: string }) {
  const state = useTelling();
  if (state === "unsupported") return null;
  const on = state === "on";
  const settled = on || state === "blocked";
  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-1", className)}>
      {settled ? (
        <>
          {on && <BellRing className="h-4 w-4 shrink-0 text-tone-ink" aria-hidden="true" />}
          <p role="status" className="t-small min-w-0 flex-1 basis-56 text-pretty text-ink-soft">
            {TELL_TEXT[state]}
          </p>
          <Button size="sm" look="quiet" onClick={stopTelling}>
            {on ? "Do not tell me" : "Close"}
          </Button>
        </>
      ) : (
        <>
          <Button size="sm" onClick={() => void startTelling()} disabled={state === "asking"}>
            <Bell className="h-4 w-4" aria-hidden="true" /> Tell me when it’s done
          </Button>
          <p role="status" className="t-small min-w-0 flex-1 basis-56 text-pretty text-ink-soft">
            {state === "off" ? "" : TELL_TEXT[state]}
          </p>
        </>
      )}
    </div>
  );
}

/**
 * Watches the saved projects and tells the person when one passes from us to them: an open one as its events come
 * in, a closed one at the time it goes on by itself. Stands once in the signed-in area and shows nothing.
 */
export function TellTurns() {
  const navigate = useNavigate();
  useEffect(() => {
    let turns: ReadonlyMap<string, Turn> = new Map();
    let timer: number | undefined;
    const look = () => {
      const { projects } = useProjects.getState();
      const now = Date.now();
      const next = newsOf(projects, turns, now);
      turns = next.turns;
      for (const n of next.news)
        tell({ about: n.id, title: n.name, text: n.line, onOpen: () => void navigate(n.href) });
      window.clearTimeout(timer);
      const at = nextNews(projects, now);
      // a browser counts at most about 24 days
      if (at !== null) timer = window.setTimeout(look, Math.min(at - now + 50, 2 ** 31 - 1));
    };
    look();
    const stops = [useProjects.subscribe(look), followPermission()];
    return () => {
      window.clearTimeout(timer);
      for (const stop of stops) stop();
    };
  }, [navigate]);
  return null;
}
