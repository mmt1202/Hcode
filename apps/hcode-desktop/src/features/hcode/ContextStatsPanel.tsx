import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import {
  selectCacheHitPercent,
  selectContextLeftPercent,
} from "../threads/threadSelectors";
import { formatCount } from "../workspacePages/shared";

function formatNumber(value: number) {
  return new Intl.NumberFormat("zh-CN").format(value);
}

export function ContextStatsPanel({ runtime }: { runtime: AppServerRuntimeController }) {
  const thread = runtime.selectedThread;
  const goal = runtime.selectedThreadGoal;
  const accountSummary = runtime.accountUsage?.summary;
  const rateLimit = runtime.accountRateLimits?.rateLimits;
  if (!thread) {
    return (
      <section className="context-stats-panel">
        <header className="panel-title-row">
          <h2>上下文与成本</h2>
          <span>Reasonix 增强</span>
        </header>
        <p className="integration-note">选择或创建线程后显示 token usage、缓存命中率和费用。</p>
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
          <dt>Provider bill</dt>
          <dd>{thread.usage.totalCostUsd > 0 ? `$${thread.usage.totalCostUsd.toFixed(3)}` : "--"}</dd>
        </div>
        <div>
          <dt>Goal</dt>
          <dd>{goal ? goal.status : "--"}</dd>
        </div>
        <div>
          <dt>Goal tokens</dt>
          <dd>{goal ? `${formatNumber(goal.tokensUsed)}/${goal.tokenBudget ?? "--"}` : "--"}</dd>
        </div>
        <div>
          <dt>Lifetime</dt>
          <dd>{accountSummary?.lifetimeTokens ? formatCount(accountSummary.lifetimeTokens) : "--"}</dd>
        </div>
        <div>
          <dt>Rate limit</dt>
          <dd>{rateLimit?.primary ? `${rateLimit.primary.usedPercent}%` : "--"}</dd>
        </div>
      </dl>
      <p className="integration-note">
        当前统计来自真实 thread/tokenUsage 事件；账单金额仅在 provider 返回可核算费用时展示。
      </p>
    </section>
  );
}
