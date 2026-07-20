import { useEffect, useState } from 'react';
import { CapabilityUnavailable, StepHeading } from './OnboardingFrame';
import { ShieldIcon } from './OnboardingIcons';
import type { SecretReference, SecretRequirement } from './types';

export function SecretStep({ requirements, references, available, reason, disabled, onChange }: { requirements: SecretRequirement[]; references: SecretReference[]; available: boolean; reason?: string; disabled: boolean; onChange: (value: SecretReference[]) => void }) {
  const [draft, setDraft] = useState<SecretReference[]>(() => buildDraft(requirements, references));
  useEffect(() => setDraft(buildDraft(requirements, references)), [references, requirements]);
  useEffect(() => onChange(draft), [draft, onChange]);

  if (!available) return <div className="ob-step"><StepHeading eyebrow="安全凭据" title="绑定 Secret 引用" description="HCode 客户端不会请求或保存明文 Secret。" /><CapabilityUnavailable reason={reason} /></div>;
  return <div className="ob-step">
    <StepHeading eyebrow="安全凭据" title="让 Runtime 找到凭据" description="填写已经存在于系统环境中的变量名。HCode 只保存引用关系，不读取变量值，也不会在界面或日志中显示密钥。" />
    <div className="ob-security-banner"><ShieldIcon /><div><strong>不要粘贴 API Key</strong><p>这里只接受类似 <code>OPENAI_API_KEY</code> 的环境变量名称。</p></div></div>
    {requirements.length === 0 ? <div className="ob-empty"><ShieldIcon /><strong>此 Provider 未声明凭据要求</strong><p>可以直接继续，Runtime 会使用现有认证配置。</p></div> : <div className="ob-secret-list">
      {requirements.map((requirement) => {
        const reference = draft.find((item) => item.requirementId === requirement.id) || emptyReference(requirement);
        return <label className="ob-secret-row" key={requirement.id}>
          <span className="ob-secret-row__copy"><strong>{requirement.label}{requirement.required && <em>必需</em>}</strong><small>{requirement.description || `secret://${requirement.namespace}/${requirement.key}`}</small></span>
          <span className="ob-secret-input"><span>$</span><input value={reference.envVar} disabled={disabled} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder={requirement.suggestedEnvVar || 'ENV_VARIABLE_NAME'} onChange={(event) => setDraft(updateReference(draft, requirement, sanitizeEnvName(event.target.value)))} /></span>
        </label>;
      })}
    </div>}
    <p className="ob-footnote">运行应用前，请在操作系统或安全凭据管理器中设置这些环境变量。客户端不会验证或回显其值。</p>
  </div>;
}

function buildDraft(requirements: SecretRequirement[], references: SecretReference[]) {
  return requirements.map((requirement) => references.find((item) => item.requirementId === requirement.id) || emptyReference(requirement));
}

function emptyReference(requirement: SecretRequirement): SecretReference {
  return { requirementId: requirement.id, namespace: requirement.namespace, key: requirement.key, envVar: requirement.suggestedEnvVar || '' };
}

function updateReference(current: SecretReference[], requirement: SecretRequirement, envVar: string) {
  const next = current.filter((item) => item.requirementId !== requirement.id);
  return [...next, { requirementId: requirement.id, namespace: requirement.namespace, key: requirement.key, envVar }];
}

function sanitizeEnvName(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9_]/g, '');
}

