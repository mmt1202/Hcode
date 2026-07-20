import React, { useEffect, useRef } from 'react';
import { marked } from 'marked';
import { useAppStore } from '@/stores/appStore';
import { getDisplayItems, type DisplayItem } from '@/stores/threadReducer';

marked.setOptions({ breaks: true, gfm: true });

function UserMessageItem({ item }: { item: DisplayItem }) {
  return (
    <div style={{
      display: 'flex',
      justifyContent: 'flex-end',
      padding: '4px 16px',
    }}>
      <div style={{
        maxWidth: '72%',
        background: 'var(--bg-tertiary)',
        border: '1px solid var(--border-color)',
        borderRadius: 'var(--radius-md)',
        padding: '8px 12px',
        color: 'var(--text-primary)',
        fontSize: 14,
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
      }}>
        {item.text ?? ''}
      </div>
    </div>
  );
}

function AgentMessageItem({ item }: { item: DisplayItem }) {
  const html = item.markdown
    ? marked(item.markdown) as string
    : '';

  return (
    <div style={{ padding: '4px 16px' }}>
      <div
        className="prose"
        dangerouslySetInnerHTML={{ __html: html }}
        style={{ maxWidth: '100%' }}
      />
      {item.isStreaming && <span className="cursor-blink" />}
    </div>
  );
}

function CommandExecutionItem({ item }: { item: DisplayItem }) {
  const statusColor = item.commandStatus === 'completed' ? 'var(--success)'
    : item.commandStatus === 'failed' ? 'var(--error)'
    : item.commandStatus === 'running' ? 'var(--warning)'
    : 'var(--text-muted)';

  return (
    <div style={{ padding: '4px 16px' }}>
      <div className="card" style={{ fontFamily: 'var(--font-mono)', fontSize: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
          <span style={{ color: 'var(--text-muted)' }}>$</span>
          <span style={{ color: 'var(--text-primary)', flex: 1, wordBreak: 'break-all' }}>
            {item.command}
          </span>
          <span style={{ fontSize: 11, color: statusColor }}>{item.commandStatus}</span>
          {item.exitCode != null && (
            <span className={`badge ${item.exitCode === 0 ? 'badge-success' : 'badge-error'}`}>
              exit {item.exitCode}
            </span>
          )}
        </div>
        {item.output && (
          <pre style={{
            maxHeight: 200,
            overflow: 'auto',
            background: 'var(--bg-primary)',
            border: '1px solid var(--border-color)',
            padding: '6px 10px',
            borderRadius: 'var(--radius-sm)',
            color: 'var(--text-secondary)',
            fontSize: 11,
            margin: 0,
          }}>
            {item.output}
          </pre>
        )}
      </div>
    </div>
  );
}

function FileChangeItem({ item }: { item: DisplayItem }) {
  const changes = (item.changes ?? []) as Array<{ path?: string; type?: string }>;

  return (
    <div style={{ padding: '4px 16px' }}>
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>文件变更</span>
          <span className={`badge ${item.fileChangeStatus === 'applied' ? 'badge-success' : 'badge-warning'}`}>
            {item.fileChangeStatus}
          </span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {changes.slice(0, 20).map((c, i) => (
            <div key={i} style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              fontFamily: 'var(--font-mono)',
              fontSize: 11,
              color: 'var(--text-secondary)',
            }}>
              <span style={{ color: c.type === 'delete' ? 'var(--error)' : 'var(--success)', width: 12 }}>
                {c.type === 'delete' ? '−' : '+'}
              </span>
              <span className="truncate">{c.path ?? ''}</span>
            </div>
          ))}
          {changes.length > 20 && (
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              +{changes.length - 20} more files
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function ReasoningItem({ item }: { item: DisplayItem }) {
  const [open, setOpen] = React.useState(false);

  return (
    <div style={{ padding: '4px 16px' }}>
      <button
        className="btn btn-ghost btn-sm"
        onClick={() => setOpen((v) => !v)}
        style={{ fontSize: 12 }}
      >
        {open ? '▾' : '▸'} 推理过程
        {item.summary && item.summary.length > 0 && (
          <span style={{ marginLeft: 6, color: 'var(--text-muted)' }}>
            {item.summary[0]?.slice(0, 60)}
          </span>
        )}
      </button>
      {open && (
        <div style={{
          marginTop: 6,
          padding: '8px 12px',
          background: 'var(--bg-tertiary)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-sm)',
          fontSize: 12,
          color: 'var(--text-secondary)',
          whiteSpace: 'pre-wrap',
          maxHeight: 300,
          overflow: 'auto',
        }}>
          {(item.reasoningContent ?? item.summary ?? []).join('\n\n')}
        </div>
      )}
    </div>
  );
}

function ApprovalItem({ item }: { item: DisplayItem }) {
  if (!item.approval) return null;

  const payload = item.approval.payload as {
    command?: string | null;
    cwd?: string | null;
    reason?: string | null;
    grantRoot?: string | null;
    permissions?: unknown;
  };
  const title = item.approval.type === 'commandExecution'
    ? '运行命令'
    : item.approval.type === 'fileChange'
      ? '应用文件修改'
      : '授予额外权限';
  const primary = payload.command ?? payload.grantRoot ?? payload.reason;
  const payloadStr = JSON.stringify(item.approval.payload, null, 2);

  return (
    <div style={{ padding: '4px 16px' }}>
      <div className="approval-card">
        <div className="approval-card__eyebrow">需要你的批准</div>
        <strong className="approval-card__title">{title}</strong>
        {primary && <div className="approval-card__command">{primary}</div>}
        {payload.cwd && <div className="approval-card__meta">工作目录 · {payload.cwd}</div>}
        {item.approval.type === 'permissions' && payload.permissions != null && (
          <details className="approval-card__details">
            <summary>查看请求的权限</summary>
            <pre>{JSON.stringify(payload.permissions, null, 2)}</pre>
          </details>
        )}
        {!primary && item.approval.type !== 'permissions' && (
          <details className="approval-card__details">
            <summary>查看请求详情</summary>
            <pre>{payloadStr.slice(0, 1200)}</pre>
          </details>
        )}
        <div className="approval-card__actions">
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => item.approval!.resolve('deny')}
          >
            拒绝
          </button>
          <button
            className="btn btn-ghost btn-sm"
            onClick={() => item.approval!.resolve('approveForSession')}
          >
            本次任务允许
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => item.approval!.resolve('approve')}
          >
            仅允许这一次
          </button>
        </div>
      </div>
    </div>
  );
}

function UserInputItem({ item }: { item: DisplayItem }) {
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const request = item.userInput;
  if (!request) return null;

  const complete = request.questions.every((question) => Boolean(answers[question.id]?.trim()));
  const submit = () => {
    request.resolve({
      answers: Object.fromEntries(
        request.questions.map((question) => [question.id, { answers: [answers[question.id].trim()] }]),
      ),
    });
  };

  return (
    <div style={{ padding: '4px 16px' }}>
      <section className="user-input-card" aria-label="HCode 需要补充信息">
        <div className="approval-card__eyebrow">HCode 需要补充信息</div>
        {request.questions.map((question) => (
          <fieldset key={question.id} className="user-input-card__question">
            <legend>{question.header}</legend>
            <p>{question.question}</p>
            {question.options?.map((option) => (
              <label key={option.label} className="user-input-card__option">
                <input
                  type="radio"
                  name={`${request.requestId}-${question.id}`}
                  checked={answers[question.id] === option.label}
                  onChange={() => setAnswers((current) => ({ ...current, [question.id]: option.label }))}
                />
                <span><strong>{option.label}</strong><small>{option.description}</small></span>
              </label>
            ))}
            {(!question.options || question.isOther) && (
              <input
                className="input"
                type={question.isSecret ? 'password' : 'text'}
                value={question.options?.some((option) => option.label === answers[question.id]) ? '' : (answers[question.id] ?? '')}
                placeholder={question.isOther ? '其他答案' : '请输入答案'}
                autoComplete={question.isSecret ? 'off' : undefined}
                onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: event.target.value }))}
              />
            )}
          </fieldset>
        ))}
        <div className="approval-card__actions">
          <button className="btn btn-primary btn-sm" disabled={!complete} onClick={submit}>提交答案</button>
        </div>
      </section>
    </div>
  );
}

