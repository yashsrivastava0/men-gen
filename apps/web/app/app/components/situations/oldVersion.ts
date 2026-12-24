import { useEffect, useState } from "react";
import { useStudio } from "~/session/session";
import type { Gate } from "~/session/types";
import { GATE_NAME } from "~/session/wording";

/** The version they said yes to was no longer the current one. `now`: the one that took its place, once it is here. */
export interface Old {
  tried: number;
  now: number | null;
}

/** The version on the page is now `version`: the first newer one is named, the one after that ends it. */
export function nextOld(old: Old | null, version: number | null): Old | null {
  if (!old || version === null || version <= old.tried) return old;
  if (old.now === null) return { ...old, now: version };
  return old.now === version ? old : null;
}

export function oldText(old: Old, gate: Gate): string {
  const name = GATE_NAME[gate].replace(/^the /, "This ");
  return old.now === null
    ? `${name} changed while you were reading, so nothing is approved yet. The new version is on its way.`
    : `${name} changed while you were reading, so nothing is approved yet. Version ${old.now} is on the page now: please look at what changed, then approve it.`;
}

/**
 * Remembers which version the person wanted to approve. The refusal and the new version reach the page
 * one after the other, in either order, and what is said has to outlive both.
 */
export function useOldVersion(gate: Gate, version: number | null) {
  const refused = useStudio((s) => s.refused?.gate === gate && s.refused.reason === "old_version");
  // `before`: an earlier refusal is still in the state and says nothing about this try
  const [tried, setTried] = useState<{ version: number; before: boolean } | null>(null);
  const [old, setOld] = useState<Old | null>(null);
  useEffect(() => {
    const isNew = refused && tried && !tried.before;
    setOld((o) => nextOld(o ?? (isNew ? { tried: tried.version, now: null } : null), version));
  }, [refused, tried, version]);
  const approving = (v: number) => {
    setTried({ version: v, before: refused });
    setOld(null);
  };
  return { text: old && oldText(old, gate), approving };
}
