import { Check, RefreshCw, Shield, UserPlus, Users, X } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { requestAdvancedRuntime } from "../../app-server/advancedRuntimeClient";
import "./advancedRuntime.css";

type Role = "owner" | "maintainer" | "contributor" | "viewer" | "approver";
type Snapshot = {
  available?: boolean;
  rejection?: { code?: string; message?: string; retryable?: boolean } | null;
  team?: { id: string; name: string; enterpriseRuntimeEnabled?: boolean; createdAt?: number; updatedAt?: number } | null;
  members?: Array<{ id: string; actorId: string; role: Role; createdAt?: number }>;
  remoteTasks?: Array<{ id: string; threadId: string; requestedBy: string; runtimeDescription?: string; createdAt?: number; updatedAt?: number }>;
  approvals?: Array<{ id: string; threadId: string; requestedBy: string; summary: string; status: "pending" | "approved" | "rejected"; resolvedBy?: string | null; createdAt?: number; updatedAt?: number }>;
  audit?: Array<{ id: string; actorId: string; action: string; targetId: string; occurredAt: number }>;
};

function nowSeconds() { return Math.floor(Date.now() / 1000); }
function readIdentity() {
  try { return JSON.parse(localStorage.getItem("hcode:collaboration:identity") ?? "{}") as { teamId?: string; actorId?: string }; }
  catch { return {}; }
}

