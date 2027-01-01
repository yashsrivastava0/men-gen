import { Check, FileText, PenLine } from "lucide-react";
import { createContext, type ReactNode, type RefObject, useContext, useId, useState } from "react";
import { drawn } from "~/components/look/drawing";
import { MainScreen } from "~/components/look/MainScreen";
import { ThreeWay } from "~/components/questions/Features";
import { usePage } from "~/components/studio/desk";
import { Busy, Button } from "~/components/ui/Button";
import { Scroll } from "~/components/ui/Scroll";
import { cn } from "~/lib/cn";
import { useSend, useStudio } from "~/session/session";
import type {
  MainSketch,
  PackageChange,
  PackageCheck,
  PackageFeature,
  PackageLine,
  PackageLook,
  PackageLookChoice,
  PackageView,
  SizeId,
} from "~/session/types";
import { count, SIZES } from "~/session/wording";
import { LongDocument } from "./LongDocument";
import { countsNow, featureCount, LEFT_OUT, LOOK_PART, MARK_WORDS, STRENGTH } from "./words";

/*
 * The approval page of the complete package: what the app is, what to check, what is in and what is not, what
 * we assumed, what only the person can tell, the look and the size. One touch changes a line; the line says
 * that it is being worked on, and the page shows what Compass made of it.
 */

interface Changing {
  /** The lines being worked on. */
  busy: ReadonlySet<string>;
  /** Nothing can be changed: it is approved, or only looked at. */
  fixed: boolean;
  change: (key: string, change: PackageChange) => Promise<boolean>;
}
const Context = createContext<Changing>({ busy: new Set(), fixed: true, change: async () => false });

function useChanges(fixed: boolean) {
  const send = useSend();
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const [problem, setProblem] = useState<string | null>(null);
  const change = async (key: string, what: PackageChange) => {
    setBusy((b) => new Set(b).add(key));
    setProblem(null);
    const result = await send({ type: "package_change", ...what });
    setBusy((b) => {
      const rest = new Set(b);
      rest.delete(key);
      return rest;
    });
    if (!result.ok) setProblem(result.text);
    return result.ok;
  };
  return { value: { busy, fixed, change }, problem };
}

