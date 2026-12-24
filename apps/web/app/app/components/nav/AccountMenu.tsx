import { LogOut, PanelsTopLeft, Plus, Settings2 } from "lucide-react";
import { useNavigate } from "react-router";
import { MenuButton, type MenuEntry } from "~/components/ui/MenuButton";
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
  const entries: MenuEntry[] = [
    { label: "My projects", icon: PanelsTopLeft, onPick: () => navigate("/app") },
    { label: "New app", icon: Plus, onPick: () => navigate("/") },
    { label: "Settings", icon: Settings2, onPick: () => navigate("/app/settings") },
    {
      label: "Sign out",
      icon: LogOut,
      apart: true,
      onPick: () => {
        signOut();
        navigate("/");
      },
    },
  ];
  return (
    <MenuButton
      entries={entries}
      head={
        <div className="px-3 pt-2 pb-2.5">
          <p className="t-label">{userName}</p>
          <p className="t-small text-ink-faint">Example account, saved in this browser</p>
        </div>
      }
      className={cn(
        "grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[var(--color-navy)] text-[12px] font-[700] text-white ring-2 ring-white/60 transition-[box-shadow,transform] duration-200 hover:ring-white/90 focus-visible:rounded-full active:scale-95 data-[popup-open]:ring-white/90",
        className,
      )}
    >
      <span>
        {initials}
        <span className="sr-only">, your account</span>
      </span>
    </MenuButton>
  );
}
