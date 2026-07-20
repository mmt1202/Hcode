import { CapabilityUnavailable, StepHeading } from './OnboardingFrame';
import { CheckIcon, ModelIcon, RetryIcon } from './OnboardingIcons';
import type { OnboardingModel } from './types';

export function ModelStep({ models, selectedModelId, available, reason, detecting, disabled, onDetect, onSelect }: { models: OnboardingModel[]; selectedModelId?: string; available: boolean; reason?: string; detecting: boolean; disabled: boolean; onDetect: () => void; onSelect: (modelId: string) => void }) {
  if (!available) return <div className="ob-step"><StepHeading eyebrow="模型检测" title="确认可用模型" description="模型目录与连通性必须由 Runtime 真实探测。" /><CapabilityUnavailable reason={reason} /></div>;
  return <div className="ob-step">
    <StepHeading eyebrow="模型检测" title="选择默认模型" description="运行一次真实模型探测，确认 Provider 配置和凭据引用可以被 Runtime 使用。" />
    <div className="ob-detect-bar"><div><span className={`ob-pulse${detecting ? ' is-active' : ''}`} /><span>{detecting ? 'Runtime 正在探测模型…' : models.length > 0 ? `已发现 ${models.length} 个模型` : '尚未执行模型探测'}</span></div><button type="button" className="ob-button ob-button--quiet" disabled={disabled || detecting} onClick={onDetect}><RetryIcon />{models.length ? '重新检测' : '开始检测'}</button></div>
    {models.length === 0 ? <div className="ob-empty"><ModelIcon /><strong>{detecting ? '正在等待 Runtime' : '没有模型结果'}</strong><p>{detecting ? '检测结果返回后会显示在这里。' : '点击“开始检测”读取真实模型目录。'}</p></div> : <div className="ob-model-list" role="radiogroup" aria-label="默认模型">
      {models.map((model) => {
        const unavailable = Boolean(model.unavailableReason);
        return <button type="button" role="radio" aria-checked={model.id === selectedModelId} disabled={disabled || unavailable} className={`ob-model-row${model.id === selectedModelId ? ' is-selected' : ''}${unavailable ? ' is-disabled' : ''}`} key={model.id} onClick={() => onSelect(model.id)}>
          <span className="ob-model-row__glyph"><ModelIcon /></span><span><strong>{model.displayName}</strong><small>{model.description || model.model}</small><code>{model.model}</code></span>
          <span className="ob-model-row__tags">{model.supportsReasoning && <em>推理</em>}{model.contextWindow && <em>{formatContext(model.contextWindow)}</em>}{unavailable && <em title={model.unavailableReason}>不可用</em>}</span>
          {model.id === selectedModelId && <CheckIcon className="ob-model-row__check" />}
        </button>;
      })}
    </div>}
  </div>;
}

function formatContext(value: number) {
  return value >= 1000 ? `${Math.round(value / 1000)}K` : String(value);
}

