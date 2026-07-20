import { useEffect, useId, useState, useSyncExternalStore } from 'react';
import type { FormEvent, ReactNode } from 'react';

import type { CollaborationPermission, CollaborationRuntimeController } from './types';
import './collaboration-runtime-mature.css';

const roles: CollaborationPermission[] = ['owner', 'maintainer', 'contributor', 'viewer', 'approver'];

export function CollaborationRuntimeMature({ controller }: { controller: CollaborationRuntimeController }) {
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => { void controller.refresh(); }, [controller]);
  const run = async (action: () => Promise<{ availability: string; reason?: string }>, success: string) => {
    setNotice('正在提交到 app-server…');
    const result = await action();
    setNotice(result.availability === 'available' ? success : result.reason ?? '请求未完成');
  };

  return <section className="crm-shell" aria-label="团队协作运行时">
    <header className="crm-header">
      <div>
        <p className="crm-eyebrow">TEAM RUNTIME / 013—022</p>
        <h2>协作控制台</h2>
        <p>团队记录与交接来自六个 app-server v2 RPC。远程任务只登记为 runtimeRequired，由现有 Codex Runtime 接管。</p>
      </div>
      <button type="button" disabled={snapshot.phase === 'loading'} onClick={() => void controller.refresh()}>
        {snapshot.phase === 'loading' ? '同步中…' : '刷新快照'}
      </button>
    </header>

    <IdentityBar controller={controller} teamId={snapshot.identity.teamId} actorId={snapshot.identity.actorId} />
    {snapshot.rejection?.code === 'enterpriseRuntimeDisabled' && <div className="crm-enterprise" role="alert">
      <strong>Enterprise Runtime 未启用</strong>
      <span>{snapshot.rejection.message} 当前快照仍可安全查看，写入不会执行。</span>
    </div>}
    {snapshot.error && <div className="crm-error" role="alert">RPC 错误：{snapshot.error}</div>}
    <p className="crm-live" aria-live="polite">{notice}</p>

    <div className="crm-grid">
      <Panel title="团队快照" marker={snapshot.team ? 'connected' : 'not found'}>
        {snapshot.team ? <dl className="crm-facts">
          <div><dt>团队</dt><dd>{snapshot.team.name}</dd></div>
          <div><dt>ID</dt><dd>{snapshot.team.id}</dd></div>
          <div><dt>Enterprise</dt><dd>{snapshot.team.enterpriseRuntimeEnabled ? 'enabled' : 'disabled'}</dd></div>
          <div><dt>成员 / 审批</dt><dd>{snapshot.members.length} / {snapshot.approvals.length}</dd></div>
        </dl> : <TeamCreateForm onSubmit={(name, enabled) => run(() => controller.createTeam(name, enabled), '团队已创建。')} />}
      </Panel>

      <Panel title="成员与角色" marker={`${snapshot.members.length} members`}>
        <ul className="crm-list">{snapshot.members.map((member) => <li key={member.id}>
          <strong>{member.actorId}</strong><span>{member.role} · 加入于 {formatTime(member.createdAt)}</span>
        </li>)}</ul>
        <MemberForm disabled={!snapshot.team} onSubmit={(actorId, role) => run(() => controller.addMember(actorId, role), '成员已加入团队。')} />
      </Panel>

      <Panel title="远程任务交接" marker={`${snapshot.remoteTasks.length} handoffs`}>
        <ul className="crm-list">{snapshot.remoteTasks.map((task) => <li key={task.id}>
          <div className="crm-row"><strong>{task.id}</strong><span className="crm-badge">runtimeRequired</span></div>
          <p>{task.runtimeDescription}</p>
          <span>Thread {task.threadId} · {task.requestedBy}</span>
          <small>{task.runtimeBoundary}</small>
          <button type="button" onClick={() => void controller.openThread(task.threadId)}>打开现有任务</button>
        </li>)}</ul>
        <RemoteTaskForm disabled={!snapshot.team} onSubmit={(taskId, threadId, description) => run(() => controller.createRemoteTask(taskId, threadId, description), '交接已登记，等待 Codex Runtime。')} />
      </Panel>

      <Panel title="共享审批" marker={`${snapshot.approvals.filter((item) => item.status === 'pending').length} pending`}>
        <ul className="crm-list">{snapshot.approvals.map((approval) => <li key={approval.id}>
          <strong>{approval.summary}</strong>
          <span>{approval.status} · Thread {approval.threadId} · {approval.requestedBy}</span>
          {approval.status === 'pending' && <div className="crm-actions">
            <button type="button" onClick={() => void run(() => controller.resolveApproval(approval.id, 'approved'), '审批已批准。')}>批准</button>
            <button type="button" className="crm-danger" onClick={() => void run(() => controller.resolveApproval(approval.id, 'rejected'), '审批已拒绝。')}>拒绝</button>
          </div>}
        </li>)}</ul>
        <ApprovalForm disabled={!snapshot.team} onSubmit={(approvalId, threadId, summary) => run(() => controller.createApproval(approvalId, threadId, summary), '共享审批已创建。')} />
      </Panel>

      <Panel title="审计轨迹" marker={`${snapshot.audit.length} events`} wide>
        <ol className="crm-timeline">{snapshot.audit.map((event) => <li key={event.id}>
          <time>{formatTime(event.occurredAt)}</time><strong>{event.action}</strong><span>{event.actorId} → {event.targetId}</span>
        </li>)}</ol>
        {!snapshot.audit.length && <p className="crm-muted">当前团队还没有审计事件。</p>}
      </Panel>
    </div>
    <footer className="crm-boundary">安全边界：本模块只接收团队元数据、任务描述、审批与审计；不读取或展示 Secrets，不创建执行器，不伪造远端连接。</footer>
  </section>;
}

