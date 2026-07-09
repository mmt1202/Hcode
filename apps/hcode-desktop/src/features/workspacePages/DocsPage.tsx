import { useState } from "react";
import type { HcodeDocsSearchResponse } from "../../generated/app-server/v2/HcodeDocsSearchResponse";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

const defaultDocsIndex = "knowledge/openharmony-docs-index.json";

export function DocsPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const docs = runtime.docsSummary;
  const [query, setQuery] = useState("aboutToAppear");
  const [result, setResult] = useState<HcodeDocsSearchResponse | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  async function runSearch() {
    const trimmed = query.trim();
    if (!trimmed) {
      setStatus("请输入要搜索的文档关键词");
      return;
    }

    setStatus("正在调用 hcodeDocs/search...");
    try {
      const response = await runtime.searchDocs({ indexJson: defaultDocsIndex, limit: 8, query: trimmed });
      setResult(response);
      setStatus(`已返回 ${response.results.length} 条真实文档结果`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "文档搜索失败");
    }
  }

  return (
    <div className="workspace-page docs-page">
      <header className="workspace-page-header">
        <div>
          <h2>OpenHarmony Docs</h2>
          <p>官方文档索引摘要、source commit 和 @docs 注入状态，全部读取真实 hcodeDocs/index/summary / hcodeDocs/search。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{docs ? `${docs.documentCount} docs` : "not indexed"}</span>
        </div>
      </header>

      <label className="workspace-search-bar">
        <span>⌕</span>
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索 OpenHarmony docs" />
        <button type="button" className="workspace-action-button" onClick={() => void runSearch()}>
          搜索
        </button>
      </label>

      {status ? <p className="integration-note">{status}</p> : null}

      <SettingsDataList
        title="Docs index"
        emptyLabel={runtime.errors["hcodeDocs/index/summary"] ?? "app-server 尚未返回 OpenHarmony docs index 摘要。"}
        items={docs ? [
          {
            id: docs.sourceRepository,
            label: "OpenHarmony docs",
            meta: docs.sourceRepository,
            status: `${docs.documentCount} documents`,
            details: [
              `Source commit: ${docs.sourceCommit ?? "not returned"}`,
              "Search method: hcodeDocs/search",
            ],
            badges: ["docs", "@docs"],
          },
        ] : []}
      />

      <SettingsDataList
        title="Search results"
        emptyLabel="尚未执行真实 docs 搜索。"
        items={result ? result.results.map((item) => ({
          id: item.relativePath,
          label: item.title,
          meta: item.snippet,
          status: item.score.toFixed(1),
          details: [
            `Path: ${item.relativePath}`,
            `Headings: ${item.headings.join(", ") || "none"}`,
            `Source URL: ${item.sourceUrl}`,
          ],
          badges: item.matchedTerms,
        })) : []}
      />
    </div>
  );
}
