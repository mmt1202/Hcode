import { Paperclip, Send, Settings2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { findComposerTrigger, replaceComposerTrigger } from "./triggers";

const suggestions = {
  "/": ["/analyze", "/build", "/diagnose", "/migrate"],
  "@": ["@docs", "@workspace", "@file", "@plugin"],
  "$": ["$hcode-arkts-fix", "$hcode-migration", "$hcode-webview-debug"],
};

export function Composer({
  cachePercent,
  contextPercent,
  costUsd,
  disabled,
  modelLabel,
  onSend,
}: {
  cachePercent: number | null;
  contextPercent: number | null;
  costUsd: number | null;
  disabled?: boolean;
  modelLabel: string;
  onSend: (text: string) => Promise<void>;
}) {
  const [value, setValue] = useState("");
  const [isSending, setIsSending] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const cursor = textareaRef.current?.selectionStart ?? value.length;
  const trigger = useMemo(() => findComposerTrigger(value, cursor), [value, cursor]);
  const visibleSuggestions = trigger
    ? suggestions[trigger.trigger].filter((item) =>
        item.toLowerCase().includes(trigger.query.toLowerCase()),
      )
    : [];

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
    requestAnimationFrame(() => textareaRef.current?.focus());
  }

  return (
    <section className="composer" aria-label="HCode 输入区">
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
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
            visibleSuggestions.map((item) => (
              <button key={item} type="button" onClick={() => applySuggestion(item)}>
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
          <button type="button" onClick={() => appendQuickToken("mode:agent")}>mode: agent</button>
          <button type="button">
            <Settings2 size={16} /> {modelLabel}
          </button>
        </div>
        <div className="composer-action-group composer-usage">
          <span>Tokens {contextPercent === null ? "等待" : `${contextPercent}%`}</span>
          <span>命中率 {cachePercent === null ? "等待" : `${cachePercent}%`}</span>
          <span>费用 {costUsd === null ? "等待" : `$${costUsd.toFixed(3)}`}</span>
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
