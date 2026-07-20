import { useState } from 'react';
import type {
  InboxActionDescriptor,
  InboxActionInput,
  InboxCapabilities,
  InboxItem,
  InboxItemAction,
} from './types';

const kindCopy: Record<InboxItem['kind'], { eyebrow: string; title: string }> = {
  approval: { eyebrow: 'APPROVAL REQUIRED', title: '等待你的审批' },
  failedTask: { eyebrow: 'RUNTIME FAILURE', title: '任务执行失败' },
  inputRequired: { eyebrow: 'INPUT REQUIRED', title: 'Agent 需要更多信息' },
  completed: { eyebrow: 'TASK COMPLETED', title: '任务已经完成' },
};

const actionCapability: Partial<Record<InboxItemAction, keyof InboxCapabilities>> = {
  approve: 'approve',
  reject: 'reject',
  submitInput: 'submitInput',
  retry: 'retry',
  cancel: 'cancel',
};

interface InboxDetailProps {
  item?: InboxItem;
  capabilities: InboxCapabilities;
  busy: boolean;
  onAction(input: InboxActionInput): void;
  onNavigate(): void;
}

export function InboxDetail({ item, capabilities, busy, onAction, onNavigate }: InboxDetailProps) {
  const [input, setInput] = useState('');
  if (!item) return <aside className="inbox-detail empty"><span>◎</span><strong>选择一条通知</strong><p>查看任务上下文、Runtime 错误和可执行操作。</p></aside>;
  const primaryActions = item.actions.filter((action) => ['approve', 'reject', 'submitInput', 'retry', 'cancel'].includes(action.action));
  const secondaryActions = item.actions.filter((action) => !primaryActions.includes(action));
  const inputAction = primaryActions.find((action) => action.requiresText || action.action === 'submitInput');
  const regularActions = primaryActions.filter((action) => action !== inputAction);
  const context = kindCopy[item.kind];
  return <aside className="inbox-detail">
    <header>
      <span className={`inbox-detail-mark ${item.kind}`}>{item.kind === 'approval' ? '✓' : item.kind === 'failedTask' ? '!' : item.kind === 'inputRequired' ? '?' : '↗'}</span>
      <div><span className="inbox-eyebrow">{context.eyebrow}</span><h2>{item.title}</h2><p>{context.title}</p></div>
    </header>
    <div className="inbox-detail-scroll">
      {item.summary && <p className="inbox-detail-summary">{item.summary}</p>}
      {item.body && <section className="inbox-message"><h3>详细信息</h3><p>{item.body}</p></section>}
      {item.runtimeError && <section className="inbox-runtime-error">
        <span>RUNTIME ERROR</span><strong>{item.runtimeError.message}</strong>
        {item.runtimeError.code && <code>{item.runtimeError.code}</code>}
        {item.runtimeError.details && <details><summary>查看技术详情</summary><pre>{item.runtimeError.details}</pre></details>}
      </section>}
      {(item.projectName || item.taskTitle || item.threadId || item.turnId) && <section><h3>上下文</h3><dl className="inbox-context-list">
        {item.projectName && <div><dt>项目</dt><dd>{item.projectName}</dd></div>}
        {item.taskTitle && <div><dt>任务</dt><dd>{item.taskTitle}</dd></div>}
        {item.threadId && <div><dt>任务 ID</dt><dd><code>{item.threadId}</code></dd></div>}
        {item.turnId && <div><dt>Turn ID</dt><dd><code>{item.turnId}</code></dd></div>}
        <div><dt>发生时间</dt><dd>{new Date(item.createdAt).toLocaleString()}</dd></div>
      </dl></section>}
      {item.metadata && Object.keys(item.metadata).length > 0 && <section><h3>Runtime 元数据</h3><dl className="inbox-context-list">{Object.entries(item.metadata).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{isSensitiveKey(key) ? '已隐藏' : value}</dd></div>)}</dl></section>}
      {inputAction && <section className="inbox-input-action"><h3>{inputAction.label}</h3><textarea value={input} onChange={(event) => setInput(event.target.value)} rows={4} placeholder={inputAction.placeholder ?? '输入要发送给 Agent 的信息…'} /><ActionAvailability action={inputAction} capabilities={capabilities} /><button className="inbox-button primary" disabled={busy || !input.trim() || !isActionAvailable(inputAction, capabilities)} onClick={() => { onAction({ action: inputAction.action, text: input.trim() }); setInput(''); }}>{busy ? '发送中…' : inputAction.label}</button></section>}
      {regularActions.length > 0 && <section><h3>处理</h3><div className="inbox-primary-actions">{regularActions.map((action) => <div key={action.action}><button className={`inbox-button ${action.destructive || action.action === 'reject' || action.action === 'cancel' ? 'danger' : 'primary'}`} disabled={busy || !isActionAvailable(action, capabilities)} title={unavailableReason(action, capabilities)} onClick={() => onAction({ action: action.action })}>{busy ? '处理中…' : action.label}</button><ActionAvailability action={action} capabilities={capabilities} /></div>)}</div></section>}
    </div>
    <footer>
      <button className="inbox-button subtle" disabled={!capabilities.navigate.available} title={capabilities.navigate.reason} onClick={onNavigate}>转到任务 ↗</button>
      <div>{secondaryActions.map((action) => <button key={action.action} className="inbox-text-button" disabled={busy || !isActionAvailable(action, capabilities)} title={unavailableReason(action, capabilities)} onClick={() => onAction({ action: action.action })}>{action.label}</button>)}</div>
    </footer>
  </aside>;
}

function isSensitiveKey(key: string) {
  return /secret|token|password|credential|api[-_]?key/i.test(key);
}

function isActionAvailable(action: InboxActionDescriptor, capabilities: InboxCapabilities) {
  if (action.disabledReason) return false;
  const capabilityName = actionCapability[action.action];
  return capabilityName ? capabilities[capabilityName].available : capabilities.bulk.available;
}

function unavailableReason(action: InboxActionDescriptor, capabilities: InboxCapabilities) {
  if (action.disabledReason) return action.disabledReason;
  const capabilityName = actionCapability[action.action];
  return capabilityName ? capabilities[capabilityName].reason : capabilities.bulk.reason;
}

function ActionAvailability({ action, capabilities }: { action: InboxActionDescriptor; capabilities: InboxCapabilities }) {
  if (isActionAvailable(action, capabilities)) return null;
  return <small className="inbox-action-unavailable">{unavailableReason(action, capabilities) ?? '当前 Runtime 不支持此操作'}</small>;
}
