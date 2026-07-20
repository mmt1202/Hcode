import { useCallback, useEffect, useState } from 'react';
import type { Model } from '@generated/app-server/v2/Model';
import type { HcodeSecretEntry } from '@generated/app-server/v2/HcodeSecretEntry';
import { useAppServer } from '@/services/app-server/AppServerContext';
import { useAppStore } from '@/stores/appStore';
import { settingsCatalog, type SettingsCatalogItem } from './settingsCatalog';
import {
  containsRedactedConfigValue,
  formatRuntimeError,
  formatValidationIssues,
  redactConfigSecrets,
} from './settingsRuntime';

const SECTIONS: Array<SettingsCatalogItem['section']> = ['个人', '集成', '编码', 'HCode', '归档', '关于'];
const RUNTIME_PAGES = new Set(['models', 'secrets', 'providers', 'bots', 'harmony']);

function StatusMessage({ children, error = false }: { children: React.ReactNode; error?: boolean }) {
  return <p className={error ? 'badge badge-error' : 'badge badge-warning'}>{children}</p>;
}

function ModelsPage() {
  const { methods } = useAppServer();
  const [models, setModels] = useState<Model[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!methods) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    methods.modelList({ limit: 100 })
      .then((response) => { if (!cancelled) setModels(response.data); })
      .catch((reason) => { if (!cancelled) setError(formatRuntimeError(reason)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [methods]);

  return <div>
    <h2 style={{ marginBottom: 16, fontSize: 16 }}>模型</h2>
    {!methods && <StatusMessage>app-server 未连接，无法读取模型列表。</StatusMessage>}
    {loading && <p style={{ color: 'var(--text-muted)' }}>正在读取 Runtime 模型列表...</p>}
    {error && <StatusMessage error>{error}</StatusMessage>}
    {!loading && !error && methods && models.length === 0 && <StatusMessage>Runtime 未返回可用模型。</StatusMessage>}
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {models.map((model) => <div key={model.id} className="card">
        <strong style={{ fontSize: 13 }}>{model.displayName}</strong>{' '}
        {model.isDefault && <span className="badge badge-info">默认</span>}
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>{model.description}</div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, fontFamily: 'var(--font-mono)' }}>{model.model}</div>
      </div>)}
    </div>
  </div>;
}

function SecretsPage() {
  const { methods } = useAppServer();
  const [secrets, setSecrets] = useState<HcodeSecretEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newSecret, setNewSecret] = useState<HcodeSecretEntry>({ namespace: 'default', key: '', envVar: '' });
  const load = useCallback(async () => {
    if (!methods) return;
    setLoading(true); setError(null);
    try { setSecrets((await methods.hcodeSecretsRead({})).secrets); }
    catch (reason) { setError(formatRuntimeError(reason)); }
    finally { setLoading(false); }
  }, [methods]);

  useEffect(() => { void load(); }, [load]);
  const write = async (next: HcodeSecretEntry[]) => {
    if (!methods) return;
    setSaving(true); setError(null);
    try { await methods.hcodeSecretsWrite({ secrets: next }); await load(); }
    catch (reason) { setError(formatRuntimeError(reason)); }
    finally { setSaving(false); }
  };
  const add = async () => {
    if (!newSecret.key.trim()) return;
    await write([...secrets, { ...newSecret, key: newSecret.key.trim(), namespace: newSecret.namespace.trim() || 'default', envVar: newSecret.envVar.trim() }]);
    setNewSecret({ namespace: 'default', key: '', envVar: '' });
  };

  return <div>
    <h2 style={{ marginBottom: 16, fontSize: 16 }}>密钥管理</h2>
    <p style={{ color: 'var(--text-muted)', fontSize: 12, marginBottom: 16 }}>仅管理密钥名称、命名空间和环境变量绑定；密钥值不会读取、显示或保存到此页面。</p>
    {!methods && <StatusMessage>app-server 未连接，无法管理密钥元数据。</StatusMessage>}
    {loading && <p style={{ color: 'var(--text-muted)' }}>正在读取密钥元数据...</p>}
    {error && <StatusMessage error>{error}</StatusMessage>}
    {!loading && !error && methods && secrets.length === 0 && <StatusMessage>尚未配置密钥元数据。</StatusMessage>}
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 16 }}>
      {secrets.map((secret) => <div key={`${secret.namespace}:${secret.key}`} className="card" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ flex: 1, fontSize: 13, fontFamily: 'var(--font-mono)' }}>{secret.key}</span>
        <span className="badge badge-info">{secret.namespace}</span><span className="badge">{secret.envVar}</span>
        <button className="btn btn-ghost btn-sm" disabled={saving} onClick={() => void write(secrets.filter((item) => item !== secret))}>删除</button>
      </div>)}
    </div>
    <div className="card"><div style={{ fontSize: 13, marginBottom: 8, fontWeight: 600 }}>添加密钥元数据</div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        <input className="input" aria-label="命名空间" placeholder="命名空间" value={newSecret.namespace} onChange={(event) => setNewSecret({ ...newSecret, namespace: event.target.value })} />
        <input className="input" aria-label="密钥名称" placeholder="密钥名称" value={newSecret.key} onChange={(event) => setNewSecret({ ...newSecret, key: event.target.value })} />
        <input className="input" aria-label="环境变量" placeholder="环境变量" value={newSecret.envVar} onChange={(event) => setNewSecret({ ...newSecret, envVar: event.target.value })} />
      </div>
      <button className="btn btn-primary btn-sm" disabled={!methods || saving || !newSecret.key.trim()} onClick={() => void add()}>{saving ? '保存中...' : '添加'}</button>
    </div>
  </div>;
}

