import { useState } from "react";
import { usePage } from "~/components/studio/desk";
import type { PackageAction } from "~/session/package";
import { useSend, useStudio } from "~/session/session";

/** Whether the page can still be changed: not once it is approved, and not while it is only looked at. */
export function useCanChange(): boolean {
  const { readOnly } = usePage();
  const approved = useStudio((s) => s.approvals.brief !== undefined);
  return !readOnly && !approved;
}

/** One touch: sends it, shows that it is under way, and says where it was asked when it did not work. */
export function useAct() {
  const send = useSend();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const run = async (action: PackageAction): Promise<boolean> => {
    setBusy(true);
    setProblem(null);
    const result = await send({ type: "package_action", action });
    setBusy(false);
    if (!result.ok) setProblem(result.text);
    return result.ok;
  };
  return { busy, problem, run };
}

export const Problem = ({ text }: { text: string | null }) =>
  text ? (
    <p role="alert" className="t-small mt-1 text-bad-ink">
      {text}
    </p>
  ) : null;