export function PackagePage({
  view,
  scroller,
}: {
  view: PackageView;
  scroller?: RefObject<HTMLElement | null>;
}) {
  const { readOnly } = usePage();
  const approved = useStudio((s) => Boolean(s.approvals.brief));
  const { value, problem } = useChanges(readOnly || approved);
  const [reading, setReading] = useState(false);
  return (
    <Context value={value}>
      <Scroll
        ref={scroller}
        label="Your app, to approve"
        className="paper sheet h-full min-w-0 max-w-[880px] flex-1"
      >
        <article lang={view.language} className="px-4 py-5 md:px-8 md:py-7">
          <h1 className="t-page">{view.title}</h1>
          {view.basicNote && <BasicNote note={view.basicNote} redo={view.redoLabel} />}
          <div className="mt-2 space-y-2">
            {view.summary.map((line, i) => (
              <Line key={line.target ?? i} line={line} lead={i === 0} />
            ))}
          </div>
          {view.pretendNote && <p className="t-small mt-2 text-ink-soft">{view.pretendNote}</p>}
          <Button look="tone" size="sm" className="mt-3" onClick={() => setReading(true)}>
            <FileText className="h-4 w-4" aria-hidden="true" /> Read the full document
          </Button>

          {view.pleaseCheck.length > 0 && (
            <Part title="Please check these" note="Until you answer, what we propose counts.">
              <ul className="space-y-3">
                {view.pleaseCheck.map((c) => (
                  <CheckCard key={c.target} check={c} />
                ))}
              </ul>
            </Part>
          )}

          <Features view={view} />
          <LeftOut view={view} />

          {view.assumed.length > 0 && (
            <Part title="We assumed this" note="Change anything that is not right.">
              <Assumed lines={view.assumed} />
            </Part>
          )}

          {view.youTellUs.length > 0 && (
            <Part title="You tell us" note="Only you know these. Until then we use a stand-in.">
              <ul className="divide-y divide-line">
                {view.youTellUs.map((line, i) => (
                  <li key={line.target ?? i} className="py-2.5">
                    <Line line={line} />
                  </li>
                ))}
              </ul>
            </Part>
          )}

          {(view.unsettled ?? []).length > 0 && (
            <Part
              title="Does not fit together yet"
              note="We read the document again and could not solve these. Write how it should be, or leave them to the builder."
            >
              <ul className="t-small list-disc space-y-1.5 pl-5">
                {(view.unsettled ?? []).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </Part>
          )}

          <Look look={view.look} />
          <Size view={view} />
          <p role="status" className="sr-only">
            {value.busy.size > 0 ? "Working on your change" : ""}
          </p>
          {problem && (
            <p
              role="alert"
              className="t-small sticky bottom-2 mt-4 rounded-[12px] bg-warn-tint px-3 py-2 text-warn-ink"
            >
              {problem}
            </p>
          )}
        </article>
      </Scroll>
      <LongDocument open={reading} onOpenChange={setReading} />
    </Context>
  );
}

/** A step no model wrote is never silent. */
function BasicNote({ note, redo }: { note: string; redo?: string }) {
  const { busy, fixed, change } = useContext(Context);
  return (
    <div role="status" className="mt-2 rounded-[12px] bg-warn-tint px-3 py-2 text-warn-ink">
      <p className="t-small">{note}</p>
      {busy.has("redo") ? (
        <Working />
      ) : (
        !fixed && redo && <Small onClick={() => void change("redo", { action: "redo_basic" })}>{redo}</Small>
      )}
    </div>
  );
}

function Part({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="mt-7">
      <h2 id={id} className="t-head">
        {title}
      </h2>
      {note && <p className="t-small mb-2 text-ink-soft">{note}</p>}
      <div className={note ? "" : "mt-2"}>{children}</div>
    </section>
  );
}

const Working = () => (
  <span className="t-small inline-flex items-center gap-1.5 text-tone-ink">
    <Busy /> Working on it
  </span>
);

const MarkWord = ({ mark, reason }: { mark: PackageLine["mark"]; reason?: string }) => (
  <span
    title={reason}
    className={cn(
      "t-small whitespace-nowrap",
      mark === "open" ? "font-[620] text-warn-ink" : "text-ink-faint",
    )}
  >
    {MARK_WORDS[mark]}
  </span>
);

/** A few words to type: Enter saves, Esc leaves it. */
function Words({
  label,
  start = "",
  save,
  onSave,
  onCancel,
}: {
  label: string;
  start?: string;
  save: string;
  onSave: (text: string) => void;
  onCancel?: () => void;
}) {
  const [text, setText] = useState(start);
  const send = () => text.trim() && onSave(text.trim());
  return (
    <form
      className="mt-1.5 flex flex-wrap items-start gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <textarea
        aria-label={label}
        rows={1}
        value={text}
        placeholder={label}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onCancel?.();
          if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
          e.preventDefault();
          send();
        }}
        className="field-box t-body min-w-[12rem] flex-1 resize-y rounded-[12px] px-3 py-1.5 outline-none"
      />
      <Button type="submit" look="tone" size="sm" disabled={!text.trim()}>
        {save}
      </Button>
      {onCancel && (
        <Button look="quiet" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      )}
    </form>
  );
}

/** One line that may be changed, accepted or answered. */
function Line({ line, lead }: { line: PackageLine; lead?: boolean }) {
  const { busy, fixed, change } = useContext(Context);
  const [open, setOpen] = useState(false);
  const { target = "", action = "" } = line;
  const working = busy.has(target);
  const openPoint = action === "answer_open";
  const can = !fixed && action !== "" && target !== "";
  const save = async (text: string) => {
    if (action === "" || !(await change(target, { action, target, text }))) return;
    setOpen(false);
  };
  return (
    <div className={cn(working && "opacity-70")}>
      <p className={cn("text-pretty", lead ? "t-lead" : "t-body")}>
        {line.label && <span className="t-mark mr-2 text-ink-soft">{line.label}</span>}
        {line.text}
      </p>
      <div className="flex flex-wrap items-center gap-x-3">
        <MarkWord mark={line.mark} reason={line.reason} />
        {line.reason && <span className="t-small text-ink-faint">{line.reason}</span>}
        {working && <Working />}
        {can && !working && !openPoint && (
          <>
            {action === "assumed" && line.mark !== "said" && (
              <Small onClick={() => void change(target, { action: "assumed", target })}>
                <Check className="h-3.5 w-3.5" aria-hidden="true" /> That is right
              </Small>
            )}
            <Small onClick={() => setOpen((v) => !v)}>
              <PenLine className="h-3.5 w-3.5" aria-hidden="true" /> Change
            </Small>
            {line.removeLabel && (
              <Small
                onClick={() =>
                  void change(target, {
                    action: "remove_person",
                    target: target.split(".")[0] ?? "",
                  })
                }
              >
                {line.removeLabel}
              </Small>
            )}
          </>
        )}
      </div>
      {can && !working && (openPoint || open) && (
        <Words
          label={openPoint ? "Your answer" : "How it should be"}
          start={openPoint ? "" : line.text}
          save={openPoint ? "Answer" : "Save"}
          onSave={(text) => void save(text)}
          {...(openPoint ? {} : { onCancel: () => setOpen(false) })}
        />
      )}
    </div>
  );
}

