import { ClipboardCheck, SearchCode } from "lucide-react";
import { useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { HcodeProjectAnalyzeResponse } from "../../generated/app-server/v2/HcodeProjectAnalyzeResponse";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

const appGalleryAuditPrompt = `$hcode-appgallery-launch
请对当前 HarmonyOS/OpenHarmony 工程执行一次真实 AppGallery 上架审计。

必须读取工程中的 app.json5、module.json5、build-profile.json5、oh-package.json5、权限声明、签名配置、图标与资源；必要时运行只读命令。逐项检查：
1. bundleName、versionCode、versionName、targetAPIVersion、compatibleSdkVersion；
2. module 类型、abilities、extensionAbilities、路由和入口配置；
3. 权限最小化、敏感权限用途说明、网络与明文传输风险；
4. 签名配置是否完整，但不要输出或读取任何私钥内容；
5. 应用名称、图标、截图/资源、国际化与无障碍缺口；
6. 隐私政策、数据采集、账号注销和儿童隐私风险；
7. WebView、视频、后台任务和设备能力相关合规风险；
8. 构建产物和发布前 hvigor 校验。

输出“通过 / 警告 / 阻塞”清单，给出证据文件路径和修复建议。除非我明确要求，否则不要修改文件。`;

export function AppGalleryPage({ onOpenTask, runtime }: {
  onOpenTask: () => void;
  runtime: AppServerRuntimeController;
}) {
  const projectRoot = runtime.selectedThread?.cwd
    ?? runtime.connection.workspaceRoot
    ?? runtime.hcodeSettings?.toolchainWorkspaceRoot
    ?? "";
  const [analysis, setAnalysis] = useState<HcodeProjectAnalyzeResponse | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function runAnalysis() {
    if (!projectRoot) return;
    setStatus("正在分析真实工程结构…");
    try {
      const response = await runtime.analyzeProject({ projectRoot });
      setAnalysis(response);
      setStatus(response.summary);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "工程分析失败");
    }
  }

  async function startAudit() {
    if (!projectRoot) return;
    setStatus("正在当前任务中启动 AppGallery 审计…");
    try {
      await runtime.sendMessage(appGalleryAuditPrompt);
      onOpenTask();
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "无法启动上架审计");
    }
  }

  return (
    <div className="workspace-page appgallery-page">
      <header className="workspace-page-header">
        <div><h2>AppGallery 上架检查</h2><p>检查结果来自真实项目文件、HCode 分析 API 和当前 Codex 任务。</p></div>
        <div className="workspace-page-actions">
          <button type="button" className="workspace-action-button" disabled={!projectRoot} onClick={() => void runAnalysis()}><SearchCode size={15} />分析结构</button>
          <button type="button" className="workspace-action-button primary" disabled={!projectRoot} onClick={() => void startAudit()}><ClipboardCheck size={15} />启动完整审计</button>
        </div>
      </header>

      {status ? <p className="integration-note">{status}</p> : null}
      {!projectRoot ? <div className="workspace-empty-state"><h3>请选择 HarmonyOS 工程</h3><p>打开真实工作区后才能运行上架检查。</p></div> : null}

      <SettingsDataList
        title="工程结构分析"
        emptyLabel="尚未分析当前工程。"
        items={analysis ? [{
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
        }] : []}
      />

      <section className="appgallery-audit-scope">
        <h3>完整审计范围</h3>
        <div><span>配置</span><p>bundle、版本、API、module、abilities、路由</p></div>
        <div><span>安全</span><p>权限、网络、签名引用、敏感数据与隐私</p></div>
        <div><span>质量</span><p>资源、国际化、无障碍、WebView、视频与后台任务</p></div>
        <div><span>发布</span><p>构建产物、hvigor 校验和阻塞项清单</p></div>
      </section>
    </div>
  );
}
