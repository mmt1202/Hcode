import { formatBytes, formatDuration, formatPercent, formatTimestamp } from './formatters';
import type {
  RuntimeCapabilityAvailability,
  RuntimeComponentHealth,
  RuntimeHealthIssue,
} from './types';

interface ComponentHealthGridProps {
  components: RuntimeComponentHealth[];
  issues: RuntimeHealthIssue[];
  restartCapability: RuntimeCapabilityAvailability;
  recoveryCapability: RuntimeCapabilityAvailability;
  busyAction?: string;
  onRestart: (componentId: string) => void;
  onRecover: (issueId: string, actionId: string) => void;
}

const healthText: Record<RuntimeComponentHealth['health'], string> = {
  healthy: '正常', degraded: '性能下降', unhealthy: '异常', unknown: '状态未知', unavailable: '不可用',
};
const connectionText: Record<RuntimeComponentHealth['connection'], string> = {
  connected: '已连接', connecting: '连接中', reconnecting: '重连中', disconnected: '已断开', error: '连接错误', unavailable: '不支持',
};
const matchText: Record<RuntimeComponentHealth['versionMatch'], string> = {
  exact: '完全匹配', compatible: '协议兼容', mismatch: '版本不匹配', unknown: '未确认', unavailable: '不可用',
};

export function ComponentHealthGrid({
  components,
  issues,
  restartCapability,
  recoveryCapability,
  busyAction,
  onRestart,
  onRecover,
}: ComponentHealthGridProps) {
  return (
    <div className="runtime-health-overview">
      <div className="runtime-component-grid">
        {components.map((component) => {
          const process = component.process;
          const metrics = [
            process?.pid !== undefined ? `PID ${process.pid}` : undefined,
            formatPercent(process?.cpuPercent) ? `CPU ${formatPercent(process?.cpuPercent)}` : undefined,
            formatBytes(process?.residentMemoryBytes) ? `内存 ${formatBytes(process?.residentMemoryBytes)}` : undefined,
            formatDuration(process?.uptimeSeconds) ? `运行 ${formatDuration(process?.uptimeSeconds)}` : undefined,
          ].filter(Boolean);
          return (
            <article key={component.id} className={`runtime-component-card health-${component.health}`}>
              <header>
                <div className="runtime-component-identity">
                  <span>{component.kind === 'client' ? 'UI' : component.kind === 'appServer' ? 'AS' : component.kind === 'core' ? 'CR' : 'RT'}</span>
                  <div><strong>{component.name}</strong><small>{component.description ?? component.kind}</small></div>
                </div>
                <span className={`runtime-health-badge ${component.health}`}><i />{healthText[component.health]}</span>
              </header>
              <div className="runtime-version-row">
                <div><small>当前版本</small><strong>{component.version ?? '未报告'}</strong>{component.build && <em>Build {component.build}</em>}</div>
                <div className={`runtime-version-match ${component.versionMatch}`}><span>{matchText[component.versionMatch]}</span><small>{component.expectedVersion ? `期望 ${component.expectedVersion}` : component.expectedProtocolVersion ? `协议 ${component.expectedProtocolVersion}` : '无期望版本数据'}</small></div>
              </div>
              <div className="runtime-component-status">
                <span className={`connection-${component.connection}`}><i />{connectionText[component.connection]}</span>
                {component.lastHeartbeatAt && <span>心跳 {formatTimestamp(component.lastHeartbeatAt, false)}</span>}
                {component.endpointLabel && <span title={component.endpointLabel}>{component.endpointLabel}</span>}
              </div>
              {component.statusMessage && <p className="runtime-component-message">{component.statusMessage}</p>}
              {process && (
                <details className="runtime-process-details">
                  <summary><span>进程信息</span><em>{metrics.join(' · ') || 'Runtime 未报告进程指标'}</em></summary>
                  <dl>
                    <div><dt>PID</dt><dd>{process.pid ?? '未报告'}</dd></div>
                    <div><dt>父进程</dt><dd>{process.parentPid ?? '未报告'}</dd></div>
                    <div><dt>启动时间</dt><dd>{formatTimestamp(process.startedAt) ?? '未报告'}</dd></div>
                    <div><dt>平台</dt><dd>{[process.platform, process.architecture].filter(Boolean).join(' / ') || '未报告'}</dd></div>
                    <div className="wide"><dt>可执行文件</dt><dd title={process.executablePath}>{process.executablePath ?? '未报告'}</dd></div>
                    <div className="wide"><dt>工作目录</dt><dd title={process.workingDirectory}>{process.workingDirectory ?? '未报告'}</dd></div>
                  </dl>
                </details>
              )}
              {component.managed && component.kind !== 'client' && (
                <footer><button className="runtime-health-button quiet" disabled={!restartCapability.available || busyAction === `restart:${component.id}`} title={restartCapability.reason} onClick={() => onRestart(component.id)}>{busyAction === `restart:${component.id}` ? '重启中…' : '重启组件'}</button></footer>
              )}
            </article>
          );
        })}
      </div>

      <section className="runtime-health-issues">
        <header><div><span className="runtime-health-kicker">RECOVERY</span><h2>当前问题</h2></div><span>{issues.length} 项</span></header>
        {issues.length === 0 ? <div className="runtime-health-empty compact"><strong>Runtime 未报告活动问题</strong><span>问题出现后会在这里显示恢复建议。</span></div> : (
          <div className="runtime-issue-list">{issues.map((issue) => (
            <article key={issue.id} className={`runtime-issue severity-${issue.severity}`}>
              <i />
              <div><span>{issue.code ?? issue.severity.toUpperCase()}</span><strong>{issue.title}</strong><p>{issue.message}</p>{issue.details && <details><summary>技术详情</summary><pre>{issue.details}</pre></details>}</div>
              <aside>{issue.recoveryActions.map((action) => <button key={action.id} className={`runtime-health-button ${action.destructive ? 'danger' : 'quiet'}`} disabled={!recoveryCapability.available || busyAction === `recovery:${issue.id}:${action.id}`} title={recoveryCapability.reason ?? action.description} onClick={() => onRecover(issue.id, action.id)}>{busyAction === `recovery:${issue.id}:${action.id}` ? '执行中…' : action.label}</button>)}</aside>
            </article>
          ))}</div>
        )}
      </section>
    </div>
  );
}

