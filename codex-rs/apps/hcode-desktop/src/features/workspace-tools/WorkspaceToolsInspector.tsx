import { FilePreview } from './FilePreview';
import { FileTree } from './FileTree';
import { StructuredDiff } from './StructuredDiff';
import { TerminalPanel } from './TerminalPanel';
import type { WorkspaceToolTab, WorkspaceToolsController, WorkspaceToolsState } from './types';
import './workspace-tools.css';

const TABS: { id: WorkspaceToolTab; label: string }[] = [{ id: 'files', label: '文件' }, { id: 'changes', label: '变更' }, { id: 'terminal', label: '终端' }, { id: 'preview', label: '预览' }];

export function WorkspaceToolsInspector({ state, controller, className = '' }: { state: WorkspaceToolsState; controller: WorkspaceToolsController; className?: string }) {
  return <aside className={`workspace-tools ${className}`}>
    {state.inspectorHeader}
    <nav className="workspace-tools__tabs" aria-label="工作区工具">
      {TABS.map((tab) => <button type="button" key={tab.id} data-active={state.activeTab === tab.id || undefined} onClick={() => controller.setActiveTab(tab.id)}>{tab.label}{tab.id === 'changes' && state.changes.length > 0 && <span>{state.changes.length}</span>}</button>)}
    </nav>
    <div className="workspace-tools__content">
      {state.activeTab === 'files' && <FileTree state={state} controller={controller} />}
      {state.activeTab === 'changes' && <StructuredDiff state={state} controller={controller} />}
      {state.activeTab === 'terminal' && <TerminalPanel state={state} controller={controller} />}
      {state.activeTab === 'preview' && <FilePreview preview={state.preview} controller={controller} />}
    </div>
    {state.reviewActions && state.reviewActions.length > 0 && <footer className="workspace-tools__review-actions">{state.reviewActions.map((action) => <button type="button" key={action.id} data-tone={action.tone ?? 'default'} disabled={action.disabled || !controller.runReviewAction} onClick={() => controller.runReviewAction?.(action.id, state.selectedChangeId)}>{action.label}</button>)}</footer>}
  </aside>;
}
