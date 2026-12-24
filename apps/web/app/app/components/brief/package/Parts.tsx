import { useId, useState } from "react";
import { LookScreen, Swatches } from "~/components/questions/LookScreen";
import { Button } from "~/components/ui/Button";
import { cn } from "~/lib/cn";
import { groupTitle } from "~/session/groups";
import type {
  PackagePage,
  PageAssumed,
  PageCheck,
  PageFeature,
  PageLeftOut,
  SizeBand,
} from "~/session/package";
import { count } from "~/session/wording";
import { Problem, useAct, useCanChange } from "./act";

const HEAD = "t-head mb-2";
const CARD = "rounded-[14px] border border-line bg-row";
/** The one that is chosen among buttons side by side. */
const CHOSEN = "aria-pressed:bg-tone aria-pressed:text-on-tone aria-pressed:font-[680]";

/** A box for the person's own words with its button. */
function Say({
  label,
  start = "",
  save,
  busy,
  onCancel,
}: {
  label: string;
  start?: string;
  save: (text: string) => Promise<boolean>;
  busy: boolean;
  onCancel?: () => void;
}) {
  const id = useId();
  const [text, setText] = useState(start);
  return (
    <form
      className="mt-2 flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) void save(text.trim()).then((ok) => ok && setText(start));
      }}
    >
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <textarea
        id={id}
        rows={1}
        value={text}
        maxLength={2000}
        placeholder={label}
        onChange={(e) => setText(e.target.value)}
        className="field-box t-body min-h-10 min-w-0 flex-1 resize-y rounded-[12px] px-3 py-2 outline-none"
      />
      <Button type="submit" size="sm" look="tone" busy={busy} disabled={!text.trim()}>
        Save
      </Button>
      {onCancel && (
        <Button size="sm" look="quiet" onClick={onCancel}>
          Cancel
        </Button>
      )}
    </form>
  );
}

export function Checks({ checks }: { checks: PageCheck[] }) {
  const open = checks.filter((c) => !c.answer).length;
  return (
    <section aria-labelledby="pk-check">
      <h2 id="pk-check" className={HEAD}>
        Please check these
      </h2>
      <p className="t-small mb-2 text-ink-soft">
        {open > 0
          ? `${count(open, "thing")} only you can decide. Leave one, and we build the safe way.`
          : "All decided. You can still change them."}
      </p>
      <ul className="flex flex-col gap-2.5">
        {checks.map((c) => (
          <Check key={c.id} check={c} />
        ))}
      </ul>
    </section>
  );
}

function Check({ check }: { check: PageCheck }) {
  const can = useCanChange();
  const { busy, problem, run } = useAct();
  const [own, setOwn] = useState(false);
  return (
    <li className={cn(CARD, "p-3.5", !check.answer && "border-tone-rim bg-tone-tint")}>
      <p className="t-label text-pretty">{check.question}</p>
      {check.answer ? (
        <p className="t-small mt-1 text-ink-soft">
          Decided: <span className="font-[620] text-ink">{check.answer}</span>
        </p>
      ) : (
        check.safe && <p className="t-small mt-1 text-ink-soft">Until you say: {check.safe}</p>
      )}
      {can && (
        <div className="mt-2 flex flex-wrap gap-2">
          {check.options.map((o, i) => (
            <Button
              // biome-ignore lint/suspicious/noArrayIndexKey: the ready answers never move, and two may read alike
              key={i}
              size="sm"
              look="paper"
              aria-pressed={check.answer === o.text}
              title={o.changes || undefined}
              busy={busy}
              onClick={() => void run({ action: "answer", target: check.id, option: i })}
              className={cn("h-auto min-h-9 text-left whitespace-normal", CHOSEN)}
            >
              {o.text}
            </Button>
          ))}
          <Button size="sm" look="quiet" aria-expanded={own} onClick={() => setOwn(!own)}>
            My own answer
          </Button>
        </div>
      )}
      {can && own && (
        <Say
          label="Your answer"
          busy={busy}
          save={async (text) => {
            const ok = await run({ action: "answer", target: check.id, text });
            if (ok) setOwn(false);
            return ok;
          }}
        />
      )}
      <Problem text={problem} />
    </li>
  );
}

