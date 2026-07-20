import { CapabilityUnavailable, StepHeading } from './OnboardingFrame';
import { CheckIcon, FolderIcon } from './OnboardingIcons';
import type { OnboardingProject } from './types';

export function ProjectStep({ project, available, reason, busy, onChoose }: { project?: OnboardingProject; available: boolean; reason?: string; busy: boolean; onChoose: () => void }) {
  if (!available) return <div className="ob-step"><StepHeading eyebrow="工作目录" title="打开第一个项目" description="项目目录必须通过桌面 Runtime 选择。" /><CapabilityUnavailable reason={reason} /></div>;
  return <div className="ob-step">
    <StepHeading eyebrow="工作目录" title="选择一个真实项目" description="一个工作目录就是一个项目，后续任务、终端、Diff 与 HarmonyOS 工具都归属于该目录。" />
    <button type="button" className={`ob-project-picker${project ? ' has-project' : ''}`} disabled={busy} onClick={onChoose}>
      <span className="ob-project-picker__icon"><FolderIcon /></span>
      {project ? <><span><strong>{project.name}</strong><small>{project.path}</small><em>{[project.kind, project.branch].filter(Boolean).join(' · ') || '已由 Runtime 打开'}</em></span><CheckIcon className="ob-project-picker__check" /></> : <span><strong>打开项目文件夹</strong><small>使用系统目录选择器，不会创建示例项目。</small></span>}
    </button>
    <div className="ob-project-notes"><p><CheckIcon />分析 DevEco / OpenHarmony 工程结构</p><p><CheckIcon />在同一项目下管理多个真实任务</p><p><CheckIcon />所有命令继续经过 Codex 审批与沙箱</p></div>
  </div>;
}

