import { useEffect, useMemo, useState } from 'react';
import { DocsRuntimePanel } from '@/features/docs-runtime-mature';
import { DiagnosticsRuntimePanel, createElectronDiagnosticsBridge } from '@/features/diagnostics-runtime-mature';
import { MemoryRuntimePanel } from '@/features/memory-runtime-mature';
import { MigrationRuntimeWorkbench, createMigrationRuntimeController, type MigrationBuildFeedback, type MigrationGeneration, type MigrationPlan } from '@/features/migration-runtime-mature';
import { useAppStore } from '@/stores/appStore';
import { useFeatureRuntime } from './runtimeRequest';
import { HarmonyRuntimeSurface } from './RuntimeWorkbenchSurfaces';

function unavailable(message: string) {
  return <section className="runtime-capability-unavailable" role="status"><span>UNAVAILABLE</span><h2>能力暂不可用</h2><p>{message}</p></section>;
}

export function DocsRuntimeSurface() {
  const { request } = useFeatureRuntime();
  return <DocsRuntimePanel request={(method, params) => request(method, params)} className="runtime-capability-surface" />;
}

export function DiagnosticsRuntimeSurface() {
  const bridge = useMemo(() => createElectronDiagnosticsBridge(), []);
  return <DiagnosticsRuntimePanel bridge={bridge} className="runtime-capability-surface" />;
}

export function MemoryRuntimeSurface() {
  const { request, isReady } = useFeatureRuntime();
  const workspaceRoot = useAppStore((state) => state.selectedProjectCwd);
  if (!workspaceRoot) return unavailable('Memory Runtime 只能在真实工作目录 scope 中读取；当前尚未选择项目。');
  return <MemoryRuntimePanel request={isReady ? (method, params) => request(method, params) : undefined} workspaceRoot={workspaceRoot} className="runtime-capability-surface" />;
}

export function HarmonyRuntimeHub({ initialSection = 'harmony' }: { initialSection?: 'harmony' | 'migration' }) {
  const { request, isReady } = useFeatureRuntime();
  const [section, setSection] = useState<'harmony' | 'migration'>(initialSection);
  useEffect(() => setSection(initialSection), [initialSection]);
  useEffect(() => {
    const select = (event: Event) => setSection((event as CustomEvent<'harmony' | 'migration'>).detail);
    window.addEventListener('hcode:harmony-section', select);
    return () => window.removeEventListener('hcode:harmony-section', select);
  }, []);
  const migration = useMemo(() => isReady ? createMigrationRuntimeController({ methods: {
    hcodeMigrationPlan: (params) => request('hcodeMigration/plan', params) as Promise<MigrationPlan>,
    hcodeMigrationGenerate: (params) => request('hcodeMigration/generate', params) as Promise<MigrationGeneration>,
    hcodeMigrationBuildFeedback: (params) => request('hcodeMigration/buildFeedback', params) as Promise<MigrationBuildFeedback>,
  } }) : null, [isReady, request]);
  return <section className="harmony-runtime-hub"><nav aria-label="Harmony 工作台视图"><button type="button" aria-pressed={section === 'harmony'} onClick={() => setSection('harmony')}>Harmony 工作台</button><button type="button" aria-pressed={section === 'migration'} onClick={() => setSection('migration')}>迁移审阅</button></nav>{section === 'harmony' ? <HarmonyRuntimeSurface /> : migration ? <MigrationRuntimeWorkbench controller={migration} initialTargetProject={useAppStore.getState().selectedProjectCwd ?? ''} className="runtime-capability-surface" /> : unavailable('Migration Runtime 需要已连接的 HCode app-server。')}</section>;
}
