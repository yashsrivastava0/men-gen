import { replace, useLoaderData, useParams } from "react-router";
import { Studio } from "~/components/studio/Studio";
import { gateTarget } from "~/session/reducer";
import { Session, SessionProvider } from "~/session/session";
import type { PlanPhase, StudioCommand, StudioEvent, StudioEventBody, Transport } from "~/session/types";
import { USUAL } from "~/session/wording";
import { freightOutline, freightPlan, freightReleases } from "./freightPlan";

const PLACES = ["ready", "writing", "releases"] as const;
type PlacePlan = (typeof PLACES)[number];

/**
 * /dev/plan/ready, /dev/plan/writing, /dev/plan/releases: the Plan step with a plan of 120 screens in five
 * apps, for looking at the map and for measuring it. "releases" first asks what waits for a later version.
 */
export async function clientLoader({ params }: { params: { at?: string; step?: string } }) {
  const at = PLACES.find((p) => p === params.at);
  if (!at) throw replace("/dev/plan/ready/plan");
  if (params.step !== "plan") throw replace(`/dev/plan/${at}/plan`);
  return { session: sessionFor(at) };
}

export function HydrateFallback() {
  return null;
}

export default function DevPlan() {
  const { session } = useLoaderData() as { session: Session };
  const params = useParams();
  return (
    <SessionProvider session={session}>
      <Studio key={session.id} step="plan" base={`/dev/plan/${params.at}`} />
    </SessionProvider>
  );
}

const open = new Map<PlacePlan, Session>();

/** The same session while the address changes (a view, a screen), so the page keeps its state. */
function sessionFor(at: PlacePlan): Session {
  const known = open.get(at);
  if (known) return known;
  const session = new Session(`dev-plan-${at}`, freightTransport(at), null);
  open.set(at, session);
  session.open();
  return session;
}

/** Tells the plan's events by itself: what was, then what follows, and answers the few commands it knows. */
function freightTransport(at: PlacePlan): Transport {
  const start = Date.now() - 60_000;
  let seq = 0;
  let tell: ((events: StudioEvent[]) => void) | null = null;
  const event = (when: number, body: StudioEventBody) => ({ seq: ++seq, at: when, ...body }) as StudioEvent;
  const now = (...bodies: StudioEventBody[]) => tell?.(bodies.map((b) => event(Date.now(), b)));
  const phase = (p: PlanPhase): StudioEventBody => ({ type: "plan.phase", phase: p });
  const outline = freightOutline();

  /** The screens arrive four at a time, as the real run writes them. */
  const write = (waiting: readonly string[]) => {
    const ids = outline.screens
      .filter((s) => s.release === "first" && !s.featureIds?.every((f) => waiting.includes(f)))
      .map((s) => s.id);
    now(phase("screens"));
    const step = () => {
      const batch = ids.splice(0, 4);
      if (batch.length > 0) {
        now({ type: "plan.screens", ids: batch });
        setTimeout(step, 500);
        return;
      }
      now(phase("checks"));
      setTimeout(
        () => now({ type: "work.finished", work: "planning" }, { type: "plan.ready", plan: freightPlan() }),
        1500,
      );
    };
    setTimeout(step, 900);
  };

  const answer = (command: StudioCommand) => {
    if (command.type === "choose_releases") {
      now({ type: "plan.releases.chosen", later: command.later });
      now({ type: "work.started", work: "planning", usual: USUAL.planning });
      write(command.later);
    } else if (command.type === "approve") {
      const target = gateTarget(state(), "plan");
      if (target) now({ type: "approved", approval: { gate: "plan", ...target, at: Date.now(), by: "you" } });
    } else if (command.type === "say") {
      now({
        type: "said",
        from: "you",
        text: command.text,
        ...(command.about ? { about: command.about } : {}),
      });
    }
  };
  const state = () => sessionFor(at).state;

  return {
    mode: "example",
    open(_after, sink) {
      tell = sink.event;
      sink.link("open");
      sink.event(
        (
          [
            { type: "project.started", idea: "An app for our freight company", title: "Freight" },
            { type: "size.chosen", size: "large", about: 25 },
            phase("reading"),
          ] satisfies StudioEventBody[]
        ).map((b) => event(start, b)),
      );
      if (at === "ready") sink.event([event(start, { type: "plan.ready", plan: freightPlan() })]);
      else {
        sink.event([event(start, phase("outline")), event(start, { type: "plan.outline", outline })]);
        if (at === "releases")
          sink.event([event(start, { type: "plan.releases.asked", ...freightReleases() })]);
        else {
          sink.event([event(start, { type: "work.started", work: "planning", usual: USUAL.planning })]);
          write([]);
        }
      }
      return () => {
        tell = null;
      };
    },
    async send(command) {
      answer(command);
      return { ok: true };
    },
  };
}
