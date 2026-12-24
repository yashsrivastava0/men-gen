/** The look as it stands: what was picked on the other look questions of the group, one on top of the other. */
import { combine } from "~/lib/lookDraw";
import { cardsOf, pickedIds } from "~/session/answers";
import type { Answer, Batch, Drawn } from "~/session/types";

export function soFarLook(
  batch: Batch | null | undefined,
  drafts: Readonly<Record<string, Answer>>,
  except?: string,
): Drawn {
  if (!batch) return {};
  return combine(
    ...cardsOf(batch)
      .filter((c) => c.lookPart && c.id !== except)
      .map((c) => c.options.find((o) => o.id === pickedIds(c, drafts[c.id])[0])?.drawing),
  );
}