function ConfigEditor({ kind }: { kind: 'Provider' | 'Bot' }) {
  const { methods } = useAppServer();
  const [toml, setToml] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<string[]>([]);
  const provider = kind === 'Provider';
  const load = useCallback(async () => {
    if (!methods) return;
    setLoading(true); setError(null);
    try {
      const result = provider ? await methods.hcodeProviderConfigRead({}) : await methods.hcodeBotConfigRead({});
      setToml(redactConfigSecrets(result.configToml));
      setIssues(formatValidationIssues(result.issues));
    } catch (reason) { setError(formatRuntimeError(reason)); }
    finally { setLoading(false); }
  }, [methods, provider]);
  useEffect(() => { void load(); }, [load]);
  const save = async () => {
    if (!methods || containsRedactedConfigValue(toml)) return;
    setSaving(true); setError(null);
    try {
      const result = provider
        ? await methods.hcodeProviderConfigWrite({ configToml: toml })
        : await methods.hcodeBotConfigWrite({ configToml: toml });
      setIssues(formatValidationIssues(result.issues));
      await load();
    } catch (reason) { setError(formatRuntimeError(reason)); }
    finally { setSaving(false); }
  };
  const validate = async () => {
    if (!methods || !provider || containsRedactedConfigValue(toml)) return;
    setError(null);
    try { setIssues(formatValidationIssues((await methods.hcodeProviderConfigValidate({ configToml: toml })).issues)); }
    catch (reason) { setError(formatRuntimeError(reason)); }
  };
  const title = provider ? 'Provider 配置' : 'Bot 配置';
  const containsSecrets = containsRedactedConfigValue(toml);
  return <div>
    <h2 style={{ marginBottom: 8, fontSize: 16 }}>{title}</h2>
    <p style={{ color: 'var(--text-muted)', fontSize: 12, marginBottom: 16 }}>配置中疑似密钥的值会自动隐藏。请在配置中使用环境变量或密钥引用，而非明文密钥。</p>
    {!methods && <StatusMessage>app-server 未连接，无法读取或保存配置。</StatusMessage>}
    {loading && <p style={{ color: 'var(--text-muted)' }}>正在读取 Runtime 配置...</p>}
    {error && <StatusMessage error>{error}</StatusMessage>}
    {containsSecrets && <StatusMessage>配置包含已隐藏的敏感字段。为保护密钥，当前内容不可保存；请使用密钥引用后再保存。</StatusMessage>}
    <textarea className="textarea" value={toml} onChange={(event) => setToml(redactConfigSecrets(event.target.value))} rows={16} disabled={!methods || loading} style={{ fontFamily: 'var(--font-mono)', fontSize: 12, marginBottom: 8 }} placeholder={provider ? '# providers.toml' : '# bots.toml'} />
    {issues.length > 0 && <div className="card" style={{ marginBottom: 8 }}><strong style={{ fontSize: 12 }}>Runtime 校验结果</strong>{issues.map((issue) => <div key={issue} style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>{issue}</div>)}</div>}
    {provider && <button className="btn btn-ghost btn-sm" disabled={!methods || saving || containsSecrets} onClick={() => void validate()}>校验</button>}{' '}
    <button className="btn btn-primary btn-sm" disabled={!methods || saving || containsSecrets} onClick={() => void save()}>{saving ? '保存中...' : '保存并刷新'}</button>
  </div>;
}

