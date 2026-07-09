import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import {
  selectCacheHitPercent,
  selectContextLeftPercent,
} from "../threads/threadSelectors";

function formatNumber(value: number) {
  return new Intl.NumberFormat("zh-CN").format(value);
}

export function ContextStatsPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const thread = runtime.selectedThread;
  if (!thread) {
    return (
      <section className="context-stats-panel">
        <header className="panel-title-row">
          <h2>上下文与成本</h2>
          <span>Reasonix 增强</span>
        </header>
        <p className="integration-note">等待真实线程和 token usage 事件。</p>
      </section>
    );
  }

  const contextLeft = selectContextLeftPercent(thread);
  const cacheHit = selectCacheHitPercent(thread);
  const cacheMiss = Math.max(
    0,
    thread.usage.promptTokens - thread.usage.cacheReadTokens,
  );

  return (
    <section className="context-stats-panel">
      <header className="panel-title-row">
        <h2>上下文与成本</h2>
        <span>实时统计</span>
      </header>
      <div className="context-window-meter">
        <div>
          <span>上下文窗口</span>
          <strong>{contextLeft}%</strong>
        </div>
        <meter min={0} max={100} value={contextLeft} />
      </div>
      <dl className="metric-list">
        <div>
          <dt>Context left</dt>
          <dd>{contextLeft}%</dd>
        </div>
        <div>
          <dt>Window</dt>
          <dd>{formatNumber(thread.usage.contextWindow)}</dd>
        </div>
        <div>
          <dt>Prompt</dt>
          <dd>{formatNumber(thread.usage.promptTokens)}</dd>
        </div>
        <div>
          <dt>Completion</dt>
          <dd>{formatNumber(thread.usage.completionTokens)}</dd>
        </div>
        <div>
          <dt>Reasoning</dt>
          <dd>{formatNumber(thread.usage.reasoningTokens)}</dd>
        </div>
        <div>
          <dt>Cache hit</dt>
          <dd>{cacheHit}%</dd>
        </div>
        <div>
          <dt>Cache miss</dt>
          <dd>{formatNumber(cacheMiss)}</dd>
        </div>
        <div>
          <dt>Session cost</dt>
          <dd>${thread.usage.totalCostUsd.toFixed(3)}</dd>
        </div>
      </dl>
      <p className="integration-note">
        当前显示来自真实 thread/tokenUsage 事件；费用、余额和来源拆分仍需要 app-server 聚合 API。
      </p>
    </section>
  );
}
