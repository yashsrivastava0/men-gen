import { useMemo } from "react";
import { create } from "zustand";
import type { SecondYes } from "~/session/second-yes";
import { useSession, useStudio } from "~/session/session";

/** What a person has set for one question. Nothing set: the ready answer. */
export type Answering = { kind: "option" | "own"; text: string };

/** The choices of the second yes that are not sent yet. They are about one version of the plan. */
interface Picks {
  hash: string;
  look: number;
  offers: Record<string, boolean>;
  answers: Record<string, Answering>;
}
const NONE: Picks = { hash: "", look: 0, offers: {}, answers: {} };

const usePicks = create<Record<string, Picks>>()(() => ({}));

export interface Choices {
  /** The look that the yes would name. 0: the plan has none. */
  look: number;
  takes: (id: string) => boolean;
  answering: (id: string) => Answering | undefined;
  pickLook: (look: number) => void;
  take: (id: string, taken: boolean) => void;
  /** Undefined: back to the ready answer. */
  answer: (id: string, answer: Answering | undefined) => void;
  /** What differs from the plan as it is written. */
  offers: Record<string, boolean>;
  answers: Record<string, string>;
  changes: number;
  forget: () => void;
}

/** Offers and answers that differ from the plan. An empty own answer changes nothing. */
export function changesOf(book: SecondYes, picks: Pick<Picks, "offers" | "answers">) {
  const offers = Object.fromEntries(
    book.offers.flatMap((o) => {
      const taken = picks.offers[o.id];
      return taken === undefined || taken === o.taken ? [] : [[o.id, taken]];
    }),
  );
  const answers = Object.fromEntries(
    book.points.flatMap((p) => {
      const said = picks.answers[p.id]?.text.trim();
      return said ? [[p.id, said]] : [];
    }),
  );
  return { offers, answers };
}

export function useChoices(): Choices | null {
  const { id } = useSession();
  const book = useStudio((s) => s.plan?.doc?.book ?? null);
  const hash = useStudio((s) => s.plan?.doc?.hash ?? "");
  const stored = usePicks((s) => s[id]) ?? NONE;
  return useMemo(() => {
    if (!book) return null;
    // a new version has what was sent in it; the look stays picked
    const picks = stored.hash === hash ? stored : { ...NONE, look: stored.look };
    const known = (n: number) => book.looks.some((l) => l.number === n);
    const look = [picks.look, book.picked, book.suggested, book.looks[0]?.number ?? 0].find(known) ?? 0;
    const keep = (patch: Partial<Picks>) => usePicks.setState({ [id]: { ...picks, hash, ...patch } });
    const changed = changesOf(book, picks);
    return {
      look,
      takes: (offer) => picks.offers[offer] ?? book.offers.some((o) => o.id === offer && o.taken),
      answering: (point) => picks.answers[point],
      pickLook: (n) => keep({ look: n }),
      take: (offer, taken) => keep({ offers: { ...picks.offers, [offer]: taken } }),
      answer(point, answer) {
        const answers = { ...picks.answers };
        if (answer) answers[point] = answer;
        else delete answers[point];
        keep({ answers });
      },
      ...changed,
      changes: Object.keys(changed.offers).length + Object.keys(changed.answers).length,
      forget: () => keep({ offers: {}, answers: {} }),
    };
  }, [book, hash, stored, id]);
}

/** Choices can be made: nothing is being written, nothing is approved, and this is not only an example. */
export function useOpenToChoose(readOnly: boolean): boolean {
  return useStudio((s) => !readOnly && !s.approvals.plan && !s.work && !s.failure);
}
