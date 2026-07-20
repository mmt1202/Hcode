import { CheckIcon, FolderIcon, ModelIcon, ProviderIcon, SparkIcon } from './OnboardingIcons';
import { StepHeading } from './OnboardingFrame';
import type { OnboardingSnapshot } from './types';

export function CompleteStep({ snapshot }: { snapshot: OnboardingSnapshot }) {
  const provider = snapshot.providers.find((item) => item.id === snapshot.provider?.providerId);
  const model = snapshot.models.find((item) => item.id === snapshot.selectedModelId);
  return <div className="ob-step ob-complete">
    <div className="ob-complete__mark"><SparkIcon /><span><CheckIcon /></span></div>
    <StepHeading eyebrow="配置完成" title="HCode 已准备就绪" description="首次启动配置已经由 Runtime 保存。现在可以在真实项目中创建任务、执行命令和修改代码。" />
    <div className="ob-summary">
      <div><ProviderIcon /><span><small>Provider</small><strong>{provider?.name || snapshot.provider?.providerId || '由 Runtime 管理'}</strong></span></div>
      <div><ModelIcon /><span><small>默认模型</small><strong>{model?.displayName || '由 Runtime 管理'}</strong></span></div>
      <div><FolderIcon /><span><small>项目</small><strong>{snapshot.project?.name || '稍后打开'}</strong><em>{snapshot.project?.path}</em></span></div>
    </div>
    <p className="ob-complete__note"><CheckIcon />Provider、Secret 引用与项目状态均来自当前 HCode Runtime。</p>
  </div>;
}

