import { useEffect, useMemo, useState } from "react";
import type {
  MemoryCenterController,
  MemoryDraft,
  MemoryRecord,
  MemoryScope,
  MemoryScopeOption,
} from "./types";

interface MemoryEditorProps {
  controller: MemoryCenterController;
  record: MemoryRecord | null;
  creating: boolean;
  busy: boolean;
  onSave: (draft: MemoryDraft) => Promise<void>;
  onCancel: () => void;
}

const emptyDraft: MemoryDraft = {
  title: "",
  content: "",
  scope: "global",
  scopeId: null,
  tags: [],
  revision: null,
};

export function MemoryEditor({
  controller,
  record,
  creating,
  busy,
  onSave,
  onCancel,
}: MemoryEditorProps) {
  const [draft, setDraft] = useState<MemoryDraft>(emptyDraft);
  const [tagText, setTagText] = useState("");
  const [scopeOptions, setScopeOptions] = useState<MemoryScopeOption[]>([]);
  const [scopeError, setScopeError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(
      record
        ? {
            title: record.title,
            content: record.content,
            scope: record.scope,
            scopeId: record.scopeId,
            tags: record.tags,
            revision: record.revision,
          }
        : emptyDraft,
    );
    setTagText(record?.tags.join(", ") ?? "");
  }, [record, creating]);

  useEffect(() => {
    if (draft.scope === "global") {
      setScopeOptions([]);
      setScopeError(null);
      return;
    }
    if (!controller.capabilities.scopeOptions || !controller.listScopeOptions) {
      setScopeOptions([]);
      setScopeError("当前 Runtime 不支持加载作用域选项");
      return;
    }
    let cancelled = false;
    setScopeError(null);
    controller
      .listScopeOptions(draft.scope)
      .then((options) => {
        if (!cancelled) setScopeOptions(options);
      })
      .catch((error: unknown) => {
        if (!cancelled) setScopeError(error instanceof Error ? error.message : "加载作用域失败");
      });
    return () => {
      cancelled = true;
    };
  }, [controller, draft.scope]);

  const canSave = useMemo(
    () =>
      draft.title.trim().length > 0 &&
      draft.content.trim().length > 0 &&
      (draft.scope === "global" || Boolean(draft.scopeId)) &&
      !busy,
    [busy, draft],
  );

  const updateScope = (scope: MemoryScope) => {
    setDraft((current) => ({ ...current, scope, scopeId: scope === "global" ? null : undefined }));
  };

  return (
    <section className="memory-editor" aria-label={creating ? "新建 Memory" : "编辑 Memory"}>
      <header className="memory-editor__header">
        <div>
          <span className="memory-kicker">{creating ? "NEW MEMORY" : "MEMORY DETAIL"}</span>
          <h2>{creating ? "添加 Memory" : record?.title ?? "Memory 详情"}</h2>
        </div>
        <button className="memory-icon-button" type="button" onClick={onCancel} aria-label="关闭编辑器">
          ×
        </button>
      </header>

      <div className="memory-editor__body">
        <label className="memory-field">
          <span>标题</span>
          <input
            autoFocus
            value={draft.title}
            onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
            placeholder="用于快速识别这条 Memory"
          />
        </label>

        <fieldset className="memory-fieldset">
          <legend>作用域</legend>
          <div className="memory-segmented">
            {(["global", "project", "task"] as const).map((scope) => (
              <button
                key={scope}
                type="button"
                aria-pressed={draft.scope === scope}
                onClick={() => updateScope(scope)}
              >
                {scope === "global" ? "全局" : scope === "project" ? "项目" : "任务"}
              </button>
            ))}
          </div>
        </fieldset>

        {draft.scope !== "global" && (
          <label className="memory-field">
            <span>{draft.scope === "project" ? "项目" : "任务"}</span>
            <select
              value={draft.scopeId ?? ""}
              onChange={(event) => setDraft((current) => ({ ...current, scopeId: event.target.value || null }))}
              disabled={Boolean(scopeError)}
            >
              <option value="">请选择</option>
              {scopeOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
            {scopeError && <small className="memory-inline-error">{scopeError}</small>}
          </label>
        )}

        <label className="memory-field memory-field--grow">
          <span>内容</span>
          <textarea
            value={draft.content}
            onChange={(event) => setDraft((current) => ({ ...current, content: event.target.value }))}
            placeholder="记录稳定、可复用且有明确作用域的上下文"
          />
        </label>

        <label className="memory-field">
          <span>标签</span>
          <input
            value={tagText}
            onChange={(event) => {
              const value = event.target.value;
              setTagText(value);
              setDraft((current) => ({
                ...current,
                tags: value.split(",").map((tag) => tag.trim()).filter(Boolean),
              }));
            }}
            placeholder="偏好, 架构, HarmonyOS"
          />
          <small>使用逗号分隔</small>
        </label>
      </div>

      <footer className="memory-editor__footer">
        <button className="memory-button memory-button--ghost" type="button" onClick={onCancel}>
          取消
        </button>
        <button
          className="memory-button memory-button--primary"
          type="button"
          disabled={!canSave}
          onClick={() => void onSave(draft)}
        >
          {busy ? "保存中…" : "保存"}
        </button>
      </footer>
    </section>
  );
}

