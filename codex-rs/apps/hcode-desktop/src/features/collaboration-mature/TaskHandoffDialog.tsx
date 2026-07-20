import { useMemo, useState } from 'react';
import type { RemoteTaskRecord, TeamMemberRecord } from './types';

interface TaskHandoffDialogProps {
  task: RemoteTaskRecord;
  members: TeamMemberRecord[];
  busy: boolean;
  onCancel(): void;
  onSubmit(targetMemberId: string, note?: string): void;
}

export function TaskHandoffDialog({ task, members, busy, onCancel, onSubmit }: TaskHandoffDialogProps) {
  const eligibleMembers = useMemo(
    () => members.filter((member) => member.role !== 'viewer' && member.id !== task.assignee?.id),
    [members, task.assignee?.id],
  );
  const [targetId, setTargetId] = useState(eligibleMembers[0]?.id ?? '');
  const [note, setNote] = useState('');
  const target = eligibleMembers.find((member) => member.id === targetId);

  return (
    <div className="collab-dialog-backdrop" role="presentation" onMouseDown={onCancel}>
      <div className="collab-handoff-dialog" role="dialog" aria-modal="true" aria-labelledby="collab-handoff-title" onMouseDown={(event) => event.stopPropagation()}>
        <header>
          <div><span className="collab-kicker">HANDOFF</span><h2 id="collab-handoff-title">转交远程任务</h2></div>
          <button type="button" aria-label="关闭" onClick={onCancel}>×</button>
        </header>
        <div className="collab-handoff-task"><span className={`collab-task-rail ${task.status}`} /><div><strong>{task.title}</strong><small>{task.projectName} · 当前由 {task.assignee?.displayName ?? '未指派成员'} 负责</small></div></div>
        <label>转交给
          <select value={targetId} onChange={(event) => setTargetId(event.target.value)}>
            {eligibleMembers.map((member) => <option value={member.id} key={member.id}>{member.displayName}</option>)}
          </select>
        </label>
        <label>说明（可选）
          <textarea value={note} rows={4} onChange={(event) => setNote(event.target.value)} placeholder="说明当前进度、待处理事项或审批背景…" />
        </label>
        {eligibleMembers.length === 0 && <div className="collab-unavailable compact"><strong>没有可接收任务的成员</strong><p>访客不能接收任务，请先添加成员或调整角色。</p></div>}
        <footer><span>{target ? `将通知 ${target.displayName}` : '请选择接收成员'}</span><div><button type="button" className="subtle" onClick={onCancel}>取消</button><button type="button" className="primary" disabled={!targetId || busy} onClick={() => onSubmit(targetId, note.trim() || undefined)}>{busy ? '转交中…' : '确认转交'}</button></div></footer>
      </div>
    </div>
  );
}

