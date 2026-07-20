import type { ReactNode } from 'react';
import type { OnboardingStepId } from './types';
import { CheckIcon, FolderIcon, ModelIcon, ProviderIcon, ShieldIcon, SparkIcon } from './OnboardingIcons';

const STEPS: Array<{ id: OnboardingStepId; label: string; icon: typeof SparkIcon }> = [
  { id: 'welcome', label: '欢迎', icon: SparkIcon },
  { id: 'provider', label: 'Provider', icon: ProviderIcon },
  { id: 'secret', label: '凭据', icon: ShieldIcon },
  { id: 'models', label: '模型', icon: ModelIcon },
  { id: 'project', label: '项目', icon: FolderIcon },
  { id: 'complete', label: '完成', icon: CheckIcon },
];

export function OnboardingFrame({ step, children, footer, onCancel }: { step: OnboardingStepId; children: ReactNode; footer?: ReactNode; onCancel?: () => void }) {
  const activeIndex = STEPS.findIndex((item) => item.id === step);
  return <section className="ob-shell" aria-label="HCode 首次启动引导">
    <aside className="ob-rail">
      <div className="ob-brand"><span className="ob-brand__mark"><SparkIcon /></span><span><strong>HCode</strong><small>HarmonyOS AI Workbench</small></span></div>
      <ol className="ob-progress" aria-label="配置进度">
        {STEPS.map((item, index) => {
          const StepIcon = item.icon;
          const state = index < activeIndex ? 'done' : index === activeIndex ? 'active' : 'pending';
          return <li key={item.id} className={`ob-progress__item is-${state}`} aria-current={state === 'active' ? 'step' : undefined}>
            <span className="ob-progress__icon">{state === 'done' ? <CheckIcon /> : <StepIcon />}</span>
            <span><strong>{item.label}</strong><small>{index + 1} / {STEPS.length}</small></span>
          </li>;
        })}
      </ol>
      <div className="ob-rail__note"><ShieldIcon /><span><strong>本地优先</strong><small>密钥值不会进入 HCode 客户端。</small></span></div>
    </aside>
    <div className="ob-stage">
      {onCancel && step !== 'complete' && <button className="ob-close" type="button" onClick={onCancel} aria-label="关闭首次启动引导">×</button>}
      <div className="ob-stage__content" key={step}>{children}</div>
      {footer && <footer className="ob-footer">{footer}</footer>}
    </div>
  </section>;
}

export function StepHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <header className="ob-heading"><span className="ob-eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></header>;
}

export function CapabilityUnavailable({ reason }: { reason?: string }) {
  return <div className="ob-capability" role="status"><span>!</span><div><strong>当前 Runtime 不支持此能力</strong><p>{reason || '请升级 HCode Runtime 后重试。此处不会使用模拟数据代替。'}</p></div></div>;
}

export function InlineError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <div className="ob-error" role="alert"><div><strong>操作没有完成</strong><p>{message}</p></div>{onRetry && <button type="button" className="ob-button ob-button--quiet" onClick={onRetry}>重试</button>}</div>;
}

