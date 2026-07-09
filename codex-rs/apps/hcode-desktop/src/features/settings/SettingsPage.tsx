import { useState, useEffect } from 'react';
import { settingsCatalog, type SettingsCatalogItem } from './settingsCatalog';
import { useAppStore } from '@/stores/appStore';
import { useAppServer } from '@/services/app-server/AppServerContext';
import type { Model } from '@generated/app-server/v2/Model';

// Group sections for nav
const SECTIONS: Array<SettingsCatalogItem['section']> = [
  '个人', '集成', '编码', 'HCode', '归档', '关于',
];

// ── Page implementations ──────────────────────────────────────────────────────

function ModelsPage() {
  const { methods } = useAppServer();
  const [models, setModels] = useState<Model[]>([]);
  const [loading, setLoading] = useState(false);
  const storeModels = useAppStore((s) => s.models);
  const setStoreModels = useAppStore((s) => s.setModels);

  useEffect(() => {
    if (storeModels.length > 0) { setModels(storeModels); return; }
    if (!methods) return;
    setLoading(true);
    methods.modelList({})
      .then((r) => { setModels(r.data); setStoreModels(r.data); })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [methods, storeModels, setStoreModels]);

  return (
    <div>
      <h2 style={{ marginBottom: 16, fontSize: 16 }}>模型</h2>
      {loading && <p style={{ color: 'var(--text-muted)' }}>加载中...</p>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {models.map((m) => (
          <div key={m.id} className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <strong style={{ fontSize: 13 }}>{m.displayName}</strong>
              {m.isDefault && <span className="badge badge-info">默认</span>}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              {m.description}
            </div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, fontFamily: 'var(--font-mono)' }}>
              {m.model}
            </div>
          </div>
        ))}
        {!loading && models.length === 0 && (
          <div className="badge badge-warning">待接入后端 — 需要连接到 app-server</div>
        )}
      </div>
    </div>
  );
}

function SecretsPage() {
  const { methods } = useAppServer();
  const [secrets, setSecrets] = useState<Array<{ key: string; envVar?: string; namespace?: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [newKey, setNewKey] = useState('');
  const [newEnvVar, setNewEnvVar] = useState('');

  const loadSecrets = () => {
    if (!methods) return;
    setLoading(true);
    methods.hcodeSecretsRead({})
      .then((r) => setSecrets((r as { secrets?: Array<{ key: string; envVar?: string; namespace?: string }> }).secrets ?? []))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(loadSecrets, [methods]);

  const handleAdd = async () => {
    if (!methods || !newKey.trim()) return;
    try {
      await methods.hcodeSecretsWrite({
        secrets: [...secrets, { key: newKey.trim(), envVar: newEnvVar.trim() || undefined }]
      } as Parameters<typeof methods.hcodeSecretsWrite>[0]);
      setNewKey('');
      setNewEnvVar('');
      loadSecrets();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRemove = async (key: string) => {
    if (!methods) return;
    try {
      await methods.hcodeSecretsWrite({
        secrets: secrets.filter((s) => s.key !== key),
      } as Parameters<typeof methods.hcodeSecretsWrite>[0]);
      loadSecrets();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div>
      <h2 style={{ marginBottom: 16, fontSize: 16 }}>密钥管理</h2>
      <p style={{ color: 'var(--text-muted)', fontSize: 12, marginBottom: 16 }}>
        密钥值永远不会显示。仅显示键名和环境变量绑定。
      </p>
      {loading && <p style={{ color: 'var(--text-muted)' }}>加载中...</p>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 16 }}>
        {secrets.map((s) => (
          <div key={s.key} className="card" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ flex: 1, fontSize: 13, fontFamily: 'var(--font-mono)' }}>{s.key}</span>
            {s.envVar && <span className="badge" style={{ fontSize: 11 }}>{s.envVar}</span>}
            {s.namespace && <span className="badge badge-info" style={{ fontSize: 11 }}>{s.namespace}</span>}
            <button className="btn btn-ghost btn-sm" onClick={() => void handleRemove(s.key)}>删除</button>
          </div>
        ))}
      </div>
      <div className="card">
        <div style={{ fontSize: 13, marginBottom: 8, fontWeight: 600 }}>添加密钥</div>
        <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
          <input className="input" placeholder="密钥名称" value={newKey} onChange={(e) => setNewKey(e.target.value)} />
          <input className="input" placeholder="环境变量 (可选)" value={newEnvVar} onChange={(e) => setNewEnvVar(e.target.value)} />
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => void handleAdd()} disabled={!newKey.trim()}>
          添加
        </button>
      </div>
    </div>
  );
}

function HarmonyPage() {
  const { methods } = useAppServer();
  const settings = useAppStore((s) => s.settings);
  const setSettings = useAppStore((s) => s.setSettings);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (settings) return;
    if (!methods) return;
    setLoading(true);
    methods.hcodeSettingsRead({ workspaceRoot: '.' })
      .then((r) => setSettings(r))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [methods, settings, setSettings]);

  return (
    <div>
      <h2 style={{ marginBottom: 16, fontSize: 16 }}>HarmonyOS 配置</h2>
      {loading && <p style={{ color: 'var(--text-muted)' }}>加载中...</p>}
      {settings ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="card">
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>app-server 版本</div>
            <code style={{ fontSize: 13 }}>{settings.appServerVersion}</code>
          </div>
          <div className="card">
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>Provider 配置</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <span className={`badge ${settings.providerConfigExists ? 'badge-success' : 'badge-warning'}`}>
                {settings.providerConfigExists ? '已配置' : '未配置'}
              </span>
              <span className="badge">{settings.providerCount} 个 provider</span>
            </div>
          </div>
          <div className="card">
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>Bot 配置</div>
            <div style={{ display: 'flex', gap: 8 }}>
              <span className={`badge ${settings.botConfigExists ? 'badge-success' : 'badge-warning'}`}>
                {settings.botConfigExists ? '已配置' : '未配置'}
              </span>
              <span className="badge">{settings.botConnectionCount} 个 bot</span>
            </div>
          </div>
          <div className="card">
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>密钥</div>
            <span className="badge">{settings.secretCount} 个密钥</span>
          </div>
          <div className="card">
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>工具链</div>
            <div style={{ fontSize: 13, marginBottom: 4 }}>{settings.toolchainWorkspaceRoot}</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{settings.toolchainSummary}</div>
          </div>
        </div>
      ) : !loading ? (
        <div className="badge badge-warning">待接入后端</div>
      ) : null}
    </div>
  );
}

