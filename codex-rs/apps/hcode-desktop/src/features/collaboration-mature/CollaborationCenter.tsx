import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RemoteTaskList, REMOTE_TASK_STATUS_LABEL } from './RemoteTaskList';
import { TaskActivity } from './TaskActivity';
import { TaskHandoffDialog } from './TaskHandoffDialog';
import { TeamRoster } from './TeamRoster';
import type {
  CollaborationActivityRecord,
  CollaborationCapabilities,
  CollaborationCenterProps,
  CollaborationSnapshot,
  RemoteTaskRecord,
  TeamRole,
} from './types';
import './collaboration-mature.css';

const unavailable = { available: false, reason: '当前 Runtime 未提供此能力' };
const EMPTY_CAPABILITIES: CollaborationCapabilities = {
  listRemoteTasks: unavailable,
  readActivity: unavailable,
  postComment: unavailable,
  handoffTask: unavailable,
  changeMemberRole: unavailable,
  openRemoteTask: unavailable,
  refresh: unavailable,
};
const EMPTY_SNAPSHOT: CollaborationSnapshot = {
  connection: { status: 'unavailable' },
  capabilities: EMPTY_CAPABILITIES,
  remoteTasks: [],
  members: [],
  sharedProjects: [],
};

function formatDate(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(timestamp);
}

