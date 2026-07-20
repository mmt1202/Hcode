import { KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { redactTerminalOutput, TerminalRuntimeController } from './controller';
import type { OutputChunk, TerminalRequest, TerminalRuntimeBridge } from './types';
import './terminal-runtime.css';

export interface TerminalRuntimePanelProps { request: TerminalRequest; bridge?: TerminalRuntimeBridge; className?: string; }
export function TerminalRuntimePanel({ request: _request, bridge, className }: TerminalRuntimePanelProps) {
  const controller = useMemo(() => new TerminalRuntimeController(bridge), [bridge]);
  const [snapshot, setSnapshot] = useState(() => controller.load()); const [output, setOutput] = useState<readonly OutputChunk[]>([]); const [follow, setFollow] = useState(true); const [notice, setNotice] = useState<string | null>(null); const outputRef = useRef<HTMLPreElement>(null);
  const refresh = useCallback(() => setSnapshot(controller.load()), [controller]);
  useEffect(() => { refresh(); const plan = controller.load().plan; return plan ? controller.subscribe(plan, (chunk) => setOutput((current) => [...current.slice(-1999), chunk])) : undefined; }, [controller, refresh]);
  useEffect(() => { if (follow) outputRef.current?.scrollTo({ top: outputRef.current.scrollHeight }); }, [output, follow]);
  const copy = async () => { const text = output.map((chunk) => chunk.text).join(''); try { await navigator.clipboard.writeText(redactTerminalOutput(text)); setNotice('已复制已脱敏输出。'); } catch { setNotice('剪贴板不可用。'); } };
  const keyDown = (event: KeyboardEvent<HTMLElement>) => { if (event.key === 'r') { event.preventDefault(); refresh(); } if (event.key === 'c' && (event.ctrlKey || event.metaKey)) { event.preventDefault(); void copy(); } if (event.key === 'End') { event.preventDefault(); setFollow(true); } };
  const plan = snapshot.plan;
  return <section className={`terminal-runtime ${className ?? ''}`} tabIndex={0} onKeyDown={keyDown} aria-label="终端 Runtime">
    <header><div><p>TERMINAL / SANDBOX</p><h2>受控命令运行台</h2><span>仅展示现有 Runtime 的命令与输出；不会绕过 sandbox 或 approval。</span></div><button type="button" onClick={refresh}>刷新 <kbd>R</kbd></button></header>
    {notice && <p className="terminal-runtime__notice" role="status">{notice}</p>}{snapshot.error && <p className="terminal-runtime__error">{snapshot.error}</p>}
    <div className="terminal-runtime__plan"><strong>命令计划</strong>{plan ? <><code>{plan.argv.join(' ')}</code><span>目录：{plan.cwd ?? 'Runtime 未声明'} · sandbox：{plan.sandbox} · approval：{plan.approval} · {plan.status}</span><div><button type="button" onClick={() => void controller.start(plan).then((result) => { setNotice(result.message); refresh(); })}>提交计划</button><button type="button" onClick={() => void controller.terminate(plan.processId).then((result) => { setNotice(result.message); refresh(); })}>取消</button><button type="button" onClick={() => void controller.reconnect(plan.processId).then((result) => setNotice(result.message))}>重连输出</button></div></> : <p>没有从 Runtime 获得命令计划；命令执行不可用。</p>}</div>
    <div className="terminal-runtime__grid"><article><h3>流式输出 <small>End 跟随 · Ctrl/Cmd+C 复制</small></h3><pre ref={outputRef} onScroll={(event) => { const node = event.currentTarget; setFollow(node.scrollTop + node.clientHeight >= node.scrollHeight - 4); }}>{output.length === 0 ? '等待真实 stdout/stderr 事件…' : output.map((chunk) => <code className={chunk.stream} key={chunk.id}>{chunk.text}</code>)}</pre><button type="button" onClick={() => void copy()}>复制已脱敏输出</button><label><input type="checkbox" checked={follow} onChange={(event) => setFollow(event.target.checked)} /> 跟随最新输出</label></article><aside><h3>安全提示</h3><ul><li>输出中的常见 Token、Bearer 与环境变量赋值会脱敏。</li><li>进程与输出均为连接作用域；断连后由 Runtime 决定终止。</li><li>本模块不解释 shell 文本，不创建绕过审批的执行路径。</li></ul><h3>历史</h3>{snapshot.history === null ? <p>未接入历史桥接。</p> : snapshot.history.length === 0 ? <p>Runtime 未报告命令历史。</p> : <ol>{snapshot.history.map((entry) => <li key={entry.processId}><code>{entry.argv.join(' ')}</code><span>{entry.status}{entry.exitCode === null ? '' : ` · exit ${entry.exitCode}`}</span></li>)}</ol>}</aside></div>
  </section>;
}
