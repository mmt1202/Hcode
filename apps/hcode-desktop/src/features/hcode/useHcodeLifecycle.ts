import { useCallback, useState } from "react";
import type { HcodeToolAction } from "../../generated/app-server/v2/HcodeToolAction";
import type { HcodeToolKind } from "../../generated/app-server/v2/HcodeToolKind";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type {
  HcodeLifecycleRequest,
  HcodeLifecycleRun,
  HcodeLifecycleStage,
  HcodeLifecycleStageId,
} from "./lifecycleTypes";

const stageLabels: Record<HcodeLifecycleStageId, string> = {
  analyze: "识别 HarmonyOS 工程",
  build: "构建 HAP",
  dependencies: "安装 ohpm 依赖",
  detect: "检测 DevEco 工具链",
  diagnose: "结构化诊断",
  hilog: "读取 hilog",
  install: "安装 HAP 到设备",
  launch: "启动 UIAbility",
  targets: "检测连接设备",
};

function lifecycleStages(mode: HcodeLifecycleRequest["mode"]): HcodeLifecycleStage[] {
  const ids: HcodeLifecycleStageId[] = mode === "analyze"
    ? ["detect", "analyze"]
    : mode === "build"
      ? ["detect", "analyze", "dependencies", "build"]
      : mode === "diagnose"
        ? ["detect", "analyze", "build", "diagnose"]
        : mode === "device"
          ? ["detect", "targets", "hilog"]
          : ["detect", "targets", "install", "launch", "hilog", "diagnose"];
  return ids.map((id) => ({ id, label: stageLabels[id], status: "pending" }));
}

function createRunId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? `hcode-lifecycle-${crypto.randomUUID()}`
    : `hcode-lifecycle-${Date.now()}`;
}

function commandOutput(stdout: string, stderr: string) {
  return [stdout.trim(), stderr.trim()].filter(Boolean).join("\n").slice(0, 40_000);
}