function HarmonyPage() {
  const { methods } = useAppServer();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<Awaited<ReturnType<NonNullable<typeof methods>['hcodeSettingsRead']>> | null>(null);
  useEffect(() => {
    if (!methods) return;
    let cancelled = false; setLoading(true); setError(null);
    methods.hcodeSettingsRead({ workspaceRoot: '.' }).then((result) => { if (!cancelled) setSettings(result); }).catch((reason) => { if (!cancelled) setError(formatRuntimeError(reason)); }).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [methods]);
  return <div><h2 style={{ marginBottom: 16, fontSize: 16 }}>HCode Runtime</h2>
    {!methods && <StatusMessage>app-server 未连接，无法读取 HCode Runtime 状态。</StatusMessage>}
    {loading && <p style={{ color: 'var(--text-muted)' }}>正在读取 Runtime 状态...</p>}{error && <StatusMessage error>{error}</StatusMessage>}
    {settings && <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="card"><div style={{ fontSize: 12, color: 'var(--text-muted)' }}>app-server 版本</div><code>{settings.appServerVersion}</code></div>
      <div className="card">Provider：{settings.providerConfigExists ? '已配置' : '未配置'}，{settings.providerCount} 个 Provider</div>
      <div className="card">Bot：{settings.botConfigExists ? '已配置' : '未配置'}，{settings.botConnectionCount} 个连接</div>
      <div className="card">密钥元数据：{settings.secretCount} 项</div>
      <div className="card"><div>{settings.toolchainWorkspaceRoot}</div><div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{settings.toolchainSummary}</div></div>
    </div>}
  </div>;
}

function DisabledPage({ label }: { label: string }) {
  return <div><h2 style={{ marginBottom: 12, fontSize: 16 }}>{label}</h2><div className="card"><StatusMessage>此项尚无对应 Runtime 方法，已禁用，不显示推测状态。</StatusMessage></div></div>;
}

function renderPage(id: string, label: string) {
  if (id === 'models') return <ModelsPage />;
  if (id === 'secrets') return <SecretsPage />;
  if (id === 'providers') return <ConfigEditor kind="Provider" />;
  if (id === 'bots') return <ConfigEditor kind="Bot" />;
  if (id === 'harmony') return <HarmonyPage />;
  return <DisabledPage label={label} />;
}

export default function SettingsPage() {
  const settingsPage = useAppStore((state) => state.settingsPage);
  const setSettingsPage = useAppStore((state) => state.setSettingsPage);
  const setActivePanel = useAppStore((state) => state.setActivePanel);
  const grouped = SECTIONS.map((section) => ({ section, items: settingsCatalog.filter((item) => item.section === section) }));
  const activeItem = settingsCatalog.find((item) => item.id === settingsPage) ?? settingsCatalog[0];
  return <div style={{ display: 'flex', height: '100%', overflow: 'hidden' }}>
    <div style={{ width: 200, borderRight: '1px solid var(--border-color)', overflowY: 'auto', padding: '8px 0', flexShrink: 0 }}>
      <div style={{ padding: '6px 12px 8px', display: 'flex', alignItems: 'center', gap: 8 }}><button className="btn btn-ghost btn-sm" onClick={() => setActivePanel('chat')}>← 返回</button><span style={{ fontSize: 13, fontWeight: 600 }}>设置</span></div>
      {grouped.map(({ section, items }) => <div key={section}><div style={{ padding: '6px 12px 2px', fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{section}</div>
        {items.map((item) => { const enabled = RUNTIME_PAGES.has(item.id); return <button key={item.id} type="button" title={enabled ? undefined : '尚无对应 Runtime 方法'} disabled={!enabled} onClick={() => setSettingsPage(item.id)} style={{ width: 'calc(100% - 12px)', textAlign: 'left', border: 0, padding: '5px 8px', cursor: enabled ? 'pointer' : 'not-allowed', opacity: enabled ? 1 : 0.5, fontSize: 13, color: item.id === settingsPage ? 'var(--text-primary)' : 'var(--text-secondary)', background: item.id === settingsPage ? 'var(--bg-tertiary)' : 'transparent', borderRadius: 'var(--radius-sm)', margin: '1px 6px' }}>{item.label}{!enabled && '（未接入）'}</button>; })}
      </div>)}
    </div>
    <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>{renderPage(activeItem.id, activeItem.label)}</div>
  </div>;
}
