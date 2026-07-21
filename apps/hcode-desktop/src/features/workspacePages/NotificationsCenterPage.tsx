import { Bell, Check, CheckCircle2, ExternalLink, RefreshCw, ShieldAlert, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import { requestAdvancedRuntime } from "../../app-server/advancedRuntimeClient";
import "./advancedRuntime.css";

type InboxRecord = {
  id: string;
  kind: "approval" | "runtime-error" | "automation";
  title: string;
  detail: string;
  occurredAt: number;
  threadId?: string | null;
  approvalId?: string | number;
  read: boolean;
  resolved: boolean;
};

const STORAGE_KEY = "hcode:notifications:inbox:v1";
const STORAGE_LIMIT = 500;
const SENSITIVE_BLOCK = "[敏感内容已从通知摘要中移除]";
const HIGH_RISK = [
  /authorization\s*:\s*bearer/i,
  /-----begin (?:openssh )?private key-----/i,
  /(?:^|\W)(?:sk-|ghp_|github_pat_)[a-z0-9_-]+/i,
];
const ASSIGNMENT = /\b((?:api[_-]?key|apikey|password|passwd|secret|token)\s*[:=]\s*)(?:"[^"]*"|'[^']*'|[^\s&,;]*)/gi;

function safeSummary(value: unknown) {
  const text = String(value ?? "").slice(0, 2000);
  if (HIGH_RISK.some((pattern) => pattern.test(text))) return SENSITIVE_BLOCK;
  return text.replace(ASSIGNMENT, (_match, prefix: string) => `${prefix}[REDACTED]`);
}

function safeIdentifier(value: unknown) {
  return String(value ?? "unknown").replace(/[^a-zA-Z0-9._:-]/g, "_").slice(0, 180);
}

function isRecord(value: unknown): value is InboxRecord {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<InboxRecord>;
  return typeof item.id === "string"
    && ["approval", "runtime-error", "automation"].includes(String(item.kind))
    && typeof item.title === "string"
    && typeof item.detail === "string"
    && typeof item.occurredAt === "number"
    && typeof item.read === "boolean"
    && typeof item.resolved === "boolean";
}

function readStored(): InboxRecord[] {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as unknown;
    return Array.isArray(value) ? value.filter(isRecord).map((item) => ({ ...item, title: safeSummary(item.title), detail: safeSummary(item.detail) })).slice(0, STORAGE_LIMIT) : [];
  } catch { return []; }
}

function mergeRecords(current: InboxRecord[], incoming: InboxRecord[]) {
  const map = new Map(current.map((item) => [item.id, item]));
  for (const item of incoming) {
    const safe = { ...item, title: safeSummary(item.title), detail: safeSummary(item.detail) };
    const previous = map.get(safe.id);
    map.set(safe.id, previous ? {
      ...safe,
      occurredAt: previous.occurredAt,
      read: previous.read,
      resolved: previous.resolved || safe.resolved,
    } : safe);
  }
  return Array.from(map.values()).sort((left, right) => right.occurredAt - left.occurredAt).slice(0, STORAGE_LIMIT);
}

