import { Check, ChevronUp } from "lucide-react";
import { useRef, useState } from "react";
import { usePage } from "~/components/studio/desk";
import { ApprovalBar } from "~/components/studio/parts";
import { PhoneSlot } from "~/components/studio/phone";
import { Fold } from "~/components/ui/bits";
import { Scroll } from "~/components/ui/Scroll";
import { cn } from "~/lib/cn";
import { useWide } from "~/lib/media";
import { useStudio } from "~/session/session";
import type { BriefScreen } from "~/session/types";
import { count } from "~/session/wording";
import "./brief.css";
import { checksOf } from "./brief";
import { Checks } from "./Checks";
import { BriefDocument } from "./Document";
import { Draft } from "./Draft";
import { useScreenOnPhone } from "./Screens";
import type { Places } from "./travel";

/** Step 2: the Brief is the document on the stage; what we assumed is on the left, to say yes or no to. */
export const Side = () => <Checks />;

export function Dock() {
  const { narrow } = usePage();
  const approved = useStudio((s) => s.approvals.brief?.version);
  const left = useStudio((s) => (s.brief ? checksOf(s.brief).left : 0));
  // the stamp itself is on the paper
  if (approved !== undefined)
    return (
      <p className="t-small flex items-start justify-center gap-2 border-t border-line px-5 py-4 text-ink-soft">
        <Check className="h-[18px] w-[18px] shrink-0 text-ok-ink" strokeWidth={2.4} aria-hidden="true" />
        Version {approved} is approved and saved. It does not change any more.
      </p>
    );
  const next = "Next: we check on the web how apps like yours work.";
  const unchecked = `${count(left, "thing")} not checked yet; ${left === 1 ? "it stays as it is" : "they stay as they are"}.`;
  return (
    <>
      {narrow && <ChecksInDock />}
      <ApprovalBar gate="brief" next={left > 0 && !narrow ? `${unchecked} ${next}` : next} />
    </>
  );
}

/** On a phone what there is to check opens right above the approval, over the document it is about. */
function ChecksInDock() {
  const { readOnly } = usePage();
  const [open, setOpen] = useState(false);
  const left = useStudio((s) => {
    if (!s.brief || s.brief.assumptions.length === 0) return null;
    const { important, done } = checksOf(s.brief);
    return important.length - done;
  });
  if (left === null || readOnly) return null;
  return (
    <div className="flex min-h-0 flex-col">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="t-label flex min-h-12 items-center gap-2 rounded-t-[24px] px-5 text-left"
      >
        <span className="flex-1">
          {left > 0 ? `Please check ${count(left, "thing")}` : "Everything important is checked"}
        </span>
        <ChevronUp
          aria-hidden="true"
          className={cn("h-5 w-5 text-ink-faint transition-transform duration-200", open && "rotate-180")}
        />
      </button>
      <Fold open={open}>
        <div className="scrollbar-soft max-h-[46dvh] overflow-y-auto overscroll-contain px-5 pb-3">
          <Checks bare />
        </div>
      </Fold>
    </div>
  );
}

export function Main() {
  const { narrow } = usePage();
  const wide = useWide();
  const brief = useStudio((s) => s.brief);
  const scroller = useRef<HTMLElement>(null);
  const places = useRef<Places>(new Map());
  const [screen, setScreen] = useState<BriefScreen | null>(null);
  const phone = wide && !narrow;
  return (
    <div className="flex h-full justify-center gap-8 p-3 md:p-4">
      <Scroll ref={scroller} label="Your Brief" className="paper sheet h-full min-w-0 max-w-[984px] flex-1">
        {brief ? (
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
