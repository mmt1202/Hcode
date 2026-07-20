import { useEffect, useState } from 'react';
import type {
  AutomaticUpdateSettings,
  UpdateCapabilityAvailability,
  UpdateChannel,
} from './types';

interface UpdateSettingsPanelProps {
  settings: AutomaticUpdateSettings;
  channels: UpdateChannel[];
  capability: UpdateCapabilityAvailability;
  busy: boolean;
  onSave: (settings: AutomaticUpdateSettings) => void;
}

interface SettingToggleProps {
  label: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}

function SettingToggle({ label, description, checked, disabled, onChange }: SettingToggleProps) {
  return (
    <label className={`hcode-update-setting-row ${disabled ? 'disabled' : ''}`}>
      <span><strong>{label}</strong><small>{description}</small></span>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <i aria-hidden="true" />
    </label>
  );
}

export function UpdateSettingsPanel({
  settings,
  channels,
  capability,
  busy,
  onSave,
}: UpdateSettingsPanelProps) {
  const [draft, setDraft] = useState(settings);
  useEffect(() => setDraft(settings), [settings]);
  const changed = JSON.stringify(draft) !== JSON.stringify(settings);
  const disabled = !capability.available || busy;

  return (
    <section className="hcode-update-section hcode-update-settings">
      <header>
        <div>
          <span className="hcode-update-kicker">POLICY</span>
          <h2>自动更新</h2>
          <p>控制桌面客户端如何检查、下载和安排安装。</p>
        </div>
        <button
          className="hcode-update-button quiet"
          disabled={disabled || !changed}
          title={capability.reason}
          onClick={() => onSave(draft)}
        >
          {busy ? '保存中…' : '保存设置'}
        </button>
      </header>
      {!capability.available && (
        <div className="hcode-update-unavailable compact">
          <strong>自动更新设置不可用</strong>
          <span>{capability.reason ?? '当前 Runtime 未提供更新策略存储能力。'}</span>
        </div>
      )}
      <div className="hcode-update-settings-grid">
        <SettingToggle label="启用自动更新" description="允许 HCode 在后台检查可用版本" checked={draft.enabled} disabled={disabled} onChange={(enabled) => setDraft((current) => ({ ...current, enabled }))} />
        <SettingToggle label="启动时检查" description="桌面客户端启动后进行一次静默检查" checked={draft.checkOnLaunch} disabled={disabled || !draft.enabled} onChange={(checkOnLaunch) => setDraft((current) => ({ ...current, checkOnLaunch }))} />
        <SettingToggle label="后台下载" description="有可用更新时在后台准备安装包" checked={draft.downloadInBackground} disabled={disabled || !draft.enabled} onChange={(downloadInBackground) => setDraft((current) => ({ ...current, downloadInBackground }))} />
        <SettingToggle label="退出时安装" description="安装包就绪后，在正常退出 HCode 时更新" checked={draft.installOnExit} disabled={disabled || !draft.enabled} onChange={(installOnExit) => setDraft((current) => ({ ...current, installOnExit }))} />
        <SettingToggle label="允许按流量计费网络" description="在系统标记为计费网络时仍允许下载" checked={draft.allowMeteredNetwork} disabled={disabled || !draft.enabled} onChange={(allowMeteredNetwork) => setDraft((current) => ({ ...current, allowMeteredNetwork }))} />
        <label className="hcode-update-setting-channel">
          <span><strong>自动更新通道</strong><small>自动检查与后台下载使用此通道</small></span>
          <select disabled={disabled || !draft.enabled} value={draft.channelId} onChange={(event) => setDraft((current) => ({ ...current, channelId: event.target.value }))}>
            {channels.map((channel) => <option key={channel.id} value={channel.id}>{channel.name}</option>)}
          </select>
        </label>
      </div>
    </section>
  );
}

