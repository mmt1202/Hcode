import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  DataTransferPage,
  EnvironmentSettingsPage,
  GitSettingsPage,
  HooksPage,
  LicensesPage,
  PersonalizationPage,
  ShortcutsPage,
} from './AdvancedSettingsPages';
import { DiagnosticsSettingsCenter } from './DiagnosticsSettingsCenter';
import { isProviderConfigSafeToWrite, normalizeSecretReferences, redactProviderConfig } from './security';
import type { AppearanceSettings, PermissionSettings, SavePhase, SecretReference, SettingsMatureProps, SettingsSectionId, SettingsSnapshot } from './types';
import './settings-mature.css';

const NAV: Array<{ group: string; items: Array<{ id: SettingsSectionId; label: string; hint: string }> }> = [
  { group: '智能模型', items: [
    { id: 'providers', label: 'Provider', hint: '连接与协议' },
    { id: 'models', label: 'Models', hint: '可用模型' },
    { id: 'secrets', label: 'Secrets', hint: '安全引用' },
  ] },
  { group: '执行与工作区', items: [
    { id: 'permissions', label: '权限', hint: '审批与沙箱' },
    { id: 'git', label: 'Git 与 Review', hint: '分支、Diff 与 CI' },
    { id: 'environment', label: '环境', hint: 'Windows、WSL 与远程' },
    { id: 'hooks', label: 'Hooks', hint: '信任与工具钩子' },
  ] },
  { group: '客户端', items: [
    { id: 'appearance', label: '外观', hint: '主题与字体' },
    { id: 'personalization', label: '个性化', hint: '空状态与偏好' },
    { id: 'shortcuts', label: '快捷键', hint: '命令与面板' },
  ] },
  { group: '数据与隐私', items: [
    { id: 'data-transfer', label: '导入与导出', hint: '对话、记忆与配置' },
    { id: 'telemetry', label: '隐私与诊断', hint: '隐私、日志、更新与导出' },
    { id: 'licenses', label: '许可证', hint: 'HCode、Codex 与第三方' },
  ] },
];

function Status({ phase, error }: { phase: SavePhase; error?: string | null }) {
  const label = error || ({ idle: '', dirty: '有未保存更改', saving: '正在保存…', saved: '已保存', error: '保存失败' }[phase]);
  return label ? <span className={`sm-status sm-status--${error ? 'error' : phase}`} role={error ? 'alert' : 'status'}>{label}</span> : null;
}

function Unavailable({ reason }: { reason?: string }) {
  return <div className="sm-unavailable"><strong>此项当前不可用</strong><p>{reason || 'Runtime 未提供所需能力。'}</p></div>;
}

function Page({ title, description, actions, children }: { title: string; description: string; actions?: ReactNode; children: ReactNode }) {
  return <section className="sm-page"><header className="sm-page__header"><div><h2>{title}</h2><p>{description}</p></div><div className="sm-page__actions">{actions}</div></header>{children}</section>;
}

export function SettingsMature({ controller, initialSection = 'providers', onClose, onSaved }: SettingsMatureProps) {
  const [section, setSection] = useState<SettingsSectionId>(initialSection);
  const [snapshot, setSnapshot] = useState<SettingsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    setLoading(true); setLoadError(null);
    try { setSnapshot(await controller.load()); }
    catch { setLoadError('无法读取 HCode 设置，请确认 app-server 已连接。'); }
    finally { setLoading(false); }
  }, [controller]);
  useEffect(() => { void reload(); }, [reload]);

  return <div className="sm-shell">
    <aside className="sm-sidebar"><div className="sm-sidebar__title"><div><strong>设置中心</strong><small>HCode Desktop</small></div>{onClose && <button className="sm-icon-button" type="button" onClick={onClose} aria-label="关闭设置">×</button>}</div>
      <nav aria-label="设置分类">{NAV.map((group) => <div className="sm-nav-group" key={group.group}><div className="sm-nav-group__label">{group.group}</div>{group.items.map((item) => { const capability = snapshot?.capabilities[item.id]; return <button type="button" key={item.id} className={`sm-nav-item${section === item.id ? ' is-active' : ''}`} onClick={() => setSection(item.id)}><span><strong>{item.label}</strong><small>{item.hint}</small></span>{capability && !capability.available && <i title={capability.reason}>!</i>}</button>; })}</div>)}</nav>
    </aside>
    <main className="sm-content">{loading ? <div className="sm-empty">正在读取 Runtime 设置…</div> : loadError ? <div className="sm-unavailable"><strong>{loadError}</strong><button className="btn btn-ghost btn-sm" onClick={() => void reload()}>重试</button></div> : snapshot ? <Section section={section} snapshot={snapshot} controller={controller} onSnapshot={setSnapshot} onSaved={onSaved} /> : null}</main>
  </div>;
}

