import { useAppStore } from '@/stores/appStore';

export default function StatusBar() {
  const connectionStatus = useAppStore((s) => s.connectionStatus);
  const wsUrl = useAppStore((s) => s.wsUrl);
  const activeThreadId = useAppStore((s) => s.activeThreadId);
  const models = useAppStore((s) => s.models);
  const settings = useAppStore((s) => s.settings);

  const defaultModel = models.find((m) => m.isDefault);
  const modelName = defaultModel?.displayName ?? settings?.appServerVersion ?? null;

  return (
    <div className="desktop-statusbar" style={{
      display: 'flex',
      alignItems: 'center',
      gap: 16,
      padding: '0 12px',
      height: 'var(--statusbar-height, 24px)',
      background: 'var(--bg-secondary)',
      borderTop: '1px solid var(--border-color)',
      fontSize: 11,
      color: 'var(--text-muted)',
      flexShrink: 0,
    }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <span style={{
          width: 6, height: 6, borderRadius: '50%',
          background: connectionStatus === 'connected' ? 'var(--success)'
            : connectionStatus === 'connecting' ? 'var(--warning)'
            : connectionStatus === 'error' ? 'var(--error)'
            : 'var(--text-muted)',
        }} />
        {connectionStatus}
      </span>

      <span className="desktop-statusbar__endpoint truncate" style={{ maxWidth: 180 }} title={wsUrl}>{wsUrl}</span>

      {activeThreadId && (
        <span className="desktop-statusbar__task mono truncate" style={{ maxWidth: 120 }} title={`任务 ${activeThreadId}`}>
          {activeThreadId.slice(0, 8)}…
        </span>
      )}

      {modelName && <span className="truncate" style={{ maxWidth: 140 }}>{modelName}</span>}
    </div>
  );
}
