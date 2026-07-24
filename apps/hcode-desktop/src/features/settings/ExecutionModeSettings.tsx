import { ChoiceCards } from "../../ui/select";
import {
  EXECUTION_MODES,
  executionModeDefinition,
  resolveExecutionMode,
  type ExecutionModeId,
} from "../composer/composerOrchestration";
import type { DesktopUserSettings } from "./desktopSettings";

export function executionModeFromGeneral(settings: DesktopUserSettings["general"]): ExecutionModeId {
  return resolveExecutionMode(settings.approvalPolicy, settings.sandboxMode);
}

export function applyExecutionModeToGeneral(
  general: DesktopUserSettings["general"],
  mode: ExecutionModeId,
): DesktopUserSettings["general"] {
  const definition = executionModeDefinition(mode);
  return {
    ...general,
    approvalPolicy: definition.approvalPolicy,
    sandboxMode: definition.sandboxMode,
  };
}

export function ExecutionModePicker({
  value,
  onChange,
  ariaLabel = "执行模式",
}: {
  value: ExecutionModeId;
  onChange: (value: ExecutionModeId) => void;
  ariaLabel?: string;
}) {
  return (
    <div className="settings-execution-mode-picker" data-setting-id="permissions.executionMode" tabIndex={-1}>
      <ChoiceCards
        ariaLabel={ariaLabel}
        value={value}
        onChange={(next) => onChange(next as ExecutionModeId)}
        options={EXECUTION_MODES.map((mode) => ({
          value: mode.id,
          label: mode.label,
          description: mode.description,
          badge: mode.id === "ask" ? "推荐" : mode.id === "full" ? "高风险" : mode.id === "auto" ? "自动" : "安全",
          tone: mode.risk === "safe" ? "safe" : mode.risk === "danger" ? "danger" : "default",
        }))}
      />
      <div className="settings-execution-mode-summary">
        <span>审批</span>
        <strong>{executionModeDefinition(value).approvalPolicy}</strong>
        <span>文件访问</span>
        <strong>{executionModeDefinition(value).sandboxMode}</strong>
      </div>
    </div>
  );
}
