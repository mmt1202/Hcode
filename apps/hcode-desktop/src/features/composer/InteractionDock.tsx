import { ArrowLeft, Check, ChevronRight, Clock3, CornerDownRight, ExternalLink, Hand, HelpCircle, ShieldAlert, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import type { AppServerRuntimeController } from "../../app-server/runtimeTypes";
import type { DynamicToolCallParams } from "../../generated/app-server/v2/DynamicToolCallParams";
import type { McpServerElicitationRequestParams } from "../../generated/app-server/v2/McpServerElicitationRequestParams";
import type { ToolRequestUserInputParams } from "../../generated/app-server/v2/ToolRequestUserInputParams";
import type { ApprovalRequestState, TranscriptItem } from "../threads/threadTypes";

function UserInputDock({ interaction, onAnswer }: {
  interaction: ApprovalRequestState;
  onAnswer: AppServerRuntimeController["answerUserInput"];
}) {
  const request = interaction.payload as ToolRequestUserInputParams;
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [otherAnswers, setOtherAnswers] = useState<Record<string, string>>({});
  const [questionIndex, setQuestionIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(() => request.autoResolutionMs ? Math.ceil(request.autoResolutionMs / 1000) : null);
  const autoSubmittedRef = useRef(false);
  const currentQuestion = request.questions[questionIndex];
  const autoResolving = secondsLeft === 0;
  const answered = (questionId: string) => Boolean(answers[questionId]?.length || otherAnswers[questionId]?.trim());
  const canSubmit = request.questions.every((question) => answered(question.id));

  useEffect(() => {
    setAnswers({});
    setOtherAnswers({});
    setQuestionIndex(0);
    setSecondsLeft(request.autoResolutionMs ? Math.ceil(request.autoResolutionMs / 1000) : null);
    autoSubmittedRef.current = false;
  }, [interaction.id, request.autoResolutionMs]);

  useEffect(() => {
    if (secondsLeft === null || secondsLeft <= 0) return;
    const timer = window.setInterval(() => setSecondsLeft((value) => {
      if (value === null) return null;
      if (value <= 1) { window.clearInterval(timer); return 0; }
      return value - 1;
    }), 1000);
    return () => window.clearInterval(timer);
  }, [interaction.id, secondsLeft]);

  useEffect(() => {
    if (secondsLeft !== 0 || autoSubmittedRef.current || interaction.status === "submitting") return;
    autoSubmittedRef.current = true;
    onAnswer(interaction.id, {});
  }, [interaction.id, interaction.status, onAnswer, secondsLeft]);

  if (!currentQuestion) return null;

  function toggleAnswer(label: string) {
    setSecondsLeft(null);
    setAnswers((current) => {
      const selected = current[currentQuestion.id] ?? [];
      return { ...current, [currentQuestion.id]: selected.includes(label) ? selected.filter((item) => item !== label) : [...selected, label] };
    });
  }

  function submit() {
    if (!canSubmit || interaction.status === "submitting") return;
    onAnswer(interaction.id, Object.fromEntries(request.questions.map((question) => {
      const custom = otherAnswers[question.id]?.trim();
      return [question.id, custom ? [...(answers[question.id] ?? []), custom] : (answers[question.id] ?? [])];
    })));
  }

  return (
    <section aria-label="Agent 提问" className="interaction-dock interaction-question-dock">
      <div className="interaction-dock-icon"><HelpCircle size={17} /></div>
      <div className="interaction-dock-body">
        <div className="interaction-dock-heading">
          <div><small>{currentQuestion.header || "Agent 需要确认"}</small><strong>{currentQuestion.question}</strong></div>
          <span className="interaction-progress">{autoResolving ? <><Clock3 size={13} />正在自动处理</> : secondsLeft !== null ? <><Clock3 size={13} />{secondsLeft}s</> : null}{questionIndex + 1}/{request.questions.length}</span>
        </div>
        <div className="interaction-step-dots">
          {request.questions.map((question, index) => <button aria-label={`转到第 ${index + 1} 个问题`} className={index === questionIndex ? "active" : answered(question.id) ? "answered" : ""} key={question.id} onClick={() => setQuestionIndex(index)} type="button" />)}
        </div>
        {currentQuestion.options?.length ? <div className="interaction-options">
          {currentQuestion.options.map((option) => {
            const selected = answers[currentQuestion.id]?.includes(option.label);
            return <button aria-pressed={selected} className={selected ? "selected" : ""} disabled={autoResolving} key={option.label} onClick={() => toggleAnswer(option.label)} type="button">
              <span>{selected ? <Check size={14} /> : <ChevronRight size={14} />}</span>
              <span><strong>{option.label}</strong><small>{option.description}</small></span>
            </button>;
          })}
        </div> : null}
        {currentQuestion.isOther ? <input aria-label="自定义回答" disabled={autoResolving} onChange={(event) => { setSecondsLeft(null); setOtherAnswers((current) => ({ ...current, [currentQuestion.id]: event.target.value })); }} placeholder="输入其他回答" type={currentQuestion.isSecret ? "password" : "text"} value={otherAnswers[currentQuestion.id] ?? ""} /> : null}
        {interaction.error ? <p className="interaction-error" role="alert">{interaction.error}</p> : null}
      </div>
      <div className="interaction-navigation">
        <button aria-label="上一个问题" disabled={autoResolving || questionIndex === 0} onClick={() => setQuestionIndex((value) => value - 1)} type="button"><ArrowLeft size={15} /></button>
        {questionIndex < request.questions.length - 1
          ? <button disabled={autoResolving || !answered(currentQuestion.id)} onClick={() => setQuestionIndex((value) => value + 1)} type="button">下一步</button>
          : <button className="interaction-primary-action" disabled={autoResolving || !canSubmit || interaction.status === "submitting"} onClick={submit} type="button">{autoResolving ? "自动处理中" : interaction.status === "submitting" ? "提交中" : "提交回答"}</button>}
      </div>
    </section>
  );
}

function ApprovalDetails({ interaction }: { interaction: ApprovalRequestState }) {
  const payload = interaction.payload as Record<string, unknown>;
  const rows = [
    ["命令", payload.command], ["工作目录", payload.cwd], ["原因", payload.reason],
    ["写入范围", payload.grantRoot], ["运行环境", payload.environmentId],
    ["网络权限", payload.networkApprovalContext ? JSON.stringify(payload.networkApprovalContext) : null],
    ["文件系统权限", payload.permissions ? JSON.stringify(payload.permissions) : null],
    ["永久命令规则", payload.proposedExecpolicyAmendment ? JSON.stringify(payload.proposedExecpolicyAmendment) : null],
    ["永久网络规则", payload.proposedNetworkPolicyAmendments ? JSON.stringify(payload.proposedNetworkPolicyAmendments) : null],
  ].filter((row) => row[1] !== null && row[1] !== undefined && row[1] !== "");
  return rows.length ? <dl className="interaction-approval-details">{rows.map(([label, value]) => <div key={String(label)}><dt>{String(label)}</dt><dd>{String(value)}</dd></div>)}</dl> : null;
}

function ApprovalDock({ interaction, onDecision }: { interaction: ApprovalRequestState; onDecision: AppServerRuntimeController["answerApproval"] }) {
  const icon = interaction.kind === "permissions" ? <ShieldAlert size={17} /> : <Hand size={17} />;
  const payload = interaction.payload as Record<string, unknown>;
  const canPersist = interaction.kind === "command" && Boolean(payload.proposedExecpolicyAmendment || (payload.proposedNetworkPolicyAmendments as unknown[] | undefined)?.length);
  return <section aria-label="待审批操作" className="interaction-dock interaction-approval-dock">
    <div className="interaction-dock-icon">{icon}</div>
    <div className="interaction-dock-body">
      <div className="interaction-dock-heading"><div><small>Agent 请求审批</small><strong>{interaction.title}</strong></div></div>
      <p>{interaction.description}</p><ApprovalDetails interaction={interaction} />
      {interaction.error ? <p className="interaction-error" role="alert">{interaction.error}</p> : null}
    </div>
    <div className="interaction-approval-actions">
      <button disabled={interaction.status === "submitting"} onClick={() => onDecision(interaction.id, "decline")} type="button"><X size={15} />拒绝</button>
      <button disabled={interaction.status === "submitting"} onClick={() => onDecision(interaction.id, "accept")} type="button"><Check size={15} />允许一次</button>
      <button disabled={interaction.status === "submitting"} onClick={() => onDecision(interaction.id, "acceptForSession")} type="button">本任务允许</button>
      {canPersist ? <button disabled={interaction.status === "submitting"} onClick={() => onDecision(interaction.id, "acceptAlways")} title="写入 app-server 提议的持久化安全策略" type="button">始终允许此规则</button> : null}
    </div>
  </section>;
}

function McpElicitationDock({ interaction, runtime }: { interaction: ApprovalRequestState; runtime: AppServerRuntimeController }) {
  const request = interaction.payload as McpServerElicitationRequestParams;
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [validationError, setValidationError] = useState<string | null>(null);
  const schema = request.mode === "form" ? request.requestedSchema : request.mode === "openai/form" ? request.requestedSchema as Record<string, unknown> : null;
  const properties = schema && typeof schema === "object" && "properties" in schema ? (schema.properties as Record<string, Record<string, unknown>>) : {};
  const requiredFields = schema && typeof schema === "object" && "required" in schema && Array.isArray(schema.required) ? schema.required.map(String) : [];
  const missingRequired = requiredFields.filter((name) => {
    const value = values[name];
    return value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0);
  });

  function updateValue(name: string, value: unknown) {
    setValidationError(null);
    setValues((current) => ({ ...current, [name]: value }));
  }

  function submitForm() {
    if (missingRequired.length > 0) {
      setValidationError(`请填写必填项：${missingRequired.map((name) => String(properties[name]?.title ?? name)).join("、")}`);
      return;
    }
    runtime.answerMcpElicitation(interaction.id, "accept", values);
  }
  if (request.mode === "url") return <section className="interaction-dock"><div className="interaction-dock-icon"><ExternalLink size={17} /></div><div className="interaction-dock-body"><div className="interaction-dock-heading"><div><small>MCP · {request.serverName}</small><strong>{request.message}</strong></div></div><button onClick={() => window.hcodeDesktop?.openExternal(request.url)} type="button"><ExternalLink size={14} />打开授权页面</button>{interaction.error ? <p className="interaction-error" role="alert">{interaction.error}</p> : null}</div><div className="interaction-approval-actions"><button disabled={interaction.status === "submitting"} onClick={() => runtime.answerMcpElicitation(interaction.id, "cancel")} type="button">取消</button><button disabled={interaction.status === "submitting"} onClick={() => runtime.answerMcpElicitation(interaction.id, "accept", {})} type="button">{interaction.status === "submitting" ? "提交中" : "已完成"}</button></div></section>;
  return <section className="interaction-dock"><div className="interaction-dock-icon"><HelpCircle size={17} /></div><div className="interaction-dock-body"><div className="interaction-dock-heading"><div><small>MCP · {request.serverName}</small><strong>{request.message}</strong></div></div><div className="interaction-form-grid">{Object.entries(properties).map(([name, field]) => {
    const type = String(field.type ?? "string"); const label = String(field.title ?? name); const itemSchema = field.items as Record<string, unknown> | undefined; const choices = Array.isArray(field.enum) ? field.enum : Array.isArray(itemSchema?.enum) ? itemSchema.enum : Array.isArray(itemSchema?.anyOf) ? (itemSchema.anyOf as Array<Record<string, unknown>>).map((option) => option.const) : null;
    const required = requiredFields.includes(name);
    const description = typeof field.description === "string" ? field.description : null;
    if (type === "boolean") return <label className="interaction-form-checkbox" key={name}><input checked={Boolean(values[name])} onChange={(event) => updateValue(name, event.target.checked)} type="checkbox" /><span>{label}{required ? <em>必填</em> : null}</span>{description ? <small>{description}</small> : null}</label>;
    if (Array.isArray(choices)) return <label key={name}><span>{label}{required ? <em>必填</em> : null}</span><select multiple={type === "array"} onChange={(event) => updateValue(name, type === "array" ? Array.from(event.target.selectedOptions, (option) => option.value) : event.target.value)} required={required}><option disabled={required} value="">请选择</option>{choices.map((choice) => <option key={String(choice)} value={String(choice)}>{String(choice)}</option>)}</select>{description ? <small>{description}</small> : null}</label>;
    const secret = field.format === "password" || field.writeOnly === true || /(?:password|secret|token|api.?key)/i.test(name);
    return <label key={name}><span>{label}{required ? <em>必填</em> : null}</span><input onChange={(event) => updateValue(name, type === "number" || type === "integer" ? (event.target.value === "" ? undefined : event.target.valueAsNumber) : event.target.value)} required={required} type={secret ? "password" : type === "number" || type === "integer" ? "number" : "text"} />{description ? <small>{description}</small> : null}</label>;
  })}</div>{validationError ? <p className="interaction-error" role="alert">{validationError}</p> : null}{interaction.error ? <p className="interaction-error" role="alert">{interaction.error}</p> : null}</div><div className="interaction-approval-actions"><button disabled={interaction.status === "submitting"} onClick={() => runtime.answerMcpElicitation(interaction.id, "decline")} type="button">拒绝</button><button disabled={interaction.status === "submitting"} onClick={submitForm} type="button">{interaction.status === "submitting" ? "提交中" : "提交"}</button></div></section>;
}

function DynamicToolInputDock({ interaction, runtime }: { interaction: ApprovalRequestState; runtime: AppServerRuntimeController }) {
  const request = interaction.payload as DynamicToolCallParams; const [output, setOutput] = useState("");
  return <section className="interaction-dock"><div className="interaction-dock-icon"><HelpCircle size={17} /></div><div className="interaction-dock-body"><div className="interaction-dock-heading"><div><small>动态工具输入</small><strong>{interaction.title}</strong></div></div><pre>{JSON.stringify(request.arguments, null, 2)}</pre><textarea disabled={interaction.status === "submitting"} onChange={(event) => setOutput(event.target.value)} placeholder="输入工具所需内容" value={output} />{interaction.error ? <p className="interaction-error" role="alert">{interaction.error}</p> : null}</div><div className="interaction-approval-actions"><button disabled={interaction.status === "submitting"} onClick={() => runtime.answerDynamicToolInput(interaction.id, "用户取消了输入", false)} type="button">取消</button><button disabled={!output.trim() || interaction.status === "submitting"} onClick={() => runtime.answerDynamicToolInput(interaction.id, output, true)} type="button">{interaction.status === "submitting" ? "提交中" : "提交"}</button></div></section>;
}

export function InteractionDock({ runtime }: { runtime: AppServerRuntimeController }) {
  const interactions = useMemo(() => runtime.pendingApprovals.filter((interaction) => interaction.threadId === runtime.selectedThread?.threadId && interaction.status !== "resolved"), [runtime.pendingApprovals, runtime.selectedThread?.threadId]);
  const interaction = interactions[0];
  const pendingFollowups = runtime.selectedThread?.items.filter((item): item is Extract<TranscriptItem, { type: "userMessage" }> => item.type === "userMessage" && Boolean(item.pending) && item.pendingMode === "steer") ?? [];
  if (!interaction && pendingFollowups.length === 0) return null;
  return <div className="interaction-dock-stack">
    {pendingFollowups.length > 0 ? <section aria-label="已追加要求" className="interaction-followup-dock"><CornerDownRight size={15} /><div><strong>已追加到当前任务</strong><span>{pendingFollowups.at(-1)?.text}</span></div><small>{pendingFollowups.length > 1 ? `${pendingFollowups.length} 条等待确认` : "等待 Agent 接收"}</small></section> : null}
    {interaction ? interaction.kind === "toolUserInput" ? <UserInputDock interaction={interaction} onAnswer={runtime.answerUserInput} /> : interaction.kind === "mcpElicitation" ? <McpElicitationDock interaction={interaction} runtime={runtime} /> : interaction.kind === "dynamicToolInput" ? <DynamicToolInputDock interaction={interaction} runtime={runtime} /> : <ApprovalDock interaction={interaction} onDecision={runtime.answerApproval} /> : null}
    {interactions.length > 1 ? <span className="interaction-queue-count">另有 {interactions.length - 1} 项等待处理</span> : null}
  </div>;
}
