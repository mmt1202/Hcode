import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCircle2,
  Clock3,
  MonitorCheck,
  ShieldCheck,
  TestTube2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  clearNotificationPreferenceOverride,
  hasNotificationPreferenceOverride,
  isNotificationQuietTime,
  notificationPreferenceDefaults,
  readNotificationPreferences,
  type NotificationEventId,
  type NotificationPreferenceScope,
  type NotificationPreferences,
  writeNotificationPreferences,
} from "../notificationPreferences";
import { useRegisterSettingsPageState, useSettingsWorkbench } from "../SettingsWorkbench";

const notificationEvents: Array<{
  id: NotificationEventId;
  label: string;
  description: string;
  group: "task" | "attention" | "system";
}> = [
  { id: "taskCompleted", label: "任务完成", description: "普通任务、计划任务或代码修改完成。", group: "task" },
  { id: "taskFailed", label: "任务失败", description: "任务因 Runtime、工具或模型错误而停止。", group: "task" },
  { id: "approvalRequired", label: "等待审批", description: "Agent 等待命令、文件、网络或权限批准。", group: "attention" },
  { id: "inputRequired", label: "等待输入", description: "任务需要你补充信息、选择方案或处理冲突。", group: "attention" },
  { id: "goalUpdated", label: "目标状态", description: "目标暂停、被阻塞、恢复或完成。", group: "task" },
  { id: "longTaskUpdated", label: "长任务状态", description: "后台长任务完成、失败或等待处理。", group: "task" },
  { id: "integrationIssue", label: "集成异常", description: "MCP、Bot、Hook、Provider 或工具链连接异常。", group: "system" },
  { id: "updateAvailable", label: "软件更新", description: "发现新的 HCode Desktop 或 Runtime 版本。", group: "system" },
];

const groupLabels = {
  task: "任务进度",
  attention: "需要处理",
  system: "系统与集成",
} as const;

function clonePreferences(value: NotificationPreferences): NotificationPreferences {
  return structuredClone(value);
}

