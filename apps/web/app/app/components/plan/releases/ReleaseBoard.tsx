import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { LayoutGroup, motion } from "motion/react";
import { type ReactNode, type RefObject, useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePage } from "~/components/studio/desk";
import { Button } from "~/components/ui/Button";
import { Scroll } from "~/components/ui/Scroll";
import { cn } from "~/lib/cn";
import { useStill } from "~/lib/media";
import { SPRING } from "~/lib/motion";
import { useSend } from "~/session/session";
import { count, spanText, USUAL } from "~/session/wording";
import type { PlanIndex } from "../planIndex";
import { type Feature, featuresOf, type Releases, waitingScreens } from "./split";

/**
 * Before a large app is planned in full: what belongs in its first version, and what waits. Two fields,
 * like the ones on the map; a feature changes sides by hand or with its button. We say what we would let
 * wait and why. Nothing is decided until the one button is pressed.
 */
export function ReleaseBoard({ releases, index }: { releases: Releases; index: PlanIndex }) {
  const { narrow } = usePage();
  const send = useSend();
  const screens = useMemo(() => index.screens.map((s) => s.screen), [index]);
  const features = useMemo(() => featuresOf(releases, index), [releases, index]);
  const suggested = useMemo(() => new Set(releases.later.map((f) => f.id)), [releases]);
  const [later, setLater] = useState<ReadonlySet<string>>(suggested);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const laterField = useRef<HTMLElement>(null);
  const firstField = useRef<HTMLElement>(null);
  const moved = useRef<string | null>(null);

  const move = (f: Feature, waits: boolean) => {
    const next = new Set(later);
    if (waits) next.add(f.id);
    else next.delete(f.id);
    moved.current = f.id;
    setLater(next);
    setSaid(waits ? `${f.name} waits for later.` : `${f.name} is in the first version.`);
  };
  // the button that was pressed is in the other field now; the focus goes along
  useLayoutEffect(() => {
    if (!moved.current || !later) return;
    document.getElementById(`move-${moved.current}`)?.focus({ preventScroll: true });
    moved.current = null;
  }, [later]);

  const plan = async () => {
    setBusy(true);
    setProblem(null);
    const result = await send({ type: "choose_releases", later: [...later] });
    if (!result.ok) setProblem(result.text);
    setBusy(false);
  };

  const now = features.filter((f) => !later.has(f.id));
  const waiting = features.filter((f) => later.has(f.id));
  const waitingOn = waitingScreens(screens, later);
  const changed = later.size !== suggested.size || [...later].some((id) => !suggested.has(id));
  const card = (f: Feature) => (
    <Card
      key={f.id}
      feature={f}
      waits={later.has(f.id)}
      other={later.has(f.id) ? firstField : laterField}
      canDrag={!narrow}
      onMove={(waits) => move(f, waits)}
    />
  );

  return (
    <div className="paper sheet flex h-full flex-col overflow-clip @container/sheet">
      <header className="px-6 pt-4.5 pb-4 @max-[560px]/sheet:px-4">
        <h1 className="t-page">First version, or later?</h1>
        <p className="t-body mt-1 max-w-[74ch] text-ink-soft">
          A smaller first version is planned and built sooner. What waits is kept in the plan and can come
          next. This is how we would split it; move what you see differently.
        </p>
      </header>
      <LayoutGroup>
        <Scroll label="Features" className="min-h-0 flex-1 px-6 pb-5 @max-[560px]/sheet:px-4">
          <div className="grid min-h-full gap-3 @min-[720px]/sheet:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <Field
              ref={firstField}
              title="First version"
              about={`${count(now.length, "feature")}, ${count(screens.length - waitingOn, "screen")}`}
              empty="Put at least one feature here."
              wide
            >
              {now.map(card)}
            </Field>
            <Field
              ref={laterField}
              title="Later"
              about={
                waiting.length > 0
                  ? `${count(waiting.length, "feature")}, ${count(waitingOn, "screen")}`
                  : "Nothing waits"
              }
              empty="Everything is planned now. Bring a feature here if it can wait."
              waits
            >
              {waiting.map(card)}
            </Field>
          </div>
        </Scroll>
      </LayoutGroup>
      <footer className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line px-6 py-3.5 @max-[560px]/sheet:px-4">
        <p className="t-small min-w-[24ch] flex-1 text-ink-faint">
          {problem ? (
            <span role="alert" className="text-warn-ink">
              {problem}
            </span>
          ) : (
            `Planning usually takes ${spanText(USUAL.planning)}. To move a feature after that, the plan starts again and costs again.`
          )}
        </p>
        <div className="flex flex-wrap items-center gap-2 @max-[560px]/sheet:w-full">
          {changed && (
            <Button look="quiet" onClick={() => setLater(suggested)}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> As suggested
            </Button>
          )}
          <Button
            look="go"
            size="lg"
            busy={busy}
            disabled={now.length === 0}
            onClick={() => void plan()}
            className="@max-[560px]/sheet:w-full"
          >
            Plan the first version
          </Button>
        </div>
      </footer>
      <p role="status" className="sr-only">
        {said}
      </p>
    </div>
  );
}

