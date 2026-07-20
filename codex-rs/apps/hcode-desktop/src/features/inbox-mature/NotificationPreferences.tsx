import type { DesktopNotificationPreferences, InboxCapabilityAvailability } from './types';

interface NotificationPreferencesProps {
  preferences: DesktopNotificationPreferences;
  capability: InboxCapabilityAvailability;
  busy: boolean;
  onChange(preferences: DesktopNotificationPreferences): void;
  onSave(): void;
  onClose(): void;
}

const preferenceRows: Array<{
  key: keyof Pick<DesktopNotificationPreferences, 'approvals' | 'failedTasks' | 'inputRequired' | 'completed'>;
  title: string;
  description: string;
}> = [
  { key: 'approvals', title: '审批请求', description: '命令、文件修改或权限请求需要确认时提醒' },
  { key: 'failedTasks', title: '失败任务', description: '任务中断、工具失败或 Runtime 报错时提醒' },
  { key: 'inputRequired', title: '需要输入', description: 'Agent 等待补充信息或选择时提醒' },
  { key: 'completed', title: '任务完成', description: '后台任务完成并可查看结果时提醒' },
];

export function NotificationPreferences({ preferences, capability, busy, onChange, onSave, onClose }: NotificationPreferencesProps) {
  const toggle = (key: keyof DesktopNotificationPreferences) => onChange({ ...preferences, [key]: !preferences[key] });
  return <div className="inbox-drawer-backdrop" onMouseDown={onClose}>
    <aside className="inbox-preferences" role="dialog" aria-modal="true" aria-label="桌面通知偏好" onMouseDown={(event) => event.stopPropagation()}>
      <header>
        <div><span className="inbox-eyebrow">DESKTOP NOTIFICATIONS</span><h2>通知偏好</h2><p>控制 HCode 在桌面端何时打断你。</p></div>
        <button className="inbox-icon-button" onClick={onClose}>×</button>
      </header>
      {!capability.available && <div className="inbox-unavailable-card"><strong>当前 Runtime 不支持桌面通知配置</strong><p>{capability.reason ?? '偏好设置将在桌面通知能力接入后开放。'}</p></div>}
      <div className="inbox-preference-list">
        <PreferenceToggle
          title="启用桌面通知"
          description="允许 HCode 通过操作系统通知中心发送提醒"
          checked={preferences.enabled}
          disabled={!capability.available}
          onChange={() => toggle('enabled')}
        />
        <div className="inbox-preference-group" aria-disabled={!preferences.enabled}>
          {preferenceRows.map((row) => <PreferenceToggle
            key={row.key}
            title={row.title}
            description={row.description}
            checked={preferences[row.key]}
            disabled={!capability.available || !preferences.enabled}
            onChange={() => toggle(row.key)}
          />)}
        </div>
        <PreferenceToggle title="仅在窗口失焦时" description="正在使用 HCode 时不弹出系统通知" checked={preferences.onlyWhenUnfocused} disabled={!capability.available || !preferences.enabled} onChange={() => toggle('onlyWhenUnfocused')} />
        <PreferenceToggle title="通知声音" description="允许操作系统播放通知提示音" checked={preferences.sound} disabled={!capability.available || !preferences.enabled} onChange={() => toggle('sound')} />
      </div>
      <footer><button className="inbox-button subtle" onClick={onClose}>取消</button><button className="inbox-button primary" disabled={!capability.available || busy} onClick={onSave}>{busy ? '保存中…' : '保存偏好'}</button></footer>
    </aside>
  </div>;
}

function PreferenceToggle({ title, description, checked, disabled, onChange }: { title: string; description: string; checked: boolean; disabled: boolean; onChange(): void }) {
  return <label className={`inbox-preference-row ${disabled ? 'disabled' : ''}`}>
    <span><strong>{title}</strong><small>{description}</small></span>
    <input type="checkbox" checked={checked} disabled={disabled} onChange={onChange} />
    <i className={checked ? 'on' : ''}><b /></i>
  </label>;
}