function Section({ section, snapshot, controller, onSnapshot, onSaved }: { section: SettingsSectionId; snapshot: SettingsSnapshot; controller: SettingsMatureProps['controller']; onSnapshot: (value: SettingsSnapshot) => void; onSaved?: (section: SettingsSectionId) => void }) {
  const capability = snapshot.capabilities[section];
  if (section === 'telemetry') return <Page title="隐私与诊断" description="查看 Electron 本地诊断、日志与更新证据，并通过一次性授权导出脱敏元数据。"><DiagnosticsSettingsCenter telemetry={snapshot.telemetry} telemetryCapability={capability} controller={controller} onTelemetrySaved={() => onSaved?.('telemetry')} /></Page>;
  if (!capability.available) return <Page title={NAV.flatMap((group) => group.items).find((item) => item.id === section)?.label || section} description="该分类已保留成熟设置中心的信息架构。"><Unavailable reason={capability.reason} /></Page>;
  if (section === 'providers') return <ProvidersPage snapshot={snapshot} controller={controller} onSnapshot={onSnapshot} onSaved={onSaved} />;
  if (section === 'models') return <ModelsPage snapshot={snapshot} />;
  if (section === 'secrets') return <SecretsPage snapshot={snapshot} controller={controller} onSnapshot={onSnapshot} onSaved={onSaved} />;
  if (section === 'permissions' && snapshot.permissions && controller.savePermissions) return <PermissionsPage value={snapshot.permissions} save={controller.savePermissions} onSaved={() => onSaved?.('permissions')} />;
  if (section === 'appearance' && snapshot.appearance && controller.saveAppearance) return <AppearancePage value={snapshot.appearance} save={controller.saveAppearance} onSaved={() => onSaved?.('appearance')} />;
  if (section === 'personalization' && snapshot.personalization && controller.savePersonalization) return <Page title="个性化" description="配置新任务空状态、引导和个人体验偏好。"><PersonalizationPage value={snapshot.personalization} save={controller.savePersonalization} onSaved={() => onSaved?.('personalization')} /></Page>;
  if (section === 'shortcuts' && snapshot.shortcuts && controller.saveShortcuts) return <Page title="快捷键" description="查看并配置命令、发送、审批、导航和面板快捷键。"><ShortcutsPage value={snapshot.shortcuts} controller={controller} onSaved={() => onSaved?.('shortcuts')} /></Page>;
  if (section === 'git' && snapshot.git && controller.saveGit) return <Page title="Git 与代码审查" description="统一配置分支、Diff、Review、GitHub CLI 和 CI 集成。"><GitSettingsPage value={snapshot.git} save={controller.saveGit} onSaved={() => onSaved?.('git')} /></Page>;
  if (section === 'environment' && snapshot.environment && controller.saveEnvironment) return <Page title="运行环境" description="管理 Windows、WSL、远程环境与工具链路径。"><EnvironmentSettingsPage value={snapshot.environment} controller={controller} onSaved={() => onSaved?.('environment')} /></Page>;
  if (section === 'hooks' && snapshot.hooks && controller.saveHooks) return <Page title="Hooks" description="管理用户/项目 Hook、工作区信任与工具调用前后动作。"><HooksPage value={snapshot.hooks} save={controller.saveHooks} onSaved={() => onSaved?.('hooks')} /></Page>;
  if (section === 'data-transfer' && snapshot.dataTransfer) return <Page title="导入与导出" description="迁移对话、记忆、设置和外部 Agent 数据，敏感信息默认排除。"><DataTransferPage value={snapshot.dataTransfer} controller={controller} /></Page>;
  if (section === 'licenses' && snapshot.licenses) return <Page title="许可证与 NOTICE" description="查看 HCode、Codex 及迁入第三方组件的真实许可证归属。"><LicensesPage value={snapshot.licenses} controller={controller} /></Page>;
  return <Unavailable reason={capability.reason} />;
}

