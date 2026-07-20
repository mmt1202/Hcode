import { useState } from "react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { SettingsDataList } from "./SettingsDataList";
import {
  type MigrationGenerateResponse,
  type MigrationPlanResponse,
  type ProjectAnalyzeResponse,
} from "./productSettingsShared";

export function MigrationSettingsPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const sourceRoot = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "";
  const targetProject = (runtime.hcodeSettings?.toolchainWorkspaceRoot ?? sourceRoot) || "harmony-target";
  const [status, setStatus] = useState<string | null>(null);
  const [plan, setPlan] = useState<MigrationPlanResponse | null>(null);
  const [generated, setGenerated] = useState<MigrationGenerateResponse | null>(null);

  async function runPlan() {
    if (!sourceRoot || !targetProject) {
      setStatus("缺少源项目或目标项目路径");
      return;
    }

    setStatus("正在生成迁移规划...");
    try {
      const response = await runtime.planMigration({ sourceRoot, targetProject });
      setPlan(response);
      setGenerated(null);
      setStatus("迁移规划已返回真实结果");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "迁移规划失败");
    }
  }

  async function runGenerate() {
    if (!sourceRoot || !targetProject) {
      setStatus("缺少源项目或目标项目路径");
      return;
    }

    setStatus("正在生成迁移骨架...");
    try {
      const response = await runtime.generateMigration({ sourceRoot, targetProject });
      setGenerated(response);
      setStatus(`迁移骨架已返回真实结果：${response.fileCount} 个文件`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "迁移骨架生成失败");
    }
  }

  return (
    <div className="settings-form-surface">
      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Migration runtime</h2>
            <p>使用真实 sourceRoot / targetProject 生成迁移规划和骨架，不走演示数据。</p>
          </div>
          <div className="settings-button-row">
            <button type="button" disabled={!sourceRoot} onClick={() => void runPlan()}>生成规划</button>
            <button type="button" disabled={!sourceRoot} onClick={() => void runGenerate()}>生成骨架</button>
          </div>
        </header>
        {status ? <p className="integration-note">{status}</p> : null}
      </section>

      <SettingsDataList
        title="Current migration context"
        emptyLabel="当前没有真实迁移上下文。"
        items={[
          {
            id: "source-workspace",
            label: "Source workspace",
            meta: sourceRoot || "选择真实任务后显示源项目路径。",
            status: runtime.selectedThread ? "selected" : "waiting",
            badges: ["workspace"],
          },
          {
            id: "target-project",
            label: "Target project",
            meta: targetProject || "未设置目标项目路径。",
            status: runtime.providerConfig?.valid ? "Provider 已就绪" : "Provider 未配置",
            badges: [runtime.config?.config.model ?? runtime.config?.config.model_provider ?? runtime.selectedThread?.modelProvider ?? "未配置 Provider"],
          },
        ]}
      />

      <SettingsDataList
        title="Migration plan"
        emptyLabel="尚未执行真实迁移规划。"
        items={plan ? [
          {
            id: plan.sourceRoot,
            label: plan.sourceStack,
            meta: plan.summary,
            status: plan.riskLevel,
            details: [
              `Target: ${plan.targetProject}`,
              `Pages: ${plan.pageMappingCount}`,
              `Components: ${plan.componentMappingCount}`,
              `Routes: ${plan.routeMappingCount}`,
              `APIs: ${plan.apiMappingCount}`,
              `State: ${plan.stateMappingCount}`,
              `Resources: ${plan.resourceMappingCount}`,
              `Tasks: ${plan.taskCount}`,
            ],
            badges: plan.risks.slice(0, 4),
          },
        ] : []}
      />

      <SettingsDataList
        title="Generated skeleton files"
        emptyLabel="尚未执行真实迁移骨架生成。"
        items={(generated?.files ?? []).map((file, index) => ({
          id: `${file.targetPath}:${index}`,
          label: file.targetPath,
          meta: file.content.slice(0, 240),
          status: `${file.content.length} chars`,
          badges: ["skeleton", "approval required"],
        }))}
      />
    </div>
  );
}

export function AppGallerySettingsPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const tools = runtime.hcodeSettings?.toolchainReports ?? [];
  const apps = runtime.apps?.data ?? [];
  const projectRoot = runtime.selectedThread?.cwd
    ?? runtime.connection.workspaceRoot
    ?? runtime.hcodeSettings?.toolchainWorkspaceRoot
    ?? "";
  const [analysis, setAnalysis] = useState<ProjectAnalyzeResponse | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function runAnalysis() {
    if (!projectRoot) {
      setStatus("缺少真实项目路径");
      return;
    }

    setStatus("正在执行上架基础分析...");
    try {
      const response = await runtime.analyzeProject({ projectRoot });
      setAnalysis(response);
      setStatus(response.summary);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "上架基础分析失败");
    }
  }

  return (
    <div className="settings-form-surface">
      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>AppGallery review surface</h2>
            <p>基于真实项目分析和本地工具链状态汇总上架检查信号。</p>
          </div>
          <button type="button" disabled={!projectRoot} onClick={() => void runAnalysis()}>基础分析</button>
        </header>
        {status ? <p className="integration-note">{status}</p> : null}
      </section>

      <SettingsDataList
        title="Available local signals"
        emptyLabel="当前没有可用的上架检查信号。"
        items={[
          {
            id: "workspace",
            label: "Workspace",
            meta: runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? runtime.hcodeSettings?.toolchainWorkspaceRoot ?? "未选择真实任务。",
            status: runtime.selectedThread ? "selected" : "waiting",
            badges: ["project"],
          },
          ...tools.map((tool) => ({
            id: tool.tool,
            label: tool.tool,
            meta: (tool.detected?.resolvedPath ?? tool.candidateCommands.join(", ")) || "no candidate",
            status: tool.status,
            badges: ["toolchain"],
          })),
        ]}
      />

      <SettingsDataList
        title="App connectors"
        emptyLabel={runtime.errors["app/list"] ?? "app-server 当前没有返回 app/connector。"}
        items={apps.map((app) => ({
          id: app.id,
          label: app.name,
          meta: app.description ?? app.distributionChannel ?? "app-server app/list",
          status: app.isEnabled ? "enabled" : app.isAccessible ? "accessible" : "disabled",
          details: [
            `Install URL: ${app.installUrl ?? "未返回"}`,
            `Plugins: ${app.pluginDisplayNames.join(", ") || "none"}`,
          ],
          badges: [
            ...(app.labels ? Object.values(app.labels).filter((label): label is string => Boolean(label)).slice(0, 4) : []),
            ...(app.distributionChannel ? [app.distributionChannel] : []),
          ],
        }))}
      />

      <SettingsDataList
        title="AppGallery base analysis"
        emptyLabel="尚未执行真实上架基础分析。"
        items={analysis ? [
          {
            id: analysis.projectRoot,
            label: analysis.projectType,
            meta: analysis.summary,
            status: analysis.isHarmonyProject ? "Harmony project" : "non-Harmony",
            details: [
              `Modules: ${analysis.moduleCount}`,
              `Pages: ${analysis.pageCount}`,
              `Components: ${analysis.componentCount}`,
              `APIs: ${analysis.apiFileCount}`,
              `Resources: ${analysis.resourceDirCount}`,
              `Risks: ${analysis.risks.join("；") || "none"}`,
            ],
            badges: ["hcodeProject/analyze", ...analysis.recommendations.slice(0, 3)],
          },
        ] : []}
      />
    </div>
  );
}
