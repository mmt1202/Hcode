import { useMemo, useState, type KeyboardEvent } from 'react';
import type {
  MigrationBuildFeedback, MigrationBuildStage, MigrationGeneration, MigrationPatchCandidate,
  MigrationPlan, MigrationRuntimeWorkbenchProps, MigrationSourceKind, MigrationVisualReviewStatus,
} from './types';
import './migration-runtime-mature.css';

type View = 'source' | 'plan' | 'patches' | 'feedback' | 'visual';
const views: Array<{ id: View; label: string; number: string }> = [
  { id: 'source', label: '来源', number: '021' }, { id: 'plan', label: '映射', number: '023' },
  { id: 'patches', label: '候选', number: '027' }, { id: 'feedback', label: '反馈', number: '030' },
  { id: 'visual', label: '视觉', number: '032' },
];
const sourceKinds: Array<{ id: MigrationSourceKind; label: string; hint: string }> = [
  { id: 'android', label: 'Android', hint: 'Gradle / Manifest / Compose / XML' },
  { id: 'reactNative', label: 'React Native', hint: 'JS/TS / Navigation / Native Module' },
  { id: 'flutter', label: 'Flutter', hint: 'Widget / Route / Provider / Plugin' },
  { id: 'miniProgram', label: '小程序', hint: 'WXML / WXSS / app.json' },
  { id: 'webH5', label: 'Web / H5', hint: 'DOM / Router / CSS / Storage' },
];
const errorText = (value: unknown) => value instanceof Error ? value.message : String(value);

