import { Check } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { usePage } from "~/components/studio/desk";
import { ApprovalBar } from "~/components/studio/parts";
import { PhoneSlot } from "~/components/studio/phone";
import { Scroll } from "~/components/ui/Scroll";
import { useWide } from "~/lib/media";
import { useStudio } from "~/session/session";
import type { BriefScreen } from "~/session/types";
import { count } from "~/session/wording";
import "./brief.css";
import { checksOf } from "./brief";
import { Checks } from "./Checks";
import { BriefDocument } from "./Document";
import { Draft } from "./Draft";
import { NarrowDock } from "./NarrowDock";
import { PackageView } from "./package/PackageView";
import { useScreenOnPhone } from "./Screens";
import type { Places } from "./travel";

/** Step 2: the Brief is the document on the stage; what we assumed is on the left, to say yes or no to. */
export function Side() {
  // on a phone they have their place in the dock; the package has what to check on its own page
  const narrow = usePage().narrow;
  const whole = useStudio((s) => s.brief?.package !== undefined);
  return narrow || whole ? null : <Checks />;
}

export function Dock() {
  const { narrow } = usePage();
  const approved = useStudio((s) => s.approvals.brief?.version);
  const unchecked = useStudio((s) => (s.brief ? uncheckedText(checksOf(s.brief)) : null));
  const skips = useStudio((s) => s.skipsResearch);
  // the package: what is still open stands on top of its page
  const toCheck = useStudio((s) =>
    s.brief?.package ? s.brief.package.pleaseCheck.filter((c) => !c.answer).length : null,
  );
  // the stamp is on the paper and in the conversation, which a phone does not show
  if (approved !== undefined)
    return narrow ? (
      <p className="t-small flex items-start justify-center gap-2 border-t border-line px-5 py-4 text-ink-soft">
        <Check className="h-[18px] w-[18px] shrink-0 text-ok-ink" strokeWidth={2.4} aria-hidden="true" />
        Version {approved} is approved and saved. It does not change any more.
      </p>
    ) : null;
  const after = skips ? "Next: we plan every screen." : "Next: we check on the web how apps like yours work.";
  // on every window: what nobody checked goes into the approved version as it is
  const next = unchecked ? `${unchecked} ${after}` : after;
  if (toCheck !== null)
    return (
      <ApprovalBar
        gate="brief"
        next={toCheck > 0 ? `${count(toCheck, "point")} left as proposed. ${after}` : after}
      />
    );
  if (narrow)
    return (
      <ChecksAbove>
        <ApprovalBar gate="brief" next={next} />
      </ChecksAbove>
    );
  return <ApprovalBar gate="brief" next={next} />;
}

/** The same two numbers as in the list above: the important ones, and the smaller ones it keeps folded. */
function uncheckedText({ important, done, left }: ReturnType<typeof checksOf>): string | null {
  if (left === 0) return null;
  const big = important.length - done;
  const small = left - big;
  const what =
    big > 0 && small > 0 ? `${big} important and ${count(small, "smaller thing")}` : count(left, "thing");
  return `${what} not checked yet; ${left === 1 ? "it stays as it is" : "they stay as they are"}.`;
}

function ChecksAbove({ children }: { children: ReactNode }) {
  const { readOnly } = usePage();
  const [open, setOpen] = useState(false);
  const left = useStudio((s) => {
    if (!s.brief || s.brief.assumptions.length === 0) return null;
    const { important, done } = checksOf(s.brief);
    return important.length - done;
  });
  const title = left ? `Please check ${count(left, "thing")}` : "Everything important is checked";
  return (
    <NarrowDock
      title={left === null || readOnly ? null : title}
      list={<Checks bare />}
      open={open}
      onOpen={setOpen}
    >
      {children}
    </NarrowDock>
  );
}
export function Main() {
  const { narrow } = usePage();
  const wide = useWide();
  const brief = useStudio((s) => s.brief);
  const scroller = useRef<HTMLElement>(null);
  const places = useRef<Places>(new Map());
  const [screen, setScreen] = useState<BriefScreen | null>(null);
  const phone = wide && !narrow && !brief?.package;
  return (
    <div className="flex h-full justify-center gap-8 p-3 md:p-4">
      <Scroll ref={scroller} label="Your Brief" className="paper sheet h-full min-w-0 max-w-[984px] flex-1">
        {brief?.package ? (
          <PackageView page={brief.package} />
        ) : brief ? (
          <BriefDocument
            brief={brief}
            scroller={scroller}
            places={places}
            screen={screen}
            onScreen={setScreen}
            onPhone={phone}
          />
        ) : (
          <Draft places={places} />
        )}
      </Scroll>
      {phone && <PhoneBeside screen={screen} />}
    </div>
  );
}

/** The phone next to the document: the person's app, or the screen they point at. */
function PhoneBeside({ screen }: { screen: BriefScreen | null }) {
  const view = useScreenOnPhone(screen);
  return (
    <div className="flex h-full shrink-0 flex-col items-center justify-center">
      <PhoneSlot className="h-[min(560px,86%)] shrink-0" {...view} />
      <div className="mt-4 h-10 w-[250px] text-center">
        {screen && (
          <p className="on-sky-small t-small line-clamp-2">
            <span className="font-[640]">{screen.name}.</span> {screen.purpose}
          </p>
        )}
      </div>
    </div>
  );
}
