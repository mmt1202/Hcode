import { useMemo, useState } from "react";
import type { HcodeMigrationPlanResponse } from "../../generated/app-server/v2/HcodeMigrationPlanResponse";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

export function MigrationPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const thread = runtime.selectedThread;
  const sourceRoot = thread?.cwd ?? runtime.connection.codexHome ?? "";
  const targetProject = useMemo(
    () => (runtime.hcodeSettings?.toolchainWorkspaceRoot ?? sourceRoot) || "harmony-target",
    [runtime.hcodeSettings?.toolchainWorkspaceRoot, sourceRoot],
  );
  const [result, setResult] = useState<HcodeMigrationPlanResponse | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function runPlan() {
    if (!sourceRoot || !targetProject) {
      setStatus("缺少源项目或目标项目路径");
      return;
    }

    setStatus("正在调用 hcodeMigration/plan...");
    try {
      const response = await runtime.planMigration({ sourceRoot, targetProject });
      setResult(response);
      setStatus("迁移规划已返回真实结果");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "迁移规划失败");
    }
  }

  return (
    <div className="workspace-page migration-page">
      <header className="workspace-page-header">
        <div>
          <h2>迁移复刻</h2>
          <p>Android、React Native、Flutter、小程序、Web/H5 源项目识别和 Harmony 目标映射，写入必须经过 approval。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{sourceRoot || "no workspace"}</span>
          <button type="button" className="workspace-action-button" onClick={() => void runPlan()}>
            生成规划
          </button>
        </div>
      </header>

      {status ? <p className="integration-note">{status}</p> : null}

      <SettingsDataList
        title="Current migration context"
        emptyLabel="当前没有真实迁移上下文。"
        items={[
          {
            id: "source-workspace",
            label: "Source workspace",
            meta: sourceRoot || "选择真实线程后显示源项目路径。",
            status: thread ? "selected" : "waiting",
            badges: ["workspace"],
          },
          {
            id: "target-project",
            label: "Target project",
            meta: targetProject || "未设置目标项目路径。",
            status: runtime.providerConfig?.valid ? "provider ready" : "pending config",
            badges: [runtime.config?.config.model ?? runtime.config?.config.model_provider ?? thread?.modelProvider ?? "provider unknown"],
          },
        ]}
      />

      <SettingsDataList
        title="Migration plan"
        emptyLabel="尚未执行真实迁移规划。"
        items={result ? [
          {
            id: result.sourceRoot,
            label: result.sourceStack,
            meta: result.summary,
            status: result.riskLevel,
            details: [
              `Target: ${result.targetProject}`,
              `Pages: ${result.pageMappingCount}`,
              `Components: ${result.componentMappingCount}`,
              `Routes: ${result.routeMappingCount}`,
              `APIs: ${result.apiMappingCount}`,
              `State: ${result.stateMappingCount}`,
              `Resources: ${result.resourceMappingCount}`,
              `Tasks: ${result.taskCount}`,
            ],
            badges: result.risks.slice(0, 4),
          },
        ] : []}
      />
    </div>
  );
}