function ProvidersPage({ snapshot, controller, onSnapshot, onSaved }: { snapshot: SettingsSnapshot; controller: SettingsMatureProps['controller']; onSnapshot: (value: SettingsSnapshot) => void; onSaved?: (section: SettingsSectionId) => void }) {
  const [draft, setDraft] = useState(snapshot.providers.configToml);
  const [phase, setPhase] = useState<SavePhase>('idle');
  const [error, setError] = useState<string | null>(null);
  const safe = isProviderConfigSafeToWrite(draft);
  const mutate = async (kind: 'validate' | 'save') => {
    if (!safe) return;
    setPhase('saving'); setError(null);
    try {
      const providers = await (kind === 'save' ? controller.saveProviderConfig(draft) : controller.validateProviderConfig(draft));
      setDraft(providers.configToml); onSnapshot({ ...snapshot, providers }); setPhase('saved');
      if (kind === 'save') onSaved?.('providers');
    } catch { setPhase('error'); setError(kind === 'save' ? 'Provider 保存失败。' : 'Provider 校验失败。'); }
  };
  return <Page title="Provider" description="配置模型服务连接。敏感值必须使用环境变量或 secret:// 引用。" actions={<><Status phase={phase} error={error} /><button className="btn btn-ghost btn-sm" disabled={!safe || phase === 'saving'} onClick={() => void mutate('validate')}>校验</button><button className="btn btn-primary btn-sm" disabled={!safe || phase === 'saving' || phase === 'idle'} onClick={() => void mutate('save')}>保存</button></>}>
    {!safe && <div className="sm-warning">检测到明文或已隐藏的敏感字段，已禁止保存。请替换为 <code>${'{ENV_VAR}'}</code> 或 <code>secret://namespace/key</code>。</div>}
    <textarea className="sm-code-editor" spellCheck={false} value={draft} onChange={(event) => { setDraft(redactProviderConfig(event.target.value)); setPhase('dirty'); }} aria-label="Provider TOML 配置" />
    {snapshot.providers.issues.length > 0 && <div className="sm-issues"><strong>Runtime 校验结果</strong>{snapshot.providers.issues.map((issue) => <p key={`${issue.field}:${issue.message}`}><code>{issue.field}</code>{issue.message}</p>)}</div>}
  </Page>;
}

function ModelsPage({ snapshot }: { snapshot: SettingsSnapshot }) {
  const groups = useMemo(() => snapshot.models.reduce<Record<string, typeof snapshot.models>>((result, model) => {
    const provider = model.provider || 'Runtime';
    (result[provider] ||= []).push(model);
    return result;
  }, {}), [snapshot.models]);
  return <Page title="Models" description="来自 HCode Runtime 的模型目录；不可编辑的项目会明确标注原因。"><div className="sm-stack">{snapshot.models.length === 0 && <div className="sm-empty">Runtime 未返回模型。</div>}{Object.entries(groups).map(([provider, models]) => <details className="sm-provider" key={provider} open><summary><span><strong>{provider}</strong><small>{models.length} 个模型</small></span><span>⌄</span></summary><div>{models.map((model) => <div className="sm-model" key={model.id}><span className={`sm-health${model.unavailableReason ? ' is-off' : ''}`} /><div><strong>{model.displayName}</strong><small>{model.description}</small><code>{model.model}</code></div><div>{model.isDefault && <span className="sm-pill">默认</span>}{model.unavailableReason && <span className="sm-pill sm-pill--muted" title={model.unavailableReason}>不可用</span>}</div></div>)}</div></details>)}</div></Page>;
}

function SecretsPage({ snapshot, controller, onSnapshot, onSaved }: { snapshot: SettingsSnapshot; controller: SettingsMatureProps['controller']; onSnapshot: (value: SettingsSnapshot) => void; onSaved?: (section: SettingsSectionId) => void }) {
  const [draft, setDraft] = useState<SecretReference[]>(snapshot.secrets);
  const [phase, setPhase] = useState<SavePhase>('idle'); const [error, setError] = useState<string | null>(null);
  const update = (index: number, patch: Partial<SecretReference>) => { setDraft(draft.map((item, i) => i === index ? { ...item, ...patch } : item)); setPhase('dirty'); };
  const save = async () => { setPhase('saving'); setError(null); try { const secrets = await controller.saveSecrets(normalizeSecretReferences(draft)); setDraft(secrets); onSnapshot({ ...snapshot, secrets }); setPhase('saved'); onSaved?.('secrets'); } catch { setPhase('error'); setError('Secret 引用保存失败。'); } };
  return <Page title="Secrets" description="这里只管理 Secret 标识与环境变量绑定；客户端永远不读取、显示或提交明文值。" actions={<><Status phase={phase} error={error} /><button className="btn btn-primary btn-sm" disabled={phase !== 'dirty'} onClick={() => void save()}>保存引用</button></>}><div className="sm-secret-note">Secret 值由系统凭据存储或启动环境提供。此视图只保存可审计的引用元数据。</div><div className="sm-table"><div className="sm-table__head"><span>命名空间</span><span>引用名称</span><span>环境变量</span><span /></div>{draft.map((secret, index) => <div className="sm-table__row" key={`${index}:${secret.namespace}:${secret.key}`}><input className="input" value={secret.namespace} aria-label="命名空间" onChange={(e) => update(index, { namespace: e.target.value })} /><input className="input" value={secret.key} aria-label="引用名称" onChange={(e) => update(index, { key: e.target.value })} /><input className="input" value={secret.envVar} aria-label="环境变量" onChange={(e) => update(index, { envVar: e.target.value })} /><button className="btn btn-ghost btn-sm" onClick={() => { setDraft(draft.filter((_, i) => i !== index)); setPhase('dirty'); }}>移除</button></div>)}</div><button className="btn btn-ghost btn-sm" onClick={() => { setDraft([...draft, { namespace: 'default', key: '', envVar: '' }]); setPhase('dirty'); }}>＋ 添加 Secret 引用</button></Page>;
}

function PermissionsPage({ value, save, onSaved }: { value: PermissionSettings; save: (value: PermissionSettings) => Promise<PermissionSettings>; onSaved: () => void }) {
  const [draft, setDraft] = useState(value); const [phase, setPhase] = useState<SavePhase>('idle');
  return <Page title="权限" description="控制审批策略、沙箱与网络访问。" actions={<SaveButton phase={phase} run={async () => { setDraft(await save(draft)); onSaved(); }} setPhase={setPhase} />}><div className="sm-form"><label>审批策略<input className="input" value={draft.approvalPolicy} onChange={(e) => { setDraft({ ...draft, approvalPolicy: e.target.value }); setPhase('dirty'); }} /></label><label>沙箱模式<input className="input" value={draft.sandboxMode} onChange={(e) => { setDraft({ ...draft, sandboxMode: e.target.value }); setPhase('dirty'); }} /></label><label className="sm-check"><input type="checkbox" checked={draft.networkAccess} onChange={(e) => { setDraft({ ...draft, networkAccess: e.target.checked }); setPhase('dirty'); }} />允许网络访问</label></div></Page>;
}

function AppearancePage({ value, save, onSaved }: { value: AppearanceSettings; save: (value: AppearanceSettings) => Promise<AppearanceSettings>; onSaved: () => void }) {
  const [draft, setDraft] = useState(value); const [phase, setPhase] = useState<SavePhase>('idle');
  return <Page title="外观" description="设置主题、密度与编辑字体。" actions={<SaveButton phase={phase} run={async () => { setDraft(await save(draft)); onSaved(); }} setPhase={setPhase} />}><div className="sm-form"><label>主题<select className="input" value={draft.theme} onChange={(e) => { setDraft({ ...draft, theme: e.target.value as AppearanceSettings['theme'] }); setPhase('dirty'); }}><option value="system">跟随系统</option><option value="light">浅色</option><option value="dark">深色</option></select></label><label>界面密度<select className="input" value={draft.density} onChange={(e) => { setDraft({ ...draft, density: e.target.value as AppearanceSettings['density'] }); setPhase('dirty'); }}><option value="comfortable">舒适</option><option value="compact">紧凑</option></select></label><label>字号<input className="input" type="number" min="11" max="20" value={draft.fontSize} onChange={(e) => { setDraft({ ...draft, fontSize: Number(e.target.value) }); setPhase('dirty'); }} /></label><label>等宽字体<input className="input" value={draft.monospaceFont} onChange={(e) => { setDraft({ ...draft, monospaceFont: e.target.value }); setPhase('dirty'); }} /></label></div></Page>;
}

function SaveButton({ phase, run, setPhase }: { phase: SavePhase; run: () => Promise<void>; setPhase: (phase: SavePhase) => void }) {
  const persist = async () => { setPhase('saving'); try { await run(); setPhase('saved'); } catch { setPhase('error'); } };
  return <><Status phase={phase} /><button className="btn btn-primary btn-sm" disabled={phase !== 'dirty'} onClick={() => void persist()}>保存</button></>;
}
