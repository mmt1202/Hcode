import { Archive, Download, Plus, RefreshCw, Search, Trash2, Upload } from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { MemoryRuntime, sanitizeMemoryText, type MemoryDraft, type MemoryEntry, type MemoryImportPreview, type MemoryScope } from "../memory/memoryRuntime";
import "./advancedRuntime.css";

function formatTime(value: number | null) {
  if (!value) return "--";
  return new Date(value * 1000).toLocaleString("zh-CN");
}

function downloadText(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/json;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function MemoryCenterPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const workspaceRoot = runtime.selectedThread?.cwd ?? runtime.connection.workspaceRoot ?? "";
  const projectId = workspaceRoot;
  const api = useMemo(() => new MemoryRuntime(runtime.connection.url), [runtime.connection.url]);
  const [scopeKind, setScopeKind] = useState<"workspace" | "project">("workspace");
  const [query, setQuery] = useState("");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [entries, setEntries] = useState<MemoryEntry[]>([]);
  const [capacity, setCapacity] = useState({ observed: 0, limit: 200, exact: true, reason: null as string | null });
  const [selected, setSelected] = useState<MemoryEntry | null>(null);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<MemoryImportPreview | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const scope = useMemo<MemoryScope>(() => scopeKind === "project"
    ? { kind: "project", workspaceRoot, projectId }
    : { kind: "workspace", workspaceRoot }, [projectId, scopeKind, workspaceRoot]);

  const refresh = useCallback(async () => {
    if (!workspaceRoot || runtime.connection.status !== "connected") {
      setEntries([]);
      setMessage("请选择工作区并连接 HCode Runtime");
      return;
    }
    setBusy(true);
    try {
      const snapshot = await api.search(scope, query, includeArchived);
      setEntries(snapshot.entries);
      setCapacity(snapshot.capacity);
      setSelected((current) => snapshot.entries.find((item) => item.id === current?.id) ?? null);
      setMessage(null);
    } catch (error) {
      setEntries([]);
      setMessage(error instanceof Error ? error.message : "Memory 读取失败");
    } finally {
      setBusy(false);
    }
  }, [api, includeArchived, query, runtime.connection.status, scope, workspaceRoot]);

  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 180);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  async function selectEntry(entry: MemoryEntry) {
    setSelected(entry);
    try {
      setSelected(await api.get(scope, entry.id));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "读取 Memory 详情失败");
    }
  }

  async function save(draft: MemoryDraft) {
    setBusy(true);
    try {
      const saved = await api.save(scope, draft);
      setCreating(false);
      setSelected(saved);
      setMessage("Memory 已由你的显式操作保存");
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }

  async function archiveSelected() {
    if (!selected || !confirm(`确认归档“${selected.title}”？`)) return;
    await api.archive(scope, selected.id);
    setMessage("Memory 已归档");
    await refresh();
  }

  async function deleteSelected() {
    if (!selected || !confirm(`永久删除“${selected.title}”？此操作不可恢复。`)) return;
    await api.delete(scope, selected.id);
    setSelected(null);
    setMessage("Memory 已永久删除");
    await refresh();
  }

  async function exportMemory() {
    if (!confirm(`确认导出当前 ${scopeKind === "project" ? "Project" : "Workspace"} scope？导出前会再次脱敏。`)) return;
    try {
      const prepared = await api.prepareExport(scope, includeArchived);
      downloadText(prepared.filename, prepared.json);
      setMessage(`安全导出完成${prepared.redactionCount ? `，二次脱敏 ${prepared.redactionCount} 条` : ""}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "导出失败");
    }
  }

  async function previewImport(file: File) {
    try {
      setImportPreview(api.previewImport(scope, await file.text()));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "导入预览失败");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function commitImport() {
    if (!importPreview) return;
    try {
      const imported = await api.commitImport(scope, importPreview);
      setImportPreview(null);
      setMessage(`已安全导入 ${imported.length} 条 Memory`);
      await refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "导入失败");
    }
  }

  return (
    <div className="advanced-runtime-page memory-center-page">
      <header className="workspace-page-header">
        <div><h2>Memory 管理中心</h2><p>只保存你明确提交的条目；不会自动采集对话、附件或项目文件。</p></div>
        <div className="workspace-page-actions">
          <button className="workspace-action-button" type="button" onClick={() => void refresh()}><RefreshCw size={15} />刷新</button>
          <button className="workspace-action-button primary" type="button" disabled={!workspaceRoot} onClick={() => setCreating(true)}><Plus size={15} />新建</button>
        </div>
      </header>

      <div className="advanced-runtime-note"><strong>显式保存边界：</strong>敏感字段会在请求前、展示前和导入导出前再次脱敏。</div>
      {message ? <p className="integration-note">{message}</p> : null}

      <div className="advanced-runtime-toolbar">
        <div className="advanced-runtime-tabs">
          <button type="button" aria-pressed={scopeKind === "workspace"} onClick={() => { setScopeKind("workspace"); setSelected(null); }}>Workspace Scope</button>
          <button type="button" aria-pressed={scopeKind === "project"} disabled={!projectId} onClick={() => { setScopeKind("project"); setSelected(null); }}>Project Scope</button>
        </div>
        <label style={{ flex: 1, minWidth: 220 }}><Search size={14} /><input className="advanced-runtime-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索标题、内容和标签" /></label>
        <label><input type="checkbox" checked={includeArchived} onChange={(event) => setIncludeArchived(event.target.checked)} /> 包含归档</label>
        <input ref={fileRef} hidden type="file" accept="application/json,.json" onChange={(event) => event.target.files?.[0] && void previewImport(event.target.files[0])} />
        <button type="button" onClick={() => fileRef.current?.click()}><Upload size={14} />安全导入</button>
        <button type="button" onClick={() => void exportMemory()}><Download size={14} />安全导出</button>
      </div>

      <div className="advanced-runtime-metrics">
        <div className="advanced-runtime-metric"><span>当前可见</span><strong>{entries.length}</strong></div>
        <div className="advanced-runtime-metric"><span>观测容量</span><strong>{capacity.observed}/{capacity.limit}</strong></div>
        <div className="advanced-runtime-metric"><span>容量精度</span><strong>{capacity.exact ? "精确" : "截断"}</strong></div>
        <div className="advanced-runtime-metric"><span>Scope</span><strong>{scopeKind}</strong></div>
      </div>
      {capacity.reason ? <p className="advanced-runtime-muted">{capacity.reason}</p> : null}

      <div className="advanced-runtime-split">
        <section className="advanced-runtime-card">
          <header><div><h3>Memory 条目</h3><p>{busy ? "正在同步…" : `${entries.length} 条结果`}</p></div></header>
          <div className="advanced-runtime-list">
            {entries.map((entry) => <button type="button" className={`advanced-runtime-row${selected?.id === entry.id ? " is-selected" : ""}`} key={entry.id} onClick={() => void selectEntry(entry)}>
              <div className="advanced-runtime-row-main"><strong>{entry.title || "无标题"}</strong><small>{entry.content.slice(0, 120)}</small><small>{entry.tags.join(" · ") || "无标签"}</small></div>
              <span className="advanced-runtime-badge">{entry.archivedAt ? "已归档" : entry.source === "imported" ? "已导入" : "显式保存"}</span>
            </button>)}
            {!entries.length && !busy ? <div className="advanced-runtime-empty">当前 scope 没有匹配的 Memory。</div> : null}
          </div>
        </section>

        <section className="advanced-runtime-card">
          {creating ? <MemoryComposer busy={busy} scopeKind={scopeKind} onSave={save} onCancel={() => setCreating(false)} /> : selected ? <>
            <header><div><h3>{selected.title}</h3><p>{selected.source === "explicitUser" ? "用户显式保存" : "安全导入"}</p></div><span className="advanced-runtime-badge">{selected.archivedAt ? "已归档" : "活跃"}</span></header>
            <p style={{ whiteSpace: "pre-wrap", marginTop: 16 }}>{selected.content}</p>
            <div className="advanced-runtime-toolbar" style={{ marginTop: 16 }}>{selected.tags.map((tag) => <span className="advanced-runtime-badge" key={tag}>{tag}</span>)}</div>
            <dl><dt>创建时间</dt><dd>{formatTime(selected.createdAt)}</dd><dt>更新时间</dt><dd>{formatTime(selected.updatedAt)}</dd><dt>归档时间</dt><dd>{formatTime(selected.archivedAt)}</dd><dt>ID</dt><dd><code>{selected.id}</code></dd></dl>
            <div className="advanced-runtime-actions"><button type="button" onClick={() => void archiveSelected()}><Archive size={14} />归档</button><button className="danger" type="button" onClick={() => void deleteSelected()}><Trash2 size={14} />永久删除</button></div>
          </> : <div className="advanced-runtime-empty">选择一条 Memory 查看详情，或显式创建新条目。</div>}
        </section>
      </div>

      {importPreview ? <section className="advanced-runtime-card">
        <header><div><h3>安全导入预览</h3><p>指纹 {importPreview.fingerprint}</p></div><span className="advanced-runtime-badge">{importPreview.entryCount} 条</span></header>
        <p>二次脱敏：{importPreview.redactionCount} 条。{importPreview.warnings.join("；")}</p>
        <div className="advanced-runtime-actions"><button type="button" onClick={() => setImportPreview(null)}>取消</button><button type="button" onClick={() => void commitImport()}>确认导入</button></div>
      </section> : null}
    </div>
  );
}

function MemoryComposer({ busy, scopeKind, onSave, onCancel }: { busy: boolean; scopeKind: string; onSave: (draft: MemoryDraft) => Promise<void>; onCancel: () => void }) {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tags, setTags] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    void onSave({ title, content, tags: tags.split(",").map((tag) => tag.trim()).filter(Boolean) });
  }
  return <form onSubmit={submit}>
    <header><div><h3>新建 Memory</h3><p>{scopeKind} scope · 只有提交后才会写入 Runtime</p></div></header>
    <div className="advanced-runtime-form" style={{ marginTop: 14 }}>
      <label className="is-wide"><span>标题</span><input autoFocus required maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
      <label className="is-wide"><span>内容</span><textarea required rows={10} maxLength={4096} value={content} onChange={(event) => setContent(event.target.value)} /></label>
      <label className="is-wide"><span>标签</span><input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="逗号分隔，最多 16 个" /></label>
    </div>
    <div className="advanced-runtime-note" style={{ marginTop: 12 }}>安全预览：{sanitizeMemoryText(content) || "尚未输入内容"}</div>
    <div className="advanced-runtime-actions" style={{ marginTop: 12 }}><button type="button" onClick={onCancel}>取消</button><button type="submit" disabled={busy || !title.trim() || !content.trim()}>显式保存</button></div>
  </form>;
}
