import { useMemo } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";

export const PLAN_VIEWS = ["map", "list", "journeys", "data", "access", "files"] as const;
export type PlanView = (typeof PLAN_VIEWS)[number];

/** What of the plan is open. All of it is in the address: links, Back and a refresh keep it. */
export interface PlanPlace {
  view: PlanView;
  /** The screen that is open over the view. */
  screen: string | null;
  /** The journey picked in the journeys view, and the step the person walks at, from 1. */
  journey: string | null;
  step: number | null;
  file: string | null;
}

const KEYS = ["view", "screen", "journey", "step", "file"] as const;

export function readPlace(q: URLSearchParams): PlanPlace {
  const step = Number(q.get("step"));
  return {
    view: PLAN_VIEWS.find((v) => v === q.get("view")) ?? "map",
    screen: q.get("screen"),
    journey: q.get("journey"),
    step: Number.isInteger(step) && step > 0 ? step : null,
    file: q.get("file"),
  };
}

/** The search part of the address for a place; everything else in it stays. */
export function writePlace(q: URLSearchParams, place: PlanPlace): string {
  const next = new URLSearchParams(q);
  for (const key of KEYS) {
    const value = key === "view" && place.view === "map" ? null : place[key];
    if (value === null) next.delete(key);
    else next.set(key, String(value));
  }
  const text = next.toString();
  return text ? `?${text}` : "";
}

/** Marks an address that was opened from inside the page: leaving it is going back. */
const OPENED = { opened: "plan" };

export interface PlanNavigation {
  place: PlanPlace;
  /** Opens something; Back returns to where the person was. */
  open: (to: Partial<PlanPlace>) => void;
  /** Goes on inside what is open (the next screen, the next step): no new entry for Back. */
  turn: (to: Partial<PlanPlace>) => void;
  /** Leaves what is open: back when it was opened here, else the address without it. */
  close: (to: Partial<PlanPlace>) => void;
}

export function usePlanPlace(): PlanNavigation {
  const [q] = useSearchParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const inside = (state as typeof OPENED | null)?.opened === OPENED.opened;
  return useMemo(() => {
    const place = readPlace(q);
    const go = (to: Partial<PlanPlace>, replace: boolean) =>
      void navigate(
        { search: writePlace(q, { ...place, ...to }) },
        { replace, preventScrollReset: true, state: replace && !inside ? null : OPENED },
      );
    return {
      place,
      open: (to) => go(to, false),
      turn: (to) => go(to, true),
      close: (to) => (inside ? void navigate(-1) : go(to, true)),
    };
  }, [q, navigate, inside]);
}