export function CollaborationCenterPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const stored = readIdentity();
  const [teamId, setTeamId] = useState(stored.teamId ?? "");
  const [actorId, setActorId] = useState(stored.actorId ?? "");
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [teamName, setTeamName] = useState("");
  const [enterpriseRuntimeEnabled, setEnterpriseRuntimeEnabled] = useState(false);
  const [memberActorId, setMemberActorId] = useState("");
  const [role, setRole] = useState<Role>("contributor");
  const [remoteTaskId, setRemoteTaskId] = useState("");
  const [remoteThreadId, setRemoteThreadId] = useState(runtime.selectedThreadId ?? "");
  const [runtimeDescription, setRuntimeDescription] = useState("");
  const [approvalId, setApprovalId] = useState("");
  const [approvalSummary, setApprovalSummary] = useState("");

  const identity = { teamId: teamId.trim(), actorId: actorId.trim() };
  const canRead = Boolean(identity.teamId && identity.actorId && runtime.connection.status === "connected");

  const refresh = useCallback(async () => {
    if (!canRead) { setSnapshot(null); return; }
    setStatus("正在读取协作 Runtime…");
    try {
      const response = await requestAdvancedRuntime<Snapshot>(runtime.connection.url, "hcodeCollaboration/read", identity);
      setSnapshot(response);
      setStatus(response.rejection?.message ?? "协作状态已刷新");
    } catch (error) {
      setSnapshot(null);
      setStatus(error instanceof Error ? error.message : "协作状态读取失败");
    }
  }, [canRead, identity.actorId, identity.teamId, runtime.connection.url]);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => { setRemoteThreadId(runtime.selectedThreadId ?? ""); }, [runtime.selectedThreadId]);

  function saveIdentity() {
    localStorage.setItem("hcode:collaboration:identity", JSON.stringify(identity));
    setStatus("身份已保存到本机，正在连接团队…");
    void refresh();
  }

  async function mutate(method: string, params: Record<string, unknown>) {
    if (!canRead) return;
    setStatus(`正在调用 ${method}…`);
    try {
      const response = await requestAdvancedRuntime<Snapshot>(runtime.connection.url, method, { ...identity, ...params, now: nowSeconds() });
      setSnapshot(response);
      setStatus(response.rejection?.message ?? "操作完成");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "协作操作失败");
    }
  }

  async function openThread(threadId: string) {
    try {
      await requestAdvancedRuntime(runtime.connection.url, "thread/resume", { threadId });
      await runtime.selectThread(threadId);
      window.dispatchEvent(new CustomEvent("hcode:navigate", { detail: "transcript" }));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "打开远程任务失败");
    }
  }

  function submitTeam(event: FormEvent) {
    event.preventDefault();
    void mutate("hcodeCollaboration/team/create", { name: teamName.trim(), enterpriseRuntimeEnabled });
  }

  return <div className="advanced-runtime-page collaboration-center-page">
    <header className="workspace-page-header">
      <div><h2>协作中心</h2><p>Team、RBAC、远程任务、共享审批、Permission Denied 与审计事件都通过真实 HCode Collaboration Runtime。</p></div>
      <div className="workspace-page-actions"><button className="workspace-action-button" type="button" disabled={!canRead} onClick={() => void refresh()}><RefreshCw size={15} />刷新</button></div>
    </header>
    {status ? <p className="integration-note">{status}</p> : null}

    <section className="advanced-runtime-card">
      <header><div><h3>协作身份</h3><p>不再使用空的 teamId / actorId；身份由用户明确配置并持久化在本机。</p></div><Shield size={18} /></header>
      <div className="advanced-runtime-form" style={{ marginTop: 12 }}><label><span>Team ID</span><input value={teamId} onChange={(event) => setTeamId(event.target.value)} placeholder="team-alpha" /></label><label><span>Actor ID</span><input value={actorId} onChange={(event) => setActorId(event.target.value)} placeholder="user@example.com" /></label></div>
      <div className="advanced-runtime-actions" style={{ marginTop: 12 }}><button type="button" disabled={!teamId.trim() || !actorId.trim()} onClick={saveIdentity}>保存并连接</button></div>
    </section>

    <div className="advanced-runtime-metrics">
      <div className="advanced-runtime-metric"><span>团队</span><strong>{snapshot?.team ? 1 : 0}</strong></div>
      <div className="advanced-runtime-metric"><span>成员</span><strong>{snapshot?.members?.length ?? 0}</strong></div>
      <div className="advanced-runtime-metric"><span>远程任务</span><strong>{snapshot?.remoteTasks?.length ?? 0}</strong></div>
      <div className="advanced-runtime-metric"><span>待审批</span><strong>{snapshot?.approvals?.filter((item) => item.status === "pending").length ?? 0}</strong></div>
      <div className="advanced-runtime-metric"><span>审计事件</span><strong>{snapshot?.audit?.length ?? 0}</strong></div>
    </div>

    {snapshot?.rejection ? <div className="advanced-runtime-note advanced-runtime-danger"><strong>{snapshot.rejection.code ?? "PERMISSION_DENIED"}</strong>：{snapshot.rejection.message}{snapshot.rejection.retryable ? "（可重试）" : ""}</div> : null}

    <div className="advanced-runtime-grid">
      <section className="advanced-runtime-card">
        <header><div><h3>Team</h3><p>{snapshot?.team?.name ?? "尚未创建或当前身份不可访问"}</p></div><Users size={18} /></header>
        {snapshot?.team ? <dl><dt>ID</dt><dd>{snapshot.team.id}</dd><dt>Enterprise Runtime</dt><dd>{snapshot.team.enterpriseRuntimeEnabled ? "已启用" : "未启用"}</dd></dl> : <form onSubmit={submitTeam} className="advanced-runtime-form" style={{ marginTop: 12 }}><label><span>团队名称</span><input required value={teamName} onChange={(event) => setTeamName(event.target.value)} /></label><label><span><input type="checkbox" checked={enterpriseRuntimeEnabled} onChange={(event) => setEnterpriseRuntimeEnabled(event.target.checked)} /> Enterprise Runtime</span></label><button type="submit" disabled={!canRead || !teamName.trim()}>创建团队</button></form>}
      </section>

      <section className="advanced-runtime-card">
        <header><div><h3>添加成员</h3><p>Owner / Maintainer / Contributor / Viewer / Approver</p></div><UserPlus size={18} /></header>
        <div className="advanced-runtime-form" style={{ marginTop: 12 }}><label><span>Actor ID</span><input value={memberActorId} onChange={(event) => setMemberActorId(event.target.value)} /></label><label><span>角色</span><select value={role} onChange={(event) => setRole(event.target.value as Role)}>{["owner", "maintainer", "contributor", "viewer", "approver"].map((item) => <option key={item}>{item}</option>)}</select></label></div>
        <button type="button" disabled={!canRead || !memberActorId.trim()} onClick={() => void mutate("hcodeCollaboration/member/add", { memberActorId: memberActorId.trim(), role })}>添加成员</button>
      </section>

      <section className="advanced-runtime-card">
        <header><div><h3>创建远程任务</h3><p>执行仍由现有 Runtime 接管，桌面端不创建第二执行器。</p></div></header>
        <div className="advanced-runtime-form" style={{ marginTop: 12 }}><label><span>Task ID</span><input value={remoteTaskId} onChange={(event) => setRemoteTaskId(event.target.value)} /></label><label><span>Thread ID</span><input value={remoteThreadId} onChange={(event) => setRemoteThreadId(event.target.value)} /></label><label className="is-wide"><span>Runtime 描述</span><textarea value={runtimeDescription} onChange={(event) => setRuntimeDescription(event.target.value)} /></label></div>
        <button type="button" disabled={!canRead || !remoteTaskId.trim() || !remoteThreadId.trim()} onClick={() => void mutate("hcodeCollaboration/remoteTask/create", { taskId: remoteTaskId.trim(), threadId: remoteThreadId.trim(), runtimeDescription: runtimeDescription.trim() })}>创建远程任务</button>
      </section>

      <section className="advanced-runtime-card">
        <header><div><h3>创建共享审批</h3><p>由 Approver 或有权限的成员处理。</p></div></header>
        <div className="advanced-runtime-form" style={{ marginTop: 12 }}><label><span>Approval ID</span><input value={approvalId} onChange={(event) => setApprovalId(event.target.value)} /></label><label><span>Thread ID</span><input value={remoteThreadId} onChange={(event) => setRemoteThreadId(event.target.value)} /></label><label className="is-wide"><span>摘要</span><textarea value={approvalSummary} onChange={(event) => setApprovalSummary(event.target.value)} /></label></div>
        <button type="button" disabled={!canRead || !approvalId.trim() || !remoteThreadId.trim()} onClick={() => void mutate("hcodeCollaboration/approval/create", { approvalId: approvalId.trim(), threadId: remoteThreadId.trim(), summary: approvalSummary.trim() })}>创建审批</button>
      </section>
    </div>

    <section className="advanced-runtime-card">
      <header><div><h3>成员与权限</h3><p>真实团队成员列表</p></div></header>
      <div className="advanced-runtime-list">{(snapshot?.members ?? []).map((member) => <article className="advanced-runtime-row" key={member.id}><div className="advanced-runtime-row-main"><strong>{member.actorId}</strong><small>{member.id}</small></div><span className="advanced-runtime-badge">{member.role}</span></article>)}{!snapshot?.members?.length ? <div className="advanced-runtime-empty">暂无成员数据。</div> : null}</div>
    </section>

    <section className="advanced-runtime-card">
      <header><div><h3>Remote Task</h3><p>团队共享的远程任务与真实 Thread 映射</p></div></header>
      <div className="advanced-runtime-list">{(snapshot?.remoteTasks ?? []).map((task) => <article className="advanced-runtime-row" key={task.id}><div className="advanced-runtime-row-main"><strong>{task.id}</strong><small>{task.runtimeDescription || "未提供 Runtime 描述"}</small><code>{task.threadId} · requested by {task.requestedBy}</code></div><div className="advanced-runtime-actions"><span className="advanced-runtime-badge">remote</span><button type="button" onClick={() => void openThread(task.threadId)}>打开 / Resume</button></div></article>)}{!snapshot?.remoteTasks?.length ? <div className="advanced-runtime-empty">暂无远程任务。</div> : null}</div>
    </section>

    <section className="advanced-runtime-card">
      <header><div><h3>共享审批</h3><p>审批结果会进入协作审计事件</p></div></header>
      <div className="advanced-runtime-list">{(snapshot?.approvals ?? []).map((approval) => <article className="advanced-runtime-row" key={approval.id}><div className="advanced-runtime-row-main"><strong>{approval.summary}</strong><small>{approval.threadId} · requested by {approval.requestedBy}</small></div><div className="advanced-runtime-actions"><span className="advanced-runtime-badge">{approval.status}</span><button type="button" onClick={() => void openThread(approval.threadId)}>打开任务</button>{approval.status === "pending" ? <><button type="button" onClick={() => void mutate("hcodeCollaboration/approval/resolve", { approvalId: approval.id, approved: false })}><X size={13} />拒绝</button><button type="button" onClick={() => void mutate("hcodeCollaboration/approval/resolve", { approvalId: approval.id, approved: true })}><Check size={13} />批准</button></> : null}</div></article>)}{!snapshot?.approvals?.length ? <div className="advanced-runtime-empty">暂无共享审批。</div> : null}</div>
    </section>

    <section className="advanced-runtime-card">
      <header><div><h3>Audit Event</h3><p>团队操作审计记录</p></div></header>
      <div className="advanced-runtime-list">{(snapshot?.audit ?? []).slice().reverse().map((event) => <article className="advanced-runtime-row" key={event.id}><div className="advanced-runtime-row-main"><strong>{event.action}</strong><small>{event.actorId} → {event.targetId}</small></div><time>{new Date(event.occurredAt * 1000).toLocaleString("zh-CN")}</time></article>)}{!snapshot?.audit?.length ? <div className="advanced-runtime-empty">暂无审计事件。</div> : null}</div>
    </section>
  </div>;
}
