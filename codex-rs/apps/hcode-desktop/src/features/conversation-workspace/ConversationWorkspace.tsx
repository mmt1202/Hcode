import { useCallback } from 'react';
import { Composer } from './Composer';
import { Timeline } from './Timeline';
import type { ConversationWorkspaceProps } from './types';
import './conversation-workspace.css';

export function ConversationWorkspace({ items, controller, models, reasoningEfforts, approvalModes, skills, initialSelection, isRunning, isSending, disabled, error, emptyState, placeholder, className }: ConversationWorkspaceProps) {
  const resolveApproval = useCallback((id: string, decision: 'approve' | 'approveForSession' | 'deny') => { void controller.resolveApproval(id, decision); }, [controller]);
  return <section className={`hc-workspace ${className ?? ''}`}>
    <Timeline items={items} emptyState={emptyState} onOpenFile={controller.openFile} onResolveApproval={resolveApproval} />
    {error && <div className="hc-workspace__error" role="alert">{error}</div>}
    <Composer controller={controller} models={models} reasoningEfforts={reasoningEfforts} approvalModes={approvalModes} skills={skills} initialSelection={initialSelection} isRunning={isRunning} isSending={isSending} disabled={disabled} placeholder={placeholder} />
  </section>;
}
