import { useEffect, useState } from "react";
import type { HcodeDocsSearchResponse } from "../../generated/app-server/v2/HcodeDocsSearchResponse";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { cacheDocsIndexJson, decodeBase64Text, requireDocsIndexJson, readDocsIndexPath } from "../../app-server/docsIndexStore";
import { SettingsDataList } from "../settings/pages/SettingsDataList";

function joinPath(root: string, child: string) {
  return `${root.replace(/[\\/]+$/, "")}/${child}`;
}

export function DocsPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const docs = runtime.docsSummary;
  const [query, setQuery] = useState("aboutToAppear");
  const [result, setResult] = useState<HcodeDocsSearchResponse | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const workspaceRoot = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "";
  const [sourceRoot, setSourceRoot] = useState("");
  const [outputRoot, setOutputRoot] = useState("");

  useEffect(() => {
    if (!workspaceRoot) return;
    setSourceRoot((current) => current || joinPath(workspaceRoot, "external/openharmony-docs"));
    setOutputRoot((current) => current || joinPath(workspaceRoot, ".hcode/openharmony-index"));
  }, [workspaceRoot]);

  async function runSearch() {
    const trimmed = query.trim();
    if (!trimmed) {
      setStatus("请输入要搜索的文档关键词");
      return;
    }

    setStatus("正在调用 hcodeDocs/search...");
    try {
      const response = await runtime.searchDocs({ indexJson: requireDocsIndexJson(), limit: 8, query: trimmed });
      setResult(response);
      setStatus(`已返回 ${response.results.length} 条真实文档结果`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "文档搜索失败");
    }
  }

  async function loadIndexFile(path: string) {
    const response = await runtime.readFsFile({ path });
    const index = cacheDocsIndexJson(decodeBase64Text(response.dataBase64), path);
    setStatus(`已加载 ${index.documents.length} 条真实文档索引，正在刷新运行时…`);
    runtime.refresh();
  }

  async function importIndex() {
    const [path] = await window.hcodeDesktop?.selectComposerFiles?.() ?? [];
    if (!path) return;
    try {
      await loadIndexFile(path);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "导入文档索引失败");
    }
  }

  async function buildIndex() {
    if (!sourceRoot.trim() || !outputRoot.trim()) {
      setStatus("请填写 OpenHarmony docs 本地目录和索引输出目录");
      return;
    }
    const runtimeCommand = runtime.connection.desktopRuntime?.runtimeCommand ?? "hcode";
    setStatus("正在通过 HCode CLI 索引本地 OpenHarmony docs…");
    try {
      const result = await runtime.executeCommand({
        command: [runtimeCommand, "docs", "index-openharmony", "--source", sourceRoot.trim(), "--output", outputRoot.trim()],
        cwd: workspaceRoot || sourceRoot.trim(),
        outputBytesCap: 200_000,
        timeoutMs: 120_000,
      });
      if (result.exitCode !== 0) {
        throw new Error(result.stderr || result.stdout || "HCode docs index 命令失败");
      }
      await loadIndexFile(joinPath(outputRoot.trim(), "openharmony-docs-index.json"));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "生成文档索引失败");
    }
  }

  async function syncDocs() {
    if (!sourceRoot.trim()) {
      setStatus("请填写 OpenHarmony docs 本地目录");
      return;
    }
    const runtimeCommand = runtime.connection.desktopRuntime?.runtimeCommand ?? "hcode";
    setStatus("正在通过 HCode CLI clone 或更新 OpenHarmony 官方 docs…");
    try {
      const result = await runtime.executeCommand({
        command: [runtimeCommand, "docs", "sync-openharmony", "--target", sourceRoot.trim()],
        cwd: workspaceRoot || sourceRoot.trim(),
        outputBytesCap: 200_000,
        timeoutMs: 600_000,
      });
      if (result.exitCode !== 0) throw new Error(result.stderr || result.stdout || "同步 OpenHarmony docs 失败");
      setStatus(result.stdout.trim() || "OpenHarmony docs 已同步，可继续生成索引");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "同步 OpenHarmony docs 失败");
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
          <span className="settings-state-pill">{docs ? `${docs.documentCount} docs` : "索引未就绪"}</span>
          <button type="button" className="workspace-action-button" onClick={() => void importIndex()}>导入索引</button>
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

      <section className="settings-field-group">
        <header className="settings-card-header">
          <div><h2>生成真实本地索引</h2><p>先将 OpenHarmony 官方 docs clone 到本机，再由内置 HCode CLI 解析 Markdown 并生成索引。</p></div>
          <div className="settings-row-actions">
            <button type="button" disabled={!sourceRoot.trim()} onClick={() => void syncDocs()}>同步官方 docs</button>
            <button type="button" disabled={!sourceRoot.trim() || !outputRoot.trim()} onClick={() => void buildIndex()}>生成并加载</button>
          </div>
        </header>
        <div className="settings-inline-form">
          <label><span>Docs 本地目录</span><input value={sourceRoot} onChange={(event) => setSourceRoot(event.target.value)} /></label>
          <label><span>索引输出目录</span><input value={outputRoot} onChange={(event) => setOutputRoot(event.target.value)} /></label>
        </div>
      </section>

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
              `Source commit: ${docs.sourceCommit ?? "未返回"}`,
              `Index file: ${readDocsIndexPath() ?? "未返回"}`,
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
