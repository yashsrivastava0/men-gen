import { CloudOff, HardDrive, SendHorizontal } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Button, buttonClass } from "~/components/ui/Button";
import { tryKeeping, useKeeping } from "~/lib/keep";
import { useOnline } from "~/lib/online";
import { useLink, useSession, useUnsent } from "~/session/session";
import { refusalOf } from "~/session/trouble";
import { Line } from "./Line";

/**
 * What stands in the way of the whole project, above what is going on in it. One message at a time, the
 * one that matters most: work that is not saved, no connection, something that was not taken.
 */
export function Strip() {
  const keeping = useKeeping((s) => s.state);
  const link = useLink();
  const unsent = useUnsent();
  if (keeping !== "ok") return <NotSaved state={keeping} />;
  if (link === "offline") return <NoConnection />;
  if (unsent) return <NotTaken key={unsent.at} {...refusalOf(unsent.code, unsent.text)} />;
  return null;
}

export const SAVING = {
  full: {
    title: "Your last changes are not saved",
    text: "There is no room left in this browser. Nothing is lost while this page is open. Delete a project you no longer need, and everything is saved again.",
  },
  blocked: {
    title: "This browser saves nothing here",
    text: "You can go on, but when you close or reload the page, this project is gone. Allow this site to store data, then check again.",
  },
} as const;

function NotSaved({ state }: { state: keyof typeof SAVING }) {
  return (
    <Line
      loud
      icon={HardDrive}
      {...SAVING[state]}
      action={
        state === "full" ? (
          <Link to="/app" className={buttonClass("paper", "sm")}>
            Go to your projects
          </Link>
        ) : (
          <CheckAgain />
        )
      }
    />
  );
}

export function CheckAgain() {
  const [still, setStill] = useState(false);
  return (
    <>
      <Button size="sm" onClick={() => setStill(!tryKeeping())}>
        Check again
      </Button>
      {still && (
        <span role="status" className="t-small self-center text-ink-soft">
          Still blocked
        </span>
      )}
    </>
  );
}

function NoConnection() {
  const online = useOnline();
  return (
    <Line
      icon={CloudOff}
      title={online ? "Mobigen is not answering" : "You are offline"}
      text={
        online
          ? "We keep trying. What you did is saved, and what you type stays here."
          : "What you did is saved, and what you type stays here. It goes on by itself when you are back online."
      }
    />
  );
}

function NotTaken({ title, text, again: sendable }: ReturnType<typeof refusalOf>) {
  const session = useSession();
  const [busy, setBusy] = useState(false);
  const again = async () => {
    setBusy(true);
    await session.sendAgain();
    setBusy(false);
  };
  return (
    <Line
      loud
      icon={SendHorizontal}
      title={title}
      text={text}
      action={
        sendable && (
          <Button size="sm" busy={busy} onClick={() => void again()}>
            Send it again
          </Button>
        )
      }
    />
  );
}
