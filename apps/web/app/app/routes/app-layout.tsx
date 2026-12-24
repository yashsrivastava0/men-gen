import { useEffect } from "react";
import { Outlet, PrefetchPageLinks } from "react-router";
import { TellTurns } from "~/components/projects/TellMe";
import { SavingNote } from "~/components/situations/SavingNote";
import { SignInAgain, useSignedInArea } from "~/components/situations/SignInAgain";
import { useUi } from "~/state/ui";

/** The signed-in area: the workspace and the projects list. */
export default function AppLayout() {
  const setSceneMode = useUi((s) => s.setSceneMode);
  useEffect(() => setSceneMode("workspace"), [setSceneMode]);
  const area = useSignedInArea();
  if (area === "leaving") return null;
  return (
    <>
      <Outlet />
      <SavingNote />
      <TellTurns />
      {area === "over" && <SignInAgain />}
      {/* a project and the settings also open when the connection is lost in the meantime */}
      <PrefetchPageLinks page="/app/p/any/questions" />
      <PrefetchPageLinks page="/app/settings" />
    </>
  );
}
