import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { PromptBox } from "~/components/composer/PromptBox";
import { HOME_SCENARIO } from "~/demo";
import { useProjects } from "~/demo/projects";

/**
 * The compact prompt for a new app, over the projects page. It makes the project and goes
 * straight to its workspace (as the homepage box does), so the page the view transition
 * captures already holds the workspace and its phone.
 */
export function NewAppDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const navigate = useNavigate();
  const [value, setValue] = useState("");

  const submit = (idea: string) => {
    const id = useProjects.getState().create(idea);
    onOpenChange(false);
    navigate(`/app/p/${id}`, { viewTransition: true });
  };

  return (
    <Dialog.Root open={open} onOpenChange={(v) => onOpenChange(v)}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-[var(--color-navy)]/25 backdrop-blur-[3px] transition-opacity duration-300 ease-[var(--ease-glide)] data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Viewport className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto px-4 pt-[max(72px,14vh)] pb-6">
          <Dialog.Popup className="glass glass-strong relative w-full max-w-[620px] rounded-[var(--radius-glass)] p-5 transition-[opacity,transform] duration-300 ease-[var(--ease-glide)] data-[ending-style]:translate-y-2 data-[ending-style]:opacity-0 data-[starting-style]:translate-y-3 data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0 sm:p-6">
            <Dialog.Title className="pr-10 text-[22px] leading-tight font-[690] tracking-[-0.028em]">
              What should your app do?
            </Dialog.Title>
            <Dialog.Description className="mt-1.5 text-[15px] leading-[1.5] text-[var(--ink-soft)]">
              Describe it in a sentence or two. We'll ask a few questions next, and nothing is built before
              you approve the plan.
            </Dialog.Description>
            <PromptBox
              value={value}
              onChange={setValue}
              onSubmit={submit}
              placeholder={HOME_SCENARIO.idea}
              label="Describe your new app"
              autoFocus
              className="mt-5"
            />
            <Dialog.Close
              aria-label="Close"
              className="absolute top-3.5 right-3.5 grid h-9 w-9 place-items-center rounded-full text-[var(--ink-soft)] transition-colors hover:bg-[var(--field)] hover:text-[var(--ink)]"
            >
              <X className="h-[18px] w-[18px]" strokeWidth={2} />
            </Dialog.Close>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