/** One side of the decision, drawn like a field of the map: solid for now, dashed for later. */
function Field({
  ref,
  title,
  about,
  empty,
  wide,
  waits,
  children,
}: {
  ref: RefObject<HTMLElement | null>;
  title: string;
  about: string;
  empty: string;
  /** Its features stand in two columns. */
  wide?: boolean;
  waits?: boolean;
  children: ReactNode[];
}) {
  return (
    <section
      ref={ref}
      aria-label={title}
      className={cn(
        "flex flex-col rounded-[18px] p-3 transition-shadow duration-200 data-[over]:shadow-[inset_0_0_0_2.5px_var(--tone-fill)]",
        waits ? "border-[1.5px] border-dashed border-tone-rim" : "bg-tone-tint",
      )}
    >
      <h2 className="flex flex-wrap items-baseline gap-x-2 px-1.5 pt-0.5 pb-2.5">
        <span className="t-lead">{title}</span>
        <span className="t-small tabular text-ink-soft">{about}</span>
      </h2>
      {children.length > 0 ? (
        <ul className={cn("grid content-start gap-2", wide && "@min-[900px]/sheet:grid-cols-2")}>
          {children}
        </ul>
      ) : (
        <p className="t-body m-auto max-w-[30ch] px-4 py-8 text-center text-ink-soft">{empty}</p>
      )}
    </section>
  );
}

const inside = (el: HTMLElement | null, x: number, y: number) => {
  const b = el?.getBoundingClientRect();
  return !!b && x > b.left && x < b.right && y > b.top && y < b.bottom;
};

function Card({
  feature: f,
  waits,
  other,
  canDrag,
  onMove,
}: {
  feature: Feature;
  waits: boolean;
  /** The field on the other side. */
  other: RefObject<HTMLElement | null>;
  canDrag: boolean;
  onMove: (waits: boolean) => void;
}) {
  const still = useStill();
  const [held, setHeld] = useState(false);
  // where the pointer is in the window; motion counts from the top of the page, which never scrolls here
  const over = (x: number, y: number) => inside(other.current, x, y);
  const Arrow = waits ? ArrowLeft : ArrowRight;
  return (
    <motion.li
      layoutId={still ? undefined : f.id}
      drag={canDrag}
      dragSnapToOrigin
      dragMomentum={false}
      transition={SPRING.settle}
      whileDrag={{ scale: 1.03, boxShadow: "0 18px 34px -14px rgb(4 30 52 / 0.45)" }}
      onDragStart={() => setHeld(true)}
      onDrag={(_, { point }) => other.current?.toggleAttribute("data-over", over(point.x, point.y))}
      onDragEnd={(_, { point }) => {
        setHeld(false);
        other.current?.removeAttribute("data-over");
        if (over(point.x, point.y)) onMove(!waits);
      }}
      className={cn(
        "row-card relative flex min-h-[52px] items-center gap-2 rounded-[14px] py-1.5 pr-1.5 pl-3.5",
        canDrag && (held ? "z-20 cursor-grabbing" : "cursor-grab"),
      )}
    >
      <div className="min-w-0 flex-1 select-none">
        <p className="t-label leading-[1.3]">{f.name}</p>
        {f.screens > 0 && (
          <p className="t-small tabular text-ink-faint">
            {[f.app, count(f.screens, "screen")].filter(Boolean).join(" · ")}
          </p>
        )}
        {f.why && <p className="t-small mt-0.5 text-ink-soft">{f.why}</p>}
      </div>
      <Button
        id={`move-${f.id}`}
        size="sm"
        look="quiet"
        onClick={() => onMove(!waits)}
        // pressing the button is not the start of a drag
        onPointerDownCapture={(e) => e.stopPropagation()}
        className="shrink-0 px-2.5"
        aria-label={waits ? `Move to the first version: ${f.name}` : `Move to later: ${f.name}`}
      >
        {waits && <Arrow className="h-4 w-4" aria-hidden="true" />}
        {waits ? "Now" : "Later"}
        {!waits && <Arrow className="h-4 w-4" aria-hidden="true" />}
      </Button>
    </motion.li>
  );
}