export function NotificationsCenterPage({ runtime }: { runtime: AppServerRuntimeController }) {
  const [records, setRecords] = useState<InboxRecord[]>(readStored);
  const [status, setStatus] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | InboxRecord["kind"]>("all");

  useEffect(() => {
    const now = Date.now();
    const approvalRecords: InboxRecord[] = runtime.pendingApprovals.map((approval) => ({
      id: `approval:${safeIdentifier(approval.id)}`,
      kind: "approval",
      title: approval.kind === "permissions" ? "权限审批" : approval.kind === "fileChange" ? "文件修改审批" : approval.kind === "command" ? "命令执行审批" : "交互请求",
      detail: safeSummary(approval.description),
      occurredAt: now,
      threadId: approval.threadId,
      approvalId: approval.id,
      read: false,
      resolved: approval.status === "resolved",
    }));
    const runtimeErrors: InboxRecord[] = Object.entries(runtime.errors).map(([scope, detail]) => ({
      id: `runtime:${safeIdentifier(scope)}:${safeIdentifier(safeSummary(detail))}`,
      kind: "runtime-error",
      title: `Runtime 错误 · ${safeSummary(scope)}`,
      detail: safeSummary(detail),
      occurredAt: now,
      read: false,
      resolved: false,
    }));
    if (runtime.connection.status === "error") {
      const connectionError = safeSummary(runtime.connection.errorMessage ?? "Runtime 未提供错误摘要");
      runtimeErrors.push({
        id: `runtime:connection:${safeIdentifier(connectionError)}`,
        kind: "runtime-error",
        title: "app-server 连接错误",
        detail: connectionError,
        occurredAt: now,
        read: false,
        resolved: false,
      });
    }
    const activeApprovalIds = new Set(approvalRecords.map((item) => item.id));
    const activeErrorIds = new Set(runtimeErrors.map((item) => item.id));
    setRecords((current) => {
      const reconciled = current.map((item) => {
        if (item.kind === "approval" && !activeApprovalIds.has(item.id)) return { ...item, read: true, resolved: true };
        if (item.kind === "runtime-error" && !activeErrorIds.has(item.id)) return { ...item, read: true, resolved: true };
        return item;
      });
      return mergeRecords(reconciled, [...approvalRecords, ...runtimeErrors]);
    });
  }, [runtime.connection.errorMessage, runtime.connection.status, runtime.errors, runtime.pendingApprovals]);

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(records)); }, [records]);

  async function refreshAutomationEvents() {
    setStatus("正在读取自动化事件…");
    try {
      const response = await requestAdvancedRuntime<{ events?: Array<{ eventId?: string; kind?: string; detail?: string; occurredAt?: number; threadId?: string | null }> }>(runtime.connection.url, "hcodeAutomation/event/export", { fromAt: null, toAt: null });
      const incoming: InboxRecord[] = (response.events ?? []).map((event, index) => ({
        id: `automation:${safeIdentifier(event.eventId ?? index)}`,
        kind: "automation",
        title: safeSummary(event.kind ?? "自动化事件"),
        detail: safeSummary(event.detail ?? "Runtime 未提供事件详情"),
        occurredAt: (event.occurredAt ?? Math.floor(Date.now() / 1000)) * 1000,
        threadId: event.threadId,
        read: false,
        resolved: !/fail|error|pending|approval/i.test(`${event.kind} ${event.detail}`),
      }));
      setRecords((current) => mergeRecords(current, incoming));
      setStatus(`已同步 ${incoming.length} 条自动化事件`);
    } catch (error) {
      setStatus(error instanceof Error ? safeSummary(error.message) : "自动化事件读取失败");
    }
  }

  function update(id: string, patch: Partial<InboxRecord>) {
    setRecords((current) => current.map((item) => item.id === id ? { ...item, ...patch } : item));
  }

  async function openTask(record: InboxRecord) {
    if (!record.threadId) return;
    try {
      await runtime.selectThread(record.threadId);
      update(record.id, { read: true });
      window.dispatchEvent(new CustomEvent("hcode:navigate", { detail: "transcript" }));
    } catch (error) {
      setStatus(error instanceof Error ? safeSummary(error.message) : "打开任务失败");
    }
  }

  function resolveApproval(record: InboxRecord, decision: "accept" | "decline") {
    if (record.approvalId === undefined) return;
    runtime.answerApproval(record.approvalId, decision);
    update(record.id, { read: true, resolved: true });
  }

  const visible = useMemo(() => records.filter((item) => filter === "all" || item.kind === filter), [filter, records]);
  const unread = records.filter((item) => !item.read).length;
  const pending = records.filter((item) => !item.resolved).length;

  return <div className="advanced-runtime-page notifications-center-page">
    <header className="workspace-page-header">
      <div><h2>通知收件箱</h2><p>持久化保存审批、Runtime 错误和自动化事件；敏感命令参数、密钥和令牌会在写入前脱敏。</p></div>
      <div className="workspace-page-actions">
        <button className="workspace-action-button" type="button" onClick={() => void refreshAutomationEvents()}><RefreshCw size={15} />同步事件</button>
        <button className="workspace-action-button" type="button" onClick={() => setRecords((current) => current.map((item) => ({ ...item, read: true })))}><CheckCircle2 size={15} />全部已读</button>
      </div>
    </header>
    {status ? <p className="integration-note">{status}</p> : null}

    <div className="advanced-runtime-metrics">
      <div className="advanced-runtime-metric"><span>全部通知</span><strong>{records.length}</strong></div>
      <div className="advanced-runtime-metric"><span>未读</span><strong>{unread}</strong></div>
      <div className="advanced-runtime-metric"><span>待处理</span><strong>{pending}</strong></div>
      <div className="advanced-runtime-metric"><span>存储上限</span><strong>{STORAGE_LIMIT}</strong></div>
    </div>

    <div className="advanced-runtime-tabs">
      {(["all", "approval", "runtime-error", "automation"] as const).map((value) => <button type="button" key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{value === "all" ? "全部" : value === "approval" ? "审批" : value === "runtime-error" ? "Runtime 错误" : "自动化"}</button>)}
    </div>

    <section className="advanced-runtime-card">
      <header><div><h3>Inbox</h3><p>{visible.length} 条结果</p></div><Bell size={18} /></header>
      <div className="advanced-runtime-list">
        {visible.map((record) => <article className={`advanced-runtime-row${record.read ? "" : " is-selected"}`} key={record.id}>
          <div>{record.kind === "approval" ? <ShieldAlert size={17} /> : record.kind === "runtime-error" ? <X size={17} /> : <Bell size={17} />}</div>
          <div className="advanced-runtime-row-main"><strong>{record.title}</strong><p>{record.detail}</p><small>{new Date(record.occurredAt).toLocaleString("zh-CN")}{record.threadId ? ` · ${record.threadId}` : ""}</small></div>
          <div className="advanced-runtime-actions">
            <span className={`advanced-runtime-badge${record.resolved ? " is-success" : ""}`}>{record.resolved ? "已处理" : record.read ? "已读" : "未读"}</span>
            {!record.read ? <button type="button" onClick={() => update(record.id, { read: true })}><Check size={13} />已读</button> : null}
            {record.threadId ? <button type="button" onClick={() => void openTask(record)}><ExternalLink size={13} />打开任务</button> : null}
            {record.kind === "approval" && !record.resolved ? <><button type="button" onClick={() => resolveApproval(record, "decline")}><X size={13} />拒绝</button><button type="button" onClick={() => resolveApproval(record, "accept")}><Check size={13} />允许</button></> : null}
            <button type="button" title="删除通知" onClick={() => setRecords((current) => current.filter((item) => item.id !== record.id))}><Trash2 size={13} /></button>
          </div>
        </article>)}
        {!visible.length ? <div className="advanced-runtime-empty">当前筛选条件没有通知。</div> : null}
      </div>
    </section>
  </div>;
}
