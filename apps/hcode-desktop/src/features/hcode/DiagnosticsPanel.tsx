import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { HcodeToolKind } from "../../generated/app-server/v2/HcodeToolKind";

export function DiagnosticsPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const reports = runtime.hcodeSettings?.toolchainReports ?? [];
  const reportByTool = new Map(reports.map((report) => [report.tool, report]));
  const tools: HcodeToolKind[] = ["hvigor", "ohpm", "hdc", "hilog"];

  return (
    <section className="hcode-panel">
      <h3>构建诊断</h3>
      <ul>
        {tools.map((tool) => {
          const report = reportByTool.get(tool);
          const path = report?.detected?.resolvedPath ?? report?.candidateCommands.join(", ") ?? "未返回";
          return (
            <li key={tool}>
              {tool}: {report?.status ?? "未读取"} · {path}
            </li>
          );
        })}
      </ul>
      <p>{runtime.hcodeSettings?.toolchainSummary ?? runtime.errors["hcodeSettings/read"] ?? runtime.connection.status}</p>
    </section>
  );
}
