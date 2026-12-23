import { type RefObject, useCallback, useEffect, useState } from "react";
import { answersToSend, cardsOf } from "~/session/answers";
import { useProjects } from "~/session/projects";
import { useSend, useSession } from "~/session/session";
import type { Answer, Batch } from "~/session/types";
import { asking, useAsking } from "./store";

/** What was said until now has been read: the question may have its room again. */
function useHeard() {
  const session = useSession();
  return useCallback(() => {
    const last = session.state.chat.at(-1)?.id ?? null;
    if (useAsking.getState().heard !== last) asking.set({ heard: last });
  }, [session]);
}

/** Someone who looks for more of the question, or writes in it, is done with what we said over it. */
export function useTurnBack(card: RefObject<HTMLElement | null>): void {
  const heard = useHeard();
  useEffect(() => {
    const el = card.current;
    if (!el) return;
    const writes = (e: FocusEvent) => {
      if ((e.target as Element).matches("textarea, input")) heard();
    };
    el.addEventListener("wheel", heard, { passive: true });
    el.addEventListener("focusin", writes);
    return () => {
      el.removeEventListener("wheel", heard);
      el.removeEventListener("focusin", writes);
    };
  }, [card, heard]);
}

const NONE: Readonly<Record<string, Answer>> = {};

/** The answers picked and not sent yet. They live in the browser, so a refresh loses nothing. */
export function useDrafts(): Readonly<Record<string, Answer>> {
  const { id } = useSession();
  return useProjects((s) => s.projects[id]?.drafts) ?? NONE;
}

/** To another question of the open group; it comes in from the side it lies on. */
export function useGoTo(batch: Batch | null) {
  const heard = useHeard();
  return useCallback(
    (cardId: string) => {
      const ids = batch ? cardsOf(batch).map((c) => c.id) : [];
      const { cardId: now, turn } = useAsking.getState();
      if (!ids.includes(cardId) || cardId === now) return;
      asking.set({
        cardId,
        turn: { way: ids.indexOf(cardId) > ids.indexOf(now ?? "") ? 1 : -1, count: turn.count + 1 },
      });
      heard();
    },
    [batch, heard],
  );
}

/** The drafts of a group and the one time they are sent. */
export function useAnswering(batch: Batch) {
  const { id } = useSession();
  const send = useSend();
  const drafts = useDrafts();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const answer = useCallback(
    (cardId: string, value: Answer | undefined) => {
      const { projects, update } = useProjects.getState();
      const { [cardId]: _was, ...rest } = projects[id]?.drafts ?? {};
      update(id, { drafts: value ? { ...rest, [cardId]: value } : rest });
    },
    [id],
  );

  const submit = async (decideRest: boolean) => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    const now = useProjects.getState().projects[id]?.drafts ?? NONE;
    const answers = answersToSend(batch, now, decideRest);
    const result = await send({ type: "send_answers", batchId: batch.id, answers, decideRest });
    if (result.ok) return useProjects.getState().update(id, { drafts: {} });
    setProblem(result.text);
    setBusy(false);
  };

  return { drafts, answer, busy, problem, submit };
}