function IdentityBar({ controller, teamId, actorId }: { controller: CollaborationRuntimeController; teamId: string; actorId: string }) {
  const teamInput = useId(); const actorInput = useId();
  const [team, setTeam] = useState(teamId); const [actor, setActor] = useState(actorId);
  const submit = (event: FormEvent) => { event.preventDefault(); void controller.setIdentity({ teamId: team, actorId: actor }); };
  return <form className="crm-identity" onSubmit={submit}>
    <label htmlFor={teamInput}>团队 ID</label><input id={teamInput} value={team} onChange={(event) => setTeam(event.target.value)} required />
    <label htmlFor={actorInput}>当前 Actor</label><input id={actorInput} value={actor} onChange={(event) => setActor(event.target.value)} required />
    <button type="submit">载入团队</button>
  </form>;
}

function TeamCreateForm({ onSubmit }: { onSubmit: (name: string, enabled: boolean) => Promise<void> }) {
  const [name, setName] = useState(''); const [enabled, setEnabled] = useState(false);
  return <form className="crm-form" onSubmit={(event) => { event.preventDefault(); void onSubmit(name, enabled); }}>
    <label>团队名称<input value={name} onChange={(event) => setName(event.target.value)} required /></label>
    <label className="crm-check"><input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />启用 Enterprise Runtime</label>
    <button type="submit">创建团队</button>
  </form>;
}

function MemberForm({ disabled, onSubmit }: { disabled: boolean; onSubmit: (actorId: string, role: CollaborationPermission) => Promise<void> }) {
  const [actorId, setActorId] = useState(''); const [role, setRole] = useState<CollaborationPermission>('contributor');
  return <form className="crm-form crm-inline" onSubmit={(event) => { event.preventDefault(); void onSubmit(actorId, role); }}>
    <label>Actor ID<input value={actorId} onChange={(event) => setActorId(event.target.value)} required /></label>
    <label>角色<select value={role} onChange={(event) => setRole(event.target.value as CollaborationPermission)}>{roles.map((item) => <option key={item}>{item}</option>)}</select></label>
    <button type="submit" disabled={disabled}>添加成员</button>
  </form>;
}

function RemoteTaskForm({ disabled, onSubmit }: { disabled: boolean; onSubmit: (taskId: string, threadId: string, description: string) => Promise<void> }) {
  const [taskId, setTaskId] = useState(''); const [threadId, setThreadId] = useState(''); const [description, setDescription] = useState('');
  return <form className="crm-form" onSubmit={(event) => { event.preventDefault(); void onSubmit(taskId, threadId, description); }}>
    <div className="crm-fields"><label>任务 ID<input value={taskId} onChange={(event) => setTaskId(event.target.value)} required /></label><label>Thread ID<input value={threadId} onChange={(event) => setThreadId(event.target.value)} required /></label></div>
    <label>交接描述<textarea value={description} onChange={(event) => setDescription(event.target.value)} required rows={3} /></label>
    <button type="submit" disabled={disabled}>登记 runtimeRequired</button>
  </form>;
}

function ApprovalForm({ disabled, onSubmit }: { disabled: boolean; onSubmit: (approvalId: string, threadId: string, summary: string) => Promise<void> }) {
  const [approvalId, setApprovalId] = useState(''); const [threadId, setThreadId] = useState(''); const [summary, setSummary] = useState('');
  return <form className="crm-form" onSubmit={(event) => { event.preventDefault(); void onSubmit(approvalId, threadId, summary); }}>
    <div className="crm-fields"><label>审批 ID<input value={approvalId} onChange={(event) => setApprovalId(event.target.value)} required /></label><label>Thread ID<input value={threadId} onChange={(event) => setThreadId(event.target.value)} required /></label></div>
    <label>审批摘要<textarea value={summary} onChange={(event) => setSummary(event.target.value)} required rows={2} /></label>
    <button type="submit" disabled={disabled}>创建共享审批</button>
  </form>;
}

function Panel({ title, marker, wide = false, children }: { title: string; marker: string; wide?: boolean; children: ReactNode }) {
  return <article className={`crm-panel${wide ? ' crm-wide' : ''}`}><header><h3>{title}</h3><span className="crm-state">{marker}</span></header>{children}</article>;
}

function formatTime(seconds: number): string {
  return seconds ? new Date(seconds * 1000).toLocaleString() : '—';
}
