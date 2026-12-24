import { ArrowRight, X } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { cardOf } from "~/demo/recordings";
import { canOpen } from "~/session/reducer";
import { type ProjectState, STEPS, type Step } from "~/session/types";
import { STEP_LABEL } from "~/session/wording";
import "./example-frame.css";

/**
 * Around an example's page: one line for somebody who came by a link. What this is, whose words these are,
 * and the way on: to the next step, and after the last one to an app of their own. It speaks for the site,
 * so it has the site's dark blue and not the paper of the project under it.
 */
export function ExampleFrame({
  slug,
  step,
  state,
  children,
}: {
  slug: string;
  step: Step;
  state: ProjectState;
  children: ReactNode;
}) {
  const card = cardOf(slug);
  const at = STEPS.indexOf(step);
  const next = STEPS.slice(at + 1).find((s) => canOpen(state, s));
  return (
    <div className="example-page">
      <aside aria-label="About this example" className="example-strip">
        <p className="min-w-0 truncate">
          <b>An example.</b>
          <span className="example-strip-more">
            {" "}
            Look through all its steps. Nothing on it can be changed.
          </span>
        </p>
        {card && (
          <>
            <button type="button" popoverTarget="example-origin" className="example-strip-link">
              Whose words are these?
            </button>
            <div id="example-origin" popover="auto" className="example-origin paper sheet">
              <div className="flex items-start justify-between gap-4">
                <h2 className="t-head">Where {card.title} comes from</h2>
                <button
                  type="button"
                  popoverTarget="example-origin"
                  popoverTargetAction="hide"
                  aria-label="Close"
                  className="-mt-1 -mr-1 grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-hover"
                >
                  <X className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>
              </div>
              <p className="t-body mt-2 text-pretty">{card.origin.note}</p>
              <p className="t-body mt-2 text-pretty text-ink-soft">
                It is a test of ours, not a customer's project. The names, amounts and prices on its screens
                are made up.
              </p>
            </div>
          </>
        )}
        {next ? (
          <Link to={`/examples/${slug}/${next}`} className="example-strip-next">
            <span className="example-strip-more">Next: </span>
            {STEP_LABEL[next]}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : (
          <Link to="/#idea" className="example-strip-next">
            <span className="example-strip-more">That was all of it. </span>Describe your app
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </aside>
      {children}
    </div>
  );
}
