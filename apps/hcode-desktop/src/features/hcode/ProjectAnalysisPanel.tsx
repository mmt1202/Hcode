import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { selectBotPlatformStats } from "../bots/botIntegrationModels";

export function ProjectAnalysisPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const thread = runtime.selectedThread;
  const botStats = selectBotPlatformStats(runtime.botStatus?.connections);

  return (
    <section className="hcode-panel">
      <h3>项目分析</h3>
      <dl>
        <div><dt>CWD</dt><dd>{thread?.cwd ?? "未选择真实线程"}</dd></div>
        <div><dt>线程状态</dt><dd>{thread?.status ?? "unknown"}</dd></div>
        <div><dt>Provider</dt><dd>{thread?.modelProvider ?? runtime.config?.config.model_provider ?? "unknown"}</dd></div>
        <div><dt>配置层</dt><dd>{runtime.config?.layers?.length ?? 0}</dd></div>
        <div><dt>HCode providers</dt><dd>{runtime.hcodeSettings?.providerCount ?? runtime.providerConfig?.providerCount ?? 0}</dd></div>
        <div><dt>Secrets</dt><dd>{runtime.hcodeSettings?.secretCount ?? runtime.secrets?.secrets.length ?? 0}</dd></div>
        <div><dt>Bot readiness</dt><dd>{botStats.readyPlatforms}/{botStats.totalPlatforms}</dd></div>
        <div><dt>Bot credentials</dt><dd>{botStats.configuredCredentials}/{botStats.totalPlatforms}</dd></div>
      </dl>
      <p>这里显示来自真实 app-server 的线程、配置和 HCode settings 汇总；项目深度分析通过 hcodeProject/analyze 接入。</p>
    </section>
  );
}
