import { Check, Maximize2 } from "lucide-react";
import { useState } from "react";
import { Button } from "~/components/ui/Button";
import { Segmented, Tag } from "~/components/ui/bits";
import { Modal } from "~/components/ui/Modal";
import { cn } from "~/lib/cn";
import type { LookChoice } from "~/session/second-yes";
import { useUi } from "~/state/ui";

type Light = "light" | "dark";

/** The looks side by side, each on the person's own main screen. One of them is picked. */
export function Looks({
  looks,
  suggested,
  picked,
  screen,
  open,
  onPick,
}: {
  looks: LookChoice[];
  suggested: number;
  picked: number;
  /** The name of the screen they are drawn on. */
  screen: string;
  /** Another one can be picked. */
  open: boolean;
  onPick: (look: number) => void;
}) {
  const night = useUi((s) => s.phase === "night");
  const [chosen, setLight] = useState<Light | null>(null);
  const light = chosen ?? (night ? "dark" : "light");
  const [closer, setCloser] = useState<LookChoice | null>(null);
  if (looks.length === 0)
    return (
      <p className="t-body row-card mt-5 px-4 py-3.5 text-ink-soft">
        This plan has no looks to choose from. You can still approve it.
      </p>
    );
  return (
    <fieldset className="mt-6 min-w-0">
      <legend className="t-lead float-left">
        {looks.length === 1 ? "The look" : `Pick one of ${looks.length} looks`}
      </legend>
      <Segmented
        label="Show the looks in"
        value={light}
        onChange={setLight}
        items={[
          { id: "light", label: "Light" },
          { id: "dark", label: "Dark" },
        ]}
        className="float-right -mt-1"
      />
      {screen && (
        <p className="t-small clear-both pt-1 text-ink-faint">Each one draws your “{screen}” screen.</p>
      )}
      <div className="clear-both grid gap-4 pt-3 @[640px]:grid-cols-3 @[640px]:gap-3">
        {looks.map((look) => (
          <One
            key={look.number}
            look={look}
            light={light}
            screen={screen}
            suggested={look.number === suggested && looks.length > 1}
            picked={look.number === picked}
            open={open}
            onPick={() => onPick(look.number)}
            onCloser={() => setCloser(look)}
          />
        ))}
      </div>
      <Modal
        open={closer !== null}
        onOpenChange={(to) => !to && setCloser(null)}
        title={closer?.name ?? ""}
        description={closer?.sentence}
        className="w-[min(440px,calc(100vw-24px))]"
      >
        {closer && <Drawing look={closer} light={light} screen={screen} className="mx-auto max-w-[360px]" />}
      </Modal>
    </fieldset>
  );
}

function One({
  look,
  light,
  screen,
  suggested,
  picked,
  open,
  onPick,
  onCloser,
}: {
  look: LookChoice;
  light: Light;
  screen: string;
  suggested: boolean;
  picked: boolean;
  open: boolean;
  onPick: () => void;
  onCloser: () => void;
}) {
  const id = `look-${look.number}`;
  return (
    <div
      className={cn(
        "row-card relative flex min-w-0 flex-col p-3 transition-shadow duration-200",
        "has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-[var(--focus)]",
        picked && "border-transparent shadow-[0_0_0_2.5px_var(--tone-fill)]",
      )}
    >
      <label className={cn("flex items-start gap-2.5", open && "cursor-pointer")}>
        <input
          type="radio"
          name="look"
          checked={picked}
          disabled={!open && !picked}
          onChange={() => open && onPick()}
          aria-labelledby={`${id}-name`}
          aria-describedby={`${id}-sentence`}
          className="mt-1 h-4 w-4 shrink-0 accent-[var(--tone-fill)]"
        />
        <span className="min-w-0">
          <span id={`${id}-name`} className="t-label block break-words">
            {look.name}
          </span>
          <span id={`${id}-sentence`} className="t-small block break-words text-ink-soft">
            {look.sentence}
          </span>
        </span>
      </label>
      <div className="mt-2 flex min-h-6 flex-wrap gap-1.5">
        {picked && (
          <Tag tone="tone" icon={Check}>
            Picked
          </Tag>
        )}
        {suggested && <Tag>Our suggestion</Tag>}
      </div>
      <div className="relative mt-2">
        {/* a tap on the picture picks it too; the radio button above is the way for a keyboard */}
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: the radio button says the same */}
        {/* biome-ignore lint/a11y/noStaticElementInteractions: the radio button says the same */}
        <div onClick={() => open && onPick()} className={cn(open && "cursor-pointer")}>
          <Drawing look={look} light={light} screen={screen} className="mx-auto max-w-[260px]" />
        </div>
        {look.drawing && (
          <Button size="sm" look="quiet" className="mt-1 w-full" onClick={onCloser}>
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" /> Look closer
            <span className="sr-only">at {look.name}</span>
          </Button>
        )}
      </div>
      <ul className="mt-2 flex flex-wrap gap-1.5" aria-label={`Colours of ${look.name}`}>
        {shownColours(look).map((c) => (
          <li
            key={c.role}
            title={`${roleName(c.role)}${c.yours ? " (your colour)" : ""}`}
            className={cn(
              "h-6 w-6 rounded-full border border-line-strong",
              c.yours && "outline-2 outline-offset-1 outline-[var(--tone-fill)]",
            )}
            style={{ backgroundColor: c[light] }}
          >
            <span className="sr-only">
              {roleName(c.role)} {c[light]}
              {c.yours ? ", your colour" : ""}
            </span>
          </li>
        ))}
      </ul>
      {look.letters.length > 0 && (
        <p className="t-small mt-2 break-words text-ink-faint">Letters: {look.letters.join(", ")}</p>
      )}
    </div>
  );
}

const SHOWN = ["ground", "card", "text", "main", "second", "success", "warning", "error"];

/** The colours that tell the looks apart, and always the person's own. */
const shownColours = (look: LookChoice) => {
  const some = look.colours.filter((c) => c.yours || SHOWN.includes(c.role));
  return (some.length > 0 ? some : look.colours).slice(0, 9);
};

const roleName = (role: string) => {
  const words = role.replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** The drawn screen: a picture from our agent, never markup in the page. */
function Drawing({
  look,
  light,
  screen,
  className,
}: {
  look: LookChoice;
  light: Light;
  screen: string;
  className?: string;
}) {
  const src = look.drawing && (light === "dark" ? `${look.drawing}&dark=true` : look.drawing);
  const [broken, setBroken] = useState("");
  return (
    <div
      className={cn(
        "grid aspect-[390/844] w-full place-items-center overflow-hidden rounded-[22px] border border-line-strong bg-sunk",
        className,
      )}
    >
      {src && broken !== src ? (
        <img
          src={src}
          alt={`${screen ? `The screen “${screen}”` : "Your main screen"} in the look “${look.name}”, ${light}`}
          onError={() => setBroken(src)}
          className="h-full w-full object-contain"
        />
      ) : (
        <p className="t-small px-4 text-center text-ink-faint">No drawing of this look.</p>
      )}
    </div>
  );
}
