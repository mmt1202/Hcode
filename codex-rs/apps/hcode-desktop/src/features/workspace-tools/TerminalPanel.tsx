import { useEffect, useRef } from 'react';
import type { WorkspaceToolsController, WorkspaceToolsState } from './types';

export function TerminalPanel({ state, controller }: { state: WorkspaceToolsState; controller: WorkspaceToolsController }) {
  const outputRef = useRef<HTMLPreElement>(null);
  const active = state.terminals.find((terminal) => terminal.id === state.activeTerminalId) ?? state.terminals[0];
  useEffect(() => { if (outputRef.current) outputRef.current.scrollTop = outputRef.current.scrollHeight; }, [active?.output]);
  return <section className="workspace-tools__section">
    <div className="workspace-tools__terminal-tabs">
      {state.terminals.map((terminal) => <button type="button" key={terminal.id} data-active={terminal.id === active?.id || undefined} onClick={() => controller.selectTerminal(terminal.id)}><span data-status={terminal.status} />{terminal.title}</button>)}
    </div>
    {active ? <>
      <div className="workspace-tools__terminal-meta"><span title={active.cwd}>{active.command ?? active.cwd ?? active.title}</span><div>{active.status === 'running' && controller.abortTerminal && <button type="button" onClick={() => controller.abortTerminal?.(active.id)}>中止</button>}{controller.clearTerminalOutput && <button type="button" onClick={() => controller.clearTerminalOutput?.(active.id)}>清空</button>}</div></div>
      <pre className="workspace-tools__terminal-output" ref={outputRef} aria-live="polite">{active.output || '等待命令输出…'}{active.exitCode !== undefined && `\n\n[进程退出: ${active.exitCode}]`}</pre>
    </> : <div className="workspace-tools__empty">没有终端会话</div>}
  </section>;
}
