import { useEffect, useState } from 'react';
import { useAppStore } from '@/stores/appStore';
import ProjectAnalysisPanel from '@/features/hcode/ProjectAnalysisPanel';
import DiagnosticsPanel from '@/features/hcode/DiagnosticsPanel';
import MigrationPanel from '@/features/hcode/MigrationPanel';
import DocsSearchPanel from '@/features/hcode/DocsSearchPanel';
import ToolchainPanel from '@/features/hcode/ToolchainPanel';
import WorkspaceFilesPanel from './WorkspaceFilesPanel';
import { TaskLifecycleSurface } from '@/features/integration/TaskLifecycleSurface';
import { ProjectsRuntimeSurface, TerminalRuntimeSurface } from '@/features/integration';

const TABS = [
  { id: 'changes', label: '变更' },
  { id: 'terminal', label: '终端' },
  { id: 'task', label: '任务' },
  { id: 'project', label: '项目' },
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
  const visible = useAppStore((state) => state.inspectorOpen);
  const setVisible = useAppStore((state) => state.setInspectorOpen);
  const [activeTab, setActiveTab] = useState<typeof TABS[number]['id']>('changes');
  const [hcodeSubtab, setHcodeSubtab] = useState<typeof HCODE_SUBTABS[number]['id']>('analysis');

  useEffect(() => {
    const selectTab = (event: Event) => {
      const tab = (event as CustomEvent<string>).detail;
      if (TABS.some((candidate) => candidate.id === tab)) setActiveTab(tab as typeof TABS[number]['id']);
    };
    window.addEventListener('hcode:inspector-tab', selectTab);
    return () => window.removeEventListener('hcode:inspector-tab', selectTab);
  }, []);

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
      <button className="desktop-inspector-collapsed" type="button" onClick={() => setVisible(true)} aria-label="打开 Inspector" title="打开 Inspector">
        <span>‹</span>
      </button>
    );
  }

  return (
    <aside className="desktop-inspector" aria-label="Inspector">
      {/* Header with tabs */}
      <div className="desktop-inspector__header">
        <div className="desktop-inspector__tabs" role="tablist" aria-label="Inspector 面板">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              className={`btn btn-ghost btn-sm`}
              role="tab"
              aria-selected={activeTab === tab.id}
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
        <button className="btn btn-ghost btn-sm" onClick={() => setVisible(false)} aria-label="折叠 Inspector" title="折叠 Inspector">
          ›
        </button>
      </div>

      {/* Content */}
      <div className="desktop-inspector__content">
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

        {activeTab === 'terminal' && <TerminalRuntimeSurface />}

        {activeTab === 'task' && <TaskLifecycleSurface />}

        {activeTab === 'project' && <ProjectsRuntimeSurface />}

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
            {hcodeSubtab === 'tools' && <ToolchainPanel />}
            {hcodeSubtab === 'docs' && <DocsSearchPanel />}
          </div>
        )}

        {activeTab === 'files' && <WorkspaceFilesPanel />}
      </div>
    </aside>
  );
}