function WarningBanner({ item }: { item: DisplayItem }) {
  return (
    <div style={{ padding: '4px 16px' }}>
      <div style={{
        background: 'rgba(224,155,61,.1)',
        border: '1px solid rgba(224,155,61,.3)',
        borderRadius: 'var(--radius-sm)',
        padding: '8px 12px',
        color: 'var(--warning)',
        fontSize: 13,
      }}>
        {item.message}
      </div>
    </div>
  );
}

function renderDisplayItem(item: DisplayItem) {
  switch (item.type) {
    case 'userMessage':   return <UserMessageItem key={item.id} item={item} />;
    case 'agentMessage':  return <AgentMessageItem key={item.id} item={item} />;
    case 'commandExecution': return <CommandExecutionItem key={item.id} item={item} />;
    case 'fileChange':    return <FileChangeItem key={item.id} item={item} />;
    case 'reasoning':     return <ReasoningItem key={item.id} item={item} />;
    case 'approval':      return <ApprovalItem key={item.id} item={item} />;
    case 'userInput':     return <UserInputItem key={item.id} item={item} />;
    case 'warning':       return <WarningBanner key={item.id} item={item} />;
    default:              return null;
  }
}

export default function Transcript() {
  const activeThreadId = useAppStore((s) => s.activeThreadId);
  const store = useAppStore();
  const bottomRef = useRef<HTMLDivElement>(null);

  const items = activeThreadId ? getDisplayItems(activeThreadId, store) : [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [items.length]);

  if (!activeThreadId) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        color: 'var(--text-muted)',
        gap: 8,
      }}>
        <div style={{ fontSize: 32 }}>HCode</div>
        <div style={{ fontSize: 14 }}>选择一个项目任务，或从下方开始新任务</div>
      </div>
    );
  }

  return (
    <div style={{
      height: '100%',
      overflowY: 'auto',
      paddingTop: 16,
      paddingBottom: 8,
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
    }}>
      {items.length === 0 ? (
        <div style={{ padding: 32, color: 'var(--text-muted)', textAlign: 'center', fontSize: 13 }}>
          发送第一条消息后，这个任务会保存到当前项目中
        </div>
      ) : (
        items.map(renderDisplayItem)
      )}
      <div ref={bottomRef} />
    </div>
  );
}
