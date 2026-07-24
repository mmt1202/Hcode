import { ChoiceCards } from "../../ui/select";
import {
  EXECUTION_MODES,
  executionModeDefinition,
  resolveExecutionMode,
  type ExecutionModeId,
} from "../composer/composerOrchestration";
import type { DesktopUserSettings } from "./desktopSettings";

const approvalLabels: Record<DesktopUserSettings["general"]["approvalPolicy"], string> = {
  untrusted: "始终询问",
  "on-request": "风险时询问",
  never: "自动审批",
};

const sandboxLabels: Record<DesktopUserSettings["general"]["sandboxMode"], string> = {
  "read-only": "只读",
  "workspace-write": "工作区可写",
  "danger-full-access": "完全访问",
};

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
  disabled = false,
}: {
  value: ExecutionModeId;
  onChange: (value: ExecutionModeId) => void;
  ariaLabel?: string;
  disabled?: boolean;
}) {
  const definition = executionModeDefinition(value);
  return (
    <div className="settings-execution-mode-picker" data-setting-id="permissions.executionMode" tabIndex={-1}>
      <ChoiceCards
        ariaLabel={ariaLabel}
        disabled={disabled}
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
        <strong>{approvalLabels[definition.approvalPolicy]}</strong>
        <span>文件访问</span>
        <strong>{sandboxLabels[definition.sandboxMode]}</strong>
      </div>
    </div>
  );
}
