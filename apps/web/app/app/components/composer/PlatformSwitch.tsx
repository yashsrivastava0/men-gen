import { PLATFORM_LABEL, type Platform } from "~/components/phone/types";
import { cn } from "~/lib/cn";
import { useUi } from "~/state/ui";

const PLATFORMS: readonly Platform[] = ["ios", "android"];

/**
 * V3's iPhone / Android switch: which phone the previews picture. The choice is saved in this
 * browser and shared by the homepage and the workspace. The app inside the phone is the same.
 */
export function PlatformSwitch({ className }: { className?: string }) {
  const platform = useUi((s) => s.platform);
  const setPlatform = useUi((s) => s.setPlatform);
  return (
    <fieldset className={cn("platform-switch switch-track", className)} aria-label="Phone to preview">
      {PLATFORMS.map((p) => (
        <button
          key={p}
          type="button"
          aria-pressed={platform === p}
          className={cn("platform-option", platform === p && "switch-on")}
          onClick={() => setPlatform(p)}
        >
          {PLATFORM_LABEL[p]}
        </button>
      ))}
    </fieldset>
  );
}
