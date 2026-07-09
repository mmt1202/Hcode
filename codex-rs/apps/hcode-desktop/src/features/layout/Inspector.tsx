import { useState } from 'react';
import { useAppStore } from '@/stores/appStore';
import ProjectAnalysisPanel from '@/features/hcode/ProjectAnalysisPanel';
import DiagnosticsPanel from '@/features/hcode/DiagnosticsPanel';
import MigrationPanel from '@/features/hcode/MigrationPanel';
import DocsSearchPanel from '@/features/hcode/DocsSearchPanel';

const TABS = [
  { id: 'changes', label: '变更' },
  { id: 'hcode', label: 'HCode' },
  { id: 'files', label: '文件' },
] as const;

const HCODE_SUBTABS = [
  { id: 'analysis', label: '项目分析' },
  { id: 'diagnostics', label: '诊断' },
  { id: 'migration', label: '迁移' },
  { id: 'tools', label: '工具' },
  { id: 'docs', label: '文档' },
] as const;

export default function Inspector() {
  const [visible, setVisible] = useState(true);
  const [activeTab, setActiveTab] = useState<typeof TABS[number]['id']>('changes');
  const [hcodeSubtab, setHcodeSubtab] = useState<typeof HCODE_SUBTABS[number]['id']>('analysis');

  const activeThreadId = useAppStore((s) => s.activeThreadId);
  const turnsByThread = useAppStore((s) => s.turnsByThread);
  const diffByTurn = useAppStore((s) => s.diffByTurn);

  const turns = activeThreadId ? turnsByThread.get(activeThreadId) : undefined;
  const latestTurn = turns
    ? Array.from(turns.values()).sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0))[0]
    : undefined;
  const diff = latestTurn ? diffByTurn.get(latestTurn.id) ?? '' : '';

  if (!visible) {
    return (
      <div style={{
        width: 32,
        borderLeft: '1px solid var(--border-color)',
        background: 'var(--bg-secondary)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: 'pointer',
        flexShrink: 0,
      }} onClick={() => setVisible(true)}>
        <span style={{ transform: 'rotate(90deg)', fontSize: 12, color: 'var(--text-muted)' }}>
          ›
        </span>
      </div>
    );
  }

  return (
    <div style={{
      width: 'var(--inspector-width, 320px)',
      borderLeft: '1px solid var(--border-color)',
      background: 'var(--bg-secondary)',
      display: 'flex',
      flexDirection: 'column',
      flexShrink: 0,
    }}>
      {/* Header with tabs */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '6px 8px',
        borderBottom: '1px solid var(--border-color)',
        gap: 4,
      }}>
        <div style={{ display: 'flex', gap: 4, flex: 1 }}>
          {TABS.map((tab) => (
            <button
              key={tab.id}
              className={`btn btn-ghost btn-sm`}
              style={{
                background: activeTab === tab.id ? 'var(--bg-tertiary)' : undefined,
                fontSize: 11,
              }}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => setVisible(false)} style={{ fontSize: 11 }}>
          ›
        </button>
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
        {activeTab === 'changes' && (
          <div>
            {diff ? (
              <pre style={{
                fontSize: 11,
                fontFamily: 'var(--font-mono)',
                color: 'var(--text-secondary)',
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}>
                {diff}
              </pre>
            ) : (
              <div style={{ color: 'var(--text-muted)', fontSize: 12, padding: 8 }}>
                暂无变更
              </div>
            )}
          </div>
        )}

        {activeTab === 'hcode' && (
          <div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 12 }}>
              {HCODE_SUBTABS.map((st) => (
                <button
                  key={st.id}
                  className="btn btn-ghost btn-sm"
                  style={{
                    background: hcodeSubtab === st.id ? 'var(--bg-tertiary)' : undefined,
                    fontSize: 11,
                  }}
                  onClick={() => setHcodeSubtab(st.id)}
                >
                  {st.label}
                </button>
              ))}
            </div>

            {hcodeSubtab === 'analysis' && <ProjectAnalysisPanel />}
            {hcodeSubtab === 'diagnostics' && <DiagnosticsPanel />}
            {hcodeSubtab === 'migration' && <MigrationPanel />}
            {hcodeSubtab === 'tools' && (
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                <div className="badge badge-warning" style={{ marginBottom: 8 }}>待接入后端</div>
                <p>工具检测与构建功能即将上线</p>
              </div>
            )}
            {hcodeSubtab === 'docs' && <DocsSearchPanel />}
          </div>
        )}

        {activeTab === 'files' && (
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            <div className="badge badge-warning" style={{ marginBottom: 8 }}>待接入后端</div>
            <p>文件浏览器即将上线</p>
          </div>
        )}
      </div>
    </div>
  );
}
