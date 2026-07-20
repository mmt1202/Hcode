import { useEffect, useRef, useState } from 'react';
import type { Attachment, ComposerSelection, ConversationWorkspaceController, SelectOption, SkillOption } from './types';

function Picker({ label, value, options, onChange }: { label: string; value: string; options: SelectOption[]; onChange: (value: string) => void }) {
  return <label className="hc-picker"><span>{label}</span><select value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option disabled={option.disabled} key={option.value} value={option.value}>{option.label}</option>)}</select></label>;
}

export interface ComposerProps {
  controller: ConversationWorkspaceController; models: SelectOption[]; reasoningEfforts: SelectOption[]; approvalModes: SelectOption[]; skills: SkillOption[]; initialSelection: ComposerSelection; isRunning: boolean; isSending?: boolean; disabled?: boolean; placeholder?: string;
}

export function Composer({ controller, models, reasoningEfforts, approvalModes, skills, initialSelection, isRunning, isSending, disabled, placeholder }: ComposerProps) {
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [selection, setSelection] = useState(initialSelection);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => setSelection(initialSelection), [initialSelection]);
  useEffect(() => { const element = textareaRef.current; if (!element) return; element.style.height = '0px'; element.style.height = `${Math.min(240, Math.max(44, element.scrollHeight))}px`; }, [text]);

  const update = (patch: Partial<ComposerSelection>) => setSelection((current) => ({ ...current, ...patch }));
  const addFiles = async () => { const picked = await controller.pickFiles(); if (picked?.length) setAttachments((current) => [...current, ...picked.filter((item) => !current.some((existing) => existing.id === item.id))]); };
  const removeFile = async (item: Attachment) => { await controller.removeAttachment?.(item); setAttachments((current) => current.filter((value) => value.id !== item.id)); };
  const submit = async () => {
    if (!text.trim() || busy || isSending || disabled) return;
    const input = { text: text.trim(), attachments, selection };
    setBusy(true);
    try { await (isRunning ? controller.steer(input) : controller.send(input)); setText(''); setAttachments([]); setSkillsOpen(false); } finally { setBusy(false); }
  };
  const toggleSkill = (id: string) => update({ skillIds: selection.skillIds.includes(id) ? selection.skillIds.filter((value) => value !== id) : [...selection.skillIds, id] });

  return <div className="hc-composer-wrap"><section className={`hc-composer ${disabled ? 'is-disabled' : ''}`}>
    {attachments.length > 0 && <div className="hc-composer__attachments">{attachments.map((item) => <div className="hc-attachment-card" key={item.id}>{item.previewUrl ? <img src={item.previewUrl} alt="" /> : <span className="hc-file-icon">⌑</span>}<span><strong>{item.name}</strong><small>{item.sizeLabel ?? item.path}</small></span><button type="button" aria-label={`移除 ${item.name}`} onClick={() => void removeFile(item)}>×</button></div>)}</div>}
    <textarea ref={textareaRef} value={text} disabled={disabled} rows={1} placeholder={placeholder ?? (isRunning ? '输入补充指令以调整当前任务…' : '描述你想让 HCode 完成的任务…')} onChange={(event) => setText(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); void submit(); } }} />
    <div className="hc-composer__bar"><div className="hc-composer__tools">
      <button className="hc-icon-button" type="button" onClick={() => void addFiles()} title="添加文件">＋</button>
      <Picker label="模型" value={selection.model} options={models} onChange={(model) => update({ model })} />
      <Picker label="推理" value={selection.reasoningEffort} options={reasoningEfforts} onChange={(reasoningEffort) => update({ reasoningEffort })} />
      <Picker label="审批" value={selection.approvalMode} options={approvalModes} onChange={(approvalMode) => update({ approvalMode })} />
      <div className="hc-skills"><button className={`hc-pill ${selection.skillIds.length ? 'is-active' : ''}`} type="button" onClick={() => setSkillsOpen((value) => !value)}>Skills{selection.skillIds.length ? ` · ${selection.skillIds.length}` : ''}</button>{skillsOpen && <div className="hc-skills__menu"><header><strong>Skills</strong><span>为本次发送注入技能</span></header>{skills.length ? skills.map((skill) => <label key={skill.value}><input type="checkbox" checked={selection.skillIds.includes(skill.value)} onChange={() => toggleSkill(skill.value)} /><span>{skill.icon}<strong>{skill.label}</strong><small>{skill.description ?? skill.path}</small></span></label>) : <div className="hc-skills__empty">当前工作区没有可用 Skill</div>}</div>}</div>
    </div><div className="hc-composer__actions">{isRunning && <button className="hc-stop" type="button" onClick={() => void controller.stop()} title="停止任务"><span />停止</button>}<button className="hc-send" type="button" disabled={!text.trim() || busy || isSending || disabled} onClick={() => void submit()} title={isRunning ? '发送调整' : '发送'}>{isRunning ? '调整 ↗' : '发送 ↑'}</button></div></div>
  </section><div className="hc-composer__hint">Enter 发送 · Shift+Enter 换行{isRunning ? ' · 发送将 steer 当前任务' : ''}</div></div>;
}
