import { CheckIcon, FolderIcon, ProviderIcon, ShieldIcon, SparkIcon } from './OnboardingIcons';
import { StepHeading } from './OnboardingFrame';
import type { OnboardingSnapshot } from './types';

export function WelcomeStep({ snapshot }: { snapshot: OnboardingSnapshot }) {
  const available = Object.values(snapshot.capabilities).filter((capability) => capability.available).length;
  return <div className="ob-step ob-welcome">
    <div className="ob-hero-mark"><SparkIcon /></div>
    <StepHeading eyebrow="初次启动" title="把 HCode 连接到你的开发环境" description="用几步完成模型服务、安全凭据和首个 HarmonyOS 项目配置。所有状态均来自正在运行的 HCode Runtime。" />
    <div className="ob-promise-grid">
      <article><ProviderIcon /><div><strong>选择模型服务</strong><p>使用 Runtime 提供的 Provider 与协议。</p></div></article>
      <article><ShieldIcon /><div><strong>绑定安全引用</strong><p>只保存环境变量和 Secret 标识。</p></div></article>
      <article><FolderIcon /><div><strong>打开真实项目</strong><p>从本机选择工作目录并开始任务。</p></div></article>
    </div>
    <div className="ob-runtime-line"><CheckIcon /><span>Runtime 已加载 {available}/{Object.keys(snapshot.capabilities).length} 项引导能力</span></div>
  </div>;
}