const Small = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    className="t-small -mx-1.5 inline-flex min-h-8 items-center gap-1 rounded-full px-1.5 font-[620] text-tone-ink hover:bg-hover"
  >
    {children}
  </button>
);

function CheckCard({ check: c }: { check: PackageCheck }) {
  const { busy, fixed, change } = useContext(Context);
  const working = busy.has(c.target);
  const counts = countsNow(c);
  return (
    <li className={cn("row-card px-4 py-3", working && "opacity-70")}>
      <p className="t-label text-pretty">{c.question}</p>
      {c.why && <p className="t-small text-ink-soft">{c.why}</p>}
      <div className="mt-2 flex flex-col gap-1.5">
        {c.answers.map((a) => (
          <button
            key={a.id}
            type="button"
            aria-pressed={counts === a.id}
            disabled={fixed || working}
            onClick={() => void change(c.target, { action: "answer_check", target: c.target, value: a.id })}
            className={cn(
              "t-body flex min-h-10 items-center gap-2.5 rounded-[12px] border px-3 py-1.5 text-left",
              counts === a.id ? "border-tone-rim bg-tone-tint" : "border-line bg-row enabled:hover:bg-hover",
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                "grid h-5 w-5 shrink-0 place-items-center rounded-full",
                counts === a.id
                  ? "bg-tone text-on-tone"
                  : "shadow-[inset_0_0_0_1.5px_var(--paper-line-strong)]",
              )}
            >
              {counts === a.id && <Check className="h-3 w-3" strokeWidth={3.2} />}
            </span>
            <span className="min-w-0 flex-1">{a.text}</span>
            {c.proposal === a.id && <span className="t-mark shrink-0 text-tone-ink">We propose</span>}
          </button>
        ))}
      </div>
      {c.ownWords && (
        <p className="t-body mt-1.5">
          <span className="t-small text-ink-faint">Your words: </span>
          {c.ownWords}
        </p>
      )}
      {working && <Working />}
      {!fixed && !working && (
        <Words
          label="Or in your own words"
          save="Save"
          onSave={(text) => void change(c.target, { action: "answer_check", target: c.target, text })}
        />
      )}
    </li>
  );
}

function Features({ view }: { view: PackageView }) {
  const { first, later } = featureCount(view);
  if (view.groups.length === 0) return null;
  return (
    <Part
      title="What the app does"
      note={`${count(first, "feature")} in the first version${later > 0 ? `, ${later} later` : ""}.`}
    >
      {view.groups.map((g) => (
        <div key={g.name} className="mt-3">
          <h3 className="t-mark text-tone-ink">{g.name}</h3>
          <ul className="divide-y divide-line">
            {g.features.map((f) => (
              <FeatureRow key={f.target} feature={f} />
            ))}
          </ul>
        </div>
      ))}
    </Part>
  );
}

function FeatureRow({ feature: f }: { feature: PackageFeature }) {
  const { busy, fixed, change } = useContext(Context);
  const working = busy.has(f.target);
  return (
    <li className={cn("flex items-center gap-3 py-2", working && "opacity-70")}>
      <span className="min-w-0 flex-1">
        <span className={cn("t-label block", f.choice === "no" && "text-ink-faint line-through")}>
          {f.name}
        </span>
        {f.sentence && <span className="t-small block text-pretty text-ink-soft">{f.sentence}</span>}
        <span className="t-small flex flex-wrap items-center gap-x-2 text-ink-faint">
          {f.screens > 0 && <span>{count(f.screens, "screen")}</span>}
          <MarkWord mark={f.mark} />
          {working && <Working />}
        </span>
      </span>
      <ThreeWay
        name={f.name}
        value={f.choice}
        disabled={fixed || working}
        onChange={(value) => void change(f.target, { action: "set_feature", target: f.target, value })}
      />
    </li>
  );
}

function LeftOut({ view }: { view: PackageView }) {
  const { busy, fixed, change } = useContext(Context);
  if (view.leftOut.length === 0) return null;
  return (
    <Part title="Left out">
      <ul className="divide-y divide-line">
        {view.leftOut.map((n) => (
          <li key={n.target || n.what} className="flex flex-wrap items-center gap-x-3 py-2">
            <span className="min-w-[60%] flex-1">
              <span className="t-label block">{n.what}</span>
              <span className="t-small block text-pretty text-ink-soft">
                {LEFT_OUT[n.kind]}
                {n.why ? `: ${n.why}` : ""}
                {n.instead ? `. Instead: ${n.instead}` : ""}
              </span>
            </span>
            {busy.has(n.target) ? (
              <Working />
            ) : (
              !fixed &&
              n.target &&
              n.kind !== "not_possible" && (
                <Small
                  onClick={() =>
                    void change(n.target, { action: "set_feature", target: n.target, value: "first" })
                  }
                >
                  Add it
                  <span className="sr-only">: {n.what}</span>
                </Small>
              )
            )}
          </li>
        ))}
      </ul>
    </Part>
  );
}

