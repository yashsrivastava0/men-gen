import { Menu } from "@base-ui/react/menu";
import { LogOut, PanelsTopLeft, Plus, Settings2 } from "lucide-react";
import { useNavigate } from "react-router";
import { MENU_ITEM, POPUP } from "~/components/ui/Tip";
import { cn } from "~/lib/cn";
import { useUi } from "~/state/ui";

/** The person's initials at the top right, and what belongs to their account. */
export function AccountMenu({ className }: { className?: string }) {
  const userName = useUi((s) => s.userName) || "You";
  const signOut = useUi((s) => s.signOut);
  const navigate = useNavigate();
  const initials =
    userName
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "Y";
  return (
    <Menu.Root>
      <Menu.Trigger
        className={cn(
          "grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--color-navy)] text-[12px] font-[700] text-white ring-2 ring-white/60 transition-[box-shadow,transform] duration-200 hover:ring-white/90 focus-visible:rounded-full active:scale-95 data-[popup-open]:ring-white/90",
          className,
        )}
      >
        <span>
          {initials}
          <span className="sr-only">, your account</span>
        </span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={10} align="end" className="z-[70]">
          <Menu.Popup className={cn(POPUP, "min-w-56 p-1.5")}>
            <div className="px-3 pt-2 pb-2.5">
              <p className="t-label">{userName}</p>
              <p className="t-small text-ink-faint">Example account, saved in this browser</p>
            </div>
            <Menu.Item onClick={() => navigate("/app")} className={MENU_ITEM}>
              <PanelsTopLeft className="h-4 w-4" /> My projects
            </Menu.Item>
            <Menu.Item onClick={() => navigate("/")} className={MENU_ITEM}>
              <Plus className="h-4 w-4" /> New app
            </Menu.Item>
            <Menu.Item onClick={() => navigate("/app/settings")} className={MENU_ITEM}>
              <Settings2 className="h-4 w-4" /> Settings
            </Menu.Item>
            <Menu.Separator className="mx-3 my-1 h-px bg-line" />
            <Menu.Item
              onClick={() => {
                signOut();
                navigate("/");
              }}
              className={MENU_ITEM}
            >
              <LogOut className="h-4 w-4" /> Sign out
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
