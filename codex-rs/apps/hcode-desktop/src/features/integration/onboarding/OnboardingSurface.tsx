import { useEffect, useState } from 'react';
import { useAppServer } from '@/services/app-server/AppServerContext';
import { useAppStore } from '@/stores/appStore';
import { ProviderRuntimeSurface } from '../RuntimeWorkbenchSurfaces';
import './onboarding.css';

type ProviderState = { exists: boolean; valid: boolean; providerCount: number; issue: string | null } | null;

export function OnboardingSurface({ onDone }: { onDone: () => void }) {
  const { methods, isReady } = useAppServer();
  const connectionStatus = useAppStore((state) => state.connectionStatus);
  const workspace = useAppStore((state) => state.selectedProjectCwd);
  const setWorkspace = useAppStore((state) => state.setSelectedProjectCwd);
  const [provider, setProvider] = useState<ProviderState>(null);
  const [providerError, setProviderError] = useState<string | null>(null);
  const [showProvider, setShowProvider] = useState(false);

  useEffect(() => {
    if (!methods || !isReady) return;
    let cancelled = false;
    void methods.hcodeProviderConfigRead({}).then((response) => {
      if (!cancelled) setProvider({ exists: response.exists, valid: response.valid, providerCount: response.providerCount, issue: response.issues[0]?.message ?? null });
    }).catch((error) => { if (!cancelled) setProviderError(error instanceof Error ? error.message : String(error)); });
    return () => { cancelled = true; };
  }, [isReady, methods]);

  const chooseWorkspace = async () => {
    const cwd = await window.hcode?.pickWorkspace();
    if (cwd) setWorkspace(cwd);
  };
  const ready = isReady && Boolean(workspace) && provider?.valid === true;
  return <main className="hcode-onboarding" aria-label="HCode 首次设置">
    <header><p>HCODE / READY CHECK</p><h1>{ready ? '工作台已准备就绪' : '完成本机 Runtime 设置'}</h1><span>所有状态来自当前 app-server 与本机项目选择器。</span></header>
    <ol>
      <li data-ready={isReady || undefined}><strong>1. HCode Runtime</strong><p>{isReady ? '已连接，可读取真实任务和配置。' : `当前状态：${connectionStatus}。等待 app-server 连接或重连。`}</p></li>
      <li data-ready={Boolean(workspace) || undefined}><strong>2. 项目工作目录</strong><p>{workspace ? workspace : '尚未选择项目；不会创建示例工作区。'}</p><button type="button" onClick={() => void chooseWorkspace()}>{workspace ? '更换项目' : '选择项目'}</button></li>
      <li data-ready={provider?.valid || undefined}><strong>3. Provider 与安全引用</strong><p>{!isReady ? 'Runtime 未连接，无法读取 Provider 配置。' : providerError ? `Provider 状态不可用：${providerError}` : provider ? provider.valid ? `已验证 ${provider.providerCount} 个 Provider。` : provider.exists ? provider.issue ?? 'Provider 配置需修复。' : '尚未配置 Provider。' : '正在读取真实 Provider 状态…'}</p><button type="button" disabled={!isReady} onClick={() => setShowProvider((open) => !open)}>{showProvider ? '收起安全配置' : '打开安全配置'}</button>{showProvider && <ProviderRuntimeSurface />}</li>
    </ol>
    {!isReady && <p className="hcode-onboarding__unavailable">Runtime 未连接时无法自动安装、启动或伪造连接；请启动已有 HCode app-server。</p>}
    <footer><button type="button" disabled={!ready} onClick={onDone}>进入项目/任务工作台</button>{!ready && <span>完成所有可用步骤后即可进入；缺失 API 会在对应面板显示 unavailable。</span>}</footer>
  </main>;
}
