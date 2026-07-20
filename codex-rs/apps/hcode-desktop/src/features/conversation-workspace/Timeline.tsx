import React, { useEffect, useMemo, useRef, useState } from 'react';
import { marked } from 'marked';
import type { ApprovalRequest, Attachment, FileChange, TimelineItem } from './types';

marked.setOptions({ breaks: true, gfm: true });

const statusLabel = { pending: '等待中', running: '进行中', completed: '已完成', failed: '失败', cancelled: '已停止' };

function Status({ value }: { value?: TimelineItem['status'] }) {
  return value ? <span className={`hc-status hc-status--${value}`}>{statusLabel[value]}</span> : null;
}

function Attachments({ items, onOpen }: { items: Attachment[]; onOpen?: (path: string) => void }) {
  return <div className="hc-attachments">{items.map((item) => (
    <button className="hc-attachment" key={item.id} onClick={() => onOpen?.(item.path)} type="button">
      {item.previewUrl ? <img src={item.previewUrl} alt="" /> : <span className="hc-file-icon">{item.kind === 'image' ? '▧' : '⌑'}</span>}
      <span><strong>{item.name}</strong><small>{item.sizeLabel ?? item.path}</small></span>
    </button>
  ))}</div>;
}

function Disclosure({ title, meta, running, children }: { title: string; meta?: React.ReactNode; running?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(Boolean(running));
  useEffect(() => { if (running) setOpen(true); }, [running]);
  return <section className={`hc-event ${open ? 'is-open' : ''}`}>
    <button className="hc-event__head" type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
      <span className="hc-event__chevron">›</span><strong>{title}</strong>{meta}<span className="hc-event__spacer" />
      {running && <span className="hc-pulse" aria-label="进行中" />}
    </button>
    {open && <div className="hc-event__body">{children}</div>}
  </section>;
}

function FileChanges({ changes, onOpen }: { changes: FileChange[]; onOpen?: (path: string) => void }) {
  return <div className="hc-change-list">{changes.map((change) => (
    <button type="button" key={`${change.kind}:${change.path}`} onClick={() => onOpen?.(change.path)}>
      <span className={`hc-change-kind hc-change-kind--${change.kind}`}>{change.kind === 'add' ? 'A' : change.kind === 'delete' ? 'D' : change.kind === 'rename' ? 'R' : 'M'}</span>
      <span className="hc-change-path">{change.previousPath ? `${change.previousPath} → ` : ''}{change.path}</span>
      {change.additions != null && <span className="hc-additions">+{change.additions}</span>}
      {change.deletions != null && <span className="hc-deletions">−{change.deletions}</span>}
    </button>
  ))}</div>;
}

function Approval({ request, resolve }: { request: ApprovalRequest; resolve: (id: string, value: 'approve' | 'approveForSession' | 'deny') => void }) {
  if (request.resolvedAs) return <section className="hc-approval is-resolved"><div><span>审批已处理</span><strong>{request.title}</strong></div><span>{request.resolvedAs === 'denied' ? '已拒绝' : '已允许'}</span></section>;
  return <section className="hc-approval">
    <div className="hc-approval__title"><span>需要批准</span><strong>{request.title}</strong>{request.description && <p>{request.description}</p>}</div>
    {(request.command || request.cwd) && <div className="hc-command"><code>{request.command}</code>{request.cwd && <small>{request.cwd}</small>}</div>}
    {request.details && <details><summary>查看详情</summary><pre>{request.details}</pre></details>}
    <div className="hc-approval__actions"><button type="button" onClick={() => resolve(request.id, 'deny')}>拒绝</button>{request.allowSession !== false && <button type="button" onClick={() => resolve(request.id, 'approveForSession')}>本任务允许</button>}<button className="is-primary" type="button" onClick={() => resolve(request.id, 'approve')}>允许一次</button></div>
  </section>;
}

export interface TimelineProps { items: TimelineItem[]; emptyState?: React.ReactNode; onOpenFile?: (path: string) => void; onResolveApproval: (id: string, decision: 'approve' | 'approveForSession' | 'deny') => void; }

export function Timeline({ items, emptyState, onOpenFile, onResolveApproval }: TimelineProps) {
  const endRef = useRef<HTMLDivElement>(null);
  const signature = items.map((item) => `${item.id}:${item.status ?? ''}:${item.type === 'assistant' ? item.markdown.length : ''}`).join('|');
  useEffect(() => endRef.current?.scrollIntoView({ block: 'end' }), [signature]);
  const rendered = useMemo(() => items.map((item) => {
    switch (item.type) {
      case 'user': return <article className="hc-user" key={item.id}><div>{item.text}</div>{item.attachments?.length ? <Attachments items={item.attachments} onOpen={onOpenFile} /> : null}</article>;
      case 'assistant': return <article className="hc-assistant" key={item.id}><div className="hc-markdown" dangerouslySetInnerHTML={{ __html: marked(item.markdown) as string }} />{item.streaming && <span className="hc-stream-caret" />}</article>;
      case 'reasoning': return <Disclosure key={item.id} title={item.title ?? '思考过程'} running={item.streaming || item.status === 'running'}><div className="hc-reasoning">{item.content}</div></Disclosure>;
      case 'plan': return <Disclosure key={item.id} title={item.title ?? '执行计划'} meta={<Status value={item.status} />} running={item.status === 'running'}><ol className="hc-plan">{item.steps.map((step) => <li className={`is-${step.status}`} key={step.id}><span>{step.status === 'completed' ? '✓' : step.status === 'inProgress' ? '●' : '○'}</span>{step.text}</li>)}</ol></Disclosure>;
      case 'tool': return <Disclosure key={item.id} title={item.name} meta={<><span className="hc-event__summary">{item.summary}</span><Status value={item.status} /></>} running={item.status === 'running'}>{item.input && <><label>输入</label><pre>{item.input}</pre></>}{item.output && <><label>输出</label><pre>{item.output}</pre></>}</Disclosure>;
      case 'command': return <Disclosure key={item.id} title="运行命令" meta={<Status value={item.status} />} running={item.status === 'running'}><div className="hc-command"><code>$ {item.command}</code>{item.cwd && <small>{item.cwd}</small>}</div>{item.output && <pre>{item.output}</pre>}{item.exitCode != null && <small>退出代码 {item.exitCode}</small>}</Disclosure>;
      case 'fileChange': return <Disclosure key={item.id} title={item.title ?? `文件变更 · ${item.changes.length}`} meta={<Status value={item.status} />}><FileChanges changes={item.changes} onOpen={onOpenFile} /></Disclosure>;
      case 'approval': return <Approval key={item.id} request={item.request} resolve={onResolveApproval} />;
      case 'notice': return <div className={`hc-notice hc-notice--${item.tone ?? 'info'}`} key={item.id}>{item.text}</div>;
    }
  }), [items, onOpenFile, onResolveApproval]);
  return <div className="hc-timeline" role="log" aria-live="polite">{rendered.length ? rendered : <div className="hc-empty">{emptyState ?? '描述你想完成的任务，HCode 会在这里展示执行过程。'}</div>}<div ref={endRef} /></div>;
}
