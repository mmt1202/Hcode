import { useEffect, useState } from "react";
import type { HcodeMigrationGenerateResponse } from "../../generated/app-server/v2/HcodeMigrationGenerateResponse";
import type { HcodeMigrationPlanResponse } from "../../generated/app-server/v2/HcodeMigrationPlanResponse";
import type { HcodeProjectAnalyzeResponse } from "../../generated/app-server/v2/HcodeProjectAnalyzeResponse";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { requestAdvancedRuntime } from "../../app-server/advancedRuntimeClient";
import { SettingsDataList } from "../settings/pages/SettingsDataList";
import type { HcodeLifecycleRequest } from "../hcode/lifecycleTypes";
import "./advancedRuntime.css";

type BuildStage = "installDependencies" | "clean" | "compile" | "package";
type BuildFeedback = {
  stage: BuildStage;
  exitCode: number | null;
  succeeded: boolean;
  diagnostics: Array<{ kind: string; severity: string; code: string | null; message: string; sourcePath: string | null; line: number | null; patchGuidance: string[] }>;
  patchCandidates: Array<{ targetPath: string; sourcePath: string | null; kind: string; encoding: string; content: string; requirementIds: string[] }>;
  summary: string;
  commandsExecuted: boolean;
  writesApplied: boolean;
};

function defaultTargetProject(sourceRoot: string) {
  const normalized = sourceRoot.replace(/[\\/]+$/, "");
  return normalized ? `${normalized}-harmony` : "";
}

