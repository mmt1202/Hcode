import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useAppStore } from '@/stores/appStore';
import { useAppServer } from '@/services/app-server/AppServerContext';
import { buildTurnInput } from './composerInput';
import { routeComposerSubmission } from './turnRouting';
import type { SkillMetadata } from '@generated/app-server/v2/SkillMetadata';

const QUICK_ACTIONS = [
  { label: '分析项目', template: '请分析当前项目结构，给出架构概述和关键组件说明。' },
  { label: '构建诊断', template: '请帮我分析以下构建错误并提供修复建议：\n\n' },
  { label: '文档搜索', template: '请在 HarmonyOS 文档中搜索以下主题：' },
  { label: '迁移规划', template: '请为以下项目生成 HarmonyOS 迁移计划：\n项目路径：' },
];

const APPROVAL_POLICIES = [
  { value: 'untrusted', label: '不信任模式' },
  { value: 'on-request', label: '按需审批' },
  { value: 'never', label: '全部允许' },
] as const;

type ApprovalPolicy = 'untrusted' | 'on-request' | 'never';

export default function Composer() {
  const { methods } = useAppServer();
  const activeThreadId = useAppStore((s) => s.activeThreadId);
  const threads = useAppStore((s) => s.threads);
  const turnsByThread = useAppStore((s) => s.turnsByThread);
  const models = useAppStore((s) => s.models);
  const setActiveThread = useAppStore((s) => s.setActiveThread);
  const selectedProjectCwd = useAppStore((s) => s.selectedProjectCwd);

  const [text, setText] = useState('');
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [approvalPolicy, setApprovalPolicy] = useState<ApprovalPolicy>('on-request');
  const [sending, setSending] = useState(false);
  const [attachments, setAttachments] = useState<string[]>([]);
  const [effort, setEffort] = useState<string | null>(null);
  const [availableSkills, setAvailableSkills] = useState<SkillMetadata[]>([]);
  const [selectedSkills, setSelectedSkills] = useState<SkillMetadata[]>([]);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const activeThread = activeThreadId ? threads.get(activeThreadId) : null;
  const selectedModelInfo = models.find((model) => model.id === selectedModel) ?? models.find((model) => model.isDefault);
  const efforts = selectedModelInfo?.supportedReasoningEfforts ?? [];
  const turns = activeThreadId ? turnsByThread.get(activeThreadId) : undefined;
  const hasInProgressTurn = turns
    ? Array.from(turns.values()).some((t) => t.status === 'inProgress')
    : false;
  const activeTurn = turns
    ? Array.from(turns.values()).find((turn) => turn.status === 'inProgress') ?? null
    : null;

  useEffect(() => {
    if (!methods) return;
    void methods.skillsList({ cwds: selectedProjectCwd ? [selectedProjectCwd] : [] })
      .then((response) => setAvailableSkills(response.data.flatMap((entry) => entry.skills.filter((skill) => skill.enabled))))
      .catch(() => setAvailableSkills([]));
  }, [methods, selectedProjectCwd]);

  const handleSend = useCallback(async () => {
    if (!methods || !text.trim() || sending) return;

    const trimmed = text.trim();
    setSending(true);
    setText('');

    try {
      const userInput = buildTurnInput(
        trimmed,
        attachments,
        selectedSkills.map((skill) => ({ name: skill.name, path: skill.path })),
      );

      if (activeThread) {
        const route = routeComposerSubmission(activeTurn?.id ?? null);
        if (route.kind === 'steer') {
          await methods.turnSteer({
            threadId: activeThread.id,
            expectedTurnId: route.turnId,
            input: userInput,
          });
        } else {
          await methods.turnStart({
            threadId: activeThread.id,
            input: userInput,
            model: selectedModel || null,
            approvalPolicy: approvalPolicy || null,
            effort,
          });
        }
      } else {
        // Start thread then turn
        const resp = await methods.threadStart({
          cwd: selectedProjectCwd,
          model: selectedModel || null,
          approvalPolicy: approvalPolicy || null,
        });
        setActiveThread(resp.thread.id);
        await methods.turnStart({
          threadId: resp.thread.id,
          input: userInput,
          model: selectedModel || null,
          approvalPolicy: approvalPolicy || null,
          effort,
        });
      }
      setAttachments([]);
      setSelectedSkills([]);
    } catch (err) {
      console.error('[Composer] send error:', err);
    } finally {
      setSending(false);
    }
  }, [methods, text, sending, activeThread, activeTurn, selectedModel, approvalPolicy, selectedProjectCwd, setActiveThread, attachments, effort]);

  const handleInterrupt = useCallback(async () => {
    if (!methods || !activeThreadId) return;
    const turns = turnsByThread.get(activeThreadId);
    if (!turns) return;
    const inProgressTurn = Array.from(turns.values()).find((t) => t.status === 'inProgress');
    if (!inProgressTurn) return;
    try {
      await methods.turnInterrupt({ threadId: activeThreadId, turnId: inProgressTurn.id });
    } catch (err) {
      console.error('[Composer] interrupt error:', err);
    }
  }, [methods, activeThreadId, turnsByThread]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const handleTextChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(event.target.value);
    event.target.style.height = 'auto';
    event.target.style.height = `${Math.min(event.target.scrollHeight, 280)}px`;
  };

  const handleQuickAction = (template: string) => {
    setText(template);
    textareaRef.current?.focus();
  };

  const handleAddAttachments = async () => {
    const paths = await window.hcode?.pickAttachments();
    if (paths?.length) {
      setAttachments((current) => Array.from(new Set([...current, ...paths])));
    }
  };

  const toggleSkill = (skill: SkillMetadata) => {
    setSelectedSkills((current) => current.some((item) => item.path === skill.path)
      ? current.filter((item) => item.path !== skill.path)
      : [...current, skill]);
  };

  return (
    <div style={{
      borderTop: '1px solid var(--border-color)',
      background: 'var(--bg-secondary)',
      padding: '8px 12px',
      flexShrink: 0,
    }}>
      {/* Quick actions */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
        {QUICK_ACTIONS.map((qa) => (
          <button
            key={qa.label}
            className="btn btn-ghost btn-sm"
            onClick={() => handleQuickAction(qa.template)}
            style={{ fontSize: 11 }}
          >
            {qa.label}
          </button>
        ))}
      </div>

      {/* Textarea */}
      <textarea
        ref={textareaRef}
        className="textarea"
        value={text}
        onChange={handleTextChange}
        onKeyDown={handleKeyDown}
        placeholder="描述你想完成的工作…（Enter 发送，Shift+Enter 换行）"
        rows={1}
        style={{ marginBottom: 8, maxHeight: 280, minHeight: 56, overflowY: 'auto' }}
        disabled={sending}
      />

      {attachments.length > 0 && (
        <div className="composer-attachments">
          {attachments.map((path) => (
            <span className="composer-attachment" key={path} title={path}>
              {path.split(/[\\/]/).filter(Boolean).at(-1)}
              <button aria-label={`移除 ${path}`} onClick={() => setAttachments((current) => current.filter((value) => value !== path))}>×</button>
            </span>
          ))}
        </div>
      )}

      {selectedSkills.length > 0 && (
        <div className="composer-attachments">
          {selectedSkills.map((skill) => (
            <span className="composer-attachment" key={skill.path} title={skill.description}>
              $ {skill.name}
              <button aria-label={`移除 ${skill.name}`} onClick={() => toggleSkill(skill)}>×</button>
            </span>
          ))}
        </div>
      )}

      {/* Controls row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button className="btn btn-ghost btn-sm" onClick={() => void handleAddAttachments()} title="附加本地文件">＋</button>
        <div style={{ position: 'relative' }}>
          <button className="btn btn-ghost btn-sm" onClick={() => setSkillsOpen((open) => !open)}>Skills</button>
          {skillsOpen && (
            <div className="composer-skill-menu">
              {availableSkills.length === 0 && <span>当前项目没有可用 Skill</span>}
              {availableSkills.map((skill) => (
                <button key={skill.path} onClick={() => toggleSkill(skill)}>
                  <span>{selectedSkills.some((item) => item.path === skill.path) ? '✓' : ' '}</span>
                  <strong>{skill.name}</strong>
                  <small>{skill.shortDescription ?? skill.description}</small>
                </button>
              ))}
            </div>
          )}
        </div>
        {/* Model selector */}
        {models.length > 0 && (
          <select
            className="input"
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            style={{ flex: 1, maxWidth: 200 }}
          >
            <option value="">默认模型</option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.displayName}
              </option>
            ))}
          </select>
        )}

        {efforts.length > 0 && (
          <select className="input" value={effort ?? ''} onChange={(event) => setEffort(event.target.value || null)} style={{ maxWidth: 110 }}>
            <option value="">推理强度</option>
            {efforts.map((option) => <option key={option.reasoningEffort} value={option.reasoningEffort}>{option.reasoningEffort}</option>)}
          </select>
        )}

        {/* Approval policy */}
        <select
          className="input"
          value={approvalPolicy}
          onChange={(e) => setApprovalPolicy(e.target.value as ApprovalPolicy)}
          style={{ flex: 1, maxWidth: 150 }}
        >
          {APPROVAL_POLICIES.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>

        <div style={{ flex: 1 }} />

        {/* Interrupt button */}
        {hasInProgressTurn && (
          <button className="btn btn-sm btn-danger" onClick={() => void handleInterrupt()}>
            中断
          </button>
        )}

        {/* Send button */}
        <button
          className="btn btn-primary btn-sm"
          onClick={() => void handleSend()}
          disabled={!text.trim() || sending}
        >
          {sending ? '发送中...' : '发送'}
        </button>
      </div>
    </div>
  );
}
