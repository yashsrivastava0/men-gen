import { useCallback, useState } from "react";
import { answersToSend } from "~/session/answers";
import { useProjects } from "~/session/projects";
import { useSend, useSession } from "~/session/session";
import type { Answer, Batch } from "~/session/types";

const NONE: Readonly<Record<string, Answer>> = {};

/** The answers picked and not sent yet. They live in the browser, so a refresh loses nothing. */
export function useDrafts(): Readonly<Record<string, Answer>> {
  const { id } = useSession();
  return useProjects((s) => s.projects[id]?.drafts) ?? NONE;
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
