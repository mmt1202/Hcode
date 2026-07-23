import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { HcodeLifecycleRequest } from "../hcode/lifecycleTypes";
import { ComposerOrchestrator } from "./ComposerOrchestrator";
import { GoalDock } from "./GoalDock";

export function Composer({ disabled, modelLabel, onRunLifecycle, onSend, runtime }: {
  disabled?: boolean;
  modelLabel: string;
  onRunLifecycle: (request: HcodeLifecycleRequest) => Promise<string>;
  onSend: (text: string) => Promise<void>;
  runtime: AppServerRuntimeController;
}) {
  return <>
    <GoalDock runtime={runtime} />
    <ComposerOrchestrator
      disabled={disabled}
      modelLabel={modelLabel}
      onRunLifecycle={onRunLifecycle}
      onSend={onSend}
      runtime={runtime}
    />
  </>;
}