export function useHcodeLifecycle(runtime: AppServerRuntimeController) {
  const [runs, setRuns] = useState<HcodeLifecycleRun[]>([]);

  const updateRun = useCallback((runId: string, update: (run: HcodeLifecycleRun) => HcodeLifecycleRun) => {
    setRuns((current) => current.map((run) => run.id === runId ? update(run) : run));
  }, []);

  const updateStage = useCallback((runId: string, stageId: HcodeLifecycleStageId, patch: Partial<HcodeLifecycleStage>) => {
    updateRun(runId, (run) => ({
      ...run,
      stages: run.stages.map((stage) => stage.id === stageId ? { ...stage, ...patch } : stage),
    }));
  }, [updateRun]);

  const runLifecycle = useCallback(async (request: HcodeLifecycleRequest) => {
    const thread = runtime.selectedThread;
    const workspaceRoot = request.workspaceRoot
      ?? thread?.cwd
      ?? runtime.connection.workspaceRoot
      ?? runtime.hcodeSettings?.toolchainWorkspaceRoot;
    if (!thread || !workspaceRoot) {
      throw new Error("请先打开一个工作区任务，再运行 HarmonyOS 生命周期操作");
    }

    if (request.mode === "deploy" && (!request.packagePath || !request.bundleName || !request.abilityName)) {
      throw new Error("安装并启动需要 HAP 路径、bundleName 和 abilityName");
    }

    const runId = createRunId();
    const run: HcodeLifecycleRun = {
      createdAt: Date.now(),
      id: runId,
      mode: request.mode,
      stages: lifecycleStages(request.mode),
      status: "running",
      threadId: thread.threadId,
      workspaceRoot,
    };
    setRuns((current) => [...current.filter((item) => item.threadId !== thread.threadId || item.status === "running"), run]);

    let lastTool: HcodeToolKind = "hvigor";
    let lastExitCode = 0;
    let lastStdout = "";
    let lastStderr = "";

    const runCommand = async (stageId: HcodeLifecycleStageId, action: HcodeToolAction, optional = false) => {
      updateStage(runId, stageId, { startedAt: Date.now(), status: "running" });
      try {
        const built = await runtime.buildHcodeToolCommand({ action, workspaceRoot });
        const command = [built.program, ...built.args];
        updateStage(runId, stageId, { command: command.join(" "), tool: built.tool });
        let streamedOutput = "";
        const result = await runtime.executeCommand({
          command,
          cwd: built.workingDir,
          outputBytesCap: 100_000,
          timeoutMs: stageId === "build" || stageId === "dependencies" ? 600_000 : 120_000,
        }, ({ stream, text, capReached }) => {
          streamedOutput += `${stream === "stderr" ? "[stderr] " : ""}${text}`;
          if (capReached) streamedOutput += "\n[输出已达到客户端上限]\n";
          updateStage(runId, stageId, { output: streamedOutput.slice(-100_000) });
        });
        lastTool = built.tool;
        lastExitCode = result.exitCode;
        lastStdout = result.stdout;
        lastStderr = result.stderr;
        updateStage(runId, stageId, {
          completedAt: Date.now(),
          exitCode: result.exitCode,
          output: commandOutput(result.stdout, result.stderr),
          status: result.exitCode === 0 ? "succeeded" : "failed",
        });
        if (result.exitCode !== 0 && !optional) {
          throw new Error(`${stageLabels[stageId]}失败，exit ${result.exitCode}`);
        }
        return result.exitCode === 0;
      } catch (error) {
        const message = error instanceof Error ? error.message : `${stageLabels[stageId]}失败`;
        updateStage(runId, stageId, {
          completedAt: Date.now(),
          detail: optional ? `${message}；继续后续阶段` : message,
          status: optional ? "skipped" : "failed",
        });
        if (!optional) throw error;
        return false;
      }
    };

    try {
      updateStage(runId, "detect", { startedAt: Date.now(), status: "running" });
      const detection = await runtime.detectHcodeTools({ candidatePaths: null, workspaceRoot });
      updateStage(runId, "detect", {
        completedAt: Date.now(),
        detail: detection.summary,
        status: "succeeded",
      });

      if (request.mode === "analyze" || request.mode === "build" || request.mode === "diagnose") {
        updateStage(runId, "analyze", { startedAt: Date.now(), status: "running" });
        const analysis = await runtime.analyzeProject({ projectRoot: workspaceRoot });
        updateStage(runId, "analyze", {
          completedAt: Date.now(),
          detail: analysis.summary,
          output: [...analysis.risks, ...analysis.recommendations].join("\n"),
          status: analysis.isHarmonyProject ? "succeeded" : "failed",
        });
        if (!analysis.isHarmonyProject) throw new Error("当前工作区不是可构建的 HarmonyOS/OpenHarmony 工程");
      }

      if (request.mode === "build") {
        const task = request.buildTask ?? "assembleHap";
        if (/clean/i.test(task)) {
          updateStage(runId, "dependencies", { detail: "clean 任务无需安装依赖", status: "skipped" });
        } else {
          await runCommand("dependencies", "ohpmInstall", true);
        }
        await runCommand("build", { hvigorBuild: { task } });
      } else if (request.mode === "diagnose") {
        try {
          await runCommand("build", { hvigorBuild: { task: request.buildTask ?? "assembleHap" } });
        } catch {
          // The diagnostic stage below owns the final user-facing failure.
        }
        updateStage(runId, "diagnose", { startedAt: Date.now(), status: "running" });
        const summary = await runtime.summarizeDiagnostics({
          exitCode: lastExitCode,
          status: lastExitCode === 0 ? "succeeded" : "failed",
          stderr: lastStderr,
          stdout: lastStdout,
          tool: lastTool,
        });
        updateStage(runId, "diagnose", {
          completedAt: Date.now(),
          detail: summary.summary,
          output: summary.diagnostics.map((diagnostic) => `${diagnostic.severity} ${diagnostic.location ?? ""} ${diagnostic.message}`.trim()).join("\n"),
          status: lastExitCode === 0 ? "succeeded" : "failed",
        });
        if (lastExitCode !== 0) throw new Error("构建失败，已生成结构化诊断");
      } else if (request.mode === "device") {
        await runCommand("targets", "hdcListTargets");
        await runCommand("hilog", { hilogRead: { lines: 200 } });
      } else if (request.mode === "deploy") {
        await runCommand("targets", "hdcListTargets");
        await runCommand("install", { hdcInstall: { package_path: request.packagePath! } });
        await runCommand("launch", { hdcLaunch: { ability_name: request.abilityName!, bundle_name: request.bundleName! } });
        await runCommand("hilog", { hilogRead: { lines: 200 } }, true);
        updateStage(runId, "diagnose", { startedAt: Date.now(), status: "running" });
        const summary = await runtime.summarizeDiagnostics({
          exitCode: lastExitCode,
          status: lastExitCode === 0 ? "succeeded" : "failed",
          stderr: lastStderr,
          stdout: lastStdout,
          tool: lastTool,
        });
        updateStage(runId, "diagnose", {
          completedAt: Date.now(),
          detail: summary.summary,
          output: summary.diagnostics.map((diagnostic) => diagnostic.message).join("\n"),
          status: "succeeded",
        });
      }

      updateRun(runId, (current) => ({ ...current, completedAt: Date.now(), status: "succeeded" }));
      return runId;
    } catch (error) {
      const message = error instanceof Error ? error.message : "HarmonyOS 生命周期操作失败";
      updateRun(runId, (current) => ({ ...current, completedAt: Date.now(), error: message, status: "failed" }));
      throw error;
    }
  }, [runtime, updateRun, updateStage]);

  return { runLifecycle, runs };
}