export function NotificationSettings() {
  const { activeScope } = useSettingsWorkbench();
  const preferenceScope: NotificationPreferenceScope = activeScope === "local" ? "local" : "user";
  const initial = readNotificationPreferences(preferenceScope);
  const [preferences, setPreferences] = useState<NotificationPreferences>(() => clonePreferences(initial));
  const [savedPreferences, setSavedPreferences] = useState<NotificationPreferences>(() => clonePreferences(initial));
  const [localOverride, setLocalOverride] = useState(() => hasNotificationPreferenceOverride("local"));
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [testState, setTestState] = useState<"idle" | "supported" | "unsupported" | "error">("idle");
  const dirty = JSON.stringify(preferences) !== JSON.stringify(savedPreferences);
  const quietNow = isNotificationQuietTime(preferences, new Date());
  const enabledEvents = Object.values(preferences.events).filter(Boolean).length;
  const validationErrors = [
    ...(!/^([01]\d|2[0-3]):[0-5]\d$/.test(preferences.quietHours.start) ? ["勿扰开始时间无效"] : []),
    ...(!/^([01]\d|2[0-3]):[0-5]\d$/.test(preferences.quietHours.end) ? ["勿扰结束时间无效"] : []),
  ];

  const groupedEvents = useMemo(() => (["task", "attention", "system"] as const).map((group) => ({
    group,
    items: notificationEvents.filter((event) => event.group === group),
  })), []);

  useEffect(() => {
    const next = readNotificationPreferences(preferenceScope);
    setPreferences(clonePreferences(next));
    setSavedPreferences(clonePreferences(next));
    setLocalOverride(hasNotificationPreferenceOverride("local"));
    setFeedback(null);
    setTestState("idle");
  }, [preferenceScope]);

  async function save(): Promise<boolean> {
    if (validationErrors.length) return false;
    setSaving(true);
    try {
      const next = writeNotificationPreferences(preferences, preferenceScope);
      setPreferences(clonePreferences(next));
      setSavedPreferences(clonePreferences(next));
      setLocalOverride(hasNotificationPreferenceOverride("local"));
      setFeedback(preferenceScope === "local" ? "本机通知覆盖已保存并立即生效" : "用户通知默认值已保存并立即生效");
      return true;
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "保存通知偏好失败");
      return false;
    } finally {
      setSaving(false);
    }
  }

  function reset() {
    setPreferences(clonePreferences(savedPreferences));
    setFeedback(null);
  }

  useRegisterSettingsPageState({
    pageId: "notifications",
    dirty,
    saving,
    validationErrors,
    save,
    reset,
  });

  function update(patch: Partial<NotificationPreferences>) {
    setPreferences((current) => ({ ...current, ...patch }));
  }

  function toggleEvent(id: NotificationEventId, enabled: boolean) {
    setPreferences((current) => ({
      ...current,
      events: { ...current.events, [id]: enabled },
    }));
  }

  function setAllEvents(enabled: boolean) {
    setPreferences((current) => ({
      ...current,
      events: Object.fromEntries(notificationEvents.map((event) => [event.id, enabled])) as NotificationPreferences["events"],
    }));
  }

  function restoreDefaults() {
    setPreferences(clonePreferences(notificationPreferenceDefaults));
    setFeedback("已恢复默认草稿，保存后生效");
  }

  function removeLocalOverride() {
    const next = clearNotificationPreferenceOverride("local");
    setPreferences(clonePreferences(next));
    setSavedPreferences(clonePreferences(next));
    setLocalOverride(false);
    setFeedback("已移除本机覆盖，当前继承用户通知默认值");
  }

  async function testNotification() {
    setFeedback("正在验证当前系统的原生通知能力…");
    setTestState("idle");
    try {
      const result = await window.hcodeDesktop?.notify?.({
        title: "HCode 测试通知",
        body: "系统通知工作正常。保存后的事件提醒会遵循勿扰时间和前台策略。",
      });
      if (!result?.supported) {
        setTestState("unsupported");
        setFeedback("当前系统或运行环境不支持原生通知");
        return;
      }
      setTestState(result.shown ? "supported" : "error");
      setFeedback(result.shown ? "测试通知已发送" : "系统支持通知，但本次没有显示");
    } catch (error) {
      setTestState("error");
      setFeedback(error instanceof Error ? error.message : "测试通知失败");
    }
  }

  return <div className="settings-notification-workbench">
    <section className="settings-notification-overview" data-setting-id="notifications.channels" tabIndex={-1}>
      <div className="settings-notification-overview-copy">
        <span><Bell size={19} /></span>
        <div><h2>通知中心</h2><p>集中控制任务、审批、目标、集成和更新的原生系统提醒。</p></div>
      </div>
      <div className="settings-notification-summary">
        <div><span>通知状态</span><strong>{preferences.enabled && preferences.systemNotifications ? "已启用" : "已关闭"}</strong></div>
        <div><span>启用事件</span><strong>{enabledEvents} / {notificationEvents.length}</strong></div>
        <div><span>勿扰状态</span><strong>{preferences.quietHours.enabled ? quietNow ? "当前生效" : "已安排" : "未启用"}</strong></div>
      </div>
      <span className="settings-state-pill">{dirty ? "未保存" : preferenceScope === "local" ? localOverride ? "本机覆盖" : "继承用户默认" : "用户默认"}</span>
    </section>

    <section className="settings-field-group" data-setting-id="notifications.channels" tabIndex={-1}>
      <header className="settings-card-header"><div><h2>通知渠道</h2><p>当前稳定渠道是操作系统原生通知；应用内通知历史将在后续阶段接入。</p></div><span className="settings-card-symbol"><MonitorCheck size={18} /></span></header>
      <div className="settings-toggle-list">
        <label><input type="checkbox" checked={preferences.enabled} onChange={(event) => update({ enabled: event.target.checked })} /><span>启用 HCode 通知</span></label>
        <label><input type="checkbox" disabled={!preferences.enabled} checked={preferences.systemNotifications} onChange={(event) => update({ systemNotifications: event.target.checked })} /><span>发送原生系统通知</span></label>
        <label data-setting-id="notifications.foreground" tabIndex={-1}><input type="checkbox" disabled={!preferences.enabled || !preferences.systemNotifications} checked={preferences.notifyWhenFocused} onChange={(event) => update({ notifyWhenFocused: event.target.checked })} /><span>HCode 位于前台时仍发送系统通知</span></label>
      </div>
      <p className="integration-note">{preferenceScope === "local" ? localOverride ? "当前设备使用独立覆盖，优先于用户默认值。" : "当前设备尚未设置覆盖，正在继承用户默认值。" : "用户默认值会应用到没有本机覆盖的环境。"}</p>
    </section>

    <section className="settings-field-group" data-setting-id="notifications.events" tabIndex={-1}>
      <header className="settings-card-header">
        <div><h2>通知事件</h2><p>只选择需要打断你的关键状态；关闭事件不会影响任务本身执行。</p></div>
        <div className="settings-button-row"><button type="button" onClick={() => setAllEvents(false)}>全部关闭</button><button type="button" onClick={() => setAllEvents(true)}>全部启用</button></div>
      </header>
      <div className="settings-notification-groups">
        {groupedEvents.map(({ group, items }) => <section key={group}>
          <h3>{groupLabels[group]}</h3>
          <div className="settings-notification-events">{items.map((event) => <label key={event.id} data-enabled={preferences.events[event.id] ? "true" : "false"}>
            <span className="settings-notification-event-icon">{preferences.events[event.id] ? <CheckCircle2 size={15} /> : <BellOff size={15} />}</span>
            <span><strong>{event.label}</strong><small>{event.description}</small></span>
            <input type="checkbox" checked={preferences.events[event.id]} onChange={(input) => toggleEvent(event.id, input.target.checked)} />
          </label>)}</div>
        </section>)}
      </div>
    </section>

    <section className="settings-field-group" data-setting-id="notifications.quietHours" tabIndex={-1}>
      <header className="settings-card-header"><div><h2>勿扰时间</h2><p>跨午夜时间段会自动处理，例如 22:00 到次日 08:00。</p></div><span className="settings-card-symbol"><Clock3 size={18} /></span></header>
      <div className="settings-toggle-list"><label><input type="checkbox" checked={preferences.quietHours.enabled} onChange={(event) => setPreferences((current) => ({ ...current, quietHours: { ...current.quietHours, enabled: event.target.checked } }))} /><span>启用勿扰时间</span></label></div>
      <div className="settings-notification-time-grid">
        <label><span>开始时间</span><input type="time" disabled={!preferences.quietHours.enabled} value={preferences.quietHours.start} onChange={(event) => setPreferences((current) => ({ ...current, quietHours: { ...current.quietHours, start: event.target.value } }))} /></label>
        <label><span>结束时间</span><input type="time" disabled={!preferences.quietHours.enabled} value={preferences.quietHours.end} onChange={(event) => setPreferences((current) => ({ ...current, quietHours: { ...current.quietHours, end: event.target.value } }))} /></label>
        <div className={`settings-notification-quiet-state${quietNow ? " is-active" : ""}`}>{quietNow ? <BellOff size={15} /> : <Bell size={15} />}<span>{preferences.quietHours.enabled ? quietNow ? "当前处于勿扰时间" : `将在 ${preferences.quietHours.start} 开始勿扰` : "勿扰时间未启用"}</span></div>
      </div>
      {validationErrors.map((error) => <p className="settings-error-note" key={error}>{error}</p>)}
    </section>

    <section className="settings-field-group" data-setting-id="notifications.test" tabIndex={-1}>
      <header className="settings-card-header"><div><h2>测试与恢复</h2><p>测试按钮直接验证系统通知能力，不受当前草稿中的勿扰或事件开关影响。</p></div><span className="settings-card-symbol"><TestTube2 size={18} /></span></header>
      <div className="settings-notification-test">
        <div className={`settings-notification-test-state is-${testState}`}>
          {testState === "supported" ? <CheckCircle2 size={16} /> : testState === "unsupported" || testState === "error" ? <AlertTriangle size={16} /> : <ShieldCheck size={16} />}
          <span>{testState === "supported" ? "系统通知可用" : testState === "unsupported" ? "系统通知不受支持" : testState === "error" ? "测试通知失败" : "尚未测试当前系统"}</span>
        </div>
        <div className="settings-button-row">
          {preferenceScope === "local" && localOverride ? <button type="button" onClick={removeLocalOverride}>移除本机覆盖</button> : null}
          <button type="button" onClick={restoreDefaults}>恢复默认草稿</button>
          <button className="is-primary" type="button" onClick={() => void testNotification()}>发送测试通知</button>
        </div>
      </div>
      {feedback ? <p className="integration-note">{feedback}</p> : null}
    </section>
  </div>;
}
