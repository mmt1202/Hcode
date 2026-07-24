import { useMemo, useState } from "react";
import { AlertTriangle, BookOpen, CheckCircle2, Database, FileSearch, RefreshCw, Search } from "lucide-react";
import type { AppServerRuntimeController } from "../../../app-server/runtimeTypes";
import { requireDocsIndexJson } from "../../../app-server/docsIndexStore";
import { docsIndexStatus } from "./harmonySettingsModel";
import { formatNumber, type DocsSearchResponse } from "./productSettingsShared";
import "../settingsDocsWorkbench.css";

export function DocsIndexSettings({ runtime }: { runtime: AppServerRuntimeController }) {
  const docs = runtime.docsSummary;
  const [query, setQuery] = useState("aboutToAppear");
  const [result, setResult] = useState<DocsSearchResponse | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const indexStatus = docsIndexStatus(docs?.documentCount, docs?.sourceCommit);
  const matchedTerms = useMemo(() => new Set(result?.results.flatMap((item) => item.matchedTerms) ?? []), [result]);

  async function refresh() {
    setBusy(true);
    setStatus("正在刷新文档索引状态…");
    try {
      await runtime.refreshCapabilityState();
      setStatus("文档索引状态已刷新");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "刷新文档索引失败");
    } finally {
      setBusy(false);
    }
  }

  async function runSearch() {
    const trimmed = query.trim();
    if (!trimmed) return setStatus("请输入要搜索的文档关键词");
    setBusy(true);
    setStatus("正在搜索 OpenHarmony 文档…");
    try {
      const response = await runtime.searchDocs({ indexJson: requireDocsIndexJson(), limit: 12, query: trimmed });
      setResult(response);
      setStatus(`已返回 ${response.results.length} 条真实文档结果`);
    } catch (error) {
      setResult(null);
      setStatus(error instanceof Error ? error.message : "文档搜索失败");
    } finally {
      setBusy(false);
    }
  }

  return <div className="settings-form-surface settings-docs-workbench" data-setting-id="openharmonyDocs.index" tabIndex={-1}>
    <section className="settings-docs-overview">
      <div><span className="settings-docs-overview-icon"><BookOpen size={22} /></span><div><h2>知识库与文档索引</h2><p>管理 HCode 使用的 OpenHarmony 文档来源、索引状态和检索质量。</p></div></div>
      <div><span className={indexStatus.healthy ? "is-ready" : "is-warning"}>{indexStatus.label}</span><button type="button" className="settings-secondary-action" disabled={busy} onClick={() => void refresh()}><RefreshCw size={14} />刷新状态</button></div>
    </section>

    <section className="settings-docs-metrics">
      <div><span>已索引文档</span><strong>{formatNumber(docs?.documentCount)}</strong></div>
      <div><span>来源提交</span><strong>{docs?.sourceCommit?.slice(0, 8) ?? "--"}</strong></div>
      <div><span>本次结果</span><strong>{result?.results.length ?? 0}</strong></div>
      <div><span>命中词</span><strong>{matchedTerms.size}</strong></div>
    </section>

    {status ? <p className={`settings-docs-feedback${/失败|错误|请输入|未建立/.test(status) ? " is-error" : ""}`}>{/失败|错误|请输入|未建立/.test(status) ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />}{status}</p> : null}

    <section className="settings-docs-source">
      <header><div><h2>索引来源</h2><p>下面的信息来自 Runtime 权威摘要，不由前端推断。</p></div><Database size={18} /></header>
      {docs ? <dl><div><dt>仓库</dt><dd>{docs.sourceRepository}</dd></div><div><dt>Source Commit</dt><dd><code>{docs.sourceCommit ?? "未返回"}</code></dd></div><div><dt>文档数量</dt><dd>{formatNumber(docs.documentCount)}</dd></div><div><dt>索引存储</dt><dd>HCode Desktop 本地文档索引</dd></div></dl> : <div className="settings-docs-empty"><Database size={28} /><strong>Runtime 尚未返回索引摘要</strong><p>{runtime.errors["hcodeDocs/index/summary"] ?? "请检查文档索引是否已随 Runtime 安装。"}</p></div>}
    </section>

    <section className="settings-docs-search">
      <header><div><h2>检索测试</h2><p>直接使用当前本地索引执行搜索，验证标题、正文片段和引用来源。</p></div></header>
      <form onSubmit={(event) => { event.preventDefault(); void runSearch(); }}><label><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索 API、组件、生命周期或错误信息" /></label><button type="submit" disabled={busy}><FileSearch size={15} />搜索</button></form>
      <div className="settings-docs-query-examples"><span>示例：</span>{["aboutToAppear", "Navigation", "ArkUI", "HAP 签名"].map((item) => <button type="button" key={item} onClick={() => setQuery(item)}>{item}</button>)}</div>
    </section>

    <section className="settings-docs-results">
      <header><div><h2>搜索结果</h2><p>结果按照 Runtime 返回的相关度排序。</p></div><span>{result ? `${result.results.length} 条` : "尚未搜索"}</span></header>
      <div>{result?.results.length ? result.results.map((item) => <article key={item.relativePath}><span className="settings-docs-result-icon"><BookOpen size={17} /></span><div><strong>{item.title}</strong><p>{item.snippet}</p><code>{item.relativePath}</code><span className="settings-docs-tags">{item.matchedTerms.map((term) => <span key={term}>{term}</span>)}{item.headings.slice(0, 3).map((heading) => <span key={heading}>{heading}</span>)}</span></div><em>{item.score.toFixed(1)}</em></article>) : <div className="settings-docs-empty"><FileSearch size={28} /><strong>尚未执行文档搜索</strong><p>输入关键词后检查结果内容、路径和匹配词。</p></div>}</div>
    </section>

    <section className="settings-docs-lifecycle">
      <header><div><h2>索引生命周期</h2><p>更新、重建和清理必须由专用 Runtime RPC 执行，不能通过前端直接删除索引文件。</p></div></header>
      <div><article className={indexStatus.healthy ? "is-ready" : "is-warning"}><span><CheckCircle2 size={17} /></span><div><strong>当前索引</strong><p>{indexStatus.label} · {formatNumber(docs?.documentCount)} 个文档</p></div></article><article><span><RefreshCw size={17} /></span><div><strong>增量更新</strong><p>当前 Runtime 尚未提供文档索引更新 RPC。</p></div><em>待接入</em></article><article><span><Database size={17} /></span><div><strong>重建与清理</strong><p>当前 Runtime 尚未提供安全的重建或删除 RPC。</p></div><em>待接入</em></article></div>
    </section>
  </div>;
}
