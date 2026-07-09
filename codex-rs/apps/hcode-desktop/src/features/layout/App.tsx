import { AppServerProvider } from '@/services/app-server/AppServerContext';
import { useAppStore } from '@/stores/appStore';
import SideRail from './SideRail';
import StatusBar from './StatusBar';
import SettingsPage from '@/features/settings/SettingsPage';
import Transcript from '@/features/threads/Transcript';
import Composer from '@/features/threads/Composer';
import Inspector from './Inspector';
import '../../styles/global.css';

function AppShell() {
  const activePanel = useAppStore((s) => s.activePanel);
  const connectionStatus = useAppStore((s) => s.connectionStatus);
  const wsUrl = useAppStore((s) => s.wsUrl);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      {/* Top connection bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '4px 16px',
        background: 'var(--bg-secondary)',
        borderBottom: '1px solid var(--border-color)',
        fontSize: 12,
        color: 'var(--text-muted)',
        flexShrink: 0,
      }}>
        <span style={{
          width: 6, height: 6, borderRadius: '50%',
          background: connectionStatus === 'connected' ? 'var(--success)'
            : connectionStatus === 'connecting' ? 'var(--warning)'
            : connectionStatus === 'error' ? 'var(--error)'
            : 'var(--text-muted)',
          flexShrink: 0,
        }} />
        <span>
          {connectionStatus === 'connected'
            ? wsUrl
            : connectionStatus === 'connecting'
            ? '连接中...'
            : connectionStatus === 'error'
            ? '连接失败'
            : '未连接'}
        </span>
      </div>

      {/* Main content */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <SideRail />

        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {activePanel === 'settings' ? (
            <SettingsPage />
          ) : (
            <>
              <div style={{ flex: 1, overflow: 'hidden' }}>
                <Transcript />
              </div>
              <Composer />
            </>
          )}
        </div>

        <Inspector />
      </div>

      <StatusBar />
    </div>
  );
}

export default function App() {
  return (
    <AppServerProvider>
      <AppShell />
    </AppServerProvider>
  );
}
