import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";

export function DocsSearchPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  return (
    <section className="hcode-panel">
      <h3>OpenHarmony 文档</h3>
      <dl>
        <div><dt>源仓库</dt><dd>{runtime.docsSummary?.sourceRepository ?? "未读取到索引"}</dd></div>
        <div><dt>文档数量</dt><dd>{runtime.docsSummary?.documentCount ?? 0}</dd></div>
        <div><dt>source commit</dt><dd>{runtime.docsSummary?.sourceCommit ?? "unknown"}</dd></div>
      </dl>
      <p>{runtime.errors["hcodeDocs/index/summary"] ?? "@docs 引用会进入 composer 候选和 agent 上下文注入链路。"}</p>
    </section>
  );
}
