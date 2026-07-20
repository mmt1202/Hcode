import { useCallback, useEffect, useMemo, useState } from 'react';

import { AutomationRuntimeController } from './controller';
import type { ApprovalQueueBridge, AutomationRequest, AutomationRuntimeSnapshot } from './types';
import './automation-runtime.css';

export interface AutomationRuntimePanelProps {
  request: AutomationRequest;
  approvalQueue?: ApprovalQueueBridge;
  className?: string;
}

const EMPTY: AutomationRuntimeSnapshot = {
  automation: {
    availability: 'unavailable', backgroundPolicy: null, clientConnected: null, jobCount: null,
    pendingRecoveryCount: null, notificationPendingCount: null, recovered: [], events: [], error: null,
  },
  bot: { availability: 'unavailable', exists: null, enabled: null, valid: null, connections: [], issues: [], error: null },
  approvals: null,
};

function renderTime(value: number): string {
  return new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'medium' }).format(value * 1000);
}

export function AutomationRuntimePanel({ request, approvalQueue, className }: AutomationRuntimePanelProps) {
  const controller = useMemo(() => new AutomationRuntimeController(request, approvalQueue), [request, approvalQueue]);
  const [snapshot, setSnapshot] = useState<AutomationRuntimeSnapshot>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const next = await controller.load();
    setSnapshot(next);
    setLoading(false);
  }, [controller]);

  useEffect(() => {
    let ignore = false;
    void controller.load().then((next) => {
      if (!ignore) {
        setSnapshot(next);
        setLoading(false);
      }
    });
    return () => { ignore = true; };
  }, [controller]);

  const policy = snapshot.automation.backgroundPolicy === 'continueWhileAppServerRuns'
    ? 'app-server 存活时继续'
    : snapshot.automation.backgroundPolicy === 'stopWhenClientDisconnects'
      ? '客户端断开即停止'
      : '待 Runtime 提供';

  return (
    <section className={`automation-runtime ${className ?? ''}`} aria-label="自动化 Runtime">
      <header className="automation-runtime__header">
        <div>
          <p className="automation-runtime__eyebrow">AUTOMATION / RUNTIME</p>
          <h2>计划任务与可靠性</h2>
          <p>读取单一 app-server 状态；不在桌面端创建第二个执行器。</p>
        </div>
        <button type="button" className="automation-runtime__refresh" onClick={() => void refresh()} disabled={loading}>
          {loading ? '正在同步…' : '刷新 Runtime'}
        </button>
      </header>

      {notice && <p className="automation-runtime__notice" role="status">{notice}</p>}
      {snapshot.automation.error && <p className="automation-runtime__error">自动化状态不可用：{snapshot.automation.error}</p>}

      <div className="automation-runtime__metrics">
        <Metric label="已持久化任务" value={snapshot.automation.jobCount} />
        <Metric label="等待恢复" value={snapshot.automation.pendingRecoveryCount} />
        <Metric label="待投递通知" value={snapshot.automation.notificationPendingCount} />
        <Metric label="后台策略" value={policy} text />
      </div>

      <div className="automation-runtime__grid">
        <article className="automation-runtime__card">
          <h3>启动恢复</h3>
          <p className="automation-runtime__muted">{snapshot.automation.clientConnected === true ? '本客户端已向 Runtime 报告连接。' : '连接状态尚未确认。'}</p>
          {snapshot.automation.recovered.length === 0 ? <Empty text="没有从 Runtime 返回的补跑或跳过决策。" /> : (
            <ul className="automation-runtime__actions">
              {snapshot.automation.recovered.map((action) => (
                <li key={`${action.jobId}:${action.action}`}><code>{action.jobId}</code><span>{action.action === 'runCatchUp' ? '已排队补跑一次' : '按策略跳过错过运行'}</span></li>
              ))}
            </ul>
          )}
        </article>

        <article className="automation-runtime__card">
          <h3>计划任务控制</h3>
          <p className="automation-runtime__muted">当前 Runtime 只公开聚合状态，未公开计划任务列表、创建、重试或取消接口。</p>
          <div className="automation-runtime__button-row">
            <button type="button" onClick={() => void controller.retry('').then((result) => setNotice(result.message))}>确认重试</button>
            <button type="button" onClick={() => void controller.cancel('').then((result) => setNotice(result.message))}>确认取消</button>
          </div>
        </article>

        <article className="automation-runtime__card automation-runtime__card--wide">
          <h3>任务事件时间线</h3>
          {snapshot.automation.events.length === 0 ? <Empty text="没有可导出的持久化事件。" /> : (
            <ol className="automation-runtime__timeline">
              {snapshot.automation.events.map((event) => (
                <li key={event.eventId}>
                  <time>{renderTime(event.occurredAt)}</time>
                  <strong>{event.kind}</strong>
                  <span>{event.detail}</span>
                  {event.threadId && <code>{event.threadId}</code>}
                </li>
              ))}
            </ol>
          )}
        </article>
      </div>

      <section className="automation-runtime__section">
        <div className="automation-runtime__section-heading"><h3>Bot 连接状态</h3><span>{snapshot.bot.availability === 'ready' ? '来自 hcodeBot/status/read' : '不可用'}</span></div>
        {snapshot.bot.error && <p className="automation-runtime__error">{snapshot.bot.error}</p>}
        {snapshot.bot.connections.length === 0 ? <Empty text="Runtime 未报告 Bot 连接；令牌和 secret_ref 不会在此模块显示。" /> : (
          <div className="automation-runtime__connections">
            {snapshot.bot.connections.map((connection) => (
              <div key={connection.platform} className="automation-runtime__connection">
                <strong>{connection.label}</strong><span>{connection.readiness}</span>
                <small>{connection.credentialConfigured ? '凭据引用已配置' : '缺少凭据引用'} · {connection.endpoint ? '端点已配置' : '缺少端点'}</small>
              </div>
            ))}
          </div>
        )}
        {snapshot.bot.issues.map((issue) => <p className="automation-runtime__issue" key={`${issue.platform}:${issue.field}:${issue.message}`}>{issue.field}：{issue.message}</p>)}
      </section>

      <section className="automation-runtime__section">
        <div className="automation-runtime__section-heading"><h3>人工审批队列</h3><span>{snapshot.approvals ? '已接入' : '待集成'}</span></div>
        {!snapshot.approvals ? <Empty text="需要集成人员把现有 Runtime server-request 审批桥接注入 approvalQueue。" /> : snapshot.approvals.length === 0 ? <Empty text="没有待审批操作。" /> : (
          <div className="automation-runtime__approvals">
            {snapshot.approvals.map((approval) => (
              <div key={approval.id} className="automation-runtime__approval">
                <div><strong>{approval.title}</strong><p>{approval.detail}</p><small>{renderTime(approval.requestedAt)}</small></div>
                <div className="automation-runtime__button-row">
                  <button type="button" onClick={() => void controller.resolveApproval(approval.id, 'deny').then((result) => { setNotice(result.message); void refresh(); })}>拒绝</button>
                  <button type="button" className="automation-runtime__approve" onClick={() => void controller.resolveApproval(approval.id, 'approve').then((result) => { setNotice(result.message); void refresh(); })}>批准</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}

function Metric({ label, value, text = false }: { label: string; value: number | string | null; text?: boolean }) {
  return <div className="automation-runtime__metric"><span>{label}</span><strong className={text ? 'automation-runtime__metric-text' : ''}>{value ?? '—'}</strong></div>;
}

function Empty({ text }: { text: string }) {
  return <p className="automation-runtime__empty">{text}</p>;
}