export function MigrationRuntimeWorkbench({
  controller, initialSourceKind = 'android', initialSourceRoot = '', initialTargetProject = '', className = '',
}: MigrationRuntimeWorkbenchProps) {
  const [view, setView] = useState<View>('source');
  const [sourceKind, setSourceKind] = useState(initialSourceKind);
  const [sourceRoot, setSourceRoot] = useState(initialSourceRoot);
  const [targetProject, setTargetProject] = useState(initialTargetProject);
  const [plan, setPlan] = useState<MigrationPlan | null>(null);
  const [generation, setGeneration] = useState<MigrationGeneration | null>(null);
  const [feedback, setFeedback] = useState<MigrationBuildFeedback | null>(null);
  const [selectedPatch, setSelectedPatch] = useState(0);
  const [buildStage, setBuildStage] = useState<MigrationBuildStage>('compile');
  const [exitCode, setExitCode] = useState('1');
  const [buildOutput, setBuildOutput] = useState('');
  const [visualRecords, setVisualRecords] = useState<Record<string, { status: MigrationVisualReviewStatus; note: string }>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pathsReady = Boolean(sourceRoot.trim() && targetProject.trim());
  const candidates = generation?.patchCandidates ?? [];
  const selectedCandidate = candidates[selectedPatch] ?? null;
  const patchUnavailable = controller.patchAvailability.availability === 'unavailable';
  const detectedKind = useMemo(() => plan?.sourceStack ?? sourceKind, [plan, sourceKind]);

  async function run<T>(key: string, action: () => Promise<T>, receive: (value: T) => void) {
    setBusy(key); setError(null); setNotice(null);
    try { receive(await action()); } catch (cause) { setError(errorText(cause)); } finally { setBusy(null); }
  }
  function resetResults() { setPlan(null); setGeneration(null); setFeedback(null); setSelectedPatch(0); setVisualRecords({}); }
  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? views.length - 1
      : (index + (event.key === 'ArrowRight' ? 1 : -1) + views.length) % views.length;
    setView(views[next].id);
    document.getElementById(`migration-tab-${views[next].id}`)?.focus();
  }
  const requestPlan = () => pathsReady && void run('plan', () => controller.plan({ sourceRoot: sourceRoot.trim(), targetProject: targetProject.trim() }), (value) => { setPlan(value); setView('plan'); });
  const requestGeneration = () => pathsReady && void run('generate', () => controller.generate({ sourceRoot: sourceRoot.trim(), targetProject: targetProject.trim() }), (value) => { setGeneration(value); setSelectedPatch(0); setView('patches'); });
  const requestFeedback = () => pathsReady && buildOutput.trim() && void run('feedback', () => controller.analyzeBuildFeedback({
    sourceRoot: sourceRoot.trim(), targetProject: targetProject.trim(), stage: buildStage,
    exitCode: exitCode.trim() === '' ? null : Number(exitCode), stdout: '', stderr: buildOutput,
  }), (value) => { setFeedback(value); setView('feedback'); });
  async function submitPatches(list: MigrationPatchCandidate[], reason: 'generation' | 'repair') {
    setBusy(`submit-${reason}`); setError(null); setNotice(null);
    try {
      const result = await controller.submitPatchCandidates(targetProject.trim(), list, reason);
      setNotice(result.availability === 'available'
        ? `审批请求 ${result.requestId}：${result.status}。尚未视为已写入。`
        : result.message);
    } catch (cause) { setError(errorText(cause)); } finally { setBusy(null); }
  }

  const sourceView = <section className="mr-card mr-source-card" aria-labelledby="mr-source-title">
    <header><span>MIG-021 / 022</span><h3 id="mr-source-title">选择来源并建立迁移边界</h3></header>
    <div className="mr-source-grid">{sourceKinds.map((kind) => <button key={kind.id} type="button" aria-pressed={sourceKind === kind.id} onClick={() => { setSourceKind(kind.id); resetResults(); }}><b>{kind.label}</b><small>{kind.hint}</small></button>)}</div>
    <div className="mr-paths">
      <label>源工程路径<input value={sourceRoot} onChange={(event) => { setSourceRoot(event.target.value); resetResults(); }} placeholder="只读分析来源，例如 D:\\projects\\legacy-app" /></label>
      <label>目标 HarmonyOS 工程路径<input value={targetProject} onChange={(event) => { setTargetProject(event.target.value); resetResults(); }} placeholder="仅用于候选路径；工作台不会直接写入" /></label>
    </div>
    <div className="mr-safety"><b>PATH SAFETY</b><p>RPC 可读取源与目标用于分析；返回候选必须是目标工程内的相对路径。绝对路径、空段和 <code>..</code> 穿越会在 bridge 前被拒绝。</p></div>
    <div className="mr-actions"><button type="button" disabled={!pathsReady || Boolean(busy)} onClick={requestPlan}>{busy === 'plan' ? '分析中…' : '调用 plan'}</button><button type="button" disabled={!pathsReady || Boolean(busy)} onClick={requestGeneration}>{busy === 'generate' ? '生成中…' : '调用 generate'}</button></div>
  </section>;

  const planView = <section className="mr-card" aria-labelledby="mr-plan-title"><header><span>MIG-023—026</span><h3 id="mr-plan-title">映射、风险与任务覆盖</h3></header>{plan ? <>
    <div className="mr-status-line"><b>{detectedKind}</b><span data-risk={plan.riskLevel}>{plan.riskLevel}</span><small>{plan.taskCount} tasks</small></div>
    <div className="mr-metrics">{[['页面', plan.pageMappingCount], ['组件', plan.componentMappingCount], ['路由', plan.routeMappingCount], ['API', plan.apiMappingCount], ['状态', plan.stateMappingCount], ['资源', plan.resourceMappingCount]].map(([label, value]) => <div key={label}><strong>{value}</strong><small>{label}</small></div>)}</div>
    <div className="mr-risk-list">{plan.risks.length ? plan.risks.map((risk) => <span key={risk}>{risk}</span>) : <span>未报告风险</span>}</div><pre className="mr-summary">{plan.summary}</pre>
  </> : <Empty text="notExecuted · 尚未调用 hcodeMigration/plan。" />}</section>;

  const patchesView = <section className="mr-card" aria-labelledby="mr-patches-title"><header><span>MIG-027—029</span><h3 id="mr-patches-title">Patch 候选与 MIG 覆盖率</h3></header>{generation ? <>
    <div className="mr-status-line"><b>{generation.patchCandidateCount} candidates</b><span>{generation.buildStatus}</span><small>writesApplied={String(generation.writesApplied)}</small></div>
    <div className="mr-patch-layout"><div className="mr-patch-list" role="list" aria-label="Patch 候选">{candidates.map((candidate, index) => <button key={`${candidate.targetPath}-${index}`} type="button" data-active={selectedPatch === index || undefined} onClick={() => setSelectedPatch(index)}><b>{candidate.targetPath}</b><small>{candidate.kind} · {candidate.encoding}</small></button>)}</div>{selectedCandidate ? <article className="mr-preview"><header><code>{selectedCandidate.targetPath}</code><span>{selectedCandidate.requirementIds.join(' · ')}</span></header><pre>{selectedCandidate.encoding === 'utf8' ? selectedCandidate.content : `[base64 resource · ${selectedCandidate.content.length} chars]`}</pre></article> : <Empty text="没有 Patch 候选。" />}</div>
    <Coverage coverage={generation.coverage} />
    <div className="mr-actions"><button type="button" disabled={patchUnavailable || !candidates.length || Boolean(busy)} onClick={() => void submitPatches(candidates, 'generation')}>提交全部候选到审批</button>{patchUnavailable && <span className="mr-unavailable">unavailable · {controller.patchAvailability.availability === 'unavailable' ? controller.patchAvailability.reason : ''}</span>}</div>
  </> : <Empty text="notExecuted · 尚未调用 hcodeMigration/generate。" />}</section>;

  const feedbackView = <section className="mr-card" aria-labelledby="mr-feedback-title"><header><span>MIG-030 / 031</span><h3 id="mr-feedback-title">外部构建输出与修复候选</h3></header>
    <div className="mr-feedback-form"><label>阶段<select value={buildStage} onChange={(event) => setBuildStage(event.target.value as MigrationBuildStage)}><option value="installDependencies">依赖安装</option><option value="clean">清理</option><option value="compile">编译</option><option value="package">打包</option></select></label><label>退出码<input inputMode="numeric" value={exitCode} onChange={(event) => setExitCode(event.target.value)} /></label></div>
    <label className="mr-output-label">真实 stdout / stderr<textarea rows={10} value={buildOutput} onChange={(event) => setBuildOutput(event.target.value)} placeholder="粘贴经现有 approval/exec 流执行后得到的真实输出。此工作台不会执行构建命令。" /></label>
    <div className="mr-actions"><button type="button" disabled={!pathsReady || !buildOutput.trim() || Boolean(busy)} onClick={requestFeedback}>{busy === 'feedback' ? '解析中…' : '调用 buildFeedback'}</button></div>
    {feedback ? <><div className="mr-status-line"><b>{feedback.succeeded ? 'reported success' : 'build failed'}</b><span>{feedback.stage}</span><small>commandsExecuted={String(feedback.commandsExecuted)} · writesApplied={String(feedback.writesApplied)}</small></div><div className="mr-diagnostics">{feedback.diagnostics.map((item, index) => <article key={`${item.kind}-${item.sourcePath}-${index}`}><b>{item.severity} / {item.kind}</b><code>{item.sourcePath ?? 'path unavailable'}{item.line ? `:${item.line}` : ''}</code><p>{item.message}</p></article>)}</div><div className="mr-actions"><button type="button" disabled={patchUnavailable || !feedback.patchCandidates.length || Boolean(busy)} onClick={() => void submitPatches(feedback.patchCandidates, 'repair')}>提交 {feedback.patchCandidates.length} 个修复候选到审批</button></div></> : <Empty text="notExecuted · 未解析任何外部构建输出，不显示构建结论。" />}
  </section>;

  const visualView = <section className="mr-card" aria-labelledby="mr-visual-title"><header><span>MIG-032</span><h3 id="mr-visual-title">视觉与交互差异记录</h3></header>{generation?.visualComparisons.length ? <div className="mr-visual-list">{generation.visualComparisons.map((comparison) => { const record = visualRecords[comparison.targetPath] ?? { status: comparison.status, note: comparison.reviewerNote ?? '' }; return <article key={comparison.targetPath}><header><b>{comparison.targetPath}</b><code>{comparison.sourcePath}</code></header><div className="mr-semantics"><p><strong>Source</strong>{comparison.sourceSemantics.join(' · ') || 'unavailable'}</p><p><strong>ArkUI</strong>{comparison.targetSemantics.join(' · ') || 'unavailable'}</p><p><strong>Interaction</strong>{comparison.interactionSemantics.join(' · ') || 'unavailable'}</p></div><div className="mr-checks">{comparison.reviewChecklist.map((item) => <span key={item}>{item}</span>)}</div><div className="mr-review"><label>状态<select value={record.status} onChange={(event) => setVisualRecords((current) => ({ ...current, [comparison.targetPath]: { ...record, status: event.target.value as MigrationVisualReviewStatus } }))}><option value="pending">待核验</option><option value="matched">匹配</option><option value="different">存在差异</option><option value="acceptedDifference">接受差异</option></select></label><label>审阅记录<input value={record.note} onChange={(event) => setVisualRecords((current) => ({ ...current, [comparison.targetPath]: { ...record, note: event.target.value } }))} placeholder="记录真实人工对比结果" /></label></div></article>; })}</div> : <Empty text="notExecuted · generate 尚未返回视觉/交互比较项。记录仅保留在当前组件状态，不伪造持久化。" />}</section>;

  const content: Record<View, React.ReactNode> = { source: sourceView, plan: planView, patches: patchesView, feedback: feedbackView, visual: visualView };
  return <section className={`migration-runtime-mature ${className}`} aria-label="HCode 迁移 Runtime 工作台"><header className="mr-hero"><div><small>HCODE / MIGRATION RUNTIME / 021—032</small><h2>迁移审阅台</h2><p>从异构来源到 ArkUI 候选；所有改变停在审批门前。</p></div><div className="mr-runtime-state" data-state={patchUnavailable ? 'unavailable' : 'available'}><span>{patchUnavailable ? 'BRIDGE UNAVAILABLE' : 'APPROVAL BRIDGE READY'}</span><small>build execution: external only</small></div></header>
    <nav className="mr-tabs" role="tablist" aria-label="迁移阶段">{views.map((item, index) => <button id={`migration-tab-${item.id}`} key={item.id} type="button" role="tab" aria-selected={view === item.id} aria-controls={`migration-panel-${item.id}`} tabIndex={view === item.id ? 0 : -1} onKeyDown={(event) => onTabKeyDown(event, index)} onClick={() => setView(item.id)}><small>{item.number}</small>{item.label}</button>)}</nav>
    {error && <div className="mr-banner mr-error" role="alert">{error}</div>}{notice && <div className="mr-banner" role="status">{notice}</div>}
    <div id={`migration-panel-${view}`} role="tabpanel" aria-labelledby={`migration-tab-${view}`} className="mr-stage">{content[view]}</div>
    <footer className="mr-footer"><span>NO DIRECT FILESYSTEM WRITES</span><p>路径只是 RPC 输入和候选目标。构建状态仅来自外部输出；未执行时始终为 notExecuted / notRun。</p></footer>
  </section>;
}

function Empty({ text }: { text: string }) { return <div className="mr-empty">{text}</div>; }
function Coverage({ coverage }: { coverage: MigrationGeneration['coverage'] }) {
  return <div className="mr-coverage" aria-label="MIG 覆盖率">{coverage.map((item) => <div key={item.requirementId} title={item.evidence.join('\n')}><b>{item.requirementId}</b><span>{item.generatedFileCount}</span><i data-covered={item.evidence.length > 0 || undefined} /></div>)}</div>;
}
