import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";

export function ProjectAnalysisPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const thread = runtime.selectedThread;

  return (
    <section className="hcode-panel">
      <h3>项目分析</h3>
      <dl>
        <div><dt>CWD</dt><dd>{thread?.cwd ?? "未选择真实线程"}</dd></div>
        <div><dt>线程状态</dt><dd>{thread?.status ?? "unknown"}</dd></div>
        <div><dt>Provider</dt><dd>{thread?.modelProvider ?? runtime.config?.config.model_provider ?? "unknown"}</dd></div>
        <div><dt>配置层</dt><dd>{runtime.config?.layers?.length ?? 0}</dd></div>
      </dl>
      <p>项目分析 API 已存在；自动分析会在真实 session/workspace 操作接入后调用。</p>
    </section>
  );
}
