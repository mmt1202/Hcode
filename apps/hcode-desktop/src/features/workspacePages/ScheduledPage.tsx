import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { useEffect, useState } from "react";
import type { ThreadGoalStatus } from "../../generated/app-server/v2/ThreadGoalStatus";
import { selectBotPlatformStats } from "../bots/botIntegrationModels";
import { SettingsDataList } from "../settings/pages/SettingsDataList";
import { selectThreadActivityStats } from "../threads/threadActivityStats";

export function ScheduledPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const runningThreadCount = (runtime.threadList?.data ?? []).filter((thread) => thread.status.type === "active").length;
  const goal = runtime.selectedThreadGoal;
  const activityStats = selectThreadActivityStats(runtime.selectedThread, runtime.pendingApprovals);
  const botStats = selectBotPlatformStats(runtime.botStatus?.connections);
  const [objective, setObjective] = useState(goal?.objective ?? "");
  const [tokenBudget, setTokenBudget] = useState(goal?.tokenBudget ? String(goal.tokenBudget) : "");
  const [goalStatus, setGoalStatus] = useState<ThreadGoalStatus>(goal?.status ?? "active");
  const [operationState, setOperationState] = useState<string | null>(null);

  useEffect(() => {
    setObjective(goal?.objective ?? "");
    setTokenBudget(goal?.tokenBudget ? String(goal.tokenBudget) : "");
    setGoalStatus(goal?.status ?? "active");
  }, [goal]);

  async function saveGoal() {
    if (!runtime.selectedThreadId) {
      setOperationState("请先选择真实线程");
      return;
    }

    setOperationState("正在保存线程目标...");
    try {
      await runtime.setSelectedThreadGoal({
        objective: objective.trim() || null,
        status: goalStatus,
        tokenBudget: tokenBudget.trim() ? Number(tokenBudget) : null,
      });
      setOperationState("线程目标已保存");
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "保存线程目标失败");
    }
  }

  async function clearGoal() {
    setOperationState("正在清除线程目标...");
    try {
      await runtime.clearSelectedThreadGoal();
      setOperationState("线程目标已清除");
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "清除线程目标失败");
    }
  }

  async function refreshBot() {
    setOperationState("正在刷新 Bot 状态...");
    try {
      const response = await runtime.controlBot({ action: "refresh", platform: null });
      setOperationState(response.message);
    } catch (error) {
      setOperationState(error instanceof Error ? error.message : "刷新 Bot 状态失败");
    }
  }

  return (
    <div className="workspace-page scheduled-page">
      <header className="workspace-page-header">
        <div>
          <h2>已安排任务</h2>
          <p>展示当前 app-server 已返回的线程、审批、Bot readiness 和任务相关状态。</p>
        </div>
        <div className="workspace-page-actions">
          <span className="settings-state-pill">{runtime.connection.status}</span>
          <button type="button" className="workspace-action-button" onClick={() => void runtime.refresh()}>
            刷新
          </button>
          <button type="button" className="workspace-action-button" onClick={() => void refreshBot()}>
            Bot 状态
          </button>
        </div>
      </header>

      {operationState ? <p className="integration-note">{operationState}</p> : null}

      <section className="workspace-metric-grid">
        <div>
          <span>Threads</span>
          <strong>{runtime.threadList?.data.length ?? 0}</strong>
        </div>
        <div>
          <span>Active</span>
          <strong>{runningThreadCount}</strong>
        </div>
        <div>
          <span>Approvals</span>
          <strong>{activityStats.approvalCount}</strong>
        </div>
        <div>
          <span>Tool runs</span>
          <strong>{activityStats.toolActivityCount}</strong>
        </div>
        <div>
          <span>Goal tokens</span>
          <strong>{goal ? `${goal.tokensUsed}/${goal.tokenBudget ?? "--"}` : "--"}</strong>
        </div>
      </section>

      <SettingsDataList
        title="Current thread goal"
        emptyLabel="当前线程没有返回 goal。"
        items={goal ? [
          {
            id: goal.threadId,
            label: goal.objective,
            meta: `${goal.tokensUsed} tokens · ${goal.timeUsedSeconds}s used`,
            status: goal.status,
            details: [
              `tokenBudget: ${goal.tokenBudget ?? "--"}`,
              `createdAt: ${new Date(goal.createdAt * 1000).toLocaleString("zh-CN")}`,
              `updatedAt: ${new Date(goal.updatedAt * 1000).toLocaleString("zh-CN")}`,
            ],
            badges: ["thread/goal/get"],
          },
        ] : []}
      />

      <section className="settings-field-group">
        <header className="settings-card-header">
          <div>
            <h2>Thread goal control</h2>
            <p>通过真实 <code>thread/goal/set</code> 和 <code>thread/goal/clear</code> 管理当前线程目标。</p>
          </div>
          <div className="settings-button-row">
            <button type="button" onClick={() => void saveGoal()}>保存目标</button>
            <button type="button" onClick={() => void clearGoal()} disabled={!goal}>清除目标</button>
          </div>
        </header>
        <div className="settings-inline-form">
          <label>
            <span>Objective</span>
            <input value={objective} onChange={(event) => setObjective(event.target.value)} />
          </label>
          <label>
            <span>Status</span>
            <select value={goalStatus} onChange={(event) => setGoalStatus(event.target.value as ThreadGoalStatus)}>
              <option value="active">active</option>
              <option value="paused">paused</option>
              <option value="blocked">blocked</option>
              <option value="usageLimited">usage limited</option>
              <option value="budgetLimited">budget limited</option>
              <option value="complete">complete</option>
            </select>
          </label>
          <label>
            <span>Token budget</span>
            <input inputMode="numeric" value={tokenBudget} onChange={(event) => setTokenBudget(event.target.value.replace(/[^\d]/g, ""))} />
          </label>
        </div>
      </section>

      <SettingsDataList
        title="Real task inputs"
        emptyLabel="app-server 当前没有返回线程或审批数据。"
        items={[
          ...((runtime.threadList?.data ?? []).slice(0, 8).map((thread) => ({
            id: `thread:${thread.id}`,
            label: thread.name ?? thread.preview ?? "未命名线程",
            meta: thread.preview ?? thread.modelProvider,
            status: thread.status.type,
            badges: ["thread", thread.modelProvider],
          }))),
          ...runtime.pendingApprovals.slice(0, 8).map((approval) => ({
            id: `approval:${approval.id}`,
            label: approval.title,
            meta: approval.description,
            status: approval.method,
            badges: ["approval"],
          })),
        ]}
      />

      <SettingsDataList
        title="Automation sources"
        emptyLabel="当前没有自动化来源。"
        items={[
          {
            id: "scheduled-jobs",
            label: "Thread queue",
            meta: `${runtime.threadList?.data.length ?? 0} threads returned by app-server`,
            status: runtime.connection.status,
          },
          {
            id: "multi-agent-queue",
            label: "Thread tool activity",
            meta: `${activityStats.toolActivityCount} tool runs · ${activityStats.approvalCount} pending approvals · ${activityStats.traceCount} trace items`,
            status: activityStats.toolActivityCount || activityStats.approvalCount ? "active" : "empty",
          },
          {
            id: "remote-tasks",
            label: "Bot control",
            meta: runtime.botStatus ? `${botStats.readyPlatforms}/${botStats.totalPlatforms} 已就绪 · ${botStats.configuredCredentials}/${botStats.totalPlatforms} 凭证` : "Bot 状态未配置",
            status: runtime.botStatus?.enabled ? "enabled" : "disabled",
          },
        ]}
      />
    </div>
  );
}
