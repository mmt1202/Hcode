import { useEffect, useMemo, useState } from 'react';
import type { ExtensionRecord, ExtensionsCenterController } from './types';

export interface SkillsComposerPickerProps {
  controller: ExtensionsCenterController;
  skills: ExtensionRecord[];
  disabled?: boolean;
  onSelectionChange?: (skillIds: string[]) => void;
}

export function SkillsComposerPicker({ controller, skills, disabled, onSelectionChange }: SkillsComposerPickerProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const available = useMemo(() => skills.filter((skill) => skill.kind === 'skill' && skill.installed && skill.status === 'enabled'), [skills]);

  useEffect(() => {
    let active = true;
    controller.getComposerSkillSelection().then((ids) => { if (active) setSelected(ids); }).catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : String(reason)); });
    return () => { active = false; };
  }, [controller]);

  const toggle = async (id: string) => {
    const next = selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id];
    setSaving(true); setError(null);
    try {
      await controller.setComposerSkillSelection(next);
      setSelected(next);
      onSelectionChange?.(next);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally { setSaving(false); }
  };

  return <div className="ec-composer-picker">
    <button type="button" className="btn btn-ghost btn-sm" disabled={disabled || saving} aria-expanded={open} onClick={() => setOpen(!open)}>Skills {selected.length ? `· ${selected.length}` : ''}</button>
    {open && <div className="ec-composer-menu" role="menu">
      <header><strong>对本次对话启用 Skills</strong><button type="button" onClick={() => setOpen(false)} aria-label="关闭">×</button></header>
      {available.length === 0 ? <p>没有已启用的 Skill</p> : available.map((skill) => <label key={skill.id}><input type="checkbox" checked={selected.includes(skill.id)} disabled={saving} onChange={() => void toggle(skill.id)} /><span><strong>{skill.name}</strong><small>{skill.description}</small></span></label>)}
      {error && <div className="ec-inline-error">{error}</div>}
    </div>}
  </div>;
}
