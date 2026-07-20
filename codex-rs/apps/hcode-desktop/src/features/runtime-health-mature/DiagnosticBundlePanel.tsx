import { useEffect, useState } from 'react';
import { formatBytes, formatTimestamp } from './formatters';
import type {
  DiagnosticBundleState,
  RuntimeCapabilityAvailability,
} from './types';

interface DiagnosticBundlePanelProps {
  diagnostics: DiagnosticBundleState;
  generateCapability: RuntimeCapabilityAvailability;
  cancelCapability: RuntimeCapabilityAvailability;
  revealCapability: RuntimeCapabilityAvailability;
  busyAction?: string;
  onGenerate: (sectionIds: string[]) => void;
  onCancel: (operationId: string) => void;
  onReveal: (artifactId: string) => void;
}

export function DiagnosticBundlePanel({
  diagnostics,
  generateCapability,
  cancelCapability,
  revealCapability,
  busyAction,
  onGenerate,
  onCancel,
  onReveal,
}: DiagnosticBundlePanelProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  useEffect(() => {
    setSelected(new Set(diagnostics.sections.filter((section) => section.available && section.recommended).map((section) => section.id)));
  }, [diagnostics.sections]);

  const toggle = (sectionId: string) => setSelected((current) => {
    const next = new Set(current);
    if (next.has(sectionId)) next.delete(sectionId); else next.add(sectionId);
    return next;
  });
  const progress = diagnostics.progress;
  const percent = progress?.percent !== undefined && Number.isFinite(progress.percent)
    ? Math.max(0, Math.min(100, progress.percent))
    : undefined;
  const collecting = diagnostics.phase === 'collecting' || diagnostics.phase === 'cancelling';

  return (
    <section className="runtime-diagnostics-panel">
      <header className="runtime-tab-header">
        <div><span className="runtime-health-kicker">SUPPORT ARTIFACT</span><h2>诊断包</h2><p>由 Runtime 收集选定信息并执行脱敏，界面不会直接读取本地文件。</p></div>
      </header>

      {!generateCapability.available && diagnostics.phase === 'unavailable' && (
        <div className="runtime-health-unavailable"><strong>诊断包生成不可用</strong><span>{generateCapability.reason ?? '当前 Runtime 未提供诊断收集能力。'}</span></div>
      )}

      <div className="runtime-diagnostic-layout">
        <div className="runtime-diagnostic-sections">
          <div className="runtime-diagnostic-heading"><strong>包含内容</strong><span>{selected.size} 项已选择</span></div>
          {diagnostics.sections.map((section) => (
            <label key={section.id} className={`${!section.available ? 'unavailable' : ''}`} title={section.unavailableReason}>
              <input type="checkbox" checked={selected.has(section.id)} disabled={!section.available || collecting} onChange={() => toggle(section.id)} />
              <i />
              <span><strong>{section.name}{section.recommended && <em>推荐</em>}</strong><small>{section.available ? section.description ?? 'Runtime 未提供说明' : section.unavailableReason ?? '当前不可用'}</small>{section.mayContainSensitiveMetadata && <b>可能包含敏感元数据，交由 Runtime 脱敏</b>}</span>
            </label>
          ))}
          {diagnostics.sections.length === 0 && <div className="runtime-health-empty compact"><strong>没有可收集的诊断项</strong><span>Runtime 未返回诊断内容清单。</span></div>}
        </div>

        <aside className={`runtime-diagnostic-status phase-${diagnostics.phase}`}>
          {collecting && progress ? (
            <>
              <div className="runtime-diagnostic-orbit"><i /><span>{percent !== undefined ? `${percent.toFixed(0)}%` : '···'}</span></div>
              <strong>{diagnostics.phase === 'cancelling' ? '正在取消收集' : '正在生成诊断包'}</strong>
              <p>{progress.currentStep ?? 'Runtime 未报告当前步骤'}</p>
              <div className={`runtime-diagnostic-progress ${percent === undefined ? 'indeterminate' : ''}`}><i style={percent !== undefined ? { width: `${percent}%` } : undefined} /></div>
              <small>{progress.completedSteps !== undefined && progress.totalSteps !== undefined ? `${progress.completedSteps} / ${progress.totalSteps} 步` : '等待 Runtime 进度数据'}</small>
              <button className="runtime-health-button quiet" disabled={!cancelCapability.available || busyAction === 'cancelDiagnostics' || diagnostics.phase === 'cancelling'} title={cancelCapability.reason} onClick={() => onCancel(progress.operationId)}>{diagnostics.phase === 'cancelling' ? '取消中…' : '取消'}</button>
            </>
          ) : diagnostics.phase === 'ready' && diagnostics.artifact ? (
            <>
              <div className="runtime-diagnostic-ready">ZIP</div>
              <strong>{diagnostics.artifact.name}</strong>
              <p title={diagnostics.artifact.path}>{diagnostics.artifact.path ?? 'Runtime 未返回保存路径'}</p>
              <dl><div><dt>大小</dt><dd>{formatBytes(diagnostics.artifact.sizeBytes) ?? '未报告'}</dd></div><div><dt>生成时间</dt><dd>{formatTimestamp(diagnostics.artifact.createdAt) ?? '未报告'}</dd></div><div><dt>包含内容</dt><dd>{diagnostics.artifact.includedSectionIds.length} 项</dd></div></dl>
              {diagnostics.artifact.redactionApplied !== undefined && <div className={`runtime-redaction ${diagnostics.artifact.redactionApplied ? 'applied' : 'unknown'}`}><i /><span>{diagnostics.artifact.redactionApplied ? diagnostics.artifact.redactionSummary ?? 'Runtime 已执行脱敏' : 'Runtime 报告未执行脱敏'}</span></div>}
              <button className="runtime-health-button primary" disabled={!revealCapability.available || busyAction === 'revealDiagnostics'} title={revealCapability.reason} onClick={() => onReveal(diagnostics.artifact!.id)}>显示诊断包</button>
            </>
          ) : diagnostics.phase === 'error' ? (
            <>
              <div className="runtime-diagnostic-failed">!</div>
              <strong>诊断包生成失败</strong>
              <p>{diagnostics.error?.message ?? 'Runtime 未返回错误信息'}</p>
              {diagnostics.error?.details && <details><summary>技术详情</summary><pre>{diagnostics.error.details}</pre></details>}
              <button className="runtime-health-button quiet" disabled={!generateCapability.available || selected.size === 0} onClick={() => onGenerate([...selected])}>重新生成</button>
            </>
          ) : (
            <>
              <div className="runtime-diagnostic-idle">DX</div>
              <strong>创建支持诊断包</strong>
              <p>只包含左侧选中的 Runtime 数据。文件内容与路径由 Controller 管理。</p>
              <button className="runtime-health-button primary" disabled={!generateCapability.available || selected.size === 0 || busyAction === 'generateDiagnostics'} title={generateCapability.reason} onClick={() => onGenerate([...selected])}>{busyAction === 'generateDiagnostics' ? '启动中…' : '生成诊断包'}</button>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}

