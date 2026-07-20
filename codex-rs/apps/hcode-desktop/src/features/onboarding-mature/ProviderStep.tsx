import { useEffect, useMemo, useState } from 'react';
import { CapabilityUnavailable, StepHeading } from './OnboardingFrame';
import { CheckIcon, ProviderIcon } from './OnboardingIcons';
import type { OnboardingProvider, ProviderConfiguration } from './types';

export function ProviderStep({ providers, value, available, reason, disabled, onChange }: { providers: OnboardingProvider[]; value?: ProviderConfiguration; available: boolean; reason?: string; disabled: boolean; onChange: (value: ProviderConfiguration | undefined) => void }) {
  const [selectedId, setSelectedId] = useState(value?.providerId || '');
  const selected = useMemo(() => providers.find((provider) => provider.id === selectedId), [providers, selectedId]);
  const [protocol, setProtocol] = useState(value?.protocol || '');
  const [baseUrl, setBaseUrl] = useState(value?.baseUrl || '');

  useEffect(() => {
    if (!selected) { onChange(undefined); return; }
    const nextProtocol = protocol && selected.protocols.includes(protocol) ? protocol : selected.defaultProtocol || selected.protocols[0] || '';
    if (nextProtocol !== protocol) setProtocol(nextProtocol);
    if (!baseUrl && selected.defaultBaseUrl) setBaseUrl(selected.defaultBaseUrl);
    onChange({ providerId: selected.id, protocol: nextProtocol, baseUrl: baseUrl || selected.defaultBaseUrl });
  }, [baseUrl, onChange, protocol, selected]);

  if (!available) return <div className="ob-step"><StepHeading eyebrow="模型服务" title="连接 Provider" description="Provider 配置能力由 Runtime 提供。" /><CapabilityUnavailable reason={reason} /></div>;
  return <div className="ob-step">
    <StepHeading eyebrow="模型服务" title="选择你的 Provider" description="列表来自 HCode Runtime。连接地址可以修改，敏感凭据将在下一步通过安全引用绑定。" />
    {providers.length === 0 ? <div className="ob-empty"><ProviderIcon /><strong>Runtime 未返回 Provider</strong><p>请检查 Runtime 配置，然后重试加载。</p></div> : <div className="ob-provider-grid" role="radiogroup" aria-label="Provider">
      {providers.map((provider) => <button key={provider.id} type="button" role="radio" aria-checked={provider.id === selectedId} className={`ob-provider-card${provider.id === selectedId ? ' is-selected' : ''}`} disabled={disabled} onClick={() => { setSelectedId(provider.id); setProtocol(provider.defaultProtocol || provider.protocols[0] || ''); setBaseUrl(provider.defaultBaseUrl || ''); }}>
        <span className="ob-provider-card__icon">{provider.name.slice(0, 1).toUpperCase()}</span>
        <span><strong>{provider.name}</strong><small>{provider.description}</small></span>
        <span className="ob-provider-card__meta">{provider.badge || (provider.recommended ? '推荐' : provider.protocols[0])}</span>
        {provider.id === selectedId && <CheckIcon className="ob-provider-card__check" />}
      </button>)}
    </div>}
    {selected && <div className="ob-config-card">
      <label><span>协议</span><select value={protocol} disabled={disabled} onChange={(event) => setProtocol(event.target.value)}>{selected.protocols.map((item) => <option value={item} key={item}>{item}</option>)}</select></label>
      <label><span>服务地址</span><input type="url" value={baseUrl} disabled={disabled} placeholder={selected.defaultBaseUrl || '由 Runtime 使用默认地址'} onChange={(event) => setBaseUrl(event.target.value)} /></label>
      <p>这里只保存连接元数据，不接受 API Key。</p>
    </div>}
  </div>;
}

