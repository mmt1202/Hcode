/**
 * Interaction structure informed by AionUi Scheduled Tasks (Apache-2.0).
 * Runtime behavior is implemented exclusively by HCode's controller boundary.
 */
import { useMemo, useState, type FormEvent } from 'react';
import type {
  ScheduleApprovalMode,
  ScheduleDraft,
  ScheduleFrequency,
  ScheduleReasoningEffort,
  ScheduleRecord,
  ScheduleSandboxMode,
  SchedulerModelOption,
  SchedulerProjectOption,
} from './types';

interface ScheduleEditorProps {
  schedule?: ScheduleRecord;
  projects: SchedulerProjectOption[];
  models: SchedulerModelOption[];
  timeZones: string[];
  busy: boolean;
  onCancel(): void;
  onSubmit(draft: ScheduleDraft): void;
}

const WEEKDAYS = [
  { value: 1, label: '一' },
  { value: 2, label: '二' },
  { value: 3, label: '三' },
  { value: 4, label: '四' },
  { value: 5, label: '五' },
  { value: 6, label: '六' },
  { value: 7, label: '日' },
];

function localDateTimeValue(value?: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 16);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function detectedTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

export function ScheduleEditor({
  schedule,
  projects,
  models,
  timeZones,
  busy,
  onCancel,
  onSubmit,
}: ScheduleEditorProps) {
  const defaultProjectId = schedule?.projectId ?? projects[0]?.id ?? '';
  const [name, setName] = useState(schedule?.name ?? '');
  const [description, setDescription] = useState(schedule?.description ?? '');
  const [projectId, setProjectId] = useState(defaultProjectId);
  const [prompt, setPrompt] = useState(schedule?.prompt ?? '');
  const [modelId, setModelId] = useState(schedule?.modelId ?? models[0]?.id ?? '');
  const [reasoningEffort, setReasoningEffort] = useState<ScheduleReasoningEffort>(
    schedule?.reasoningEffort ?? 'medium',
  );
  const [approvalMode, setApprovalMode] = useState<ScheduleApprovalMode>(
    schedule?.approvalMode ?? 'on-request',
  );
  const [sandboxMode, setSandboxMode] = useState<ScheduleSandboxMode>(
    schedule?.sandboxMode ?? 'workspace-write',
  );
  const [frequency, setFrequency] = useState<ScheduleFrequency>(
    schedule?.timing.frequency ?? 'daily',
  );
  const [timeOfDay, setTimeOfDay] = useState(schedule?.timing.timeOfDay ?? '09:00');
  const [runAt, setRunAt] = useState(localDateTimeValue(schedule?.timing.runAt));
  const [weekdays, setWeekdays] = useState<number[]>(
    schedule?.timing.weekdays ?? [1, 2, 3, 4, 5],
  );
  const [cronExpression, setCronExpression] = useState(
    schedule?.timing.cronExpression ?? '0 9 * * 1-5',
  );
  const [timeZone, setTimeZone] = useState(schedule?.timing.timeZone ?? detectedTimeZone());
  const [enabled, setEnabled] = useState(schedule?.enabled ?? true);
  const [validationError, setValidationError] = useState<string>();

  const availableEfforts = useMemo(() => {
    const selectedModel = models.find((model) => model.id === modelId);
    return selectedModel?.supportedReasoningEfforts ?? [
      'none',
      'minimal',
      'low',
      'medium',
      'high',
      'xhigh',
    ];
  }, [modelId, models]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return setValidationError('请输入计划名称');
    if (!projectId) return setValidationError('请选择执行项目');
    if (!prompt.trim()) return setValidationError('请输入 Agent 执行提示词');
    if (frequency === 'once' && !runAt) return setValidationError('请选择执行时间');
    if (frequency === 'weekly' && weekdays.length === 0) {
      return setValidationError('请至少选择一个执行日');
    }
    if (frequency === 'cron' && !cronExpression.trim()) {
      return setValidationError('请输入 Cron 表达式');
    }
    setValidationError(undefined);
    onSubmit({
      id: schedule?.id,
      name: name.trim(),
      description: description.trim() || undefined,
      projectId,
      prompt: prompt.trim(),
      modelId: modelId || undefined,
      reasoningEffort: modelId ? reasoningEffort : undefined,
      approvalMode,
      sandboxMode,
      enabled,
      timing: {
        frequency,
        runAt: frequency === 'once' ? runAt : undefined,
        timeOfDay:
          frequency === 'daily' || frequency === 'weekdays' || frequency === 'weekly'
            ? timeOfDay
            : undefined,
        weekdays: frequency === 'weekly' ? weekdays : undefined,
        cronExpression: frequency === 'cron' ? cronExpression.trim() : undefined,
        timeZone,
      },
    });
  };

  const toggleWeekday = (day: number) => {
    setWeekdays((current) =>
      current.includes(day)
        ? current.filter((candidate) => candidate !== day)
        : [...current, day].sort((left, right) => left - right),
    );
  };

  return (
    <div className="scheduler-overlay" onMouseDown={onCancel}>
      <form
        className="scheduler-editor"
        role="dialog"
        aria-modal="true"
        aria-labelledby="scheduler-editor-title"
        onMouseDown={(event) => event.stopPropagation()}
        onSubmit={submit}
      >
        <header className="scheduler-editor-header">
          <div>
            <span className="scheduler-eyebrow">AUTOMATION BLUEPRINT</span>
            <h2 id="scheduler-editor-title">{schedule ? '编辑计划任务' : '创建计划任务'}</h2>
            <p>任务到期后由 HCode Runtime 创建真实 Agent 执行。</p>
          </div>
          <button type="button" className="scheduler-icon-button" onClick={onCancel} aria-label="关闭">
            ×
          </button>
        </header>

        <div className="scheduler-editor-scroll">
          <section className="scheduler-form-section">
            <div className="scheduler-section-heading">
              <span>01</span><div><strong>任务内容</strong><small>描述要执行的工作和目标项目</small></div>
            </div>
            <div className="scheduler-form-grid two-columns">
              <label>
                <span>计划名称</span>
                <input value={name} onChange={(event) => setName(event.target.value)} placeholder="例如：每日 Harmony 构建巡检" autoFocus />
              </label>
              <label>
                <span>项目</span>
                <select value={projectId} onChange={(event) => setProjectId(event.target.value)}>
                  {!projects.length && <option value="">Runtime 未返回项目</option>}
                  {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
                </select>
              </label>
            </div>
            <label>
              <span>简短说明 <em>可选</em></span>
              <input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="在计划列表中说明该任务的用途" />
            </label>
            <label>
              <span>执行提示词</span>
              <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} rows={6} placeholder="清晰描述任务、检查范围、交付物和失败处理方式…" />
              <small>{prompt.length.toLocaleString()} 字符 · 每次运行都将使用此提示词</small>
            </label>
          </section>

          <section className="scheduler-form-section">
            <div className="scheduler-section-heading">
              <span>02</span><div><strong>运行节奏</strong><small>时间由 Runtime 按指定时区解释</small></div>
            </div>
            <div className="scheduler-frequency-grid">
              {([
                ['manual', '手动', '仅点击运行时执行'],
                ['once', '单次', '在指定时间执行一次'],
                ['hourly', '每小时', '每个整点执行'],
                ['daily', '每天', '每日固定时间'],
                ['weekdays', '工作日', '周一至周五'],
                ['weekly', '每周', '选择星期与时间'],
                ['cron', 'Cron', '高级表达式'],
              ] as Array<[ScheduleFrequency, string, string]>).map(([value, label, hint]) => (
                <button key={value} type="button" className={frequency === value ? 'selected' : ''} onClick={() => setFrequency(value)}>
                  <strong>{label}</strong><small>{hint}</small>
                </button>
              ))}
            </div>
            {frequency === 'once' && <label><span>执行时间</span><input type="datetime-local" value={runAt} onChange={(event) => setRunAt(event.target.value)} /></label>}
            {(frequency === 'daily' || frequency === 'weekdays' || frequency === 'weekly') && <label><span>执行时间</span><input type="time" value={timeOfDay} onChange={(event) => setTimeOfDay(event.target.value)} /></label>}
            {frequency === 'weekly' && <fieldset className="scheduler-weekdays"><legend>执行日</legend>{WEEKDAYS.map((day) => <button key={day.value} type="button" className={weekdays.includes(day.value) ? 'selected' : ''} onClick={() => toggleWeekday(day.value)}>{day.label}</button>)}</fieldset>}
            {frequency === 'cron' && <label><span>Cron 表达式</span><input className="scheduler-mono" value={cronExpression} onChange={(event) => setCronExpression(event.target.value)} placeholder="0 9 * * 1-5" /><small>表达式校验和下次运行时间以 Runtime 返回结果为准</small></label>}
            <label>
              <span>时区</span>
              <input list="scheduler-time-zones" value={timeZone} onChange={(event) => setTimeZone(event.target.value)} />
              <datalist id="scheduler-time-zones">{timeZones.map((zone) => <option key={zone} value={zone} />)}</datalist>
            </label>
          </section>

          <section className="scheduler-form-section">
            <div className="scheduler-section-heading">
              <span>03</span><div><strong>Agent 与权限</strong><small>沿用 Codex 模型、审批和 Sandbox 主链路</small></div>
            </div>
            <div className="scheduler-form-grid two-columns">
              <label>
                <span>模型</span>
                <select value={modelId} onChange={(event) => setModelId(event.target.value)}>
                  <option value="">使用 Runtime 默认模型</option>
                  {models.map((model) => <option key={model.id} value={model.id}>{model.label}</option>)}
                </select>
              </label>
              <label>
                <span>推理强度</span>
                <select value={reasoningEffort} onChange={(event) => setReasoningEffort(event.target.value as ScheduleReasoningEffort)} disabled={!modelId}>
                  {availableEfforts.map((effort) => <option key={effort} value={effort}>{effort}</option>)}
                </select>
              </label>
              <label>
                <span>审批模式</span>
                <select value={approvalMode} onChange={(event) => setApprovalMode(event.target.value as ScheduleApprovalMode)}>
                  <option value="untrusted">请求审批</option>
                  <option value="on-failure">失败时审批</option>
                  <option value="on-request">按需审批</option>
                  <option value="never">不主动请求审批</option>
                </select>
              </label>
              <label>
                <span>文件与命令权限</span>
                <select value={sandboxMode} onChange={(event) => setSandboxMode(event.target.value as ScheduleSandboxMode)}>
                  <option value="read-only">只读</option>
                  <option value="workspace-write">工作区写入</option>
                  <option value="danger-full-access">完全访问</option>
                </select>
              </label>
            </div>
            <label className="scheduler-checkbox-row">
              <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />
              <span><strong>创建后立即启用</strong><small>关闭时保存配置，但 Runtime 不会自动触发</small></span>
            </label>
          </section>
        </div>

        <footer className="scheduler-editor-footer">
          <div>{validationError && <span className="scheduler-validation-error">{validationError}</span>}</div>
          <button type="button" className="scheduler-button subtle" onClick={onCancel}>取消</button>
          <button type="submit" className="scheduler-button primary" disabled={busy}>{busy ? '保存中…' : schedule ? '保存修改' : '创建计划'}</button>
        </footer>
      </form>
    </div>
  );
}

