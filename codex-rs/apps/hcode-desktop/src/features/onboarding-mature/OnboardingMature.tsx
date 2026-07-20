import { useCallback, useEffect, useMemo, useState } from 'react';
import { CompleteStep } from './CompleteStep';
import { ModelStep } from './ModelStep';
import { OnboardingFrame, InlineError } from './OnboardingFrame';
import { ProjectStep } from './ProjectStep';
import { ProviderStep } from './ProviderStep';
import { SecretStep } from './SecretStep';
import { WelcomeStep } from './WelcomeStep';
import type { OnboardingMatureProps, OnboardingSnapshot, OnboardingStepId, ProviderConfiguration, SecretReference } from './types';
import './onboarding-mature.css';

const FLOW: OnboardingStepId[] = ['welcome', 'provider', 'secret', 'models', 'project', 'complete'];

export function OnboardingMature({ controller, onComplete, onCancel, initialStep }: OnboardingMatureProps) {
  const [snapshot, setSnapshot] = useState<OnboardingSnapshot | null>(null);
  const [step, setStep] = useState<OnboardingStepId>(initialStep || 'welcome');
  const [providerDraft, setProviderDraft] = useState<ProviderConfiguration>();
  const [secretDraft, setSecretDraft] = useState<SecretReference[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const next = await controller.load();
      setSnapshot(next); setProviderDraft(next.provider); setSecretDraft(next.secretReferences);
      if (!initialStep) setStep(next.completed ? 'complete' : next.resumeAt || 'welcome');
    } catch (cause) { setError(errorMessage(cause, '无法读取首次启动状态。')); }
    finally { setLoading(false); }
  }, [controller, initialStep]);

  useEffect(() => { void load(); }, [load]);

  const run = useCallback(async (operation: () => Promise<OnboardingSnapshot>, after?: (next: OnboardingSnapshot) => void) => {
    setBusy(true); setError(null);
    try { const next = await operation(); setSnapshot(next); after?.(next); return next; }
    catch (cause) { setError(errorMessage(cause, 'Runtime 未能完成此操作。')); return null; }
    finally { setBusy(false); }
  }, []);

  const index = FLOW.indexOf(step);
  const goBack = () => { if (!busy && index > 0) { setError(null); setStep(FLOW[index - 1]); } };
  const goNext = async () => {
    if (!snapshot || busy) return;
    if (step === 'welcome') { setStep('provider'); return; }
    if (step === 'provider') {
      if (!snapshot.capabilities.providerConfiguration.available) { setStep('secret'); return; }
      if (!providerDraft || !controller.saveProvider) { setError(snapshot.capabilities.providerConfiguration.reason || '请选择 Provider。'); return; }
      const next = await run(() => controller.saveProvider!(providerDraft));
      if (next) { setProviderDraft(next.provider); setSecretDraft(next.secretReferences); setStep('secret'); }
      return;
    }
    if (step === 'secret') {
      if (!snapshot.capabilities.secretReferences.available) { setStep('models'); return; }
      const missing = snapshot.secretRequirements.filter((requirement) => requirement.required && !secretDraft.find((reference) => reference.requirementId === requirement.id)?.envVar);
      if (missing.length) { setError(`请为 ${missing.map((item) => item.label).join('、')} 绑定环境变量。`); return; }
      if (!controller.saveSecretReferences) { setError(snapshot.capabilities.secretReferences.reason || 'Runtime 未提供 Secret 引用保存能力。'); return; }
      const next = await run(() => controller.saveSecretReferences!(secretDraft));
      if (next) { setSecretDraft(next.secretReferences); setStep('models'); }
      return;
    }
    if (step === 'models') {
      if (snapshot.capabilities.modelDetection.available && snapshot.models.length > 0 && !snapshot.selectedModelId) { setError('请选择一个可用模型。'); return; }
      setStep('project'); return;
    }
    if (step === 'project') {
      if (snapshot.capabilities.projectPicker.available && !snapshot.project) { setError('请先打开一个项目文件夹。'); return; }
      if (!snapshot.capabilities.completion.available || !controller.complete) { setError(snapshot.capabilities.completion.reason || 'Runtime 未提供完成首次启动的能力。'); return; }
      const next = await run(() => controller.complete!());
      if (next) setStep('complete');
    }
  };

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && onCancel && step !== 'complete') { event.preventDefault(); onCancel(); return; }
      if (event.altKey && event.key === 'ArrowLeft' && index > 0 && step !== 'complete') { event.preventDefault(); goBack(); return; }
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && step !== 'complete') { event.preventDefault(); void goNext(); }
    };
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  });

  const canContinue = useMemo(() => {
    if (!snapshot) return false;
    if (step === 'provider' && snapshot.capabilities.providerConfiguration.available) return Boolean(providerDraft);
    if (step === 'models' && snapshot.capabilities.modelDetection.available && snapshot.models.length > 0) return Boolean(snapshot.selectedModelId);
    if (step === 'project' && snapshot.capabilities.projectPicker.available) return Boolean(snapshot.project);
    return true;
  }, [providerDraft, snapshot, step]);

  if (loading || !snapshot) return <section className="ob-loading" aria-live="polite"><span className="ob-loader" /><strong>{error ? '无法启动配置向导' : '正在连接 HCode Runtime'}</strong><p>{error || '读取 Provider、模型与项目能力…'}</p>{error && <button type="button" className="ob-button ob-button--primary" onClick={() => void load()}>重试连接</button>}</section>;

  const capability = snapshot.capabilities;
  return <OnboardingFrame step={step} onCancel={onCancel} footer={step === 'complete' ? <button className="ob-button ob-button--primary" type="button" onClick={() => onComplete?.(snapshot)}>进入 HCode</button> : <><span className="ob-shortcut">⌘/Ctrl + Enter 继续</span><div>{index > 0 && <button className="ob-button ob-button--quiet" type="button" disabled={busy} onClick={goBack}>返回</button>}<button className="ob-button ob-button--primary" data-onboarding-primary type="button" disabled={busy || !canContinue} onClick={() => void goNext()}>{busy ? '正在与 Runtime 同步…' : step === 'project' ? '完成配置' : '继续'}</button></div></>}>
    {error && <InlineError message={error} onRetry={step === 'welcome' ? () => void load() : undefined} />}
    {step === 'welcome' && <WelcomeStep snapshot={snapshot} />}
    {step === 'provider' && <ProviderStep providers={snapshot.providers} value={snapshot.provider} available={capability.providerConfiguration.available} reason={capability.providerConfiguration.reason} disabled={busy} onChange={setProviderDraft} />}
    {step === 'secret' && <SecretStep requirements={snapshot.secretRequirements} references={snapshot.secretReferences} available={capability.secretReferences.available} reason={capability.secretReferences.reason} disabled={busy} onChange={setSecretDraft} />}
    {step === 'models' && <ModelStep models={snapshot.models} selectedModelId={snapshot.selectedModelId} available={capability.modelDetection.available} reason={capability.modelDetection.reason} detecting={busy} disabled={busy} onDetect={() => { if (!controller.detectModels) { setError(capability.modelDetection.reason || 'Runtime 未提供模型探测能力。'); return; } void run(() => controller.detectModels!()); }} onSelect={(modelId) => { if (!controller.selectModel) { setError(capability.modelDetection.reason || 'Runtime 未提供默认模型选择能力。'); return; } void run(() => controller.selectModel!(modelId)); }} />}
    {step === 'project' && <ProjectStep project={snapshot.project} available={capability.projectPicker.available} reason={capability.projectPicker.reason} busy={busy} onChoose={() => { if (!controller.chooseProject) { setError(capability.projectPicker.reason || 'Runtime 未提供项目目录选择能力。'); return; } void run(() => controller.chooseProject!()); }} />}
    {step === 'complete' && <CompleteStep snapshot={snapshot} />}
  </OnboardingFrame>;
}

function errorMessage(cause: unknown, fallback: string) {
  if (cause instanceof Error && cause.message.trim()) return cause.message;
  return fallback;
}
