import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MemoryEditor } from "./MemoryEditor";
import type {
  MemoryCenterProps,
  MemoryConflictResolution,
  MemoryDraft,
  MemoryQuery,
  MemoryRecord,
  MemoryScope,
  MemorySource,
  MemoryStatus,
} from "./types";
import "./memory-center.css";

const scopeLabels: Record<MemoryScope, string> = { global: "全局", project: "项目", task: "任务" };
const statusLabels: Record<MemoryStatus, string> = { enabled: "已启用", disabled: "已停用", conflicted: "有冲突" };
const sourceLabels: Record<MemorySource, string> = {
  user: "手动创建",
  agent: "Agent",
  import: "导入",
  workspace: "工作区",
  system: "系统",
  unknown: "未知来源",
};

const defaultQuery: MemoryQuery = { search: "", scopes: [], statuses: [], sources: [] };

function formatTime(value?: string | null) {
  if (!value) return "未知时间";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function capabilityMessage(action: string) {
  return `当前 Runtime 不支持${action}`;
}

export function MemoryCenter({ controller, initialProjectId, initialTaskId, onClose }: MemoryCenterProps) {
  const [query, setQuery] = useState<MemoryQuery>({ ...defaultQuery, projectId: initialProjectId, taskId: initialTaskId });
  const [items, setItems] = useState<MemoryRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<MemoryRecord | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async (append = false, cursor?: string | null) => {
    if (!controller.capabilities.list) {
      setLoading(false);
      setError(capabilityMessage("读取 Memory 列表"));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const page = await controller.list(query, cursor);
      setItems((current) => (append ? [...current, ...page.items] : page.items));
      setNextCursor(page.nextCursor ?? null);
      setTotal(page.total ?? null);
      if (!append && selectedId && !page.items.some((item) => item.id === selectedId)) {
        setSelectedId(null);
        setSelected(null);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Memory 加载失败");
    } finally {
      setLoading(false);
    }
  }, [controller, query, selectedId]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 180);
    return () => window.clearTimeout(timer);
  }, [load]);

  const selectRecord = async (record: MemoryRecord) => {
    setSelectedId(record.id);
    setSelected(record);
    setEditing(false);
    setCreating(false);
    setError(null);
    if (!controller.capabilities.read || !controller.read) return;
    try {
      setSelected(await controller.read(record.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Memory 详情加载失败");
    }
  };

  const save = async (draft: MemoryDraft) => {
    setBusy(true);
    setError(null);
    try {
      let saved: MemoryRecord;
      if (creating) {
        if (!controller.capabilities.create || !controller.create) throw new Error(capabilityMessage("创建 Memory"));
        saved = await controller.create(draft);
      } else {
        if (!selected || !controller.capabilities.update || !controller.update) throw new Error(capabilityMessage("编辑 Memory"));
        saved = await controller.update(selected.id, draft);
      }
      setSelected(saved);
      setSelectedId(saved.id);
      setEditing(false);
      setCreating(false);
      setNotice("Memory 已保存");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "保存失败");
    } finally {
      setBusy(false);
    }
  };

  const toggleEnabled = async () => {
    if (!selected || !controller.capabilities.toggle || !controller.setEnabled) {
      setError(capabilityMessage("启停 Memory"));
      return;
    }
    setBusy(true);
    try {
      const updated = await controller.setEnabled(selected.id, selected.status === "disabled", selected.revision);
      setSelected(updated);
      setNotice(updated.status === "disabled" ? "Memory 已停用" : "Memory 已启用");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "状态更新失败");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!selected || !controller.capabilities.delete || !controller.delete) {
      setError(capabilityMessage("删除 Memory"));
      return;
    }
    setBusy(true);
    try {
      await controller.delete(selected.id, selected.revision);
      setSelected(null);
      setSelectedId(null);
      setConfirmDelete(false);
      setNotice("Memory 已删除");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "删除失败");
    } finally {
      setBusy(false);
    }
  };

  const resolveConflict = async (resolution: MemoryConflictResolution) => {
    if (!selected || !controller.capabilities.resolveConflict || !controller.resolveConflict) {
      setError(capabilityMessage("解决 Memory 冲突"));
      return;
    }
    setBusy(true);
    try {
      const updated = await controller.resolveConflict(selected.id, resolution);
      setSelected(updated);
      setNotice("冲突已解决");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "冲突解决失败");
    } finally {
      setBusy(false);
    }
  };

  const exportMemories = async () => {
    if (!controller.capabilities.export || !controller.export) {
      setError(capabilityMessage("导出 Memory"));
      return;
    }
    try {
      await controller.export({ query, ids: selected ? [selected.id] : undefined });
      setNotice(selected ? "已请求导出当前 Memory" : "已请求导出筛选结果");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "导出失败");
    }
  };

  const importMemories = async (file: File) => {
    if (!controller.capabilities.import || !controller.import) {
      setError(capabilityMessage("导入 Memory"));
      return;
    }
    setBusy(true);
    try {
      const result = await controller.import({ file });
      setNotice(`已导入 ${result.imported} 条，跳过 ${result.skipped} 条`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "导入失败");
    } finally {
      setBusy(false);
      if (importRef.current) importRef.current.value = "";
    }
  };

  const filteredCount = total ?? items.length;
  const activeFilterCount = query.scopes.length + query.statuses.length + query.sources.length;
  const detail = useMemo(() => selected, [selected]);

  return (
    <div className="memory-center">
      <header className="memory-center__topbar">
        <div>
          <span className="memory-kicker">CONTEXT &amp; PERSONALIZATION</span>
          <h1>Memory</h1>
          <p>管理 Agent 在不同作用域中可使用的持久上下文。</p>
        </div>
        <div className="memory-toolbar">
          <input ref={importRef} hidden type="file" accept=".json,.jsonl,.md" onChange={(event) => event.target.files?.[0] && void importMemories(event.target.files[0])} />
          <button className="memory-button memory-button--ghost" type="button" onClick={() => importRef.current?.click()} disabled={busy}>导入</button>
          <button className="memory-button memory-button--ghost" type="button" onClick={() => void exportMemories()} disabled={busy}>导出</button>
          <button className="memory-button memory-button--primary" type="button" onClick={() => { setCreating(true); setEditing(true); setSelected(null); setSelectedId(null); }}>新建 Memory</button>
          {onClose && <button className="memory-icon-button" type="button" onClick={onClose} aria-label="关闭 Memory 中心">×</button>}
        </div>
      </header>

      {(error || notice) && (
        <div className={`memory-banner ${error ? "memory-banner--error" : "memory-banner--notice"}`} role={error ? "alert" : "status"}>
          <span>{error ?? notice}</span>
          <button type="button" onClick={() => { setError(null); setNotice(null); }} aria-label="关闭提示">×</button>
        </div>
      )}

      <div className="memory-center__controls">
        <label className="memory-search">
          <span aria-hidden="true">⌕</span>
          <input value={query.search} onChange={(event) => setQuery((current) => ({ ...current, search: event.target.value }))} placeholder="搜索标题、内容或标签" />
        </label>
        <div className="memory-filter-group" aria-label="作用域筛选">
          {(["global", "project", "task"] as const).map((scope) => {
            const active = query.scopes.includes(scope);
            return <button key={scope} type="button" aria-pressed={active} onClick={() => setQuery((current) => ({ ...current, scopes: active ? current.scopes.filter((item) => item !== scope) : [...current.scopes, scope] }))}>{scopeLabels[scope]}</button>;
          })}
        </div>
        <select aria-label="状态筛选" value={query.statuses[0] ?? ""} onChange={(event) => setQuery((current) => ({ ...current, statuses: event.target.value ? [event.target.value as MemoryStatus] : [] }))}>
          <option value="">全部状态</option>
          <option value="enabled">已启用</option>
          <option value="disabled">已停用</option>
          <option value="conflicted">有冲突</option>
        </select>
        <select aria-label="来源筛选" value={query.sources[0] ?? ""} onChange={(event) => setQuery((current) => ({ ...current, sources: event.target.value ? [event.target.value as MemorySource] : [] }))}>
          <option value="">全部来源</option>
          <option value="user">手动创建</option>
          <option value="agent">Agent</option>
          <option value="import">导入</option>
          <option value="workspace">工作区</option>
          <option value="system">系统</option>
          <option value="unknown">未知来源</option>
        </select>
        {activeFilterCount > 0 && <button className="memory-link-button" type="button" onClick={() => setQuery((current) => ({ ...current, scopes: [], statuses: [], sources: [] }))}>清除筛选 ({activeFilterCount})</button>}
      </div>

      <main className="memory-center__main">
        <section className="memory-list" aria-label="Memory 列表">
          <div className="memory-list__summary"><strong>{filteredCount}</strong><span>条 Memory</span>{loading && <span className="memory-spinner" aria-label="加载中" />}</div>
          {!loading && items.length === 0 && <div className="memory-empty"><span aria-hidden="true">◇</span><h2>没有匹配的 Memory</h2><p>{controller.capabilities.list ? "调整筛选条件，或创建第一条真实 Memory。" : capabilityMessage("读取 Memory")}</p></div>}
          <div className="memory-list__items">
            {items.map((item) => (
              <button key={item.id} type="button" className={`memory-card ${selectedId === item.id ? "is-selected" : ""}`} onClick={() => void selectRecord(item)}>
                <div className="memory-card__top"><span className={`memory-status memory-status--${item.status}`}>{statusLabels[item.status]}</span><span className="memory-scope">{scopeLabels[item.scope]}</span></div>
                <strong>{item.title}</strong>
                <p>{item.content}</p>
                <div className="memory-card__meta"><span>{item.sourceLabel ?? sourceLabels[item.source]}</span><time>{formatTime(item.updatedAt)}</time></div>
              </button>
            ))}
          </div>
          {nextCursor && <button className="memory-button memory-button--ghost memory-load-more" type="button" disabled={loading} onClick={() => void load(true, nextCursor)}>加载更多</button>}
        </section>

        {editing ? (
          <MemoryEditor controller={controller} record={selected} creating={creating} busy={busy} onSave={save} onCancel={() => { setEditing(false); setCreating(false); }} />
        ) : detail ? (
          <section className="memory-detail" aria-label="Memory 详情">
            <header><div><span className="memory-kicker">{scopeLabels[detail.scope]} MEMORY</span><h2>{detail.title}</h2></div><span className={`memory-status memory-status--${detail.status}`}>{statusLabels[detail.status]}</span></header>
            {detail.conflict && <div className="memory-conflict" role="alert"><strong>检测到版本冲突</strong><p>{detail.conflict.message}</p><div><button type="button" onClick={() => void resolveConflict("useCurrent")}>保留当前版本</button><button type="button" onClick={() => void resolveConflict("useRemote")}>使用远端版本</button><button type="button" onClick={() => { setEditing(true); setCreating(false); }}>手动合并</button></div></div>}
            <div className="memory-detail__content">{detail.content}</div>
            {detail.tags.length > 0 && <div className="memory-tags">{detail.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>}
            <dl className="memory-metadata"><div><dt>作用域</dt><dd>{detail.scopeLabel ?? scopeLabels[detail.scope]}</dd></div><div><dt>来源</dt><dd>{detail.sourceLabel ?? sourceLabels[detail.source]}</dd></div><div><dt>创建时间</dt><dd>{formatTime(detail.createdAt)}</dd></div><div><dt>更新时间</dt><dd>{formatTime(detail.updatedAt)}</dd></div></dl>
            <footer><button className="memory-button memory-button--ghost" type="button" onClick={() => void toggleEnabled()} disabled={busy}>{detail.status === "disabled" ? "启用" : "停用"}</button><button className="memory-button memory-button--ghost" type="button" onClick={() => { setEditing(true); setCreating(false); }}>编辑</button><button className="memory-button memory-button--danger" type="button" onClick={() => setConfirmDelete(true)}>删除</button></footer>
          </section>
        ) : (
          <section className="memory-detail memory-detail--empty"><span aria-hidden="true">◎</span><h2>选择一条 Memory</h2><p>查看内容、作用域、来源、版本状态与可用操作。</p></section>
        )}
      </main>

      {confirmDelete && detail && <div className="memory-dialog-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setConfirmDelete(false)}><div className="memory-dialog" role="alertdialog" aria-modal="true" aria-labelledby="memory-delete-title"><h2 id="memory-delete-title">删除 Memory？</h2><p>“{detail.title}”将从其作用域中移除。此操作需要 Runtime 确认，且可能无法撤销。</p><div><button className="memory-button memory-button--ghost" type="button" onClick={() => setConfirmDelete(false)}>取消</button><button className="memory-button memory-button--danger" type="button" disabled={busy} onClick={() => void remove()}>{busy ? "删除中…" : "确认删除"}</button></div></div></div>}
    </div>
  );
}