function BotsPage() {
  const { methods } = useAppServer();
  const [toml, setToml] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!methods) return;
    setLoading(true);
    methods.hcodeBotConfigRead({})
      .then((r) => {
        const resp = r as { toml?: string };
        setToml(resp.toml ?? '');
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [methods]);

  const handleSave = async () => {
    if (!methods) return;
    setSaving(true);
    setError(null);
    try {
      await methods.hcodeBotConfigWrite({ configToml: toml });
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <h2 style={{ marginBottom: 16, fontSize: 16 }}>Bot 配置</h2>
      {loading && <p style={{ color: 'var(--text-muted)' }}>加载中...</p>}
      <textarea
        className="textarea"
        value={toml}
        onChange={(e) => setToml(e.target.value)}
        rows={16}
        style={{ fontFamily: 'var(--font-mono)', fontSize: 12, marginBottom: 8 }}
        placeholder="# bots.toml"
      />
      {error && <div className="badge badge-error" style={{ marginBottom: 8 }}>{error}</div>}
      <button className="btn btn-primary btn-sm" onClick={() => void handleSave()} disabled={saving}>
        {saving ? '保存中...' : '保存'}
      </button>
    </div>
  );
}

function PlaceholderPage({ id, label }: { id: string; label: string }) {
  return (
    <div>
      <h2 style={{ marginBottom: 12, fontSize: 16 }}>{label}</h2>
      <div className="card">
        <div className="badge badge-warning" style={{ marginBottom: 8 }}>待接入后端</div>
        <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
          [{id}] 此设置页面尚未实现，等待后端接入。
        </p>
      </div>
    </div>
  );
}

function renderPage(id: string, label: string) {
  switch (id) {
    case 'models': return <ModelsPage />;
    case 'secrets': return <SecretsPage />;
    case 'harmony': return <HarmonyPage />;
    case 'bots': return <BotsPage />;
    default: return <PlaceholderPage id={id} label={label} />;
  }
}

export default function SettingsPage() {
  const settingsPage = useAppStore((s) => s.settingsPage);
  const setSettingsPage = useAppStore((s) => s.setSettingsPage);
  const setActivePanel = useAppStore((s) => s.setActivePanel);

  const grouped = SECTIONS.map((section) => ({
    section,
    items: settingsCatalog.filter((i) => i.section === section),
  }));

  const activeItem = settingsCatalog.find((i) => i.id === settingsPage) ?? settingsCatalog[0];

  return (
    <div style={{ display: 'flex', height: '100%', overflow: 'hidden' }}>
      {/* Left nav */}
      <div style={{
        width: 200,
        borderRight: '1px solid var(--border-color)',
        overflowY: 'auto',
        padding: '8px 0',
        flexShrink: 0,
      }}>
        <div style={{ padding: '6px 12px 8px', display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => setActivePanel('chat')}>
            ← 返回
          </button>
          <span style={{ fontSize: 13, fontWeight: 600 }}>设置</span>
        </div>
        {grouped.map(({ section, items }) => (
          <div key={section}>
            <div style={{
              padding: '6px 12px 2px',
              fontSize: 10,
              fontWeight: 600,
              color: 'var(--text-muted)',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
            }}>
              {section}
            </div>
            {items.map((item) => (
              <div
                key={item.id}
                onClick={() => setSettingsPage(item.id)}
                style={{
                  padding: '5px 14px',
                  cursor: 'pointer',
                  fontSize: 13,
                  color: item.id === settingsPage ? 'var(--text-primary)' : 'var(--text-secondary)',
                  background: item.id === settingsPage ? 'var(--bg-tertiary)' : 'transparent',
                  borderRadius: 'var(--radius-sm)',
                  margin: '1px 6px',
                }}
              >
                {item.label}
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Right content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>
        {renderPage(activeItem?.id ?? '', activeItem?.label ?? '')}
      </div>
    </div>
  );
}
