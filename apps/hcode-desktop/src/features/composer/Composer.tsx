import { Paperclip, Send, Settings2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { findComposerTrigger, replaceComposerTrigger } from "./triggers";

function createSuggestions(runtime: AppServerRuntimeController) {
  const skillItems = (runtime.skills?.data ?? [])
    .flatMap((entry) => entry.skills)
    .slice(0, 18)
    .map((skill) => `$${skill.interface?.displayName ?? skill.name}`);
  const pluginItems = (runtime.plugins?.marketplaces ?? [])
    .flatMap((marketplace) => marketplace.plugins)
    .slice(0, 12)
    .map((plugin) => `@plugin:${plugin.name}`);
  const mcpItems = (runtime.mcpServers?.data ?? [])
    .slice(0, 12)
    .map((server) => `@mcp:${server.name}`);
  const workspaceItems = [
    "@docs",
    "@workspace",
    "@file",
    "@thread",
    "@diff",
    ...pluginItems,
    ...mcpItems,
  ];

  return {
    "/": ["/analyze", "/build", "/diagnose", "/migrate", "/review", "/search", "/skills", "/threads"],
    "@": workspaceItems,
    "$": skillItems.length > 0 ? skillItems : ["$skill"],
  } as const;
}

export function Composer({
  cachePercent,
  contextPercent,
  costUsd,
  disabled,
  modelLabel,
  onSend,
  runtime,
}: {
  cachePercent: number | null;
  contextPercent: number | null;
  costUsd: number | null;
  disabled?: boolean;
  modelLabel: string;
  onSend: (text: string) => Promise<void>;
  runtime: AppServerRuntimeController;
}) {
  const [value, setValue] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const cursor = textareaRef.current?.selectionStart ?? value.length;
  const suggestions = useMemo(() => createSuggestions(runtime), [runtime.mcpServers, runtime.plugins, runtime.skills]);
  const trigger = useMemo(() => findComposerTrigger(value, cursor), [value, cursor]);
  const visibleSuggestions = trigger
    ? suggestions[trigger.trigger].filter((item) =>
        item.toLowerCase().includes(trigger.query.toLowerCase()),
      )
    : [];
  const activeSuggestion = visibleSuggestions[highlightedIndex] ?? null;

  async function submit() {
    const text = value.trim();
    if (!text || disabled || isSending) {
      return;
    }

    setIsSending(true);
    setValue("");
    try {
      await onSend(text);
    } catch (error) {
      setValue(text);
      throw error;
    } finally {
      setIsSending(false);
    }
  }

  function applySuggestion(item: string) {
    if (!trigger) {
      return;
    }

    const nextValue = replaceComposerTrigger(value, trigger, item);
    setValue(nextValue);
    setHighlightedIndex(0);
    requestAnimationFrame(() => {
      const cursor = trigger.start + item.length;
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(cursor, cursor);
    });
  }

  function appendQuickToken(token: string) {
    setValue((current) => {
      const separator = current.trim().length > 0 && !current.endsWith(" ") ? " " : "";
      return `${current}${separator}${token} `;
    });
    setHighlightedIndex(0);
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  return (
    <section className="composer" aria-label="HCode 输入区">
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (trigger && visibleSuggestions.length > 0 && event.key === "ArrowDown") {
            event.preventDefault();
            setHighlightedIndex((current) => (current + 1) % visibleSuggestions.length);
            return;
          }
          if (trigger && visibleSuggestions.length > 0 && event.key === "ArrowUp") {
            event.preventDefault();
            setHighlightedIndex((current) => (current - 1 + visibleSuggestions.length) % visibleSuggestions.length);
            return;
          }
          if (trigger && visibleSuggestions.length > 0 && (event.key === "Enter" || event.key === "Tab") && activeSuggestion) {
            event.preventDefault();
            applySuggestion(activeSuggestion);
            return;
          }
          if (event.key === "Escape") {
            setHighlightedIndex(0);
            return;
          }
          if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
            event.preventDefault();
            void submit();
          }
        }}
        disabled={disabled || isSending}
        placeholder="给 HCode 一个任务，使用 / 命令、@ 引用、$ skill"
      />
      {trigger ? (
        <div className="composer-popover">
          {visibleSuggestions.length > 0 ? (
            visibleSuggestions.map((item, index) => (
              <button
                key={item}
                type="button"
                aria-pressed={index === highlightedIndex}
                className={index === highlightedIndex ? "composer-suggestion-active" : undefined}
                onClick={() => applySuggestion(item)}
              >
                {item}
              </button>
            ))
          ) : (
            <span>{trigger.trigger} 选择能力</span>
          )}
        </div>
      ) : null}
      <footer className="composer-actions">
        <div className="composer-action-group">
          <button type="button" aria-label="附件">
            <Paperclip size={16} />
          </button>
          <button type="button" onClick={() => appendQuickToken("/skills")}>/skills</button>
          <button type="button" onClick={() => appendQuickToken("@files")}>@ files</button>
          <button type="button" onClick={() => appendQuickToken("@mcp")}>MCP tools</button>
          <button type="button" onClick={() => appendQuickToken("@docs")}>@docs</button>
          <button type="button" onClick={() => appendQuickToken("mode:agent")}>mode: agent</button>
          <button type="button">
            <Settings2 size={16} /> {modelLabel}
          </button>
        </div>
        <div className="composer-action-group composer-usage">
          <span>Tokens {contextPercent === null ? "--" : `${contextPercent}%`}</span>
          <span>命中率 {cachePercent === null ? "--" : `${cachePercent}%`}</span>
          <span>费用 {costUsd === null ? "--" : `$${costUsd.toFixed(3)}`}</span>
        </div>
        <button
          type="button"
          aria-label="发送"
          disabled={disabled || isSending || !value.trim()}
          onClick={() => void submit()}
        >
          <Send size={16} />
        </button>
      </footer>
    </section>
  );
}
