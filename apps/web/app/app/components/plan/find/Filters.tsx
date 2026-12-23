import { Menu } from "@base-ui/react/menu";
import { Check, ChevronDown, X } from "lucide-react";
import { type ComponentProps, useMemo } from "react";
import { IconButton } from "~/components/ui/Button";
import { MENU_ITEM, POPUP } from "~/components/ui/Tip";
import { cn } from "~/lib/cn";
import { count } from "~/session/wording";
import type { PlanIndex } from "../planIndex";
import { ALL, type Filter, litBy } from "./find";

/** From this many screens on it helps to see only a part of them. */
const WORTH = 20;

export const needsFilters = (index: PlanIndex) => index.screens.length > WORTH;

/**
 * Whose screens stay lit on the map: those of one kind of user, or what was added after the research. The
 * rest steps back and stays where it is, so the map is still the same map.
 */
export function Filters({
  index,
  filter,
  onChange,
}: {
  index: PlanIndex;
  filter: Filter;
  onChange: (filter: Filter) => void;
}) {
  const many = useMemo(
    () => ({
      roles: index.roles.map((r) => litBy(index, { roleId: r.id, research: false })?.size ?? 0),
      research: litBy(index, { roleId: null, research: true })?.size ?? 0,
    }),
    [index],
  );
  const role = index.roles.find((r) => r.id === filter.roleId);
  const lit = litBy(index, filter);
  const what = [role?.name, filter.research && "added after the research"].filter(Boolean).join(", ");
  return (
    <div className="paper flex items-center rounded-full p-0.5 shadow-[var(--paper-lift)]">
      <Menu.Root>
        <Menu.Trigger className="t-mark flex h-9 items-center whitespace-nowrap gap-1.5 rounded-full pr-2.5 pl-3.5 text-ink hover:bg-hover focus-visible:rounded-full data-[popup-open]:bg-hover">
          {lit ? (
            <>
              {what}
              <span className="tabular font-[500] text-ink-faint">{count(lit.size, "screen")}</span>
            </>
          ) : (
            "Whose screens"
          )}
          <ChevronDown className="h-4 w-4 shrink-0 text-ink-faint" aria-hidden="true" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner side="top" align="start" sideOffset={10} collisionPadding={12} className="z-[70]">
            <Menu.Popup
              className={cn(
                POPUP,
                "scrollbar-soft max-h-[min(var(--available-height),520px)] w-72 max-w-[calc(100vw-24px)] overflow-y-auto p-1.5",
              )}
            >
              {/* first, because a long list of roles goes on below the edge */}
              {many.research > 0 && (
                <>
                  <Menu.CheckboxItem
                    checked={filter.research}
                    onCheckedChange={(research) => onChange({ ...filter, research })}
                    closeOnClick
                    className={cn(MENU_ITEM, "group")}
                  >
                    <Mark />
                    <span className="min-w-0 flex-1">Added after the research</span>
                    <span className="t-small tabular text-ink-faint">{many.research}</span>
                  </Menu.CheckboxItem>
                  <Menu.Separator className="mx-3 my-1.5 h-px bg-line" />
                </>
              )}
              <Menu.RadioGroup
                value={filter.roleId}
                onValueChange={(roleId: string | null) => onChange({ ...filter, roleId })}
              >
                <Choice value={null} number={index.screens.length}>
                  Everyone
                </Choice>
                {index.roles.map((r, i) => (
                  <Choice key={r.id} value={r.id} number={many.roles[i] ?? 0} disabled={!many.roles[i]}>
                    {r.name}
                  </Choice>
                ))}
              </Menu.RadioGroup>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
      {lit && (
        <IconButton label="Show all screens again" onClick={() => onChange(ALL)}>
          <X className="h-4 w-4" />
        </IconButton>
      )}
    </div>
  );
}

const Choice = ({
  number,
  children,
  ...rest
}: ComponentProps<typeof Menu.RadioItem> & { number: number }) => (
  <Menu.RadioItem {...rest} closeOnClick className={cn(MENU_ITEM, "group")}>
    <Mark />
    <span className="min-w-0 flex-1 truncate">{children}</span>
    <span className="t-small tabular text-ink-faint">{number}</span>
  </Menu.RadioItem>
);

const Mark = () => (
  <Check
    className="h-4 w-4 shrink-0 text-tone-ink opacity-0 group-data-[checked]:opacity-100"
    aria-hidden="true"
  />
);
