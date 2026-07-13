import { Check, ChevronDown, Circle, LoaderCircle, Sparkles, X } from "lucide-react";
import type { HcodeLifecycleRun, HcodeLifecycleStage } from "../hcode/lifecycleTypes";

const modeLabels: Record<HcodeLifecycleRun["mode"], string> = {
  analyze: "HarmonyOS 工程分析",
  build: "HarmonyOS 构建",
  deploy: "安装并启动 HarmonyOS 应用",
  device: "HarmonyOS 设备与日志",
  diagnose: "ArkTS / Hvigor 构建诊断",
};

function StageIcon({ stage }: { stage: HcodeLifecycleStage }) {
  if (stage.status === "running") return <LoaderCircle className="spin" size={15} />;
  if (stage.status === "succeeded") return <Check size={15} />;
  if (stage.status === "failed") return <X size={15} />;
  return <Circle size={12} />;
}

export function HcodeLifecycleItem({ run }: { run: HcodeLifecycleRun }) {
  const completed = run.stages.filter((stage) => stage.status === "succeeded").length;
  return (
    <article className={`hcode-lifecycle timeline-tool status-${run.status}`} data-run-id={run.id}>
      <header className="hcode-lifecycle-header">
        <Sparkles size={17} />
        <div><strong>{modeLabels[run.mode]}</strong><small>{run.workspaceRoot}</small></div>
        <span>{run.status === "running" ? `${completed}/${run.stages.length}` : run.status}</span>
      </header>
      <ol className="hcode-lifecycle-stages">
        {run.stages.map((stage) => (
          <li className={`status-${stage.status}`} key={stage.id}>
            <StageIcon stage={stage} />
            <div>
              <div className="hcode-stage-title"><strong>{stage.label}</strong>{stage.tool ? <span>{stage.tool}</span> : null}{stage.exitCode !== undefined ? <span>exit {stage.exitCode}</span> : null}</div>
              {stage.command ? <code>{stage.command}</code> : null}
              {stage.detail ? <p>{stage.detail}</p> : null}
              {stage.output ? <details open={stage.status === "failed"}><summary><ChevronDown size={13} />查看输出</summary><pre>{stage.output}</pre></details> : null}
            </div>
          </li>
        ))}
      </ol>
      {run.error ? <p className="hcode-lifecycle-error">{run.error}</p> : null}
    </article>
  );
}