const ASSUMED_SHOWN = 6;

function Assumed({ lines }: { lines: PackageLine[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? lines : lines.slice(0, ASSUMED_SHOWN);
  return (
    <>
      <ul className="divide-y divide-line">
        {shown.map((line, i) => (
          <li key={line.target ?? i} className="py-2.5">
            <Line line={line} />
          </li>
        ))}
      </ul>
      {!all && lines.length > ASSUMED_SHOWN && (
        <Small onClick={() => setAll(true)}>Show all {lines.length}</Small>
      )}
    </>
  );
}

const NO_SKETCH: MainSketch = { title: "", layout: "list", items: [], mainAction: "", places: [] };

function Look({ look }: { look: PackageLook }) {
  if (look.choices.length === 0 && !look.palette && !look.style && !look.sketch) return null;
  const sketch = look.sketch ?? NO_SKETCH;
  return (
    <Part title="The look">
      <div className="flex flex-col items-start gap-4 sm:flex-row">
        <div className="w-[min(200px,60%)] shrink-0 overflow-clip rounded-[18px] border border-line-strong shadow-[var(--paper-lift)]">
          <MainScreen
            sketch={sketch}
            className="aspect-[9/16]"
            look={drawn(sketch.layout, {
              ...(look.style ? { style: look.style } : {}),
              ...(look.palette ? { palette: look.palette } : {}),
              ...(look.layout ? { layout: look.layout } : {}),
            })}
          />
        </div>
        <ul className="min-w-0 flex-1 divide-y divide-line self-stretch">
          {look.choices.map((c) => (
            <LookRow key={c.target} choice={c} />
          ))}
        </ul>
      </div>
    </Part>
  );
}

function LookRow({ choice: c }: { choice: PackageLookChoice }) {
  const { busy, fixed, change } = useContext(Context);
  const [open, setOpen] = useState(false);
  const key = `look.${c.target}`;
  const working = busy.has(key);
  return (
    <li className={cn("py-2", working && "opacity-70")}>
      <p className="t-small text-ink-faint">{LOOK_PART[c.target]}</p>
      <p className="t-label">{c.label || c.ownWords || "Left to us"}</p>
      {c.ownWords && c.label && <p className="t-small text-ink-soft">“{c.ownWords}”</p>}
      <div className="flex flex-wrap items-center gap-x-3">
        <span className="t-small text-ink-faint">{STRENGTH[c.strength]}</span>
        <MarkWord mark={c.mark} />
        {working && <Working />}
        {!fixed && !working && (
          <Small onClick={() => setOpen((v) => !v)}>
            <PenLine className="h-3.5 w-3.5" aria-hidden="true" /> Change
            <span className="sr-only">: {LOOK_PART[c.target]}</span>
          </Small>
        )}
      </div>
      {open && !working && !fixed && (
        <Words
          label="How it should look"
          save="Save"
          onCancel={() => setOpen(false)}
          onSave={(text) =>
            void change(key, { action: "change_look", target: c.target, text }).then(
              (ok) => ok && setOpen(false),
            )
          }
        />
      )}
    </li>
  );
}

const SIZE_IDS = Object.keys(SIZES) as SizeId[];

function Size({ view }: { view: PackageView }) {
  const { busy, fixed, change } = useContext(Context);
  const working = busy.has("size");
  return (
    <Part title={`About ${count(view.screens, "screen")}`}>
      <p className="t-small text-ink-soft">
        {view.sizeFrom === "user" ? "You chose the size." : "The size follows from the features."} You can
        change it.
      </p>
      <fieldset disabled={fixed || working} className="m-0 mt-2 border-0 p-0">
        <legend className="sr-only">Size of the app</legend>
        <div className="flex flex-wrap gap-2">
          {SIZE_IDS.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={view.size === id}
              onClick={() => view.size !== id && void change("size", { action: "set_size", value: id })}
              className={cn(
                "min-h-11 flex-1 rounded-[12px] border px-3 py-1.5 text-left",
                view.size === id
                  ? "border-tone-rim bg-tone-tint"
                  : "border-line bg-row enabled:hover:bg-hover",
              )}
            >
              <span className="t-label block">{SIZES[id].label}</span>
              <span className="t-small block text-ink-soft">{SIZES[id].screens}</span>
            </button>
          ))}
        </div>
      </fieldset>
      {working && <Working />}
    </Part>
  );
}
