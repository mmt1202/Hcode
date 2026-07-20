import { useCallback, useEffect, useRef, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { DesktopAutomation, DesktopAutomationDraft } from "./automationTypes";

const schedulerIntervalMs = 15_000;

function advanceSchedule(automation: DesktopAutomation, now: number) {
  if (automation.cadence === "once") return automation.nextRunAt;
  const next = new Date(automation.nextRunAt);
  do {
    if (automation.cadence === "hourly") next.setHours(next.getHours() + 1);
    else if (automation.cadence === "daily") next.setDate(next.getDate() + 1);
    else next.setDate(next.getDate() + 7);
  } while (next.getTime() <= now);
  return next.getTime();
}

export interface DesktopAutomationController {
  automations: DesktopAutomation[];
  error: string | null;
  loading: boolean;
  refresh(): Promise<void>;
  remove(id: string): Promise<void>;
  runNow(automation: DesktopAutomation): Promise<void>;
  save(draft: DesktopAutomationDraft): Promise<DesktopAutomation>;
}

export function useDesktopAutomations(runtime: AppServerRuntimeController): DesktopAutomationController {
  const [automations, setAutomations] = useState<DesktopAutomation[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const runningIds = useRef(new Set<string>());
  const runtimeRef = useRef(runtime);
  runtimeRef.current = runtime;

  const refresh = useCallback(async () => {
    const bridge = window.hcodeDesktop;
    if (!bridge) {
      setAutomations([]);
      setError("已安排任务仅在 HCode 桌面客户端中可用");
      setLoading(false);
      return;
    }
    try {
      setAutomations(await bridge.automationList());
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "读取已安排任务失败");
    } finally {
      setLoading(false);
    }
  }, []);

  const execute = useCallback(async (automation: DesktopAutomation, scheduled: boolean) => {
    if (runningIds.current.has(automation.id)) return;
    const bridge = window.hcodeDesktop;
    if (!bridge) throw new Error("桌面自动化服务不可用");
    runningIds.current.add(automation.id);
    const runAt = Date.now();
    try {
      const result = await runtimeRef.current.runAutomation({
        cwd: automation.cwd,
        prompt: automation.prompt,
        title: automation.name,
      });
      const updated = await bridge.automationUpdateRun({
        enabled: scheduled && automation.cadence === "once" ? false : automation.enabled,
        id: automation.id,
        lastError: null,
        lastRunAt: runAt,
        lastThreadId: result.threadId,
        nextRunAt: scheduled ? advanceSchedule(automation, runAt) : automation.nextRunAt,
      });
      setAutomations((current) => current.map((item) => item.id === updated.id ? updated : item));
      await bridge.notify({ body: `已在 ${automation.cwd} 启动任务`, title: automation.name });
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "运行已安排任务失败";
      try {
        const updated = await bridge.automationUpdateRun({
          enabled: automation.enabled,
          id: automation.id,
          lastError: message,
          lastRunAt: runAt,
          lastThreadId: null,
          nextRunAt: scheduled ? runAt + 5 * 60_000 : automation.nextRunAt,
        });
        setAutomations((current) => current.map((item) => item.id === updated.id ? updated : item));
      } catch {
        setAutomations((current) => current.filter((item) => item.id !== automation.id));
      }
      setError(`${automation.name}：${message}`);
      throw reason;
    } finally {
      runningIds.current.delete(automation.id);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const tick = () => {
      if (runtime.connection.status !== "connected") return;
      const now = Date.now();
      for (const automation of automations) {
        if (automation.enabled && automation.nextRunAt <= now) {
          void execute(automation, true).catch(() => undefined);
        }
      }
    };
    tick();
    const timer = window.setInterval(tick, schedulerIntervalMs);
    return () => window.clearInterval(timer);
  }, [automations, execute, runtime.connection.status]);

  const save = useCallback(async (draft: DesktopAutomationDraft) => {
    const bridge = window.hcodeDesktop;
    if (!bridge) throw new Error("桌面自动化服务不可用");
    const automation = await bridge.automationUpsert(draft);
    setAutomations((current) => [automation, ...current.filter((item) => item.id !== automation.id)]
      .sort((left, right) => left.nextRunAt - right.nextRunAt));
    setError(null);
    return automation;
  }, []);

  const remove = useCallback(async (id: string) => {
    const bridge = window.hcodeDesktop;
    if (!bridge) throw new Error("桌面自动化服务不可用");
    await bridge.automationRemove(id);
    setAutomations((current) => current.filter((item) => item.id !== id));
  }, []);

  return {
    automations,
    error,
    loading,
    refresh,
    remove,
    runNow: (automation) => execute(automation, false),
    save,
  };
}
