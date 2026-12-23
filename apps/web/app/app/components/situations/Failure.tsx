import { CircleAlert, RotateCcw } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { usePage } from "~/components/studio/desk";
import { Button } from "~/components/ui/Button";
import { startProject } from "~/session/projects";
import { useSend, useStudio } from "~/session/session";
import { troubleOf } from "~/session/trouble";
import type { ProjectState } from "~/session/types";
import { Line } from "./Line";

/** Our side could not finish something. It stands where the work stood. */
export function Failure({ failure }: { failure: NonNullable<ProjectState["failure"]> }) {
  const { readOnly } = usePage();
  const { title, text, way } = troubleOf(failure);
  return (
    <Line
      loud
      tone="bad"
      icon={CircleAlert}
      title={title}
      text={text}
      action={!readOnly && (way === "retry" ? <Again /> : way === "restart" && <Restart />)}
    />
  );
}

function Again() {
  const send = useSend();
  const [busy, setBusy] = useState(false);
  const again = async () => {
    setBusy(true);
    await send({ type: "retry" });
    setBusy(false);
  };
  return (
    <Button size="sm" look="tone" busy={busy} onClick={() => void again()}>
      {!busy && <RotateCcw className="h-4 w-4" aria-hidden="true" />} Try again
    </Button>
  );
}

/** This project cannot go on: the same idea begins again in a new one. The old one stays in the list. */
function Restart() {
  const idea = useStudio((s) => s.idea);
  const navigate = useNavigate();
  if (!idea) return null;
  return (
    <Button size="sm" look="tone" onClick={() => void navigate(`/app/p/${startProject(idea)}`)}>
      Start again with this idea
    </Button>
  );
}