export function Features({ page }: { page: PackagePage }) {
  return (
    <section aria-labelledby="pk-features">
      <h2 id="pk-features" className={HEAD}>
        What it can do
      </h2>
      <div className="flex flex-col gap-3">
        {page.groups.map((g) => (
          <section key={g.id} aria-label={g.title || groupTitle(g.id, page.language)}>
            <h3 className="t-mark mb-1 text-tone-ink">{g.title || groupTitle(g.id, page.language)}</h3>
            <ul className={cn(CARD, "divide-y divide-line")}>
              {g.features.map((f) => (
                <Feature key={f.id} feature={f} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}

function Feature({ feature }: { feature: PageFeature }) {
  const can = useCanChange();
  const { busy, problem, run } = useAct();
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(false);
  return (
    <li className="px-3.5 py-2.5">
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1">
          <span className="t-label">{feature.name}</span>
          {feature.sentence && feature.sentence !== feature.name && (
            <span className="t-small block text-pretty text-ink-soft">{feature.sentence}</span>
          )}
        </p>
        {can && (
          <Button size="sm" look="quiet" aria-expanded={open} onClick={() => setOpen(!open)}>
            Change<span className="sr-only"> {feature.name}</span>
          </Button>
        )}
      </div>
      {can && open && (
        <div className="mt-1 flex flex-wrap gap-2">
          <Button
            size="sm"
            look="paper"
            busy={busy}
            onClick={() => void run({ action: "leave_out", target: feature.id, decision: "later" })}
          >
            Later
          </Button>
          <Button
            size="sm"
            look="paper"
            busy={busy}
            onClick={() => void run({ action: "leave_out", target: feature.id, decision: "no" })}
          >
            Not at all
          </Button>
          <Button size="sm" look="paper" aria-expanded={edit} onClick={() => setEdit(!edit)}>
            Say it differently
          </Button>
        </div>
      )}
      {can && open && edit && (
        <Say
          label={`What ${feature.name} should do`}
          start={feature.sentence}
          busy={busy}
          save={async (text) => {
            const was = feature.sentence;
            const ok = await run({ action: "change", target: feature.id, line: "sentence", was, text });
            if (ok) setEdit(false);
            return ok;
          }}
        />
      )}
      <Problem text={problem} />
    </li>
  );
}

const KIND: Record<PageLeftOut["kind"], string> = {
  refused: "You said no",
  later: "Later",
  offered: "Offered, not picked",
  not_possible: "Not possible",
};

export function LeftOut({ items }: { items: PageLeftOut[] }) {
  return (
    <section aria-labelledby="pk-out">
      <h2 id="pk-out" className={HEAD}>
        Left out
      </h2>
      <ul className={cn(CARD, "divide-y divide-line")}>
        {items.map((n) => (
          <Out key={n.id} item={n} />
        ))}
      </ul>
    </section>
  );
}

function Out({ item }: { item: PageLeftOut }) {
  const can = useCanChange();
  const { busy, problem, run } = useAct();
  return (
    <li className="px-3.5 py-2.5">
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1">
          <span className="t-label">{item.what}</span>
          <span className="t-small ml-2 text-ink-faint">{KIND[item.kind]}</span>
          {item.quote && <span className="t-small block text-ink-soft">You said: “{item.quote}”</span>}
          {item.instead && <span className="t-small block text-ink-soft">Instead: {item.instead}</span>}
        </p>
        {can && item.kind !== "not_possible" && (
          <Button
            size="sm"
            look="quiet"
            busy={busy}
            onClick={() => void run({ action: "bring_in", target: item.id })}
          >
            Bring it in<span className="sr-only">: {item.what}</span>
          </Button>
        )}
      </div>
      <Problem text={problem} />
    </li>
  );
}

/** How many guesses are shown before "show all": the figures come first. */
const FIRST = 8;

export function Assumed({ items }: { items: PageAssumed[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, Math.max(FIRST, items.filter((a) => a.figure).length));
  return (
    <section aria-labelledby="pk-assumed">
      <h2 id="pk-assumed" className={HEAD}>
        We assumed this
      </h2>
      <ul className={cn(CARD, "divide-y divide-line")}>
        {shown.map((a, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: the list keeps its order between two versions
          <Guess key={`${a.target}.${a.line}.${i}`} item={a} />
        ))}
      </ul>
      {shown.length < items.length && (
        <Button size="sm" look="quiet" className="mt-1" onClick={() => setAll(true)}>
          Show all {items.length}
        </Button>
      )}
    </section>
  );
}

function Guess({ item }: { item: PageAssumed }) {
  const can = useCanChange();
  const { busy, problem, run } = useAct();
  const [edit, setEdit] = useState(false);
  return (
    <li className="px-3.5 py-2.5">
      <div className="flex items-start gap-2">
        <p className="min-w-0 flex-1">
          <span className={cn("t-body", item.figure && "font-[620]")}>{item.text}</span>
          {(item.about || item.reason) && (
            <span className="t-small block text-pretty text-ink-faint">
              {[item.about, item.reason].filter(Boolean).join(": ")}
            </span>
          )}
        </p>
        {can && !edit && (
          <Button size="sm" look="quiet" onClick={() => setEdit(true)}>
            Change<span className="sr-only">: {item.text}</span>
          </Button>
        )}
      </div>
      {can && edit && (
        <Say
          label="How it should be"
          start={item.text}
          busy={busy}
          onCancel={() => setEdit(false)}
          save={async (text) => {
            const { target, line, text: was } = item;
            const ok = await run({ action: "change", target, line, was, text });
            if (ok) setEdit(false);
            return ok;
          }}
        />
      )}
      <Problem text={problem} />
    </li>
  );
}

export function Look({ look }: { look: NonNullable<PackagePage["look"]> }) {
  const rows = [
    ["Style", look.style],
    ["Colours", look.colours && (look.coloursAreARule ? `${look.colours} (must be so)` : look.colours)],
    ["Main screen", look.mainScreen],
    ["An app you like", look.likedApp],
  ].filter(([, v]) => v);
  return (
    <section aria-labelledby="pk-look">
      <h2 id="pk-look" className={HEAD}>
        How it looks
      </h2>
      <div className={cn(CARD, "flex flex-wrap items-center gap-4 p-3.5")}>
        {look.sketch && (
          <LookScreen
            sketch={look.sketch}
            drawn={look.drawing}
            label={`Your main screen: ${[look.style, look.colours].filter(Boolean).join(", ")}`}
            className="h-auto w-[150px] shrink-0"
          />
        )}
        <dl className="t-body min-w-[200px] flex-1">
          {rows.map(([k, v]) => (
            <div key={k} className="mb-1.5">
              <dt className="t-small text-ink-faint">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
          {look.palette && <Swatches palette={look.palette} />}
        </dl>
      </div>
    </section>
  );
}

const BANDS: Record<SizeBand, string> = { small: "Small", medium: "Medium", large: "Large" };

export function Size({ page }: { page: PackagePage }) {
  const can = useCanChange();
  const { busy, problem, run } = useAct();
  const { size } = page;
  return (
    <section aria-labelledby="pk-size" className={cn(CARD, "p-3.5")}>
      <h2 id="pk-size" className="t-lead">
        {count(size.screens, "screen")}, {count(size.features, "feature")}
      </h2>
      <p className="t-small text-ink-soft">
        {BANDS[size.band]} app, {size.setByUser ? "as you set it" : "counted from the list above"}.
      </p>
      {can && (
        <fieldset className="mt-2 flex flex-wrap gap-2">
          <legend className="sr-only">Change the size</legend>
          {(Object.keys(BANDS) as SizeBand[]).map((band) => (
            <Button
              key={band}
              size="sm"
              look="paper"
              aria-pressed={size.band === band}
              className={CHOSEN}
              busy={busy}
              onClick={() => size.band !== band && void run({ action: "set_size", band })}
            >
              {BANDS[band]}
            </Button>
          ))}
        </fieldset>
      )}
      <Problem text={problem} />
    </section>
  );
}
