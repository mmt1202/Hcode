import React, { useState, useRef, useCallback } from 'react';
import { useAppStore } from '@/stores/appStore';
import { useAppServer } from '@/services/app-server/AppServerContext';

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

  const [text, setText] = useState('');
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [approvalPolicy, setApprovalPolicy] = useState<ApprovalPolicy>('on-request');
  const [sending, setSending] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const activeThread = activeThreadId ? threads.get(activeThreadId) : null;
  const turns = activeThreadId ? turnsByThread.get(activeThreadId) : undefined;
  const hasInProgressTurn = turns
    ? Array.from(turns.values()).some((t) => t.status === 'inProgress')
    : false;

  const handleSend = useCallback(async () => {
    if (!methods || !text.trim() || sending) return;

    const trimmed = text.trim();
    setSending(true);
    setText('');

    try {
      const userInput = [{ type: 'text' as const, text: trimmed, text_elements: [] }];

      if (activeThread) {
        await methods.turnStart({
          threadId: activeThread.id,
          input: userInput,
          model: selectedModel || null,
          approvalPolicy: approvalPolicy || null,
        });
      } else {
        // Start thread then turn
        const resp = await methods.threadStart({
          cwd: undefined,
          model: selectedModel || null,
          approvalPolicy: approvalPolicy || null,
        });
        setActiveThread(resp.thread.id);
        await methods.turnStart({
          threadId: resp.thread.id,
          input: userInput,
          model: selectedModel || null,
        });
      }
    } catch (err) {
      console.error('[Composer] send error:', err);
    } finally {
      setSending(false);
    }
  }, [methods, text, sending, activeThread, selectedModel, approvalPolicy, setActiveThread]);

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
    if (e.key === 'Enter' && e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  const handleQuickAction = (template: string) => {
    setText(template);
    textareaRef.current?.focus();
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
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="向 HCode 发送消息... (Shift+Enter 发送)"
        rows={3}
        style={{ marginBottom: 8 }}
        disabled={sending}
      />

      {/* Controls row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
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
