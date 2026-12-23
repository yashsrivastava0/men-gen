import { ChevronDown, ChevronUp, GripVertical } from "lucide-react";
import { Reorder, useDragControls } from "motion/react";
import { useState } from "react";
import { IconButton } from "~/components/ui/Button";
import { cn } from "~/lib/cn";
import { SPRING } from "~/lib/motion";
import {
  movePick,
  ownWords,
  pickedIds,
  rankList,
  togglePick,
  withOwnWords,
  withRank,
} from "~/session/answers";
import type { CardOption } from "~/session/types";
import type { AnswerProps } from "./Question";
import { AnswerText, LIST, Mark, OwnWords, ROW } from "./rows";

/**
 * A ranking. The list is the order: a tap gives an answer the next number and moves it up to the ones
 * that have one; from there it can be dragged by its handle, or moved with the two small buttons.
 */
export function Ranking({ card, answer, onAnswer, onEnter }: AnswerProps) {
  const ranked = pickedIds(card, answer);
  const shown = rankList(card, answer);
  const [said, setSaid] = useState("");
  const options = new Map(card.options.map((o) => [o.id, o]));
  const move = (o: CardOption, to: number) => {
    onAnswer(withRank(answer, movePick(ranked, o.id, to)));
    setSaid(`${o.label} is number ${to + 1} now.`);
  };
  return (
    <>
      <div className={LIST}>
        <Reorder.Group
          as="ol"
          axis="y"
          values={shown}
          // dropped among the ones without a number it stays the last with one
          onReorder={(next: string[]) =>
            onAnswer(
              withRank(
                answer,
                next.filter((id) => ranked.includes(id)),
              ),
            )
          }
        >
          {shown.map((id, i) => {
            const option = options.get(id);
            return (
              option && (
                <RankRow
                  key={id}
                  option={option}
                  place={i}
                  of={ranked.length}
                  first={i === 0}
                  onPick={() => onAnswer(togglePick(card, answer, id))}
                  onMove={(to) => move(option, to)}
                />
              )
            );
          })}
        </Reorder.Group>
        {card.allowOther && (
          <div className="border-t border-line">
            <OwnWords
              text={ownWords(answer)}
              onText={(text) => onAnswer(withOwnWords(card, answer, text))}
              onEnter={onEnter}
            />
          </div>
        )}
      </div>
      <p role="status" className="sr-only">
        {said}
      </p>
    </>
  );
}

function RankRow({
  option: o,
  place,
  of,
  first,
  onPick,
  onMove,
}: {
  option: CardOption;
  /** Its place in the list; it has a number while that is below `of`. */
  place: number;
  of: number;
  first: boolean;
  onPick: () => void;
  onMove: (to: number) => void;
}) {
  const drag = useDragControls();
  const on = place < of;
  return (
    <Reorder.Item
      as="li"
      value={o.id}
      layout="position"
      dragListener={false}
      dragControls={drag}
      transition={{ layout: SPRING.settle }}
      whileDrag={{ borderRadius: 13, boxShadow: "var(--paper-lift)" }}
      className={cn(
        "group/row relative flex items-center",
        !first && "border-t border-line",
        on ? "bg-tone-tint" : "bg-row",
      )}
    >
      <button
        type="button"
        data-answer=""
        aria-pressed={on}
        onClick={onPick}
        className={cn(
          ROW,
          "min-w-0 flex-1 focus-visible:z-10 focus-visible:rounded-[13px] focus-visible:outline-offset-[-3px]",
          on ? "pr-1" : "hover:bg-hover",
        )}
      >
        <RankMark place={place} on={on} />
        <AnswerText label={o.label} description={o.description} />
        {on && <span className="sr-only">, number {place + 1}</span>}
      </button>
      {on && (
        <span className="flex shrink-0 items-center pr-1.5">
          <span className="flex opacity-0 transition-opacity duration-150 group-focus-within/row:opacity-100 group-hover/row:opacity-100 pointer-coarse:w-0 pointer-coarse:overflow-clip">
            <IconButton
              label={`Move ${o.label} up`}
              size={28}
              tip={false}
              disabled={place === 0}
              onClick={() => onMove(place - 1)}
            >
              <ChevronUp className="h-4 w-4" />
            </IconButton>
            <IconButton
              label={`Move ${o.label} down`}
              size={28}
              tip={false}
              disabled={place === of - 1}
              onClick={() => onMove(place + 1)}
            >
              <ChevronDown className="h-4 w-4" />
            </IconButton>
          </span>
          <span
            aria-hidden="true"
            onPointerDown={(e) => {
              e.preventDefault();
              drag.start(e);
            }}
            className="grid h-9 w-7 cursor-grab touch-none place-items-center text-ink-faint select-none active:cursor-grabbing"
          >
            <GripVertical className="h-4 w-4" />
          </span>
        </span>
      )}
    </Reorder.Item>
  );
}

/** With a number of its own the mark is filled; before, it shows the key that gives it one. */
const RankMark = ({ place, on }: { place: number; on: boolean }) =>
  on ? (
    <span
      aria-hidden="true"
      className="tabular grid h-6 w-6 shrink-0 place-items-center rounded-full bg-tone text-[12px] leading-none font-[700] text-on-tone"
    >
      {place + 1}
    </span>
  ) : (
    <Mark n={place + 1} on={false} />
  );
