import { GitBranch, ShieldCheck, SquareTerminal } from "lucide-react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { selectBotPlatformStats } from "../bots/botIntegrationModels";
import { desktopRuntimeSummary } from "../hcode/desktopRuntimeLabels";

export function EnvironmentCard({ runtime }: { runtime: AppServerRuntimeController }) {
  const thread = runtime.selectedThread;
  const desktopRuntime = runtime.connection.desktopRuntime;
  const toolchainSummary = runtime.hcodeSettings?.toolchainSummary ?? "工具链未返回";
  const botStats = selectBotPlatformStats(runtime.botStatus?.connections);
  const botStatus = runtime.botStatus
    ? `${botStats.readyPlatforms}/${botStats.totalPlatforms} 已就绪 · ${botStats.configuredCredentials}/${botStats.totalPlatforms} 已配置凭证`
    : runtime.botConfig?.exists
      ? `${runtime.botConfig.connectionCount} 个机器人配置`
      : "机器人未配置";
  const providerLabel = thread?.modelProvider ?? runtime.config?.config.model_provider ?? "未配置 Provider";
  const runtimeLabel = desktopRuntime ? desktopRuntimeSummary(desktopRuntime) : runtime.connection.status;
  const workspaceLabel = thread?.cwd
    ?? runtime.connection.workspaceRoot
    ?? runtime.hcodeSettings?.toolchainWorkspaceRoot
    ?? "未连接";

  return (
    <section className="environment-card" aria-label="环境信息">
      <span>
        <SquareTerminal size={14} /> {workspaceLabel}
      </span>
      <span>
        <GitBranch size={14} /> {providerLabel}
      </span>
      <span>
        <ShieldCheck size={14} /> {runtimeLabel}
      </span>
      <span>{toolchainSummary}</span>
      <span>{botStatus}</span>
    </section>
  );
}
