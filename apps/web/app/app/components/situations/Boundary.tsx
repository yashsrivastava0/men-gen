import { CircleAlert } from "lucide-react";
import { Component, type ReactNode, useState } from "react";
import { usePage } from "~/components/studio/desk";
import { Button } from "~/components/ui/Button";
import { stepIndex } from "~/session/reducer";
import { useStudio } from "~/session/session";
import { STEP_LABEL } from "~/session/wording";
import { Line } from "./Line";

interface Props {
  /** The step on the page: another one starts without the error. */
  at: string;
  instead: (again: () => void) => ReactNode;
  children: ReactNode;
}

/** One broken part of a project's page stays one broken part: everything around it can still be used. */
class Boundary extends Component<Props, { broken: boolean; at: string }> {
  override state = { broken: false, at: this.props.at };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  static getDerivedStateFromProps(props: Props, state: { at: string }) {
    return props.at === state.at ? null : { at: props.at, broken: false };
  }

  override render() {
    return this.state.broken
      ? this.props.instead(() => this.setState({ broken: false }))
      : this.props.children;
  }
}

/** Around the stage of a step. */
export function StageBoundary({ children }: { children: ReactNode }) {
  const { step } = usePage();
  // how often it was tried again is counted out here, where it outlives the broken part
  const [tries, setTries] = useState(0);
  return (
    <Boundary
      at={step}
      instead={(again) => (
        <BrokenStage
          tries={tries}
          onAgain={() => {
            setTries(tries + 1);
            again();
          }}
        />
      )}
    >
      {children}
    </Boundary>
  );
}

/** Around what a step brings to the conversation and under it. */
export function PartBoundary({ children }: { children: ReactNode }) {
  const { step } = usePage();
  return (
    <Boundary
      at={step}
      instead={(again) => (
        <Line
          loud
          tone="bad"
          icon={CircleAlert}
          title="This part cannot be shown"
          text="Something went wrong on our side. Your project is saved."
          action={
            <Button size="sm" onClick={again}>
              Show it again
            </Button>
          }
        />
      )}
    >
      {children}
    </Boundary>
  );
}

function BrokenStage({ tries, onAgain }: { tries: number; onAgain: () => void }) {
  const { step, narrow } = usePage();
  const further = useStudio((s) => stepIndex(s.step) > stepIndex(step));
  return (
    <div className="grid h-full place-items-center p-3 md:p-4">
      <section role="alert" className="paper sheet w-full max-w-[460px] px-7 py-7">
        <h1 className="t-page text-balance">{STEP_LABEL[step]} cannot be shown</h1>
        <p className="t-body mt-2 text-pretty text-ink-soft">
          Something went wrong on our side, not on yours. Your project is saved, and{" "}
          {narrow ? "you can still open the conversation" : "the conversation beside this still works"}
          {further ? ", like every other step." : "."}
        </p>
        <Button look="tone" className="mt-5" onClick={tries === 0 ? onAgain : () => window.location.reload()}>
          {tries === 0 ? "Show it again" : "Load the page again"}
        </Button>
      </section>
    </div>
  );
}
