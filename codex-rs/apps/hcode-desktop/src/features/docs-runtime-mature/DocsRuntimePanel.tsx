import { FormEvent, KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { DocsRuntimeController, describeUnavailable, isSafeRelativeDocumentPath } from './controller';
import type { DocsIndexOperation, DocsRuntimeRequest, DocsRuntimeSnapshot, DocsSearchResponse, DocsSource } from './types';
import './docs-runtime.css';

export interface DocsRuntimePanelProps {
  request: DocsRuntimeRequest;
  className?: string;
  onOpenLocation?: (location: { sourceId: string; relativePath: string; line: number; column: number }) => void;
}

const EMPTY: DocsRuntimeSnapshot = { availability: 'unavailable', unavailableReason: 'indexMissing', sources: [], status: { availability: 'unavailable', unavailableReason: 'indexMissing', version: null, sourceCount: 0, documentCount: 0, indexedBytes: 0 }, error: null };
const EMPTY_SEARCH: DocsSearchResponse = { availability: 'unavailable', unavailableReason: null, query: '', results: [], error: null };
const EMPTY_SOURCE: DocsSource = { id: '', root: '', label: '', license: { identifier: '', notice: null, sourceUrl: null } };

const bytes = (value: number): string => value < 1024 ? `${value} B` : value < 1024 ** 2 ? `${(value / 1024).toFixed(1)} KB` : `${(value / 1024 ** 2).toFixed(1)} MB`;
const operationSummary = (operation: DocsIndexOperation): string => operation.availability === 'ready' ? `${operation.message} 新建 ${operation.indexed} · 复用 ${operation.reused} · 删除 ${operation.removed} · 跳过 ${operation.skippedOversized}` : operation.message;

export function DocsRuntimePanel({ request, className, onOpenLocation }: DocsRuntimePanelProps) {
  const controller = useMemo(() => new DocsRuntimeController(request), [request]);
  const searchRef = useRef<HTMLInputElement>(null);
  const [snapshot, setSnapshot] = useState<DocsRuntimeSnapshot>(EMPTY);
  const [search, setSearch] = useState<DocsSearchResponse>(EMPTY_SEARCH);
  const [source, setSource] = useState<DocsSource>(EMPTY_SOURCE);
  const [query, setQuery] = useState(''); const [context, setContext] = useState(''); const [selectedSources, setSelectedSources] = useState<string[]>([]);
  const [selectedResult, setSelectedResult] = useState(0); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState<string | null>(null); const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => { setLoading(true); const next = await controller.load(); setSnapshot(next); setLoading(false); }, [controller]);
  useEffect(() => { let ignore = false; void controller.load().then((next) => { if (!ignore) { setSnapshot(next); setLoading(false); } }); return () => { ignore = true; }; }, [controller]);

  const register = async (event: FormEvent) => { event.preventDefault(); setBusy('register'); const operation = await controller.register(source); setNotice(operationSummary(operation)); setBusy(null); if (operation.availability === 'ready') { setSource(EMPTY_SOURCE); await refresh(); } };
  const update = async (sourceId: string) => { setBusy(sourceId); const operation = await controller.update(sourceId); setNotice(operationSummary(operation)); setBusy(null); if (operation.availability === 'ready') await refresh(); };
  const runSearch = async (event?: FormEvent) => { event?.preventDefault(); setBusy('search'); const response = await controller.search({ query, sourceIds: selectedSources, projectContext: context.split(/[,\s]+/).filter(Boolean), limit: 50 }); setSearch(response); setSelectedResult(0); setNotice(response.availability === 'unavailable' ? describeUnavailable(response.unavailableReason) : response.error ? `搜索失败：${response.error}` : `找到 ${response.results.length} 条本地索引结果。`); setBusy(null); };
  const openResult = (index: number) => { const result = search.results[index]; if (!result) return; if (!isSafeRelativeDocumentPath(result.relativePath)) { setNotice('结果路径不是安全的来源相对路径，已阻止定位。'); return; } if (!onOpenLocation) { setNotice(`定位已就绪：${result.relativePath}:${result.line}:${result.column}；宿主尚未注入打开文件回调。`); return; } onOpenLocation({ sourceId: result.sourceId, relativePath: result.relativePath, line: result.line, column: result.column }); };
  const keyboard = (event: KeyboardEvent<HTMLElement>) => { const target = event.target instanceof HTMLElement ? event.target : null; const editing = target ? ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) : false; if (event.key === '/' && !editing) { event.preventDefault(); searchRef.current?.focus(); } else if (event.key === 'Escape') { setSelectedResult(0); if (document.activeElement === searchRef.current) { setQuery(''); searchRef.current?.blur(); } } else if (event.key === 'ArrowDown' && search.results.length && !editing) { event.preventDefault(); setSelectedResult((value) => Math.min(search.results.length - 1, value + 1)); } else if (event.key === 'ArrowUp' && search.results.length && !editing) { event.preventDefault(); setSelectedResult((value) => Math.max(0, value - 1)); } else if (event.key === 'Enter' && target?.dataset.docsResults === 'true') { openResult(selectedResult); } };

  return <section className={`docs-runtime ${className ?? ''}`} aria-label="Docs 与 Knowledge Runtime" onKeyDown={keyboard}>
    <header className="docs-runtime__header"><div><p>DOCS / KNOWLEDGE RUNTIME</p><h2>本地知识索引台</h2><span>只读取登记的本机目录；不会克隆、同步或搜索远端内容。</span></div><button type="button" onClick={() => void refresh()} disabled={loading}>{loading ? '读取中…' : '刷新 Runtime'}</button></header>
    <div className="docs-runtime__metrics"><Metric label="来源" value={snapshot.status.sourceCount} /><Metric label="文档" value={snapshot.status.documentCount} /><Metric label="索引容量" value={bytes(snapshot.status.indexedBytes)} /><Metric label="Schema" value={snapshot.status.version ? `v${snapshot.status.version}` : 'unavailable'} /></div>
    <div className="docs-runtime__live" role="status" aria-live="polite">{notice ?? (snapshot.error ? `Runtime 错误：${snapshot.error}` : snapshot.availability === 'unavailable' ? describeUnavailable(snapshot.unavailableReason) : '本地 Docs Runtime 已连接。')}</div>

    <div className="docs-runtime__workspace">
      <aside className="docs-runtime__sources" aria-label="本地文档来源"><div className="docs-runtime__section-title"><div><span>01</span><h3>来源登记</h3></div><small>{snapshot.sources.length} LOCAL</small></div>
        {snapshot.sources.length === 0 ? <Empty title="没有已登记来源" detail="添加一个真实存在的本机文档目录后，Runtime 会立即建立索引。" /> : <ul>{snapshot.sources.map((item) => <li key={item.id}><button type="button" className={selectedSources.includes(item.id) ? 'is-selected' : ''} onClick={() => setSelectedSources((current) => current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id])}><strong>{item.label}</strong><code>{item.root}</code><span>{item.license.identifier}</span></button><button type="button" className="docs-runtime__update" disabled={busy === item.id} onClick={() => void update(item.id)}>{busy === item.id ? '更新中' : '增量更新'}</button></li>)}</ul>}
        <form className="docs-runtime__register" onSubmit={(event) => void register(event)}><h4>登记本机目录</h4><label>来源 ID<input value={source.id} onChange={(event) => setSource({ ...source, id: event.target.value })} required placeholder="openharmony-sdk" /></label><label>显示名称<input value={source.label} onChange={(event) => setSource({ ...source, label: event.target.value })} required placeholder="OpenHarmony SDK Docs" /></label><label>本机绝对目录<input value={source.root} onChange={(event) => setSource({ ...source, root: event.target.value })} required placeholder="D:\SDK\docs" aria-describedby="docs-path-safety" /></label><p id="docs-path-safety" className="docs-runtime__safety">安全提示：仅输入本机目录。URL、git 地址和远程共享不会被抓取或伪装为已同步。</p><label>许可证标识<input value={source.license.identifier} onChange={(event) => setSource({ ...source, license: { ...source.license, identifier: event.target.value } })} required placeholder="Apache-2.0" /></label><label>许可证声明<textarea value={source.license.notice ?? ''} onChange={(event) => setSource({ ...source, license: { ...source.license, notice: event.target.value || null } })} rows={2} placeholder="可选 notice" /></label><label>来源说明 URL<input value={source.license.sourceUrl ?? ''} onChange={(event) => setSource({ ...source, license: { ...source.license, sourceUrl: event.target.value || null } })} placeholder="仅作为元数据保存" /></label><button type="submit" disabled={busy === 'register'}>{busy === 'register' ? '正在建立索引…' : '登记并索引'}</button></form>
      </aside>

      <main className="docs-runtime__search"><div className="docs-runtime__section-title"><div><span>02</span><h3>全文检索</h3></div><small>/ 聚焦 · ↑↓ 浏览 · Enter 定位</small></div><form onSubmit={(event) => void runSearch(event)}><div className="docs-runtime__query"><span aria-hidden="true">⌕</span><input ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索本地 Markdown / HTML / JSON" aria-label="搜索本地文档" /><kbd>/</kbd><button type="submit" disabled={busy === 'search'}>{busy === 'search' ? '检索中…' : '搜索'}</button></div><label className="docs-runtime__context">项目上下文（空格或逗号分隔，用于本地排序加权）<input value={context} onChange={(event) => setContext(event.target.value)} placeholder="ArkTS UIAbility module-name" /></label></form>
        <div className="docs-runtime__results" tabIndex={0} data-docs-results="true" aria-label="搜索结果列表">{search.availability === 'unavailable' ? <Empty title="搜索 unavailable" detail={describeUnavailable(search.unavailableReason)} /> : search.error ? <Empty title="搜索错误" detail={search.error} /> : search.results.length === 0 ? <Empty title="等待真实查询" detail="结果只会来自 hcodeDocs/local/search；这里没有示例或占位命中。" /> : <ol>{search.results.map((result, index) => <li key={`${result.sourceId}:${result.relativePath}`} className={selectedResult === index ? 'is-active' : ''}><button type="button" onFocus={() => setSelectedResult(index)} onClick={() => openResult(index)}><div><span>{String(index + 1).padStart(2, '0')}</span><strong>{result.title}</strong><em>{result.score}</em></div><code>{result.sourceId} / {result.relativePath}:{result.line}:{result.column}</code><p>{result.summary}</p><footer><span>{result.license.identifier}</span><span>{result.license.notice ?? '无附加许可证声明'}</span></footer></button></li>)}</ol>}</div>
      </main>

      <aside className="docs-runtime__detail" aria-label="结果详情"><div className="docs-runtime__section-title"><div><span>03</span><h3>定位与来源</h3></div></div>{search.results[selectedResult] ? <ResultDetail result={search.results[selectedResult]} onOpen={() => openResult(selectedResult)} canOpen={Boolean(onOpenLocation)} /> : <Empty title="未选择结果" detail="运行真实本地搜索后，摘要、许可证和来源相对定位会显示在这里。" />}</aside>
    </div>
  </section>;
}