export default function CollaborationCenter({ controller, initialTaskId, onClose }: CollaborationCenterProps) {
  const [snapshot, setSnapshot] = useState<CollaborationSnapshot>(EMPTY_SNAPSHOT);
  const [selectedId, setSelectedId] = useState(initialTaskId);
  const [activities, setActivities] = useState<CollaborationActivityRecord[]>([]);
  const [activityCursor, setActivityCursor] = useState<string>();
  const [loading, setLoading] = useState(true);
  const [activityLoading, setActivityLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [posting, setPosting] = useState(false);
  const [busyMemberId, setBusyMemberId] = useState<string>();
  const [handoffTask, setHandoffTask] = useState<RemoteTaskRecord>();
  const [handoffBusy, setHandoffBusy] = useState(false);
  const [error, setError] = useState<string>();
  const loadSequence = useRef(0);

  const selectedTask = useMemo(
    () => snapshot.remoteTasks.find((task) => task.id === selectedId),
    [selectedId, snapshot.remoteTasks],
  );

  const load = useCallback(async (signal?: AbortSignal) => {
    const sequence = ++loadSequence.current;
    setLoading(true);
    setError(undefined);
    try {
      const next = await controller.load(signal);
      if (signal?.aborted || sequence !== loadSequence.current) return;
      setSnapshot(next);
      setSelectedId((current) => {
        if (current && next.remoteTasks.some((task) => task.id === current)) return current;
        if (initialTaskId && next.remoteTasks.some((task) => task.id === initialTaskId)) return initialTaskId;
        return next.remoteTasks[0]?.id;
      });
    } catch (reason) {
      if (!signal?.aborted) setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      if (!signal?.aborted && sequence === loadSequence.current) setLoading(false);
    }
  }, [controller, initialTaskId]);

  useEffect(() => {
    const abort = new AbortController();
    void load(abort.signal);
    return () => abort.abort();
  }, [load]);

  useEffect(() => {
    const abort = new AbortController();
    setActivities([]);
    setActivityCursor(undefined);
    if (!selectedId || !snapshot.capabilities.readActivity.available || !controller.loadTaskActivity) return () => abort.abort();
    setActivityLoading(true);
    controller.loadTaskActivity(selectedId, undefined, abort.signal)
      .then((page) => {
        if (!abort.signal.aborted) {
          setActivities(page.items);
          setActivityCursor(page.nextCursor);
        }
      })
      .catch((reason) => { if (!abort.signal.aborted) setError(reason instanceof Error ? reason.message : String(reason)); })
      .finally(() => { if (!abort.signal.aborted) setActivityLoading(false); });
    return () => abort.abort();
  }, [controller, selectedId, snapshot.capabilities.readActivity.available]);

  const loadMoreActivity = async () => {
    if (!selectedId || !activityCursor || !controller.loadTaskActivity) return;
    setLoadingMore(true);
    try {
      const page = await controller.loadTaskActivity(selectedId, activityCursor);
      setActivities((current) => [...current, ...page.items]);
      setActivityCursor(page.nextCursor);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setLoadingMore(false);
    }
  };

  const postComment = async (body: string) => {
    if (!selectedId || !controller.postComment) return false;
    setPosting(true);
    setError(undefined);
    try {
      const activity = await controller.postComment(selectedId, body);
      setActivities((current) => [activity, ...current]);
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
      return false;
    } finally {
      setPosting(false);
    }
  };

  const changeRole = async (memberId: string, role: TeamRole) => {
    if (!controller.changeMemberRole) return;
    setBusyMemberId(memberId);
    setError(undefined);
    try {
      const member = await controller.changeMemberRole(memberId, role);
      setSnapshot((current) => ({ ...current, members: current.members.map((item) => item.id === member.id ? member : item) }));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusyMemberId(undefined);
    }
  };

  const submitHandoff = async (targetMemberId: string, note?: string) => {
    if (!handoffTask || !controller.handoffTask) return;
    setHandoffBusy(true);
    setError(undefined);
    try {
      const updated = await controller.handoffTask({ taskId: handoffTask.id, targetMemberId, note });
      setSnapshot((current) => ({ ...current, remoteTasks: current.remoteTasks.map((task) => task.id === updated.id ? updated : task) }));
      setHandoffTask(undefined);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setHandoffBusy(false);
    }
  };

  const connection = snapshot.connection;
  const canHandoff = snapshot.capabilities.handoffTask.available && !!controller.handoffTask && !selectedTask?.readonly;
  const canOpen = snapshot.capabilities.openRemoteTask.available && !!controller.openRemoteTask;

  return (
    <section className="collaboration-mature">
      <header className="collab-topbar">
        <div className="collab-title-block">
          <div className="collab-product-mark" aria-hidden="true"><span /><span /><span /></div>
          <div><span className="collab-kicker">DISTRIBUTED WORKSPACE</span><h1>远程任务与团队协作</h1></div>
        </div>
        <div className="collab-top-actions">
          <div className={`collab-connection ${connection.status}`} title={connection.error ?? connection.endpoint}>
            <i /><span>{connection.label ?? ({ connected: '协作服务已连接', connecting: '正在连接', degraded: '连接受限', disconnected: '未连接', unavailable: '服务不可用' } as const)[connection.status]}</span>
          </div>
          <button type="button" className="collab-button subtle" disabled={loading || !snapshot.capabilities.refresh.available} title={snapshot.capabilities.refresh.reason} onClick={() => void load()}>{loading ? '同步中…' : '刷新'}</button>
          {onClose && <button type="button" className="collab-close" aria-label="关闭协作中心" onClick={onClose}>×</button>}
        </div>
      </header>
      {connection.status !== 'connected' && (
        <div className={`collab-connection-banner ${connection.status}`}>
          <strong>{connection.status === 'degraded' ? '部分协作能力受限' : '未连接到协作 Runtime'}</strong>
          <span>{connection.error ?? (connection.status === 'unavailable' ? '当前 Runtime 未提供远程协作服务。' : '任务和成员状态以最后一次成功同步的数据为准。')}</span>
          {connection.observedAt && <time>观测于 {formatDate(connection.observedAt)}</time>}
        </div>
      )}
      {error && <div className="collab-global-error" role="alert"><span>!</span><div><strong>Runtime 操作失败</strong><p>{error}</p></div><button type="button" onClick={() => setError(undefined)}>关闭</button></div>}
      <div className="collab-layout">
        <RemoteTaskList tasks={snapshot.remoteTasks} selectedId={selectedId} loading={loading} listCapability={snapshot.capabilities.listRemoteTasks} onSelect={setSelectedId} />
        <main className="collab-workspace">
          {selectedTask ? <>
            <section className="collab-task-hero">
              <div className="collab-task-hero-top">
                <div><span className={`collab-status-chip ${selectedTask.status}`}><i />{REMOTE_TASK_STATUS_LABEL[selectedTask.status]}</span><span className="collab-project-chip">{selectedTask.projectName}</span></div>
                <div className="collab-task-actions">
                  <button type="button" className="collab-button subtle" disabled={!canOpen} title={snapshot.capabilities.openRemoteTask.reason} onClick={() => controller.openRemoteTask && void controller.openRemoteTask(selectedTask.id).catch((reason) => setError(reason instanceof Error ? reason.message : String(reason)))}>在工作区打开</button>
                  <button type="button" className="collab-button primary" disabled={!canHandoff} title={snapshot.capabilities.handoffTask.reason} onClick={() => setHandoffTask(selectedTask)}>转交任务</button>
                </div>
              </div>
              <h2>{selectedTask.title}</h2>
              {selectedTask.summary && <p>{selectedTask.summary}</p>}
              <dl className="collab-task-facts">
                <div><dt>负责人</dt><dd>{selectedTask.assignee?.displayName ?? '未指派'}</dd></div>
                <div><dt>创建者</dt><dd>{selectedTask.createdBy?.displayName ?? 'Runtime'}</dd></div>
                <div><dt>最近更新</dt><dd>{formatDate(selectedTask.updatedAt)}</dd></div>
                {selectedTask.branch && <div><dt>分支</dt><dd><code>{selectedTask.branch}</code></dd></div>}
              </dl>
              {!snapshot.capabilities.handoffTask.available && <div className="collab-permission-strip"><span>权限</span><p>{snapshot.capabilities.handoffTask.reason ?? '你没有转交此任务的权限。'}</p></div>}
            </section>
            <TaskActivity items={activities} loading={activityLoading} loadingMore={loadingMore} nextCursor={activityCursor} readCapability={snapshot.capabilities.readActivity} commentCapability={snapshot.capabilities.postComment} posting={posting} onLoadMore={() => void loadMoreActivity()} onComment={postComment} />
          </> : <div className="collab-empty workspace"><div className="collab-empty-orbit"><span /><span /><i /></div><strong>{loading ? '正在读取协作空间…' : '选择一个远程任务'}</strong><p>{loading ? '任务、成员和权限均由当前 Runtime 提供。' : '查看活动、发表评论或将任务转交给团队成员。'}</p></div>}
        </main>
        <TeamRoster members={snapshot.members} projects={snapshot.sharedProjects} currentMemberId={snapshot.currentMemberId} changeRoleCapability={snapshot.capabilities.changeMemberRole} busyMemberId={busyMemberId} onChangeRole={(memberId, role) => void changeRole(memberId, role)} />
      </div>
      {handoffTask && <TaskHandoffDialog task={handoffTask} members={snapshot.members} busy={handoffBusy} onCancel={() => setHandoffTask(undefined)} onSubmit={(targetMemberId, note) => void submitHandoff(targetMemberId, note)} />}
    </section>
  );
}
