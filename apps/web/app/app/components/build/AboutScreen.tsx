import { MessageCircle } from "lucide-react";
import { useDesk } from "~/components/studio/desk";
import { Button } from "~/components/ui/Button";
import { Scroll } from "~/components/ui/Scroll";
import { cn } from "~/lib/cn";
import type { BuiltScreen } from "./screens";

/** Next to the finished screen: what the plan asked for, so the two can be compared. */
export function AboutScreen({
  screen,
  readOnly,
  className,
}: {
  screen: BuiltScreen;
  readOnly: boolean;
  className?: string;
}) {
  const ask = useDesk((s) => s.ask);
  const { plan } = screen;
  return (
    <aside
      aria-label={`The plan for ${screen.name}`}
      className={cn("paper sheet flex flex-col overflow-hidden", className)}
    >
      <Scroll label="What the plan asked for" className="min-h-0 flex-1">
        <div className="px-5 pt-5 pb-4">
          <h2 className="t-head">{screen.name}</h2>
          {plan?.purpose && <p className="t-body mt-1 text-ink-soft">{plan.purpose}</p>}
          {plan?.parts && plan.parts.length > 0 && (
            <>
              <h3 className="t-mark mt-5 text-ink-faint">From your plan</h3>
              <ul className="mt-1.5">
                {plan.parts.map((p) => (
                  <li key={p.name} className="border-t border-line py-2 first:border-t-0">
                    <p className="t-label">{p.name}</p>
                    <p className="t-small text-ink-soft">{p.text}</p>
                  </li>
                ))}
              </ul>
            </>
          )}
          {plan?.states && plan.states.length > 0 && (
            <>
              <h3 className="t-mark mt-4 text-ink-faint">In other situations</h3>
              <ul className="mt-1.5">
                {plan.states.map((s) => (
                  <li key={s.name} className="border-t border-line py-2 first:border-t-0">
                    <p className="t-label">{s.name}</p>
                    <p className="t-small text-ink-soft">{s.text}</p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </Scroll>
      {!readOnly && (
        <div className="border-t border-line px-3 py-2.5">
          <Button look="quiet" size="sm" onClick={() => ask(`The screen "${screen.name}"`)}>
            <MessageCircle className="h-4 w-4" /> Change something here
          </Button>
        </div>
      )}
    </aside>
  );
}

/** The same in a few words, for a stage that is as wide as the phone. */
export function AboutScreenShort({ screen, readOnly }: { screen: BuiltScreen; readOnly: boolean }) {
  const ask = useDesk((s) => s.ask);
  const { plan } = screen;
  const parts = plan?.parts?.map((p) => p.name).join(", ");
  if (!plan?.purpose && !parts) return null;
  return (
    <aside aria-label={`The plan for ${screen.name}`} className="paper sheet w-full px-5 pt-4 pb-3">
      {plan?.purpose && <p className="t-label text-pretty">{plan.purpose}</p>}
      {parts && <p className="t-small mt-1 text-pretty text-ink-soft">From your plan: {parts}</p>}
      {!readOnly && (
        <Button
          look="quiet"
          size="sm"
          className="mt-1 -ml-3"
          onClick={() => ask(`The screen "${screen.name}"`)}
        >
          <MessageCircle className="h-4 w-4" /> Change something here
        </Button>
      )}
    </aside>
  );
}