function Metric({ label, value }: { label: string; value: string | number }) { return <div><span>{label}</span><strong>{value}</strong></div>; }
function Empty({ title, detail }: { title: string; detail: string }) { return <div className="docs-runtime__empty"><span aria-hidden="true">◇</span><strong>{title}</strong><p>{detail}</p></div>; }
function ResultDetail({ result, onOpen, canOpen }: { result: DocsSearchResponse['results'][number]; onOpen: () => void; canOpen: boolean }) { return <article className="docs-runtime__result-detail"><p className="docs-runtime__result-source">{result.sourceId}</p><h3>{result.title}</h3><code>{result.relativePath}</code><dl><div><dt>行</dt><dd>{result.line}</dd></div><div><dt>列</dt><dd>{result.column}</dd></div><div><dt>相关度</dt><dd>{result.score}</dd></div></dl><h4>命中摘要</h4><p>{result.summary}</p><h4>许可证</h4><strong>{result.license.identifier}</strong><p>{result.license.notice ?? 'Runtime 未记录附加 notice。'}</p>{result.sourceUrl && <div className="docs-runtime__metadata"><span>来源 URL（仅元数据，不自动访问）</span><code>{result.sourceUrl}</code></div>}<button type="button" onClick={onOpen}>{canOpen ? '在宿主中定位' : '显示定位状态'}</button></article>; }