function encodeTextToBase64(text: string) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function MigrationPage({ onRunLifecycle, runtime }: {
  onRunLifecycle: (request: HcodeLifecycleRequest) => Promise<string>;
  runtime: AppServerRuntimeController;
}) {
  const thread = runtime.selectedThread;
  const inferredSourceRoot = thread?.cwd ?? runtime.connection.workspaceRoot ?? "";
  const [sourceRoot, setSourceRoot] = useState(inferredSourceRoot);
  const [targetProject, setTargetProject] = useState(defaultTargetProject(inferredSourceRoot));
  const [result, setResult] = useState<HcodeMigrationPlanResponse | null>(null);
  const [generated, setGenerated] = useState<HcodeMigrationGenerateResponse | null>(null);
  const [verification, setVerification] = useState<HcodeProjectAnalyzeResponse | null>(null);
  const [buildFeedback, setBuildFeedback] = useState<BuildFeedback | null>(null);
  const [buildStage, setBuildStage] = useState<BuildStage>("compile");
  const [exitCode, setExitCode] = useState("1");
  const [stdout, setStdout] = useState("");
  const [stderr, setStderr] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    setSourceRoot(inferredSourceRoot);
    setTargetProject(defaultTargetProject(inferredSourceRoot));
    setResult(null);
    setGenerated(null);
    setVerification(null);
    setBuildFeedback(null);
  }, [inferredSourceRoot]);

  async function runPlan() {
    if (!sourceRoot || !targetProject) {
      setStatus("缺少源项目或目标项目路径");
      return;
    }
    setStatus("正在调用 hcodeMigration/plan...");
    try {
      const response = await runtime.planMigration({ sourceRoot, targetProject });
      setResult(response);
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
    setStatus("正在调用 hcodeMigration/generate...");
    try {
      const plan = result ?? await runtime.planMigration({ sourceRoot, targetProject });
      const response = await runtime.generateMigration({ sourceRoot, targetProject });
      setResult(plan);
      setGenerated(response);
      setStatus(`迁移骨架已返回真实结果：${response.fileCount} 个文件`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "迁移骨架生成失败");
    }
  }

  async function analyzeBuildFeedback() {
    if (!sourceRoot || !targetProject) {
      setStatus("缺少源项目或目标项目路径");
      return;
    }
    setStatus("正在调用 hcodeMigration/buildFeedback...");
    try {
      const response = await requestAdvancedRuntime<BuildFeedback>(runtime.connection.url, "hcodeMigration/buildFeedback", {
        sourceRoot,
        targetProject,
        stage: buildStage,
        exitCode: exitCode.trim() === "" ? null : Number(exitCode),
        stdout,
        stderr,
      });
      setBuildFeedback(response);
      setStatus(response.summary);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "构建反馈分析失败");
    }
  }

  async function applyFeedbackPatches() {
    if (!buildFeedback?.patchCandidates.length || !runtime.connection.codexHome) {
      setStatus("没有可应用的修复候选，或 app-server 未返回 CODEX_HOME");
      return;
    }
    try {
      const directory = `${runtime.connection.codexHome.replace(/[\\/]+$/, "")}/hcode/migrations`;
      const bundlePath = `${directory}/${Date.now()}-build-feedback.json`;
      await runtime.createDirectory({ path: directory, recursive: true });
      await runtime.writeFsFile({
        path: bundlePath,
        dataBase64: encodeTextToBase64(`${JSON.stringify({ sourceRoot, targetProject, buildFeedback, version: 1 }, null, 2)}\n`),
      });
      await runtime.sendMessage([
        "$hcode-migration",
        "根据 HCode Migration Build Feedback 修复目标 HarmonyOS 工程。",
        `反馈包：${bundlePath}`,
        `目标工程：${targetProject}`,
        "逐条核对 diagnostics 和 patchCandidates；所有写入必须通过现有 file-change/patch approval，不得静默覆盖已有实现。",
        "修复后重新执行真实 ohpm/hvigor 构建，并将新的 stdout、stderr、exitCode 再交给 hcodeMigration/buildFeedback，直到成功或只剩外部阻塞。",
      ].join("\n"));
      setStatus(`构建反馈修复包已加入当前任务：${bundlePath}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "无法应用构建反馈候选");
    }
  }

  async function applyThroughCurrentTask() {
    if (!generated) {
      setStatus("请先生成迁移骨架");
      return;
    }
    if (!runtime.connection.codexHome) {
      setStatus("app-server 未返回 CODEX_HOME，无法暂存迁移包");
      return;
    }
    setStatus("正在暂存迁移包并交给当前任务应用...");
    try {
      const directory = `${runtime.connection.codexHome.replace(/[\\/]+$/, "")}/hcode/migrations`;
      const bundlePath = `${directory}/${Date.now()}-migration.json`;
      const bundle = {
        files: generated.files,
        generatedAt: new Date().toISOString(),
        plan: result,
        sourceRoot,
        targetProject,
        version: 1,
      };
      await runtime.createDirectory({ path: directory, recursive: true });
      await runtime.writeFsFile({ dataBase64: encodeTextToBase64(`${JSON.stringify(bundle, null, 2)}\n`), path: bundlePath });
      await runtime.sendMessage([
        "$hcode-migration",
        "应用 HCode 迁移包到目标 HarmonyOS 工程。",
        `迁移包：${bundlePath}`,
        `源项目：${sourceRoot}`,
        `目标工程：${targetProject}`,
        "迁移包中的 targetPath 都相对于目标工程。先读取迁移规划、源文件和目标已有实现，再把 skeleton 作为目标结构提示；不得只复制带 TODO 的骨架。",
        "将源页面、组件、路由、状态、API、资源与交互行为实质转换为 ArkTS/ArkUI；对 Android/RN/Flutter/小程序/H5 的平台能力选择 HarmonyOS 等价 API，并明确无法自动迁移的语义。",
        "所有目标文件必须通过现有 Codex file-change/patch approval 写入，不得绕过审批，不得静默覆盖已有实现，也不得读取或输出签名私钥内容。",
        "完成后分析目标 HarmonyOS 工程，执行 ohpm/hvigor 构建，按真实错误继续修复，直到可构建或只剩必须由用户提供外部条件的阻塞项；最终给出已迁移能力、验证结果和剩余阻塞清单。",
      ].join("\n"));
      setStatus(`迁移包已加入当前任务：${bundlePath}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "无法把迁移包交给当前任务");
    }
  }

  async function verifyTarget() {
    if (!targetProject) return;
    setStatus("正在分析并构建验证目标 HarmonyOS 工程...");
    try {
      const analysis = await runtime.analyzeProject({ projectRoot: targetProject });
      setVerification(analysis);
      if (!analysis.isHarmonyProject) {
        setStatus("目标路径尚未形成可识别的 HarmonyOS 工程");
        return;
      }
      await onRunLifecycle({ mode: "build", workspaceRoot: targetProject });
      setStatus("目标工程验证已加入当前任务时间线；构建完成后可粘贴输出到 Build Feedback");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "目标工程验证失败");
    }
  }

  return (
    <div className="workspace-page migration-page">
      <header className="workspace-page-header">
        <div><h2>迁移复刻</h2><p>源项目分析、Harmony 映射、骨架生成、审批应用、构建反馈和修复复验组成闭环。</p></div>
        <div className="workspace-page-actions">
          <button type="button" className="workspace-action-button" disabled={!sourceRoot} onClick={() => void runPlan()}>生成规划</button>
          <button type="button" className="workspace-action-button" disabled={!sourceRoot} onClick={() => void runGenerate()}>生成骨架</button>
          <button type="button" className="workspace-action-button" disabled={!generated} onClick={() => void applyThroughCurrentTask()}>通过审批应用</button>
          <button type="button" className="workspace-action-button" disabled={!targetProject || !thread} onClick={() => void verifyTarget()}>验证目标工程</button>
        </div>
      </header>

      {status ? <p className="integration-note">{status}</p> : null}

      <section className="migration-paths" aria-label="迁移路径">
        <label>源项目<input value={sourceRoot} onChange={(event) => setSourceRoot(event.target.value)} placeholder="Android / RN / Flutter / 小程序 / H5 工程绝对路径" /></label>
        <label>目标 HarmonyOS 工程<input value={targetProject} onChange={(event) => setTargetProject(event.target.value)} placeholder="目标 HarmonyOS 工程绝对路径" /></label>
      </section>

      <SettingsDataList title="Current migration context" emptyLabel="当前没有真实迁移上下文。" items={[
        { id: "source-workspace", label: "Source workspace", meta: sourceRoot || "选择任务后显示源项目路径。", status: thread ? "selected" : "waiting", badges: ["workspace"] },
        { id: "target-project", label: "Target project", meta: targetProject || "未设置目标项目路径。", status: runtime.providerConfig?.valid ? "Provider 已就绪" : "Provider 未配置", badges: [runtime.config?.config.model ?? runtime.config?.config.model_provider ?? thread?.modelProvider ?? "未配置 Provider"] },
      ]} />

      <SettingsDataList title="Migration plan" emptyLabel="尚未执行真实迁移规划。" items={result ? [{
        id: result.sourceRoot,
        label: result.sourceStack,
        meta: result.summary,
        status: result.riskLevel,
        details: [`Target: ${result.targetProject}`, `Pages: ${result.pageMappingCount}`, `Components: ${result.componentMappingCount}`, `Routes: ${result.routeMappingCount}`, `APIs: ${result.apiMappingCount}`, `State: ${result.stateMappingCount}`, `Resources: ${result.resourceMappingCount}`, `Tasks: ${result.taskCount}`],
        badges: result.risks.slice(0, 4),
      }] : []} />

      <SettingsDataList title="Generated skeleton files" emptyLabel="尚未执行真实迁移骨架生成。" items={(generated?.files ?? []).map((file, index) => ({ id: `${file.targetPath}:${index}`, label: file.targetPath, meta: file.content.slice(0, 240), status: `${file.content.length} chars`, badges: ["skeleton", "approval required"] }))} />

      <section className="advanced-runtime-card" style={{ marginTop: 16 }}>
        <header><div><h3>Migration Build Feedback</h3><p>将真实 ohpm/hvigor 构建结果交给 hcodeMigration/buildFeedback，生成结构化诊断和修复候选。</p></div></header>
        <div className="advanced-runtime-form" style={{ marginTop: 12 }}>
          <label><span>构建阶段</span><select value={buildStage} onChange={(event) => setBuildStage(event.target.value as BuildStage)}>{["installDependencies", "clean", "compile", "package"].map((stage) => <option key={stage}>{stage}</option>)}</select></label>
          <label><span>Exit Code</span><input type="number" value={exitCode} onChange={(event) => setExitCode(event.target.value)} placeholder="0" /></label>
          <label className="is-wide"><span>stdout</span><textarea rows={7} value={stdout} onChange={(event) => setStdout(event.target.value)} placeholder="粘贴真实构建标准输出" /></label>
          <label className="is-wide"><span>stderr</span><textarea rows={7} value={stderr} onChange={(event) => setStderr(event.target.value)} placeholder="粘贴真实构建错误输出" /></label>
        </div>
        <div className="advanced-runtime-actions" style={{ marginTop: 12 }}><button type="button" disabled={!stdout.trim() && !stderr.trim()} onClick={() => void analyzeBuildFeedback()}>分析构建反馈</button><button type="button" disabled={!buildFeedback?.patchCandidates.length} onClick={() => void applyFeedbackPatches()}>通过审批应用修复候选</button></div>
      </section>

      <SettingsDataList title="Build diagnostics" emptyLabel="尚未提交构建反馈。" items={(buildFeedback?.diagnostics ?? []).map((diagnostic, index) => ({
        id: `${diagnostic.code ?? diagnostic.kind}:${index}`,
        label: diagnostic.message,
        meta: diagnostic.sourcePath ? `${diagnostic.sourcePath}${diagnostic.line ? `:${diagnostic.line}` : ""}` : diagnostic.kind,
        status: diagnostic.severity,
        details: diagnostic.patchGuidance,
        badges: [diagnostic.kind, diagnostic.code ?? "no-code"],
      }))} />

      <SettingsDataList title="Build feedback patch candidates" emptyLabel="没有构建反馈修复候选。" items={(buildFeedback?.patchCandidates ?? []).map((candidate, index) => ({ id: `${candidate.targetPath}:${index}`, label: candidate.targetPath, meta: candidate.sourcePath ?? candidate.kind, status: candidate.encoding, details: candidate.requirementIds, badges: ["repair", "approval required"] }))} />

      <SettingsDataList title="Target verification" emptyLabel="尚未分析目标工程。应用迁移包后运行验证。" items={verification ? [{ id: verification.projectRoot, label: verification.isHarmonyProject ? "HarmonyOS target recognized" : "Target not recognized", meta: verification.summary, status: verification.isHarmonyProject ? "ready to build" : "incomplete", badges: [verification.projectType, `${verification.moduleCount} modules`, `${verification.pageCount} pages`] }] : []} />
    </div>
  );
}
