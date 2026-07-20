import { Copy, ExternalLink, Square, Terminal } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { findPreviewCandidates } from "./previewCandidates";
import { TerminalOutput } from "../timeline/TerminalOutput";

const MAX_COMMANDS = 100;
const MAX_OUTPUT_CHARS = 100_000;

const statusLabels = {
  completed: "已完成",
  failed: "失败",
  queued: "排队中",
  running: "运行中",
} as const;

export function CommandInspector({ runtime, selectedKey }: {
  runtime: AppServerRuntimeController;
  selectedKey?: string;
}) {
  const commands = useMemo(() => (runtime.selectedThread?.items ?? [])
    .filter((item) => item.type === "commandExecution")
    .slice(-MAX_COMMANDS), [runtime.selectedThread?.items]);
  const initialIndex = Math.max(0, commands.findIndex((command) => command.key === selectedKey));
  const [selectedIndex, setSelectedIndex] = useState(initialIndex);
  const selected = commands[selectedIndex] ?? commands[0] ?? null;
  const previewCandidates = useMemo(() => findPreviewCandidates(selected?.output ?? ""), [selected?.output]);

  useEffect(() => {
    const index = commands.findIndex((command) => command.key === selectedKey);
    if (index >= 0) setSelectedIndex(index);
  }, [commands, selectedKey]);

  return (
    <section className="hcode-panel inspector-list-panel command-workbench">
      <div className="panel-title-row"><h2>命令输出</h2><span>{commands.length} 次执行</span></div>
      {commands.length > 1 ? (
        <div className="command-session-list" aria-label="命令会话">
          {commands.map((command, index) => (
            <button aria-pressed={selected === command} key={command.key} onClick={() => setSelectedIndex(index)} type="button">
              <Terminal size={13} /><span>{command.command}</span><small>{statusLabels[command.status]}</small>
            </button>
          ))}
        </div>
      ) : null}
      {selected ? (
        <div className="command-session">
          <header>
            <span className={`command-status command-status-${selected.status}`}>{statusLabels[selected.status]}</span>
            {selected.exitCode !== null && selected.exitCode !== undefined ? <span>退出码 {selected.exitCode}</span> : null}
            {selected.durationMs ? <span>{(selected.durationMs / 1000).toFixed(2)}s</span> : null}
          </header>
          <div className="command-line"><span>›</span><code>{selected.command}</code></div>
          {selected.cwd ? <div className="command-cwd">cwd · {selected.cwd}</div> : null}
          <TerminalOutput output={selected.output || (selected.status === "running" ? "等待命令输出…" : "命令未返回输出。") } running={selected.status === "running"} title={`${selected.id}.log`} />
          {previewCandidates.length > 0 ? (
            <div className="command-previews" aria-label="真实预览入口">
              <span>预览</span>
              {previewCandidates.map((candidate) => <a href={candidate.url} key={candidate.url} rel="noreferrer" target="_blank"><ExternalLink size={12} />{candidate.label}</a>)}
            </div>
          ) : null}
          <footer>
            <button onClick={() => void navigator.clipboard?.writeText(selected.output)} type="button"><Copy size={13} />复制输出</button>
            {selected.status === "failed" ? <button onClick={() => void runtime.runSelectedThreadShellCommand(selected.command)} type="button"><Terminal size={12} />重新执行</button> : null}
            {selected.status === "running" && runtime.selectedThread?.activeTurnId ? <button className="command-stop" onClick={() => void runtime.interruptSelectedTurn()} type="button"><Square size={12} fill="currentColor" />停止当前任务</button> : null}
          </footer>
        </div>
      ) : <p className="integration-note">当前任务还没有真实命令执行记录。</p>}
    </section>
  );
}
